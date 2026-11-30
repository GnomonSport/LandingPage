/**
 * Zweck: Leuchten der Rasterpunkte: die Spur des Mauszeigers und der Hof um
 * den Schriftzug. Enthält nur Berechnung (kein DOM, kein Canvas): welche Punkte
 * wie stark leuchten, wie das Leuchten abklingt und welche Farbe ein Punkt erhält.
 */

// Unterhalb dieser Stärke gilt ein Punkt wieder als grau.
const MIN_GLOW = 0.01;

/**
 * Farbe eines Punkts mit Helligkeit h (0..1): bei 0 der Grund (der Punkt ist
 * nicht zu sehen), bei 1 die volle Farbe. color ist die Farbe des Punkts (die
 * Rasterfarbe oder das Grün), ground die Farbe des Grunds. Weil nur h die Farbe
 * abstuft, verändert die Welle im Hintergrund (sie ändert h) grüne Punkte gleich
 * wie alle anderen, auf schwarzem wie auf weissem Grund.
 */
export function dotColor(h, color, ground) {
  const t = Math.min(1, Math.max(0, h));
  return [
    Math.round(ground[0] + (color[0] - ground[0]) * t),
    Math.round(ground[1] + (color[1] - ground[1]) * t),
    Math.round(ground[2] + (color[2] - ground[2]) * t),
  ];
}

// Hof: Dichte direkt am Rechteck, wenn der Hof sehr weit gewachsen ist.
const HALO_DENSITY = 0.7;

/**
 * Plan für den Hof um ein Rechteck (rect in Pixeln: left, top, right, bottom).
 * Punkte unter dem Rechteck bleiben aus. Darum herum liegen Ringe, je einen Punkt
 * breit. Der Hof wächst mit der Reichweite r (in Ringen): im Ring k leuchtet dann
 * der Anteil density * (1 - k / r) der Punkte, also innen dicht und aussen locker.
 * Welche Punkte das sind, entscheidet random (eine Zahl 0..1 je Punkt).
 * Gibt [{ index, reach }] zurück, aufsteigend nach reach: der Punkt index schaltet
 * ein, sobald die Reichweite reach erreicht ist. Ohne maxReach wächst der Hof bis
 * an den Rand des Rasters; mit maxReach fehlen die Punkte, die erst später leuchten.
 */
export function haloPlan({
  cols,
  rows,
  cell,
  rect,
  maxReach = Infinity,
  density = HALO_DENSITY,
  random = Math.random,
}) {
  if (!rect) {
    return [];
  }
  // Punkte, die unter dem Rechteck liegen.
  const c0 = Math.ceil(rect.left / cell);
  const c1 = Math.floor(rect.right / cell);
  const r0 = Math.ceil(rect.top / cell);
  const r1 = Math.floor(rect.bottom / cell);
  const rings = Number.isFinite(maxReach) ? Math.floor(maxReach) : Math.max(cols, rows);
  const plan = [];
  for (let r = Math.max(0, r0 - rings); r <= Math.min(rows - 1, r1 + rings); r += 1) {
    for (let c = Math.max(0, c0 - rings); c <= Math.min(cols - 1, c1 + rings); c += 1) {
      const ring = Math.max(c0 - c, c - c1, r0 - r, r - r1);
      if (ring < 1) {
        continue;
      }
      const draw = random();
      if (draw >= density) {
        continue;
      }
      // density * (1 - ring / reach) > draw, nach reach aufgelöst.
      const reach = ring / (1 - draw / density);
      if (reach <= maxReach) {
        plan.push({ index: r * cols + c, reach });
      }
    }
  }
  plan.sort((a, b) => a.reach - b.reach);
  return plan;
}

/**
 * Plan für eine Unterstreichung: die Punktreihe direkt unter dem Rechteck (rect in
 * Pixeln), so breit wie dieses. Jeder Punkt der Reihe schaltet zu seinem eigenen,
 * mit random gezogenen Zeitpunkt (reach 0..1) ein. Gibt [{ index, reach }] zurück,
 * aufsteigend nach reach.
 */
export function underlinePlan({ cols, rows, cell, rect, random = Math.random }) {
  if (!rect) {
    return [];
  }
  const row = Math.floor(rect.bottom / cell) + 1;
  if (row < 0 || row >= rows) {
    return [];
  }
  const c0 = Math.max(0, Math.ceil(rect.left / cell));
  const c1 = Math.min(cols - 1, Math.floor(rect.right / cell));
  const plan = [];
  for (let c = c0; c <= c1; c += 1) {
    plan.push({ index: row * cols + c, reach: random() });
  }
  plan.sort((a, b) => a.reach - b.reach);
  return plan;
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
 * Position im Fenster (clientX, clientY) als Position im gezeichneten Raster.
 * rect ist das Rechteck, in dem das Canvas auf der Seite steht; canvasWidth und
 * canvasHeight sind die Grösse, in der es gezeichnet ist. Stehen beide nicht im
 * gleichen Massstab, liegt die Spur sonst neben dem Finger.
 */
export function canvasPoint(rect, canvasWidth, canvasHeight, clientX, clientY) {
  const scaleX = rect.width > 0 ? canvasWidth / rect.width : 1;
  const scaleY = rect.height > 0 ? canvasHeight / rect.height : 1;
  return {
    x: (clientX - rect.left) * scaleX,
    y: (clientY - rect.top) * scaleY,
  };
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
  // Anzahl leuchtender Punkte, die nicht gehalten sind und deshalb noch abklingen.
  let fading = 0;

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
   * Die Punkte in held (Indizes) bleiben voll an, solange sie mitgegeben werden.
   * Gibt die Indizes zurück, deren Wert sich geändert hat.
   */
  function step({ dtMs = 0, segments = [], held = [] } = {}) {
    const touched = collectTouched(segments);
    const heldSet = new Set();
    for (let i = 0; i < held.length; i += 1) {
      const index = held[i];
      if (Number.isInteger(index) && index >= 0 && index < values.length) {
        touched.add(index);
        heldSet.add(index);
      }
    }
    const heldCount = heldSet.size;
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
    fading = active.length - heldCount;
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
    // Ruhig: ohne neue Eingabe ändert sich nichts mehr (nichts klingt ab).
    isSettled() {
      return fading === 0;
    },
  };
}
