// #604 (odd/tasks/backlog-553-604-513.md S2): doctor in pnpm and npm workspaces. The app is one package
// of a workspace whose root holds the lockfile, the overrides and the install store. Single-package
// apps keep their output byte for byte.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';
import { run } from '../src/cli.mjs';
import * as detect from '../src/detect.mjs';
import {
  json,
  MANIFESTS,
  npmViteFixture,
  npmWorkspaceFixture,
  pnpmNextFixture,
  pnpmWorkspaceFixture,
  runBin,
  runInProcess,
  sri,
  tarball,
  treeHash,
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
const pnpmWorkspace = () => track(pnpmWorkspaceFixture());
const npmWorkspace = () => track(npmWorkspaceFixture());
const temp = (prefix) => {
  const directory = mkdtempSync(join(tmpdir(), prefix));
  scratch.push(directory);
  return directory;
};
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));
const editJson = (path, edit) => writeFileSync(path, json(edit(readJson(path))));
const editText = (path, edit) => writeFileSync(path, edit(readFileSync(path, 'utf8')));
const skipped = 'Release check skipped: pass --from <dir>.';
const noSystemMd = 'DS051 skipped Skipped: no design/system.md in the project or up to its repository root.';

// The whole stdout of a clean doctor run for the workspace fixtures (Vite + native CSS).
const clean = (manager, argument = 'app') =>
  [
    `egdev-ds doctor ${argument} (${manager} workspace: .., vite, native)`,
    `DS014 skipped ${skipped}`,
    `DS017 skipped ${skipped}`,
    noSystemMd,
    `DS052 skipped ${skipped}`,
    '0 errors, 0 warnings, 4 skipped.',
    ''
  ].join('\n');

// Exit code plus the non-skipped finding lines of an in-process doctor run from the workspace root.
async function doctor(fixture, extra = []) {
  const result = await runInProcess(run, ['doctor', fixture.argument, ...extra], fixture.root);
  assert.equal(result.stderr, '', 'Findings go to stdout; stderr stays empty');
  const lines = result.stdout.trimEnd().split('\n');
  return { status: result.status, findings: lines.slice(1, -1).filter((line) => !/^DS\d{3} skipped /.test(line)) };
}

test('S2 #604 pnpm workspace (Guasa-like): the app is one package, doctor is clean, exact stdout, nothing written', () => {
  const fixture = pnpmWorkspace();
  const before = treeHash(fixture.root);
  assert.deepEqual(runBin(['doctor', 'app'], fixture.root), { status: 0, stdout: clean('pnpm'), stderr: '' });
  assert.equal(treeHash(fixture.root), before, 'doctor never writes');
});

test('S2 #604 doctor run from inside the app, as `pnpm --filter <app> ds:doctor` does, finds the same root', () => {
  const fixture = pnpmWorkspace();
  assert.deepEqual(runBin(['doctor', '.'], fixture.project), {
    status: 0,
    stdout: clean('pnpm', '.'),
    stderr: ''
  });
});

test('S2 #604 --json names the workspace root and keeps every other field', () => {
  const fixture = pnpmWorkspace();
  const result = runBin(['doctor', 'app', '--json'], fixture.root);
  assert.equal(result.status, 0);
  const document = JSON.parse(result.stdout);
  assert.deepEqual(
    { ...document, findings: document.findings.map(({ code, severity }) => `${code} ${severity}`) },
    {
      schemaVersion: 1,
      command: 'doctor',
      project: 'app',
      packageManager: 'pnpm',
      workspaceRoot: '..',
      framework: 'vite',
      cssMode: 'native',
      release: null,
      actions: [],
      findings: ['DS014 skipped', 'DS017 skipped', 'DS051 skipped', 'DS052 skipped'],
      result: 'current'
    }
  );
});

