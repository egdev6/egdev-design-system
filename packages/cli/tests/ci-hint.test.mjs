// S4b (odd/tasks/backlog-553-604-513.md): `egdev-ds upgrade` prints "Add <doctor script> to CI." only when
// no GitHub Actions workflow of the app, its workspace root or its repository root references `ds:doctor`.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { run } from '../src/cli.mjs';
import * as detect from '../src/detect.mjs';
import {
  CHANGELOGS_B,
  COMMIT,
  FULL_SET,
  fakeInstaller,
  freshNpmVite,
  MANIFESTS_B,
  npmViteFixture,
  OTHER_COMMIT,
  pnpmNextFixture,
  releaseFixture,
  runInProcess,
  write
} from './helpers.mjs';

const scratch = [];
after(() => {
  for (const path of scratch) {
    rmSync(path, { recursive: true, force: true });
  }
});
const track = (fixture) => {
  scratch.push(fixture.root);
  return fixture;
};
const temp = (prefix) => {
  const directory = mkdtempSync(join(tmpdir(), prefix));
  scratch.push(directory);
  return directory;
};
const releaseB = () => {
  const directory = releaseFixture(FULL_SET, OTHER_COMMIT, { manifests: MANIFESTS_B, changelogs: CHANGELOGS_B });
  scratch.push(directory);
  return directory;
};
const workflow = (directory, name, text) => write(join(directory, '.github/workflows', name), text);
const CI = (command) =>
  `name: CI\non: [push]\njobs:\n  check:\n    runs-on: ubuntu-latest\n    steps:\n      - run: ${command}\n`;
const NPM_HINT = ['  Add npm run ds:doctor to CI.'];
const PNPM_HINT = ['  Add pnpm ds:doctor to CI.'];

// The "to CI" lines of a real, successful text upgrade A → B after `setup` prepared the fixture.
async function upgradeHint(fixture, setup) {
  setup?.(fixture);
  const result = await runInProcess(run, ['upgrade', fixture.argument, '--from', releaseB()], fixture.root, {
    runner: fakeInstaller().runner
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /^Upgraded to /m);
  return result.stdout.split('\n').filter((line) => line.includes('to CI'));
}

test('S4b upgrade prints the CI hint when the app has no workflow, or none references ds:doctor', async () => {
  assert.deepEqual(await upgradeHint(track(npmViteFixture())), NPM_HINT, 'no .github directory');
  assert.deepEqual(await upgradeHint(track(pnpmNextFixture())), PNPM_HINT, 'pnpm wording');
  assert.deepEqual(
    await upgradeHint(track(npmViteFixture()), ({ project }) => workflow(project, 'ci.yml', CI('npm test'))),
    NPM_HINT,
    'a workflow that runs other commands'
  );
  assert.deepEqual(
    await upgradeHint(track(npmViteFixture()), ({ project }) => {
      write(join(project, '.github/workflows/notes.md'), 'npm run ds:doctor\n');
      write(join(project, '.github/ds-doctor.yml'), CI('npm run ds:doctor'));
    }),
    NPM_HINT,
    'only .yml and .yaml files under .github/workflows count'
  );
});

test('S4b upgrade omits the CI hint when a workflow of the app references ds:doctor', async () => {
  assert.deepEqual(
    await upgradeHint(track(npmViteFixture()), ({ project }) => workflow(project, 'ci.yml', CI('npm run ds:doctor'))),
    []
  );
  assert.deepEqual(
    await upgradeHint(track(pnpmNextFixture()), ({ project }) =>
      workflow(project, 'checks.yaml', CI('pnpm --filter app ds:doctor'))
    ),
    [],
    '.yaml and any command form'
  );
});

test('S4b a commented-out reference is not a reference; a trailing comment does not hide a real one', async () => {
  assert.deepEqual(
    await upgradeHint(track(npmViteFixture()), ({ project }) =>
      workflow(project, 'ci.yml', CI('npm test\n      # - run: npm run ds:doctor'))
    ),
    NPM_HINT
  );
  assert.deepEqual(
    await upgradeHint(track(npmViteFixture()), ({ project }) =>
      workflow(project, 'ci.yml', CI('npm run ds:doctor # design system guard'))
    ),
    []
  );
});

test('S4b upgrade looks for the workflow at the repository root, where GitHub reads it, and not above it', async () => {
  assert.deepEqual(
    await upgradeHint(track(npmViteFixture()), ({ root }) => {
      mkdirSync(join(root, '.git'));
      workflow(root, 'ci.yml', CI('npm run --workspace apps/hub ds:doctor'));
    }),
    [],
    'Nexo layout: the app is apps/hub, CI lives at the repository root'
  );
  assert.deepEqual(
    await upgradeHint(track(npmViteFixture()), ({ root, project }) => {
      mkdirSync(join(project, '.git'));
      workflow(root, 'ci.yml', CI('npm run ds:doctor'));
    }),
    NPM_HINT,
    'a workflow above the repository root is another repository’s'
  );
});

test('S4b workflowRunsDoctor checks the app, its workspace root and its repository root', () => {
  const layout = (files, project) => {
    const base = temp('egdev-ds-ci-');
    for (const [path, text] of Object.entries(files)) {
      write(join(base, path), text);
    }
    mkdirSync(join(base, project), { recursive: true });
    return join(base, project);
  };
  const repo = { '.git/HEAD': '' };
  const marker = { 'web/pnpm-workspace.yaml': 'packages:\n  - app\n' };
  const ci = CI('pnpm ds:doctor');
  assert.equal(detect.workflowRunsDoctor(layout({ ...repo, 'web/app/.github/workflows/ci.yml': ci }, 'web/app')), true);
  assert.equal(
    detect.workflowRunsDoctor(layout({ ...repo, ...marker, 'web/.github/workflows/ci.yml': ci }, 'web/app')),
    true
  );
  assert.equal(
    detect.workflowRunsDoctor(layout({ ...repo, ...marker, '.github/workflows/ci.yml': ci }, 'web/app')),
    true
  );
  assert.equal(
    detect.workflowRunsDoctor(layout({ ...repo, 'web/.github/workflows/ci.yml': ci }, 'web/app')),
    false,
    'a folder between the app and the repository root that is no workspace root is not searched'
  );
  assert.equal(
    detect.workflowRunsDoctor(layout({ ...repo, ...marker, '.github/workflows/ci.yml': CI('pnpm test') }, 'web/app')),
    false
  );
  assert.equal(
    detect.workflowRunsDoctor(layout({ '.github/workflows/ci.yml': ci }, 'web/app')),
    false,
    'no repository root'
  );
});

test('S4b PRESERVE init prints the CI hint unchanged, whatever the workflows say', async () => {
  const fixture = track(freshNpmVite());
  workflow(fixture.project, 'ci.yml', CI('npm run ds:doctor'));
  const from = releaseFixture(FULL_SET, COMMIT);
  scratch.push(from);
  const result = await runInProcess(run, ['init', fixture.argument, '--from', from, '--no-install'], fixture.root);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(
    result.stdout.split('\n').filter((line) => line.includes('to CI')),
    NPM_HINT
  );
});
