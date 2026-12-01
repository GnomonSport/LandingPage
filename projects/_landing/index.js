/**
 * Zweck: Einstiegspunkt für das Landing-Projekt.
 * Rendert ein rundes Pixelraster (schwarz) auf weissem Hintergrund im Browserfenster,
 * oben den Schalter für den Wind (Start/Pause) mit seinen Reglern, unten die Knöpfe
 * zu den Seiten «Über uns» und «Projekte».
 * Beim Wechsel auf eine Seite wird das Raster zum weissen Blatt (leave): die
 * Welle läuft, und die Punkte schalten nach ihrer Helligkeit.
 */

import { createToggleButton } from '../../lib.js';
import { createRasterController } from './controller.js';
import { canvasPoint, parseHexColor } from './glow.js';

const RASTER_PIXEL_SIZE = 6;
// Reihenfolge der Knöpfe unten (Ordnernamen der Seiten); weitere Seiten folgen dahinter.
const PAGE_ORDER = ['ueber-uns', 'projekte'];
// Mausspur (grüne Punkte auf dem Weg des Zeigers): vorläufig ausgeschaltet.
// Auf true setzen schaltet sie wieder ein. Der Hof um den Schriftzug und die
// Unterstreichung der Zeile darunter hängen nicht davon ab.
const MOUSE_TRAIL = false;
// Solange das Raster gedeckt ist, sind Schriftzug und Bedienelemente ausgeblendet (style.css).
const COVERED_CLASS = 'raster-covered';

let cleanup = null;
// Übergänge der gerade angezeigten Startseite (für leave und restore).
let transitions = null;

