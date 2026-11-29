/**
 * Zweck: Schalten der Rasterpunkte. Ein Punkt ist immer ganz an oder ganz aus,
 * nie dazwischen. Das gilt für die Mausspur (Schwelle je Punkt) und für den
 * Übergang vom Punktraster zum weissen Blatt und zurück: dort entscheidet die
 * Helligkeit, welche Punkte als nächste schalten, also die Welle im Hintergrund.
 * Nur Berechnung, kein Canvas.
 */

// Feinheit, mit der die Helligkeit beim Seitenwechsel verglichen wird.
const LEVELS = 4096;
// Tempo des Seitenwechsels: je höher, desto langsamer der Beginn und schneller das Ende.
const WIPE_ACCELERATION = 2.5;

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
 * Anteil der Punkte (0..1), die nach dem Anteil time (0..1) der Dauer des
 * Seitenwechsels geschaltet haben: nach dem Klick langsam, dann immer schneller.
 */
export function wipeShare(time) {
  return Math.pow(clamp01(time), WIPE_ACCELERATION);
}

/**
 * Seitenwechsel in der Logik der Welle: schaltet weitere Punkte, bis insgesamt
 * count Punkte geschaltet sind. Es kommen die dunkelsten zuerst (lowestFirst)
 * oder die hellsten; values ist die Helligkeit je Punkt (0..1), wie sie die
 * Welle gerade hinterlassen hat. switched (Uint8Array, 1 = geschaltet) wird
 * nachgeführt: ein geschalteter Punkt bleibt es, auch wenn die Welle ihn danach
 * wieder heller oder dunkler macht. Punkte fast gleicher Helligkeit schalten
 * zusammen, deshalb können es etwas mehr als count werden.
 * Gibt die Indizes der neu geschalteten Punkte zurück.
 */
export function switchByLevel({ values, switched, count, lowestFirst = true }) {
  const total = values.length;
  let done = 0;
  const histogram = new Uint32Array(LEVELS);
  const levels = new Uint16Array(total);
  for (let index = 0; index < total; index += 1) {
    if (switched[index] === 1) {
      done += 1;
      continue;
    }
    const value = clamp01(values[index]);
    const level = Math.min(LEVELS - 1, Math.floor((lowestFirst ? value : 1 - value) * LEVELS));
    levels[index] = level;
    histogram[level] += 1;
  }

  const wanted = Math.min(total, count) - done;
  const fresh = [];
  if (wanted <= 0) {
    return fresh;
  }
  // Tiefste Stufe, mit der genügend Punkte zusammenkommen.
  let cutoff = 0;
  let reached = histogram[0];
  while (reached < wanted && cutoff < LEVELS - 1) {
    cutoff += 1;
    reached += histogram[cutoff];
  }
  for (let index = 0; index < total; index += 1) {
    if (switched[index] !== 1 && levels[index] <= cutoff) {
      switched[index] = 1;
      fresh.push(index);
    }
  }
  return fresh;
}
