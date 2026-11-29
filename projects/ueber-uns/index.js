/**
 * Zweck: Seite «Über uns».
 * Inhalt wie die Folie «Gnomon Practice» der Präsentation: wer wir sind, was wir
 * tun, das Bild des Teams und die Namen.
 */

import { mountSheet, otherPages } from '../../page.js';

const TEAM = [
  'Jan Bauer, MSc ETH Arch',
  'Thomas van Ditzhuyzen, lic. iur. Uni Basel',
  'Leo Graf, MSc ETH Arch',
  'Philipp Ladner, MSc. WUR EnvScience',
  'Jonas Schafer, MSc ETH Arch',
];

let cleanup = null;

export function mount({ appRoot, project, projectLinks = [], landingHref = '#/' }) {
  cleanup = mountSheet({
    appRoot,
    landingHref,
    pages: otherPages(projectLinks, project && project.id),
    statement: { marked: 'Gnomon Practice' },
    // Alles auf einer Seite: Text, Bild und Namen passen ohne Scrollen ins Fenster.
    fit: true,
    lead: [
      'Wir sind eine GmbH aus Zürich: drei Architekten, ein Jurist und ein Umweltdatenwissenschaftler.',
      'Wir entwickeln digitale Werkzeuge für Planung, Bau, Immobilien und Umwelt, für private und öffentliche Auftraggeber, mit Fokus auf praktischen Nutzen, öffentlichen Mehrwert und langfristige Relevanz.',
    ],
    figure: {
      image: './projects/ueber-uns/team.jpg',
      alt: 'Das Team von Gnomon Practice',
      width: 1002,
      height: 661,
      lines: TEAM,
    },
  });
}

export function unmount() {
  if (cleanup) {
    cleanup();
    cleanup = null;
  }
}
