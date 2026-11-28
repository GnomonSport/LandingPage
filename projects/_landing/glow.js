/**
 * Zweck: Leuchten der Rasterpunkte rund um den Mauszeiger.
 * Enthält nur Berechnung (kein DOM, kein Canvas): welche Punkte wie stark
 * leuchten, wie das Leuchten abklingt und welche Farbe ein Punkt erhält.
 */

// Unterhalb dieser Stärke gilt ein Punkt wieder als grau.
const MIN_GLOW = 0.01;

// Wie weit ein leuchtender Punkt zusätzlich aufgehellt wird (0 = gar nicht,
// 1 = alle Punkte gleich hell). Ohne Aufhellung wirkt das Grün matt.
const GLOW_LIFT = 0.5;

/**
 * Farbe eines Punkts mit Helligkeit h (0..1) und Leuchtstärke glow (0..1).
 * Ohne Leuchten grau wie bisher. Bei vollem Leuchten das Grün, wobei der Punkt
 * um GLOW_LIFT aufgehellt wird: weisse Punkte werden genau grün, dunkle
 * leuchten mit, bleiben aber dunkler als helle.
 */
export function mixDotColor(h, glow, color) {
  const grey = h * 255;
  const lit = h + (1 - h) * GLOW_LIFT;
  return [
    Math.round(grey + (color[0] * lit - grey) * glow),
    Math.round(grey + (color[1] * lit - grey) * glow),
    Math.round(grey + (color[2] * lit - grey) * glow),
  ];
}

export function parseHexColor(value) {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(String(value).trim());
  if (!match) {
    return null;
  }
  return [
    Number.parseInt(match[1], 16),
    Number.parseInt(match[2], 16),
    Number.parseInt(match[3], 16),
  ];
}

/**
 * Leuchtfeld über einem Raster aus cols x rows Punkten im Abstand cell.
 * Punkt (c, r) liegt bei (c * cell, r * cell) und hat den Index r * cols + c.
 * Der Zeiger hinterlässt eine Spur wie ein Kondensstreifen: genau einen Punkt
 * breit, nur dort, wo er entlangzieht, und danach klingt sie ab.
 */
export function createGlowField({ cols, rows, cell, halfLifeMs }) {
  const values = new Float64Array(Math.max(0, cols * rows));
  let active = [];

  // Punkte auf den Strecken: pro Schritt entlang der längeren Achse genau einer.
  function collectTouched(segments) {
    const touched = new Set();
    for (let s = 0; s < segments.length; s += 1) {
      const { from, to } = segments[s];
      const c0 = Math.round(from.x / cell);
      const r0 = Math.round(from.y / cell);
      const c1 = Math.round(to.x / cell);
      const r1 = Math.round(to.y / cell);
      const steps = Math.max(Math.abs(c1 - c0), Math.abs(r1 - r0));
      for (let i = 0; i <= steps; i += 1) {
        const t = steps === 0 ? 0 : i / steps;
        const c = Math.round(c0 + (c1 - c0) * t);
        const r = Math.round(r0 + (r1 - r0) * t);
        if (c >= 0 && c < cols && r >= 0 && r < rows) {
          touched.add(r * cols + c);
        }
      }
    }
    return touched;
  }

  /**
   * Ein Zeitschritt: bestehendes Leuchten klingt ab, Punkte entlang der
   * Strecken (segments: [{ from: {x, y}, to: {x, y} }]) leuchten auf.
   * Gibt die Indizes zurück, deren Wert sich geändert hat.
   */
  function step({ dtMs = 0, segments = [] } = {}) {
    const touched = collectTouched(segments);
    const factor = dtMs > 0 ? Math.pow(0.5, dtMs / halfLifeMs) : 1;
    const changed = [];
    const nextActive = [];

    for (let i = 0; i < active.length; i += 1) {
      const index = active[i];
      const before = values[index];
      let next = before * factor;
      if (next < MIN_GLOW) {
        next = 0;
      }
      if (touched.delete(index)) {
        next = 1;
      }
      if (next !== before) {
        values[index] = next;
        changed.push(index);
      }
      if (next > 0) {
        nextActive.push(index);
      }
    }

    // Übrig sind Punkte, die bisher nicht leuchteten.
    for (const index of touched) {
      values[index] = 1;
      changed.push(index);
      nextActive.push(index);
    }

    active = nextActive;
    return changed;
  }

  return {
    step,
    glowAt(index) {
      return values[index] || 0;
    },
    isIdle() {
      return active.length === 0;
    },
  };
}
