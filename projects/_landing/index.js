/**
 * Zweck: Einstiegspunkt für das Landing-Projekt.
 * Rendert ein rundes Pixelraster (weiss) auf schwarzem Hintergrund im Browserfenster,
 * unten die Liste der Projekte und Seiten.
 * Beim Wechsel auf eine Seite wachsen die Punkte zum weissen Blatt (leave).
 */

import { createLinkRow } from '../../page.js';
import { createRasterController } from './controller.js';
import { parseHexColor } from './glow.js';

const RASTER_PIXEL_SIZE = 6;
const CONTACT_MAIL = 'info@gnomonpractice.com';
const CONTACT_PLACE = 'Zürich, Schweiz';
// Solange das Raster gedeckt ist, sind Schriftzug und Bedienelemente ausgeblendet (style.css).
const COVERED_CLASS = 'raster-covered';

let cleanup = null;
// Übergänge der gerade angezeigten Startseite (für leave und restore).
let transitions = null;

function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function mount({ appRoot, projectLinks = [], origin = null, entering = false }) {
  appRoot.textContent = '';
  appRoot.style.background = '#000000';

  // Rückkehr von einem Blatt: die Seite beginnt gedeckt (weiss, ohne Schrift)
  // und löst sich dann in Punkte auf. Die Klasse muss vor dem Aufbau stehen,
  // damit Schriftzug und Liste weich einblenden statt zu springen.
  if (entering) {
    document.body.classList.add(COVERED_CLASS);
  }

  const canvas = document.createElement('canvas');
  canvas.style.display = 'block';
  canvas.style.width = '100vw';
  canvas.style.height = '100vh';
  canvas.setAttribute('aria-hidden', 'true');
  appRoot.appendChild(canvas);

  // Das Grün kommt aus style.css (--brand-green), damit Raster und Titel dasselbe verwenden.
  const brandGreen = parseHexColor(
    getComputedStyle(document.documentElement).getPropertyValue('--brand-green')
  );
  const rasterController = createRasterController({
    canvas,
    pixelSize: RASTER_PIXEL_SIZE,
    ...(brandGreen ? { glowColor: brandGreen } : {}),
  });
  rasterController.resize();
  window.addEventListener('resize', rasterController.resize);

  // Mausspur: Punkte auf dem Weg des Zeigers werden grün und klingen danach ab.
  function handlePointerAt(event) {
    const rect = canvas.getBoundingClientRect();
    rasterController.setPointer(event.clientX - rect.left, event.clientY - rect.top);
  }
  function handlePointerGone() {
    rasterController.clearPointer();
  }
  function handlePointerUp(event) {
    // Ein Finger, der abhebt, ist weg; eine Maus bleibt auf der Seite.
    if (event.pointerType !== 'mouse') {
      rasterController.clearPointer();
    }
  }
  window.addEventListener('pointermove', handlePointerAt);
  window.addEventListener('pointerdown', handlePointerAt);
  window.addEventListener('pointerup', handlePointerUp);
  window.addEventListener('pointercancel', handlePointerGone);
  window.addEventListener('blur', handlePointerGone);
  document.documentElement.addEventListener('pointerleave', handlePointerGone);

  // Unten: Projekte, Seiten und Kontakt als Zeilen mit feinen Linien.
  const panel = document.createElement('nav');
  panel.className = 'landing-panel landing-chrome row-list';
  panel.setAttribute('aria-label', 'Projekte und Kontakt');

  const projects = projectLinks.filter((link) => link.kind !== 'page');
  const pages = projectLinks.filter((link) => link.kind === 'page');
  const rows = [...projects, ...pages].map((link) => ({
    title: link.title,
    summary: link.summary,
    aside: link.domain,
    href: link.href,
  }));
  rows.push({
    title: 'Kontakt',
    summary: CONTACT_MAIL,
    aside: CONTACT_PLACE,
    href: `mailto:${CONTACT_MAIL}`,
  });
  for (let i = 0; i < rows.length; i += 1) {
    panel.appendChild(createLinkRow(rows[i]));
  }
  appRoot.appendChild(panel);

  // Der Schriftzug steht in der Mitte der Fläche über der Liste.
  const root = document.documentElement;
  function updatePanelHeight() {
    root.style.setProperty('--landing-panel-h', `${panel.offsetHeight}px`);
  }
  updatePanelHeight();
  window.addEventListener('resize', updatePanelHeight);

  // Übergänge: beim Verlassen wächst das Raster zum weissen Blatt, bei der
  // Rückkehr löst es sich wieder in Punkte auf.
  transitions = {
    leave(from) {
      document.body.classList.add(COVERED_CLASS);
      return rasterController.wipeTo(1, { origin: from, instant: prefersReducedMotion() });
    },
    restore() {
      document.body.classList.remove(COVERED_CLASS);
      rasterController.wipeTo(0, { instant: prefersReducedMotion() });
    },
  };
  if (entering) {
    rasterController.wipeTo(1, { instant: true });
    window.requestAnimationFrame(() => {
      document.body.classList.remove(COVERED_CLASS);
      rasterController.wipeTo(0, { origin, instant: prefersReducedMotion() });
    });
  }

  cleanup = () => {
    window.removeEventListener('resize', rasterController.resize);
    window.removeEventListener('pointermove', handlePointerAt);
    window.removeEventListener('pointerdown', handlePointerAt);
    window.removeEventListener('pointerup', handlePointerUp);
    window.removeEventListener('pointercancel', handlePointerGone);
    window.removeEventListener('blur', handlePointerGone);
    document.documentElement.removeEventListener('pointerleave', handlePointerGone);
    window.removeEventListener('resize', updatePanelHeight);
    root.style.removeProperty('--landing-panel-h');
    document.body.classList.remove(COVERED_CLASS);
    transitions = null;
    rasterController.destroy();
    panel.remove();
    canvas.remove();
    appRoot.style.background = '';
  };
}

// Vor dem Wechsel auf eine andere Seite: das Raster wird zum weissen Blatt.
export function leave({ origin = null } = {}) {
  return transitions ? transitions.leave(origin) : Promise.resolve();
}

// Der Wechsel wurde abgebrochen: zurück zum Raster.
export function restore() {
  if (transitions) {
    transitions.restore();
  }
}

export function unmount() {
  if (cleanup) {
    cleanup();
    cleanup = null;
  }
}
