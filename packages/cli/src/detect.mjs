// Read-only detection (spec §5): package manager, framework, CSS mode and the vendored state.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, join, sep } from 'node:path';
import { isRecord } from './release.mjs';

/** @typedef {'npm' | 'pnpm'} PackageManager */
/** @typedef {'next' | 'vite'} Framework */
/**
 * `source` is the file the specifier is written in: `package.json` or `pnpm-workspace.yaml` of the project,
 * or, for a workspace root's overrides, its project-relative path (`../pnpm-workspace.yaml`, #604). `written`
 * is the text as it stands in that file when it was rebased to the project (`rebaseSpec`).
 * @typedef {{
 *   name: string,
 *   spec: string,
 *   source: string,
 *   field: string,
 *   written?: string
 * }} Specifier
 */

/** Every package of the release set, including the CLI itself (Q7). */
export const PACKAGES = /** @type {const} */ (['tokens', 'ui', 'system', 'mcp', 'cli']);
/** Retired package whose existing consumer files are no longer managed. */
export const LEGACY_EFFECTS = '@egdev/effects';
export const DEPENDENCY_FIELDS = ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies'];
/** A repository name, as `localRepo` in egdev-ds.json and `--local-repo` accept it (#485). */
export const REPO_NAME = /^[A-Za-z0-9._-]+$/;
const NAMES = new Set(PACKAGES.map((pkg) => `@egdev/${pkg}`));

/**
 * @param {Record<string, unknown>} manifest
 * @param {string} field
 * @returns {Record<string, unknown>}
 */
export function field(manifest, field) {
  const value = manifest[field];
  return isRecord(value) ? value : {};
}

/**
 * @param {Record<string, unknown>} manifest
 * @param {string} name
 */
export const declares = (manifest, name) => DEPENDENCY_FIELDS.some((key) => Object.hasOwn(field(manifest, key), name));

/** @param {string} path a path built with the platform separator */
export const toPosix = (path) => path.split(sep).join('/');

/**
 * Package manager (spec §5.1). `undetected` marks the one failure that is only a lack of signals (rule 4),
 * which a workspace root may still answer (`detectWorkspacePackageManager`).
 * @param {string} project
 * @param {Record<string, unknown>} manifest
 * @returns {{ packageManager: PackageManager | null, error?: string, undetected?: true }}
 */
export function detectPackageManager(project, manifest) {
  const npm = existsSync(join(project, 'package-lock.json'));
  const pnpm = existsSync(join(project, 'pnpm-lock.yaml'));
  if (npm && pnpm) {
    return { packageManager: null, error: 'Both package-lock.json and pnpm-lock.yaml exist; remove one.' };
  }
  if (npm) {
    return { packageManager: 'npm' };
  }
  if (pnpm) {
    return { packageManager: 'pnpm' };
  }
  /** @param {string} name */
  const unsupported = (name) => ({
    packageManager: null,
    error: `Unsupported package manager: ${name}; use pnpm or npm.`
  });
  if (existsSync(join(project, 'yarn.lock'))) {
    return unsupported('yarn');
  }
  if (existsSync(join(project, 'bun.lock')) || existsSync(join(project, 'bun.lockb'))) {
    return unsupported('bun');
  }
  const pinned = typeof manifest.packageManager === 'string' ? manifest.packageManager.split('@')[0] : undefined;
  if (pinned === 'npm' || pinned === 'pnpm') {
    return { packageManager: pinned };
  }
  if (pinned) {
    return unsupported(pinned);
  }
  return {
    packageManager: null,
    error: 'Cannot detect the package manager: add a lockfile or packageManager.',
    undetected: true
  };
}

/**
 * Whether `directory` roots a workspace (#604): it holds a `pnpm-workspace.yaml`, or a `package.json` whose
 * `workspaces` is an array of patterns (npm) or an object with a `packages` array (Yarn's form, also npm's).
 * @param {string} directory
 */
function isWorkspaceRoot(directory) {
  if (existsSync(join(directory, 'pnpm-workspace.yaml'))) {
    return true;
  }
  try {
    const manifest = JSON.parse(readFileSync(join(directory, 'package.json'), 'utf8'));
    const workspaces = isRecord(manifest) ? manifest.workspaces : undefined;
    return Array.isArray(workspaces) || (isRecord(workspaces) && Array.isArray(workspaces.packages));
  } catch {
    return false;
  }
}

