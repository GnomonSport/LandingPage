/**
 * Zweck: Leuchten der Rasterpunkte rund um den Mauszeiger.
 * Enthält nur Berechnung (kein DOM, kein Canvas): welche Punkte wie stark
 * leuchten, wie das Leuchten abklingt und welche Farbe ein Punkt erhält.
 */

// Anteil des Radius, in dem die Punkte voll leuchten; danach weicher Auslauf.
const CORE_RATIO = 0.35;
// Unterhalb dieser Stärke gilt ein Punkt wieder als grau.
const MIN_GLOW = 0.01;

export function glowFalloff(distance, radius) {
  if (!(radius > 0) || distance >= radius) {
    return 0;
  }
  const core = radius * CORE_RATIO;
  if (distance <= core) {
    return 1;
  }
  const t = (distance - core) / (radius - core);
  return 1 - t * t * (3 - 2 * t);
}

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
 */
export function createGlowField({ cols, rows, cell, radius, halfLifeMs }) {
  const values = new Float64Array(Math.max(0, cols * rows));
  let active = [];

  // Punkte im Radius um den Zeiger mit ihrer Leuchtstärke.
  function collectHeld(pointer) {
    const held = new Map();
    if (!pointer) {
      return held;
    }
    const cMin = Math.max(0, Math.ceil((pointer.x - radius) / cell));
    const cMax = Math.min(cols - 1, Math.floor((pointer.x + radius) / cell));
    const rMin = Math.max(0, Math.ceil((pointer.y - radius) / cell));
    const rMax = Math.min(rows - 1, Math.floor((pointer.y + radius) / cell));
    for (let r = rMin; r <= rMax; r += 1) {
      for (let c = cMin; c <= cMax; c += 1) {
        const strength = glowFalloff(
          Math.hypot(c * cell - pointer.x, r * cell - pointer.y),
          radius
        );
        if (strength >= MIN_GLOW) {
          held.set(r * cols + c, strength);
        }
      }
    }
    return held;
  }

  /**
   * Ein Zeitschritt: bestehendes Leuchten klingt ab, Punkte unter dem Zeiger
   * leuchten (wieder) auf. Gibt die Indizes zurück, deren Wert sich geändert hat.
   */
  function step({ dtMs = 0, pointer = null } = {}) {
    const held = collectHeld(pointer);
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
      const strength = held.get(index);
      if (strength !== undefined) {
        held.delete(index);
        if (strength > next) {
          next = strength;
        }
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
    for (const [index, strength] of held) {
      values[index] = strength;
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
