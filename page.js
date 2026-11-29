/**
 * Zweck: Aufbau der weissen Inhaltsseiten («Blatt») für Projekte und «Über uns».
 * Gestaltung wie Präsentation und Offerte von Gnomon Practice: weisser Grund,
 * schwarze Helvetica, feine Linien, Neon als einziger Akzent (style.css, .sheet).
 */

const BRAND_NAME = 'Gnomon Practice';
const BRAND_PLACE = 'Zürich, Schweiz';
const BACK_LABEL = 'Zurück zur Startseite';

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) {
    node.className = className;
  }
  if (text !== undefined) {
    node.textContent = text;
  }
  return node;
}

/**
 * Zeile einer Liste als Link: Titel, Kurzbeschrieb und rechts eine Angabe.
 */
export function createLinkRow({ title, summary = '', aside = '', href, external = false }) {
  const row = element('a', 'row');
  row.href = href;
  if (external) {
    row.target = '_blank';
    row.rel = 'noopener';
  }
  row.appendChild(element('b', 'row-title', title));
  row.appendChild(element('span', 'row-text', summary));
  row.appendChild(element('span', 'row-aside', aside));
  return row;
}

// Abschnitt des Blatts; ohne heading steht die Liste direkt unter der Aussage.
function createSection(heading) {
  const section = element('section', 'sheet-section');
  if (heading) {
    section.appendChild(element('h2', 'sheet-heading', heading));
  }
  return section;
}

/**
 * Baut ein Blatt und hängt es in appRoot ein. Gibt eine Funktion zum Entfernen zurück.
 *
 * name:      Name über der Aussage (Projekt oder Firma)
 * statement: { before, marked, after } – die Aussage; alle Teile optional,
 *            marked ist mit Neon angestrichen
 * lead:      Absätze unter der Aussage
 * action:    { label, href } – Knopf zur Anwendung (optional)
 * facts:     { heading, items: [{ label, text }] } – Liste mit Linien (optional)
 * links:     { heading, label, items: [{ title, summary, aside, href }] } – Zeilen zu
 *            weiteren Seiten (optional); ohne heading benennt label die Liste für Screenreader
 * notes:     [{ label, lines: [{ text, href }] }] – Angaben am Fuss (optional)
 */
export function mountSheet({
  appRoot,
  landingHref = '#/',
  name,
  statement,
  lead = [],
  action = null,
  facts = null,
  links = null,
  notes = [],
}) {
  appRoot.textContent = '';

  const sheet = element('article', 'sheet');

  const head = element('header', 'sheet-head');
  const back = element('a', 'sheet-back', BACK_LABEL);
  back.href = landingHref;
  head.appendChild(back);
  const brand = element('p', 'sheet-brand');
  brand.appendChild(element('b', '', BRAND_NAME));
  brand.appendChild(document.createElement('br'));
  brand.appendChild(document.createTextNode(BRAND_PLACE));
  head.appendChild(brand);
  sheet.appendChild(head);

  const body = element('div', 'sheet-body');
  body.appendChild(element('p', 'sheet-name', name));

  const title = element('h1', 'sheet-statement');
  const parts = [];
  if (statement.before) {
    parts.push(document.createTextNode(statement.before));
  }
  if (statement.marked) {
    parts.push(element('mark', '', statement.marked));
  }
  if (statement.after) {
    parts.push(document.createTextNode(statement.after));
  }
  for (let i = 0; i < parts.length; i += 1) {
    if (i > 0) {
      title.appendChild(document.createTextNode(' '));
    }
    title.appendChild(parts[i]);
  }
  body.appendChild(title);

  if (lead.length > 0) {
    const leadBlock = element('div', 'sheet-lead');
    for (let i = 0; i < lead.length; i += 1) {
      leadBlock.appendChild(element('p', '', lead[i]));
    }
    body.appendChild(leadBlock);
  }

  if (action) {
    const actionLine = element('p', 'sheet-action-line');
    const actionLink = element('a', 'sheet-action', action.label);
    actionLink.href = action.href;
    actionLink.target = '_blank';
    actionLink.rel = 'noopener';
    actionLine.appendChild(actionLink);
    body.appendChild(actionLine);
  }

  if (facts && facts.items.length > 0) {
    const section = createSection(facts.heading);
    const list = element('dl', 'row-list');
    for (let i = 0; i < facts.items.length; i += 1) {
      const row = element('div', 'row row-fact');
      row.appendChild(element('dt', 'row-title', facts.items[i].label));
      row.appendChild(element('dd', 'row-text', facts.items[i].text));
      list.appendChild(row);
    }
    section.appendChild(list);
    body.appendChild(section);
  }

  if (links && links.items.length > 0) {
    const section = createSection(links.heading);
    const list = element('nav', 'row-list');
    list.setAttribute('aria-label', links.heading || links.label || '');
    for (let i = 0; i < links.items.length; i += 1) {
      list.appendChild(createLinkRow(links.items[i]));
    }
    section.appendChild(list);
    body.appendChild(section);
  }

  if (notes.length > 0) {
    const footer = element('footer', 'sheet-notes');
    for (let i = 0; i < notes.length; i += 1) {
      const note = element('div', 'sheet-note');
      note.appendChild(element('b', '', notes[i].label));
      for (let j = 0; j < notes[i].lines.length; j += 1) {
        const line = notes[i].lines[j];
        if (line.href) {
          const link = element('a', '', line.text);
          link.href = line.href;
          note.appendChild(link);
        } else {
          note.appendChild(element('span', '', line.text));
        }
      }
      footer.appendChild(note);
    }
    body.appendChild(footer);
  }

  sheet.appendChild(body);
  appRoot.appendChild(sheet);

  return () => {
    sheet.remove();
  };
}

function toRow(link) {
  return {
    title: link.title,
    summary: link.summary || '',
    aside: link.domain || '',
    href: link.href,
  };
}

// Die übrigen Seiten als Zeilen (ohne die gerade angezeigte).
export function otherPages(projectLinks, currentProject) {
  return projectLinks.filter((link) => link.id !== currentProject.id).map(toRow);
}

// Nur die Projekte als Zeilen (ohne Seiten wie «Über uns»).
export function projectRows(projectLinks) {
  return projectLinks.filter((link) => link.kind !== 'page').map(toRow);
}
