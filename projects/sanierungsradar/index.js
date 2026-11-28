/**
 * Zweck: Einstiegspunkt für das Projekt Sanierungsradar.
 * Rendert die Projektseite als weisses Blatt (Aussage, Kurzbeschrieb, Link zur Anwendung).
 */

import { mountSheet, otherPages } from '../../page.js';

let cleanup = null;

export function mount({ appRoot, project, projectLinks = [], landingHref = '#/' }) {
  cleanup = mountSheet({
    appRoot,
    landingHref,
    name: 'Sanierungsradar',
    statement: { before: 'Klimaschutz', marked: 'pro Gebäude' },
    lead: [
      'Sanierungsradar reiht Schweizer Gebäude nach ihrem Potenzial für Solaranlagen und Heizungsersatz. Grundlage sind öffentliche Daten zu Dächern, Solarertrag und Heizsystemen.',
    ],
    action: { label: 'sanierungsradar.ch öffnen', href: 'https://sanierungsradar.ch' },
    links: { heading: 'Weitere Seiten', items: otherPages(projectLinks, project) },
  });
}

export function unmount() {
  if (cleanup) {
    cleanup();
    cleanup = null;
  }
}
