/**
 * Zweck: Tests für page.js (Aufbau der weissen Inhaltsseiten).
 * Ausführen (im Repo-Root): node --test tests/
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { otherPages } from '../page.js';

const LINKS = [
  { id: 'baurechtbrowser', title: 'Baurechtbrowser', kind: 'project', href: 'https://baurechtbrowser.ch' },
  { id: 'projekte', title: 'Projekte', kind: 'page', href: '#/projekte' },
  { id: 'sanierungsradar', title: 'Sanierungsradar', kind: 'project', href: 'https://sanierungsradar.ch' },
  { id: 'ueber-uns', title: 'Über uns', kind: 'page', href: '#/ueber-uns' },
];

test('on «Über uns» the other page is «Projekte»', () => {
  assert.deepEqual(otherPages(LINKS, 'ueber-uns'), [{ title: 'Projekte', href: '#/projekte' }]);
});

test('on «Projekte» the other page is «Über uns»', () => {
  assert.deepEqual(otherPages(LINKS, 'projekte'), [{ title: 'Über uns', href: '#/ueber-uns' }]);
});

test('projects that open their own website are not listed as pages', () => {
  const titles = otherPages(LINKS, 'projekte').map((page) => page.title);
  assert.ok(!titles.includes('Baurechtbrowser'));
  assert.ok(!titles.includes('Sanierungsradar'));
});

test('without a current page all pages are listed, without links none', () => {
  assert.deepEqual(otherPages(LINKS, undefined).map((page) => page.title), ['Projekte', 'Über uns']);
  assert.deepEqual(otherPages([], 'projekte'), []);
});

test('a project card is headed by the address of the project, not by its name', async () => {
  const { projectCards } = await import('../page.js');
  const cards = projectCards([
    { id: 'baurechtbrowser', title: 'Baurechtbrowser', summary: 'Schweizer Baurecht pro Parzelle', domain: 'baurechtbrowser.ch', kind: 'project', href: 'https://baurechtbrowser.ch', external: true, preview: './projects/baurechtbrowser/preview.webp' },
  ]);
  assert.equal(cards.length, 1);
  assert.equal(cards[0].title, 'baurechtbrowser.ch');
  assert.equal(cards[0].aside, '');
  assert.equal(cards[0].summary, 'Schweizer Baurecht pro Parzelle');
  assert.equal(cards[0].imageAlt, 'Ansicht von baurechtbrowser.ch');
});

test('a project without an address keeps its name as the heading', async () => {
  const { projectCards } = await import('../page.js');
  const cards = projectCards([{ id: 'intern', title: 'Intern', kind: 'project', href: '#/intern' }]);
  assert.equal(cards[0].title, 'Intern');
  assert.equal(cards[0].imageAlt, 'Ansicht von Intern');
});