/**
 * The workspace root of `project` (#604, odd/tasks/backlog-553-604-513.md S2): the nearest directory from
 * `project` upwards, `project` included, that roots a pnpm or npm workspace, never above the repository root (the
 * nearest `.git` ancestor; only `project` without one, as for design/system.md). It is `project` itself when
 * nothing roots a workspace, so a single-package app, including a one-package workspace (`packages: [.]`), is its
 * own root and behaves as before. Reads only those two file names and no git data (spec §9.1).
 * @param {string} project an absolute path
 * @returns {string} an absolute path
 */
export function findWorkspaceRoot(project) {
  const repository = findRepoRoot(project) ?? project;
  for (let directory = project; ; directory = dirname(directory)) {
    if (isWorkspaceRoot(directory)) {
      return directory;
    }
    if (directory === repository || dirname(directory) === directory) {
      return project;
    }
  }
}

/**
 * Package manager for doctor in a workspace (#604): the app's own signals first (§5.1), and only when it has none,
 * those of its workspace root, where a workspace keeps its lockfile and `packageManager` pin. An ambiguous or
 * unsupported signal of the app is reported as it is.
 * @param {string} project
 * @param {Record<string, unknown>} manifest
 * @param {{ root: string, manifest: Record<string, unknown> }} workspace
 * @returns {{ packageManager: PackageManager | null, error?: string }}
 */
export function detectWorkspacePackageManager(project, manifest, workspace) {
  const own = detectPackageManager(project, manifest);
  return own.undetected && workspace.root !== project ? detectPackageManager(workspace.root, workspace.manifest) : own;
}

/**
 * Framework (spec §5.2).
 * @param {Record<string, unknown>} manifest
 * @returns {{ framework: Framework | null, error?: string }}
 */
export function detectFramework(manifest) {
  const next = declares(manifest, 'next');
  const vite = declares(manifest, 'vite');
  if (next && vite) {
    return { framework: null, error: 'Cannot find the CSS entry: both next and vite are declared.' };
  }
  if (next) {
    return { framework: 'next' };
  }
  if (vite) {
    return { framework: 'vite' };
  }
  return { framework: null, error: 'Cannot find the CSS entry: declare next or vite.' };
}

/**
 * CSS mode for doctor: Tailwind when the app declares `tailwindcss` (spec §5.3).
 * @param {Record<string, unknown>} manifest
 * @returns {'tailwind' | 'native'}
 */
export const detectCssMode = (manifest) => (declares(manifest, 'tailwindcss') ? 'tailwind' : 'native');

/**
 * App-relative tarball path for `file:vendor/<name>` or `file:./vendor/<dir>/<name>`, else null.
 * @param {unknown} spec
 * @returns {string | null}
 */
export function safeVendorFile(spec) {
  const match =
    typeof spec === 'string' &&
    spec.match(/^file:(?:\.\/)?(vendor\/(?:[a-z0-9][a-z0-9-]*\/)?egdev-[a-z0-9][a-z0-9.+-]*\.tgz)$/);
  return match ? (match[1] ?? null) : null;
}

/** @param {string} spec */
export const isVendorPath = (spec) => /^file:(?:\.\/)?vendor\//.test(spec);

/**
 * A `file:` specifier or lock path written relative to a workspace root, as relative to the app at `prefix`
 * (#604): for the app at `app`, `file:./app/vendor/egdev/x.tgz` and `file:app/vendor/egdev/x.tgz` are
 * `file:./vendor/egdev/x.tgz`. Anything else, such as a registry range, a `$` reference or a path outside the app,
 * comes back as it is; without a prefix the text is already the app's.
 * @param {string} spec
 * @param {string} prefix the app path below the root with `/` separators, or ''
 */
export function rebaseSpec(spec, prefix) {
  const path = prefix === '' ? undefined : spec.match(/^file:(?:\.\/)?(.*)$/s)?.[1];
  return path?.startsWith(`${prefix}/`) ? `file:./${path.slice(prefix.length + 1)}` : spec;
}

