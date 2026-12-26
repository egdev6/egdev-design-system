import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  cpSync,
  linkSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { renderSystemMd } from '../src/render-system-md.mjs';

const cli = fileURLToPath(new URL('../src/cli.mjs', import.meta.url));
const artifact = JSON.parse(readFileSync(new URL('../design-system.json', import.meta.url), 'utf8'));
const bare = renderSystemMd(artifact);
const packages = artifact.packages.map((item) => `${item.name}@${item.version}`).join(', ');
const usage = 'Usage: egdev-system-md --write|--check [--file <path>] [--commit <sha>] [--surface web|app]\n';
// Copied literally from `SYSTEM_MD_HEADER` in packages/cli/src/doctor.mjs: the first line that DS051 reads.
const ds051Header = /^<!-- Generated from EGDEV design system ([0-9a-f]{7,40})(?![0-9a-f])/;
const withHeader = (commit) =>
  `<!-- Generated from EGDEV design system ${commit}; regenerate: \`egdev-system-md --write\`. -->\n\n${bare}`;
const manifest = (fields) => JSON.stringify({ name: 'consumer', private: true, ...fields });
const vendored = (commit, version = '0.14.1') => `file:vendor/egdev-system-${version}-${commit}.tgz`;
const notice = (target) =>
  `egdev-system-md: no vendored @egdev/system commit found; wrote ${target} without the DS051 header (pass --commit <sha>).\n`;
const stale = (target) => `Stale: ${target}; run --write.\n`;

