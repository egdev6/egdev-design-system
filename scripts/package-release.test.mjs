import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync
} from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, relative, resolve, sep } from 'node:path';
import test, { after } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { gunzipSync, gzipSync } from 'node:zlib';
import ts from 'typescript';
import {
  changelogError,
  completeReleasePack,
  finishReleasePack,
  formatPackedLine,
  parseReleasePackArgs,
  RELEASE_MANIFEST_FILE,
  RELEASE_SET,
  readPackedManifest,
  readReleaseProvenance,
  releaseFolderProblem,
  releaseMembers,
  tarballName,
  verifyPackedManifests,
  writeReleaseManifest
} from './lib/pack-packages.mjs';

// The pack run is shared by every check in this file, so the workspace is built once. It writes to
// a temporary folder through `--out-dir`, so the operator's own `release/` is never touched.
const root = fileURLToPath(new URL('../', import.meta.url));
const operatorRelease = join(root, 'release');
const operatorReleaseBefore = folderFingerprint(operatorRelease);
const scratch = mkdtempSync(join(tmpdir(), 'egdev-release-pack-'));
const releaseDir = join(scratch, 'release');
after(() => rmSync(scratch, { recursive: true, force: true }));
// Read by the guide block; the key cannot be written as a literal property (naming convention).
const releaseDirectoryVariable = 'EGDEV_RELEASE_DIR';
const members = releaseMembers(root);
let releaseRun;

function packedRelease() {
  if (!releaseRun) {
    const result = spawnSync('pnpm', ['release:pack', '--out-dir', releaseDir], {
      cwd: root,
      encoding: 'utf8',
      timeout: 900_000,
      maxBuffer: 16 * 1024 * 1024
    });
    assert.equal(
      result.status,
      0,
      `pnpm release:pack failed (${result.error ?? result.signal}):\n${result.stdout}\n${result.stderr}`
    );
    releaseRun = { stdout: result.stdout.trim(), stderr: result.stderr };
  }
  return releaseRun;
}

// D5 (approved 2026-11-05): the peer range is the React matrix this repository tests, not a wider claim.
const REACT_PEER_RANGE = '^18.3.1 || ^19.3.0';

