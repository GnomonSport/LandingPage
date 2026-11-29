/**
 * Zweck: Seite «Projekte».
 * Listet die Projekte als Zeilen auf einem weissen Blatt; jede Zeile führt zur Projektseite.
 */

import { mountSheet, projectRows } from '../../page.js';

let cleanup = null;

export function mount({ appRoot, projectLinks = [], landingHref = '#/' }) {
  cleanup = mountSheet({
    appRoot,
    landingHref,
    name: 'Gnomon Practice',
    statement: { before: 'Projekte' },
    links: { label: 'Projekte', items: projectRows(projectLinks) },
  });
}

export function unmount() {
  if (cleanup) {
    cleanup();
    cleanup = null;
  }
}
