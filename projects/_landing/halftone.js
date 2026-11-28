/**
 * Zweck: Übergang vom Punktraster zum weissen Blatt (und zurück).
 * Eine Welle läuft vom Klickpunkt nach aussen; hinter ihr wachsen die Punkte,
 * bis sie sich berühren und die Fläche weiss ist. Nur Berechnung, kein Canvas.
 */

function clamp01(value) {
  return Math.min(1, Math.max(0, value));
}

/**
 * Deckung eines Punkts (0 = Rasterpunkt wie bisher, 1 = Papier).
 * distance: Abstand des Punkts vom Ursprung, front: Radius der Welle,
 * band: Breite des Übergangs hinter der Welle.
 */
export function coverLevel(distance, front, band) {
  const t = clamp01((front - distance) / band);
  return t * t * (3 - 2 * t);
}

// Zeitlicher Verlauf des Übergangs: ruhig anlaufen, ruhig auslaufen.
export function easeWipe(progress) {
  const t = clamp01(progress);
  return t * t * (3 - 2 * t);
}

// Radius der Welle beim Fortschritt 0..1. Am Ende liegt auch der fernste Punkt
// eine ganze Bandbreite hinter der Welle, also voll gedeckt.
export function wipeFront(progress, maxDistance, band) {
  return clamp01(progress) * (maxDistance + band);
}

// Radius eines Punkts bei gegebener Deckung. Voll gedeckt reicht er bis über
// die Ecke seiner Rasterzelle, damit zwischen den Punkten nichts offen bleibt.
export function coveredRadius(level, dotRadius, cell) {
  const full = cell * Math.SQRT1_2 + 0.5;
  return dotRadius + (full - dotRadius) * clamp01(level);
}

// Abstand vom Punkt (x, y) zur fernsten Ecke der Fläche.
export function farthestCorner(x, y, width, height) {
  const dx = Math.max(x, width - x);
  const dy = Math.max(y, height - y);
  return Math.hypot(dx, dy);
}

// Farbe eines Punkts auf dem Weg zum Papierweiss.
export function mixToPaper(rgb, level) {
  const t = clamp01(level);
  return [
    Math.round(rgb[0] + (255 - rgb[0]) * t),
    Math.round(rgb[1] + (255 - rgb[1]) * t),
    Math.round(rgb[2] + (255 - rgb[2]) * t),
  ];
}
