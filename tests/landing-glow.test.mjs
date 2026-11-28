/**
 * Zweck: Tests für das Maus-Leuchten im Pixelraster der Landing.
 * Ausführen (im Repo-Root): node --test tests/
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createGlowField,
  glowFalloff,
  mixDotColor,
  parseHexColor,
} from '../projects/_landing/glow.js';

const GREEN = [198, 255, 50];

// 20 x 20 Punkte im Abstand von 6 px, wie im Raster der Landing.
function createField(overrides = {}) {
  return createGlowField({
    cols: 20,
    rows: 20,
    cell: 6,
    radius: 18,
    halfLifeMs: 500,
    ...overrides,
  });
}

function indexOf(col, row, cols = 20) {
  return row * cols + col;
}

test('the dot under the pointer glows at full strength', () => {
  const field = createField();
  field.step({ dtMs: 0, pointer: { x: 60, y: 60 } });
  assert.equal(field.glowAt(indexOf(10, 10)), 1);
});

test('a dot outside the radius does not glow', () => {
  const field = createField();
  field.step({ dtMs: 0, pointer: { x: 60, y: 60 } });
  // 4 Punkte = 24 px entfernt, der Radius ist 18 px.
  assert.equal(field.glowAt(indexOf(14, 10)), 0);
  assert.equal(field.glowAt(indexOf(10, 14)), 0);
});

test('the glow gets weaker towards the edge of the radius', () => {
  const field = createField();
  field.step({ dtMs: 0, pointer: { x: 60, y: 60 } });
  const centre = field.glowAt(indexOf(10, 10));
  const near = field.glowAt(indexOf(11, 10));
  const far = field.glowAt(indexOf(12, 10));
  assert.ok(centre >= near, 'centre is at least as bright as its neighbour');
  assert.ok(near > far, 'a nearer dot glows more than a farther one');
  assert.ok(far > 0, 'a dot inside the radius still glows');
});

test('glowFalloff is 1 at the pointer and 0 from the radius outwards', () => {
  assert.equal(glowFalloff(0, 18), 1);
  assert.equal(glowFalloff(18, 18), 0);
  assert.equal(glowFalloff(40, 18), 0);
});

test('after the pointer leaves, the glow halves once per half-life', () => {
  const field = createField({ halfLifeMs: 500 });
  field.step({ dtMs: 0, pointer: { x: 60, y: 60 } });
  field.step({ dtMs: 500, pointer: null });
  assert.ok(Math.abs(field.glowAt(indexOf(10, 10)) - 0.5) < 1e-9);
  field.step({ dtMs: 500, pointer: null });
  assert.ok(Math.abs(field.glowAt(indexOf(10, 10)) - 0.25) < 1e-9);
});

test('the glow ends at exactly zero and the field becomes idle again', () => {
  const field = createField({ halfLifeMs: 500 });
  assert.equal(field.isIdle(), true);
  field.step({ dtMs: 0, pointer: { x: 60, y: 60 } });
  assert.equal(field.isIdle(), false);
  for (let i = 0; i < 40; i += 1) {
    field.step({ dtMs: 500, pointer: null });
  }
  assert.equal(field.glowAt(indexOf(10, 10)), 0);
  assert.equal(field.isIdle(), true);
});

test('a dot stays fully lit for as long as the pointer rests on it', () => {
  const field = createField({ halfLifeMs: 500 });
  field.step({ dtMs: 0, pointer: { x: 60, y: 60 } });
  field.step({ dtMs: 2000, pointer: { x: 60, y: 60 } });
  assert.equal(field.glowAt(indexOf(10, 10)), 1);
});

test('when the pointer moves on, the old spot fades while the new one lights up', () => {
  const field = createField({ halfLifeMs: 500 });
  field.step({ dtMs: 0, pointer: { x: 30, y: 60 } });
  field.step({ dtMs: 500, pointer: { x: 90, y: 60 } });
  assert.ok(Math.abs(field.glowAt(indexOf(5, 10)) - 0.5) < 1e-9, 'old spot is fading');
  assert.equal(field.glowAt(indexOf(15, 10)), 1, 'new spot is lit');
});

test('step reports exactly the dots whose glow changed, so only those are redrawn', () => {
  const field = createField({ halfLifeMs: 500 });
  const lit = field.step({ dtMs: 0, pointer: { x: 60, y: 60 } });
  assert.ok(lit.includes(indexOf(10, 10)), 'newly lit dot is reported');
  assert.ok(!lit.includes(indexOf(14, 10)), 'untouched dot is not reported');

  const resting = field.step({ dtMs: 16, pointer: { x: 60, y: 60 } });
  assert.deepEqual(resting, [], 'a resting pointer changes nothing');

  const fading = field.step({ dtMs: 16, pointer: null });
  assert.ok(fading.includes(indexOf(10, 10)), 'fading dot is reported');
});

test('the dot that reaches zero is reported once more, so it is redrawn grey', () => {
  const field = createField({ halfLifeMs: 500 });
  field.step({ dtMs: 0, pointer: { x: 60, y: 60 } });
  let last = [];
  for (let i = 0; i < 40 && !field.isIdle(); i += 1) {
    last = field.step({ dtMs: 500, pointer: null });
  }
  assert.equal(field.isIdle(), true);
  assert.ok(last.includes(indexOf(10, 10)));
  assert.deepEqual(field.step({ dtMs: 500, pointer: null }), []);
});

test('a pointer outside the raster lights nothing and does not throw', () => {
  const field = createField();
  const changed = field.step({ dtMs: 0, pointer: { x: -500, y: 9000 } });
  assert.deepEqual(changed, []);
  assert.equal(field.isIdle(), true);
});

test('a pointer at the corner only lights dots that exist', () => {
  const field = createField();
  const changed = field.step({ dtMs: 0, pointer: { x: 0, y: 0 } });
  assert.equal(field.glowAt(indexOf(0, 0)), 1);
  for (const index of changed) {
    assert.ok(index >= 0 && index < 400, `index ${index} is inside the raster`);
  }
  // Kein Umbruch auf die gegenüberliegende Seite.
  assert.equal(field.glowAt(indexOf(19, 0)), 0);
  assert.equal(field.glowAt(indexOf(0, 19)), 0);
});

test('without glow a dot keeps its grey', () => {
  assert.deepEqual(mixDotColor(1, 0, GREEN), [255, 255, 255]);
  assert.deepEqual(mixDotColor(0.5, 0, GREEN), [128, 128, 128]);
});

test('a white dot at full glow is exactly the brand green', () => {
  assert.deepEqual(mixDotColor(1, 1, GREEN), GREEN);
});

test('a darker dot at full glow is green and lifted halfway towards full brightness', () => {
  // Helligkeit 0.5 wird zu 0.75, damit das Leuchten gegen das Grau absticht.
  assert.deepEqual(mixDotColor(0.5, 1, GREEN), [149, 191, 38]);
});

test('even a black dot lights up under the pointer', () => {
  assert.deepEqual(mixDotColor(0, 1, GREEN), [99, 128, 25]);
});

test('darker dots stay darker than brighter ones while glowing', () => {
  const dark = mixDotColor(0.2, 1, GREEN);
  const bright = mixDotColor(0.8, 1, GREEN);
  assert.ok(dark[1] < bright[1]);
});

test('half glow lies halfway between grey and green', () => {
  assert.deepEqual(mixDotColor(1, 0.5, GREEN), [227, 255, 153]);
});

test('parseHexColor reads the green from the stylesheet value', () => {
  assert.deepEqual(parseHexColor('#c6ff32'), GREEN);
  assert.deepEqual(parseHexColor('  #C6FF32 '), GREEN);
});

test('parseHexColor returns null for anything that is not a 6-digit hex colour', () => {
  assert.equal(parseHexColor(''), null);
  assert.equal(parseHexColor('green'), null);
  assert.equal(parseHexColor('#c6f'), null);
});