test('S2 #604 DS012 reads the workspace root lockfile: tampered tarball, wrong integrity and stale lock still fail', async () => {
  const tampered = pnpmWorkspace();
  write(
    join(tampered.project, 'vendor/egdev', tampered.vendorName('ui')),
    tarball({ ...MANIFESTS.ui, description: 'tampered' })
  );
  assert.deepEqual(await doctor(tampered), {
    status: 1,
    findings: [
      'DS012 error ../pnpm-lock.yaml: Integrity mismatch: @egdev/ui (file:app/vendor/egdev/egdev-ui-0.3.1-e712915.tgz).'
    ]
  });
  const mismatch = pnpmWorkspace();
  editText(join(mismatch.root, 'pnpm-lock.yaml'), (text) =>
    text.replace(sri(tarball(MANIFESTS.tokens)), sri(Buffer.from('other')))
  );
  assert.deepEqual((await doctor(mismatch)).findings, [
    'DS012 error ../pnpm-lock.yaml: Integrity mismatch: @egdev/tokens (file:app/vendor/egdev/egdev-tokens-0.5.0-e712915.tgz).'
  ]);
  const stale = pnpmWorkspace();
  editText(join(stale.root, 'pnpm-lock.yaml'), (text) =>
    text
      .split('\n\n')
      .filter((block) => !block.includes('@egdev/ui@'))
      .join('\n\n')
  );
  assert.deepEqual((await doctor(stale)).findings, [
    'DS012 error ../pnpm-lock.yaml: Not in the lockfile: @egdev/ui (file:./vendor/egdev/egdev-ui-0.3.1-e712915.tgz); run pnpm install.'
  ]);
});

test('S2 #604 a lock entry of another workspace package does not count for this app', async () => {
  const fixture = pnpmWorkspace();
  editText(join(fixture.root, 'pnpm-lock.yaml'), (text) =>
    [
      text,
      "  '@egdev/ui@file:packages/shared/vendor/egdev/egdev-ui-0.3.1-e712915.tgz':",
      `    resolution: {integrity: ${sri(Buffer.from('shared'))}, tarball: file:packages/shared/vendor/egdev/egdev-ui-0.3.1-e712915.tgz}`,
      ''
    ].join('\n')
  );
  assert.deepEqual(await doctor(fixture), { status: 0, findings: [] });
});

test('S2 #604 DS015 accepts the workspace store only for the vendored version: wrong version, foreign link, not installed', async () => {
  const version = pnpmWorkspace();
  writeFileSync(join(version.installed('ui'), 'package.json'), json({ ...MANIFESTS.ui, version: '0.3.0' }));
  assert.deepEqual(await doctor(version), {
    status: 1,
    findings: ['DS015 error @egdev/ui installed 0.3.0, vendored tarball is 0.3.1; run pnpm install.']
  });
  const outside = temp('egdev-ds-ws-outside-');
  write(join(outside, 'ui/package.json'), json(MANIFESTS.ui));
  const foreign = pnpmWorkspace();
  rmSync(join(foreign.project, 'node_modules/@egdev/ui'));
  symlinkSync(join(outside, 'ui'), join(foreign.project, 'node_modules/@egdev/ui'));
  assert.deepEqual(await doctor(foreign), {
    status: 1,
    findings: [
      `DS015 error @egdev/ui resolves outside the project and the workspace node_modules: ${realpathSync(join(outside, 'ui'))}.`
    ]
  });
  const sibling = pnpmWorkspace();
  write(join(sibling.root, 'packages/ui-fork/package.json'), json(MANIFESTS.ui));
  rmSync(join(sibling.project, 'node_modules/@egdev/ui'));
  symlinkSync(join(sibling.root, 'packages/ui-fork'), join(sibling.project, 'node_modules/@egdev/ui'));
  assert.deepEqual((await doctor(sibling)).findings, [
    `DS015 error @egdev/ui resolves outside the project and the workspace node_modules: ${realpathSync(join(sibling.root, 'packages/ui-fork'))}.`
  ]);
  const missing = pnpmWorkspace();
  rmSync(join(missing.project, 'node_modules/@egdev/ui'));
  assert.deepEqual((await doctor(missing)).findings, ['DS015 error @egdev/ui is not installed; run pnpm install.']);
});

test('S2 #604 DS016 reads the overrides from the workspace root file, written relative to the root', async () => {
  const missing = pnpmWorkspace();
  editText(join(missing.root, 'pnpm-workspace.yaml'), (text) =>
    text
      .split('\n')
      .filter((line) => !line.includes("'@egdev/ui'"))
      .join('\n')
  );
  assert.deepEqual(await doctor(missing), {
    status: 1,
    findings: [
      "DS016 error ../pnpm-workspace.yaml: Missing pnpm override: '@egdev/ui': 'file:./app/vendor/egdev/egdev-ui-0.3.1-e712915.tgz'."
    ]
  });
  const wrong = pnpmWorkspace();
  editText(join(wrong.root, 'pnpm-workspace.yaml'), (text) =>
    text.replace(wrong.rootSpec('ui'), wrong.rootSpec('tokens'))
  );
  assert.deepEqual((await doctor(wrong)).findings, [
    'DS016 error ../pnpm-workspace.yaml: pnpm override for @egdev/ui points at file:./app/vendor/egdev/egdev-tokens-0.5.0-e712915.tgz; the dependency points at file:./app/vendor/egdev/egdev-ui-0.3.1-e712915.tgz.'
  ]);
});

