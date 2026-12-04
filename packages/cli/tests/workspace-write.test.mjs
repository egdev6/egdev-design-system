// #705 (odd/tasks/tooling-702-705.md S4): `init`, `upgrade` and `status` for an app that is one package of a pnpm or
// npm workspace. They write the app files as for any app, plus only the workspace root's `@egdev/*` override entries
// and its lockfile; the package manager runs from the root. Single-package apps keep their behavior.
import assert from 'node:assert/strict';
import { existsSync, linkSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { after, test } from 'node:test';
import { run } from '../src/cli.mjs';
import * as detect from '../src/detect.mjs';
import { rewriteNpmLock } from '../src/lockfile.mjs';
import {
  CHANGELOGS_B,
  COMMIT,
  FULL_SET,
  fakeInstaller,
  fakeWorkspaceInstaller,
  freshNpmVite,
  freshNpmWorkspace,
  freshPnpmWorkspace,
  genericHookStep,
  json,
  MANIFESTS,
  MANIFESTS_B,
  npmWorkspaceFixture,
  OTHER_COMMIT,
  pnpmWorkspaceFixture,
  releaseFixture,
  runInProcess,
  sha256,
  sri,
  tarball,
  treeContents,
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
const releaseA = () => {
  const directory = releaseFixture(FULL_SET, COMMIT);
  scratch.push(directory);
  return directory;
};
const releaseB = () => {
  const directory = releaseFixture(FULL_SET, OTHER_COMMIT, { manifests: MANIFESTS_B, changelogs: CHANGELOGS_B });
  scratch.push(directory);
  return directory;
};
const read = (path) => readFileSync(path, 'utf8');
const readJson = (path) => JSON.parse(read(path));
const editJson = (path, edit) => writeFileSync(path, json(edit(readJson(path))));
const editText = (path, edit) => writeFileSync(path, edit(read(path)));

const A7 = COMMIT.slice(0, 7);
const B7 = OTHER_COMMIT.slice(0, 7);
const PACKAGES = ['tokens', 'ui', 'system', 'mcp', 'cli'];
const line = (verb, path, detail) => `  ${verb.padEnd(8)}${path}${detail ? `  ${detail}` : ''}`;
const vendored = (pkg, manifests = MANIFESTS, commit = A7) =>
  `vendor/egdev/egdev-${pkg}-${manifests[pkg].version}-${commit}.tgz`;
const appSpec = (pkg) => `file:./${vendored(pkg)}`;
const rootSpec = (pkg, manifests = MANIFESTS, commit = A7) => `file:./app/${vendored(pkg, manifests, commit)}`;

// The paths outside node_modules that differ between two treeContents snapshots.
function changed(before, after) {
  return [...new Set([...Object.keys(before), ...Object.keys(after)])]
    .filter((path) => before[path] !== after[path] && !path.includes('/node_modules'))
    .sort();
}

const init = (fixture, args, runner) =>
  runInProcess(run, ['init', fixture.argument, ...args], fixture.root, runner ? { runner } : {});
const upgrade = (fixture, args, runner) =>
  runInProcess(run, ['upgrade', fixture.argument, ...args], fixture.root, runner ? { runner } : {});

// An existing app peer for the upgrade fixtures: pnpm keeps react in the app's node_modules.
function installAppPeers(fixture) {
  for (const name of ['react', 'react-dom']) {
    write(join(fixture.project, 'node_modules', name, 'package.json'), json({ name, version: '19.3.0' }));
  }
  return fixture;
}
const pnpmVendored = () => installAppPeers(track(pnpmWorkspaceFixture()));
const npmVendored = () => track(npmWorkspaceFixture());

// Everything a doctor run reports as an error, from the workspace root as the repository scripts run it.
async function doctorErrors(fixture, extra = []) {
  const result = await runInProcess(run, ['doctor', fixture.argument, ...extra], fixture.root);
  assert.equal(result.stderr, '');
  return {
    status: result.status,
    header: result.stdout.split('\n')[0],
    errors: result.stdout.split('\n').filter((entry) => / error /.test(entry))
  };
}

// The DS code of every warning a doctor run prints, from the workspace root as the repository scripts run it.
async function doctorWarnings(fixture) {
  const result = await runInProcess(run, ['doctor', fixture.argument], fixture.root);
  assert.equal(result.stderr, '');
  return result.stdout
    .split('\n')
    .filter((entry) => /^DS\d+ warning /.test(entry))
    .map((entry) => entry.split(' ')[0]);
}

// The server `init` or `upgrade` left in `<project>/.mcp.json`, and the script it names as an MCP client started in
// the app resolves it: a relative argument is relative to the client's working directory.
function mcpServer(fixture) {
  const server = readJson(join(fixture.project, '.mcp.json')).mcpServers['egdev-design-system'];
  return { server, script: resolve(fixture.project, server.args[0]) };
}

// pnpm links the package below the app; npm hoists it to the workspace root and leaves nothing below the app (#705).
const MCP_PLAIN = { command: 'node', args: ['node_modules/@egdev/mcp/dist/index.js'] };
const MCP_HOISTED = { command: 'node', args: ['../node_modules/@egdev/mcp/dist/index.js'] };

const copyLine = (pkg) => line('copy', vendored(pkg), `sha256 ${sha256(tarball(MANIFESTS[pkg])).slice(0, 12)}…`);
const appManifestLines = [
  line('edit', 'package.json', `dependencies.@egdev/tokens = ${appSpec('tokens')}`),
  line('edit', 'package.json', `dependencies.@egdev/ui = ${appSpec('ui')}`),
  line('edit', 'package.json', `devDependencies.@egdev/system = ${appSpec('system')}`),
  line('edit', 'package.json', `devDependencies.@egdev/mcp = ${appSpec('mcp')}`),
  line('edit', 'package.json', `devDependencies.@egdev/cli = ${appSpec('cli')}`),
  line('keep', 'package.json', 'dependencies.react = ^19.3.0'),
  line('keep', 'package.json', 'dependencies.react-dom = ^19.3.0'),
  line('edit', 'package.json', 'scripts.ds:doctor = egdev-ds doctor .')
];
const appFileLines = (fixture) => [
  line('edit', 'src/index.css', '+@import "@egdev/tokens/tokens.css"'),
  line('edit', 'src/index.css', '+@import "@egdev/ui/styles.css"'),
  line('create', 'egdev-ds.json', `localRepo=${basename(fixture.root)}`),
  line('create', '.mcp.json', 'mcpServers.egdev-design-system'),
  line('create', 'CONTRIBUTING.md', 'consumer requests summary'),
  line('create', 'AGENTS.md', 'design system agent rules')
];
const NEXT_STEPS = (doctorScript) => [
  'Next steps:',
  '  Restart the dev server with --force.',
  '  Regenerate design/system.md with egdev-system-md --write.',
  `  Add ${doctorScript} to CI.`,
  genericHookStep(doctorScript),
  'Review the diff before committing.'
];

const APP_FILES = [
  './app/.mcp.json',
  './app/AGENTS.md',
  './app/CONTRIBUTING.md',
  './app/egdev-ds.json',
  './app/package.json',
  './app/src/index.css',
  './app/vendor',
  './app/vendor/egdev',
  ...PACKAGES.map((pkg) => `./app/${vendored(pkg)}`)
];

test('AC31 init in a pnpm workspace app writes the app files and only the root overrides, installs from the root, doctor is clean', async () => {
  const fixture = track(freshPnpmWorkspace());
  const from = releaseA();
  const before = treeContents(fixture.root);
  const originalYaml = read(join(fixture.root, 'pnpm-workspace.yaml'));
  const { calls, runner } = fakeWorkspaceInstaller();
  const result = await init(fixture, ['--from', from], runner);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, 'added 5 packages\n', 'the package manager output is passed through');
  assert.deepEqual(
    result.stdout,
    [
      `egdev-ds init app (pnpm workspace: .., vite, native) from ${from} at ${A7}`,
      ...PACKAGES.map(copyLine),
      ...appManifestLines,
      ...PACKAGES.map((pkg) => line('edit', '../pnpm-workspace.yaml', `overrides.@egdev/${pkg} = ${rootSpec(pkg)}`)),
      ...appFileLines(fixture),
      line('run', 'pnpm install --no-frozen-lockfile', 'in ..'),
      `Initialized at ${A7}; 5 vendored integrities verified.`,
      ...NEXT_STEPS('pnpm ds:doctor'),
      ''
    ].join('\n')
  );
  assert.deepEqual(calls, [['pnpm', ['install', '--no-frozen-lockfile'], fixture.root]], 'the root is the cwd');
  assert.deepEqual(
    changed(before, treeContents(fixture.root)),
    [...APP_FILES, './pnpm-lock.yaml', './pnpm-workspace.yaml'].sort(),
    'the only files written outside the app are the root overrides and the root lockfile'
  );
  assert.equal(
    read(join(fixture.root, 'pnpm-workspace.yaml')),
    `${originalYaml}\noverrides:\n${PACKAGES.map((pkg) => `  '@egdev/${pkg}': '${rootSpec(pkg)}'`).join('\n')}\n`,
    'comments and settings survive; strictPeerDependencies is not written'
  );
  const manifest = readJson(join(fixture.project, 'package.json'));
  assert.equal(manifest.overrides, undefined);
  assert.equal(manifest.pnpm, undefined);
  assert.equal(manifest.packageManager, undefined, 'a global pnpm pin is never written from an app');
  assert.equal(manifest.dependencies['@egdev/ui'], appSpec('ui'), 'app dependencies stay relative to the app');
  assert.equal(
    read(join(fixture.root, 'package.json')),
    json({ name: 'guasa', private: true }),
    'root manifest untouched'
  );
  assert.deepEqual(await doctorErrors(fixture), {
    status: 0,
    header: 'egdev-ds doctor app (pnpm workspace: .., vite, native)',
    errors: []
  });
  const before2 = treeContents(fixture.root);
  const again = await init(fixture, ['--from', from], runner);
  assert.deepEqual(again, {
    status: 0,
    stdout: `egdev-ds init app (pnpm workspace: .., vite, native) from ${from} at ${A7}\nAlready at ${A7}; 5 vendored integrities verified; no changes.\n`,
    stderr: ''
  });
  assert.deepEqual(treeContents(fixture.root), before2, 'a second run changes nothing, the root included');
  assert.equal(calls.length, 1, 'and installs nothing');
});

test('AC31 init --json names the workspace root and the ../ paths; --dry-run writes nothing anywhere, root included', async () => {
  const fixture = track(freshPnpmWorkspace());
  const from = releaseA();
  const before = treeHash(fixture.root);
  const { calls, runner } = fakeWorkspaceInstaller();
  const result = await init(fixture, ['--from', from, '--dry-run', '--json'], runner);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, '');
  const document = JSON.parse(result.stdout);
  assert.deepEqual(Object.keys(document).slice(0, 5), [
    'schemaVersion',
    'command',
    'project',
    'packageManager',
    'workspaceRoot'
  ]);
  assert.equal(document.workspaceRoot, '..');
  assert.equal(document.result, 'planned');
  assert.deepEqual(
    document.actions.filter(({ path }) => path.startsWith('../')),
    PACKAGES.map((pkg) => ({
      verb: 'edit',
      path: '../pnpm-workspace.yaml',
      detail: `overrides.@egdev/${pkg} = ${rootSpec(pkg)}`
    }))
  );
  assert.deepEqual(document.actions.at(-1), {
    verb: 'run',
    path: 'pnpm install --no-frozen-lockfile',
    detail: 'in ..'
  });
  assert.equal(treeHash(fixture.root), before, 'dry run writes nothing, the root included');
  assert.deepEqual(calls, []);
  const text = await init(fixture, ['--from', from, '--dry-run'], runner);
  assert.match(text.stdout, /^egdev-ds init app \(pnpm workspace: \.\., vite, native\) from /);
  assert.match(text.stdout, /\n {2}edit {4}\.\.\/pnpm-workspace\.yaml {2}overrides\.@egdev\/ui = /);
  assert.ok(text.stdout.endsWith('Dry run: nothing written.\n'));
  assert.equal(treeHash(fixture.root), before);
});

