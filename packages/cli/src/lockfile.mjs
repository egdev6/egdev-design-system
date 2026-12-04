// Lockfile integrity checks (spec §8 DS010, DS012): every vendored lock entry must carry the
// tarball's sha512, and every vendored specifier must already be in the lockfile.
import { readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { isVendorPath, LEGACY_EFFECTS, rebaseSpec, safeVendorFile, toPosix } from './detect.mjs';
import { isRecord, sri } from './release.mjs';

/** @typedef {{ code: 'DS010' | 'DS012', message: string, file: string }} LockProblem */

/**
 * @param {string} project
 * @param {string} file
 * @returns {string | null}
 */
function digest(project, file) {
  try {
    return sri(readFileSync(join(project, file)));
  } catch {
    return null;
  }
}

/**
 * Integrity of each vendored lock entry and presence of each expected vendored file. With
 * `exclusive`, a vendored lock entry for a file outside `expected` is stale (upgrade, spec §7.8).
 * `root` is the folder that holds the lockfile when it is not `project`: a workspace root (#604), whose lock
 * paths are relative to it (`file:app/vendor/…` for the app at `app`). Only the entries below the app count, and
 * problems name the lockfile relative to `project` (`../pnpm-lock.yaml`).
 * @param {{
 *   project: string,
 *   packageManager: 'npm' | 'pnpm',
 *   expected: { name: string, file: string, spec: string }[],
 *   exclusive?: boolean,
 *   root?: string
 * }} input
 * @returns {LockProblem[]}
 */
export function checkLockfile({ project, packageManager, expected, exclusive = false, root = project }) {
  const lockName = packageManager === 'npm' ? 'package-lock.json' : 'pnpm-lock.yaml';
  const lockFile = toPosix(relative(project, join(root, lockName)));
  const prefix = toPosix(relative(root, project));
  const install = `${packageManager} install`;
  /** @type {string} */
  let text;
  try {
    text = readFileSync(join(root, lockName), 'utf8');
  } catch {
    return [{ code: 'DS012', message: `Missing lockfile: run ${install}.`, file: lockFile }];
  }
  /**
   * The app-relative `file:` form of a lock path, or null when it belongs to another workspace package.
   * @param {string} resolved
   */
  const local = (resolved) => {
    const rebased = rebaseSpec(resolved, prefix);
    return prefix === '' || rebased !== resolved ? rebased : null;
  };
  /** @type {{ name: string, resolved: string, path: string, integrity: unknown }[]} */
  const entries = [];
  if (packageManager === 'npm') {
    /** @type {unknown} */
    let lock;
    try {
      lock = JSON.parse(text);
    } catch {
      return [{ code: 'DS012', message: `Cannot read ${lockName}: invalid JSON.`, file: lockFile }];
    }
    const packages = isRecord(lock) && isRecord(lock.packages) ? lock.packages : {};
    for (const [key, entry] of Object.entries(packages)) {
      if (!isRecord(entry) || typeof entry.resolved !== 'string') {
        continue;
      }
      const path = local(entry.resolved);
      if (path !== null && isVendorPath(path)) {
        entries.push({
          name: key.replace(/^.*node_modules\//, ''),
          resolved: entry.resolved,
          path,
          integrity: entry.integrity
        });
      }
    }
  } else {
    for (const match of text.matchAll(/resolution: \{integrity: ([^,}\s]+), tarball: (file:[^}\s]+)\}/g)) {
      const resolved = match[2] ?? '';
      const path = local(resolved);
      if (path !== null && isVendorPath(path)) {
        const pkg = resolved.match(/egdev-([a-z]+)-[^/]*\.tgz$/)?.[1] ?? '?';
        entries.push({ name: `@egdev/${pkg}`, resolved, path, integrity: match[1] });
      }
    }
  }
  /** @type {LockProblem[]} */
  const problems = [];
  const locked = new Set();
  for (const { name, resolved, path, integrity } of entries) {
    if (name === LEGACY_EFFECTS) {
      continue;
    }
    const file = safeVendorFile(path);
    if (!file) {
      problems.push({ code: 'DS010', message: `Unsafe vendored path: ${name} (${resolved}).`, file: lockFile });
      continue;
    }
    locked.add(file);
    const actual = digest(project, file);
    // A missing tarball is DS011's finding; only present bytes are compared.
    if (actual !== null && actual !== integrity) {
      problems.push({ code: 'DS012', message: `Integrity mismatch: ${name} (${resolved}).`, file: lockFile });
    }
  }
  for (const { name, file, spec } of expected) {
    if (!locked.has(file)) {
      problems.push({
        code: 'DS012',
        message: `Not in the lockfile: ${name} (${spec}); run ${install}.`,
        file: lockFile
      });
    }
  }
  if (exclusive) {
    const wanted = new Set(expected.map(({ file }) => file));
    for (const { name, resolved, path } of entries) {
      if (name === LEGACY_EFFECTS) {
        continue;
      }
      const file = safeVendorFile(path);
      if (file && !wanted.has(file)) {
        problems.push({ code: 'DS012', message: `Stale lock entry: ${name} (${resolved}).`, file: lockFile });
      }
    }
  }
  return problems;
}

