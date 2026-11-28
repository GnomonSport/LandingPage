/**
 * Zweck: Einstiegspunkt für das Projekt Baurechtbrowser.
 * Rendert die Projektseite als weisses Blatt (Aussage, Kurzbeschrieb, Link zur Anwendung).
 */

import { mountSheet, otherPages } from '../../page.js';

let cleanup = null;

export function mount({ appRoot, project, projectLinks = [], landingHref = '#/' }) {
  cleanup = mountSheet({
    appRoot,
    landingHref,
    name: 'Baurechtbrowser',
    statement: { before: 'Schweizer Baurecht', marked: 'pro Parzelle' },
    lead: [
      'Baurechtbrowser sammelt die Rechtsdokumente, die für ein Grundstück gelten, und macht sie durchsuchbar.',
    ],
    action: { label: 'baurechtbrowser.ch öffnen', href: 'https://baurechtbrowser.ch' },
    links: { heading: 'Weitere Seiten', items: otherPages(projectLinks, project) },
  });
}

export function unmount() {
  if (cleanup) {
    cleanup();
    cleanup = null;
  }
}