test('AC31 --no-install prints the install command for the workspace root as its next step', async () => {
  const fixture = track(freshPnpmWorkspace());
  const result = await init(fixture, ['--from', releaseA(), '--no-install']);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /\n {2}Run pnpm install --no-frozen-lockfile in the workspace root \(\.\.\)\.\n/);
  assert.ok(!result.stdout.includes('  run     '), 'no install action is planned');
});

test('AC32 init in an npm workspace app writes only the internal root override, app-relative; root lock verified, doctor clean', async () => {
  const fixture = track(freshNpmWorkspace());
  const from = releaseA();
  const before = treeContents(fixture.root);
  const { calls, runner } = fakeWorkspaceInstaller();
  const result = await init(fixture, ['--from', from], runner);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, 'added 5 packages\n');
  const override = `file:./${vendored('system')}`;
  assert.deepEqual(
    result.stdout,
    [
      `egdev-ds init app (npm workspace: .., vite, native) from ${from} at ${A7}`,
      ...PACKAGES.map(copyLine),
      ...appManifestLines,
      line('edit', '../package.json', `overrides.@egdev/system = ${override}`),
      ...appFileLines(fixture),
      line('run', 'npm install', 'in ..'),
      `Initialized at ${A7}; 5 vendored integrities verified.`,
      ...NEXT_STEPS('npm run ds:doctor'),
      ''
    ].join('\n')
  );
  assert.deepEqual(calls, [['npm', ['install'], fixture.root]]);
  assert.deepEqual(
    changed(before, treeContents(fixture.root)),
    [...APP_FILES, './package-lock.json', './package.json'].sort()
  );
  assert.deepEqual(readJson(join(fixture.root, 'package.json')), {
    name: 'mono',
    private: true,
    workspaces: ['app'],
    overrides: { '@egdev/system': override }
  });
  const manifest = readJson(join(fixture.project, 'package.json'));
  assert.equal(manifest.overrides, undefined, 'npm reads overrides at the root only');
  assert.equal(
    readJson(join(fixture.root, 'package-lock.json')).packages['node_modules/@egdev/ui'].resolved,
    `file:app/${vendored('ui')}`
  );
  assert.deepEqual(await doctorErrors(fixture), {
    status: 0,
    header: 'egdev-ds doctor app (npm workspace: .., vite, native)',
    errors: []
  });
  const json1 = JSON.parse((await init(fixture, ['--from', from, '--dry-run', '--json'])).stdout);
  assert.equal(json1.result, 'current', 'the idempotent run is current');
  assert.equal(json1.workspaceRoot, '..');
});

