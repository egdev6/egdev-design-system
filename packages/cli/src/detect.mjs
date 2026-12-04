// Read-only detection (spec §5): package manager, framework, CSS mode and the vendored state.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join, relative, sep } from 'node:path';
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
 * The workspace root of an app that `init`, `upgrade` or `status` run in workspace mode (#705): the app has no
 * lockfile of its own, so a root above it keeps the lockfile and the `@egdev/*` overrides.
 * `reference` is the root relative to the project (`..`), as plan lines and findings name it; `prefix` is the
 * project below the root with `/` separators (`app`); the manifest and the workspace file are the root's, read
 * once and empty when absent.
 * @typedef {{
 *   root: string,
 *   reference: string,
 *   prefix: string,
 *   manifest: Record<string, unknown>,
 *   manifestText: string | null,
 *   workspaceText: string | null
 * }} Workspace
 */

/** The root files `init` and `upgrade` may write or restore, and the only ones (spec §9.3, #705). */
export const ROOT_FILES = /** @type {const} */ ([
  'package.json',
  'pnpm-workspace.yaml',
  'package-lock.json',
  'pnpm-lock.yaml'
]);

/**
 * A root file as plan lines, findings and refusals name it, relative to the project: `../pnpm-workspace.yaml`.
 * @param {Pick<Workspace, 'reference'>} workspace
 * @param {string} name
 */
export const rootLabel = ({ reference }, name) => `${reference}/${name}`;

/** @param {string} path */
function readIfPresent(path) {
  try {
    return readFileSync(path, 'utf8');
  } catch {
    return null;
  }
}

/**
 * The text of a scalar in a YAML sequence item or a flow sequence: a quoted string without its quotes, or a plain
 * scalar without its trailing comment.
 * @param {string} raw
 * @returns {string | null}
 */
function yamlScalar(raw) {
  const text = raw.trim();
  const mark = text[0];
  if (mark === "'" || mark === '"') {
    const end = text.indexOf(mark, 1);
    return end === -1 ? null : text.slice(1, end);
  }
  return text.replace(/(?:^|\s)#.*$/, '').trim();
}

/**
 * The patterns of the top-level `packages:` list of a `pnpm-workspace.yaml`, read as text (#705): a block sequence
 * (items at any indent, quoted or not, with trailing comments) or a one-line flow sequence. Anything else yields no
 * patterns, so such an app is not listed.
 * @param {string | null} text
 * @returns {string[]}
 */
export function workspacePackagePatterns(text) {
  const lines = (text ?? '').split(/\r?\n/);
  const start = lines.findIndex((line) => /^packages\s*:/.test(line));
  if (start === -1) {
    return [];
  }
  const inline = (lines[start] ?? '')
    .replace(/^packages\s*:/, '')
    .replace(/(?:^|\s)#.*$/, '')
    .trim();
  if (inline !== '') {
    const flow = inline.match(/^\[(.*)\]$/)?.[1];
    if (flow === undefined) {
      return [];
    }
    /** @type {string[]} */
    const items = [];
    let current = '';
    let quote = '';
    for (const character of flow) {
      if (quote) {
        quote = character === quote ? '' : quote;
      } else if (character === "'" || character === '"') {
        quote = character;
      } else if (character === ',') {
        items.push(current);
        current = '';
        continue;
      }
      current += character;
    }
    items.push(current);
    return items.flatMap((item) => {
      const value = yamlScalar(item);
      return value ? [value] : [];
    });
  }
  /** @type {string[]} */
  const patterns = [];
  for (const line of lines.slice(start + 1)) {
    if (/^\s*(?:#.*)?$/.test(line)) {
      continue;
    }
    const item = line.match(/^\s*-\s+(.*)$/)?.[1];
    if (item === undefined) {
      break;
    }
    const value = yamlScalar(item);
    if (value) {
      patterns.push(value);
    }
  }
  return patterns;
}

/**
 * The patterns of `workspaces` in a root `package.json` (#705): an array, or an object with a `packages` array.
 * @param {Record<string, unknown>} manifest
 * @returns {string[]}
 */
export function manifestWorkspacePatterns(manifest) {
  const { workspaces } = manifest;
  const list = Array.isArray(workspaces) ? workspaces : isRecord(workspaces) ? workspaces.packages : undefined;
  return Array.isArray(list) ? list.filter((item) => typeof item === 'string') : [];
}

/** @param {string} text */
const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * @param {readonly string[]} pattern
 * @param {readonly string[]} target
 * @returns {boolean}
 */
function matchSegments(pattern, target) {
  const [head, ...rest] = pattern;
  if (head === undefined) {
    return target.length === 0;
  }
  if (head === '**') {
    for (let skipped = 0; skipped <= target.length; skipped++) {
      if (matchSegments(rest, target.slice(skipped))) {
        return true;
      }
    }
    return false;
  }
  const segment = target[0];
  if (segment === undefined || /[?[\]{}()]/.test(head) || head.includes('**')) {
    return false;
  }
  const matches = head.includes('*')
    ? new RegExp(`^${head.split('*').map(escapeRegExp).join('.*')}$`).test(segment)
    : head === segment;
  return matches && matchSegments(rest, target.slice(1));
}

/**
 * Whether a workspace definition lists the package at `path` (#705): `path` is the project below the root with `/`
 * separators. Each pattern is trimmed, loses a leading `./` and a trailing `/`, and a leading `!` excludes. A segment
 * is literal, holds `*` (any characters within one segment) or is `**` (zero or more segments); a pattern using any
 * other glob syntax (`?`, `[…]`, `{…}`, `(…)`) never matches. Listed means some inclusion matches and no exclusion
 * does.
 * @param {readonly string[]} patterns
 * @param {string} path
 */
export function listsWorkspacePackage(patterns, path) {
  const target = path.split('/');
  let included = false;
  for (const raw of patterns) {
    const trimmed = raw.trim();
    const exclude = trimmed.startsWith('!');
    const pattern = (exclude ? trimmed.slice(1).trim() : trimmed).replace(/^\.\//, '').replace(/\/+$/, '');
    if (pattern === '' || !matchSegments(pattern.split('/'), target)) {
      continue;
    }
    if (exclude) {
      return false;
    }
    included = true;
  }
  return included;
}

/**
 * The `@egdev/*` specifiers a workspace root's override files hold, as they apply to the app at `prefix` (#604,
 * #705). pnpm writes `file:` paths relative to the root, in `pnpm-workspace.yaml` and `pnpm.overrides`; they are
 * rebased to the app. npm resolves a root override's relative path from the app folder, not from the root (real npm
 * 11.19.1, #705 step 0), so its `overrides` are written like the app's own specifiers and read as they are.
 * `source` is the file as the project names it (`../pnpm-workspace.yaml`); `written` keeps the text as it stands.
 * @param {{
 *   manifest: Record<string, unknown>,
 *   workspaceText: string | null,
 *   prefix: string,
 *   packageManager: PackageManager | null,
 *   label: (name: string) => string
 * }} input
 * @returns {Specifier[]}
 */
export function rootSpecifiers({ manifest, workspaceText, prefix, packageManager, label }) {
  const overrides = { overrides: manifest.overrides, pnpm: { overrides: field(manifest, 'pnpm').overrides } };
  return collectSpecifiers(overrides, workspaceText).map((item) => {
    const asWritten = packageManager === 'npm' && item.source === 'package.json' && item.field === 'overrides';
    return {
      ...item,
      spec: asWritten ? item.spec : rebaseSpec(item.spec, prefix),
      source: label(item.source),
      written: item.spec
    };
  });
}

/**
 * The root of an app that runs in a workspace, or null when `project` is its own root (#705): a root above it
 * exists and the app has no lockfile of its own. Reads only the root's `package.json` and `pnpm-workspace.yaml`.
 * @param {string} project
 * @returns {{ workspace: Workspace } | { workspace: null } | { error: string }}
 */
function workspaceAround(project) {
  const root = findWorkspaceRoot(project);
  if (
    root === project ||
    existsSync(join(project, 'package-lock.json')) ||
    existsSync(join(project, 'pnpm-lock.yaml'))
  ) {
    return { workspace: null };
  }
  const reference = toPosix(relative(project, root));
  const manifestText = readIfPresent(join(root, 'package.json'));
  /** @type {unknown} */
  let manifest = {};
  if (manifestText !== null) {
    try {
      manifest = JSON.parse(manifestText);
    } catch {
      return { error: `Cannot read ${reference}/package.json: invalid JSON.` };
    }
    if (!isRecord(manifest)) {
      return { error: `Cannot read ${reference}/package.json: expected a JSON object.` };
    }
  }
  return {
    workspace: {
      root,
      reference,
      prefix: toPosix(relative(root, project)),
      manifest: isRecord(manifest) ? manifest : {},
      manifestText,
      workspaceText: readIfPresent(join(root, 'pnpm-workspace.yaml'))
    }
  };
}

/**
 * The package manager and, for an app in a workspace, its root, for `init` and `upgrade` (#705, spec §5.1 rule 6).
 * Workspace mode needs a root above the app, no lockfile of the app's own, and the app listed in the root's
 * workspace packages (`packages` of `pnpm-workspace.yaml` for pnpm, `workspaces` of `package.json` for npm); every
 * other app keeps the detection of `detectPackageManager`. A refusal is an `error` for the caller to report.
 * @param {string} project an absolute path
 * @param {string} argument the project as the user passed it
 * @param {Record<string, unknown>} manifest
 * @returns {{ packageManager: PackageManager, workspace: Workspace | null } | { packageManager: null, error: string }}
 */
export function detectContext(project, argument, manifest) {
  const around = workspaceAround(project);
  if ('error' in around) {
    return { packageManager: null, error: around.error };
  }
  const { workspace } = around;
  if (workspace === null) {
    const own = detectPackageManager(project, manifest);
    return own.packageManager
      ? { packageManager: own.packageManager, workspace: null }
      : { packageManager: null, error: own.error ?? 'Cannot detect the package manager.' };
  }
  const detected = detectWorkspacePackageManager(project, manifest, {
    root: workspace.root,
    manifest: workspace.manifest
  });
  const { packageManager } = detected;
  if (!packageManager) {
    return { packageManager: null, error: detected.error ?? 'Cannot detect the package manager.' };
  }
  const npm = existsSync(join(workspace.root, 'package-lock.json'));
  const pnpm = existsSync(join(workspace.root, 'pnpm-lock.yaml'));
  if (npm && pnpm) {
    return { packageManager: null, error: 'Both package-lock.json and pnpm-lock.yaml exist; remove one.' };
  }
  const other = packageManager === 'npm' ? 'pnpm-lock.yaml' : 'package-lock.json';
  if (packageManager === 'npm' ? pnpm : npm) {
    return {
      packageManager: null,
      error: `The workspace root has ${other}, not the lockfile of ${packageManager}: use one package manager for ${argument} and its root.`
    };
  }
  const patterns =
    packageManager === 'pnpm'
      ? workspacePackagePatterns(workspace.workspaceText)
      : manifestWorkspacePatterns(workspace.manifest);
  if (!listsWorkspacePackage(patterns, workspace.prefix)) {
    return {
      packageManager: null,
      error: `${argument} is not listed in the workspace packages of ${workspace.reference}: add it to pnpm-workspace.yaml packages (pnpm) or package.json workspaces (npm).`
    };
  }
  return { packageManager, workspace };
}

/**
 * The same for `status`, which only reads (#705): the root's package manager instead of `null` when the app has no
 * signal of its own, and the root for the header; nothing is refused here.
 * @param {string} project an absolute path
 * @param {Record<string, unknown>} manifest
 * @returns {{ packageManager: PackageManager | null, workspace: Workspace | null }}
 */
export function detectStatusContext(project, manifest) {
  const around = workspaceAround(project);
  if ('error' in around || around.workspace === null) {
    return { packageManager: detectPackageManager(project, manifest).packageManager, workspace: null };
  }
  const { workspace } = around;
  return {
    packageManager: detectWorkspacePackageManager(project, manifest, {
      root: workspace.root,
      manifest: workspace.manifest
    }).packageManager,
    workspace
  };
}

/**
 * Every `@egdev/*` specifier an app answers for: its own files and, in a workspace, the root's overrides as they
 * stand on disk now (`rootSpecifiers`). The caller passes the root's files itself when it plans changes.
 * @param {string} project
 * @param {Record<string, unknown>} manifest
 * @param {Workspace | null} workspace
 * @param {PackageManager | null} packageManager
 * @returns {Specifier[]}
 */
export function appSpecifiers(project, manifest, workspace, packageManager) {
  const specs = collectSpecifiers(manifest, readIfPresent(join(project, 'pnpm-workspace.yaml')));
  if (workspace === null) {
    return specs;
  }
  const rootText = readIfPresent(join(workspace.root, 'package.json'));
  /** @type {unknown} */
  let rootManifest = {};
  try {
    rootManifest = rootText === null ? {} : JSON.parse(rootText);
  } catch {
    rootManifest = {};
  }
  return [
    ...specs,
    ...rootSpecifiers({
      manifest: isRecord(rootManifest) ? rootManifest : {},
      workspaceText: readIfPresent(join(workspace.root, 'pnpm-workspace.yaml')),
      prefix: workspace.prefix,
      packageManager,
      label: (name) => rootLabel(workspace, name)
    })
  ];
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

/** The names lefthook reads its configuration from, in the order one folder's definition is named (#704). */
const LEFTHOOK_FILES = ['lefthook.yml', 'lefthook.yaml', '.lefthook.yml', '.lefthook.yaml'];

/** @param {string} line */
const withoutComment = (line) => line.replace(/(?:^|\s)#.*/, '');
/** @param {string} line */
const mentionsDoctor = (line) => withoutComment(line).includes('ds:doctor');

/**
 * The lines of the top-level `pre-push:` block of a lefthook file, read as text: the key line, with whatever follows
 * it (a flow mapping), and the indented lines below it up to the next unindented key (#704).
 * @param {string} text
 * @returns {string[]}
 */
function lefthookPrePushLines(text) {
  const lines = text.split(/\r?\n/);
  const key = /^["']?pre-push["']?\s*:/;
  const start = lines.findIndex((line) => key.test(line));
  if (start === -1) {
    return [];
  }
  const block = [(lines[start] ?? '').replace(key, '')];
  for (const line of lines.slice(start + 1)) {
    if (/^\s*(?:#.*)?$/.test(line)) {
      continue;
    }
    if (!/^\s/.test(line)) {
      break;
    }
    block.push(line);
  }
  return block;
}

/** @param {string} path */
function readJsonRecord(path) {
  const text = readIfPresent(path);
  try {
    const parsed = text === null ? null : JSON.parse(text);
    return isRecord(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/** @param {string} path */
function isFolder(path) {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
}

/** @param {string} path */
function isRegularFile(path) {
  try {
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

/**
 * The pre-push hook definitions of one folder (#704, read only): a lefthook file, a `.husky/` folder (its
 * `pre-push` file, which may not exist yet) and the simple-git-hooks configuration, in that order. `file` is
 * relative to the folder; `covered` says whether the definition runs `ds:doctor` outside a comment. An unreadable
 * file is a definition that mentions nothing.
 * @param {string} directory
 * @returns {{ manager: 'lefthook' | 'husky' | 'simple-git-hooks', file: string, covered: boolean }[]}
 */
function hookDefinitions(directory) {
  /** @type {{ manager: 'lefthook' | 'husky' | 'simple-git-hooks', file: string, covered: boolean }[]} */
  const definitions = [];
  for (const file of LEFTHOOK_FILES.filter((name) => isRegularFile(join(directory, name)))) {
    const text = readIfPresent(join(directory, file));
    definitions.push({
      manager: 'lefthook',
      file,
      covered: text !== null && lefthookPrePushLines(text).some(mentionsDoctor)
    });
  }
  if (isFolder(join(directory, '.husky'))) {
    const text = readIfPresent(join(directory, '.husky', 'pre-push'));
    definitions.push({
      manager: 'husky',
      file: '.husky/pre-push',
      covered: text?.split(/\r?\n/).some(mentionsDoctor) ?? false
    });
  }
  /** @param {Record<string, unknown>} hooks */
  const prePush = (hooks) => typeof hooks['pre-push'] === 'string' && hooks['pre-push'].includes('ds:doctor');
  const standalone = readJsonRecord(join(directory, '.simple-git-hooks.json'));
  if (standalone) {
    definitions.push({ manager: 'simple-git-hooks', file: '.simple-git-hooks.json', covered: prePush(standalone) });
  }
  const embedded = readJsonRecord(join(directory, 'package.json'))?.['simple-git-hooks'];
  if (isRecord(embedded)) {
    definitions.push({ manager: 'simple-git-hooks', file: 'package.json', covered: prePush(embedded) });
  }
  return definitions;
}

/**
 * The folders a pre-push hook is looked for in (#704): `project` up to its repository root, both included, or
 * `project` alone without one. This is the range the guides use, and a workspace root lies inside it.
 * @param {string} project an absolute path
 */
function hookDirectories(project) {
  const root = findRepoRoot(project) ?? project;
  /** @type {string[]} */
  const directories = [];
  for (let directory = project; ; directory = dirname(directory)) {
    directories.push(directory);
    if (directory === root || dirname(directory) === directory) {
      return directories;
    }
  }
}

/**
 * The hook manager `init` and `upgrade` name in their pre-push step (#704, amendment
 * odd/tasks/tooling-702-705.md S3): the first definition in the nearest folder, from `project` up to its repository
 * root, that has one, in the order lefthook, husky, simple-git-hooks. `path` is the file to edit, relative to
 * `project` with `/` separators. Read only: no hook is installed and no process runs (spec §9.1, §9.2). Other lefthook
 * extensions and JavaScript simple-git-hooks configs are not detected.
 * @param {string} project an absolute path
 * @returns {{ name: 'lefthook' | 'husky' | 'simple-git-hooks', path: string } | null}
 */
export function detectHookManager(project) {
  for (const directory of hookDirectories(project)) {
    const [first] = hookDefinitions(directory);
    if (first) {
      return { name: first.manager, path: toPosix(relative(project, join(directory, first.file))) };
    }
  }
  return null;
}

/**
 * Whether a pre-push hook of any manager in range already runs `ds:doctor` (#704): its definition mentions it outside
 * a comment, in the `pre-push` hook only (`pre-push:` of a lefthook file, `.husky/pre-push`, the `pre-push` entry of
 * simple-git-hooks). Every definition counts, not only the nearest. A script a hook calls is not read.
 * @param {string} project an absolute path
 */
export function hookRunsDoctor(project) {
  return hookDirectories(project).some((directory) => hookDefinitions(directory).some(({ covered }) => covered));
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