/** Lock entry fields npm copies from the packed manifest; rewritten with each replaced tarball. */
const METADATA = ['dependencies', 'optionalDependencies', 'peerDependencies', 'peerDependenciesMeta', 'bin', 'engines'];

/**
 * Rewrites the npm lock before installing (spec §6.7, §7.7), so npm cannot keep a stale integrity:
 * each vendored entry whose tarball is replaced gets the new `version`, `resolved`, `integrity` and
 * packed metadata, and the root entry's specifiers follow `package.json`. Other entries stay as they
 * are. Returns the new text and one line per rewritten entry, or an error for an unreadable lock.
 * `prefix` is the app path below the workspace root when the lock is the root's (#705): the app's own entry is then
 * `packages[prefix]` instead of `packages['']`, `resolved` paths are read relative to the root (`file:app/vendor/…`
 * for the app at `app`), only those below the app are offered to `replace`, and the new `resolved` is written back
 * root-relative. `replace` and `respec` keep working on app-relative paths.
 * @param {string} text
 * @param {(file: string) => { file: string, integrity: string, packed: Record<string, unknown> } | null} replace
 * @param {(spec: string) => string | null} respec
 * @param {string} [prefix]
 * @returns {{ text: string, changed: boolean, rewritten: { key: string, resolved: string }[], error?: undefined }
 *   | { text: null, changed: false, rewritten: [], error: string }}
 */
export function rewriteNpmLock(text, replace, respec, prefix = '') {
  /** @type {unknown} */
  let lock;
  try {
    lock = JSON.parse(text);
  } catch {
    return { text: null, changed: false, rewritten: [], error: 'Cannot read package-lock.json: invalid JSON.' };
  }
  const packages = isRecord(lock) && isRecord(lock.packages) ? lock.packages : {};
  /** @type {{ key: string, resolved: string }[]} */
  const rewritten = [];
  let changed = false;
  for (const [key, entry] of Object.entries(packages)) {
    if (!isRecord(entry)) {
      continue;
    }
    if (key === prefix) {
      for (const fieldName of ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies']) {
        const specs = entry[fieldName];
        for (const [name, spec] of Object.entries(isRecord(specs) ? specs : {})) {
          const next = name !== LEGACY_EFFECTS && typeof spec === 'string' ? respec(spec) : null;
          if (isRecord(specs) && next !== null) {
            specs[name] = next;
            changed = true;
          }
        }
      }
      continue;
    }
    if (key.replace(/^.*node_modules\//, '') === LEGACY_EFFECTS) {
      continue;
    }
    const rebased = typeof entry.resolved === 'string' ? rebaseSpec(entry.resolved, prefix) : null;
    const file = rebased !== null && (prefix === '' || rebased !== entry.resolved) ? safeVendorFile(rebased) : null;
    const replacement = file ? replace(file) : null;
    if (!replacement) {
      continue;
    }
    entry.version = replacement.packed.version;
    const resolved = `file:${prefix === '' ? '' : `${prefix}/`}${replacement.file}`;
    entry.resolved = resolved;
    entry.integrity = replacement.integrity;
    for (const fieldName of METADATA) {
      if (replacement.packed[fieldName] === undefined) {
        delete entry[fieldName];
      } else {
        entry[fieldName] = replacement.packed[fieldName];
      }
    }
    rewritten.push({ key, resolved });
  }
  return { text: `${JSON.stringify(lock, null, 2)}\n`, changed: changed || rewritten.length > 0, rewritten };
}