test('AC32 --packages tokens,ui has no internal dependency, so no root manifest is written at all', async () => {
  const fixture = track(freshNpmWorkspace());
  const before = treeContents(fixture.root);
  const { runner } = fakeWorkspaceInstaller();
  const result = await init(fixture, ['--from', releaseA(), '--packages', 'tokens,ui'], runner);
  assert.equal(result.status, 0, result.stderr);
  assert.ok(!result.stdout.includes('../package.json'), 'the plan names no root manifest');
  const after = treeContents(fixture.root);
  assert.equal(after['./package.json'], before['./package.json'], 'root package.json byte-identical');
  assert.ok(changed(before, after).includes('./package-lock.json'), 'the root lock is written by the install');
  assert.equal(readJson(join(fixture.project, 'package.json')).overrides, undefined);
});

test('AC32 init in an npm workspace app wires .mcp.json to the root install npm hoists: resolvable from the app, no new root write, no DS050', async () => {
  const fixture = track(freshNpmWorkspace());
  const before = treeContents(fixture.root);
  const { runner } = fakeWorkspaceInstaller();
  const result = await init(fixture, ['--from', releaseA()], runner);
  assert.equal(result.status, 0, result.stderr);
  const { server, script } = mcpServer(fixture);
  assert.deepEqual(server, MCP_HOISTED);
  assert.equal(script, join(fixture.root, 'node_modules/@egdev/mcp/dist/index.js'));
  assert.ok(existsSync(script), 'the entry reaches the server script the install put in place');
  assert.ok(
    !existsSync(join(fixture.project, 'node_modules')),
    'npm leaves nothing below the app, so the plain path cannot resolve'
  );
  assert.ok(!existsSync(join(fixture.root, '.mcp.json')), '.mcp.json stays an app file');
  assert.deepEqual(
    changed(before, treeContents(fixture.root)),
    [...APP_FILES, './package-lock.json', './package.json'].sort(),
    'the files written outside the app are the same as before: no new root write'
  );
  assert.deepEqual(await doctorWarnings(fixture), [], 'DS050 accepts the path');
});

test('AC31 PRESERVE init in a pnpm workspace app keeps the plain .mcp.json path: pnpm links the package below the app', async () => {
  const fixture = track(freshPnpmWorkspace());
  const { runner } = fakeWorkspaceInstaller();
  const result = await init(fixture, ['--from', releaseA()], runner);
  assert.equal(result.status, 0, result.stderr);
  const { server, script } = mcpServer(fixture);
  assert.deepEqual(server, MCP_PLAIN);
  assert.equal(script, join(fixture.project, 'node_modules/@egdev/mcp/dist/index.js'));
  assert.ok(existsSync(script), 'the link pnpm creates below the app reaches the server script');
  assert.deepEqual(await doctorWarnings(fixture), []);
});

test('AC32 the npm .mcp.json path follows the workspace root of a nested app: apps/hub reaches ../../node_modules', async () => {
  const fixture = track(freshNpmVite());
  rmSync(join(fixture.project, 'package-lock.json'));
  write(join(fixture.root, '.git'), 'gitdir: fixture\n');
  write(join(fixture.root, 'package.json'), json({ name: 'nexo', private: true, workspaces: ['apps/*'] }));
  write(
    join(fixture.root, 'package-lock.json'),
    json({
      name: 'nexo',
      lockfileVersion: 3,
      requires: true,
      packages: { '': { name: 'nexo', workspaces: ['apps/*'] }, 'apps/hub': { name: 'hub' } }
    })
  );
  const { runner } = fakeWorkspaceInstaller({ app: 'apps/hub' });
  const result = await init(fixture, ['--from', releaseA()], runner);
  assert.equal(result.status, 0, result.stderr);
  const { server, script } = mcpServer(fixture);
  assert.deepEqual(server, { command: 'node', args: ['../../node_modules/@egdev/mcp/dist/index.js'] });
  assert.equal(script, join(fixture.root, 'node_modules/@egdev/mcp/dist/index.js'));
  assert.ok(existsSync(script), 'the entry reaches the server script the install put in place');
  assert.deepEqual(await doctorWarnings(fixture), []);
});

test('AC32 an existing .mcp.json in an npm workspace app: other servers stay, an equal entry is kept, the plain path is a conflict --force replaces', async () => {
  const wire = (fixture, servers) => write(join(fixture.project, '.mcp.json'), json({ mcpServers: servers }));
  const other = { command: 'npx', args: ['other-mcp'] };

  const added = track(freshNpmWorkspace());
  wire(added, { other });
  const addedRun = await init(added, ['--from', releaseA()], fakeWorkspaceInstaller().runner);
  assert.equal(addedRun.status, 0, addedRun.stderr);
  assert.ok(addedRun.stdout.includes(line('edit', '.mcp.json', 'mcpServers.egdev-design-system')));
  assert.deepEqual(readJson(join(added.project, '.mcp.json')), {
    mcpServers: { other, 'egdev-design-system': MCP_HOISTED }
  });

  const kept = track(freshNpmWorkspace());
  wire(kept, { 'egdev-design-system': MCP_HOISTED });
  const keptText = read(join(kept.project, '.mcp.json'));
  const keptRun = await init(kept, ['--from', releaseA()], fakeWorkspaceInstaller().runner);
  assert.equal(keptRun.status, 0, keptRun.stderr);
  assert.ok(keptRun.stdout.includes(line('keep', '.mcp.json', 'mcpServers.egdev-design-system')));
  assert.equal(read(join(kept.project, '.mcp.json')), keptText, 'an equal entry is not rewritten');

  const conflicting = track(freshNpmWorkspace());
  wire(conflicting, { 'egdev-design-system': MCP_PLAIN });
  const before = treeContents(conflicting.root);
  assert.deepEqual(await init(conflicting, ['--from', releaseA()], fakeWorkspaceInstaller().runner), {
    status: 2,
    stdout: '',
    stderr: [
      `Conflict: .mcp.json mcpServers.egdev-design-system is ${JSON.stringify(MCP_PLAIN)}; egdev-ds sets ${JSON.stringify(MCP_HOISTED)}.`,
      '1 conflict: nothing written; pass --force to replace only these values.',
      ''
    ].join('\n')
  });
  assert.deepEqual(changed(before, treeContents(conflicting.root)), [], 'a conflict writes nothing, the root included');
  const forced = await init(conflicting, ['--from', releaseA(), '--force'], fakeWorkspaceInstaller().runner);
  assert.equal(forced.status, 0, forced.stderr);
  assert.deepEqual(readJson(join(conflicting.project, '.mcp.json')), {
    mcpServers: { 'egdev-design-system': MCP_HOISTED }
  });
  assert.deepEqual(await doctorWarnings(conflicting), []);
});

