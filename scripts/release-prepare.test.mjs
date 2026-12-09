import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import test from 'node:test';
import { testRepo } from './lib/test-repo.mjs';

const VERSIONS = { tokens: '0.5.0', ui: '0.3.1', system: '0.4.1', mcp: '0.4.1', cli: '0.1.0' };
const PINS = {
  mcp: { dependencies: { '@egdev/system': 'workspace:0.4.1' } },
  ui: { peerDependencies: { '@egdev/tokens': 'workspace:*' } }
};
const LOCK = `lockfileVersion: '9.0'

importers:
  packages/mcp:
    dependencies:
      '@egdev/system':
        specifier: workspace:0.4.1
        version: link:../system
  packages/ui:
    devDependencies:
      '@egdev/tokens':
        specifier: workspace:*
        version: link:../tokens
  packages/unrelated:
    dependencies:
      '@egdev/system':
        specifier: workspace:0.4.1
        version: link:../system
packages: {}
`;
const USAGE =
  'Usage: pnpm release:prepare [--tokens <bump>] [--ui <bump>] [--system <bump>] [--mcp <bump>] [--cli <bump>]\n' +
  '  <bump>: major, minor, patch, none, or a higher X.Y.Z. Omitted packages default to none.\n';
const NEXT_STEPS = 'Next: review the diff, run pnpm generate:check, and commit the release changes manually.\n';
const json = (value) => `${JSON.stringify(value, null, 2)}\n`;
const tokenPin = (version) => `  assert.equal(manifest.version, '${version}');\n`;

function fixture(t, { noUnreleased, lock = LOCK, tokenContract } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'egdev-prepare-test-'));
  t.after(() => rmSync(root, { force: true, recursive: true }));
  const files = ['package.json'];
  copyFileSync(new URL('../package.json', import.meta.url), join(root, 'package.json'));
  const write = (file, content) => {
    const path = join(root, file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content);
    files.push(file);
  };
  const manifest = (name, version = VERSIONS[name], pins = PINS[name]) =>
    json({ name: `@egdev/${name}`, version, ...pins });
  const changelog = (name, version = 'Unreleased') =>
    `# Changelog\n\n${name === noUnreleased ? '' : `## ${version}\n\n- New ${name} entry.\n\n`}## ${VERSIONS[name]}\n\n- Old entry.\n`;
  for (const name of Object.keys(VERSIONS)) {
    write(`packages/${name}/package.json`, manifest(name));
    write(`packages/${name}/CHANGELOG.md`, changelog(name));
  }
  write('pnpm-lock.yaml', lock);
  if (tokenContract !== undefined) {
    write('packages/tokens/tests/token-contract.test.mjs', tokenContract);
  }
  const snapshot = () => ({
    paths: readdirSync(root, { recursive: true }).sort(),
    files: Object.fromEntries(files.map((file) => [file, readFileSync(join(root, file), 'utf8')]))
  });
  return { root, manifest, changelog, snapshot };
}

