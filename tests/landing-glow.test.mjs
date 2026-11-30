/**
 * Zweck: Tests für das Maus-Leuchten im Pixelraster der Landing.
 * Ausführen (im Repo-Root): node --test tests/
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  canvasPoint,
  createGlowField,
  haloPlan,
  dotColor,
  parseHexColor,
  underlinePlan,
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

// --- Farbe eines Punkts: vom Grund (h = 0) zur Farbe (h = 1) ---

const BLACK = [0, 0, 0];
const WHITE = [255, 255, 255];

test('on black ground a plain dot runs from black to white with its brightness', () => {
  assert.deepEqual(dotColor(0, WHITE, BLACK), [0, 0, 0]);
  assert.deepEqual(dotColor(0.5, WHITE, BLACK), [128, 128, 128]);
  assert.deepEqual(dotColor(1, WHITE, BLACK), [255, 255, 255]);
});

test('a full dot in green is exactly the brand green', () => {
  assert.deepEqual(dotColor(1, GREEN, BLACK), GREEN);
});

test('a green dot follows the wave like a plain one: its colour scales with its brightness', () => {
  assert.deepEqual(dotColor(0.5, GREEN, BLACK), [99, 128, 25]);
  assert.deepEqual(dotColor(0.2, GREEN, BLACK), [40, 51, 10]);
  assert.deepEqual(dotColor(0.8, GREEN, BLACK), [158, 204, 40]);
});

test('a dot the wave has emptied is the ground itself, also when it is green', () => {
  assert.deepEqual(dotColor(0, GREEN, BLACK), BLACK);
  assert.deepEqual(dotColor(0, GREEN, WHITE), WHITE);
});

test('on white ground the same dots are the negative: from white to black', () => {
  assert.deepEqual(dotColor(0, BLACK, WHITE), [255, 255, 255]);
  assert.deepEqual(dotColor(0.5, BLACK, WHITE), [128, 128, 128]);
  assert.deepEqual(dotColor(1, BLACK, WHITE), [0, 0, 0]);
});

test('on white ground a green dot runs from white to the brand green', () => {
  assert.deepEqual(dotColor(1, GREEN, WHITE), GREEN);
  assert.deepEqual(dotColor(0.5, GREEN, WHITE), [227, 255, 153]);
});

test('brightness beyond 0..1 is cut off', () => {
  assert.deepEqual(dotColor(1.8, WHITE, BLACK), [255, 255, 255]);
  assert.deepEqual(dotColor(-0.3, WHITE, BLACK), [0, 0, 0]);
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

// --- Hof: welche Punkte rund um ein Rechteck leuchten, und ab welcher Reichweite ---

// Rechteck über den Punkten (8..11, 8..11) eines 20 x 20 Rasters mit 6 px Abstand.
const BOX = { left: 48, top: 48, right: 66, bottom: 66 };

// Ziehung 0 heisst: jeder Punkt leuchtet, sobald die Reichweite seinen Ring erreicht.
function plan(overrides = {}) {
  return haloPlan({ cols: 20, rows: 20, cell: 6, rect: BOX, maxReach: 2, density: 1, random: () => 0, ...overrides });
}

function reachOf(entries, col, row) {
  const entry = entries.find((item) => item.index === indexOf(col, row));
  return entry ? entry.reach : null;
}

test('the halo leaves the dots under the rectangle alone', () => {
  const entries = plan();
  for (let col = 8; col <= 11; col += 1) {
    for (let row = 8; row <= 11; row += 1) {
      assert.equal(reachOf(entries, col, row), null, `dot (${col}, ${row}) is under the lettering`);
    }
  }
});

test('the halo grows outward: a dot lights when the reach arrives at its ring', () => {
  const entries = plan();
  // Zwei Ringe um 4 x 4 Punkte: 8 x 8 minus 4 x 4.
  assert.equal(entries.length, 48);
  assert.equal(new Set(entries.map((item) => item.index)).size, 48, 'no dot twice');
  assert.equal(reachOf(entries, 7, 9), 1, 'first ring');
  assert.equal(reachOf(entries, 7, 7), 1, 'corner of the first ring');
  assert.equal(reachOf(entries, 6, 12), 2, 'second ring');
});

test('the plan is sorted, so the dots can be switched on in order', () => {
  const draws = [0.1, 0.6, 0.3, 0.05, 0.45];
  let n = 0;
  const entries = plan({ maxReach: 6, density: 0.7, random: () => draws[(n += 1) % draws.length] });
  assert.ok(entries.length > 10);
  for (let i = 1; i < entries.length; i += 1) {
    assert.ok(entries[i - 1].reach <= entries[i].reach);
  }
});

test('the halo ends at its largest reach', () => {
  const entries = plan({ maxReach: 2 });
  assert.equal(reachOf(entries, 5, 9), null);
  assert.equal(reachOf(entries, 14, 9), null);
  assert.equal(reachOf(entries, 9, 5), null);
  assert.ok(entries.every((item) => item.reach <= 2));
});

test('a higher draw makes a dot light later', () => {
  // Dichte 0.5, Ziehung 0.25: der Punkt im Ring k leuchtet erst bei Reichweite 2 k.
  const entries = plan({ maxReach: 6, density: 0.5, random: () => 0.25 });
  assert.ok(Math.abs(reachOf(entries, 7, 9) - 2) < 1e-9, 'first ring at reach 2');
  assert.ok(Math.abs(reachOf(entries, 6, 9) - 4) < 1e-9, 'second ring at reach 4');
  assert.ok(Math.abs(reachOf(entries, 5, 9) - 6) < 1e-9, 'third ring at reach 6');
  assert.equal(reachOf(entries, 4, 9), null, 'fourth ring would need reach 8');
});

test('a dot whose draw is not below the density never lights', () => {
  assert.deepEqual(plan({ maxReach: 50, density: 0.5, random: () => 0.5 }), []);
});

test('the halo is loose: inner rings end up denser than outer ones', () => {
  let seed = 7;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const entries = haloPlan({
    cols: 200, rows: 200, cell: 6,
    rect: { left: 300, top: 300, right: 900, bottom: 900 },
    maxReach: 7, density: 0.7, random,
  });
  const perRing = new Map();
  for (const { index } of entries) {
    const col = index % 200;
    const row = Math.floor(index / 200);
    const ring = Math.max(50 - col, col - 150, 50 - row, row - 150);
    perRing.set(ring, (perRing.get(ring) || 0) + 1);
  }
  assert.ok(perRing.get(1) > perRing.get(3));
  assert.ok(perRing.get(3) > perRing.get(6));
  // Ring 1 hat 404 Punkte; am Ende leuchten rund 0.7 * (1 - 1/7) = 60 % davon.
  assert.ok(perRing.get(1) > 200 && perRing.get(1) < 285, `ring 1 has ${perRing.get(1)} lit dots`);
});

test('unless a largest reach is given, the halo keeps growing to the edge of the raster', () => {
  const entries = haloPlan({ cols: 20, rows: 20, cell: 6, rect: BOX, density: 1, random: () => 0 });
  // Alle Punkte ausser den 16 unter dem Rechteck.
  assert.equal(entries.length, 384);
  assert.equal(reachOf(entries, 0, 0), 8, 'the far corner lights when the reach arrives there');
  assert.equal(reachOf(entries, 19, 19), 8);
});

test('a halo at the edge of the raster only holds dots that exist', () => {
  const entries = haloPlan({
    cols: 20, rows: 20, cell: 6,
    rect: { left: 0, top: 0, right: 12, bottom: 12 },
    maxReach: 1, density: 1, random: () => 0,
  });
  // Punkte (0..2, 0..2) liegen darunter; der Ring hat nur rechts und unten Platz.
  assert.equal(entries.length, 7);
  assert.ok(entries.every((item) => item.index >= 0 && item.index < 400));
});

test('without a rectangle there is no halo', () => {
  assert.deepEqual(haloPlan({ cols: 20, rows: 20, cell: 6, rect: null }), []);
});

// --- Unterstreichung: eine Punktreihe unter einem Rechteck ---

// Rechteck über den Punkten (5..12, 8..9): die Reihe darunter ist Zeile 10.
const WORD = { left: 30, top: 48, right: 72, bottom: 57 };

function underline(overrides = {}) {
  return underlinePlan({ cols: 20, rows: 20, cell: 6, rect: WORD, random: () => 0.5, ...overrides });
}

test('the underline is the row of dots directly below the rectangle', () => {
  const entries = underline();
  assert.deepEqual(
    entries.map((item) => item.index).sort((a, b) => a - b),
    [5, 6, 7, 8, 9, 10, 11, 12].map((col) => indexOf(col, 10))
  );
});

test('the underline is one dot thin and complete: every dot of the row, no other', () => {
  const entries = underline({ random: Math.random });
  assert.equal(entries.length, 8);
  assert.ok(entries.every((item) => Math.floor(item.index / 20) === 10));
});

test('each underline dot lights at its own drawn moment between 0 and 1, in order', () => {
  const draws = [0.9, 0.2, 0.6, 0.1, 0.4, 0.8, 0.3, 0.7];
  let n = -1;
  const entries = underline({ random: () => draws[(n += 1)] });
  assert.deepEqual(entries.map((item) => item.reach), [...draws].sort((a, b) => a - b));
  assert.equal(entries[0].index, indexOf(8, 10), 'the dot that drew 0.1 comes first');
});

test('an underline that would lie below the raster is empty', () => {
  assert.deepEqual(underline({ rect: { left: 30, top: 100, right: 72, bottom: 115 } }), []);
});

test('an underline wider than the raster only holds dots that exist', () => {
  const entries = underline({ rect: { left: -50, top: 48, right: 500, bottom: 57 } });
  assert.equal(entries.length, 20);
});

test('without a rectangle there is no underline', () => {
  assert.deepEqual(underlinePlan({ cols: 20, rows: 20, cell: 6, rect: null }), []);
});

// Rechteck, in dem das Canvas auf der Seite steht (CSS-Pixel).
function shown(width, height, left = 0, top = 0) {
  return { left, top, width, height };
}

test('a canvas shown at its own size maps a touch to the same position', () => {
  assert.deepEqual(canvasPoint(shown(390, 731), 390, 731, 100, 600), { x: 100, y: 600 });
});

test('a canvas shown taller than it is drawn maps a touch back into the drawing', () => {
  // Telefon: gezeichnet 390 x 731, gezeigt 390 x 844 (Höhe hinter der Adressleiste).
  const point = canvasPoint(shown(390, 844), 390, 731, 195, 844);
  assert.equal(point.x, 195);
  assert.equal(point.y, 731);
  assert.equal(canvasPoint(shown(390, 844), 390, 731, 195, 422).y, 365.5);
});

test('a canvas that does not start at the window corner is offset first', () => {
  assert.deepEqual(canvasPoint(shown(200, 100, 50, 20), 400, 200, 150, 70), { x: 200, y: 100 });
});

test('a canvas without size maps to itself instead of dividing by zero', () => {
  assert.deepEqual(canvasPoint(shown(0, 0), 390, 731, 10, 20), { x: 10, y: 20 });
});