test('AC32 DS050 accepts the hoisted path from the app and still flags a script that does not exist', async () => {
  const fixture = npmVendored();
  // The #604 fixture wires .mcp.json at the workspace root, where the hoisted path resolves; the app's own file is read here.
  rmSync(join(fixture.root, '.mcp.json'));
  const cases = [
    ['../node_modules/@egdev/mcp/dist/index.js', []],
    ['node_modules/@egdev/mcp/dist/index.js', ['DS050']],
    ['../node_modules/@egdev/mcp/dist/missing.js', ['DS050']]
  ];
  for (const [script, expected] of cases) {
    const servers = { 'egdev-design-system': { command: 'node', args: [script] } };
    write(join(fixture.project, '.mcp.json'), json({ mcpServers: servers }));
    assert.deepEqual(await doctorWarnings(fixture), expected, script);
  }
});

test('AC31 AC32 the root is found from a nested app and its glob entry: apps/hub listed by apps/*, root ../..', async () => {
  const fixture = track(freshNpmVite());
  rmSync(join(fixture.project, 'package-lock.json'));
  write(join(fixture.root, '.git'), 'gitdir: fixture\n');
  write(join(fixture.root, 'pnpm-workspace.yaml'), "packages:\n  - 'apps/*'\n");
  write(join(fixture.root, 'pnpm-lock.yaml'), "lockfileVersion: '9.0'\n");
  write(join(fixture.root, 'package.json'), json({ name: 'nexo', private: true }));
  const result = await init(fixture, ['--from', releaseA(), '--dry-run']);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /^egdev-ds init apps\/hub \(pnpm workspace: \.\.\/\.\., vite, native\) from /);
  assert.match(
    result.stdout,
    /\n {2}edit {4}\.\.\/\.\.\/pnpm-workspace\.yaml {2}overrides\.@egdev\/tokens = file:\.\/apps\/hub\/vendor\/egdev\//
  );
  assert.match(result.stdout, /\n {2}run {5}pnpm install --no-frozen-lockfile {2}in \.\.\/\.\.\n/);
});

test('AC31 an existing pnpm.overrides object in the root package.json takes the overrides, labelled ../package.json', async () => {
  const fixture = track(freshPnpmWorkspace());
  editJson(join(fixture.root, 'package.json'), (manifest) => ({
    ...manifest,
    pnpm: { overrides: { lodash: '4.17.21' } }
  }));
  const originalYaml = read(join(fixture.root, 'pnpm-workspace.yaml'));
  const before = treeContents(fixture.root);
  const { runner } = fakeWorkspaceInstaller();
  const result = await init(fixture, ['--from', releaseA()], runner);
  assert.equal(result.status, 0, result.stderr);
  assert.match(
    result.stdout,
    new RegExp(
      `\\n {2}edit {4}\\.\\./package\\.json {2}pnpm\\.overrides\\.@egdev/ui = ${rootSpec('ui').replaceAll('.', '\\.')}\\n`
    )
  );
  assert.equal(read(join(fixture.root, 'pnpm-workspace.yaml')), originalYaml, 'the workspace file is not touched');
  assert.deepEqual(readJson(join(fixture.root, 'package.json')).pnpm.overrides, {
    lodash: '4.17.21',
    ...Object.fromEntries(PACKAGES.map((pkg) => [`@egdev/${pkg}`, rootSpec(pkg)]))
  });
  assert.ok(!changed(before, treeContents(fixture.root)).includes('./pnpm-workspace.yaml'));
  assert.deepEqual(await doctorErrors(fixture), {
    status: 0,
    header: 'egdev-ds doctor app (pnpm workspace: .., vite, native)',
    errors: []
  });
});

test('AC33 upgrade in a pnpm workspace app: app specifiers, root overrides written back root-relative, old tarballs removed, root install', async () => {
  const fixture = pnpmVendored();
  const from = releaseB();
  const before = treeContents(fixture.root);
  const originalYaml = read(join(fixture.root, 'pnpm-workspace.yaml'));
  const { calls, runner } = fakeWorkspaceInstaller();
  const result = await upgrade(fixture, ['--from', from], runner);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, 'added 4 packages\n');
  assert.match(
    result.stdout,
    new RegExp(
      `^egdev-ds upgrade app \\(pnpm workspace: \\.\\., vite, native\\) from ${from.replaceAll('.', '\\.')} at ${B7}\\n`
    )
  );
  for (const pkg of ['tokens', 'ui', 'system', 'mcp']) {
    assert.ok(
      result.stdout.includes(
        line('edit', '../pnpm-workspace.yaml', `overrides.@egdev/${pkg} = ${rootSpec(pkg, MANIFESTS_B, B7)}`)
      ),
      `root override of ${pkg}`
    );
    assert.ok(
      result.stdout.includes(
        line(
          'edit',
          'package.json',
          `${pkg === 'tokens' || pkg === 'ui' ? 'dependencies' : 'devDependencies'}.@egdev/${pkg} = file:./${vendored(pkg, MANIFESTS_B, B7)}`
        )
      )
    );
  }
  assert.ok(result.stdout.includes(line('run', 'pnpm install --no-frozen-lockfile', 'in ..')));
  assert.deepEqual(calls, [['pnpm', ['install', '--no-frozen-lockfile'], fixture.root]]);
  let expectedYaml = originalYaml;
  for (const pkg of ['tokens', 'ui', 'system', 'mcp']) {
    expectedYaml = expectedYaml.replace(rootSpec(pkg), rootSpec(pkg, MANIFESTS_B, B7));
  }
  assert.equal(read(join(fixture.root, 'pnpm-workspace.yaml')), expectedYaml, 'quotes, layout and order survive');
  const after = treeContents(fixture.root);
  assert.deepEqual(
    changed(before, after),
    [
      './app/package.json',
      './pnpm-lock.yaml',
      './pnpm-workspace.yaml',
      ...['tokens', 'ui', 'system', 'mcp'].flatMap((pkg) => [
        `./app/${vendored(pkg)}`,
        `./app/${vendored(pkg, MANIFESTS_B, B7)}`
      ])
    ].sort()
  );
  for (const pkg of ['tokens', 'ui', 'system', 'mcp']) {
    assert.equal(after[`./app/${vendored(pkg)}`], undefined, `old ${pkg} tarball removed under the app`);
  }
  assert.equal(readJson(join(fixture.root, 'package.json')).name, 'guasa');
  assert.deepEqual(await doctorErrors(fixture), {
    status: 0,
    header: 'egdev-ds doctor app (pnpm workspace: .., vite, native)',
    errors: []
  });
  const again = await upgrade(fixture, ['--from', from], runner);
  assert.equal(again.status, 0, again.stderr);
  assert.equal(
    again.stdout,
    `egdev-ds upgrade app (pnpm workspace: .., vite, native) from ${from} at ${B7}\nAlready at ${B7}; 4 vendored integrities verified; no changes.\n`
  );
  assert.equal(calls.length, 1, 'the second run spawns nothing');
});

