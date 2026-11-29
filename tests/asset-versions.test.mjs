/**
 * Zweck: Tests für scripts/sync-asset-versions.mjs.
 * Ausführen (im Repo-Root): node --test tests/
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, posix, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPT = join(REPO, 'scripts/sync-asset-versions.mjs');

const INDEX = `<!doctype html>
<html lang="de-CH">
  <head>
    <title>Test</title>
    <link rel="icon" type="image/png" href="./favicon.png" />
    <link rel="stylesheet" href="./style.css" />
    <!-- asset-versions:start -->
    <!-- asset-versions:end -->
  </head>
  <body>
    <script type="module" src="./app.js"></script>
  </body>
</html>
`;

const SITE = {
  'index.html': INDEX,
  'style.css': 'body { margin: 0; }\n',
  'favicon.png': 'not really a png',
  'app.js': "import './lib.js';\n",
  'lib.js': 'export const one = 1;\n',
  'projects/registry.js': "export const load = () => import('./alpha/index.js');\n",
  'projects/alpha/index.js': "import '../../lib.js';\n",
  // Gehören nicht zur Seite und erhalten keine Version.
  'tests/some.test.mjs': "import '../lib.js';\n",
  'scripts/tool.js': 'export {};\n',
};

function version(content) {
  return createHash('sha256').update(content).digest('hex').slice(0, 10);
}

function makeSite(files = SITE) {
  const root = mkdtempSync(join(tmpdir(), 'asset-versions-'));
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  }
  return root;
}

function sync(root, args = []) {
  return spawnSync('node', [SCRIPT, ...args], { cwd: root, encoding: 'utf8' });
}

function importMap(html) {
  const match = html.match(/<script type="importmap">([\s\S]*?)<\/script>/);
  assert.ok(match, 'index.html has an import map');
  return JSON.parse(match[1]).imports;
}

test('every script of the site gets an address that carries the hash of its content', () => {
  const root = makeSite();
  try {
    assert.equal(sync(root).status, 0);
    const imports = importMap(readFileSync(join(root, 'index.html'), 'utf8'));
    assert.deepEqual(imports, {
      './app.js': `./app.js?v=${version(SITE['app.js'])}`,
      './lib.js': `./lib.js?v=${version(SITE['lib.js'])}`,
      './projects/alpha/index.js': `./projects/alpha/index.js?v=${version(SITE['projects/alpha/index.js'])}`,
      './projects/registry.js': `./projects/registry.js?v=${version(SITE['projects/registry.js'])}`,
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('start script, stylesheet and icon are addressed with their version', () => {
  const root = makeSite();
  try {
    sync(root);
    const html = readFileSync(join(root, 'index.html'), 'utf8');
    assert.ok(html.includes(`src="./app.js?v=${version(SITE['app.js'])}"`));
    assert.ok(html.includes(`href="./style.css?v=${version(SITE['style.css'])}"`));
    assert.ok(html.includes(`href="./favicon.png?v=${version(SITE['favicon.png'])}"`));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('the import map stands before the start script', () => {
  const root = makeSite();
  try {
    sync(root);
    const html = readFileSync(join(root, 'index.html'), 'utf8');
    assert.ok(html.includes('type="importmap"'));
    assert.ok(html.indexOf('type="importmap"') < html.indexOf('type="module"'));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a second run changes nothing', () => {
  const root = makeSite();
  try {
    sync(root);
    const first = readFileSync(join(root, 'index.html'), 'utf8');
    sync(root);
    assert.equal(readFileSync(join(root, 'index.html'), 'utf8'), first);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('changing one file changes the version of that file only', () => {
  const root = makeSite();
  try {
    sync(root);
    const before = importMap(readFileSync(join(root, 'index.html'), 'utf8'));
    writeFileSync(join(root, 'lib.js'), 'export const one = 2;\n');
    sync(root);
    const after = importMap(readFileSync(join(root, 'index.html'), 'utf8'));
    assert.notEqual(after['./lib.js'], before['./lib.js']);
    assert.equal(after['./lib.js'], `./lib.js?v=${version('export const one = 2;\n')}`);
    assert.equal(after['./app.js'], before['./app.js']);
    assert.equal(after['./projects/registry.js'], before['./projects/registry.js']);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('--check reports outdated versions without writing', () => {
  const root = makeSite();
  try {
    const outdated = sync(root, ['--check']);
    assert.equal(outdated.status, 1);
    assert.equal(readFileSync(join(root, 'index.html'), 'utf8'), INDEX);
    sync(root);
    assert.equal(sync(root, ['--check']).status, 0);
    writeFileSync(join(root, 'style.css'), 'body { margin: 1px; }\n');
    assert.equal(sync(root, ['--check']).status, 1);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('an index.html without the markers is refused', () => {
  const root = makeSite({ ...SITE, 'index.html': INDEX.replace(/\s*<!-- asset-versions:(start|end) -->/g, '') });
  try {
    const result = sync(root);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /asset-versions:start/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

// Die beiden folgenden Tests prüfen das Repo selbst.

test('the versions in index.html match the files of the repo', () => {
  const result = spawnSync('node', [SCRIPT, '--check'], { cwd: REPO, encoding: 'utf8' });
  assert.equal(
    result.status,
    0,
    'index.html is out of date: run "node scripts/sync-asset-versions.mjs" in the repo root',
  );
});

function siteScripts(dir = '') {
  const found = [];
  for (const entry of readdirSync(join(REPO, dir), { withFileTypes: true })) {
    const path = posix.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (dir !== '' || entry.name === 'projects') {
        found.push(...siteScripts(path));
      }
    } else if (entry.name.endsWith('.js')) {
      found.push(path);
    }
  }
  return found;
}

test('every import inside the site points to a script that has a version', () => {
  const imports = importMap(readFileSync(join(REPO, 'index.html'), 'utf8'));
  const scripts = siteScripts();
  assert.ok(scripts.length > 0);
  for (const script of scripts) {
    const source = readFileSync(join(REPO, script), 'utf8');
    const specifiers = [...source.matchAll(/(?:from\s*|import\s*\(\s*|import\s+)['"](\.[^'"]+)['"]/g)].map((m) => m[1]);
    for (const specifier of specifiers) {
      const target = `./${posix.join(posix.dirname(script), specifier)}`;
      assert.ok(target in imports, `${script} imports ${specifier}, which has no version`);
    }
  }
});