test('S2 #604 DS002 and DS003 fall back to the workspace root only when the app has no signal of its own', async () => {
  const pinned = pnpmWorkspace();
  editJson(join(pinned.root, 'package.json'), (manifest) => ({ ...manifest, packageManager: 'pnpm@11.0.0' }));
  assert.deepEqual(await doctor(pinned), {
    status: 0,
    findings: ['DS003 warning ../package.json: packageManager pnpm@11.0.0 differs from the design system pin pnpm@10.']
  });
  const none = pnpmWorkspace();
  rmSync(join(none.root, 'pnpm-lock.yaml'));
  assert.deepEqual((await doctor(none)).findings, [
    'DS002 error Cannot detect the package manager: add a lockfile or packageManager.'
  ]);
  const onlyPin = pnpmWorkspace();
  rmSync(join(onlyPin.root, 'pnpm-lock.yaml'));
  editJson(join(onlyPin.root, 'package.json'), (manifest) => ({ ...manifest, packageManager: 'pnpm@10.34.6' }));
  assert.deepEqual(await doctor(onlyPin), {
    status: 1,
    findings: ['DS012 error ../pnpm-lock.yaml: Missing lockfile: run pnpm install.']
  });
  const both = pnpmWorkspace();
  writeFileSync(join(both.root, 'package-lock.json'), json({ lockfileVersion: 3, packages: {} }));
  assert.deepEqual((await doctor(both)).findings, [
    'DS002 error Both package-lock.json and pnpm-lock.yaml exist; remove one.'
  ]);
  const own = pnpmWorkspace();
  editJson(join(own.project, 'package.json'), (manifest) => ({ ...manifest, packageManager: 'npm@10.9.0' }));
  const result = await runInProcess(run, ['doctor', 'app'], own.root);
  assert.equal(result.stdout.split('\n')[0], 'egdev-ds doctor app (npm workspace: .., vite, native)');
  assert.ok(!result.stdout.includes('DS002'), 'the own pin of the app is a signal');
});

test('S2 #604 the root search stops at the repository root, and without one stays in the app', async () => {
  const ownRepo = pnpmWorkspace();
  mkdirSync(join(ownRepo.project, '.git'));
  const nested = await runInProcess(run, ['doctor', 'app'], ownRepo.root);
  assert.equal(nested.stdout.split('\n')[0], 'egdev-ds doctor app (unknown, vite, native)');
  assert.ok(nested.stdout.includes('DS002 error Cannot detect the package manager: add a lockfile or packageManager.'));
  const noRepo = pnpmWorkspace();
  rmSync(join(noRepo.root, '.git'), { recursive: true });
  const loose = await runInProcess(run, ['doctor', 'app'], noRepo.root);
  assert.equal(loose.stdout.split('\n')[0], 'egdev-ds doctor app (unknown, vite, native)');
  assert.ok(loose.stdout.includes('DS002 error Cannot detect the package manager: add a lockfile or packageManager.'));
});

test('S2 #604 npm workspaces: root package-lock.json, root overrides and hoisted installs; exact stdout', () => {
  const fixture = npmWorkspace();
  const before = treeHash(fixture.root);
  assert.deepEqual(runBin(['doctor', 'app'], fixture.root), { status: 0, stdout: clean('npm'), stderr: '' });
  assert.deepEqual(runBin(['doctor', '.'], fixture.project), { status: 0, stdout: clean('npm', '.'), stderr: '' });
  assert.equal(treeHash(fixture.root), before, 'doctor never writes');
});

