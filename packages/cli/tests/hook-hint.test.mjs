// #704 (odd/tasks/tooling-702-705.md S3): `egdev-ds init` and `upgrade` recommend `ds:doctor --fail-on-pending` in the
// app's pre-push hook, worded for the hook manager they find (lefthook, husky, simple-git-hooks) or for none. `upgrade`
// leaves it out when a pre-push hook already mentions `ds:doctor`; `init` always prints it, like the CI line. The CLI
// never writes a hook file, installs a hook or runs git.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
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
  json,
  MANIFESTS_B,
  npmViteFixture,
  OTHER_COMMIT,
  pnpmNextFixture,
  releaseFixture,
  runInProcess,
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
const releaseA = () => {
  const directory = releaseFixture(FULL_SET, COMMIT);
  scratch.push(directory);
  return directory;
};

const GUIDE =
  'https://github.com/egdev6/egdev-design-system/blob/main/docs/distribution/install.md#run-the-doctor-before-every-push';
const NPM = 'npm run ds:doctor -- --fail-on-pending';
const PNPM = 'pnpm ds:doctor --fail-on-pending';
const generic = (command) => `  Add ${command} to a pre-push hook (no hook manager found; see ${GUIDE}).`;
const named = (command, manager, path) => `  Add ${command} to the pre-push hook (${manager}: ${path}).`;
const hookLines = (stdout) => stdout.split('\n').filter((line) => line.includes('pre-push hook'));

const LEFTHOOK_JOBS = [
  'pre-push:',
  '  parallel: true',
  '  jobs:',
  '    - name: ds-doctor',
  '      root: apps/hub/',
  `      run: ${NPM}`,
  ''
].join('\n');
const LEFTHOOK_COMMANDS = ['pre-push:', '  commands:', '    doctor:', `      run: ${PNPM}`, ''].join('\n');
const LEFTHOOK_OTHER = ['pre-push:', '  commands:', '    test:', '      run: pnpm test', ''].join('\n');

