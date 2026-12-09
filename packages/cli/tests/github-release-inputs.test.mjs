import assert from 'node:assert/strict';
import { existsSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { USAGE_LINE } from '../src/args.mjs';
import { run } from '../src/cli.mjs';
import { fakeInstaller, npmViteFixture, OTHER_COMMIT, runInProcess, treeHash } from './helpers.mjs';

const COMMANDS = ['upgrade', 'status'];
const TAG = 'release/v0.31';
const FROM = `gh:${TAG}`;
const MANIFEST = join(FROM, 'release.json');

function consumer(t) {
  const { root, argument } = npmViteFixture();
  t.after(() => rmSync(root, { force: true, recursive: true }));
  const { calls, runner } = fakeInstaller();
  return { root, argument, calls, runner, before: treeHash(root) };
}

function ownDownload(t, directory) {
  assert.equal(dirname(directory), resolve(tmpdir()));
  assert.match(basename(directory), /^egdev-ds-gh-/);
  assert.deepEqual(readdirSync(directory), []);
  // Clean up any leaked fixture after checking the CLI did its own cleanup.
  t.after(() => rmSync(directory, { force: true, recursive: true }));
}

const invalidTags = [
  'release/v0..31',
  'release/v0.31.lock',
  'release.lock/v0.31',
  'release/v0@{31}',
  'release/v0\u001f31',
  'release/v0\u007f31',
  'release/v0 31',
  '-release/v0.31',
  '/release/v0.31',
  'release/v0.31/',
  'release/v0.31.',
  'release//v0.31',
  'release/.v0.31',
  '@',
  ...Array.from('~^:?*[\\', (character) => `release/v0${character}31`)
];

for (const tag of invalidTags) {
  test(`invalid tag ${JSON.stringify(tag)} is rejected before downloading`, async (t) => {
    const { argument, root, calls, runner, before } = consumer(t);
    const downloads = [];
    const downloader = (received, directory) => {
      ownDownload(t, directory);
      downloads.push(received);
      throw new Error('an invalid tag reached the downloader');
    };
    for (const command of COMMANDS) {
      const result = await runInProcess(run, [command, argument, '--from', `gh:${tag}`], root, { runner, downloader });
      assert.deepEqual(result, {
        status: 2,
        stdout: '',
        stderr: `Invalid --from: expected a GitHub Release tag after gh:.\n${USAGE_LINE}\n`
      });
      assert.deepEqual(downloads, []);
      assert.deepEqual(calls, []);
      assert.equal(treeHash(root), before);
    }
  });
}

const manifestWithFile = (file) =>
  JSON.stringify({
    schemaVersion: 1,
    commit: OTHER_COMMIT,
    dirty: false,
    packages: [{ name: '@egdev/ui', version: '0.4.0', file, sha256: '0'.repeat(64) }]
  });
const invalidEntry = `Invalid ${MANIFEST}: packages[0] needs name, version, file and a 64-hex sha256.\n`;

for (const [label, manifest, stderr] of [
  ['missing release.json', undefined, `Cannot read ${MANIFEST}: not found.\n`],
  ['invalid JSON', '{', `Cannot read ${MANIFEST}: invalid JSON.\n`],
  ['forward-slash traversal', manifestWithFile('../egdev-ui-0.4.0.tgz'), invalidEntry],
  ['backslash traversal', manifestWithFile('..\\egdev-ui-0.4.0.tgz'), invalidEntry]
]) {
  test(`GitHub release with ${label} fails without app changes and removes the download`, async (t) => {
    const { argument, root, calls, runner, before } = consumer(t);
    const downloads = [];
    const downloader = (tag, directory) => {
      assert.equal(tag, TAG);
      ownDownload(t, directory);
      downloads.push(directory);
      if (manifest !== undefined) {
        writeFileSync(join(directory, 'release.json'), manifest);
      }
    };
    for (const [index, command] of COMMANDS.entries()) {
      const result = await runInProcess(run, [command, argument, '--from', FROM], root, { runner, downloader });
      assert.deepEqual(result, { status: 1, stdout: '', stderr });
      assert.equal(downloads.length, index + 1);
      assert.equal(existsSync(downloads[index]), false);
      assert.deepEqual(calls, []);
      assert.equal(treeHash(root), before);
    }
  });
}