/**
 * The inverse of `rebaseSpec`, for a message that names what to write in a root file: the app's
 * `file:./vendor/egdev/x.tgz` is `file:./app/vendor/egdev/x.tgz` for the app at `app`.
 * @param {string} spec
 * @param {string} prefix
 */
export function rootRelativeSpec(spec, prefix) {
  const path = prefix === '' ? undefined : spec.match(/^file:(?:\.\/)?(.*)$/s)?.[1];
  return path === undefined ? spec : `file:./${prefix}/${path}`;
}

/**
 * The 7-40 hex DS commit in `egdev-<pkg>-<version>-<commit>.tgz`, or null for legacy names.
 * @param {string} file
 */
export function commitOf(file) {
  return (
    basename(file)
      .match(/^egdev-[a-z]+-\d+\.\d+\.\d+[^-]*-([a-f\d]{7,40})\.tgz$/i)?.[1]
      ?.toLowerCase() ?? null
  );
}

/**
 * Override values, not parent selectors such as `{ "other": { ... } }` (npm and `pnpm.overrides`).
 * @param {unknown} value
 * @returns {{ name: string, spec: string }[]}
 */
export function overrideEntries(value) {
  /** @type {{ name: string, spec: string }[]} */
  const entries = [];
  /** @param {unknown} object */
  const visit = (object) => {
    if (!isRecord(object)) {
      return;
    }
    for (const [key, current] of Object.entries(object)) {
      const name = [...NAMES].find((item) => key === item || key.startsWith(`${item}@`));
      if (name && typeof current === 'string') {
        entries.push({ name, spec: current });
      }
      if (name && isRecord(current) && typeof current['.'] === 'string') {
        entries.push({ name, spec: current['.'] });
      }
      visit(current);
    }
  };
  visit(value);
  return entries;
}

/**
 * `@egdev/*` entries of the top-level `overrides:` block of `pnpm-workspace.yaml`, read as text.
 * @param {string | null} text
 * @returns {{ name: string, spec: string }[]}
 */
