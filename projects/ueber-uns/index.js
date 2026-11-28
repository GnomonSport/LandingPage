/**
 * Zweck: Seite «Über uns».
 * Der Gesellschaftszweck in kurzer Form, als weisses Blatt.
 */

import { mountSheet, otherPages } from '../../page.js';

const CONTACT_MAIL = 'info@gnomonpractice.com';

// Was die Gesellschaft tut, aus dem Zweckartikel zusammengefasst.
const ACTIVITIES = [
  {
    label: 'Recht und Raum',
    text: 'Anwendungen für Bau- und Zonenrecht, Raumplanung und Baubewilligungen. Wir bereiten rechtliche und räumliche Informationen so auf, dass man mit ihnen arbeiten kann.',
  },
  {
    label: 'Gebäude und Parzellen',
    text: 'Plattformen und Analysen zu Immobilien-, Gebäude- und Katasterdaten.',
  },
  {
    label: 'Im Auftrag',
    text: 'Software, Datenanalysen, Automatisierungen und Beratung für die Immobilienwirtschaft und die öffentliche Planung.',
  },
  {
    label: 'Eigene Entwicklung',
    text: 'Wir entwickeln und lizenzieren eigene Software, Datenmodelle und Verfahren.',
  },
  {
    label: 'Forschung',
    text: 'Experimente und Weiterentwicklungen, auch zusammen mit Hochschulen und weiteren Partnern.',
  },
  {
    label: 'Beteiligung',
    text: 'Wir beteiligen uns an Unternehmen und Projekten und teilen Wissen, Ressourcen und Infrastruktur.',
  },
];

let cleanup = null;

export function mount({ appRoot, project, projectLinks = [], landingHref = '#/' }) {
  cleanup = mountSheet({
    appRoot,
    landingHref,
    name: 'Gnomon Practice',
    statement: { before: 'Digitale Werkzeuge für', marked: 'Planung, Bau und Immobilien' },
    lead: [
      'Wir entwickeln, bauen und betreiben digitale Werkzeuge, Methoden und Dienstleistungen für private und öffentliche Auftraggeber.',
    ],
    facts: { heading: 'Was wir tun', items: ACTIVITIES },
    links: { heading: 'Projekte', items: otherPages(projectLinks, project) },
    notes: [
      { label: 'Sitz', lines: [{ text: 'Zürich, Schweiz' }] },
      { label: 'Kontakt', lines: [{ text: CONTACT_MAIL, href: `mailto:${CONTACT_MAIL}` }] },
    ],
  });
}

export function unmount() {
  if (cleanup) {
    cleanup();
    cleanup = null;
  }
}
