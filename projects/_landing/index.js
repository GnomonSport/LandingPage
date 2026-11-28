/**
 * Zweck: Einstiegspunkt für das Landing-Projekt.
 * Rendert ein rundes Pixelraster (weiss) auf schwarzem Hintergrund im Browserfenster,
 * darüber den Schalter für den Wind und unten die Liste der Projekte und Seiten.
 * Beim Wechsel auf eine Seite wachsen die Punkte zum weissen Blatt (leave).
 */

import { createToggleButton } from '../../lib.js';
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

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function createVerticalSlider({
  label,
  min,
  max,
  initialValue,
  onInput,
}) {
  const root = document.createElement('div');
  root.style.position = 'relative';
  root.style.width = '4.8rem';
  root.style.height = '10.5rem';
  root.style.isolation = 'isolate';
  root.style.pointerEvents = 'auto';

  const text = document.createElement('div');
  text.textContent = label;
  text.style.position = 'absolute';
  text.style.top = '0.1rem';
  text.style.left = '0';
  text.style.width = '100%';
  text.style.textAlign = 'center';
  text.style.fontFamily = '"Helvetica Neue", Helvetica, Arial, sans-serif';
  text.style.fontSize = '0.62rem';
  text.style.fontWeight = '500';
  text.style.lineHeight = '1';
  text.style.textTransform = 'lowercase';
  text.style.color = '#ffffff';
  text.style.mixBlendMode = 'difference';
  text.style.pointerEvents = 'none';
  text.style.display = 'none';
  root.appendChild(text);

  const track = document.createElement('div');
  track.style.position = 'absolute';
  track.style.left = '50%';
  track.style.top = '1.35rem';
  track.style.bottom = '0.1rem';
  track.style.width = '1rem';
  track.style.transform = 'translateX(-50%)';
  track.style.border = '1px solid #ffffff';
  track.style.background = 'transparent';
  track.style.boxSizing = 'border-box';
  track.style.cursor = 'ns-resize';
  root.appendChild(track);

  const fill = document.createElement('div');
  fill.style.position = 'absolute';
  fill.style.left = '0';
  fill.style.right = '0';
  fill.style.bottom = '0';
  fill.style.height = '0%';
  fill.style.background = '#ffffff';
  track.appendChild(fill);

  const handle = document.createElement('div');
  handle.style.position = 'absolute';
  handle.style.left = '50%';
  handle.style.width = '1.2rem';
  handle.style.height = '0.2rem';
  handle.style.border = '1px solid #ffffff';
  handle.style.background = '#ffffff';
  handle.style.transform = 'translate(-50%, 50%)';
  handle.style.bottom = '0%';
  handle.style.boxSizing = 'border-box';
  track.appendChild(handle);

  let value = clamp(initialValue, min, max);

  function render() {
    const t = (value - min) / (max - min);
    const pct = clamp(t, 0, 1) * 100;
    fill.style.height = `${pct}%`;
    handle.style.bottom = `${pct}%`;
  }

  function setValue(nextValue, emit = true) {
    value = clamp(nextValue, min, max);
    render();
    if (emit) {
      onInput(value);
    }
  }

  function valueFromPointer(clientY) {
    const rect = track.getBoundingClientRect();
    const t = clamp((rect.bottom - clientY) / rect.height, 0, 1);
    return min + (max - min) * t;
  }

  function handlePointerMove(event) {
    setValue(valueFromPointer(event.clientY));
  }

  function handlePointerUp() {
    window.removeEventListener('pointermove', handlePointerMove);
    window.removeEventListener('pointerup', handlePointerUp);
  }

  function handlePointerDown(event) {
    event.preventDefault();
    setValue(valueFromPointer(event.clientY));
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
  }

  track.addEventListener('pointerdown', handlePointerDown);
  render();

  return {
    element: root,
    setValue(nextValue) {
      setValue(nextValue, false);
    },
    destroy() {
      track.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    },
  };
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

  const topBar = document.createElement('div');
  topBar.className = 'landing-top landing-chrome';

  const topControls = document.createElement('div');
  topControls.className = 'landing-controls';

  let isRasterAnimationRunning = false;
  const startPauseToggle = createToggleButton({
    onLabel: 'Wind anhalten',
    offLabel: 'Wind starten',
    initialState: false,
    onToggle: ({ isOn }) => {
      isRasterAnimationRunning = isOn;
      if (isRasterAnimationRunning) {
        rasterController.start();
        sliderPanel.style.display = 'flex';
      } else {
        rasterController.pause();
        sliderPanel.style.display = 'none';
      }
    },
  });
  const startPauseButton = startPauseToggle.element;
  startPauseButton.className = 'tag-button';
  topControls.appendChild(startPauseButton);

  const sliderPanel = document.createElement('div');
  sliderPanel.style.display = 'none';
  sliderPanel.style.flexDirection = 'row';
  sliderPanel.style.alignItems = 'flex-start';
  sliderPanel.style.justifyContent = 'center';
  sliderPanel.style.gap = '0.55rem';
  sliderPanel.style.pointerEvents = 'auto';

  const sliderDefs = [
    {
      label: 'Windrichtung',
      min: 0,
      max: 360,
      initialValue: 26.565,
      onInput: (value) => rasterController.setWindDirection(value),
    },
    {
      label: 'Hauptrichtung',
      min: 0.1,
      max: 1.0,
      initialValue: 0.2,
      onInput: (value) => rasterController.setNoiseInfluence(value),
    },
    {
      label: 'Turbulenz',
      min: 0.001,
      max: 0.1,
      initialValue: 0.01,
      onInput: (value) => rasterController.setTurbulence(value),
    },
    {
      label: 'Windstärke',
      min: 10,
      max: 10000,
      initialValue: 600,
      onInput: (value) => rasterController.setWindStrength(value),
    },
    {
      label: 'Übertragung',
      min: 0.001,
      max: 0.1,
      initialValue: 0.003,
      onInput: (value) => rasterController.setTransferRate(value),
    },
    {
      label: 'Glättung',
      min: 0.01,
      max: 0.1,
      initialValue: 0.1,
      onInput: (value) => rasterController.setPixelSmooth(value),
    },
  ];

  const sliders = sliderDefs.map((definition) => createVerticalSlider(definition));
  for (let i = 0; i < sliders.length; i += 1) {
    sliderPanel.appendChild(sliders[i].element);
    sliders[i].setValue(sliderDefs[i].initialValue);
    sliderDefs[i].onInput(sliderDefs[i].initialValue);
  }

  topControls.appendChild(sliderPanel);
  topBar.appendChild(topControls);
  appRoot.appendChild(topBar);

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
    startPauseToggle.destroy();
    for (let i = 0; i < sliders.length; i += 1) {
      sliders[i].destroy();
    }
    window.removeEventListener('resize', updatePanelHeight);
    root.style.removeProperty('--landing-panel-h');
    document.body.classList.remove(COVERED_CLASS);
    transitions = null;
    rasterController.destroy();
    topBar.remove();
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
