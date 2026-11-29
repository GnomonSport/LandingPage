/**
 * Zweck: Zentrale Projektdefinitionen (generiert).
 * Quelle: Projekte mit meta.js; Änderungen an dieser Datei werden beim Sync überschrieben.
 */

export const projectRegistry = [
  {
    id: '_landing',
    route: 'landing',
    isLanding: true,
    title: 'Landing',
    loader: () => import('./_landing/index.js'),
  },
  {
    id: 'baurechtbrowser',
    route: 'baurechtbrowser',
    isLanding: false,
    title: 'Baurechtbrowser',
    summary: 'Schweizer Baurecht pro Parzelle',
    domain: 'baurechtbrowser.ch',
    preview: 'preview.webp',
    loader: () => import('./baurechtbrowser/index.js'),
  },
  {
    id: 'projekte',
    route: 'projekte',
    isLanding: false,
    title: 'Projekte',
    summary: 'Unsere Anwendungen',
    kind: 'page',
    loader: () => import('./projekte/index.js'),
  },
  {
    id: 'sanierungsradar',
    route: 'sanierungsradar',
    isLanding: false,
    title: 'Sanierungsradar',
    summary: 'Klimaschutz pro Gebäude',
    domain: 'sanierungsradar.ch',
    preview: 'preview.webp',
    loader: () => import('./sanierungsradar/index.js'),
  },
  {
    id: 'ueber-uns',
    route: 'ueber-uns',
    isLanding: false,
    title: 'Über uns',
    summary: 'Wer wir sind und was wir tun',
    kind: 'page',
    loader: () => import('./ueber-uns/index.js'),
  },
];

export function getProjectRegistry() {
  return projectRegistry;
}