// The pre-push hook lines of a real, successful text upgrade A → B after `setup` prepared the fixture.
async function upgradeHook(fixture, setup) {
  setup?.(fixture);
  const result = await runInProcess(run, ['upgrade', fixture.argument, '--from', releaseB()], fixture.root, {
    runner: fakeInstaller().runner
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /^Upgraded to /m);
  return hookLines(result.stdout);
}
const repository = ({ root }) => mkdirSync(join(root, '.git'));

test('S3 upgrade prints the generic hook step in npm and pnpm wording when no hook manager is found', async () => {
  assert.deepEqual(await upgradeHook(track(npmViteFixture())), [generic(NPM)]);
  assert.deepEqual(await upgradeHook(track(pnpmNextFixture())), [generic(PNPM)]);
  assert.deepEqual(
    await upgradeHook(track(npmViteFixture()), (fixture) => {
      repository(fixture);
      write(join(fixture.root, 'lefthook.json'), '{}\n');
      write(join(fixture.root, 'lefthook.toml'), '');
      write(join(fixture.root, '.simple-git-hooks.js'), 'module.exports = {};\n');
    }),
    [generic(NPM)],
    'other lefthook extensions and JavaScript simple-git-hooks configs are not detected in v1'
  );
});

test('S3 the hook step sits after the CI line and before the guide steps and the review reminder', async () => {
  const fixture = track(npmViteFixture());
  const result = await runInProcess(run, ['upgrade', fixture.argument, '--from', releaseB()], fixture.root, {
    runner: fakeInstaller().runner
  });
  const lines = result.stdout.split('\n');
  const next = lines.indexOf('Next steps:');
  assert.deepEqual(lines.slice(next, next + 6), [
    'Next steps:',
    '  Restart the dev server with --force.',
    '  Regenerate design/system.md with egdev-system-md --write.',
    `  Add ${NPM.replace(' -- --fail-on-pending', '')} to CI.`,
    generic(NPM),
    'Review the diff before committing.'
  ]);
});

test('S3 lefthook.yml at the repository root names itself with its project-relative path (the Nexo layout)', async () => {
  assert.deepEqual(
    await upgradeHook(track(npmViteFixture()), (fixture) => {
      repository(fixture);
      write(join(fixture.root, 'lefthook.yml'), LEFTHOOK_OTHER);
    }),
    [named(NPM, 'lefthook', '../../lefthook.yml')]
  );
  for (const name of ['lefthook.yaml', '.lefthook.yml', '.lefthook.yaml']) {
    assert.deepEqual(
      await upgradeHook(track(npmViteFixture()), (fixture) => {
        repository(fixture);
        write(join(fixture.root, name), LEFTHOOK_OTHER);
      }),
      [named(NPM, 'lefthook', `../../${name}`)],
      name
    );
  }
  assert.deepEqual(
    await upgradeHook(track(pnpmNextFixture()), (fixture) => write(join(fixture.root, 'lefthook.yml'), LEFTHOOK_OTHER)),
    [named(PNPM, 'lefthook', 'lefthook.yml')],
    'in the project itself the path is the file name'
  );
});

test('S3 a pre-push block that mentions ds:doctor, as a job or a command, in .yml or .yaml, leaves the step out', async () => {
  for (const [name, text] of [
    ['lefthook.yml', LEFTHOOK_JOBS],
    ['lefthook.yaml', LEFTHOOK_COMMANDS],
    ['.lefthook.yml', LEFTHOOK_JOBS],
    ['.lefthook.yaml', LEFTHOOK_COMMANDS]
  ]) {
    assert.deepEqual(
      await upgradeHook(track(npmViteFixture()), (fixture) => {
        repository(fixture);
        write(join(fixture.root, name), text);
      }),
      [],
      name
    );
    assert.deepEqual(
      await upgradeHook(track(npmViteFixture()), (fixture) => {
        repository(fixture);
        write(join(fixture.root, name), LEFTHOOK_OTHER);
      }),
      [named(NPM, 'lefthook', `../../${name}`)],
      `${name} without the mention`
    );
  }
});

test('S3 a mention in pre-commit, in a YAML comment or in another key does not count', async () => {
  const cases = {
    'pre-commit': `pre-commit:\n  commands:\n    doctor:\n      run: ${NPM}\n${LEFTHOOK_OTHER}`,
    'a whole-line comment': `pre-push:\n  commands:\n    test:\n      run: pnpm test\n    # doctor:\n    #   run: ${NPM}\n`,
    'a trailing comment': 'pre-push:\n  commands:\n    test:\n      run: pnpm test # not ds:doctor yet\n',
    'a commented block': `# pre-push:\n#   commands:\n#     doctor:\n#       run: ${NPM}\n`,
    'a later top-level key': `pre-push:\n  commands:\n    test:\n      run: pnpm test\npost-checkout:\n  commands:\n    d:\n      run: ${NPM}\n`
  };
  for (const [label, text] of Object.entries(cases)) {
    assert.deepEqual(
      await upgradeHook(track(npmViteFixture()), (fixture) => {
        repository(fixture);
        write(join(fixture.root, 'lefthook.yml'), text);
      }),
      [named(NPM, 'lefthook', '../../lefthook.yml')],
      label
    );
  }
  assert.deepEqual(
    await upgradeHook(track(npmViteFixture()), (fixture) => {
      repository(fixture);
      write(join(fixture.root, 'lefthook.yml'), `pre-push:\n  commands:\n    d:\n      run: ${NPM} # keep\n`);
    }),
    [],
    'a trailing comment does not hide a real mention'
  );
});

test('S3 husky: .husky/pre-push without the command names husky, with it leaves the step out', async () => {
  assert.deepEqual(
    await upgradeHook(track(npmViteFixture()), (fixture) => {
      repository(fixture);
      mkdirSync(join(fixture.root, '.husky'));
    }),
    [named(NPM, 'husky', '../../.husky/pre-push')],
    'the path is named even when the file does not exist yet'
  );
  assert.deepEqual(
    await upgradeHook(track(npmViteFixture()), (fixture) => {
      repository(fixture);
      write(join(fixture.root, '.husky/pre-push'), 'npm test\n');
    }),
    [named(NPM, 'husky', '../../.husky/pre-push')]
  );
  assert.deepEqual(
    await upgradeHook(track(npmViteFixture()), (fixture) => {
      repository(fixture);
      write(join(fixture.root, '.husky/pre-push'), `cd apps/hub && ${NPM}\n`);
    }),
    []
  );
  assert.deepEqual(
    await upgradeHook(track(npmViteFixture()), (fixture) => {
      repository(fixture);
      write(join(fixture.root, '.husky/pre-push'), `#!/usr/bin/env sh\n# ${NPM}\nnpm test # ${NPM}\n`);
    }),
    [named(NPM, 'husky', '../../.husky/pre-push')],
    'a commented command does not count'
  );
  assert.deepEqual(
    await upgradeHook(track(npmViteFixture()), (fixture) => {
      repository(fixture);
      write(join(fixture.root, '.husky/pre-commit'), `${NPM}\n`);
    }),
    [named(NPM, 'husky', '../../.husky/pre-push')],
    'only pre-push counts'
  );
});

test('S3 simple-git-hooks: the key in the project or the root package.json, or .simple-git-hooks.json', async () => {
  const hooks = (command) => ({ 'simple-git-hooks': { 'pre-commit': 'npm run lint', 'pre-push': command } });
  const edit = (fixture, directory, command, name = 'package.json') => {
    repository(fixture);
    // package.json holds the hooks under the `simple-git-hooks` key; the standalone file is the hooks object itself.
    write(
      join(directory, name),
      json(name === 'package.json' ? { name: 'x', ...hooks(command) } : hooks(command)['simple-git-hooks'])
    );
  };
  assert.deepEqual(await upgradeHook(track(npmViteFixture()), (fixture) => edit(fixture, fixture.root, 'npm test')), [
    named(NPM, 'simple-git-hooks', '../../package.json')
  ]);
  assert.deepEqual(
    await upgradeHook(track(npmViteFixture()), (fixture) => edit(fixture, fixture.root, `cd apps/hub && ${NPM}`)),
    []
  );
  assert.deepEqual(
    await upgradeHook(track(npmViteFixture()), (fixture) =>
      edit(fixture, fixture.root, 'npm test', '.simple-git-hooks.json')
    ),
    [named(NPM, 'simple-git-hooks', '../../.simple-git-hooks.json')]
  );
  assert.deepEqual(
    await upgradeHook(track(npmViteFixture()), (fixture) => edit(fixture, fixture.root, NPM, '.simple-git-hooks.json')),
    []
  );
  assert.deepEqual(
    await upgradeHook(track(npmViteFixture()), (fixture) => {
      repository(fixture);
      const path = join(fixture.project, 'package.json');
      write(path, json({ ...JSON.parse(readFileSync(path, 'utf8')), ...hooks('npm test') }));
    }),
    [named(NPM, 'simple-git-hooks', 'package.json')],
    'the key in the project package.json'
  );
  assert.deepEqual(
    await upgradeHook(track(npmViteFixture()), (fixture) => {
      repository(fixture);
      write(join(fixture.root, 'package.json'), json({ name: 'x', 'simple-git-hooks': { 'pre-commit': NPM } }));
    }),
    [named(NPM, 'simple-git-hooks', '../../package.json')],
    'a mention in another hook does not count'
  );
});

test('S3 the range is the project up to its repository root: nothing above it, only the project without a repository', async () => {
  assert.deepEqual(
    await upgradeHook(track(npmViteFixture()), (fixture) => {
      mkdirSync(join(fixture.project, '.git'));
      write(join(fixture.root, 'lefthook.yml'), LEFTHOOK_JOBS);
    }),
    [generic(NPM)],
    'a hook above the repository root belongs to another repository'
  );
  assert.deepEqual(
    await upgradeHook(track(npmViteFixture()), (fixture) => write(join(fixture.root, 'lefthook.yml'), LEFTHOOK_JOBS)),
    [generic(NPM)],
    'without a repository root only the project is read'
  );
  assert.deepEqual(
    await upgradeHook(track(npmViteFixture()), (fixture) => {
      mkdirSync(join(fixture.project, '.git'));
      write(join(fixture.project, 'lefthook.yml'), LEFTHOOK_JOBS);
    }),
    [],
    'the project itself is in range'
  );
});

test('S3 a workspace root inside the range is read like any folder between the app and the repository root', async () => {
  const fixture = track(npmViteFixture());
  mkdirSync(join(fixture.root, '.git'));
  write(join(fixture.root, 'apps/pnpm-workspace.yaml'), 'packages:\n  - hub\n');
  write(join(fixture.root, 'apps/lefthook.yml'), LEFTHOOK_JOBS);
  assert.deepEqual(await upgradeHook(fixture), []);
  const control = track(npmViteFixture());
  mkdirSync(join(control.root, '.git'));
  write(join(control.root, 'apps/pnpm-workspace.yaml'), 'packages:\n  - hub\n');
  write(join(control.root, 'apps/lefthook.yml'), LEFTHOOK_OTHER);
  assert.deepEqual(
    await upgradeHook(control),
    [named(NPM, 'lefthook', '../lefthook.yml')],
    'the same file without the mention'
  );
});

test('S3 several managers: the nearest names the step, a mention in any of them leaves it out', async () => {
  const nearestHusky = await upgradeHook(track(npmViteFixture()), (fixture) => {
    repository(fixture);
    write(join(fixture.root, 'lefthook.yml'), LEFTHOOK_OTHER);
    mkdirSync(join(fixture.project, '.husky'));
  });
  assert.deepEqual(nearestHusky, [named(NPM, 'husky', '.husky/pre-push')], 'the nearest folder wins');
  const sameFolder = await upgradeHook(track(npmViteFixture()), (fixture) => {
    repository(fixture);
    mkdirSync(join(fixture.root, '.husky'));
    write(join(fixture.root, 'lefthook.yml'), LEFTHOOK_OTHER);
    write(join(fixture.root, 'package.json'), json({ name: 'x', 'simple-git-hooks': { 'pre-push': 'npm test' } }));
  });
  assert.deepEqual(sameFolder, [named(NPM, 'lefthook', '../../lefthook.yml')], 'lefthook, husky, simple-git-hooks');
  const husky = await upgradeHook(track(npmViteFixture()), (fixture) => {
    repository(fixture);
    mkdirSync(join(fixture.root, '.husky'));
    write(join(fixture.root, 'package.json'), json({ name: 'x', 'simple-git-hooks': { 'pre-push': 'npm test' } }));
  });
  assert.deepEqual(husky, [named(NPM, 'husky', '../../.husky/pre-push')]);
  assert.deepEqual(
    await upgradeHook(track(npmViteFixture()), (fixture) => {
      repository(fixture);
      write(join(fixture.root, 'lefthook.yml'), LEFTHOOK_JOBS);
      mkdirSync(join(fixture.project, '.husky'));
      write(join(fixture.project, '.husky/pre-push'), 'npm test\n');
    }),
    [],
    'a mention in the farther manager suppresses the line named for the nearer one'
  );
});

test('S3 init always prints the hook step after the CI line, even when a hook already mentions ds:doctor', async () => {
  for (const setup of [
    () => undefined,
    (fixture) => {
      repository(fixture);
      write(join(fixture.root, 'lefthook.yml'), LEFTHOOK_JOBS);
    }
  ]) {
    const fixture = track(freshNpmVite());
    setup(fixture);
    const result = await runInProcess(
      run,
      ['init', fixture.argument, '--from', releaseA(), '--no-install'],
      fixture.root
    );
    assert.equal(result.status, 0, result.stderr);
    const lines = result.stdout.split('\n');
    const ci = lines.indexOf('  Add npm run ds:doctor to CI.');
    assert.ok(ci > 0);
    assert.equal(hookLines(result.stdout).length, 1);
    assert.match(lines[ci + 1] ?? '', /^ {2}Add npm run ds:doctor -- --fail-on-pending to /);
  }
  const named_ = track(freshNpmVite());
  repository(named_);
  write(join(named_.root, 'lefthook.yml'), LEFTHOOK_OTHER);
  const result = await runInProcess(run, ['init', named_.argument, '--from', releaseA(), '--no-install'], named_.root);
  assert.deepEqual(hookLines(result.stdout), [named(NPM, 'lefthook', '../../lefthook.yml')]);
});

test('S3 init in pnpm wording, and an already-vendored init that backfills a guide, still prints the step once', async () => {
  const fixture = track(pnpmNextFixture());
  const result = await runInProcess(
    run,
    ['init', fixture.argument, '--from', releaseA(), '--no-install'],
    fixture.root
  );
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(hookLines(result.stdout), [generic(PNPM)]);
});

test('S3 dry runs, JSON documents and already-current runs print no hook step and are not affected by hooks', async () => {
  const plain = track(npmViteFixture());
  const hooked = track(npmViteFixture());
  repository(hooked);
  write(join(hooked.root, 'lefthook.yml'), LEFTHOOK_OTHER);
  for (const fixture of [plain, hooked]) {
    // With both guides in place an already-vendored init has nothing to backfill, so it stays "current".
    write(join(fixture.project, 'AGENTS.md'), '<!-- egdev-ds:agents -->\n<!-- /egdev-ds:agents -->\n');
    write(
      join(fixture.project, 'CONTRIBUTING.md'),
      '<!-- egdev-ds:consumer-requests -->\n<!-- /egdev-ds:consumer-requests -->\n'
    );
  }
  const from = releaseB();
  const same = releaseA();
  for (const args of [
    ['upgrade', 'apps/hub', '--from', from, '--dry-run'],
    ['upgrade', 'apps/hub', '--from', from, '--dry-run', '--json'],
    ['upgrade', 'apps/hub', '--from', from, '--no-install', '--dry-run', '--json'],
    ['upgrade', 'apps/hub', '--from', same],
    ['upgrade', 'apps/hub', '--from', same, '--json'],
    ['init', 'apps/hub', '--from', same, '--no-install'],
    ['init', 'apps/hub', '--from', same, '--no-install', '--json'],
    ['init', 'apps/hub', '--from', same, '--dry-run', '--json']
  ]) {
    const a = await runInProcess(run, args, plain.root);
    const b = await runInProcess(run, args, hooked.root);
    assert.equal(hookLines(a.stdout).length + hookLines(b.stdout).length, 0, args.join(' '));
    assert.equal(a.status, b.status, args.join(' '));
    assert.equal(a.stdout.replaceAll(plain.root, '<root>'), b.stdout.replaceAll(hooked.root, '<root>'), args.join(' '));
    assert.equal(a.stderr, b.stderr, args.join(' '));
  }
});

test('S3 the step writes and starts nothing: hook files are untouched and only the package manager runs', async () => {
  const fixture = track(npmViteFixture());
  repository(fixture);
  write(join(fixture.root, 'lefthook.yml'), LEFTHOOK_OTHER);
  write(join(fixture.root, '.husky/pre-push'), 'npm test\n');
  const before = treeContents(fixture.root);
  const { calls, runner } = fakeInstaller();
  const result = await runInProcess(run, ['upgrade', fixture.argument, '--from', releaseB()], fixture.root, { runner });
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(hookLines(result.stdout), [named(NPM, 'lefthook', '../../lefthook.yml')]);
  const after = treeContents(fixture.root);
  const hooks = (tree) =>
    Object.fromEntries(Object.entries(tree).filter(([path]) => /lefthook|\.husky|\.git(\/|$)/.test(path)));
  assert.deepEqual(hooks(after), hooks(before), 'hook files, the .husky folder and .git are byte-identical');
  assert.deepEqual(
    calls.map(([command]) => command),
    ['npm'],
    'AC16: only the package manager is spawned'
  );
});

test('S3 detectHookManager: one fixture per row of the detection table', () => {
  const layout = (files, project = 'apps/web', repo = true) => {
    const base = temp('egdev-ds-hook-');
    if (repo) {
      write(join(base, '.git/HEAD'), '');
    }
    for (const [path, text] of Object.entries(files)) {
      write(join(base, path), text);
    }
    mkdirSync(join(base, project), { recursive: true });
    return join(base, project);
  };
  assert.equal(detect.detectHookManager(layout({})), null);
  assert.deepEqual(detect.detectHookManager(layout({ 'lefthook.yml': LEFTHOOK_OTHER })), {
    name: 'lefthook',
    path: '../../lefthook.yml'
  });
  assert.deepEqual(detect.detectHookManager(layout({ '.lefthook.yaml': LEFTHOOK_OTHER })), {
    name: 'lefthook',
    path: '../../.lefthook.yaml'
  });
  assert.deepEqual(detect.detectHookManager(layout({ '.husky/pre-commit': 'npm test\n' })), {
    name: 'husky',
    path: '../../.husky/pre-push'
  });
  assert.deepEqual(detect.detectHookManager(layout({ 'package.json': json({ 'simple-git-hooks': {} }) })), {
    name: 'simple-git-hooks',
    path: '../../package.json'
  });
  assert.deepEqual(detect.detectHookManager(layout({ '.simple-git-hooks.json': json({}) })), {
    name: 'simple-git-hooks',
    path: '../../.simple-git-hooks.json'
  });
  assert.equal(detect.detectHookManager(layout({ 'package.json': json({ name: 'no hooks here' }) })), null);
  assert.equal(
    detect.detectHookManager(layout({ 'package.json': '{ not json' })),
    null,
    'unreadable counts as no signal'
  );
  assert.equal(
    detect.detectHookManager(layout({ 'lefthook.yml': LEFTHOOK_OTHER }, 'apps/web', false)),
    null,
    'no repository'
  );
  assert.deepEqual(
    detect.detectHookManager(layout({ 'apps/.husky/pre-push': 'x\n', 'lefthook.yml': LEFTHOOK_OTHER })),
    { name: 'husky', path: '../.husky/pre-push' },
    'the nearest folder with a signal'
  );
});

test('S3 hookRunsDoctor: every definition of every manager in range, outside comments, in the pre-push hook only', () => {
  const layout = (files) => {
    const base = temp('egdev-ds-hook-run-');
    write(join(base, '.git/HEAD'), '');
    for (const [path, text] of Object.entries(files)) {
      write(join(base, path), text);
    }
    mkdirSync(join(base, 'apps/web'), { recursive: true });
    return join(base, 'apps/web');
  };
  assert.equal(detect.hookRunsDoctor(layout({})), false);
  assert.equal(detect.hookRunsDoctor(layout({ 'lefthook.yml': LEFTHOOK_JOBS })), true, 'jobs');
  assert.equal(detect.hookRunsDoctor(layout({ 'lefthook.yml': LEFTHOOK_COMMANDS })), true, 'commands');
  assert.equal(detect.hookRunsDoctor(layout({ 'lefthook.yml': LEFTHOOK_OTHER })), false);
  assert.equal(
    detect.hookRunsDoctor(layout({ 'lefthook.yml': `pre-commit:\n  x: ds:doctor\n${LEFTHOOK_OTHER}` })),
    false
  );
  assert.equal(
    detect.hookRunsDoctor(layout({ 'lefthook.yml': 'pre-push: { commands: { d: { run: "pnpm ds:doctor" } } }\n' })),
    true,
    'a flow mapping on the key line'
  );
  assert.equal(
    detect.hookRunsDoctor(layout({ 'lefthook.yml': '"pre-push":\n  commands:\n    d:\n      run: pnpm ds:doctor\n' })),
    true,
    'a quoted key'
  );
  assert.equal(detect.hookRunsDoctor(layout({ '.husky/pre-push': 'pnpm ds:doctor --fail-on-pending\n' })), true);
  assert.equal(detect.hookRunsDoctor(layout({ '.husky/pre-push': '# pnpm ds:doctor\n' })), false);
  assert.equal(detect.hookRunsDoctor(layout({ '.husky/pre-commit': 'pnpm ds:doctor\n' })), false);
  assert.equal(
    detect.hookRunsDoctor(layout({ 'package.json': json({ 'simple-git-hooks': { 'pre-push': 'pnpm ds:doctor' } }) })),
    true
  );
  assert.equal(
    detect.hookRunsDoctor(layout({ 'package.json': json({ 'simple-git-hooks': { 'pre-commit': 'pnpm ds:doctor' } }) })),
    false
  );
  assert.equal(
    detect.hookRunsDoctor(layout({ '.simple-git-hooks.json': json({ 'pre-push': 'pnpm ds:doctor' }) })),
    true
  );
  assert.equal(
    detect.hookRunsDoctor(layout({ 'apps/lefthook.yml': LEFTHOOK_JOBS })),
    true,
    'a folder between the app and the root'
  );
  assert.equal(
    detect.hookRunsDoctor(layout({ 'lefthook.yml': LEFTHOOK_OTHER, '.husky/pre-push': 'ds:doctor\n' })),
    true,
    'any manager'
  );
  assert.equal(
    detect.hookRunsDoctor(layout({ 'lefthook.yml': 'pre-push:\n  commands: [\n' })),
    false,
    'malformed YAML without a mention'
  );
});