test('AC33 upgrade --add in a pnpm workspace app also pins the added package at the root, relative to the root', async () => {
  const fixture = pnpmVendored();
  const from = releaseB();
  const { calls, runner } = fakeWorkspaceInstaller();
  const result = await upgrade(fixture, ['--from', from, '--add', 'cli'], runner);
  assert.equal(result.status, 0, result.stderr);
  const cli = `vendor/egdev/egdev-cli-${MANIFESTS_B.cli.version}-${B7}.tgz`;
  assert.ok(result.stdout.includes(line('edit', 'package.json', `devDependencies.@egdev/cli = file:./${cli}`)));
  assert.ok(result.stdout.includes(line('edit', '../pnpm-workspace.yaml', `overrides.@egdev/cli = file:./app/${cli}`)));
  assert.match(
    read(join(fixture.root, 'pnpm-workspace.yaml')),
    new RegExp(`'@egdev/cli': 'file:\\./app/${cli.replaceAll('.', '\\.')}'`)
  );
  assert.equal(readJson(join(fixture.project, 'package.json')).devDependencies['@egdev/cli'], `file:./${cli}`);
  assert.deepEqual(calls, [['pnpm', ['install', '--no-frozen-lockfile'], fixture.root]]);
  assert.deepEqual(await doctorErrors(fixture), {
    status: 0,
    header: 'egdev-ds doctor app (pnpm workspace: .., vite, native)',
    errors: []
  });
  const again = await upgrade(fixture, ['--from', from, '--add', 'cli'], runner);
  assert.match(again.stdout, /Already at b54222c; 5 vendored integrities verified; no changes\.\n$/);
});

test('AC33 upgrade --add mcp in an npm workspace app writes the .mcp.json of the hoisted install', async () => {
  const fixture = track(freshNpmWorkspace());
  const { runner } = fakeWorkspaceInstaller();
  const first = await init(fixture, ['--from', releaseA(), '--packages', 'tokens,ui,system'], runner);
  assert.equal(first.status, 0, first.stderr);
  assert.ok(!existsSync(join(fixture.project, '.mcp.json')), 'no .mcp.json without mcp');
  const result = await upgrade(fixture, ['--from', releaseB(), '--add', 'mcp'], runner);
  assert.equal(result.status, 0, result.stderr);
  assert.ok(result.stdout.includes(line('create', '.mcp.json', 'mcpServers.egdev-design-system')));
  const { server, script } = mcpServer(fixture);
  assert.deepEqual(server, MCP_HOISTED);
  assert.ok(existsSync(script), 'the entry reaches the server script the install put in place');
  assert.deepEqual(await doctorErrors(fixture), {
    status: 0,
    header: 'egdev-ds doctor app (npm workspace: .., vite, native)',
    errors: []
  });
  assert.deepEqual(await doctorWarnings(fixture), []);
});

test('AC33 upgrade in an npm workspace app: app specifiers, the root override and the root lock entries, member included', async () => {
  const fixture = npmVendored();
  const from = releaseB();
  const newFile = (pkg) => `vendor/egdev-${pkg}-${MANIFESTS_B[pkg].version}-${B7}.tgz`;
  const before = treeContents(fixture.root);
  const { calls, runner } = fakeWorkspaceInstaller();
  const result = await upgrade(fixture, ['--from', from], runner);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, 'added 4 packages\n');
  assert.match(result.stdout, /^egdev-ds upgrade app \(npm workspace: \.\., vite, native\) from /);
  assert.ok(
    result.stdout.includes(line('edit', '../package.json', `overrides.@egdev/system = file:${newFile('system')}`))
  );
  for (const pkg of ['tokens', 'ui', 'system', 'mcp']) {
    assert.ok(
      result.stdout.includes(
        line('edit', '../package-lock.json', `node_modules/@egdev/${pkg} = file:app/${newFile(pkg)}`)
      ),
      `lock entry of ${pkg}`
    );
  }
  assert.ok(result.stdout.includes(line('run', 'npm install', 'in ..')));
  assert.deepEqual(calls, [['npm', ['install'], fixture.root]]);
  assert.deepEqual(readJson(join(fixture.root, 'package.json')).overrides, {
    '@egdev/system': `file:${newFile('system')}`
  });
  const lock = readJson(join(fixture.root, 'package-lock.json'));
  assert.equal(lock.packages['node_modules/@egdev/ui'].resolved, `file:app/${newFile('ui')}`);
  assert.equal(
    lock.packages.app.dependencies['@egdev/ui'],
    `file:${newFile('ui')}`,
    'the member entry follows package.json'
  );
  const after = treeContents(fixture.root);
  assert.deepEqual(
    changed(before, after),
    [
      './app/package.json',
      './package-lock.json',
      './package.json',
      ...['tokens', 'ui', 'system', 'mcp'].flatMap((pkg) => [
        `./app/${vendored(pkg).replace('/egdev/', '/')}`,
        `./app/${newFile(pkg)}`
      ])
    ].sort()
  );
  assert.deepEqual(await doctorErrors(fixture), {
    status: 0,
    header: 'egdev-ds doctor app (npm workspace: .., vite, native)',
    errors: []
  });
  const again = await upgrade(fixture, ['--from', from], runner);
  assert.equal(again.status, 0, again.stderr);
  assert.match(again.stdout, new RegExp(`\\nAlready at ${B7}; 4 vendored integrities verified; no changes\\.\\n$`));
});

test('AC33 npm upgrade --no-install rewrites the root lock before any install: resolved root-relative, new integrity, member specifiers', async () => {
  const fixture = npmVendored();
  const from = releaseB();
  const result = await upgrade(fixture, ['--from', from, '--no-install']);
  assert.equal(result.status, 0, result.stderr);
  const lock = readJson(join(fixture.root, 'package-lock.json'));
  const file = `vendor/egdev-ui-${MANIFESTS_B.ui.version}-${B7}.tgz`;
  const entry = lock.packages['node_modules/@egdev/ui'];
  assert.equal(entry.version, MANIFESTS_B.ui.version);
  assert.equal(entry.resolved, `file:app/${file}`);
  assert.equal(entry.integrity, sri(readFileSync(join(fixture.project, file))));
  assert.deepEqual(lock.packages[''], { name: 'mono', workspaces: ['app'] }, 'the root entry is untouched');
  assert.equal(
    lock.packages.app.devDependencies['@egdev/mcp'],
    `file:vendor/egdev-mcp-${MANIFESTS_B.mcp.version}-${B7}.tgz`
  );
});

