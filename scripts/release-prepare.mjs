import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compareVersions } from '../packages/cli/src/semver.mjs';
import { DEPENDENCY_FIELDS, RELEASE_SET, releaseMembers } from './lib/pack-packages.mjs';
import { packArguments, runChecked, withPackDirectory } from './lib/release-command.mjs';
import { rewriteLockfile } from './lib/release-lockfile.mjs';

const defaultRoot = fileURLToPath(new URL('../', import.meta.url));
const flags = new Map(RELEASE_SET.map((name) => [`--${name.split('/')[1]}`, name]));
const increments = ['major', 'minor', 'patch'];
const tokensContract = 'tests/token-contract.test.mjs';
const stableVersion = (value) =>
  typeof value === 'string' &&
  /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/.test(value) &&
  value.split('.').every((part) => Number.isSafeInteger(Number(part)));
const usage =
  `Usage: pnpm release:prepare ${[...flags.keys()].map((flag) => `[${flag} <bump>]`).join(' ')}\n` +
  '  <bump>: major, minor, patch, none, or a higher X.Y.Z. Omitted packages default to none.\n';

function parseBumps(args) {
  if (args.length === 0) {
    throw new Error('Choose at least one package bump.');
  }
  const choices = new Map();
  for (let index = 0; index < args.length; index += 2) {
    const flag = args[index];
    const name = flags.get(flag);
    const bump = args[index + 1];
    if (!name) {
      throw new Error(`Unknown option: ${flag}.`);
    }
    if (choices.has(name)) {
      throw new Error(`Duplicate option: ${flag}.`);
    }
    if (!bump || bump.startsWith('--')) {
      throw new Error(`Missing value: ${flag}.`);
    }
    if (bump !== 'none' && !increments.includes(bump) && !stableVersion(bump)) {
      throw new Error(`Invalid bump for ${flag}: ${bump}.`);
    }
    choices.set(name, bump);
  }
  return choices;
}

function nextVersion({ name, version }, bump) {
  if (!stableVersion(version)) {
    throw new Error(`${name}: cannot bump ${version}; expected X.Y.Z.`);
  }
  const at = increments.indexOf(bump);
  const next =
    at === -1
      ? bump
      : version
          .split('.')
          .map((part, index) => (index < at ? part : index === at ? Number(part) + 1 : 0))
          .join('.');
  if (!stableVersion(next)) {
    throw new Error(`${name}: version ${next} is out of range.`);
  }
  if (compareVersions(next, version) <= 0) {
    throw new Error(`${name}: ${next} must be greater than ${version}.`);
  }
  return next;
}

function promoteChangelog(path, name, version) {
  const source = existsSync(path) ? readFileSync(path, 'utf8') : '';
  const firstHeading = /^##[ \t]+[^\r\n]+/m.exec(source);
  if (firstHeading?.[0].trimEnd() !== '## Unreleased') {
    throw new Error(`${name}: CHANGELOG.md needs a top ## Unreleased section.`);
  }
  const start = firstHeading.index + '## '.length;
  return source.slice(0, start) + version + source.slice(start + 'Unreleased'.length);
}

function rewriteTokensVersionPin(path, version, next) {
  const source = readFileSync(path, 'utf8');
  const assertion = /^([ \t]*assert\.equal\(manifest\.version, ')([^'\r\n]+)('\);[ \t]*)$/gm;
  const [pin, duplicate] = source.matchAll(assertion);
  if (!pin || duplicate || pin[2] !== version) {
    throw new Error(`@egdev/tokens: ${tokensContract} must pin ${version} exactly once.`);
  }
  return source.replace(assertion, (_match, prefix, _version, suffix) => `${prefix}${next}${suffix}`);
}

function planRelease(root, choices) {
  const members = releaseMembers(root);
  for (const [name, bump] of choices) {
    if (bump !== 'none' && !members.some((member) => member.name === name)) {
      throw new Error(`${name}: package is missing from this workspace.`);
    }
  }
  const versions = new Map(
    members.flatMap((member) => {
      const bump = choices.get(member.name);
      return bump && bump !== 'none' ? [[member.name, nextVersion(member, bump)]] : [];
    })
  );
  const writes = new Map();
  const pins = [];
  const summary = [];
  for (const { directory, manifest, name, version } of members) {
    const next = versions.get(name);
    let changed = next !== undefined;
    if (changed) {
      const changelog = join(directory, 'CHANGELOG.md');
      writes.set(changelog, promoteChangelog(changelog, name, next));
      if (name === '@egdev/tokens') {
        const path = join(directory, tokensContract);
        if (existsSync(path)) {
          writes.set(path, rewriteTokensVersionPin(path, version, next));
        }
      }
      manifest.version = next;
      summary.push(`  ${name} ${version} -> ${next}\n`);
    }
    for (const field of DEPENDENCY_FIELDS) {
      for (const [dependency, specifier] of Object.entries(manifest[field] ?? {})) {
        const to = versions.get(dependency);
        const pin = typeof specifier === 'string' && /^workspace:([~^]?)(.+)$/.exec(specifier);
        if (!to || !pin || !stableVersion(pin[2])) {
          continue;
        }
        const after = `workspace:${pin[1]}${to}`;
        if (specifier !== after) {
          const importer = relative(root, directory).split(sep).join('/');
          pins.push({ importer, field, dependency, before: specifier, after });
          manifest[field][dependency] = after;
          changed = true;
        }
      }
    }
    if (changed) {
      writes.set(join(directory, 'package.json'), `${JSON.stringify(manifest, null, 2)}\n`);
    }
  }
  if (pins.length > 0) {
    const lockfile = join(root, 'pnpm-lock.yaml');
    const before = readFileSync(lockfile, 'utf8');
    const after = rewriteLockfile(before, pins);
    if (before !== after) {
      writes.set(lockfile, after);
    }
  }
  return { writes, summary };
}

export function runCli(
  args,
  {
    root = defaultRoot,
    spawn = spawnSync,
    stdout = (text) => process.stdout.write(text),
    stderr = (text) => process.stderr.write(text)
  } = {}
) {
  if (args.length === 1 && args[0] === '--help') {
    stdout(usage);
    return 0;
  }
  let choices;
  try {
    choices = parseBumps(args);
  } catch (error) {
    stderr(`${error.message}\n${usage}`);
    return 2;
  }
  try {
    const { writes, summary } = planRelease(root, choices);
    if (summary.length === 0) {
      stdout('No package versions changed.\n');
      return 0;
    }
    // Complete preflight (including changelogs and pins) before the first write.
    for (const [path, content] of writes) {
      writeFileSync(path, content);
    }
    const io = { root, stdout, stderr };
    runChecked(spawn, 'pnpm', ['generate'], io);
    withPackDirectory((directory) => runChecked(spawn, 'pnpm', packArguments(directory), io));
    stdout(`Prepared release:\n${summary.join('')}`);
    stdout('Next: review the diff, run pnpm generate:check, and commit the release changes manually.\n');
    return 0;
  } catch (error) {
    stderr(`${error.message}\n`);
    return 1;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = runCli(process.argv.slice(2));
}
