import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';

function check(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = new URL(`${entry.name}${entry.isDirectory() ? '/' : ''}`, directory);
    if (entry.isDirectory()) {
      check(path);
    } else if (entry.name.endsWith('.ts')) {
      assert.doesNotMatch(readFileSync(path, 'utf8'), /node:(?:http|https|net|dgram)|\bfetch\s*\(/);
    }
  }
}
test('server source does not use network APIs', () => check(new URL('../src/', import.meta.url)));

const withoutComments = (source) => source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
const importsOf = (source) =>
  [...source.matchAll(/(?:from\s+|import\s*\(\s*|require\s*\(\s*)['"]([^'"]+)['"]/g)].map((match) => match[1]);

// The capability and request modules are pure: only relative imports and zod, no clock, randomness, environment or
// locale-dependent comparison, so the same artifact and arguments always give the same text (#702).
const pureModules = () => {
  const files = [];
  for (const directory of ['capability', 'request']) {
    for (const name of readdirSync(new URL(`../src/${directory}/`, import.meta.url))) {
      if (name.endsWith('.ts')) {
        files.push(new URL(`../src/${directory}/${name}`, import.meta.url));
      }
    }
  }
  for (const name of ['find-capability', 'draft-consumer-request', 'outcome']) {
    files.push(new URL(`../src/tools/${name}.ts`, import.meta.url));
  }
  return files;
};

test('capability and request modules import no node: module and use no clock, randomness or locale', () => {
  const files = pureModules();
  assert.ok(files.length >= 12, `${files.length} modules are checked`);
  for (const file of files) {
    const source = withoutComments(readFileSync(file, 'utf8'));
    const specifiers = importsOf(source);
    for (const specifier of specifiers) {
      assert.ok(specifier.startsWith('.') || specifier === 'zod', `${file.pathname}: unexpected import ${specifier}`);
      assert.ok(!specifier.startsWith('node:'), `${file.pathname}: ${specifier}`);
    }
    assert.doesNotMatch(
      source,
      /\b(?:Date\.now|new Date|Math\.random|process\.|localeCompare|toLocale\w*|Intl\.)/,
      file.pathname
    );
  }
});

test('the structural scan sees an unexpected node: import and ignores prose in comments', () => {
  const scan = (source) => importsOf(withoutComments(source));
  assert.deepEqual(scan("import { readFileSync } from 'node:fs';\nconst x = await import('node:net');"), [
    'node:fs',
    'node:net'
  ]);
  assert.deepEqual(scan("import { z } from 'zod';\nimport type { A } from './a.js';"), ['zod', './a.js']);
  assert.deepEqual(scan("// import x from 'node:fs'\n/* import y from 'node:net' */\nimport z from './z.js';"), [
    './z.js'
  ]);
  assert.equal(
    withoutComments('const url = "https://example.org"; // never localeCompare'),
    'const url = "https://example.org"; '
  );
});
