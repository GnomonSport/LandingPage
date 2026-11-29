#!/usr/bin/env node
/**
 * Zweck: Versieht die Adressen aller Dateien der Seite in index.html mit einer Version.
 * Die Version ist der Anfang des SHA-256 über den Inhalt der Datei. Ändert sich eine
 * Datei, ändert sich ihre Adresse, und der Browser holt sie neu, statt eine ältere
 * Fassung aus seinem Zwischenspeicher mit neuen Dateien zu mischen.
 *
 * Ausführen (im Repo-Root), nach jeder Änderung an Skripten, style.css oder favicon.png:
 *   node scripts/sync-asset-versions.mjs
 * Nur prüfen, nichts schreiben (Exit 1, wenn index.html veraltet ist):
 *   node scripts/sync-asset-versions.mjs --check
 *
 * Geschrieben wird nur index.html:
 * - zwischen den Markierungen asset-versions:start und :end eine Import Map, die jedes
 *   Skript der Seite (*.js im Root und unter projects/) auf seine Adresse mit Version lenkt;
 * - die Verweise auf app.js, style.css und favicon.png.
 * Bilder, die der Code selbst lädt (Vorschaubilder, Teamfoto), erhalten keine Version.
 */

import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, posix } from 'node:path';

const ROOT = process.cwd();
const INDEX_PATH = join(ROOT, 'index.html');
const START = '<!-- asset-versions:start -->';
const END = '<!-- asset-versions:end -->';
// Dateien, auf die index.html direkt verweist.
const LINKED = ['app.js', 'style.css', 'favicon.png'];

function versionOf(path) {
  return createHash('sha256').update(readFileSync(join(ROOT, path))).digest('hex').slice(0, 10);
}

// Skripte der Seite: *.js im Root und in allen Ordnern unter projects/.
function siteScripts(dir = '') {
  const found = [];
  for (const entry of readdirSync(join(ROOT, dir), { withFileTypes: true })) {
    const path = posix.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (dir !== '' || entry.name === 'projects') {
        found.push(...siteScripts(path));
      }
    } else if (entry.name.endsWith('.js')) {
      found.push(path);
    }
  }
  return found.sort();
}

function importMapBlock(scripts, indent) {
  const lines = scripts.map((path) => `${indent}      "./${path}": "./${path}?v=${versionOf(path)}"`);
  return [
    `${indent}<script type="importmap">`,
    `${indent}  {`,
    `${indent}    "imports": {`,
    lines.join(',\n'),
    `${indent}    }`,
    `${indent}  }`,
    `${indent}</script>`,
  ].join('\n');
}

function withVersions(html) {
  const start = html.indexOf(START);
  const end = html.indexOf(END);
  if (start === -1 || end === -1 || end < start) {
    throw new Error(`index.html braucht die Markierungen ${START} und ${END} im <head>`);
  }
  const indent = html.slice(html.lastIndexOf('\n', start) + 1, start);
  let result = `${html.slice(0, start + START.length)}\n${importMapBlock(siteScripts(), indent)}\n${indent}${html.slice(end)}`;

  for (const path of LINKED) {
    const escaped = path.replace(/[.]/g, '\\.');
    const reference = new RegExp(`((?:src|href)="\\./${escaped})(?:\\?v=[0-9a-f]+)?"`, 'g');
    if (!reference.test(result)) {
      throw new Error(`index.html verweist nicht auf ./${path}`);
    }
    result = result.replace(reference, `$1?v=${versionOf(path)}"`);
  }
  return result;
}

try {
  const current = readFileSync(INDEX_PATH, 'utf8');
  const next = withVersions(current);
  if (process.argv.includes('--check')) {
    if (next !== current) {
      console.error('index.html ist veraltet: node scripts/sync-asset-versions.mjs ausführen');
      process.exit(1);
    }
  } else if (next !== current) {
    writeFileSync(INDEX_PATH, next);
    console.log('index.html: Versionen aktualisiert');
  }
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
