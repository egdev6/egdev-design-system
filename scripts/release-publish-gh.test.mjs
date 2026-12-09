import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { treeHash } from '../packages/cli/tests/helpers.mjs';

const USAGE = 'Usage: pnpm release:publish-gh --tag <tag> [--dry-run]\n';

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'egdev-publish-test-'));
  t.after(() => rmSync(root, { force: true, recursive: true }));
  copyFileSync(new URL('../package.json', import.meta.url), join(root, 'package.json'));
  for (const [member, version] of Object.entries({
    cli: '0.1.0',
    mcp: '0.4.1',
    system: '0.4.1',
    tokens: '0.5.0',
    ui: '0.3.1'
  })) {
    const directory = join(root, 'packages', member);
    mkdirSync(directory, { recursive: true });
    writeFileSync(join(directory, 'package.json'), JSON.stringify({ name: `@egdev/${member}`, version }));
  }
  mkdirSync(join(root, 'release'));
  writeFileSync(join(root, 'release', 'old.tgz'), 'Previous local release, not to be published.');
  return root;
}

async function invoke(root, args) {
  const { scripts } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  assert.equal(scripts['release:publish-gh'], 'node scripts/release-publish-gh.mjs');
  const { runCli } = await import('./release-publish-gh.mjs');
  const calls = [];
  let stdout = '';
  let stderr = '';
  const status = await runCli(['--dry-run', ...args], {
    root,
    spawn(command, argv) {
      calls.push([command, ...argv]);
      throw new Error('Tests may not launch the packer or publish a release.');
    },
    stdout: (text) => {
      stdout += text;
    },
    stderr: (text) => {
      stderr += text;
    }
  });
  return { status, stdout, stderr, calls };
}

test('publish dry run plans a fresh pack and a release for an existing tag with exactly the release set', async (t) => {
  const root = fixture(t);
  const before = treeHash(root);
  for (const tag of ['ds/2026-12-09', 'v0.31']) {
    assert.deepEqual(await invoke(root, ['--tag', tag]), {
      status: 0,
      stdout: [
        'Dry run: no packing or publishing.',
        '  pnpm release:pack --out-dir <temp>',
        `  gh release create --repo egdev6/egdev-design-system --verify-tag --generate-notes -- ${tag} ` +
          '<temp>/release.json <temp>/egdev-tokens-0.5.0.tgz <temp>/egdev-ui-0.3.1.tgz ' +
          '<temp>/egdev-system-0.4.1.tgz <temp>/egdev-mcp-0.4.1.tgz <temp>/egdev-cli-0.1.0.tgz',
        ''
      ].join('\n'),
      stderr: '',
      calls: []
    });
    assert.equal(treeHash(root), before);
  }
});

test('publish rejects a missing, invalid or repeated tag before launching a command', async (t) => {
  const root = fixture(t);
  const before = treeHash(root);
  for (const args of [
    [],
    ['--tag'],
    ['--tag', '--latest'],
    ['--tag', 'two words'],
    ['--tag', 'ds-1', '--tag', 'ds-2']
  ]) {
    assert.deepEqual(await invoke(root, args), { status: 2, stdout: '', stderr: USAGE, calls: [] });
    assert.equal(treeHash(root), before);
  }
});
