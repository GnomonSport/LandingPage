/**
 * Zweck: Tests für das Maus-Leuchten im Pixelraster der Landing.
 * Ausführen (im Repo-Root): node --test tests/
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createGlowField,
  haloDots,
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
    halfLifeMs: 500,
    ...overrides,
  });
}

function indexOf(col, row, cols = 20) {
  return row * cols + col;
}

// Der Zeiger berührt einen Punkt, ohne sich zu bewegen.
function point(x, y) {
  return { from: { x, y }, to: { x, y } };
}

// Der Zeiger zieht in einem Zeitschritt von (x1, y1) nach (x2, y2).
function stroke(x1, y1, x2, y2) {
  return { from: { x: x1, y: y1 }, to: { x: x2, y: y2 } };
}

test('the dot the pointer touches glows at full strength', () => {
  const field = createField();
  field.step({ dtMs: 0, segments: [point(60, 60)] });
  assert.equal(field.glowAt(indexOf(10, 10)), 1);
});

test('a touch lights exactly one dot: the nearest one', () => {
  const field = createField();
  const changed = field.step({ dtMs: 0, segments: [point(62, 58)] });
  assert.deepEqual(changed, [indexOf(10, 10)]);
  assert.equal(field.glowAt(indexOf(11, 10)), 0);
  assert.equal(field.glowAt(indexOf(10, 9)), 0);
});

test('a fast stroke lights every dot along its path, not only the two ends', () => {
  const field = createField();
  field.step({ dtMs: 0, segments: [stroke(30, 60, 90, 60)] });
  for (let col = 5; col <= 15; col += 1) {
    assert.equal(field.glowAt(indexOf(col, 10)), 1, `dot in column ${col} is lit`);
  }
});

test('the trail is one dot thin: the rows beside the path stay dark', () => {
  const field = createField();
  field.step({ dtMs: 0, segments: [stroke(30, 60, 90, 60)] });
  for (let col = 5; col <= 15; col += 1) {
    assert.equal(field.glowAt(indexOf(col, 9)), 0, `dot above column ${col} is dark`);
    assert.equal(field.glowAt(indexOf(col, 11)), 0, `dot below column ${col} is dark`);
  }
});

test('the trail ends where the stroke ends', () => {
  const field = createField();
  field.step({ dtMs: 0, segments: [stroke(30, 60, 90, 60)] });
  assert.equal(field.glowAt(indexOf(3, 10)), 0);
  assert.equal(field.glowAt(indexOf(17, 10)), 0);
});

test('a diagonal stroke leaves an unbroken trail', () => {
  const field = createField();
  field.step({ dtMs: 0, segments: [stroke(30, 30, 90, 90)] });
  for (let step = 5; step <= 15; step += 1) {
    assert.equal(field.glowAt(indexOf(step, step)), 1, `dot (${step}, ${step}) is lit`);
  }
  assert.equal(field.glowAt(indexOf(5, 15)), 0, 'the opposite corner of the box stays dark');
});

test('a horizontal stroke lights one dot per column, also when it runs between two rows', () => {
  const field = createField();
  const changed = field.step({ dtMs: 0, segments: [stroke(30, 62, 90, 62)] });
  assert.equal(changed.length, 11);
  for (let col = 5; col <= 15; col += 1) {
    assert.equal(field.glowAt(indexOf(col, 10)), 1);
  }
});

test('a slanted stroke lights exactly one dot per column, never a thicker step', () => {
  const field = createField();
  // 10 Spalten nach rechts, 4 Zeilen nach unten.
  const changed = field.step({ dtMs: 0, segments: [stroke(30, 30, 90, 54)] });
  assert.equal(changed.length, 11);
  for (let col = 5; col <= 15; col += 1) {
    let lit = 0;
    for (let row = 0; row < 20; row += 1) {
      if (field.glowAt(indexOf(col, row)) > 0) lit += 1;
    }
    assert.equal(lit, 1, `column ${col} has one lit dot`);
  }
});

test('a steep stroke lights exactly one dot per row', () => {
  const field = createField();
  const changed = field.step({ dtMs: 0, segments: [stroke(30, 90, 54, 30)] });
  assert.equal(changed.length, 11);
  assert.equal(field.glowAt(indexOf(5, 15)), 1);
  assert.equal(field.glowAt(indexOf(9, 5)), 1);
});

test('several strokes in one step are all drawn', () => {
  const field = createField();
  field.step({ dtMs: 0, segments: [stroke(30, 30, 60, 30), stroke(60, 30, 60, 60)] });
  assert.equal(field.glowAt(indexOf(7, 5)), 1);
  assert.equal(field.glowAt(indexOf(10, 8)), 1);
});

test('the glow halves once per half-life', () => {
  const field = createField({ halfLifeMs: 500 });
  field.step({ dtMs: 0, segments: [point(60, 60)] });
  field.step({ dtMs: 500 });
  assert.ok(Math.abs(field.glowAt(indexOf(10, 10)) - 0.5) < 1e-9);
  field.step({ dtMs: 500 });
  assert.ok(Math.abs(field.glowAt(indexOf(10, 10)) - 0.25) < 1e-9);
});

test('the glow ends at exactly zero and the field becomes idle again', () => {
  const field = createField({ halfLifeMs: 500 });
  assert.equal(field.isIdle(), true);
  field.step({ dtMs: 0, segments: [point(60, 60)] });
  assert.equal(field.isIdle(), false);
  for (let i = 0; i < 40; i += 1) {
    field.step({ dtMs: 500 });
  }
  assert.equal(field.glowAt(indexOf(10, 10)), 0);
  assert.equal(field.isIdle(), true);
});

test('when the pointer moves on, the old spot fades while the new one lights up', () => {
  const field = createField({ halfLifeMs: 500 });
  field.step({ dtMs: 0, segments: [point(30, 60)] });
  field.step({ dtMs: 500, segments: [point(90, 60)] });
  assert.ok(Math.abs(field.glowAt(indexOf(5, 10)) - 0.5) < 1e-9, 'old spot is fading');
  assert.equal(field.glowAt(indexOf(15, 10)), 1, 'new spot is lit');
});

test('crossing a fading trail lights it up again', () => {
  const field = createField({ halfLifeMs: 500 });
  field.step({ dtMs: 0, segments: [point(60, 60)] });
  field.step({ dtMs: 500, segments: [point(60, 60)] });
  assert.equal(field.glowAt(indexOf(10, 10)), 1);
});

test('step reports exactly the dots whose glow changed, so only those are redrawn', () => {
  const field = createField({ halfLifeMs: 500 });
  const lit = field.step({ dtMs: 0, segments: [point(60, 60)] });
  assert.ok(lit.includes(indexOf(10, 10)), 'newly lit dot is reported');
  assert.ok(!lit.includes(indexOf(11, 10)), 'untouched dot is not reported');

  const fading = field.step({ dtMs: 16 });
  assert.ok(fading.includes(indexOf(10, 10)), 'fading dot is reported');
  assert.equal(new Set(fading).size, fading.length, 'no dot is reported twice');
});

test('the dot that reaches zero is reported once more, so it is redrawn grey', () => {
  const field = createField({ halfLifeMs: 500 });
  field.step({ dtMs: 0, segments: [point(60, 60)] });
  let last = [];
  for (let i = 0; i < 40 && !field.isIdle(); i += 1) {
    last = field.step({ dtMs: 500 });
  }
  assert.equal(field.isIdle(), true);
  assert.ok(last.includes(indexOf(10, 10)));
  assert.deepEqual(field.step({ dtMs: 500 }), []);
});

test('a stroke outside the raster lights nothing and does not throw', () => {
  const field = createField();
  const changed = field.step({ dtMs: 0, segments: [stroke(-500, 9000, -400, 9100)] });
  assert.deepEqual(changed, []);
  assert.equal(field.isIdle(), true);
});

test('a stroke that leaves the raster only lights dots that exist', () => {
  const field = createField();
  // Zeile 2, von Spalte 17 bis weit über den rechten Rand (20 Spalten).
  const changed = field.step({ dtMs: 0, segments: [stroke(102, 12, 300, 12)] });
  assert.deepEqual(changed.sort((a, b) => a - b), [indexOf(17, 2), indexOf(18, 2), indexOf(19, 2)]);
  // Kein Umbruch in die nächste Zeile.
  assert.equal(field.glowAt(indexOf(0, 3)), 0);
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

// --- Gehaltene Punkte (Hof um den Schriftzug) ---

test('held dots glow at full strength and do not fade while they are held', () => {
  const field = createField({ halfLifeMs: 500 });
  const held = [indexOf(4, 4), indexOf(5, 4)];
  field.step({ dtMs: 0, held });
  field.step({ dtMs: 5000, held });
  assert.equal(field.glowAt(indexOf(4, 4)), 1);
  assert.equal(field.glowAt(indexOf(5, 4)), 1);
});

test('a held dot is reported when it lights up, and not again while it stays lit', () => {
  const field = createField();
  const held = [indexOf(4, 4)];
  assert.deepEqual(field.step({ dtMs: 0, held }), [indexOf(4, 4)]);
  assert.deepEqual(field.step({ dtMs: 16, held }), []);
});

test('once released, held dots fade like the trail', () => {
  const field = createField({ halfLifeMs: 500 });
  field.step({ dtMs: 0, held: [indexOf(4, 4)] });
  field.step({ dtMs: 500 });
  assert.ok(Math.abs(field.glowAt(indexOf(4, 4)) - 0.5) < 1e-9);
});

test('held indices outside the raster are ignored', () => {
  const field = createField();
  assert.deepEqual(field.step({ dtMs: 0, held: [-1, 400, 9999, 2.5] }), []);
  assert.equal(field.isIdle(), true);
});

test('the field is settled when nothing fades: empty, or only held dots', () => {
  const field = createField({ halfLifeMs: 500 });
  assert.equal(field.isSettled(), true);
  field.step({ dtMs: 0, held: [indexOf(4, 4)] });
  assert.equal(field.isSettled(), true, 'held dots need no further frames');
  field.step({ dtMs: 0 });
  assert.equal(field.isSettled(), false, 'a released dot still has to fade');
  for (let i = 0; i < 40; i += 1) {
    field.step({ dtMs: 500 });
  }
  assert.equal(field.isSettled(), true);
});

test('a fading trail beside held dots keeps the field unsettled', () => {
  const field = createField({ halfLifeMs: 500 });
  const held = [indexOf(4, 4)];
  field.step({ dtMs: 0, held, segments: [point(60, 60)] });
  assert.equal(field.isSettled(), false);
});

// --- Hof: welche Punkte rund um ein Rechteck leuchten ---

// Rechteck über den Punkten (8..11, 8..11) eines 20 x 20 Rasters mit 6 px Abstand.
const BOX = { left: 48, top: 48, right: 66, bottom: 66 };

function halo(overrides = {}) {
  return haloDots({ cols: 20, rows: 20, cell: 6, rect: BOX, chances: [1, 1], random: () => 0.5, ...overrides });
}

test('the halo leaves the dots under the rectangle alone', () => {
  const dots = new Set(halo());
  for (let col = 8; col <= 11; col += 1) {
    for (let row = 8; row <= 11; row += 1) {
      assert.equal(dots.has(indexOf(col, row)), false, `dot (${col}, ${row}) is under the lettering`);
    }
  }
});

test('with certain chances the halo is every dot in the rings around the rectangle', () => {
  const dots = halo();
  // Zwei Ringe um 4 x 4 Punkte: 8 x 8 minus 4 x 4.
  assert.equal(dots.length, 48);
  assert.equal(new Set(dots).size, 48, 'no dot twice');
  assert.ok(dots.includes(indexOf(7, 7)), 'corner of the first ring');
  assert.ok(dots.includes(indexOf(6, 12)), 'second ring on the left');
});

test('the halo ends after as many rings as there are chances', () => {
  const dots = new Set(halo());
  assert.equal(dots.has(indexOf(5, 9)), false);
  assert.equal(dots.has(indexOf(14, 9)), false);
  assert.equal(dots.has(indexOf(9, 5)), false);
});

test('a dot joins the halo only if the draw falls below the chance of its ring', () => {
  // Erster Ring 80 %, zweiter 30 %; jede Ziehung ergibt 0.5.
  const dots = new Set(halo({ chances: [0.8, 0.3] }));
  assert.equal(dots.has(indexOf(7, 9)), true, 'first ring is in');
  assert.equal(dots.has(indexOf(6, 9)), false, 'second ring is out');
});

test('the halo is drawn at random: the same ring can hold lit and unlit dots', () => {
  const draws = [0.1, 0.9];
  let n = 0;
  const dots = halo({ chances: [0.5], random: () => draws[(n += 1) % 2] });
  assert.equal(dots.length, 10, 'half of the 20 dots of the first ring');
});

test('a halo at the edge of the raster only holds dots that exist', () => {
  const dots = haloDots({
    cols: 20, rows: 20, cell: 6,
    rect: { left: 0, top: 0, right: 12, bottom: 12 },
    chances: [1], random: () => 0,
  });
  // Punkte (0..2, 0..2) liegen darunter; der Ring hat nur rechts und unten Platz.
  assert.equal(dots.length, 7);
  assert.ok(dots.every((index) => index >= 0 && index < 400));
});

test('without a rectangle there is no halo', () => {
  assert.deepEqual(haloDots({ cols: 20, rows: 20, cell: 6, rect: null }), []);
});
