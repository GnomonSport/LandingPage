/**
 * Zweck: Tests für den Übergang vom Punktraster zum weissen Blatt.
 * Ausführen (im Repo-Root): node --test tests/
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  coverLevel,
  coveredRadius,
  easeWipe,
  farthestCorner,
  mixToPaper,
  wipeFront,
} from '../projects/_landing/halftone.js';

test('ahead of the front a dot is untouched', () => {
  assert.equal(coverLevel(500, 300, 100), 0);
  assert.equal(coverLevel(300, 300, 100), 0);
});

test('a full band behind the front a dot is fully covered', () => {
  assert.equal(coverLevel(200, 300, 100), 1);
  assert.equal(coverLevel(0, 300, 100), 1);
});

test('inside the band the cover rises smoothly towards the origin', () => {
  const outer = coverLevel(280, 300, 100);
  const middle = coverLevel(250, 300, 100);
  const inner = coverLevel(220, 300, 100);
  assert.ok(outer > 0 && outer < middle && middle < inner && inner < 1);
  assert.equal(middle, 0.5);
});

test('the front starts at the origin and ends one band beyond the farthest dot', () => {
  assert.equal(wipeFront(0, 1000, 200), 0);
  assert.equal(wipeFront(1, 1000, 200), 1200);
  assert.equal(coverLevel(1000, wipeFront(1, 1000, 200), 200), 1);
});

test('progress outside 0..1 is clamped', () => {
  assert.equal(wipeFront(-0.5, 1000, 200), 0);
  assert.equal(wipeFront(3, 1000, 200), 1200);
});

test('an uncovered dot keeps its radius', () => {
  assert.equal(coveredRadius(0, 2.1, 6), 2.1);
});

test('a fully covered dot is large enough to close the gaps to its neighbours', () => {
  // Die Ecke der Rasterzelle liegt cell / √2 vom Punkt entfernt.
  assert.ok(coveredRadius(1, 2.1, 6) >= 6 * Math.SQRT1_2);
});

test('the radius grows with the cover', () => {
  assert.ok(coveredRadius(0.3, 2.1, 6) < coveredRadius(0.6, 2.1, 6));
});

test('farthestCorner is the distance to the most distant corner of the canvas', () => {
  assert.equal(farthestCorner(0, 0, 300, 400), 500);
  assert.equal(farthestCorner(300, 400, 300, 400), 500);
  assert.equal(farthestCorner(150, 200, 300, 400), 250);
});

test('mixToPaper leaves the colour alone at 0 and gives white paper at 1', () => {
  assert.deepEqual(mixToPaper([80, 120, 30], 0), [80, 120, 30]);
  assert.deepEqual(mixToPaper([80, 120, 30], 1), [255, 255, 255]);
  assert.deepEqual(mixToPaper([55, 55, 55], 0.5), [155, 155, 155]);
});

test('the transition starts and ends gently instead of jumping', () => {
  assert.equal(easeWipe(0), 0);
  assert.equal(easeWipe(1), 1);
  assert.equal(easeWipe(0.5), 0.5);
  assert.ok(easeWipe(0.1) < 0.1, 'slow start');
  assert.ok(easeWipe(0.9) > 0.9, 'slow end');
});

test('the eased transition never runs backwards and stays within 0..1', () => {
  let previous = 0;
  for (let t = -0.2; t <= 1.2; t += 0.05) {
    const eased = easeWipe(t);
    assert.ok(eased >= previous && eased >= 0 && eased <= 1);
    previous = eased;
  }
});
