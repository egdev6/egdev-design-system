// Output formats (spec §4): text for humans, one versioned JSON document for the skill.

/** @typedef {import('./doctor.mjs').DoctorReport} DoctorReport */
/** @typedef {import('./doctor.mjs').Finding} Finding */
/** @typedef {{ dir: string, commit: string } | null} ReleaseSummary */

/**
 * `DS012 error package-lock.json: Integrity mismatch: …`, or without a location `DS014 skipped …`.
 * @param {Finding} finding
 */
export function formatFinding({ code, severity, message, file, line }) {
  const location = file ? `${file}${line ? `:${line}` : ''}: ` : '';
  return `${code} ${severity} ${location}${message}`;
}

/**
 * @param {number} count
 * @param {string} noun
 */
const plural = (count, noun) => `${count} ${noun}${count === 1 ? '' : 's'}`;

/** @param {readonly Finding[]} findings */
export const hasErrors = (findings) => findings.some((finding) => finding.severity === 'error');

/**
 * @param {{ project: string, report: DoctorReport }} input
 * @returns {string}
 */
export function formatDoctorText({ project, report }) {
  const { packageManager, framework, cssMode, workspaceRoot, findings } = report;
  /** @param {import('./doctor.mjs').Severity} severity */
  const count = (severity) => findings.filter((finding) => finding.severity === severity).length;
  // A workspace app names its root: `(pnpm workspace: .., next, tailwind)` (#604).
  const manager = `${packageManager ?? 'unknown'}${workspaceRoot === undefined ? '' : ` workspace: ${workspaceRoot}`}`;
  return [
    `egdev-ds doctor ${project} (${manager}, ${framework ?? 'unknown'}, ${cssMode ?? 'unknown'})`,
    ...findings.map(formatFinding),
    `${plural(count('error'), 'error')}, ${plural(count('warning'), 'warning')}, ${count('skipped')} skipped.`,
    ''
  ].join('\n');
}

/**
 * @param {{ project: string, report: DoctorReport, release: ReleaseSummary }} input
 * @returns {string}
 */
export function formatDoctorJson({ project, report, release }) {
  const document = {
    schemaVersion: 1,
    command: 'doctor',
    project,
    packageManager: report.packageManager,
    ...(report.workspaceRoot === undefined ? {} : { workspaceRoot: report.workspaceRoot }),
    framework: report.framework,
    cssMode: report.cssMode,
    release,
    actions: [],
    findings: report.findings,
    result: hasErrors(report.findings) ? 'failed' : 'current'
  };
  return `${JSON.stringify(document, null, 2)}\n`;
}

/** @typedef {import('./status.mjs').StatusReport} StatusReport */

/**
 * `status` text (#486): the header, `Vendored at <commit7>:`, one aligned line per package with its
 * full specifier, then the release line (or the skipped note without `--from`).
 * @param {{ project: string, report: StatusReport, release: ReleaseSummary }} input
 * @returns {string}
 */
export function formatStatusText({ project, report, release }) {
  const { packageManager, framework, cssMode, commit, packages, workspaceRoot } = report;
  // An app in a workspace names its root, as doctor does: `(pnpm workspace: .., vite, native)` (#705).
  const manager = `${packageManager ?? 'unknown'}${workspaceRoot === undefined ? '' : ` workspace: ${workspaceRoot}`}`;
  const width = Math.max(...packages.map(({ name }) => name.length));
  const versionWidth = Math.max(...packages.map(({ version }) => version.length));
  const releaseLine = release
    ? `Release at ${release.commit.slice(0, 7)} (${release.dir}): ${report.upgradeAvailable ? 'upgrade available' : 'up to date'}.`
    : 'Release check skipped: pass --from <dir>.';
  return [
    `egdev-ds status ${project} (${manager}, ${framework ?? 'unknown'}, ${cssMode})`,
    `Vendored at ${commit}:`,
    ...packages.map(
      ({ name, version, file, style }) => `  ${name.padEnd(width)}  ${version.padEnd(versionWidth)}  ${style}${file}`
    ),
    releaseLine,
    ''
  ].join('\n');
}

/**
 * `status --json` (#486): one versioned document with the same header fields as the other commands.
 * @param {{ project: string, report: StatusReport, release: ReleaseSummary }} input
 * @returns {string}
 */
export function formatStatusJson({ project, report, release }) {
  const document = {
    schemaVersion: 1,
    command: 'status',
    project,
    packageManager: report.packageManager,
    ...(report.workspaceRoot === undefined ? {} : { workspaceRoot: report.workspaceRoot }),
    framework: report.framework,
    cssMode: report.cssMode,
    release,
    commit: report.commit,
    packages: report.packages,
    upgradeAvailable: report.upgradeAvailable
  };
  return `${JSON.stringify(document, null, 2)}\n`;
}

/** @typedef {import('./manifest.mjs').Action} Action */
/**
 * `framework` is null only for upgrade, which does not need it. `workspaceRoot` is the workspace root relative to
 * the project (`..`), present only when the app runs in workspace mode (#705).
 * @typedef {{
 *   command: 'init' | 'upgrade',
 *   project: string,
 *   packageManager: 'npm' | 'pnpm',
 *   workspaceRoot?: string,
 *   framework: 'next' | 'vite' | null,
 *   cssMode: 'tailwind' | 'native',
 *   release: { dir: string, commit: string }
 * }} PlanHeader
 */
/** @typedef {{ name: string, from: string | null, to: string, notes: string | null }} ChangelogEntry */

/**
 * `egdev-ds init apps/hub (npm, vite, native) from ../egdev-design-system/release at e712915`.
 * @param {PlanHeader} header
 */
export const formatHeader = ({ command, project, packageManager, workspaceRoot, framework, cssMode, release }) =>
  `egdev-ds ${command} ${project} (${packageManager}${workspaceRoot === undefined ? '' : ` workspace: ${workspaceRoot}`}, ${framework ?? 'unknown'}, ${cssMode}) from ${release.dir} at ${release.commit.slice(0, 7)}`;

/**
 * One plan line: the verb padded to eight columns, the project-relative path, then the detail.
 * Text shortens a copy's sha256; JSON keeps all 64 characters.
 * @param {Action} action
 */
export function formatAction({ verb, path, detail }) {
  const shown = verb === 'copy' ? detail.replace(/^(sha256 [0-9a-f]{12})[0-9a-f]{52}$/, '$1…') : detail;
  return `  ${verb.padEnd(8)}${path}${shown ? `  ${shown}` : ''}`;
}

/**
 * Upgrade adds `changelog`: one entry per upgraded package, with the markdown sections between the
 * installed and the new version (`''` when the version is unchanged, null without a CHANGELOG.md).
 * @param {{
 *   header: PlanHeader,
 *   actions: readonly Action[],
 *   result: 'planned' | 'applied' | 'current' | 'failed',
 *   changelog?: readonly ChangelogEntry[]
 * }} input
 * @returns {string}
 */
export function formatPlanJson({ header, actions, result, changelog }) {
  const document = {
    schemaVersion: 1,
    command: header.command,
    project: header.project,
    packageManager: header.packageManager,
    ...(header.workspaceRoot === undefined ? {} : { workspaceRoot: header.workspaceRoot }),
    framework: header.framework,
    cssMode: header.cssMode,
    release: header.release,
    actions,
    ...(changelog ? { changelog } : {}),
    findings: [],
    result
  };
  return `${JSON.stringify(document, null, 2)}\n`;
}
