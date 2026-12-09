import assert from 'node:assert/strict';
import { copyFileSync, existsSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { USAGE_LINE } from '../src/args.mjs';
import { run } from '../src/cli.mjs';
import {
  CHANGELOGS_B,
  FULL_SET,
  fakeInstaller,
  MANIFESTS_B,
  npmViteFixture,
  OTHER_COMMIT,
  releaseFixture,
  runInProcess,
  treeContents,
  treeHash
} from './helpers.mjs';

const TAG = 'ds/2026-12-09';
const FROM = `gh:${TAG}`;
const APP = 'apps/hub';
const CLI_TARBALL = 'egdev-cli-0.1.1.tgz';
const fixture = (t) => {
  const app = npmViteFixture();
  const source = releaseFixture(FULL_SET, OTHER_COMMIT, { manifests: MANIFESTS_B, changelogs: CHANGELOGS_B });
  t.after(() => {
    rmSync(app.root, { recursive: true, force: true });
    rmSync(source, { recursive: true, force: true });
  });
  const downloads = [];
  const downloader = async (tag, directory) => {
    assert.equal(dirname(directory), resolve(tmpdir()));
    assert.match(basename(directory), /^egdev-ds-gh-/);
    assert.deepEqual(readdirSync(directory), []);
    // Handle a leaked scratch folder without ever removing an app or repository folder.
    t.after(() => rmSync(directory, { recursive: true, force: true }));
    assert.equal(tag, TAG);
    downloads.push([tag, directory]);
    for (const file of readdirSync(source)) {
      copyFileSync(join(source, file), join(directory, file));
    }
  };
  return { ...app, source, downloader, downloads };
};

function assertDownloadRemoved(downloads) {
  assert.equal(downloads.length, 1);
  assert.equal(existsSync(downloads[0][1]), false);
}

test('status --from gh:<tag> compares the verified release without modifying or installing in the app', async (t) => {
  const { root, source, downloader, downloads } = fixture(t);
  const before = treeHash(root);
  const downloadedSourceBefore = treeHash(source);
  const { runner, calls } = fakeInstaller();
  const args = ['status', APP, '--json', '--from'];
  const local = await runInProcess(run, [...args, source], root, { runner });
  assert.equal(local.status, 0);
  assert.equal(local.stderr, '');
  assert.equal(JSON.parse(local.stdout).upgradeAvailable, true);
  assert.deepEqual(await runInProcess(run, [...args, FROM], root, { downloader, runner }), {
    status: 0,
    stdout: local.stdout.replace(JSON.stringify(source), JSON.stringify(FROM)),
    stderr: ''
  });
  assert.equal(JSON.parse(local.stdout).release.commit, OTHER_COMMIT);
  assert.deepEqual(calls, []);
  assert.equal(treeHash(root), before);
  assert.equal(treeHash(source), downloadedSourceBefore);
  assertDownloadRemoved(downloads);
});

test('upgrade --from gh:<tag> applies the same verified release and install as a local folder', async (t) => {
  const { root, project, source, downloader, downloads } = fixture(t);
  const local = npmViteFixture();
  t.after(() => rmSync(local.root, { recursive: true, force: true }));
  const args = ['upgrade', APP, '--json', '--from'];
  const baseline = await runInProcess(run, [...args, source], local.root, { runner: fakeInstaller().runner });
  const { calls, runner } = fakeInstaller();
  assert.equal(baseline.status, 0);
  assert.equal(baseline.stderr, 'added 4 packages\n');
  assert.equal(JSON.parse(baseline.stdout).result, 'applied');
  assert.deepEqual(await runInProcess(run, [...args, FROM], root, { downloader, runner }), {
    status: 0,
    stdout: baseline.stdout.replace(JSON.stringify(source), JSON.stringify(FROM)),
    stderr: 'added 4 packages\n'
  });
  assert.deepEqual(calls, [['npm', ['install'], project]]);
  assert.deepEqual(treeContents(root), treeContents(local.root));
  assertDownloadRemoved(downloads);
});

test('bad checksums or missing tarballs fail before writes or install, including packages not selected by the app', async (t) => {
  for (const command of ['upgrade', 'status']) {
    await t.test(command, async (sub) => {
      const { root, source, downloader, downloads } = fixture(sub);
      const { runner, calls } = fakeInstaller();
      const before = treeHash(root);
      writeFileSync(join(source, CLI_TARBALL), 'a corrupt tarball');
      const args = [command, APP, '--json', '--from', FROM];
      assert.deepEqual(await runInProcess(run, args, root, { downloader, runner }), {
        status: 1,
        stdout: '',
        stderr: `Release mismatch: ${join(FROM, CLI_TARBALL)} sha256 differs from ${join(FROM, 'release.json')}.\n`
      });
      assertDownloadRemoved(downloads);
      assert.deepEqual(calls, []);
      assert.equal(treeHash(root), before);
      rmSync(join(source, CLI_TARBALL));
      assert.deepEqual(await runInProcess(run, args, root, { downloader, runner }), {
        status: 1,
        stdout: '',
        stderr: `Release file missing: ${join(FROM, CLI_TARBALL)} (listed in ${join(FROM, 'release.json')}).\n`
      });
      assert.equal(downloads.length, 2);
      assert.equal(existsSync(downloads[1][1]), false);
      assert.deepEqual(calls, []);
      assert.equal(treeHash(root), before);
    });
  }
});

test('rejects a downloaded tarball not recorded in release.json', async (t) => {
  const { root, source, downloader, downloads } = fixture(t);
  const { runner, calls } = fakeInstaller();
  const before = treeHash(root);
  const file = 'egdev-cli-unlisted.tgz';
  writeFileSync(join(source, file), 'not recorded');
  assert.deepEqual(await runInProcess(run, ['upgrade', APP, '--from', FROM], root, { downloader, runner }), {
    status: 1,
    stdout: '',
    stderr: `Release file not listed: ${join(FROM, file)} (not in ${join(FROM, 'release.json')}).\n`
  });
  assert.deepEqual(calls, []);
  assert.equal(treeHash(root), before);
  assertDownloadRemoved(downloads);
});

test('failed downloads clean up temporary files and leave the app untouched', async (t) => {
  const { root, downloads, downloader } = fixture(t);
  const { runner, calls } = fakeInstaller();
  const before = treeHash(root);
  assert.deepEqual(
    await runInProcess(run, ['upgrade', APP, '--from', FROM], root, {
      async downloader(tag, directory) {
        await downloader(tag, directory);
        throw new Error('fixture download failed.');
      },
      runner
    }),
    { status: 1, stdout: '', stderr: `Cannot download ${FROM}: fixture download failed.\n` }
  );
  assert.deepEqual(calls, []);
  assert.equal(treeHash(root), before);
  assertDownloadRemoved(downloads);
});

test('empty GitHub tag is misuse; init and doctor still treat gh: input as a local path', async (t) => {
  const { root, downloads, downloader } = fixture(t);
  const { runner, calls } = fakeInstaller();
  const before = treeHash(root);
  for (const command of ['upgrade', 'status']) {
    assert.deepEqual(await runInProcess(run, [command, APP, '--from', 'gh:'], root, { downloader, runner }), {
      status: 2,
      stdout: '',
      stderr: `Invalid --from: expected a GitHub Release tag after gh:.\n${USAGE_LINE}\n`
    });
  }
  for (const command of ['init', 'doctor']) {
    for (const from of [FROM, 'gh:release/v0..31']) {
      assert.deepEqual(await runInProcess(run, [command, APP, '--from', from], root, { downloader, runner }), {
        status: 2,
        stdout: '',
        stderr: `No release folder: ${from} not found.\n`
      });
    }
  }
  assert.deepEqual(downloads, []);
  assert.deepEqual(calls, []);
  assert.equal(treeHash(root), before);
});