test('S2 #604 npm workspaces: tampered lock, stale lock, wrong version, foreign link and missing override still fail', async () => {
  const mismatch = npmWorkspace();
  editJson(join(mismatch.root, 'package-lock.json'), (lock) => {
    lock.packages['node_modules/@egdev/ui'].integrity = sri(Buffer.from('other'));
    return lock;
  });
  assert.deepEqual(await doctor(mismatch), {
    status: 1,
    findings: [
      'DS012 error ../package-lock.json: Integrity mismatch: @egdev/ui (file:app/vendor/egdev-ui-0.3.1-e712915.tgz).'
    ]
  });
  const stale = npmWorkspace();
  editJson(join(stale.root, 'package-lock.json'), (lock) => {
    delete lock.packages['node_modules/@egdev/ui'];
    return lock;
  });
  assert.deepEqual((await doctor(stale)).findings, [
    'DS012 error ../package-lock.json: Not in the lockfile: @egdev/ui (file:vendor/egdev-ui-0.3.1-e712915.tgz); run npm install.'
  ]);
  const version = npmWorkspace();
  writeFileSync(join(version.installed('ui'), 'package.json'), json({ ...MANIFESTS.ui, version: '0.3.0' }));
  assert.deepEqual((await doctor(version)).findings, [
    'DS015 error @egdev/ui installed 0.3.0, vendored tarball is 0.3.1; run npm install.'
  ]);
  const outside = temp('egdev-ds-ws-outside-');
  write(join(outside, 'ui/package.json'), json(MANIFESTS.ui));
  const foreign = npmWorkspace();
  rmSync(foreign.installed('ui'), { recursive: true });
  symlinkSync(join(outside, 'ui'), foreign.installed('ui'));
  assert.deepEqual((await doctor(foreign)).findings, [
    `DS015 error @egdev/ui resolves outside the project and the workspace node_modules: ${realpathSync(join(outside, 'ui'))}.`
  ]);
  const missing = npmWorkspace();
  rmSync(missing.installed('ui'), { recursive: true });
  assert.deepEqual((await doctor(missing)).findings, ['DS015 error @egdev/ui is not installed; run npm install.']);
  const overrides = npmWorkspace();
  editJson(join(overrides.root, 'package.json'), (manifest) => ({ ...manifest, overrides: {} }));
  assert.deepEqual((await doctor(overrides)).findings, [
    'DS016 error ../package.json: Missing npm override: "@egdev/system": "file:vendor/egdev-system-0.4.1-e712915.tgz".'
  ]);
});

// #705 step 0 (real npm 11.19.1): npm resolves a root override's relative `file:` path from the folder of the
// app, so the override is written like the app's own dependency specifier. The root-relative form fails to install.
test('S4 #705 npm accepts a root override written like the app’s own specifier, with or without ./', async () => {
  const plain = npmWorkspace();
  assert.deepEqual(await doctor(plain), { status: 0, findings: [] });
  const dotted = npmWorkspace();
  editJson(join(dotted.root, 'package.json'), (manifest) => ({
    ...manifest,
    overrides: { '@egdev/system': 'file:./vendor/egdev-system-0.4.1-e712915.tgz' }
  }));
  assert.deepEqual(await doctor(dotted), { status: 0, findings: [] });
  const reference = npmWorkspace();
  editJson(join(reference.root, 'package.json'), (manifest) => ({
    ...manifest,
    overrides: { '@egdev/system': '$@egdev/system' }
  }));
  assert.deepEqual(await doctor(reference), { status: 0, findings: [] }, 'the $ reference keeps working');
});

test('S4 #705 npm flags a root override written relative to the root: npm cannot install it from the app folder', async () => {
  const rooted = npmWorkspace();
  editJson(join(rooted.root, 'package.json'), (manifest) => ({
    ...manifest,
    overrides: { '@egdev/system': rooted.rootSpec('system') }
  }));
  const finding =
    'DS010 error ../package.json: Unsafe vendored path: @egdev/system (file:./app/vendor/egdev-system-0.4.1-e712915.tgz); npm resolves root override paths from the app folder, not the root: write file:vendor/egdev-system-0.4.1-e712915.tgz.';
  assert.deepEqual(await doctor(rooted), { status: 1, findings: [finding] }, 'one finding, not a second DS016');
  const unneeded = npmWorkspace();
  editJson(join(unneeded.root, 'package.json'), (manifest) => ({
    ...manifest,
    overrides: { '@egdev/system': unneeded.spec('system'), '@egdev/tokens': unneeded.rootSpec('tokens') }
  }));
  assert.deepEqual(
    (await doctor(unneeded)).findings,
    [
      'DS010 error ../package.json: Unsafe vendored path: @egdev/tokens (file:./app/vendor/egdev-tokens-0.5.0-e712915.tgz); npm resolves root override paths from the app folder, not the root: write file:vendor/egdev-tokens-0.5.0-e712915.tgz.'
    ],
    'every @egdev override is checked, whether or not the app needs it'
  );
  const nested = npmWorkspace();
  editJson(join(nested.root, 'package.json'), (manifest) => ({
    ...manifest,
    overrides: { '@egdev/system': { '.': nested.rootSpec('system') } }
  }));
  assert.deepEqual((await doctor(nested)).findings, [finding], 'the nested `.` form is read too');
});