test('AC34 an app that is not listed in the workspace packages is refused with nothing written, root included', async () => {
  const message =
    'app is not listed in the workspace packages of ..: add it to pnpm-workspace.yaml packages (pnpm) or package.json workspaces (npm).\n';
  const cases = [
    [
      'pnpm, app absent from packages',
      freshPnpmWorkspace(),
      (root) => editText(join(root, 'pnpm-workspace.yaml'), (text) => text.replace('  - app\n', '  - other\n'))
    ],
    [
      'pnpm, an exclusion removes it',
      freshPnpmWorkspace(),
      (root) =>
        editText(join(root, 'pnpm-workspace.yaml'), (text) => text.replace('  - app\n', "  - 'a*'\n  - '!app'\n"))
    ],
    [
      'pnpm, glob syntax the matcher does not know',
      freshPnpmWorkspace(),
      (root) => editText(join(root, 'pnpm-workspace.yaml'), (text) => text.replace('  - app\n', "  - 'ap?'\n"))
    ],
    [
      'npm, app absent from workspaces',
      freshNpmWorkspace(),
      (root) => editJson(join(root, 'package.json'), (manifest) => ({ ...manifest, workspaces: ['packages/*'] }))
    ],
    [
      'pnpm without a pnpm-workspace.yaml: pnpm ignores package.json workspaces',
      freshPnpmWorkspace(),
      (root) => {
        rmSync(join(root, 'pnpm-workspace.yaml'));
        editJson(join(root, 'package.json'), (manifest) => ({ ...manifest, workspaces: ['app'] }));
      }
    ]
  ];
  for (const [label, fixture, edit] of cases) {
    track(fixture);
    edit(fixture.root);
    const before = treeContents(fixture.root);
    for (const command of [init, upgrade]) {
      const result = await command(fixture, ['--from', releaseA()], fakeWorkspaceInstaller().runner);
      assert.deepEqual(result, { status: 2, stdout: '', stderr: message }, label);
      assert.deepEqual(treeContents(fixture.root), before, `${label}: every byte unchanged`);
    }
  }
});

test('AC34 the root lockfile must be the app manager’s: both lockfiles, or the other manager’s, are refused', async () => {
  const both = track(freshPnpmWorkspace());
  write(join(both.root, 'package-lock.json'), json({ lockfileVersion: 3, packages: {} }));
  const other = track(freshPnpmWorkspace());
  editJson(join(other.project, 'package.json'), (manifest) => ({ ...manifest, packageManager: 'npm@10.9.0' }));
  const cases = [
    [both, 'Both package-lock.json and pnpm-lock.yaml exist; remove one.\n'],
    [
      other,
      'The workspace root has pnpm-lock.yaml, not the lockfile of npm: use one package manager for app and its root.\n'
    ]
  ];
  for (const [fixture, message] of cases) {
    const before = treeContents(fixture.root);
    for (const command of [init, upgrade]) {
      assert.deepEqual(await command(fixture, ['--from', releaseA()], fakeWorkspaceInstaller().runner), {
        status: 2,
        stdout: '',
        stderr: message
      });
      assert.deepEqual(treeContents(fixture.root), before);
    }
  }
});

test('AC34 yarn or bun at the root, and no package manager signal anywhere, keep the existing refusals', async () => {
  const none = track(freshPnpmWorkspace());
  rmSync(join(none.root, 'pnpm-lock.yaml'));
  const before = treeContents(none.root);
  assert.deepEqual(await init(none, ['--from', releaseA()]), {
    status: 2,
    stdout: '',
    stderr: 'Cannot detect the package manager: add a lockfile or packageManager.\n'
  });
  assert.deepEqual(treeContents(none.root), before);
  const yarn = track(freshPnpmWorkspace());
  rmSync(join(yarn.root, 'pnpm-lock.yaml'));
  write(join(yarn.root, 'yarn.lock'), '# yarn\n');
  assert.deepEqual(await init(yarn, ['--from', releaseA()]), {
    status: 2,
    stdout: '',
    stderr: 'Unsupported package manager: yarn; use pnpm or npm.\n'
  });
});

test('AC34 a symlinked or hard-linked root file is refused before anything is written', async () => {
  const targets = [
    [
      'pnpm-workspace.yaml',
      (root) => {
        const real = join(root, 'real-workspace.yaml');
        writeFileSync(real, read(join(root, 'pnpm-workspace.yaml')));
        rmSync(join(root, 'pnpm-workspace.yaml'));
        symlinkSync(real, join(root, 'pnpm-workspace.yaml'));
      }
    ],
    ['pnpm-workspace.yaml', (root) => linkSync(join(root, 'pnpm-workspace.yaml'), join(root, 'second-name.yaml'))],
    [
      'pnpm-lock.yaml',
      (root) => {
        const real = join(root, 'real-lock.yaml');
        writeFileSync(real, read(join(root, 'pnpm-lock.yaml')));
        rmSync(join(root, 'pnpm-lock.yaml'));
        symlinkSync(real, join(root, 'pnpm-lock.yaml'));
      }
    ]
  ];
  for (const [name, prepare] of targets) {
    const fixture = track(freshPnpmWorkspace());
    prepare(fixture.root);
    const before = treeContents(fixture.root);
    const result = await init(fixture, ['--from', releaseA()], fakeWorkspaceInstaller().runner);
    assert.deepEqual(result, {
      status: 2,
      stdout: '',
      stderr: `Unsafe target: ../${name} is a symlink, a hard link or not a regular file.\n`
    });
    assert.deepEqual(treeContents(fixture.root), before, `${name}: every byte unchanged`);
  }
});

test('AC34 a root override that holds another value is a conflict; --force replaces only that value', async () => {
  const fixture = track(freshPnpmWorkspace());
  const other = 'file:./other/vendor/egdev/egdev-ui-9.9.9-abcdef0.tgz';
  editText(
    join(fixture.root, 'pnpm-workspace.yaml'),
    (text) => `${text}\noverrides:\n  '@egdev/ui': '${other}' # kept comment\n  lodash: 4.17.21\n`
  );
  const before = treeContents(fixture.root);
  const from = releaseA();
  const refused = await init(fixture, ['--from', from], fakeWorkspaceInstaller().runner);
  assert.deepEqual(refused, {
    status: 2,
    stdout: '',
    stderr: `Conflict: ../pnpm-workspace.yaml overrides.@egdev/ui is "${other}"; egdev-ds sets "${rootSpec('ui')}".\n1 conflict: nothing written; pass --force to replace only these values.\n`
  });
  assert.deepEqual(treeContents(fixture.root), before, 'nothing written');
  const { runner } = fakeWorkspaceInstaller();
  const forced = await init(fixture, ['--from', from, '--force'], runner);
  assert.equal(forced.status, 0, forced.stderr);
  assert.ok(
    forced.stdout.includes(
      line('edit', '../pnpm-workspace.yaml', `overrides.@egdev/ui = ${rootSpec('ui')} (replaces "${other}")`)
    )
  );
  const yaml = read(join(fixture.root, 'pnpm-workspace.yaml'));
  assert.ok(
    yaml.includes(`'@egdev/ui': '${rootSpec('ui')}' # kept comment`),
    'only the value changes; the comment stays'
  );
  assert.ok(yaml.includes('lodash: 4.17.21'), 'unrelated overrides stay');
});

