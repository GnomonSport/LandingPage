/**
 * Zweck: Übergang vom Punktraster zum weissen Blatt (und zurück).
 * Die Punkte schalten einer nach dem anderen auf Weiss, bis die Fläche Papier
 * ist. Ein Punkt ist immer ganz an oder ganz aus, nie dazwischen. Die
 * Reihenfolge ist vor allem Zufall, dazu unregelmässige Flecken und nur leicht
 * die Nähe zum Klickpunkt. Nur Berechnung, kein Canvas.
 */

// Anteile an der Reihenfolge: Zufall je Punkt, Flecken, Abstand vom Klickpunkt.
const WEIGHT_RANDOM = 0.5;
const WEIGHT_PATCH = 0.35;
const WEIGHT_DISTANCE = 0.15;
// Grösse der Flecken in Pixeln.
const PATCH_SIZE = 150;

function clamp01(value) {
  return Math.min(1, Math.max(0, value));
}

// Schwelle eines Punkts aus einer Zufallszahl 0..1. Sie liegt immer echt
// zwischen 0 und 1: bei Stand 0 ist kein Punkt an, bei Stand 1 sind es alle.
export function dotThreshold(random) {
  return 0.05 + 0.9 * clamp01(random);
}

// Ein Punkt schaltet, sobald der Stand seine Schwelle erreicht.
export function isOn(level, threshold) {
  return level >= threshold;
}

/**
 * Zeitpunkt (echt zwischen 0 und 1), zu dem ein Punkt im Seitenwechsel schaltet.
 * distanceRatio: Abstand vom Klickpunkt, 0..1 der Strecke zur fernsten Ecke;
 * patch: Wert des Flecks, in dem der Punkt liegt (patchNoise); random: Zufall.
 */
export function flipOrder({ distanceRatio, patch, random }) {
  const mixed =
    WEIGHT_RANDOM * clamp01(random) +
    WEIGHT_PATCH * clamp01(patch) +
    WEIGHT_DISTANCE * clamp01(distanceRatio);
  return 0.02 + 0.96 * mixed;
}

function hash(ix, iy, seed) {
  const s = Math.sin(ix * 127.1 + iy * 311.7 + seed * 74.7) * 43758.5453123;
  return s - Math.floor(s);
}

function smooth(t) {
  return t * t * (3 - 2 * t);
}

// Weiches Rauschen 0..1 über der Fläche: unregelmässige Flecken, die von Punkt
// zu Punkt nur wenig ändern. seed wählt ein anderes Muster.
export function patchNoise(x, y, seed = 0) {
  const fx = x / PATCH_SIZE;
  const fy = y / PATCH_SIZE;
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const tx = smooth(fx - x0);
  const ty = smooth(fy - y0);
  const top = hash(x0, y0, seed) + (hash(x0 + 1, y0, seed) - hash(x0, y0, seed)) * tx;
  const bottom = hash(x0, y0 + 1, seed) + (hash(x0 + 1, y0 + 1, seed) - hash(x0, y0 + 1, seed)) * tx;
  return clamp01(top + (bottom - top) * ty);
}

// Abstand vom Punkt (x, y) zur fernsten Ecke der Fläche.
export function farthestCorner(x, y, width, height) {
  const dx = Math.max(x, width - x);
  const dy = Math.max(y, height - y);
  return Math.hypot(dx, dy);
}