function packedEntry(name) {
  const directory = name.replace(/^@egdev\//, '');
  const version = manifestVersion(directory);
  return {
    name,
    version,
    file: tarballName(name, version),
    path: join(releaseDir, tarballName(name, version)),
    directory: resolve(root, `packages/${directory}`)
  };
}

test('pnpm release:pack writes the versioned release set', async (t) => {
  assert.deepEqual(
    members.map(({ name }) => name),
    RELEASE_SET,
    'All six release-set members must be present'
  );
  const run = packedRelease();
  const expected = members.map((member) => tarballName(member.name, member.version)).sort();

  await t.test('one tarball per workspace member, named with its manifest version, plus release.json', () => {
    assert.deepEqual(
      readdirSync(releaseDir).sort(),
      [...expected, 'release.json'].sort(),
      'The output folder must hold exactly the versioned tarballs and release.json'
    );
    for (const member of members) {
      assert.ok(
        member.version,
        `${member.name} must read its version from the manifest at run time instead of a hardcoded one`
      );
    }
  });

  await t.test('one stdout line per tarball with file, package name and version', () => {
    const lines = run.stdout.split('\n').filter(Boolean);
    const tarballLines = lines.filter((line) => line.includes('.tgz'));
    assert.equal(tarballLines.length, members.length, 'release:pack must print one line per tarball');
    const packed = members.map((member) => ({
      name: member.name,
      version: member.version,
      file: tarballName(member.name, member.version),
      path: join(releaseDir, tarballName(member.name, member.version)),
      directory: member.directory
    }));
    for (const entry of packed) {
      assert.ok(tarballLines.includes(formatPackedLine(entry)), `Missing release:pack line for ${entry.file}`);
    }
  });

  await t.test('packed manifests carry no workspace specifier and keep the manifest version', () => {
    const packed = members.map((member) => ({
      name: member.name,
      version: member.version,
      file: tarballName(member.name, member.version),
      path: join(releaseDir, tarballName(member.name, member.version)),
      directory: member.directory
    }));
    assert.deepEqual(verifyPackedManifests(packed), [], 'Packed manifests must be installable as-is');
    for (const entry of packed) {
      const manifest = readPackedManifest(entry.path);
      assert.equal(manifest.name, entry.name);
      assert.equal(manifest.version, entry.version);
    }
  });

  await t.test('release.json records the commit, dirty flag, hashes and byte counts of the release', () => {
    const manifest = JSON.parse(readFileSync(join(releaseDir, 'release.json'), 'utf8'));
    assert.deepEqual(Object.keys(manifest), ['schemaVersion', 'commit', 'dirty', 'packages', 'resolves']);
    assert.ok(Array.isArray(manifest.resolves));
    assert.equal(manifest.schemaVersion, 1);
    assert.match(manifest.commit, /^[0-9a-f]{40}$/);
    assert.equal(manifest.commit, git(root, ['rev-parse', 'HEAD']), 'commit must be the HEAD that was packed');
    assert.equal(
      manifest.dirty,
      git(root, ['status', '--porcelain']) !== '',
      'dirty must reflect uncommitted or untracked changes in the packed tree'
    );
    assert.deepEqual(
      manifest.packages,
      members.map((member) => {
        const file = tarballName(member.name, member.version);
        const path = join(releaseDir, file);
        const distFiles = [...packedFiles(path)].filter(({ name }) => name.startsWith('package/dist/'));
        return {
          name: member.name,
          version: member.version,
          file,
          sha256: sha256Of(path),
          tarballBytes: statSync(path).size,
          ...(distFiles.length ? { distBytes: distFiles.reduce((sum, { size }) => sum + size, 0) } : {})
        };
      }),
      'release.json must list every tarball in release-set order with its real hash and sizes'
    );
    assert.ok(
      run.stdout.split('\n').includes(`release.json: ${manifest.commit}${manifest.dirty ? ' (dirty)' : ''}`),
      'release:pack must print the recorded provenance'
    );
  });

  await t.test('every tarball ships the package CHANGELOG.md', () => {
    for (const member of members) {
      const path = join(releaseDir, tarballName(member.name, member.version));
      assert.equal(
        readPackedFile(path, 'package/CHANGELOG.md'),
        readFileSync(join(member.directory, 'CHANGELOG.md'), 'utf8'),
        `${member.name} must pack its CHANGELOG.md`
      );
    }
  });

  await t.test('UI packs its stylesheet with the TopBar container query', () => {
    const ui = packedEntry('@egdev/ui');
    const manifest = readPackedManifest(ui.path);
    assert.equal(manifest.exports['./styles.css'], './dist/styles.css');
    assert.deepEqual(manifest.sideEffects, ['**/*.css']);
    const files = [...packedFiles(ui.path)];
    assert.ok(files.every(({ name }) => !name.startsWith('package/src/') && !name.endsWith('.map')));
    const styles = files.filter(({ name }) => name === 'package/dist/styles.css');
    assert.equal(styles.length, 1);
    assert.equal(styles[0].content, readFileSync(join(ui.directory, 'dist/styles.css'), 'utf8'));
    assert.match(styles[0].content, /@layer theme, base, components, utilities;/);
    assert.ok(/@container\s*\(width\s*=\s*900px\)/.test(styles[0].content), 'The inclusive TopBar query is packed');
    assert.doesNotMatch(styles[0].content, /@layer base\s*\{|--color-primitive-red-neon\s*:/);
  });

  await t.test('packed UI JavaScript maps to authored modules and preserves client directives (#756)', (context) => {
    const ui = packedEntry('@egdev/ui');
    const dist = join(ui.directory, 'dist');
    const prefix = 'package/dist/';
    const modules = [...packedFiles(ui.path)].filter(({ name }) => name.startsWith(prefix) && name.endsWith('.js'));
    const builtPaths = readdirSync(dist, { recursive: true, withFileTypes: true })
      .filter((file) => file.isFile() && file.name.endsWith('.js'))
      .map((file) => prefix + relative(dist, join(file.parentPath, file.name)).split(sep).join('/'))
      .sort();
    assert.ok(builtPaths.length > 1, 'UI must emit more than its root JavaScript entry');
    assert.deepEqual(
      modules.map(({ name }) => name).sort(),
      builtPaths,
      'The tarball must contain every emitted JavaScript module exactly once'
    );
    let clientModules = 0;
    for (const { name, content } of modules) {
      const stem = name.slice(prefix.length, -'.js'.length);
      const sources = ['.ts', '.tsx']
        .map((extension) => join(ui.directory, 'src', stem + extension))
        .filter((path) => existsSync(path) && statSync(path).isFile());
      assert.equal(sources.length, 1, `${name} must map to exactly one authored UI module`);
      const [source] = sources;
      const packedClient = hasClientDirective(name, content);
      assert.equal(packedClient, hasClientDirective(source, readFileSync(source, 'utf8')), `${name}: client directive`);
      if (packedClient) {
        clientModules++;
      }
    }
    assert.ok(clientModules > 0 && clientModules < modules.length, 'UI must ship client and server-safe modules');
    context.diagnostic(`Checked ${modules.length} packed JavaScript modules; ${clientModules} client prologues`);
  });

  await t.test('tokens expose the package manifest and keep CSS side effects', () => {
    const manifest = readPackedManifest(packedEntry('@egdev/tokens').path);
    assert.equal(manifest.exports['./package.json'], './package.json');
    assert.deepEqual(manifest.sideEffects, ['**/*.css']);
    assert.equal(manifest.exports['./tokens.css'], './dist/tokens.css');
    assert.equal(manifest.exports['./theme.css'], './src/theme.css');
    assert.equal(manifest.exports['./native.css'], './src/native.css');
  });

  await t.test('UI packs a caret peer on the tokens version', () => {
    const manifest = readPackedManifest(packedEntry('@egdev/ui').path);
    assert.equal(manifest.peerDependencies['@egdev/tokens'], `^${manifestVersion('tokens')}`);
  });

  await t.test('packed React peers match the tested matrix', () => {
    for (const name of ['@egdev/ui']) {
      const manifest = readPackedManifest(packedEntry(name).path);
      for (const peer of ['react', 'react-dom']) {
        assert.equal(
          manifest.peerDependencies[peer],
          REACT_PEER_RANGE,
          `Packed ${name} must declare the tested ${peer} range instead of a wider claim`
        );
      }
    }
  });
});

test('release:pack includes the system artifact in its versioned tarball', () => {
  packedRelease();
  const entry = packedEntry('@egdev/system');
  assert.ok(existsSync(entry.path), `Missing ${entry.file}`);
  const archive = gunzipSync(readFileSync(entry.path));
  let artifact;
  const files = new Set();
  for (let offset = 0; offset + 512 <= archive.length; ) {
    const header = archive.subarray(offset, offset + 512);
    if (header.every((byte) => byte === 0)) {
      break;
    }
    const name = header.subarray(0, 100).toString('utf8').split('\0')[0].replace(/^\.\//, '');
    const size = Number.parseInt(header.subarray(124, 136).toString('utf8').replace(/\0.*$/, '').trim() || '0', 8);
    const start = offset + 512;
    files.add(name);
    if (name === 'package/design-system.json') {
      artifact = archive.subarray(start, start + size).toString('utf8');
    }
    offset = start + Math.ceil(size / 512) * 512;
  }
  assert.equal(artifact, readFileSync(resolve(root, 'packages/system/design-system.json'), 'utf8'));
  for (const name of ['package/system.md', 'package/src/cli.mjs', 'package/src/render-system-md.mjs']) {
    assert.ok(files.has(name), `Missing ${name} from ${entry.file}`);
  }
  const manifest = readPackedManifest(entry.path);
  assert.equal(manifest.bin['egdev-system-md'], './src/cli.mjs');
  assert.equal(manifest.bin['egdev-artboard-check'], './src/check-artboard-cli.mjs');
  assert.deepEqual(manifest.engines, { node: '>=24.0.0 <25' });
  assert.equal(manifest.exports['.'], './src/render-system-md.mjs');
});

test('AC20 release:pack includes @egdev/cli with its egdev-ds bin, listed in release.json', () => {
  assert.deepEqual(RELEASE_SET, ['@egdev/tokens', '@egdev/ui', '@egdev/system', '@egdev/mcp', '@egdev/cli']);
  packedRelease();
  const entry = packedEntry('@egdev/cli');
  assert.ok(existsSync(entry.path), `Missing ${entry.file}`);
  const manifest = readPackedManifest(entry.path);
  assert.equal(manifest.bin['egdev-ds'], './bin/egdev-ds.mjs');
  assert.equal(manifest.dependencies, undefined, '@egdev/cli has no dependencies');
  assert.equal(typeof readPackedFile(entry.path, 'package/bin/egdev-ds.mjs'), 'string');
  assert.equal(typeof readPackedFile(entry.path, 'package/src/upgrade.mjs'), 'string');
  assert.equal(readPackedFile(entry.path, 'package/tests/helpers.mjs'), undefined, 'tests are not packed');
  const listed = JSON.parse(readFileSync(join(releaseDir, 'release.json'), 'utf8')).packages.at(-1);
  assert.deepEqual(listed, {
    name: '@egdev/cli',
    version: entry.version,
    file: entry.file,
    sha256: sha256Of(entry.path),
    tarballBytes: statSync(entry.path).size
  });
});

test('release:pack includes MCP with the matching carrier dependency', () => {
  packedRelease();
  const entry = packedEntry('@egdev/mcp');
  assert.ok(existsSync(entry.path), `Missing ${entry.file}`);
  const manifest = readPackedManifest(entry.path);
  assert.equal(manifest.dependencies['@egdev/system'], manifestVersion('system'));
  assert.ok(!manifest.dependencies['@egdev/system'].includes('workspace:'));
});

test('release verification rejects an MCP tarball without its carrier dependency', () => {
  const fixture = mkdtempSync(join(tmpdir(), 'egdev-mcp-release-'));
  try {
    writeFileSync(join(fixture, 'CHANGELOG.md'), '# Changelog\n\n## 0.1.0\n');
    const path = join(fixture, 'mcp.tgz');
    writeTarball(path, { name: '@egdev/mcp', version: '0.1.0' });
    const entry = { name: '@egdev/mcp', version: '0.1.0', path, directory: fixture };
    assert.match(verifyPackedManifests([entry]).join('\n'), /packed @egdev\/system dependency/);
  } finally {
    rmSync(fixture, { recursive: true, force: true });
  }
});

test('release:pack --out-dir chooses the output folder; release/ stays the default', () => {
  assert.deepEqual(parseReleasePackArgs([], root), { destination: join(root, 'release') });
  assert.deepEqual(parseReleasePackArgs(['--out-dir', 'tmp/pack'], root), { destination: join(root, 'tmp/pack') });
  assert.deepEqual(parseReleasePackArgs(['--out-dir', '/abs/pack'], root), { destination: '/abs/pack' });
  for (const args of [['--out-dir'], ['--out-dir', '--x'], ['--other'], ['--out-dir', 'a', '--out-dir', 'b']]) {
    assert.throws(() => parseReleasePackArgs(args, root), /^Error: Usage: pnpm release:pack \[--out-dir <dir>\]$/);
  }
});

test('release:pack refuses to empty a folder that holds files it did not write', () => {
  const fixture = mkdtempSync(join(tmpdir(), 'egdev-release-folder-'));
  try {
    assert.equal(releaseFolderProblem(join(fixture, 'missing')), null, 'A missing folder is created');
    writeFileSync(join(fixture, 'egdev-ui-0.3.1.tgz'), '');
    writeFileSync(join(fixture, 'release.json'), '{}');
    mkdirSync(join(fixture, '.staging-abc'));
    assert.equal(releaseFolderProblem(fixture), null, 'A previous release folder is replaced');
    writeFileSync(join(fixture, 'notes.md'), 'mine');
    assert.equal(
      releaseFolderProblem(fixture),
      `Refusing to empty ${fixture}: it holds notes.md, which release:pack did not write.`
    );
    assert.equal(
      releaseFolderProblem(join(fixture, 'notes.md')),
      `Refusing to use ${join(fixture, 'notes.md')}: it is not a directory.`
    );
  } finally {
    rmSync(fixture, { recursive: true, force: true });
  }
});

// Names, sizes and sha256 of every entry, or `absent`: proves a run left a folder byte-identical.
function folderFingerprint(directory) {
  if (!existsSync(directory)) {
    return 'absent';
  }
  return readdirSync(directory, { recursive: true })
    .sort()
    .map((name) => {
      const path = join(directory, name);
      return statSync(path).isDirectory() ? `${name}/` : `${name} ${sha256Of(path)}`;
    })
    .join('\n');
}

function git(cwd, args) {
  const result = spawnSync('git', args, { cwd, encoding: 'utf8' });
  assert.equal(result.status, 0, `git ${args.join(' ')} failed: ${result.stderr}`);
  return result.stdout.trim();
}

function sha256Of(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

// Enumerate archive entries to detect duplicates, using the same header format as the lib.
function* packedFiles(tarball) {
  const archive = gunzipSync(readFileSync(tarball));
  for (let offset = 0; offset + 512 <= archive.length; ) {
    const header = archive.subarray(offset, offset + 512);
    if (header.every((byte) => byte === 0)) {
      break;
    }
    const name = header.subarray(0, 100).toString('utf8').split('\0')[0].replace(/^\.\//, '');
    const size = Number.parseInt(header.subarray(124, 136).toString('utf8').replace(/\0.*$/, '').trim() || '0', 8);
    const start = offset + 512;
    yield { name, size, content: archive.subarray(start, start + size).toString('utf8') };
    offset = start + Math.ceil(size / 512) * 512;
  }
}

function hasClientDirective(path, text) {
  const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest);
  for (const statement of source.statements) {
    if (!ts.isExpressionStatement(statement) || !ts.isStringLiteral(statement.expression)) {
      return false;
    }
    if (statement.expression.text === 'use client') {
      return true;
    }
  }
  return false;
}

function readPackedFile(tarball, entry) {
  for (const { name, content } of packedFiles(tarball)) {
    if (name === entry) {
      return content;
    }
  }
  return undefined;
}

// Fixture release folder with two tarballs, as a successful pack leaves it.
function fixtureRelease(fixture) {
  const destination = join(fixture, 'release');
  mkdirSync(destination, { recursive: true });
  writeFileSync(join(fixture, 'CHANGELOG.md'), '# Changelog\n\n## 0.0.1\n');
  return ['@egdev/tokens', '@egdev/ui'].map((name) => {
    const file = tarballName(name, '0.0.1');
    const path = join(destination, file);
    writeTarball(path, { name, version: '0.0.1' });
    return { name, version: '0.0.1', file, path, directory: fixture };
  });
}

const fixtureProvenance = { commit: 'a'.repeat(40), dirty: false };

test('writeReleaseManifest writes hashes, tarball bytes and optional dist bytes', () => {
  const fixture = mkdtempSync(join(tmpdir(), 'egdev-release-manifest-'));
  try {
    const packed = fixtureRelease(fixture);
    const uiDirectory = join(fixture, 'ui');
    const nested = join(uiDirectory, 'dist', 'atoms');
    mkdirSync(nested, { recursive: true });
    const module = 'export const name = "á";\n';
    const css = '.eg-label { display: block }\n';
    writeFileSync(join(nested, 'label.js'), module);
    writeFileSync(join(uiDirectory, 'dist', 'styles.css'), css);
    packed.find(({ name }) => name === '@egdev/ui').directory = uiDirectory;
    const destination = join(fixture, 'release');
    const written = writeReleaseManifest({ destination, packed, provenance: fixtureProvenance });
    const path = join(destination, RELEASE_MANIFEST_FILE);
    assert.equal(RELEASE_MANIFEST_FILE, 'release.json');
    const expected = {
      schemaVersion: 1,
      commit: 'a'.repeat(40),
      dirty: false,
      packages: packed.map((entry) => ({
        name: entry.name,
        version: entry.version,
        file: entry.file,
        sha256: sha256Of(entry.path),
        tarballBytes: statSync(entry.path).size,
        ...(entry.name === '@egdev/ui' ? { distBytes: Buffer.byteLength(module) + Buffer.byteLength(css) } : {})
      })),
      resolves: []
    };
    assert.deepEqual(written, expected);
    const bytes = readFileSync(path, 'utf8');
    assert.equal(bytes, `${JSON.stringify(expected, null, 2)}\n`, 'release.json keeps a fixed key order and format');
    assert.deepEqual(
      readdirSync(destination).sort(),
      [...packed.map((entry) => entry.file), 'release.json'].sort(),
      'The atomic write must leave no temporary file behind'
    );
    writeReleaseManifest({ destination, packed, provenance: fixtureProvenance });
    assert.equal(readFileSync(path, 'utf8'), bytes, 'The same tarballs and tree must give byte-identical output');
    writeReleaseManifest({ destination, packed, provenance: { ...fixtureProvenance, dirty: true } });
    assert.equal(JSON.parse(readFileSync(path, 'utf8')).dirty, true, 'release:pack records a dirty tree as-is');
  } finally {
    rmSync(fixture, { recursive: true, force: true });
  }
});

test('release.json resolves uses packed versioned changelogs cumulatively and stays deterministic', () => {
  const fixture = mkdtempSync(join(tmpdir(), 'egdev-release-resolves-'));
  try {
    const packed = fixtureRelease(fixture);
    const [tokens, ui] = packed;
    writeTarball(
      tokens.path,
      { name: tokens.name, version: tokens.version },
      '# Changelog\n\n## Unreleased\n- Pending (#42).\n\n## 0.0.1\n- Repeat (#12).\n\n## 0.0.0\n- Original (#12).\n'
    );
    writeTarball(
      ui.path,
      { name: ui.name, version: ui.version },
      '# Changelog\n\n## 0.0.1\n- Shared (#12) and list (#9, #34).\n'
    );
    writeFileSync(join(fixture, 'CHANGELOG.md'), '# Changelog\n\n## 0.0.1\n\n- Source only (#99).\n');
    const destination = join(fixture, 'release');
    const lines = [];
    const errors = [];
    const run = () =>
      completeReleasePack(packed, {
        destination,
        provenance: fixtureProvenance,
        log: (line) => lines.push(line),
        error: (line) => errors.push(line)
      });
    assert.equal(run(), 0);
    assert.deepEqual(errors, []);
    assert.deepEqual(lines, [...packed.map(formatPackedLine), `release.json: ${'a'.repeat(40)}`]);
    const path = join(destination, 'release.json');
    const bytes = readFileSync(path, 'utf8');
    assert.deepEqual(JSON.parse(bytes).resolves, [
      { issue: 9, package: '@egdev/ui', version: '0.0.1' },
      { issue: 12, package: '@egdev/tokens', version: '0.0.0' },
      { issue: 12, package: '@egdev/ui', version: '0.0.1' },
      { issue: 34, package: '@egdev/ui', version: '0.0.1' }
    ]);
    assert.equal(run(), 0);
    assert.equal(readFileSync(path, 'utf8'), bytes);
  } finally {
    rmSync(fixture, { recursive: true, force: true });
  }
});

test('writeReleaseManifest rejects a provenance without a full commit SHA', () => {
  const fixture = mkdtempSync(join(tmpdir(), 'egdev-release-manifest-'));
  try {
    const packed = fixtureRelease(fixture);
    const destination = join(fixture, 'release');
    assert.throws(
      () => writeReleaseManifest({ destination, packed, provenance: { commit: 'abc1234', dirty: false } }),
      /release\.json: commit must be a 40-character hex SHA, got abc1234/
    );
    assert.equal(existsSync(join(destination, 'release.json')), false);
  } finally {
    rmSync(fixture, { recursive: true, force: true });
  }
});

test('readReleaseProvenance reads HEAD and the dirty flag from git', () => {
  const repo = mkdtempSync(join(tmpdir(), 'egdev-release-provenance-'));
  try {
    const identity = ['-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid'];
    git(repo, ['init', '--quiet']);
    writeFileSync(join(repo, 'tracked.txt'), 'one\n');
    git(repo, ['add', 'tracked.txt']);
    git(repo, [...identity, 'commit', '--quiet', '--no-gpg-sign', '-m', 'fixture']);
    const head = git(repo, ['rev-parse', 'HEAD']);
    assert.deepEqual(readReleaseProvenance(repo), { commit: head, dirty: false });
    writeFileSync(join(repo, 'untracked.txt'), 'new\n');
    assert.deepEqual(readReleaseProvenance(repo), { commit: head, dirty: true }, 'Untracked files make the tree dirty');
    rmSync(join(repo, 'untracked.txt'));
    writeFileSync(join(repo, 'tracked.txt'), 'two\n');
    assert.deepEqual(readReleaseProvenance(repo), { commit: head, dirty: true }, 'Modified files make the tree dirty');
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test('readReleaseProvenance fails outside a git repository', () => {
  const folder = mkdtempSync(join(tmpdir(), 'egdev-release-provenance-'));
  try {
    assert.throws(
      () => readReleaseProvenance(folder),
      /^Error: Cannot read the release commit: git rev-parse HEAD failed/
    );
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});

test('completeReleasePack writes release.json only after a verified pack', () => {
  const fixture = mkdtempSync(join(tmpdir(), 'egdev-release-complete-'));
  try {
    const packed = fixtureRelease(fixture);
    const destination = join(fixture, 'release');
    const lines = [];
    const errors = [];
    const exitCode = completeReleasePack(packed, {
      destination,
      provenance: { ...fixtureProvenance, dirty: true },
      log: (line) => lines.push(line),
      error: (line) => errors.push(line)
    });
    assert.equal(exitCode, 0);
    assert.deepEqual(errors, []);
    assert.deepEqual(lines, [...packed.map(formatPackedLine), `release.json: ${'a'.repeat(40)} (dirty)`]);
    assert.equal(JSON.parse(readFileSync(join(destination, 'release.json'), 'utf8')).dirty, true);

    const failing = mkdtempSync(join(tmpdir(), 'egdev-release-complete-'));
    try {
      const [bad] = fixtureRelease(failing);
      writeTarball(bad.path, { name: bad.name, version: bad.version, dependencies: { '@egdev/ui': 'workspace:^' } });
      const failedLines = [];
      const failedErrors = [];
      const failedExit = completeReleasePack([bad], {
        destination: join(failing, 'release'),
        provenance: fixtureProvenance,
        log: (line) => failedLines.push(line),
        error: (line) => failedErrors.push(line)
      });
      assert.equal(failedExit, 1);
      assert.deepEqual(failedLines, []);
      assert.deepEqual(failedErrors, ['@egdev/tokens: workspace specifier in dependencies.@egdev/ui (workspace:^)']);
      assert.equal(
        existsSync(join(failing, 'release', 'release.json')),
        false,
        'A failed verification must not write release.json'
      );
    } finally {
      rmSync(failing, { recursive: true, force: true });
    }
  } finally {
    rmSync(fixture, { recursive: true, force: true });
  }
});

function manifestVersion(directoryName) {
  return JSON.parse(readFileSync(resolve(root, `packages/${directoryName}/package.json`), 'utf8')).version;
}

// Minimal ustar writer for fixtures only: the verification path must reject a packed manifest that
// still carries `workspace:`, which a real `pnpm pack` rewrites and can therefore never produce.
function writeTarball(path, manifest, changelog) {
  const files = [
    ['package/package.json', JSON.stringify(manifest)],
    ...(changelog === undefined ? [] : [['package/CHANGELOG.md', changelog]])
  ];
  const parts = files.flatMap(([name, text]) => {
    const content = Buffer.from(text, 'utf8');
    const header = Buffer.alloc(512);
    header.write(name, 0, 100, 'utf8');
    header.write('0000644\0', 100, 8, 'utf8');
    header.write('0000000\0', 108, 8, 'utf8');
    header.write('0000000\0', 116, 8, 'utf8');
    header.write(`${content.length.toString(8).padStart(11, '0')}\0`, 124, 12, 'utf8');
    header.write('00000000000\0', 136, 12, 'utf8');
    header.write('        ', 148, 8, 'utf8');
    header.write('0', 156, 1, 'utf8');
    header.write('ustar\0', 257, 6, 'utf8');
    header.write('00', 263, 2, 'utf8');
    let checksum = 0;
    for (const byte of header) {
      checksum += byte;
    }
    header.write(`${checksum.toString(8).padStart(6, '0')}\0 `, 148, 8, 'utf8');
    const padding = Buffer.alloc(Math.ceil(content.length / 512) * 512 - content.length);
    return [header, content, padding];
  });
  writeFileSync(path, gzipSync(Buffer.concat([...parts, Buffer.alloc(1024)])));
}

test('release:pack rejects a packed workspace specifier and keeps the tarballs it wrote', () => {
  const fixture = mkdtempSync(join(tmpdir(), 'egdev-release-fixture-'));
  try {
    const destination = join(fixture, 'release');
    mkdirSync(destination, { recursive: true });
    writeFileSync(join(fixture, 'CHANGELOG.md'), '# Changelog\n\n## 0.0.1\n\n- Fixture release.\n');
    const file = tarballName('@egdev/tokens', '0.0.1');
    const path = join(destination, file);
    writeTarball(path, {
      name: '@egdev/tokens',
      version: '0.0.1',
      dependencies: { '@egdev/ui': 'workspace:^' },
      peerDependencies: { react: 'workspace:*' }
    });
    const lines = [];
    const errors = [];
    const exitCode = finishReleasePack([{ name: '@egdev/tokens', version: '0.0.1', file, path, directory: fixture }], {
      log: (line) => lines.push(line),
      error: (line) => errors.push(line)
    });
    assert.equal(exitCode, 1, 'A packed workspace specifier must fail the run');
    assert.deepEqual(lines, [], 'A failed run must not print the success lines');
    assert.equal(errors.length, 1, 'One stderr line per offending package');
    assert.equal(
      errors[0],
      '@egdev/tokens: workspace specifier in dependencies.@egdev/ui (workspace:^), peerDependencies.react (workspace:*)'
    );
    assert.deepEqual(
      readdirSync(destination),
      [file],
      'The tarballs already written must stay in the output folder after a failed verification'
    );
  } finally {
    rmSync(fixture, { recursive: true, force: true });
  }
});

test('release:pack reports an empty release set instead of succeeding silently', () => {
  const lines = [];
  const errors = [];
  const exitCode = finishReleasePack([], { log: (line) => lines.push(line), error: (line) => errors.push(line) });
  assert.equal(exitCode, 1);
  assert.deepEqual(lines, []);
  assert.equal(errors.length, 1);
});

test('release:pack fails when the packed version has no matching changelog section', () => {
  const fixture = mkdtempSync(join(tmpdir(), 'egdev-release-changelog-'));
  try {
    const entry = { name: '@egdev/ui', version: '0.1.0', directory: fixture };
    assert.match(changelogError(entry), /missing CHANGELOG\.md for version 0\.1\.0/);
    writeFileSync(join(fixture, 'CHANGELOG.md'), '# Changelog\n\n## 0.0.9\n\n- Older release.\n');
    assert.match(changelogError(entry), /CHANGELOG\.md top section is 0\.0\.9, expected 0\.1\.0/);
    writeFileSync(join(fixture, 'CHANGELOG.md'), '# Changelog\n\n## 0.1.0\n\n- Current release.\n\n## 0.0.9\n');
    assert.equal(changelogError(entry), null, 'The top section must match the packed version');
    writeFileSync(
      join(fixture, 'CHANGELOG.md'),
      '# Changelog\n\n## Unreleased\n\n- Pending change.\n\n## 0.1.0\n\n- Current release.\n'
    );
    assert.equal(changelogError(entry), null, 'An Unreleased section above the packed version is allowed');
    writeFileSync(join(fixture, 'CHANGELOG.md'), '# Changelog\n\n## Unreleased\n\n- Pending change.\n\n## 0.0.9\n');
    assert.match(changelogError(entry), /CHANGELOG\.md top section is 0\.0\.9, expected 0\.1\.0/);
  } finally {
    rmSync(fixture, { recursive: true, force: true });
  }
});

const canvasRule = `body {
  background-color: var(--color-bg-canvas);
  color: var(--color-fg-default);
  font-family: var(--font-sans);
}`;

// The same packed public composition is used for SSR, browser mounting and both paint cases.
const canvasPage = `
import { createElement as h } from 'react';
import { AppShell, SectionShell, TopBar, TopBarBrand, WebTemplate } from '@egdev/ui';
export function Page({ layout }) {
  if (layout === 'app') return h(AppShell, null, 'An app page');
  if (layout === 'pair') return [
    h(WebTemplate, { key: 'first', content: 'First page' }),
    h(WebTemplate, { key: 'second', content: 'Second page', messages: { skipToContent: 'Jump to content' } })
  ];
  const fixed = layout === 'fixed';
  const flow = layout === 'flow';
  const topBar = fixed ? h(TopBar, { label: 'Primary', items: [] }, h(TopBarBrand, null, 'Studio'))
    : flow ? h('header', { className: 'fixture-tall' }, 'In-flow header') : layout === 'false' ? false : null;
  return h(WebTemplate, {
    ...(layout === 'omitted' ? {} : { topBar }),
    id: 'page', 'data-owner': 'host', 'aria-label': 'Studio page', className: 'mt-4 mt-0',
    role: 'navigation', style: { display: 'none' }, children: 'Wrong child',
    dangerouslySetInnerHTML: { __html: 'Wrong HTML' },
    ...(flow ? { messages: { skipToContent: 'Jump to content' } } : {}),
    content: [
      h('p', { key: 'plain', className: 'fixture-plain' }, 'Plain page text'),
      h('div', { key: 'section', className: flow ? '' : 'fixture-short' },
        h(SectionShell, { register: flow ? 'show' : 'pro', 'aria-label': 'Reading' },
          h('p', null, 'Section text'), h('a', { href: '#after' }, 'Read on')))
    ],
    ...(fixed || flow ? { footer: h('footer', { id: 'after' }, 'Page footer') } : {})
  });
}`;

function canvasCommand(cwd, command, args) {
  const result = spawnSync(command, args, { cwd, encoding: 'utf8', timeout: 120_000, maxBuffer: 8 * 1024 * 1024 });
  assert.equal(
    result.status,
    0,
    `${command} ${args.join(' ')}: ${result.error ?? ''}\n${result.stdout}\n${result.stderr}`
  );
  return result.stdout;
}

// Only the fixture's own Chromium profile and loopback Vite processes are used.
async function withCanvasProcess(command, args, options, work) {
  const child = spawn(command, args, { ...options, detached: true });
  let log = '';
  for (const stream of [child.stdout, child.stderr]) {
    stream.on('data', (data) => {
      log = (log + data).slice(-4000);
    });
  }
  const ended = once(child, 'exit');
  try {
    return await Promise.race([
      work(child),
      ended.then(([code, signal]) => assert.fail(`${command} exited (${code ?? signal}): ${log}`))
    ]);
  } finally {
    if (child.pid && child.exitCode === null && child.signalCode === null) {
      process.kill(-child.pid, 'SIGTERM');
    }
    await ended.catch(() => null); // A spawn failure was already reported by the race.
  }
}

async function withCanvasBrowser(cwd, work) {
  const profile = mkdtempSync(join(scratch, 'chrome-'));
  const home = Object.fromEntries(['HOME', 'XDG_CONFIG_HOME', 'XDG_CACHE_HOME'].map((key) => [key, profile]));
  const env = { ...process.env, ...home };
  const args = [
    '--headless',
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--disable-background-networking',
    '--no-first-run',
    `--user-data-dir=${profile}`,
    '--remote-debugging-pipe',
    'about:blank'
  ];
  await withCanvasProcess(
    process.env.EGDEV_CHROME ?? 'google-chrome',
    args,
    { cwd, env, stdio: ['ignore', 'pipe', 'pipe', 'pipe', 'pipe'] },
    async (child) => {
      let buffer = '';
      let id = 0;
      let sessionId;
      const replies = new Map();
      child.stdio[4].setEncoding('utf8').on('data', (chunk) => {
        buffer += chunk;
        for (let end = buffer.indexOf('\0'); end >= 0; end = buffer.indexOf('\0')) {
          const reply = JSON.parse(buffer.slice(0, end));
          buffer = buffer.slice(end + 1);
          replies.get(reply.id)?.(reply);
        }
      });
      child.stdio[3].on('error', () => {
        // A dead Chrome is reported by withCanvasProcess.
      });
      const send = (method, params = {}) =>
        new Promise((resolveReply, reject) => {
          const request = ++id;
          const timer = setTimeout(() => {
            replies.delete(request);
            reject(new Error(`Timed out waiting for Chrome ${method}`));
          }, 10_000);
          replies.set(request, ({ result, error }) => {
            clearTimeout(timer);
            replies.delete(request);
            if (error) {
              reject(new Error(`${method}: ${error.message}`));
            } else {
              resolveReply(result);
            }
          });
          child.stdio[3].write(`${JSON.stringify({ id: request, method, params, sessionId })}\0`);
        });
      const { product } = await send('Browser.getVersion');
      const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
      ({ sessionId } = await send('Target.attachToTarget', { targetId, flatten: true }));
      await work(send, product);
    }
  );
}

async function withCanvasPreview(cwd, outDir, work) {
  const reservation = createServer().listen(0, '127.0.0.1');
  await once(reservation, 'listening');
  const { port } = reservation.address();
  reservation.close();
  await once(reservation, 'close');
  const url = `http://127.0.0.1:${port}`;
  await withCanvasProcess(
    'pnpm',
    ['exec', 'vite', 'preview', '--host', '127.0.0.1', '--outDir', outDir, '--port', String(port)],
    { cwd },
    async () => {
      for (let attempt = 0; attempt < 100; attempt++) {
        const ready = await fetch(url, { signal: AbortSignal.timeout(500) }).catch(() => null);
        if (ready?.ok) {
          assert.match(await ready.text(), /src="\/assets\//, 'Browser must load production Vite assets');
          return work(url);
        }
        await delay(50);
      }
      assert.fail(`Vite preview did not serve ${outDir}`);
    }
  );
}

async function canvasEval(send, expression) {
  const reply = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  assert.ok(!reply.exceptionDetails, JSON.stringify(reply.exceptionDetails));
  return reply.result.value;
}

function canvasMeasurement() {
  const paint = (node) => {
    const { backgroundColor, color, fontFamily } = getComputedStyle(node);
    return { backgroundColor, color, fontFamily };
  };
  const page = document.querySelector('.eg-web-template, .eg-app-shell');
  const sample = document.createElement('span');
  document.body.append(sample);
  sample.style.cssText =
    'background-color:var(--color-bg-canvas);color:var(--color-fg-default);font-family:var(--font-sans)';
  const tokens = paint(sample);
  sample.style.backgroundColor = 'var(--color-surface-0)';
  const grafito = paint(sample).backgroundColor;
  sample.remove();
  const main = page.querySelector('main');
  const section = main.querySelector('section');
  const header = main.previousElementSibling?.querySelector('header') ?? null;
  const style = getComputedStyle(page);
  const box = section?.getBoundingClientRect();
  return {
    tokens,
    grafito,
    body: paint(document.body),
    root: paint(page),
    plain: paint(main.firstElementChild ?? main),
    decoration: paint(document.querySelector('.fixture-decor')).backgroundColor,
    section: section && { ...paint(section), image: getComputedStyle(section).backgroundImage },
    pixel: box && { x: document.documentElement.clientWidth - 8, y: Math.floor(box.top + box.height / 2) },
    layout: {
      position: style.position,
      isolation: style.isolation,
      zIndex: style.zIndex,
      image: style.backgroundImage,
      overflow: style.overflow,
      minHeight: style.minHeight,
      height: page.offsetHeight,
      viewport: [innerWidth, innerHeight, devicePixelRatio],
      scroll: document.scrollingElement.scrollHeight,
      padding: getComputedStyle(main).padding,
      header: header && getComputedStyle(header).position,
      clearance: Math.round(main.getBoundingClientRect().top - page.getBoundingClientRect().top),
      nav: Math.round(parseFloat(getComputedStyle(page).getPropertyValue('--nav-height')))
    }
  };
}

function canvasLandmarks(container) {
  return [...container.querySelectorAll('.eg-web-template')].map((page) => {
    const main = page.querySelector('main');
    const anchor = page.querySelector('a');
    return {
      tags: [...page.children].map((child) => child.tagName),
      mainCount: page.querySelectorAll('main').length,
      headerCount: page.querySelectorAll('header').length,
      footerCount: page.querySelectorAll('footer').length,
      name: anchor.textContent,
      target: anchor.getAttribute('href') === '#' + main.id,
      tabIndex: main.tabIndex,
      native: [
        page.id,
        page.getAttribute('data-owner'),
        page.getAttribute('aria-label'),
        page.classList.contains('mt-0'),
        page.classList.contains('mt-4')
      ],
      forbidden: page.hasAttribute('role') || page.hasAttribute('style') || /Wrong (child|HTML)/.test(page.textContent),
      decorativeCanvases: page.querySelectorAll('canvas').length
    };
  });
}

async function canvasKey(send, key, windowsVirtualKeyCode) {
  for (const type of ['keyDown', 'keyUp']) {
    await send('Input.dispatchKeyEvent', {
      type,
      key,
      code: key,
      windowsVirtualKeyCode,
      ...(key === 'Enter' && type === 'keyDown' ? { text: '\r' } : {})
    });
  }
}

async function checkCanvasSkip(send, name, click) {
  const mainFocused = "document.activeElement === document.querySelector('main') && !location.hash";
  await canvasKey(send, 'Tab', 9);
  const tab = await canvasEval(
    send,
    `(() => {
      const link = document.activeElement;
      return [link.tagName, link.textContent, link.matches(':focus-visible'), link.parentElement.clientHeight, getComputedStyle(link).boxShadow];
    })()`
  );
  assert.deepEqual(tab.slice(0, 3), ['A', name, true]);
  assert.ok(tab[3] > 1 && tab[4] !== 'none', 'Tab reveals the skip link with a visible focus treatment');
  await canvasKey(send, 'Enter', 13);
  assert.equal(await canvasEval(send, mainFocused), true);
  await canvasKey(send, 'Tab', 9);
  assert.equal(
    await canvasEval(send, 'document.activeElement.textContent'),
    'Read on',
    'The main is not a regular tab stop'
  );
  if (!click) {
    return; // Exercise actual pointer activation on the in-flow page.
  }
  const { x, y } = await canvasEval(
    send,
    `(() => {
      const link = document.querySelector('.eg-web-template a');
      link.focus();
      const rect = link.getBoundingClientRect();
      const x = rect.x + rect.width / 2, y = rect.y + rect.height / 2;
      if (document.elementFromPoint(x, y) !== link) throw Error('The focused skip link is obscured');
      return { x, y };
    })()`
  );
  for (const [type, buttons] of [
    ['mousePressed', 1],
    ['mouseReleased', 0]
  ]) {
    await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: 1 });
  }
  assert.equal(await canvasEval(send, mainFocused), true);
}

async function openCanvasPage(send, url, layout, painted = false) {
  const address = `${url}?layout=${layout}${painted ? '&painted' : ''}`;
  await send('Page.navigate', { url: address });
  for (let attempt = 0; attempt < 100; attempt++) {
    if (await canvasEval(send, `location.href === ${JSON.stringify(address)} && !!document.querySelector('main')`)) {
      return;
    }
    await delay(50);
  }
  assert.fail(`Packed WebTemplate did not mount: ${address}`);
}

async function measureCanvasPixel(send, { x, y }) {
  // Read one composited pixel without saving a screenshot or creating a fixture canvas element.
  const { data } = await send('Page.captureScreenshot', { clip: { x, y, width: 1, height: 1, scale: 1 } });
  return canvasEval(
    send,
    `(async () => {
      const bitmap = await createImageBitmap(await (await fetch('data:image/png;base64,${data}')).blob());
      const context = new OffscreenCanvas(1, 1).getContext('2d');
      context.drawImage(bitmap, 0, 0);
      return 'rgb(' + [...context.getImageData(0, 0, 1, 1).data].slice(0, 3).join(', ') + ')';
    })()`
  );
}

function canvasContrast(foreground, backdrop) {
  const linear = (value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  const luminance = (color) =>
    color
      .match(/\d+/g)
      .map((channel) => linear(Number(channel) / 255))
      .reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
  const [lighter, darker] = [luminance(foreground), luminance(backdrop)].sort((a, b) => b - a);
  return (lighter + 0.05) / (darker + 0.05);
}

const transparentCanvas = 'rgba(0, 0, 0, 0)';
const measureCanvas = `(${canvasMeasurement})()`;

async function checkCanvasLayout(send, { url, layout, label, mode, viewport, ssr, hostRule }) {
  await openCanvasPage(send, url, layout);
  const [client, server, ids] = await canvasEval(
    send,
    `(() => {
      const ssr = document.createElement('template'); ssr.innerHTML = ${JSON.stringify(ssr)};
      const inspect = ${canvasLandmarks};
      return [inspect(document), inspect(ssr.content), [...document.querySelectorAll('main')].map((node) => node.id)];
    })()`
  );
  assert.deepEqual(client, server, `${label}: packed SSR/client semantics`);
  assert.equal(new Set(ids).size, ids.length, 'Each frame targets a distinct main');
  if (layout === 'pair') {
    assert.deepEqual(
      client.map(({ name, target }) => [name, target]),
      [
        ['Skip to content', true],
        ['Jump to content', true]
      ]
    );
    return {};
  }
  const fixed = layout === 'fixed';
  const flow = layout === 'flow';
  const hasHeader = fixed || flow;
  const name = flow ? 'Jump to content' : 'Skip to content';
  const tags = ['DIV', ...(hasHeader || layout === 'false' ? ['DIV'] : []), 'MAIN', ...(hasHeader ? ['FOOTER'] : [])];
  assert.deepEqual(
    client,
    [
      {
        tags,
        mainCount: 1,
        headerCount: Number(hasHeader),
        footerCount: Number(hasHeader),
        name,
        target: true,
        tabIndex: -1,
        native: ['page', 'host', 'Studio page', true, false],
        forbidden: false,
        decorativeCanvases: 0
      }
    ],
    `${label}: public composition`
  );
  const before = await canvasEval(send, measureCanvas);
  const { clearance, nav, header, isolation, zIndex, overflow, position, image, minHeight, padding } = before.layout;
  assert.equal(before.root.backgroundColor, transparentCanvas);
  assert.deepEqual(before.layout.viewport, viewport);
  assert.deepEqual(
    [position, isolation, zIndex, image, overflow, minHeight, padding],
    ['static', 'auto', 'auto', 'none', 'visible', '0px', '0px']
  );
  assert.equal(header, fixed ? 'fixed' : flow ? 'static' : null);
  const expected = fixed || layout === 'false' ? nav : 0;
  const clearanceFailure = (flow ? clearance <= nav : clearance !== expected)
    ? { label, mode, layout, clearance, expected: flow ? `above ${nav}` : expected }
    : null;
  if (!hasHeader) {
    return { clearanceFailure };
  }
  assert.equal(before.body.backgroundColor, transparentCanvas, 'Packed CSS alone does not paint the body');
  assert.notDeepEqual(before.body, before.tokens, 'The no-host control is not a painted host');
  assert.equal(before.layout.scroll > viewport[1], flow, 'Short and scrolling controls');
  assert.equal(before.section.backgroundColor, transparentCanvas);
  assert.equal(before.section.image.includes('radial-gradient'), flow);
  assert.equal(
    await measureCanvasPixel(send, before.pixel),
    before.decoration,
    `${label}: host decoration shows through the section`
  );
  await checkCanvasSkip(send, name, flow);

  // Navigate freshly to reset keyboard focus and scroll before applying the exact guide rule.
  await openCanvasPage(send, url, layout, true);
  const after = await canvasEval(
    send,
    `(() => {
      const style = document.createElement('style'); style.textContent = ${JSON.stringify(hostRule)};
      document.head.append(style); return ${measureCanvas};
    })()`
  );
  const paintFailure =
    JSON.stringify(after.body) !== JSON.stringify(after.tokens)
      ? { label, layout, actual: after.body, expected: after.tokens }
      : null;
  assert.deepEqual(after.layout, before.layout, 'Host paint does not change frame sizing, stacking or scroll');
  assert.equal(after.root.backgroundColor, transparentCanvas);
  if (!hostRule) {
    return { clearanceFailure, paintFailure }; // On RED the guide has no rule to exercise scoped paint with.
  }
  assert.deepEqual([after.plain.color, after.plain.fontFamily], [after.tokens.color, after.tokens.fontFamily]);
  assert.equal(after.body.backgroundColor, after.grafito);
  assert.equal(
    await measureCanvasPixel(send, after.pixel),
    after.decoration,
    'Host paint does not occlude its decoration'
  );
  const background = await measureCanvasPixel(send, { x: 8, y: flow ? after.pixel.y - 30 : viewport[1] - 8 });
  const contrast = canvasContrast(after.section.color, background);
  assert.ok(contrast >= 4.5, `${label}: representative text contrast ${contrast}`);
  if (fixed) {
    assert.equal(background, after.tokens.backgroundColor, 'Host paint continues below the footer');
  }
  await checkCanvasSkip(send, name, flow);
  const scoped = await canvasEval(
    send,
    `(() => {
      const color = () => getComputedStyle(document.body).backgroundColor;
      const key = '--color-bg-canvas';
      const page = document.querySelector('.eg-web-template');
      page.style.setProperty(key, 'var(--color-bg-surface)');
      const descendant = color(), local = getComputedStyle(page).getPropertyValue(key);
      document.documentElement.style.setProperty(key, 'var(--color-bg-surface)');
      return [descendant, color(), local === getComputedStyle(page).getPropertyValue('--color-bg-surface')];
    })()`
  );
  assert.deepEqual(
    scoped,
    [after.grafito, after.decoration, true],
    'Only the token in scope on the paint element affects its canvas'
  );
  return { clearanceFailure, paintFailure, contrast, paint: after.body };
}

async function verifyWebTemplateCanvas(t, clean, hostRule, consumer) {
  const layouts = ['fixed', 'flow', 'false', 'null', 'omitted', 'pair'];
  const paintFailures = [];
  const clearanceFailures = [];
  const contrastResults = [];
  let paint;
  let preferences;
  const write = (path, source) => writeFileSync(join(clean, path), source);
  write('src/canvas-page.mjs', canvasPage);
  write(
    'src/canvas-main.mjs',
    `import { createElement } from 'react';
    import { createRoot } from 'react-dom/client';
    import { Page } from './canvas-page.mjs';
    createRoot(document.querySelector('#app')).render(createElement(Page, { layout: new URLSearchParams(location.search).get('layout') }));`
  );
  write(
    'src/canvas-layout.css',
    `.fixture-short { --section-min-height: var(--nav-height); }
    .fixture-content { line-height: var(--text-body-default--line-height); }
    /* The first paragraph's native UA margin can collapse through main and skew the clearance measurement. */
    .fixture-plain { margin-block-start: 0; }
    .fixture-tall { min-height: calc(2 * var(--nav-height)); }
    .fixture-decor { position: fixed; inset: 0 0 0 auto; width: var(--gutter); z-index: -1; background: var(--color-bg-surface); }`
  );
  write(
    'canvas-vite.config.mjs',
    `import tailwind from '@tailwindcss/vite';
    import { defineConfig } from 'vite';
    export default defineConfig(({ mode }) => ({ plugins: mode === 'tailwind' ? [tailwind()] : [],
      build: { emptyOutDir: true, rolldownOptions: { input: ['index.html'] } } }));`
  );
  write(
    'index.html',
    `<!doctype html><html lang="en"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1"><title>Studio</title>
    <link rel="stylesheet" href="/src/canvas-ui.css"><link rel="stylesheet" href="/src/canvas-layout.css"></head>
    <body><div class="fixture-decor" aria-hidden="true"></div><div id="app" class="fixture-content"></div>
    <script type="module" src="/src/canvas-main.mjs"></script></body></html>`
  );

  await withCanvasBrowser(clean, async (send, browser) => {
    for (const react of [consumer.dependencies.react, '18.3.1']) {
      if (react !== consumer.dependencies.react) {
        write(
          'package.json',
          JSON.stringify({ ...consumer, dependencies: { ...consumer.dependencies, react, 'react-dom': react } })
        );
        canvasCommand(clean, 'pnpm', [
          'install',
          '--ignore-scripts',
          '--no-frozen-lockfile',
          '--strict-peer-dependencies'
        ]);
      }
      const ssr = JSON.parse(
        canvasCommand(clean, process.execPath, [
          '--input-type=module',
          '--eval',
          `import { createElement as h, version } from 'react';
          import { renderToString } from 'react-dom/server';
          import { Page } from './src/canvas-page.mjs';
          const pages = Object.fromEntries(${JSON.stringify([...layouts, 'app'])}.map((layout) => [layout, renderToString(h(Page, { layout }))]));
          console.log(JSON.stringify({ version, pages }));`
        ])
      );
      assert.equal(ssr.version, react);
      assert.match(ssr.pages.app, /eg-app-shell[^"]*bg-bg-canvas/);
      for (const [mode, entry] of [
        ['native', 'without-tailwind'],
        ['tailwind', 'with-tailwind']
      ]) {
        const css = readFileSync(join(clean, 'src', `${entry}.css`), 'utf8');
        write('src/canvas-ui.css', css);
        // Do not let Tailwind scan utility strings in the other mode's previously built JS.
        const outDir = join(scratch, `canvas-${mode}`);
        canvasCommand(clean, 'pnpm', [
          'exec',
          'vite',
          'build',
          '--config',
          'canvas-vite.config.mjs',
          '--mode',
          mode,
          '--outDir',
          outDir
        ]);
        await withCanvasPreview(clean, outDir, async (origin) => {
          for (const [width, height] of [
            [390, 844],
            [1280, 900]
          ]) {
            await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
            const url = `${origin}/index.html`;
            const setupLabel = `${react} ${mode} ${width}x${height}`;
            for (const layout of layouts) {
              const result = await checkCanvasLayout(send, {
                url,
                layout,
                mode,
                label: `${setupLabel} ${layout}`,
                viewport: [width, height, 1],
                ssr: ssr.pages[layout],
                hostRule
              });
              if (result.paintFailure) {
                paintFailures.push(result.paintFailure);
              }
              if (result.clearanceFailure) {
                clearanceFailures.push(result.clearanceFailure);
              }
              if (result.contrast) {
                contrastResults.push(result.contrast);
                paint ??= result.paint;
              }
            }
            await openCanvasPage(send, url, 'app');
            const app = await canvasEval(send, measureCanvas);
            assert.equal(app.body.backgroundColor, transparentCanvas);
            assert.deepEqual(app.root, app.tokens, 'AppShell still owns its canvas and foreground');
            preferences ??= await canvasEval(
              send,
              `({ fontFaces: document.fonts.size, reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
                 reducedTransparency: matchMedia('(prefers-reduced-transparency: reduce)').matches })`
            );
          }
        });
      }
    }
    t.diagnostic(`${browser}: ${JSON.stringify(preferences)}`);
  });
  if (contrastResults.length) {
    const range = [Math.min(...contrastResults), Math.max(...contrastResults)].map((value) => value.toFixed(2));
    t.diagnostic(
      `${contrastResults.length} painted pages: ${JSON.stringify(paint)}; sample contrast ${range.join('–')}:1`
    );
  }
  // Independent acceptance results: inherited paint must not mask a clearance regression or vice versa.
  await t.test('WT-AC10 body paint matches the resolved tokens', () => {
    assert.equal(
      paintFailures.length,
      0,
      `Body paint differs from the resolved tokens: ${JSON.stringify(paintFailures[0])}`
    );
  });
  await t.test('WT-AC1/3/5 packed header clearance and nullish slots', () => {
    const affected = [...new Set(clearanceFailures.map(({ mode, layout }) => `${mode}/${layout}`))];
    assert.equal(
      clearanceFailures.length,
      0,
      `Packed header clearance differs (${affected.join(', ')}): ${JSON.stringify(clearanceFailures[0])}`
    );
  });
}

test('the install guide runs verbatim in a clean directory', { timeout: 900_000 }, async (t) => {
  const guide = readFileSync(resolve(root, 'docs/distribution/install.md'), 'utf8');
  const blocks = [...guide.matchAll(/^```([^\n]*)\n([\s\S]*?)^```$/gm)].filter(([, info]) => info.trim() === 'sh');
  assert.equal(blocks.length, 1, 'install.md must hold exactly one executable `sh` block');
  const commands = blocks[0][2];
  packedRelease();

  const clean = mkdtempSync(join(tmpdir(), 'egdev-install-guide-'));
  try {
    const result = spawnSync('bash', ['--noprofile', '--norc', '-s'], {
      cwd: clean,
      input: commands,
      encoding: 'utf8',
      timeout: 540_000,
      maxBuffer: 16 * 1024 * 1024,
      env: { ...process.env, [releaseDirectoryVariable]: releaseDir }
    });
    assert.equal(
      result.status,
      0,
      `install guide failed (${result.error ?? result.signal}):\n${result.stdout}\n${result.stderr}`
    );

    for (const [mode, css] of [
      ['tailwind', join(clean, 'dist', 'tailwind', 'styles.css')],
      ['native', join(clean, 'dist', 'native', 'styles.css')]
    ]) {
      assert.ok(existsSync(css), `The ${mode} CSS mode must build the documented stylesheet`);
      assert.ok(statSync(css).size > 0, `The ${mode} stylesheet must not be empty`);
    }

    for (const [entry, imports] of [
      ['with-tailwind', ['tailwindcss', '@egdev/tokens/theme.css', '@egdev/ui/styles.css']],
      ['without-tailwind', ['@egdev/tokens/tokens.css', '@egdev/ui/styles.css']]
    ]) {
      const source = readFileSync(join(clean, 'src', `${entry}.css`), 'utf8');
      assert.deepEqual(
        [...source.matchAll(/^@import "([^"]+)";$/gm)].map((match) => match[1]),
        imports,
        entry
      );
    }

    const record = JSON.parse(readFileSync(join(releaseDir, 'release.json'), 'utf8'));
    const consumer = JSON.parse(readFileSync(join(clean, 'package.json'), 'utf8'));
    const overrides = readFileSync(join(clean, 'pnpm-workspace.yaml'), 'utf8');
    for (const name of ['tokens', 'ui']) {
      const entry = record.packages.find((item) => item.name === `@egdev/${name}`);
      const file = `vendor/egdev/egdev-${name}-${entry.version}-${record.commit.slice(0, 7)}.tgz`;
      assert.equal(consumer.dependencies[entry.name], `file:./${file}`);
      assert.equal(sha256Of(join(clean, file)), entry.sha256);
      assert.ok(overrides.includes(`'${entry.name}': 'file:./${file}'`));
      const installed = join(clean, 'node_modules', '@egdev', name);
      assert.ok(existsSync(installed), `The guide must install @egdev/${name} from its tarball`);
      const target = realpathSync(installed);
      assert.ok(
        relative(clean, target) && !relative(clean, target).startsWith('..'),
        `@egdev/${name} must be installed inside the consumer, not linked from ${target}`
      );
      const manifest = JSON.parse(readFileSync(join(installed, 'package.json'), 'utf8'));
      for (const field of ['dependencies', 'peerDependencies']) {
        for (const [dependency, range] of Object.entries(manifest[field] ?? {})) {
          assert.ok(
            !String(range).includes('workspace:'),
            `Installed @egdev/${name} keeps ${field}.${dependency} as ${range}`
          );
        }
      }
    }

    t.diagnostic(
      `Verified one packed set at ${record.commit} (dirty: ${record.dirty}) against its release.json hashes`
    );
    const hostSection = guide.match(/^## WebTemplate canvas\n([\s\S]*?)(?=^## |$(?![\s\S]))/m)?.[1] ?? '';
    const hostRule = hostSection.match(/^```css\n([\s\S]*?)\n```$/m)?.[1] ?? '';
    await t.test('the guide documents the exact host canvas rule', () => {
      assert.equal(hostRule, canvasRule, 'WT-AC10: install.md must include the host canvas CSS');
    });
    await t.test('packed WebTemplate leaves canvas paint to the host in both CSS modes', (browser) =>
      verifyWebTemplateCanvas(browser, clean, hostRule, consumer)
    );
  } finally {
    rmSync(clean, { recursive: true, force: true });
  }
});

// Last on purpose: every pack above went to the temporary --out-dir folder.
test("the tests never alter the operator's release/ folder", () => {
  assert.equal(folderFingerprint(operatorRelease), operatorReleaseBefore);
});