test('AC34 upgrade refuses a root override that points at another folder, naming the root file', async () => {
  const fixture = pnpmVendored();
  editText(join(fixture.root, 'pnpm-workspace.yaml'), (text) =>
    text.replace(rootSpec('ui'), 'file:./other/vendor/egdev/egdev-ui-0.3.1-e712915.tgz')
  );
  const before = treeContents(fixture.root);
  assert.deepEqual(await upgrade(fixture, ['--from', releaseB()], fakeWorkspaceInstaller().runner), {
    status: 2,
    stdout: '',
    stderr:
      'app declares @egdev/ui as file:./other/vendor/egdev/egdev-ui-0.3.1-e712915.tgz (../pnpm-workspace.yaml overrides); upgrade replaces only vendored tarballs.\n'
  });
  assert.deepEqual(treeContents(fixture.root), before);
});

test('AC35 an install failure or an integrity mismatch restores every byte, root files included, and removes the copied tarballs', async () => {
  for (const [label, options, message] of [
    ['install failure', { fail: true }, /pnpm install --no-frozen-lockfile failed \(exit 1\); rolled back\.\n$/],
    ['integrity mismatch', { corrupt: true }, /Integrity check failed: .*; rolled back\.\n$/]
  ]) {
    const fresh = track(freshPnpmWorkspace());
    const beforeInit = treeContents(fresh.root);
    const { calls, runner } = fakeWorkspaceInstaller(options);
    const failed = await init(fresh, ['--from', releaseA()], runner);
    assert.equal(failed.status, 1, label);
    assert.match(failed.stderr, message, label);
    assert.deepEqual(calls, [['pnpm', ['install', '--no-frozen-lockfile'], fresh.root]]);
    assert.deepEqual(
      changed(beforeInit, treeContents(fresh.root)),
      [],
      `${label}: init restores every file, the root's included, and removes the copied tarballs and folders`
    );
    const vendoredFixture = pnpmVendored();
    const beforeUpgrade = treeContents(vendoredFixture.root);
    const upgraded = await upgrade(vendoredFixture, ['--from', releaseB()], fakeWorkspaceInstaller(options).runner);
    assert.equal(upgraded.status, 1, label);
    // The install replaces node_modules/@egdev of the project before it runs; files are what the rollback restores.
    assert.deepEqual(
      changed(beforeUpgrade, treeContents(vendoredFixture.root)),
      [],
      `${label}: upgrade restores every file, the root's included`
    );
  }
  const npmFixture = npmVendored();
  const beforeNpm = treeContents(npmFixture.root);
  const failedNpm = await upgrade(npmFixture, ['--from', releaseB()], fakeWorkspaceInstaller({ fail: true }).runner);
  assert.equal(failedNpm.status, 1);
  assert.deepEqual(
    changed(beforeNpm, treeContents(npmFixture.root)),
    [],
    'the pre-install npm lock rewrite and the root override are restored too'
  );
});

test('AC35 the install never removes node_modules outside the project and spawns only the package manager', async () => {
  const fixture = pnpmVendored();
  const sentinel = join(fixture.root, 'node_modules/@egdev/keep/package.json');
  write(sentinel, json({ name: '@egdev/keep', version: '1.0.0' }));
  const { calls, runner } = fakeWorkspaceInstaller();
  const result = await upgrade(fixture, ['--from', releaseB()], runner);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(
    read(sentinel),
    json({ name: '@egdev/keep', version: '1.0.0' }),
    'a root node_modules/@egdev copy survives'
  );
  assert.deepEqual(
    calls.map(([command]) => command),
    ['pnpm']
  );
});

test('AC36 PRESERVE an app with a lockfile of its own inside a workspace is its own root: app overrides, no root writes', async () => {
  const fixture = track(freshNpmVite());
  write(join(fixture.root, '.git'), 'gitdir: fixture\n');
  write(join(fixture.root, 'package.json'), json({ name: 'nexo', private: true, workspaces: ['apps/*'] }));
  const rootBefore = read(join(fixture.root, 'package.json'));
  const { runner } = fakeInstaller();
  const result = await init(fixture, ['--from', releaseA()], runner);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /^egdev-ds init apps\/hub \(npm, vite, native\) from /, 'no workspace suffix');
  assert.ok(!result.stdout.includes('../'), 'no root path in the plan');
  assert.equal(read(join(fixture.root, 'package.json')), rootBefore);
  assert.equal(readJson(join(fixture.project, 'package.json')).overrides['@egdev/system'], '$@egdev/system');
  assert.deepEqual(mcpServer(fixture).server, MCP_PLAIN, 'an app that is its own root keeps the path below the app');
  const document = JSON.parse((await runInProcess(run, ['status', fixture.argument, '--json'], fixture.root)).stdout);
  assert.equal(document.workspaceRoot, undefined);
  assert.equal(document.packageManager, 'npm');
});

test('AC36 status in a workspace app reports the root’s manager, the root in its header and in --json', async () => {
  const pnpm = pnpmVendored();
  const text = await runInProcess(run, ['status', pnpm.argument], pnpm.root);
  assert.equal(text.status, 0, text.stderr);
  assert.equal(text.stdout.split('\n')[0], 'egdev-ds status app (pnpm workspace: .., vite, native)');
  const before = treeHash(pnpm.root);
  const document = JSON.parse((await runInProcess(run, ['status', pnpm.argument, '--json'], pnpm.root)).stdout);
  assert.deepEqual(Object.keys(document).slice(0, 5), [
    'schemaVersion',
    'command',
    'project',
    'packageManager',
    'workspaceRoot'
  ]);
  assert.equal(document.packageManager, 'pnpm');
  assert.equal(document.workspaceRoot, '..');
  assert.equal(treeHash(pnpm.root), before, 'status never writes');
  const npm = npmVendored();
  assert.equal(
    (await runInProcess(run, ['status', npm.argument], npm.root)).stdout.split('\n')[0],
    'egdev-ds status app (npm workspace: .., vite, native)'
  );
});

