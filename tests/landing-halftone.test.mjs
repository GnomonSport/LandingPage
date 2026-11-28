/**
 * Zweck: Tests für den Übergang vom Punktraster zum weissen Blatt.
 * Ausführen (im Repo-Root): node --test tests/
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  dotThreshold,
  farthestCorner,
  flipOrder,
  isOn,
  patchNoise,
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
test('no dot switches before the transition starts and all have switched when it ends', () => {
  for (const distanceRatio of [0, 0.5, 1]) {
    for (const patch of [0, 0.5, 1]) {
      for (const random of [0, 0.5, 1]) {
        const order = flipOrder({ distanceRatio, patch, random });
        assert.ok(order > 0 && order < 1, `order ${order}`);
        assert.equal(isOn(0, order), false);
        assert.equal(isOn(1, order), true);
      }
    }
  }
});

test('chance decides more than distance: the transition is not a round wave', () => {
  const nearUnlucky = flipOrder({ distanceRatio: 0, patch: 0.5, random: 1 });
  const farLucky = flipOrder({ distanceRatio: 1, patch: 0.5, random: 0 });
  assert.ok(farLucky < nearUnlucky, 'a lucky far dot switches before an unlucky near one');
});

test('with equal luck, dots nearer the click switch a little earlier', () => {
  const near = flipOrder({ distanceRatio: 0.1, patch: 0.5, random: 0.5 });
  const far = flipOrder({ distanceRatio: 0.9, patch: 0.5, random: 0.5 });
  assert.ok(near < far);
});

test('dots in the same patch tend to switch together', () => {
  const early = flipOrder({ distanceRatio: 0.5, patch: 0.1, random: 0.5 });
  const late = flipOrder({ distanceRatio: 0.5, patch: 0.9, random: 0.5 });
  assert.ok(early < late);
});

test('patchNoise stays within 0..1 and is the same for the same place', () => {
  for (let i = 0; i < 200; i += 1) {
    const value = patchNoise(i * 37.3, i * 11.7, 5);
    assert.ok(value >= 0 && value <= 1);
  }
  assert.equal(patchNoise(120, 340, 5), patchNoise(120, 340, 5));
});

test('patchNoise changes slowly from dot to dot but differs across the page', () => {
  let largestStep = 0;
  let min = 1;
  let max = 0;
  for (let x = 0; x < 1440; x += 6) {
    const here = patchNoise(x, 300, 5);
    const next = patchNoise(x + 6, 300, 5);
    largestStep = Math.max(largestStep, Math.abs(next - here));
    min = Math.min(min, here);
    max = Math.max(max, here);
  }
  assert.ok(largestStep < 0.1, `neighbouring dots differ by at most ${largestStep}`);
  assert.ok(max - min > 0.4, 'the page has early and late patches');
});

test('a different seed gives different patches', () => {
  assert.notEqual(patchNoise(120, 340, 5), patchNoise(120, 340, 6));
});

test('farthestCorner is the distance to the most distant corner of the canvas', () => {
  assert.equal(farthestCorner(0, 0, 300, 400), 500);
  assert.equal(farthestCorner(300, 400, 300, 400), 500);
  assert.equal(farthestCorner(150, 200, 300, 400), 250);
});
