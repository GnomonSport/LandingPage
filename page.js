/**
 * Zweck: Aufbau der weissen Inhaltsseiten («Blatt») für «Projekte» und «Über uns».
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
 * Karte eines Projekts als Link: Überschrift (die Adresse des Projekts),
 * Kurzbeschrieb und darunter ein Bild der Anwendung. external: der Link führt
 * auf eine andere Website und öffnet in einem neuen Tab.
 */
function createCard({ title, summary = '', aside = '', href, external = false, image = '', imageAlt = '' }) {
  const card = element('a', 'card');
  card.href = href;
  if (external) {
    card.target = '_blank';
    card.rel = 'noopener';
  }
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

/**
 * Baut ein Blatt und hängt es in appRoot ein. Gibt eine Funktion zum Entfernen zurück.
 *
 * name:      Name über der Aussage (optional)
 * statement: { before, marked, after } – die Aussage; alle Teile optional,
 *            marked ist mit Neon angestrichen
 * lead:      Absätze unter der Aussage
 * figure:    { image, alt, width, height, lines } – Bild mit Neonrahmen neben den
 *            Absätzen, darunter Zeilen, z. B. die Namen der Abgebildeten (optional)
 * cards:     { label, items: [{ title, summary, aside, href, external, image, imageAlt }] } –
 *            Projekte als Karten mit Bild (optional)
 * fit:       wahr, wenn das Blatt ohne Scrollen ins Fenster passen soll; das Bild
 *            wird dafür in der Höhe begrenzt (style.css, .sheet-fit)
 * pages:     [{ title, href }] – die übrigen Seiten, im Kopf neben dem Link zur
 *            Startseite anwählbar (optional)
 */
export function mountSheet({
  appRoot,
  landingHref = '#/',
  pages = [],
  name = '',
  statement,
  lead = [],
  figure = null,
  cards = null,
  fit = false,
}) {
  appRoot.textContent = '';

  const sheet = element('article', fit ? 'sheet sheet-fit' : 'sheet');

  const head = element('header', 'sheet-head');
  const nav = element('nav', 'sheet-nav');
  nav.setAttribute('aria-label', 'Seiten');
  const back = element('a', 'sheet-back', BACK_LABEL);
  back.href = landingHref;
  nav.appendChild(back);
  for (let i = 0; i < pages.length; i += 1) {
    const pageLink = element('a', 'sheet-page', pages[i].title);
    pageLink.href = pages[i].href;
    nav.appendChild(pageLink);
  }
  head.appendChild(nav);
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

  sheet.appendChild(body);
  appRoot.appendChild(sheet);

  return () => {
    sheet.remove();
  };
}

// Die Seiten ausser der angezeigten (currentId), als Links für den Kopf des Blatts.
export function otherPages(projectLinks, currentId) {
  return projectLinks
    .filter((link) => link.kind === 'page' && link.id !== currentId)
    .map((link) => ({ title: link.title, href: link.href }));
}

// Nur die Projekte (ohne Seiten wie «Über uns») als Karten mit Bild der Anwendung.
// Überschrift der Karte ist die Adresse des Projekts; sein Name steht nur dort,
// wo es keine Adresse gibt.
export function projectCards(projectLinks) {
  return projectLinks
    .filter((link) => link.kind !== 'page')
    .map((link) => ({
      title: link.domain || link.title,
      summary: link.summary || '',
      aside: '',
      href: link.href,
      external: link.external === true,
      image: link.preview || '',
      imageAlt: link.domain ? `Ansicht von ${link.domain}` : `Ansicht von ${link.title}`,
    }));
}