export function workspaceOverrides(text) {
  if (!text) {
    return [];
  }
  /** @type {{ name: string, spec: string }[]} */
  const entries = [];
  let inside = false;
  for (const line of text.split(/\r?\n/)) {
    if (/^overrides:\s*(?:#.*)?$/.test(line)) {
      inside = true;
      continue;
    }
    if (!inside || /^\s*(?:#.*)?$/.test(line)) {
      continue;
    }
    if (!/^\s/.test(line)) {
      inside = false;
      continue;
    }
    const match = line.match(/^\s+(['"]?)(@egdev\/[a-z]+)\1\s*:\s*(['"]?)([^'"#]*?)\3\s*(?:#.*)?$/);
    if (match?.[2] && NAMES.has(match[2])) {
      entries.push({ name: match[2], spec: (match[4] ?? '').trim() });
    }
  }
  return entries;
}

/**
 * Every `@egdev/*` specifier: dependency fields, npm `overrides`, `pnpm.overrides` and the
 * `pnpm-workspace.yaml` `overrides:` block (spec §5.5). npm `$` references are not specifiers.
 * @param {Record<string, unknown>} manifest
 * @param {string | null} workspace
 * @returns {Specifier[]}
 */
export function collectSpecifiers(manifest, workspace) {
  /** @type {Specifier[]} */
  const specs = [];
  for (const key of DEPENDENCY_FIELDS) {
    for (const [name, spec] of Object.entries(field(manifest, key))) {
      if (NAMES.has(name) && typeof spec === 'string') {
        specs.push({ name, spec, source: 'package.json', field: key });
      }
    }
  }
  for (const { name, spec } of overrideEntries(manifest.overrides)) {
    specs.push({ name, spec, source: 'package.json', field: 'overrides' });
  }
  for (const { name, spec } of overrideEntries(field(manifest, 'pnpm').overrides)) {
    specs.push({ name, spec, source: 'package.json', field: 'pnpm.overrides' });
  }
  for (const { name, spec } of workspaceOverrides(workspace)) {
    specs.push({ name, spec, source: 'pnpm-workspace.yaml', field: 'overrides' });
  }
  return specs.filter(({ spec }) => !spec.startsWith('$'));
}

/**
 * CSS mode for init (spec §5.3): every signal must agree, otherwise the caller asks for `--css`.
 * `entry` is the detected CSS entry and its `@import` targets, or null when the CSS is imported
 * from the Vite entry module.
 * @param {Record<string, unknown>} manifest
 * @param {Framework} framework
 * @param {{ file: string, imports: readonly string[] } | null} entry
 * @returns {{ cssMode: 'tailwind' | 'native', error?: undefined } | { cssMode: null, error: string }}
 */
export function detectInitCssMode(manifest, framework, entry) {
  const plugin = framework === 'vite' ? '@tailwindcss/vite' : '@tailwindcss/postcss';
  const dependency = declares(manifest, 'tailwindcss');
  const hasPlugin = declares(manifest, plugin);
  const imported = entry ? entry.imports.includes('tailwindcss') : null;
  /** @param {string} reason */
  const ask = (reason) => ({
    cssMode: /** @type {null} */ (null),
    error: `Contradictory CSS signals: ${reason}; pass --css tailwind|native.`
  });
  if (dependency && !hasPlugin) {
    return ask(`tailwindcss without ${plugin}`);
  }
  if (!dependency && hasPlugin) {
    return ask(`${plugin} without tailwindcss`);
  }
  if (entry && !dependency && imported) {
    return ask(`${entry.file} imports tailwindcss, which is not a dependency`);
  }
  if (entry && dependency && !imported) {
    return ask(`${entry.file} has no @import "tailwindcss"`);
  }
  return { cssMode: dependency ? 'tailwind' : 'native' };
}

/**
 * The nearest ancestor of `project` (itself included) that holds a `.git` entry, a directory or a
 * worktree's `.git` file, or null (#485). Only the entry's existence is checked: no git command runs
 * and no `.git` data is read (spec §9.1).
 * @param {string} project an absolute path
 * @returns {string | null}
 */
export function findRepoRoot(project) {
  for (let directory = project; ; directory = dirname(directory)) {
    if (existsSync(join(directory, '.git'))) {
      return directory;
    }
    if (dirname(directory) === directory) {
      return null;
    }
  }
}

/**
 * Whether a GitHub Actions workflow already runs the doctor script (S4b, odd/tasks/backlog-553-604-513.md): a
 * `.yml` or `.yaml` file under `.github/workflows` of the app, its workspace root or its repository root, where
 * GitHub reads workflows, mentions `ds:doctor` outside a YAML comment. Unreadable folders and files count as no
 * mention. Read only (spec §9.3).
 * @param {string} project an absolute path
 */
export function workflowRunsDoctor(project) {
  const folders = new Set([project, findWorkspaceRoot(project), findRepoRoot(project)]);
  for (const folder of folders) {
    if (folder === null) {
      continue;
    }
    const workflows = join(folder, '.github', 'workflows');
    /** @type {string[]} */
    let names = [];
    try {
      names = readdirSync(workflows).filter((name) => /\.ya?ml$/i.test(name));
    } catch {
      continue;
    }
    for (const name of names) {
      try {
        const lines = readFileSync(join(workflows, name), 'utf8').split(/\r?\n/);
        if (lines.some((line) => line.replace(/(?:^|\s)#.*/, '').includes('ds:doctor'))) {
          return true;
        }
      } catch {
        // Not a readable file (a folder named like a workflow): it mentions nothing.
      }
    }
  }
  return false;
}

/**
 * The vendored state (spec §5.5) from every `@egdev/*` specifier: `unsafe` names the first unsafe
 * `file:vendor/` path, `commits` the sorted commits of the vendored files (`none` for legacy names),
 * and `foreign` whether any specifier is a registry range or a `workspace:`/`link:` path.
 * @param {readonly Specifier[]} specs
 * @returns {{ unsafe: Specifier | null, commits: string[], foreign: boolean }}
 */
export function vendorState(specs) {
  const unsafe = specs.find(({ spec }) => isVendorPath(spec) && !safeVendorFile(spec)) ?? null;
  const files = specs.map(({ spec }) => safeVendorFile(spec)).filter((file) => file !== null);
  return {
    unsafe,
    commits: [...new Set(files.map((file) => commitOf(file) ?? 'none'))].sort(),
    foreign: specs.some(({ spec }) => !isVendorPath(spec))
  };
}