test('S4 workspace patterns: literal segments, *, **, leading ./ and trailing /, ! exclusions; other glob syntax never matches', () => {
  const listed = (patterns, path) => detect.listsWorkspacePackage(patterns, path);
  assert.equal(listed(['app'], 'app'), true, 'literal');
  assert.equal(listed(['app'], 'apps'), false);
  assert.equal(listed(['./app/'], 'app'), true, 'leading ./ and trailing / are dropped');
  assert.equal(listed([' app '], 'app'), true, 'trimmed');
  assert.equal(listed(['apps/*'], 'apps/hub'), true, '* is one segment');
  assert.equal(listed(['apps/*'], 'apps/hub/web'), false);
  assert.equal(listed(['apps/*'], 'apps'), false);
  assert.equal(listed(['apps/hub-*'], 'apps/hub-web'), true, '* within a segment');
  assert.equal(listed(['apps/hub-*'], 'apps/other'), false);
  assert.equal(listed(['packages/**'], 'packages/a/b/c'), true, '** is zero or more segments');
  assert.equal(listed(['packages/**'], 'packages/a'), true);
  assert.equal(listed(['packages/**'], 'packages'), true);
  assert.equal(listed(['**/app'], 'x/y/app'), true);
  assert.equal(listed(['**/app'], 'app'), true);
  assert.equal(listed(['apps/*', '!apps/legacy'], 'apps/hub'), true, 'exclusion only removes what it matches');
  assert.equal(listed(['apps/*', '!apps/legacy'], 'apps/legacy'), false, '! excludes');
  assert.equal(listed(['!apps/legacy', 'apps/*'], 'apps/legacy'), false, 'order does not matter');
  assert.equal(listed(['!apps/legacy'], 'apps/hub'), false, 'an exclusion alone lists nothing');
  for (const pattern of ['apps/{hub,web}', 'apps/ap?', 'apps/[hw]ub', 'apps/(hub)', 'apps/a**b']) {
    assert.equal(listed([pattern], 'apps/hub'), false, `${pattern} never matches`);
  }
  assert.equal(listed([], 'app'), false, 'no patterns');
});

test('S4 pnpm-workspace.yaml packages are read as text: block and flow lists, quotes, comments; other keys ignored', () => {
  const read2 = (text) => detect.workspacePackagePatterns(text);
  assert.deepEqual(read2('packages:\n  - \'packages/*\'\n  - app # the app\n  - "apps/*"\n\noverrides:\n  - nope\n'), [
    'packages/*',
    'app',
    'apps/*'
  ]);
  assert.deepEqual(read2('# first\npackages:\n\n  # comment\n  - a\nother: 1\n  - b\n'), ['a']);
  assert.deepEqual(read2('packages: [\'a\', "b/*", c]\n'), ['a', 'b/*', 'c']);
  assert.deepEqual(read2('packages:\n- a\n- b\n'), ['a', 'b'], 'a sequence at the key indent');
  assert.deepEqual(read2('overrides:\n  x: y\n'), []);
  assert.deepEqual(read2(''), []);
  assert.deepEqual(detect.manifestWorkspacePatterns({ workspaces: ['a', 'b/*'] }), ['a', 'b/*']);
  assert.deepEqual(detect.manifestWorkspacePatterns({ workspaces: { packages: ['a'] } }), ['a']);
  assert.deepEqual(detect.manifestWorkspacePatterns({ workspaces: 'a' }), []);
  assert.deepEqual(detect.manifestWorkspacePatterns({}), []);
});

test('S4 rewriteNpmLock in a workspace: matches resolved relative to the root, rewrites the member entry, writes resolved back root-relative', () => {
  const bytes = tarball(MANIFESTS.ui);
  const lock = {
    lockfileVersion: 3,
    packages: {
      '': { name: 'mono', workspaces: ['app'], dependencies: { '@egdev/ui': 'file:vendor/old.tgz' } },
      app: {
        name: '@mono/app',
        dependencies: { '@egdev/ui': 'file:vendor/egdev-ui-0.3.1-e712915.tgz', react: '^19.3.0' }
      },
      'node_modules/@egdev/ui': {
        version: '0.3.1',
        resolved: 'file:app/vendor/egdev-ui-0.3.1-e712915.tgz',
        integrity: sri(bytes)
      },
      'node_modules/@shared/ui': {
        version: '0.3.1',
        resolved: 'file:packages/shared/vendor/egdev-ui-0.3.1-e712915.tgz',
        integrity: 'sha512-x'
      },
      'node_modules/@egdev/system': {
        version: '1.0.0',
        resolved: 'file:vendor/egdev-system-1.0.0-e712915.tgz',
        integrity: 'sha512-y'
      }
    }
  };
  const target = 'vendor/egdev-ui-0.4.0-b54222c.tgz';
  const replaced = [];
  const result = rewriteNpmLock(
    json(lock),
    (file) => {
      replaced.push(file);
      return file === 'vendor/egdev-ui-0.3.1-e712915.tgz'
        ? { file: target, integrity: 'sha512-new', packed: MANIFESTS_B.ui }
        : null;
    },
    (spec) => (spec === 'file:vendor/egdev-ui-0.3.1-e712915.tgz' ? `file:${target}` : null),
    'app'
  );
  assert.equal(result.error, undefined);
  assert.equal(result.changed, true);
  const next = JSON.parse(result.text);
  assert.equal(next.packages['node_modules/@egdev/ui'].resolved, `file:app/${target}`, 'written back root-relative');
  assert.equal(next.packages['node_modules/@egdev/ui'].integrity, 'sha512-new');
  assert.equal(next.packages['node_modules/@egdev/ui'].version, MANIFESTS_B.ui.version);
  assert.equal(next.packages.app.dependencies['@egdev/ui'], `file:${target}`, 'the member entry follows');
  assert.equal(next.packages.app.dependencies.react, '^19.3.0');
  assert.deepEqual(next.packages[''], lock.packages[''], 'the root entry is not the app’s');
  assert.deepEqual(
    next.packages['node_modules/@shared/ui'],
    lock.packages['node_modules/@shared/ui'],
    'another workspace package’s entry is never touched'
  );
  assert.deepEqual(
    next.packages['node_modules/@egdev/system'],
    lock.packages['node_modules/@egdev/system'],
    'a root-level vendor path is not below the app'
  );
  assert.deepEqual(replaced, ['vendor/egdev-ui-0.3.1-e712915.tgz'], 'only entries below the app are offered');
  assert.deepEqual(result.rewritten, [{ key: 'node_modules/@egdev/ui', resolved: `file:app/${target}` }]);
});

test('S4 PRESERVE rewriteNpmLock without a prefix still rewrites the root entry and bare file:vendor/ paths', () => {
  const lock = {
    lockfileVersion: 3,
    packages: {
      '': { dependencies: { '@egdev/ui': 'file:vendor/egdev-ui-0.3.1-e712915.tgz' } },
      'node_modules/@egdev/ui': {
        version: '0.3.1',
        resolved: 'file:vendor/egdev-ui-0.3.1-e712915.tgz',
        integrity: 'sha512-a'
      }
    }
  };
  const result = rewriteNpmLock(
    json(lock),
    (file) => ({ file: 'vendor/new.tgz', integrity: 'sha512-b', packed: { version: '9.9.9', name: file } }),
    () => 'file:vendor/new.tgz'
  );
  const next = JSON.parse(result.text);
  assert.equal(next.packages[''].dependencies['@egdev/ui'], 'file:vendor/new.tgz');
  assert.equal(next.packages['node_modules/@egdev/ui'].resolved, 'file:vendor/new.tgz');
  assert.equal(next.packages['node_modules/@egdev/ui'].version, '9.9.9');
});
