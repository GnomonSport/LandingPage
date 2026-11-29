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

/**
 * Karte eines Projekts als Link, wie in der Präsentation: Adresse, Name,
 * Kurzbeschrieb und darunter ein Bild der Anwendung.
 */
function createCard({ title, summary = '', aside = '', href, image = '', imageAlt = '' }) {
  const card = element('a', 'card');
  card.href = href;
  if (aside) {
    card.appendChild(element('span', 'card-aside', aside));
  }
  card.appendChild(element('b', 'card-title', title));
  if (summary) {
    card.appendChild(element('span', 'card-text', summary));
  }
  if (image) {
    const shot = element('img', 'card-shot');
    shot.src = image;
    shot.alt = imageAlt;
    shot.width = 1440;
    shot.height = 900;
    shot.decoding = 'async';
    card.appendChild(shot);
  }
  return card;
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
 * name:      Name über der Aussage (Projekt oder Firma; optional)
 * statement: { before, marked, after } – die Aussage; alle Teile optional,
 *            marked ist mit Neon angestrichen
 * lead:      Absätze unter der Aussage
 * figure:    { image, alt, lines } – Bild mit Neonrahmen neben den Absätzen,
 *            darunter Zeilen, z. B. die Namen der Abgebildeten (optional)
 * cards:     { label, items: [{ title, summary, aside, href, image, imageAlt }] } –
 *            Projekte als Karten mit Bild (optional)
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
  figure = null,
  cards = null,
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
  if (name) {
    body.appendChild(element('p', 'sheet-name', name));
  }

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

  // Absätze, daneben (falls vorhanden) das Bild.
  const intro = figure ? element('div', 'sheet-split') : body;
  if (lead.length > 0) {
    const leadBlock = element('div', 'sheet-lead');
    for (let i = 0; i < lead.length; i += 1) {
      leadBlock.appendChild(element('p', '', lead[i]));
    }
    intro.appendChild(leadBlock);
  }
  if (figure) {
    const figureBlock = element('figure', 'sheet-figure');
    const picture = element('img');
    picture.src = figure.image;
    picture.alt = figure.alt || '';
    if (figure.width && figure.height) {
      picture.width = figure.width;
      picture.height = figure.height;
    }
    figureBlock.appendChild(picture);
    if (figure.lines && figure.lines.length > 0) {
      const caption = element('figcaption');
      const list = element('ul', 'sheet-people');
      for (let i = 0; i < figure.lines.length; i += 1) {
        list.appendChild(element('li', '', figure.lines[i]));
      }
      caption.appendChild(list);
      figureBlock.appendChild(caption);
    }
    intro.appendChild(figureBlock);
    body.appendChild(intro);
  }

  if (cards && cards.items.length > 0) {
    const grid = element('nav', 'card-grid');
    grid.setAttribute('aria-label', cards.label || '');
    for (let i = 0; i < cards.items.length; i += 1) {
      grid.appendChild(createCard(cards.items[i]));
    }
    body.appendChild(grid);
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

// Nur die Projekte (ohne Seiten wie «Über uns») als Karten mit Bild der Anwendung.
export function projectCards(projectLinks) {
  return projectLinks
    .filter((link) => link.kind !== 'page')
    .map((link) => ({
      ...toRow(link),
      image: link.preview || '',
      imageAlt: link.domain ? `Ansicht von ${link.domain}` : `Ansicht von ${link.title}`,
    }));
}
