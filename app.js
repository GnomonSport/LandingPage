/**
 * Zweck: App-Start und Laden der Projekte.
 * Verhalten: Lädt das Projekt, dessen Route im URL-Hash steht (#/route);
 * ohne oder mit unbekannter Route das als Landing markierte Projekt.
 * Projekte ohne eigene Seite (ohne loader) führen direkt auf ihre Website.
 * Beim Wechsel darf die bisherige Seite einen Übergang spielen (leave).
 */

import { getProjectRegistry } from './projects/registry.js';
import { calculateSigmoidFactor } from './lib.js';

const LANDING_HREF = '#/';

function getLandingProject(registry) {
  return registry.find((project) => project.isLanding === true) || null;
}

function hasPage(project) {
  return typeof project.loader === 'function';
}

function getProjectHref(project) {
  if (project.isLanding) {
    return LANDING_HREF;
  }
  if (!hasPage(project) && project.domain) {
    return `https://${project.domain}`;
  }
  return `#/${project.route}`;
}

function readRouteFromHash() {
  const raw = window.location.hash.replace(/^#\/?/, '').replace(/\/+$/, '');
  try {
    return decodeURIComponent(raw);
  } catch (error) {
    return '';
  }
}

function resolveProject(registry, route) {
  const landingProject = getLandingProject(registry);
  if (!route) {
    return landingProject;
  }
  return registry.find((project) => project.route === route && hasPage(project)) || landingProject;
}

function createAppFontScaleController(root = document.documentElement) {
  function readNumberVar(name, fallback) {
    const raw = getComputedStyle(root).getPropertyValue(name).trim();
    const parsed = Number.parseFloat(raw);
    return Number.isFinite(parsed) ? parsed : fallback;
  }

  function update() {
    const width = window.innerWidth;
    const wMin = readNumberVar('--font-w-min', 600);
    const wMax = readNumberVar('--font-w-max', 1200);
    const steepness = readNumberVar('--font-sigmoid-steepness', 8);

    const factor = calculateSigmoidFactor({
      value: width,
      min: wMin,
      max: wMax,
      steepness,
    });

    root.style.setProperty('--font-scale-factor', String(factor));
  }

  update();
  window.addEventListener('resize', update);
}

function createProjectRouter(registry) {
  const appRoot = document.getElementById('app');
  if (!appRoot) {
    throw new Error("Missing app root element '#app'.");
  }

  const siteBrand = document.getElementById('site-brand');
  const landingDocumentTitle = document.title;
  const projectLinks = registry
    .filter((project) => project.isLanding !== true)
    .map((project) => ({
      id: project.id,
      title: project.title,
      summary: project.summary || '',
      domain: project.domain || '',
      kind: project.kind || 'project',
      // Vorschaubild der Anwendung (liegt im Projektordner), falls vorhanden.
      preview: project.preview ? `./projects/${project.id}/${project.preview}` : '',
      href: getProjectHref(project),
      // Wahr, wenn der Link die Website des Projekts öffnet statt einer Seite hier.
      external: !hasPage(project),
    }));

  let mounted = null;
  let requestId = 0;

  async function show(project) {
    // Zuerst zählen: so verfällt auch ein noch laufender Ladevorgang,
    // wenn zur bereits angezeigten Seite zurückgewechselt wird.
    requestId += 1;
    const currentRequestId = requestId;

    if (mounted && mounted.project === project) {
      // Zurück zur angezeigten Seite, während ihr Übergang schon lief.
      if (typeof mounted.module.restore === 'function') {
        mounted.module.restore();
      }
      return;
    }

    const projectModule = await project.loader();

    // Ein späterer Routenwechsel hat diesen Ladevorgang überholt.
    if (currentRequestId !== requestId) {
      return;
    }

    if (mounted && typeof mounted.module.leave === 'function') {
      await mounted.module.leave();
      if (currentRequestId !== requestId) {
        return;
      }
    }

    if (typeof projectModule.mount !== 'function') {
      throw new Error(`Project '${project.id}' has no mount() export.`);
    }

    if (mounted && typeof mounted.module.unmount === 'function') {
      mounted.module.unmount();
    }

    if (siteBrand) {
      siteBrand.hidden = project.isLanding !== true;
    }
    document.title = project.isLanding
      ? landingDocumentTitle
      : `${project.title} – ${landingDocumentTitle}`;

    projectModule.mount({
      appRoot,
      project,
      projectLinks,
      landingHref: LANDING_HREF,
      // Wahr, wenn von einer anderen Seite hierher gewechselt wird (nicht beim ersten Laden).
      entering: mounted !== null,
    });
    appRoot.scrollTop = 0;
    mounted = { project, module: projectModule };
  }

  function showCurrentRoute() {
    const project = resolveProject(registry, readRouteFromHash());
    if (!project) {
      throw new Error('No landing project configured.');
    }
    return show(project);
  }

  function handleHashChange() {
    showCurrentRoute().catch((error) => {
      console.error(error);
    });
  }

  window.addEventListener('hashchange', handleHashChange);
  return { showCurrentRoute };
}

async function initApp() {
  createAppFontScaleController();

  const registry = getProjectRegistry();
  if (!getLandingProject(registry)) {
    throw new Error('No landing project configured.');
  }

  const router = createProjectRouter(registry);
  await router.showCurrentRoute();
}

initApp().catch((error) => {
  console.error(error);
});
