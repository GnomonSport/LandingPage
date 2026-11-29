/**
 * Zweck: Tests für scripts/sync-projects-registry.sh.
 * Ausführen (im Repo-Root): node --test tests/
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SCRIPT = resolve(dirname(fileURLToPath(import.meta.url)), '../scripts/sync-projects-registry.sh');

function meta(fields) {
  return `export default {\n${fields.map((line) => `  ${line},`).join('\n')}\n};\n`;
}

// Legt Projekte in einem leeren Ordner an, führt den Sync aus und lädt die Registry.
// withoutPage: Projekte, die nur aus meta.js bestehen (kein index.js, also keine eigene Seite).
async function syncRegistry(projects, { withoutPage = [] } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'registry-sync-'));
  try {
    for (const [id, fields] of Object.entries(projects)) {
      mkdirSync(join(root, 'projects', id), { recursive: true });
      writeFileSync(join(root, 'projects', id, 'meta.js'), meta(fields));
      if (!withoutPage.includes(id)) {
        writeFileSync(join(root, 'projects', id, 'index.js'), 'export function mount() {}\n');
      }
    }
    execFileSync('sh', [SCRIPT], { cwd: root, stdio: 'pipe' });
    const path = join(root, 'projects', 'registry.js');
    const source = readFileSync(path, 'utf8');
    // Als .mjs laden, damit Node die Datei ausserhalb des Repos als Modul liest.
    const copy = join(root, 'registry.mjs');
    writeFileSync(copy, source.replace(/loader: \(\) => import\([^)]*\),\n/g, ''));
    const module = await import(pathToFileURL(copy).href);
    return { registry: module.projectRegistry, source };
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

const LANDING = ["route: 'landing'", 'isLanding: true', "title: 'Landing'"];

test('route, landing flag and title are written as before', async () => {
  const { registry, source } = await syncRegistry({
    _landing: LANDING,
    alpha: ["route: 'alpha'", 'isLanding: false', "title: 'Alpha'"],
  });
  assert.deepEqual(registry, [
    { id: '_landing', route: 'landing', isLanding: true, title: 'Landing' },
    { id: 'alpha', route: 'alpha', isLanding: false, title: 'Alpha' },
  ]);
  assert.match(source, /loader: \(\) => import\('\.\/alpha\/index\.js'\)/);
});

test('summary, domain and kind are carried over when a project defines them', async () => {
  const { registry } = await syncRegistry({
    _landing: LANDING,
    alpha: [
      "route: 'alpha'",
      'isLanding: false',
      "title: 'Über Alpha'",
      "summary: 'Baurecht pro Parzelle'",
      "domain: 'alpha.ch'",
      "kind: 'page'",
    ],
  });
  assert.deepEqual(registry[1], {
    id: 'alpha',
    route: 'alpha',
    isLanding: false,
    title: 'Über Alpha',
    summary: 'Baurecht pro Parzelle',
    domain: 'alpha.ch',
    kind: 'page',
  });
});

test('a project without the optional fields gets none of them', async () => {
  const { registry } = await syncRegistry({
    _landing: LANDING,
    alpha: ["route: 'alpha'", 'isLanding: false', "title: 'Alpha'"],
  });
  assert.equal('summary' in registry[1], false);
  assert.equal('domain' in registry[1], false);
  assert.equal('kind' in registry[1], false);
});

test('the file name of a preview picture is carried over when a project defines one', async () => {
  const { registry } = await syncRegistry({
    _landing: LANDING,
    alpha: ["route: 'alpha'", 'isLanding: false', "title: 'Alpha'", "preview: 'preview.webp'"],
    beta: ["route: 'beta'", 'isLanding: false', "title: 'Beta'"],
  });
  assert.equal(registry[1].preview, 'preview.webp');
  assert.equal('preview' in registry[2], false);
});

test('a project without a page of its own (no index.js) is listed without a loader', async () => {
  const { registry, source } = await syncRegistry(
    {
      _landing: LANDING,
      alpha: ["route: 'alpha'", 'isLanding: false', "title: 'Alpha'", "domain: 'alpha.ch'"],
      beta: ["route: 'beta'", 'isLanding: false', "title: 'Beta'"],
    },
    { withoutPage: ['alpha'] }
  );
  assert.deepEqual(registry[1], { id: 'alpha', route: 'alpha', isLanding: false, title: 'Alpha', domain: 'alpha.ch' });
  assert.doesNotMatch(source, /import\('\.\/alpha\/index\.js'\)/);
  assert.match(source, /loader: \(\) => import\('\.\/beta\/index\.js'\)/);
});