// Runs `body` in a fresh project folder holding `files` (name -> text), with the CLI spawned from inside it.
function inProject(files, body) {
  const cwd = mkdtempSync(join(tmpdir(), 'system-cli-'));
  try {
    for (const [name, text] of Object.entries(files)) {
      writeFileSync(join(cwd, name), text);
    }
    body({
      cwd,
      target: join(cwd, 'design/system.md'),
      run: (...args) => spawnSync(process.execPath, [cli, ...args], { cwd, encoding: 'utf8' })
    });
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

// `--write` in a project whose package.json yields no commit: bare render, S5 notice, exit 0, same stdout line.
function assertBareWrite({ target, run }, label) {
  const result = run('--write');
  assert.equal(result.status, 0, label);
  assert.equal(result.stdout, `${target}: ${packages}\n`, label);
  assert.equal(result.stderr, notice(target), label);
  assert.equal(readFileSync(target, 'utf8'), bare, label);
}
test('CLI writes and checks the requested surface without changing the commit marker', () => {
  inProject({}, ({ target, run }) => {
    const write = run('--write', '--surface', 'app', '--commit', 'abc1234');
    assert.equal(write.status, 0);
    assert.equal(write.stdout, `${target}: ${packages}\n`);
    assert.equal(write.stderr, '');
    const guide = readFileSync(target, 'utf8');
    assert.ok(
      guide.startsWith(
        '<!-- Generated from EGDEV design system abc1234; regenerate: `egdev-system-md --write --surface app`. -->\n\n'
      )
    );
    assert.ok(guide.endsWith(renderSystemMd(artifact, 'app')));
    const check = run('--check', '--commit', 'abc1234', '--surface', 'app');
    assert.deepEqual([check.status, check.stdout, check.stderr], [0, '', '']);
    const other = run('--check', '--commit', 'abc1234');
    assert.deepEqual([other.status, other.stdout, other.stderr], [1, '', stale(target)]);
    for (const args of [['--surface', 'common'], ['--surface'], ['--surface', 'app', '--surface', 'web']]) {
      const rejected = run('--write', ...args);
      assert.deepEqual([rejected.status, rejected.stdout, rejected.stderr], [1, '', usage]);
      assert.equal(readFileSync(target, 'utf8'), guide);
    }
  });
});

test('CLI writes, checks, refreshes and rejects unsafe targets', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'system-cli-'));
  const run = (...args) => spawnSync(process.execPath, [cli, ...args], { cwd, encoding: 'utf8' });
  try {
    const target = join(cwd, 'design/system.md');
    const stale = run('--check');
    assert.equal(stale.status, 1);
    assert.equal(stale.stderr, `Stale: ${target}; run --write.\n`);
    const first = run('--write');
    assert.equal(first.status, 0);
    assert.equal(first.stderr, notice(target));
    assert.equal(first.stdout, `${target}: ${packages}\n`);
    const bytes = readFileSync(target, 'utf8');
    const firstTime = lstatSync(target).mtimeMs;
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 30);
    assert.equal(run('--write').status, 0);
    assert.ok(lstatSync(target).mtimeMs > firstTime);
    assert.equal(readFileSync(target, 'utf8'), bytes);
    const checked = run('--check');
    assert.equal(checked.status, 0);
    assert.equal(checked.stdout, '');
    assert.equal(checked.stderr, '');
    const badArgument = run('--write', '--unknown');
    assert.equal(badArgument.status, 1);
    assert.equal(badArgument.stdout, '');
    assert.equal(badArgument.stderr, usage);
    assert.equal(readFileSync(target, 'utf8'), bytes);
    const nested = run('--write', '--file', 'design/sub/custom.md');
    assert.equal(nested.status, 0);
    assert.equal(readFileSync(join(cwd, 'design/sub/custom.md'), 'utf8'), bytes);
    const outside = join(cwd, 'outside');
    writeFileSync(outside, 'unchanged');
    symlinkSync(outside, join(cwd, 'design/link'));
    linkSync(outside, join(cwd, 'design/hard'));
    for (const path of ['design/link', 'design/hard', outside, 'design/sub']) {
      const rejected = run('--write', '--file', path);
      assert.equal(rejected.status, 1);
      assert.equal(rejected.stdout, '');
      assert.equal(rejected.stderr, `Unsafe target: ${path.startsWith('/') ? path : join(cwd, path)}\n`);
    }
    assert.equal(readFileSync(outside, 'utf8'), 'unchanged');
    const isolated = join(cwd, 'isolated');
    mkdirSync(isolated);
    cpSync(new URL('../src', import.meta.url), join(isolated, 'src'), { recursive: true });
    const missing = spawnSync(process.execPath, [join(isolated, 'src/cli.mjs'), '--write'], { cwd, encoding: 'utf8' });
    assert.equal(missing.status, 1);
    assert.equal(missing.stdout, '');
    assert.equal(missing.stderr.trim().split('\n').length, 1);
    assert.match(missing.stderr, /ENOENT/);
    assert.equal(readFileSync(target, 'utf8'), bytes);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

test('S2/S3: --write takes the commit from the vendored @egdev/system tarball in dependencies or devDependencies', () => {
  const full = '0123456789abcdef0123456789abcdef01234567';
  for (const [field, spec, commit] of [
    ['dependencies', vendored('abc1234'), 'abc1234'],
    ['devDependencies', vendored(full), full],
    ['dependencies', 'file:./vendor/egdev-system-0.14.1-fedcba9.tgz', 'fedcba9'],
    ['devDependencies', 'file:vendor/design-system/egdev-system-0.15.0-1234abc.tgz', '1234abc']
  ]) {
    inProject({ 'package.json': manifest({ [field]: { '@egdev/system': spec } }) }, ({ target, run }) => {
      const label = `${field} ${spec}`;
      const result = run('--write');
      assert.equal(result.status, 0, label);
      assert.equal(result.stdout, `${target}: ${packages}\n`, label);
      assert.equal(result.stderr, '', label);
      assert.equal(readFileSync(target, 'utf8'), withHeader(commit), label);
    });
  }
});

test('S2: --commit overrides the vendored commit, in either option order, and needs no package.json', () => {
  const full = '0123456789abcdef0123456789abcdef01234567';
  inProject(
    { 'package.json': manifest({ dependencies: { '@egdev/system': vendored('abc1234') } }) },
    ({ cwd, target, run }) => {
      const override = run('--write', '--commit', full);
      assert.equal(override.status, 0);
      assert.equal(override.stdout, `${target}: ${packages}\n`);
      assert.equal(override.stderr, '');
      assert.equal(readFileSync(target, 'utf8'), withHeader(full));
      const custom = join(cwd, 'design/sub/custom.md');
      for (const args of [
        ['--write', '--commit', 'fedcba9', '--file', 'design/sub/custom.md'],
        ['--write', '--file', 'design/sub/custom.md', '--commit', 'fedcba9']
      ]) {
        const result = run(...args);
        assert.equal(result.status, 0, args.join(' '));
        assert.equal(result.stdout, `${custom}: ${packages}\n`, args.join(' '));
        assert.equal(result.stderr, '', args.join(' '));
        assert.equal(readFileSync(custom, 'utf8'), withHeader('fedcba9'), args.join(' '));
      }
    }
  );
  inProject({}, ({ target, run }) => {
    const result = run('--write', '--commit', 'abc1234');
    assert.equal(result.status, 0);
    assert.equal(result.stderr, '');
    assert.equal(readFileSync(target, 'utf8'), withHeader('abc1234'));
  });
});

test('S2: an invalid --commit is a usage error and leaves design/system.md unchanged', () => {
  inProject({}, ({ target, run }) => {
    assert.equal(run('--write', '--commit', 'abc1234').status, 0);
    const before = readFileSync(target, 'utf8');
    for (const args of [
      ['--write', '--commit', 'ABCDEF1'],
      ['--write', '--commit', 'abc123'],
      ['--write', '--commit', 'a'.repeat(41)],
      ['--write', '--commit', 'abc123g'],
      ['--write', '--commit', ''],
      ['--write', '--commit'],
      ['--check', '--commit', 'not-a-sha']
    ]) {
      const result = run(...args);
      assert.equal(result.status, 1, args.join(' '));
      assert.equal(result.stdout, '', args.join(' '));
      assert.equal(result.stderr, usage, args.join(' '));
      assert.equal(readFileSync(target, 'utf8'), before, args.join(' '));
    }
  });
});

test('S2: a missing, invalid or unreadable package.json is not an error and yields no commit', () => {
  for (const [label, text] of [
    ['missing', null],
    ['empty', ''],
    ['not JSON', '{ nope'],
    ['JSON null', 'null'],
    ['JSON array', '[]'],
    ['dependencies is not an object', '{"dependencies":"x","devDependencies":[]}'],
    ['specifier is not a string', '{"dependencies":{"@egdev/system":42}}']
  ]) {
    inProject(text === null ? {} : { 'package.json': text }, (project) => assertBareWrite(project, label));
  }
  inProject({}, (project) => {
    mkdirSync(join(project.cwd, 'package.json'));
    assertBareWrite(project, 'package.json is a directory');
  });
});

test('S2: a specifier that is not a vendored egdev-system-<version>-<commit>.tgz gives no commit', () => {
  for (const spec of [
    'workspace:*',
    '^0.14.1',
    '0.14.1',
    'npm:@egdev/system@0.14.1',
    'file:vendor/egdev-system-0.14.1.tgz',
    'file:vendor/egdev-ui-0.12.1-abc1234.tgz',
    vendored('abc123'),
    vendored('a'.repeat(41)),
    vendored('ABC1234'),
    vendored('abc1234g')
  ]) {
    inProject({ 'package.json': manifest({ dependencies: { '@egdev/system': spec } }) }, (project) =>
      assertBareWrite(project, spec)
    );
  }
  inProject(
    { 'package.json': manifest({ dependencies: { '@egdev/ui': vendored('abc1234').replace('system', 'ui') } }) },
    (project) => assertBareWrite(project, 'a commit on another package does not count')
  );
});

test('S3: the header is the DS051 line, one empty line, then the unchanged render', () => {
  const line = '<!-- Generated from EGDEV design system abc1234; regenerate: `egdev-system-md --write`. -->';
  inProject(
    { 'package.json': manifest({ dependencies: { '@egdev/system': vendored('abc1234') } }) },
    ({ target, run }) => {
      assert.equal(run('--write').status, 0);
      const text = readFileSync(target, 'utf8');
      assert.equal(text, `${line}\n\n${renderSystemMd(artifact)}`);
      const lines = text.split('\n');
      assert.equal(lines[0], line);
      assert.equal(lines[1], '');
      assert.notEqual(lines[2], '');
      assert.equal(lines[0]?.match(ds051Header)?.[1], 'abc1234');
    }
  );
});

test('S4: --check expects what --write writes, with or without the header, and reports other content as stale', () => {
  inProject(
    { 'package.json': manifest({ devDependencies: { '@egdev/system': vendored('abc1234') } }) },
    ({ cwd, target, run }) => {
      assert.equal(run('--write').status, 0);
      for (const args of [['--check'], ['--check', '--commit', 'abc1234']]) {
        const checked = run(...args);
        assert.equal(checked.status, 0, args.join(' '));
        assert.equal(checked.stdout, '', args.join(' '));
        assert.equal(checked.stderr, '', args.join(' '));
      }
      assert.equal(readFileSync(target, 'utf8'), withHeader('abc1234'));
      for (const args of [
        ['--check', '--commit', 'fedcba9'],
        ['--check', '--commit', 'abc12345']
      ]) {
        const differs = run(...args);
        assert.equal(differs.status, 1, args.join(' '));
        assert.equal(differs.stdout, '', args.join(' '));
        assert.equal(differs.stderr, stale(target), args.join(' '));
      }
      writeFileSync(
        join(cwd, 'package.json'),
        manifest({ devDependencies: { '@egdev/system': vendored('fedcba9', '0.15.0') } })
      );
      const moved = run('--check');
      assert.equal(moved.status, 1);
      assert.equal(moved.stdout, '');
      assert.equal(moved.stderr, stale(target));
      assert.equal(readFileSync(target, 'utf8'), withHeader('abc1234'));
      assert.equal(run('--write').status, 0);
      assert.equal(readFileSync(target, 'utf8'), withHeader('fedcba9'));
      assert.equal(run('--check').status, 0);
    }
  );
  inProject({}, ({ target, run }) => {
    assert.equal(run('--write').status, 0);
    const checked = run('--check');
    assert.equal(checked.status, 0);
    assert.equal(checked.stdout, '');
    assert.equal(checked.stderr, '');
    const expectsHeader = run('--check', '--commit', 'abc1234');
    assert.equal(expectsHeader.status, 1);
    assert.equal(expectsHeader.stdout, '');
    assert.equal(expectsHeader.stderr, stale(target));
    assert.equal(run('--write', '--commit', 'abc1234').status, 0);
    const expectsBare = run('--check');
    assert.equal(expectsBare.status, 1);
    assert.equal(expectsBare.stdout, '');
    assert.equal(expectsBare.stderr, stale(target));
    assert.equal(readFileSync(target, 'utf8'), withHeader('abc1234'));
  });
});

test('S5: without a commit --write writes the bare render, exits 0 and notices on stderr with the target path', () => {
  inProject({}, ({ cwd, target, run }) => {
    const result = run('--write');
    assert.equal(result.status, 0);
    assert.equal(result.stdout, `${target}: ${packages}\n`);
    assert.equal(
      result.stderr,
      `egdev-system-md: no vendored @egdev/system commit found; wrote ${target} without the DS051 header (pass --commit <sha>).\n`
    );
    assert.equal(readFileSync(target, 'utf8'), bare);
    const custom = join(cwd, 'design/sub/custom.md');
    const other = run('--write', '--file', 'design/sub/custom.md');
    assert.equal(other.status, 0);
    assert.equal(other.stdout, `${custom}: ${packages}\n`);
    assert.equal(other.stderr, notice(custom));
    assert.equal(readFileSync(custom, 'utf8'), bare);
    const checked = run('--check');
    assert.equal(checked.status, 0);
    assert.equal(checked.stderr, '');
  });
});

test('PRESERVE: the existing argument forms keep their usage errors and an option value stays the next token', () => {
  inProject({}, ({ cwd, target, run }) => {
    assert.equal(run('--write').status, 0);
    const before = readFileSync(target, 'utf8');
    for (const args of [
      [],
      ['--help'],
      ['--file', 'design/system.md', '--write'],
      ['--write', 'extra'],
      ['--write', '--file'],
      ['--write', '--file', ''],
      ['--check', '--other', 'value'],
      ['--write', '--file', 'design/a.md', 'extra'],
      ['--write', '--file', 'design/a.md', '--file', 'design/b.md']
    ]) {
      const result = run(...args);
      assert.equal(result.status, 1, args.join(' '));
      assert.equal(result.stdout, '', args.join(' '));
      assert.equal(result.stderr, usage, args.join(' '));
    }
    const optionLike = run('--write', '--file', '--write');
    assert.equal(optionLike.status, 1);
    assert.equal(optionLike.stdout, '');
    assert.equal(optionLike.stderr, `Unsafe target: ${join(cwd, '--write')}\n`);
    assert.equal(readFileSync(target, 'utf8'), before);
  });
});

test('PRESERVE: without a package.json --write writes exactly renderSystemMd(artifact) and --check is unchanged', () => {
  inProject({}, ({ target, run }) => {
    const missing = run('--check');
    assert.equal(missing.status, 1);
    assert.equal(missing.stdout, '');
    assert.equal(missing.stderr, stale(target));
    assert.equal(run('--write').status, 0);
    assert.equal(readFileSync(target, 'utf8'), renderSystemMd(artifact));
    const checked = run('--check');
    assert.equal(checked.status, 0);
    assert.equal(checked.stdout, '');
    assert.equal(checked.stderr, '');
    writeFileSync(target, `${renderSystemMd(artifact)}\n`);
    const changed = run('--check');
    assert.equal(changed.status, 1);
    assert.equal(changed.stdout, '');
    assert.equal(changed.stderr, stale(target));
    assert.equal(readFileSync(target, 'utf8'), `${renderSystemMd(artifact)}\n`);
  });
});

test('S2: dependencies wins over devDependencies; a non-matching dependencies entry falls through', () => {
  for (const [dependency, devDependency, commit] of [
    [vendored('1111111'), vendored('2222222'), '1111111'],
    ['workspace:*', vendored('2222222'), '2222222']
  ]) {
    inProject(
      {
        'package.json': manifest({
          dependencies: { '@egdev/system': dependency },
          devDependencies: { '@egdev/system': devDependency }
        })
      },
      ({ target, run }) => {
        const result = run('--write');
        assert.equal(result.status, 0, commit);
        assert.equal(result.stderr, '', commit);
        assert.equal(readFileSync(target, 'utf8'), withHeader(commit), commit);
      }
    );
  }
});