function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function pageRank(link) {
  const rank = PAGE_ORDER.indexOf(link.id);
  return rank === -1 ? PAGE_ORDER.length : rank;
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
  text.style.color = 'var(--raster-ink)';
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
  track.style.border = '1px solid var(--raster-ink)';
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
  fill.style.background = 'var(--raster-ink)';
  track.appendChild(fill);

  const handle = document.createElement('div');
  handle.style.position = 'absolute';
  handle.style.left = '50%';
  handle.style.width = '1.2rem';
  handle.style.height = '0.2rem';
  handle.style.border = '1px solid var(--raster-ink)';
  handle.style.background = 'var(--raster-ink)';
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

export function mount({ appRoot, projectLinks = [], entering = false }) {
  appRoot.textContent = '';
  // Farben aus style.css: Grund und Punkte des Rasters, dazu das Firmengrün.
  const rootStyle = getComputedStyle(document.documentElement);
  const groundColor = parseHexColor(rootStyle.getPropertyValue('--raster-ground'));
  const inkColor = parseHexColor(rootStyle.getPropertyValue('--raster-ink'));
  const brandGreen = parseHexColor(rootStyle.getPropertyValue('--brand-green'));
  appRoot.style.background = 'var(--raster-ground)';

  // Rückkehr von einem Blatt: die Seite beginnt gedeckt (weiss, ohne Schrift)
  // und löst sich dann in Punkte auf. Die Klasse muss vor dem Aufbau stehen,
  // damit Schriftzug und Liste weich einblenden statt zu springen.
  if (entering) {
    document.body.classList.add(COVERED_CLASS);
  }

  const canvas = document.createElement('canvas');
  canvas.style.display = 'block';
  // So gross wie #app, also der sichtbare Bereich. Nicht 100vh: auf dem Telefon
  // reicht das hinter die Adressleiste, das Raster würde in der Höhe gestreckt.
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  // Ein Finger, der über das Raster fährt, zieht eine Spur, statt die Seite zu
  // schieben (sonst bricht der Browser die Bewegung nach wenigen Pixeln ab).
  // Zoomen mit zwei Fingern bleibt möglich.
  canvas.style.touchAction = 'pinch-zoom';
  canvas.setAttribute('aria-hidden', 'true');
  appRoot.appendChild(canvas);

  const rasterController = createRasterController({
    canvas,
    pixelSize: RASTER_PIXEL_SIZE,
    ...(brandGreen ? { glowColor: brandGreen } : {}),
    ...(groundColor ? { groundColor } : {}),
    ...(inkColor ? { inkColor } : {}),
  });
  rasterController.resize();
  window.addEventListener('resize', rasterController.resize);

  // Mausspur: Punkte auf dem Weg des Zeigers werden grün und klingen danach ab
  // (nur wenn MOUSE_TRAIL eingeschaltet ist).
  function toRaster(clientX, clientY) {
    return canvasPoint(canvas.getBoundingClientRect(), canvas.width, canvas.height, clientX, clientY);
  }
  function handlePointerAt(event) {
    const point = toRaster(event.clientX, event.clientY);
    rasterController.setPointer(point.x, point.y);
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
  // Schriftzug und Zeile darunter stehen in index.html, ausserhalb von appRoot.
  // Steht der Zeiger auf dem Schriftzug, leuchten die Punkte rund um ihn und der
  // Hof wächst; steht er auf der Zeile darunter, unterstreicht sie eine Punktreihe.
  // Die Schrift selbst ändert ihre Farbe nicht.
  function watchHover(element, setMark) {
    if (!element) {
      return () => {};
    }
    function handleEnter() {
      const box = element.getBoundingClientRect();
      const from = toRaster(box.left, box.top);
      const to = toRaster(box.right, box.bottom);
      setMark({ left: from.x, top: from.y, right: to.x, bottom: to.y });
    }
    function handleLeave() {
      setMark(null);
    }
    element.addEventListener('pointerenter', handleEnter);
    element.addEventListener('pointerleave', handleLeave);
    element.addEventListener('pointercancel', handleLeave);
    window.addEventListener('blur', handleLeave);
    return () => {
      element.removeEventListener('pointerenter', handleEnter);
      element.removeEventListener('pointerleave', handleLeave);
      element.removeEventListener('pointercancel', handleLeave);
      window.removeEventListener('blur', handleLeave);
    };
  }
  const unwatchTitle = watchHover(document.getElementById('site-title'), rasterController.setHalo);
  const unwatchInfo = watchHover(document.getElementById('site-info'), rasterController.setUnderline);

  if (MOUSE_TRAIL) {
    window.addEventListener('pointermove', handlePointerAt);
    window.addEventListener('pointerdown', handlePointerAt);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerGone);
    window.addEventListener('blur', handlePointerGone);
    document.documentElement.addEventListener('pointerleave', handlePointerGone);
  }

  // Oben: Start/Pause für den Wind, darunter die Regler (nur solange er läuft).
  const topBar = document.createElement('div');
  topBar.className = 'landing-bar landing-bar-top landing-chrome';

  const sliderPanel = document.createElement('div');
  sliderPanel.className = 'landing-sliders';
  sliderPanel.style.display = 'none';

  const startPauseToggle = createToggleButton({
    onLabel: 'Pause',
    offLabel: 'Start',
    initialState: false,
    onToggle: ({ isOn }) => {
      if (isOn) {
        rasterController.start();
        sliderPanel.style.display = 'flex';
      } else {
        rasterController.pause();
        sliderPanel.style.display = 'none';
      }
    },
  });
  startPauseToggle.element.className = 'landing-button landing-start';
  topBar.appendChild(startPauseToggle.element);

  const sliderDefs = [
    {
      label: 'wind direction',
      min: 0,
      max: 360,
      initialValue: 26.565,
      onInput: (value) => rasterController.setWindDirection(value),
    },
    {
      label: 'main direction',
      min: 0.1,
      max: 1.0,
      initialValue: 0.2,
      onInput: (value) => rasterController.setNoiseInfluence(value),
    },
    {
      label: 'turbulence',
      min: 0.001,
      max: 0.1,
      initialValue: 0.01,
      onInput: (value) => rasterController.setTurbulence(value),
    },
    {
      label: 'wind strength',
      min: 10,
      max: 10000,
      initialValue: 600,
      onInput: (value) => rasterController.setWindStrength(value),
    },
    {
      label: 'transfer rate',
      min: 0.001,
      max: 0.1,
      initialValue: 0.003,
      onInput: (value) => rasterController.setTransferRate(value),
    },
    {
      label: 'smoothness',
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
  topBar.appendChild(sliderPanel);
  appRoot.appendChild(topBar);

  // Unten: die Knöpfe zu den Seiten, nebeneinander.
  const bottomBar = document.createElement('nav');
  bottomBar.className = 'landing-bar landing-bar-bottom landing-links landing-chrome';
  bottomBar.setAttribute('aria-label', 'Seiten');

  const pages = projectLinks
    .filter((link) => link.kind === 'page')
    .sort((a, b) => pageRank(a) - pageRank(b));
  for (let i = 0; i < pages.length; i += 1) {
    const pageLink = document.createElement('a');
    pageLink.className = 'landing-button';
    pageLink.textContent = pages[i].title;
    pageLink.href = pages[i].href;
    bottomBar.appendChild(pageLink);
  }
  appRoot.appendChild(bottomBar);

  // Übergänge: beim Verlassen wächst das Raster zum weissen Blatt, bei der
  // Rückkehr löst es sich wieder in Punkte auf.
  transitions = {
    leave() {
      document.body.classList.add(COVERED_CLASS);
      return rasterController.wipeTo(1, { instant: prefersReducedMotion() });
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
      rasterController.wipeTo(0, { instant: prefersReducedMotion() });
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
    unwatchTitle();
    unwatchInfo();
    document.body.classList.remove(COVERED_CLASS);
    transitions = null;
    startPauseToggle.destroy();
    for (let i = 0; i < sliders.length; i += 1) {
      sliders[i].destroy();
    }
    rasterController.destroy();
    topBar.remove();
    bottomBar.remove();
    canvas.remove();
    appRoot.style.background = '';
  };
}

// Vor dem Wechsel auf eine andere Seite: das Raster wird zum weissen Blatt.
export function leave() {
  return transitions ? transitions.leave() : Promise.resolve();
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