test('S4 #705 PRESERVE pnpm root overrides keep their root-relative form; single-package npm keeps $ references', async () => {
  const pnpm = pnpmWorkspace();
  assert.deepEqual(await doctor(pnpm), { status: 0, findings: [] });
  const nexo = track(npmViteFixture());
  const result = await runInProcess(run, ['doctor', 'apps/hub'], nexo.root);
  assert.equal(result.status, 0);
  assert.ok(!result.stdout.includes('DS010') && !result.stdout.includes('DS016'));
});

test('S2 #604 PRESERVE single-package apps keep their output byte for byte, with or without a repository root', async () => {
  const nexo = track(npmViteFixture());
  const plain = runBin(['doctor', 'apps/hub'], nexo.root);
  assert.equal(plain.status, 0);
  assert.equal(plain.stdout.split('\n')[0], 'egdev-ds doctor apps/hub (npm, vite, native)');
  mkdirSync(join(nexo.root, '.git'));
  assert.deepEqual(runBin(['doctor', 'apps/hub'], nexo.root), plain, 'a repository root alone adds nothing');
  assert.equal(JSON.parse(runBin(['doctor', 'apps/hub', '--json'], nexo.root).stdout).workspaceRoot, undefined);
  const website = track(pnpmNextFixture());
  const own = runBin(['doctor', '.'], website.root);
  assert.equal(own.stdout.split('\n')[0], 'egdev-ds doctor . (pnpm, next, tailwind)');
  mkdirSync(join(website.root, '.git'));
  assert.deepEqual(
    runBin(['doctor', '.'], website.root),
    own,
    'an app with its own pnpm-workspace.yaml is its own root'
  );
});

test('S2 #604 findWorkspaceRoot: nearest pnpm-workspace.yaml or package.json workspaces, up to the repository root', () => {
  const layout = (files, project) => {
    const base = temp('egdev-ds-root-');
    for (const [path, content] of Object.entries(files)) {
      write(join(base, path), content);
    }
    mkdirSync(join(base, project), { recursive: true });
    return { base, project: join(base, project) };
  };
  const found = (files, project) => {
    const { base, project: path } = layout(files, project);
    const root = detect.findWorkspaceRoot(path);
    return root === path ? 'project' : root === base ? 'base' : root.slice(base.length + 1);
  };
  const repo = { '.git/HEAD': '' };
  assert.equal(found({ ...repo, 'package.json': json({ name: 'solo' }) }, 'apps/web'), 'project', 'no marker');
  assert.equal(found({ ...repo, 'pnpm-workspace.yaml': 'packages:\n  - apps/*\n' }, 'apps/web'), 'base');
  assert.equal(found({ ...repo, 'package.json': json({ workspaces: ['apps/*'] }) }, 'apps/web'), 'base');
  assert.equal(found({ ...repo, 'package.json': json({ workspaces: { packages: ['apps/*'] } }) }, 'apps/web'), 'base');
  assert.equal(found({ ...repo, 'package.json': json({ workspaces: 'apps/*' }) }, 'apps/web'), 'project');
  assert.equal(found({ ...repo, 'package.json': '{ nope' }, 'apps/web'), 'project');
  assert.equal(
    found({ ...repo, 'pnpm-workspace.yaml': 'packages:\n  - web/*\n' }, 'web/app'),
    'base',
    'one level or several'
  );
  assert.equal(
    found(
      { ...repo, 'pnpm-workspace.yaml': 'packages:\n  - .\n', 'apps/web/pnpm-workspace.yaml': 'packages:\n  - .\n' },
      'apps/web'
    ),
    'project',
    'the nearest marker wins, the one in the app included (Recado: packages: [.])'
  );
  assert.equal(
    found(
      { ...repo, 'package.json': json({ workspaces: ['apps/*'] }), 'apps/package.json': json({ workspaces: ['*'] }) },
      'apps/web'
    ),
    'apps',
    'nearest wins among ancestors'
  );
  assert.equal(
    found(
      { '.git/HEAD': '', 'pnpm-workspace.yaml': 'packages:\n  - repo/**\n', 'repo/.git/HEAD': '' },
      'repo/apps/web'
    ),
    'project',
    'a marker above the repository root is not a workspace of this app'
  );
  assert.equal(
    found({ 'pnpm-workspace.yaml': 'packages:\n  - apps/*\n' }, 'apps/web'),
    'project',
    'no repository root'
  );
  const { project } = layout(
    { '.git': 'gitdir: ../elsewhere\n', 'pnpm-workspace.yaml': 'packages:\n  - app\n' },
    'app'
  );
  assert.equal(detect.findWorkspaceRoot(project), dirname(project), 'a worktree .git file counts');
});
