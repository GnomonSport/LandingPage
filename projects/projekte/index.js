/**
 * Zweck: Seite «Projekte».
 * Zeigt die Projekte als Karten auf einem weissen Blatt, je mit einem Bild der
 * Anwendung; jede Karte öffnet die Website des Projekts.
 */

import { mountSheet, projectCards } from '../../page.js';

let cleanup = null;

export function mount({ appRoot, projectLinks = [], landingHref = '#/' }) {
  cleanup = mountSheet({
    appRoot,
    landingHref,
    name: 'Gnomon Practice',
    statement: { before: 'Projekte' },
    cards: { label: 'Projekte', items: projectCards(projectLinks) },
  });
}

export function unmount() {
  if (cleanup) {
    cleanup();
    cleanup = null;
  }
}
