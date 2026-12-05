import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { devNull } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { compareArtifact, measureFileChanges } from './artifact-growth-report.mjs';

const cli = fileURLToPath(new URL('./artifact-growth-report.mjs', import.meta.url));
const usage = 'Usage: pnpm artifact:growth [--base <ref>]\n';

const delta = (label, base, working) => ({ label, base, working, delta: working - base });

function runCli(args, options) {
  const result = spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', ...options });
  assert.ifError(result.error);
  return result;
}

test('measures top-level value bytes including added and removed keys', () => {
  const base = { name: 'é', components: [], turnedOff: false };
  const working = { name: '界', components: [], added: null };

  assert.deepEqual(compareArtifact(base, working), {
    keys: [delta('added', 0, 4), delta('components', 2, 2), delta('name', 4, 5), delta('turnedOff', 5, 0)],
    exports: []
  });
});

test('matches exports by package and name; reports the largest ten movers and every addition and removal', () => {
  const retained = Array.from({ length: 11 }, (_, i) => ({ package: 'ui', name: `Item${i}`, note: '' }));
  const revised = retained.map((row, i) => ({ ...row, note: 'x'.repeat(i + 1) }));
  const removed = { package: 'ui', name: 'Shared', note: 'x'.repeat(20) };
  const added = { package: 'new', name: 'Shared', note: '' };
  const previous = { package: 'second', name: 'Shared', note: 'x'.repeat(12) };
  const current = { ...previous, note: '' };
  const same = { package: 'ui', name: 'Same' };
  const size = (row) => Buffer.byteLength(JSON.stringify(row));
  const result = compareArtifact(
    { components: [...retained, removed, previous, same] },
    { components: [same, current, ...revised.toReversed(), added] }
  );

  const movers = revised
    .slice(2)
    .toReversed()
    .map((row, i) => ({ ...delta(`ui/${row.name}`, size(retained[10 - i]), size(row)), status: 'changed' }));
  assert.deepEqual(result.exports, [
    { ...delta('ui/Shared', size(removed), 0), status: 'removed' },
    { ...delta('new/Shared', 0, size(added)), status: 'added' },
    { ...delta('second/Shared', size(previous), size(current)), status: 'changed' },
    ...movers
  ]);
});

test('counts raw shipped JSON and Markdown bytes, and gzips only the artifact', () => {
  const artifact = Buffer.from('{ "name": "é" }\n');
  const markdown = Buffer.from('# Reference\n');
  const manifest = Buffer.from('{"files":["design-system.json"]}\n');
  const oldJson = Buffer.from('true\n');
  const base = { shippedJson: new Map([['old.json', oldJson]]) };
  const working = {
    artifact,
    markdown,
    shippedJson: new Map([
      ['package.json', manifest],
      ['design-system.json', artifact]
    ])
  };

  assert.deepEqual(measureFileChanges(base, working), [
    delta('Total shipped JSON', oldJson.length, artifact.length + manifest.length),
    delta('design-system.json', 0, artifact.length),
    delta('old.json', oldJson.length, 0),
    delta('package.json', 0, manifest.length),
    delta('design-system.json (gzip proxy)', 0, gzipSync(artifact).length),
    delta('system.md', 0, markdown.length)
  ]);
});

test('reports a Git base against untracked working files without modifying them', (t) => {
  const cwd = mkdtempSync('/var/tmp/egdev-artifact-growth-');
  t.after(() => rmSync(cwd, { force: true, recursive: true }));
  const env = { ...process.env };
  env.GIT_CONFIG_GLOBAL = devNull;
  env.GIT_CONFIG_SYSTEM = devNull;
  function git(args, input) {
    const result = spawnSync('git', args, { cwd, env, input, encoding: 'utf8' });
    assert.ifError(result.error);
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim();
  }
  const blob = (input) => git(['hash-object', '-w', '--stdin'], input);
  const tree = (input) => git(['mktree'], `${input}\n`);
  const manifest = '{"files":["design-system.json","src"]}\n';
  const baseArtifact = '{"name":"é"}\n';
  const workingArtifact = '{"name":"界"}\n';
  const files = {
    'package.json': manifest,
    'design-system.json': workingArtifact,
    'src/bonus.json': '{}\n',
    'private.json': '[1]\n',
    'system.md': '# 工\n'
  };

  // Store a base tree without staging or committing any fixture files.
  git(['init', '--quiet', '--template=']);
  const systemTree = tree(
    `100644 blob ${blob(manifest)}\tpackage.json\n100644 blob ${blob(baseArtifact)}\tdesign-system.json`
  );
  const packagesTree = tree(`040000 tree ${systemTree}\tsystem`);
  const base = tree(`040000 tree ${packagesTree}\tpackages`);
  const root = join(cwd, 'packages/system');
  mkdirSync(join(root, 'src'), { recursive: true });
  for (const [file, contents] of Object.entries(files)) {
    writeFileSync(join(root, file), contents);
  }

  const result = runCli(['--base', base], { cwd, env });
  const beforeGzip = gzipSync(baseArtifact).length;
  const afterGzip = gzipSync(workingArtifact).length;
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, '');
  assert.equal(
    result.stdout,
    `## Artifact growth

Base: \`${base}\`. Comparison: working tree.

| File or metric | Base (B) | Working tree (B) | Delta (B) |
| --- | ---: | ---: | ---: |
| Total shipped JSON | ${manifest.length + 14} | ${manifest.length + 18} | +4 |
| design-system.json | 14 | 15 | +1 |
| package.json | ${manifest.length} | ${manifest.length} | 0 |
| src/bonus.json | 0 | 3 | +3 |
| design-system.json (gzip proxy) | ${beforeGzip} | ${afterGzip} | +1 |
| system.md | 0 | 6 | +6 |

Gzip measures only design-system.json, as a proxy for tarball growth.

### Top-level keys (compact JSON values)

| Key | Base (B) | Working tree (B) | Delta (B) |
| --- | ---: | ---: | ---: |
| name | 4 | 5 | +1 |

### Exports (top 10 movers plus all additions and removals)

No export byte changes.
`
  );
  assert.deepEqual(readdirSync(root, { recursive: true }).sort(), [...Object.keys(files), 'src'].sort());
  for (const [file, contents] of Object.entries(files)) {
    assert.equal(readFileSync(join(root, file), 'utf8'), contents);
  }
});

test('prints help successfully and rejects invalid arguments with usage on stderr', () => {
  const help = runCli(['--help']);
  assert.equal(help.status, 0);
  assert.equal(help.stdout, usage);
  assert.equal(help.stderr, '');

  for (const args of [['--base'], ['--base', ''], ['--base', '--base'], ['--unknown'], ['--base', 'HEAD', 'extra']]) {
    const result = runCli(args);
    assert.equal(result.status, 2, String(args));
    assert.equal(result.stdout, '');
    assert.equal(result.stderr, usage);
  }
});

test('an unavailable base is advisory, not a usage error or a new artifact', () => {
  const result = runCli(['--base', 'this ref cannot exist']);
  assert.equal(result.status, 0);
  assert.equal(result.stdout, '');
  assert.equal(result.stderr, 'Artifact growth report unavailable: cannot resolve Git base "this ref cannot exist".\n');
});
