/**
 * Zweck: Tests für den Übergang vom Punktraster zum weissen Blatt.
 * Ausführen (im Repo-Root): node --test tests/
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  dotThreshold,
  isOn,
  switchByLevel,
  wipeShare,
} from '../projects/_landing/halftone.js';

test('a dot is only ever on or off, never in between', () => {
  for (let level = 0; level <= 1; level += 0.05) {
    assert.equal(typeof isOn(level, 0.5), 'boolean');
  }
  assert.equal(isOn(0.49, 0.5), false);
  assert.equal(isOn(0.5, 0.5), true);
  assert.equal(isOn(0.9, 0.5), true);
});

test('every dot has a threshold strictly between 0 and 1', () => {
  assert.ok(dotThreshold(0) > 0);
  assert.ok(dotThreshold(1) < 1);
  assert.ok(dotThreshold(0) < dotThreshold(0.5) && dotThreshold(0.5) < dotThreshold(1));
});

test('at level 0 no dot is on and at level 1 every dot is on, whatever its threshold', () => {
  for (const random of [0, 0.001, 0.5, 0.999, 1]) {
    assert.equal(isOn(0, dotThreshold(random)), false);
    assert.equal(isOn(1, dotThreshold(random)), true);
  }
});

// flipOrder({ distanceRatio, patch, random }): der Zeitpunkt 0..1, zu dem ein
// Punkt im Seitenwechsel schaltet.
// --- Seitenwechsel in der Logik der Welle: die Helligkeit entscheidet ---

function run(values, count, options = {}) {
  const switched = options.switched || new Uint8Array(values.length);
  const fresh = switchByLevel({ values, switched, count, ...options });
  return { fresh: [...fresh].sort((a, b) => a - b), switched: [...switched] };
}

test('the darkest dots switch first', () => {
  const { fresh, switched } = run([0.9, 0.1, 0.5, 0.3], 2);
  assert.deepEqual(fresh, [1, 3]);
  assert.deepEqual(switched, [0, 1, 0, 1]);
});

test('on the way back the brightest dots switch first', () => {
  const { fresh } = run([0.9, 0.1, 0.5, 0.3], 2, { lowestFirst: false });
  assert.deepEqual(fresh, [0, 2]);
});

test('count is the total: dots that have switched stay switched and are not reported again', () => {
  const switched = new Uint8Array([0, 1, 0, 0]);
  const { fresh } = run([0.9, 0.1, 0.5, 0.3], 3, { switched });
  assert.deepEqual(fresh, [2, 3]);
  assert.deepEqual([...switched], [0, 1, 1, 1]);
});

test('a dot that has switched stays switched, also when the wave makes it bright again', () => {
  const switched = new Uint8Array(4);
  switchByLevel({ values: [0.9, 0.1, 0.5, 0.3], switched, count: 1 });
  // Die Welle ist weitergezogen: Punkt 1 ist jetzt der hellste.
  const fresh = switchByLevel({ values: [0.2, 1.0, 0.5, 0.3], switched, count: 2 });
  assert.deepEqual([...fresh], [0]);
  assert.deepEqual([...switched], [1, 1, 0, 0]);
});

test('with count 0 nothing switches, with the full count everything does', () => {
  assert.deepEqual(run([0.9, 0.1, 0.5], 0).fresh, []);
  assert.deepEqual(run([0.9, 0.1, 0.5], 3).switched, [1, 1, 1]);
  assert.deepEqual(run([0.9, 0.1, 0.5], 99).switched, [1, 1, 1]);
});

test('brightness beyond 0..1 counts as black or white', () => {
  assert.deepEqual(run([1.7, -0.4, 0.5], 1).fresh, [1]);
  assert.deepEqual(run([1.7, -0.4, 0.5], 1, { lowestFirst: false }).fresh, [0]);
});

test('about the asked number of dots switches, also on a large raster', () => {
  let seed = 3;
  const values = Array.from({ length: 40000 }, () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  });
  const switched = new Uint8Array(values.length);
  const fresh = switchByLevel({ values, switched, count: 10000 });
  assert.ok(fresh.length >= 10000 && fresh.length < 10100, `${fresh.length} dots switched`);
  const darkestLeft = Math.min(...values.filter((value, index) => switched[index] === 0));
  const brightestGone = Math.max(...values.filter((value, index) => switched[index] === 1));
  assert.ok(brightestGone <= darkestLeft + 1 / 2048, 'the switched dots are the darkest ones');
});

// --- Tempo des Seitenwechsels: langsam beginnen, dann immer schneller ---

test('the change starts with no dot switched and ends with all of them', () => {
  assert.equal(wipeShare(0), 0);
  assert.equal(wipeShare(1), 1);
});

test('the change starts slowly: after a quarter of the time few dots have switched', () => {
  assert.ok(wipeShare(0.25) > 0 && wipeShare(0.25) < 0.06);
  assert.ok(wipeShare(0.5) < 0.25);
});

test('the change keeps getting faster: each quarter switches more dots than the one before', () => {
  const quarters = [0.25, 0.5, 0.75, 1].map((time, i, all) => wipeShare(time) - wipeShare(i === 0 ? 0 : all[i - 1]));
  assert.ok(quarters[0] < quarters[1] && quarters[1] < quarters[2] && quarters[2] < quarters[3]);
});

test('time before the start or after the end is cut off', () => {
  assert.equal(wipeShare(-0.5), 0);
  assert.equal(wipeShare(1.5), 1);
});
