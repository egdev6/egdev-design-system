#!/usr/bin/env node
import { existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import { renderSystemMd, surfaces } from './render-system-md.mjs';

const USAGE = 'Usage: egdev-system-md --write|--check [--file <path>] [--commit <sha>] [--surface web|app]';
const COMMIT = /^[0-9a-f]{7,40}$/;
// A `file:` specifier named like the tarballs `egdev-ds` vendors: `egdev-system-<version>-<commit>.tgz`.
const VENDORED_SYSTEM = /^file:(?:.*\/)?egdev-system-\d+\.\d+\.\d+[^-/]*-([0-9a-f]{7,40})\.tgz$/;
// The first line of design/system.md that `egdev-ds doctor` reads (DS051).
const header = (commit, surface) =>
  `<!-- Generated from EGDEV design system ${commit}; regenerate: \`egdev-system-md --write${surface ? ` --surface ${surface}` : ''}\`. -->`;

function statIfPresent(path) {
  try {
    return lstatSync(path);
  } catch (error) {
    if (error.code === 'ENOENT') {
      return null;
    }
    throw error;
  }
}

// `--write|--check`, then optional flag/value pairs at most once each, in any order.
function parseArgs(args) {
  if (!['--write', '--check'].includes(args[0]) || args.length % 2 === 0) {
    throw new Error(USAGE);
  }
  const values = new Map();
  for (let index = 1; index < args.length; index += 2) {
    const name = args[index];
    const value = args[index + 1];
    if (!['--file', '--commit', '--surface'].includes(name) || values.has(name) || !value) {
      throw new Error(USAGE);
    }
    values.set(name, value);
  }
  const commit = values.get('--commit');
  const surface = values.get('--surface');
  if ((commit !== undefined && !COMMIT.test(commit)) || (surface !== undefined && !surfaces.includes(surface))) {
    throw new Error(USAGE);
  }
  return { mode: args[0], file: values.get('--file'), commit, surface };
}

// The commit in the vendored `@egdev/system` tarball name that `<cwd>/package.json` lists, or null.
// A missing, unreadable or unexpected package.json is not an error: there is just no commit.
function vendoredCommit(cwd) {
  let manifest;
  try {
    manifest = JSON.parse(readFileSync(resolve(cwd, 'package.json'), 'utf8'));
  } catch {
    return null;
  }
  for (const field of ['dependencies', 'devDependencies']) {
    const spec = manifest?.[field]?.['@egdev/system'];
    const commit = typeof spec === 'string' ? VENDORED_SYSTEM.exec(spec)?.[1] : undefined;
    if (commit) {
      return commit;
    }
  }
  return null;
}

try {
  const { mode, file, commit: override, surface } = parseArgs(process.argv.slice(2));
  const root = resolve(process.cwd(), 'design');
  const target = resolve(process.cwd(), file ?? 'design/system.md');
  const rel = relative(root, target);
  if (!rel || rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel)) {
    throw new Error(`Unsafe target: ${target}`);
  }
  let current = root;
  for (const part of ['', ...rel.split(sep)]) {
    if (part) {
      current = resolve(current, part);
    }
    const stat = statIfPresent(current);
    if (
      stat &&
      (stat.isSymbolicLink() || (current === target ? !stat.isFile() || stat.nlink !== 1 : !stat.isDirectory()))
    ) {
      throw new Error(`Unsafe target: ${target}`);
    }
  }
  if (existsSync(root) && realpathSync(root) !== root) {
    throw new Error(`Unsafe target: ${target}`);
  }
  const artifact = JSON.parse(readFileSync(new URL('../design-system.json', import.meta.url), 'utf8'));
  const commit = override ?? vendoredCommit(process.cwd());
  const reference = renderSystemMd(artifact, surface);
  const output = commit ? `${header(commit, surface)}\n\n${reference}` : reference;
  if (mode === '--check') {
    if (!existsSync(target) || readFileSync(target, 'utf8') !== output) {
      throw new Error(`Stale: ${target}; run --write.`);
    }
  } else {
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, output);
    console.log(`${target}: ${(artifact.packages ?? []).map((p) => `${p.name}@${p.version}`).join(', ')}`);
    if (!commit) {
      console.error(
        `egdev-system-md: no vendored @egdev/system commit found; wrote ${target} without the DS051 header (pass --commit <sha>).`
      );
    }
  }
} catch (error) {
  console.error(String(error.message).replaceAll('\n', ' '));
  process.exitCode = 1;
}