async function invoke(root, args, { fail } = {}) {
  const { scripts } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  assert.equal(scripts['release:prepare'], 'node scripts/release-prepare.mjs');
  const { runCli } = await import('./release-prepare.mjs');
  const calls = [];
  let stdout = '';
  let stderr = '';
  const status = await runCli(args, {
    root,
    spawn(command, argv, options) {
      assert.equal(options.cwd, root);
      calls.push([command, ...argv]);
      return argv[0] === fail
        ? { status: 1, stderr: 'fixture command failed\n' }
        : { status: 0, stdout: `${argv[0]} passed\n`, stderr: '' };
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

function assertPackCheck(calls, root) {
  const destination = calls[1]?.[3];
  assert.ok(destination);
  assert.ok(relative(root, destination).startsWith('..'));
  assert.deepEqual(calls, [
    ['pnpm', 'generate'],
    ['pnpm', 'release:pack', '--out-dir', destination]
  ]);
  assert.equal(existsSync(destination), false, 'the pack check cleans up its own output');
}

test('prepares the issue example: independent bumps, changelog promotion, exact workspace pin, generation and pack check', async (t) => {
  const { root, manifest, changelog, snapshot } = fixture(t, { tokenContract: tokenPin(VERSIONS.tokens) });
  const before = snapshot();
  const { calls, ...result } = await invoke(
    root,
    '--ui minor --system minor --mcp patch --tokens none --cli none'.split(' ')
  );
  assert.deepEqual(result, {
    status: 0,
    stdout:
      'generate passed\nrelease:pack passed\nPrepared release:\n' +
      '  @egdev/ui 0.3.1 -> 0.4.0\n  @egdev/system 0.4.1 -> 0.5.0\n  @egdev/mcp 0.4.1 -> 0.4.2\n' +
      NEXT_STEPS,
    stderr: ''
  });
  assertPackCheck(calls, root);
  assert.deepEqual(snapshot(), {
    paths: before.paths,
    files: {
      ...before.files,
      'packages/ui/package.json': manifest('ui', '0.4.0'),
      'packages/ui/CHANGELOG.md': changelog('ui', '0.4.0'),
      'packages/system/package.json': manifest('system', '0.5.0'),
      'packages/system/CHANGELOG.md': changelog('system', '0.5.0'),
      'packages/mcp/package.json': manifest('mcp', '0.4.2', { dependencies: { '@egdev/system': 'workspace:0.5.0' } }),
      'packages/mcp/CHANGELOG.md': changelog('mcp', '0.4.2'),
      'pnpm-lock.yaml': LOCK.replace('workspace:0.4.1', 'workspace:0.5.0')
    }
  });
});

test('accepts major and explicit versions; omitted packages keep versions and changelogs even when their pins move', async (t) => {
  const { root, manifest, changelog, snapshot } = fixture(t);
  const before = snapshot();
  const { calls, ...result } = await invoke(root, ['--tokens', 'major', '--system', 'patch', '--cli', '0.8.2']);
  assert.deepEqual(result, {
    status: 0,
    stdout:
      'generate passed\nrelease:pack passed\nPrepared release:\n' +
      '  @egdev/tokens 0.5.0 -> 1.0.0\n  @egdev/system 0.4.1 -> 0.4.2\n  @egdev/cli 0.1.0 -> 0.8.2\n' +
      NEXT_STEPS,
    stderr: ''
  });
  assertPackCheck(calls, root);
  assert.deepEqual(snapshot(), {
    paths: before.paths,
    files: {
      ...before.files,
      'packages/tokens/package.json': manifest('tokens', '1.0.0'),
      'packages/tokens/CHANGELOG.md': changelog('tokens', '1.0.0'),
      'packages/system/package.json': manifest('system', '0.4.2'),
      'packages/system/CHANGELOG.md': changelog('system', '0.4.2'),
      'packages/mcp/package.json': manifest('mcp', VERSIONS.mcp, {
        dependencies: { '@egdev/system': 'workspace:0.4.2' }
      }),
      'packages/cli/package.json': manifest('cli', '0.8.2'),
      'packages/cli/CHANGELOG.md': changelog('cli', '0.8.2'),
      'pnpm-lock.yaml': LOCK.replace('workspace:0.4.1', 'workspace:0.4.2')
    }
  });
});

test('a tokens minor bump keeps the copied tokens suite passing', async (t) => {
  const repo = testRepo(t, []);
  for (const file of ['package.json', 'tsconfig.base.json']) {
    copyFileSync(new URL(`../${file}`, import.meta.url), repo.path(file));
  }
  const tokens = 'packages/tokens';
  const tokensRoot = repo.path(tokens);
  mkdirSync(tokensRoot, { recursive: true });
  for (const entry of ['package.json', 'tsconfig.json', 'vite.config.ts', 'scripts', 'src', 'tests']) {
    cpSync(new URL(`../${tokens}/${entry}`, import.meta.url), join(tokensRoot, entry), { recursive: true });
  }
  // Reuse installed dependencies, but build and run the copied package in scratch.
  symlinkSync(new URL('../node_modules', import.meta.url), repo.path('node_modules'), 'junction');
  const manifest = JSON.parse(repo.read(`${tokens}/package.json`));
  const [major, minor] = manifest.version.split('.').map(Number);
  const next = `${major}.${minor + 1}.0`;
  const changelog = (heading) =>
    `# Changelog\n\n## ${heading}\n\n- Release notes.\n\n## ${manifest.version}\n\n- Previous release.\n`;
  repo.write(`${tokens}/CHANGELOG.md`, changelog('Unreleased'));

  const { calls, ...result } = await invoke(repo.root, ['--tokens', 'minor']);
  assert.deepEqual(result, {
    status: 0,
    stdout:
      'generate passed\nrelease:pack passed\nPrepared release:\n' +
      `  @egdev/tokens ${manifest.version} -> ${next}\n` +
      NEXT_STEPS,
    stderr: ''
  });
  assertPackCheck(calls, repo.root);
  assert.deepEqual(JSON.parse(repo.read(`${tokens}/package.json`)), { ...manifest, version: next });
  assert.equal(repo.read(`${tokens}/CHANGELOG.md`), changelog(next));

  const { build } = await import('vite');
  await build({
    root: tokensRoot,
    configFile: join(tokensRoot, 'vite.config.ts'),
    configLoader: 'native',
    envFile: false,
    cacheDir: repo.path('vite-cache'),
    logLevel: 'silent'
  });
  // Do not inherit the parent test worker context into a new test runner.
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const { status, stdout, stderr, error } = spawnSync(
    process.execPath,
    ['--test', '--test-reporter=spec', 'tests/*.test.mjs'],
    { cwd: tokensRoot, encoding: 'utf8', env, timeout: 30_000 }
  );
  assert.ifError(error);
  assert.equal(stderr, '');
  assert.equal(status, 0, stdout);
  assert.match(stdout, /package publishes compiled tokens and keeps backward CSS exports/);
});

test('help and a none-only run leave a release checkout untouched', async (t) => {
  const { root, snapshot } = fixture(t);
  const before = snapshot();
  assert.deepEqual(await invoke(root, ['--help']), { status: 0, stdout: USAGE, stderr: '', calls: [] });
  assert.deepEqual(await invoke(root, ['--mcp', 'none']), {
    status: 0,
    stdout: 'No package versions changed.\n',
    stderr: '',
    calls: []
  });
  assert.deepEqual(snapshot(), before);
});

test('invalid inputs never change files or call generation and packing', async (t) => {
  const { root, snapshot } = fixture(t);
  const before = snapshot();
  for (const [args, message] of [
    [[], 'Choose at least one package bump.'],
    [['--effects', 'patch'], 'Unknown option: --effects.'],
    [['--mcp'], 'Missing value: --mcp.'],
    [['--ui', 'patch', '--ui', 'minor'], 'Duplicate option: --ui.'],
    [['--ui', '0.03.1'], 'Invalid bump for --ui: 0.03.1.']
  ]) {
    assert.deepEqual(await invoke(root, args), { status: 2, stdout: '', stderr: `${message}\n${USAGE}`, calls: [] });
    assert.deepEqual(snapshot(), before);
  }
  for (const version of ['0.3.0', '0.3.1']) {
    assert.deepEqual(await invoke(root, ['--ui', version]), {
      status: 1,
      stdout: '',
      stderr: `@egdev/ui: ${version} must be greater than 0.3.1.\n`,
      calls: []
    });
    assert.deepEqual(snapshot(), before);
  }
});

test('refuses a bumped package without a top Unreleased section before any writes', async (t) => {
  const { root, snapshot } = fixture(t, { noUnreleased: 'system' });
  const before = snapshot();
  assert.deepEqual(await invoke(root, ['--ui', 'minor', '--system', 'minor']), {
    status: 1,
    stdout: '',
    stderr: '@egdev/system: CHANGELOG.md needs a top ## Unreleased section.\n',
    calls: []
  });
  assert.deepEqual(snapshot(), before);
});

test('refuses a missing, stale or duplicate tokens version pin before any writes', async (t) => {
  for (const tokenContract of ['// No pin.\n', tokenPin('0.4.0'), tokenPin(VERSIONS.tokens).repeat(2)]) {
    const { root, snapshot } = fixture(t, { tokenContract });
    const before = snapshot();
    const result = await invoke(root, ['--tokens', 'minor', '--ui', 'patch']);
    assert.deepEqual(result, {
      status: 1,
      stdout: '',
      stderr: `@egdev/tokens: tests/token-contract.test.mjs must pin ${VERSIONS.tokens} exactly once.\n`,
      calls: []
    });
    assert.deepEqual(snapshot(), before);
  }
});

test('refuses an inconsistent lockfile without making any changes', async (t) => {
  const { root, snapshot } = fixture(t, { lock: LOCK.replace('workspace:0.4.1', 'workspace:0.4.0') });
  const before = snapshot();
  assert.deepEqual(await invoke(root, ['--system', 'minor']), {
    status: 1,
    stdout: '',
    stderr: 'pnpm-lock.yaml: packages/mcp @egdev/system is missing specifier workspace:0.4.1.\n',
    calls: []
  });
  assert.deepEqual(snapshot(), before);
});

test('a failed generator stops before the pack check and does not report success', async (t) => {
  const { root, manifest, changelog, snapshot } = fixture(t);
  const before = snapshot();
  assert.deepEqual(await invoke(root, ['--mcp', 'patch'], { fail: 'generate' }), {
    status: 1,
    stdout: '',
    stderr: 'fixture command failed\npnpm generate failed (exit 1).\n',
    calls: [['pnpm', 'generate']]
  });
  assert.deepEqual(snapshot(), {
    paths: before.paths,
    files: {
      ...before.files,
      'packages/mcp/package.json': manifest('mcp', '0.4.2'),
      'packages/mcp/CHANGELOG.md': changelog('mcp', '0.4.2')
    }
  });
});
