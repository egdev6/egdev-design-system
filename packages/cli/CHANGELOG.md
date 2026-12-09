# Changelog

## Unreleased

### Added

- `egdev-ds status` and `upgrade` accept `--from gh:<tag>` to use a GitHub Release. The CLI
  downloads the set with `gh` and verifies every tarball against `release.json` before
  reporting or installing. Local release folders remain supported. (#755)

## 0.12.0

### Added

- `egdev-ds doctor` helps catch raw stacking values: DS053 warns on integer `z-index` literals
  of 10 or more in app CSS outside `themeDirectory`, including in `calc()`. Values within
  `var()`, including fallbacks, are exempt. Use `--z-index-*` tokens for shared layers; `0` to
  `9` and negative integers remain available for local stacking. The existing allowlist and
  exit rules still apply. New agent rules also name the stacking layers. (#708)

### Fixed

- New `egdev-ds init` agent instructions point to the `egdev-design-system` server in `.mcp.json`,
  so the same wording works when npm hoists `@egdev/mcp` to the workspace root. For a stdio
  fallback, run the configured `command` and `args` from the directory containing `.mcp.json`.
  Existing marked blocks are never rewritten; update an older block by hand if its fallback
  points below the app in an npm workspace. (#711)

## 0.11.0

### Added

- `egdev-ds init`, `upgrade` and `status` work for an app that is one package of a pnpm or npm
  workspace. The app must be listed in the workspace packages and have no lockfile of its own; an
  unlisted app is refused with exit 2 and nothing written. The vendored tarballs stay under the app
  (`<app>/vendor/egdev`) and the install runs from the workspace root, which updates the root
  lockfile. Outside the app they write only the root's `@egdev/*` overrides and lockfile: pnpm pins
  every selected package in `pnpm-workspace.yaml` with root-relative paths
  (`file:./app/vendor/egdev/…`), and npm gets one `overrides` entry in the root `package.json`, for
  `@egdev/system` when `mcp` is selected, written like the app's own dependency
  (`file:./vendor/egdev/…`). `packageManager` and `strictPeerDependencies` are never written to the
  root and nothing outside the app is deleted. The `.mcp.json` server path follows where the
  manager installs `@egdev/mcp`: pnpm links it below the app (`node_modules/@egdev/mcp/dist/index.js`),
  while npm hoists it to the root, so there the entry is `../node_modules/@egdev/mcp/dist/index.js`
  and `doctor` reports no DS050. The plan, `--dry-run` and `--json` show root files as
  `../…` paths and name the root, and `--json` adds `workspaceRoot`; `--dry-run` writes nothing, the
  root included. One vendored set serves the whole workspace: a second app that vendors its own
  tarballs is refused as a conflict. Single-package apps and apps with a lockfile of their own
  behave exactly as before. (#705)
- `egdev-ds doctor` reports hand-written values in app CSS as DS053 (warning), where `@egdev/tokens`
  ships a token family: colors, `font-size`, `font-weight` and `px` or `rem` lengths in `padding`,
  `margin`, `gap` and `border-radius`. It scans CSS under `sourceDirectory` outside `themeDirectory`
  and `exclude`; `0` and `±1px`, system colors, `@font-face`, `@property`, `@page`, `@counter-style`,
  `@theme`, `@media print` and everything inside `var()` are exempt. A finding resolves by using the
  token or by a guard allowlist entry tied to an issue, like the other guard checks, and never
  changes an exit code. `z-index` is not scanned until a layer scale exists, tracked in #708. The agent block
  `init` writes for new apps now names DS053 and the `find_capability` and `draft_consumer_request`
  MCP tools; existing blocks are untouched. (#703)
- `egdev-ds init` and `upgrade` print one more next step that recommends running
  `ds:doctor --fail-on-pending` in the app's `pre-push` hook as well as in CI, worded for the hook
  manager they find (lefthook, husky or simple-git-hooks; otherwise a generic line). `upgrade` leaves
  it out when a `pre-push` hook in range already mentions `ds:doctor`. The CLI never writes a hook
  file, installs a hook or runs git; the install guide has the snippets under "Run the doctor before
  every push". (#704)

### Fixed

- `egdev-ds doctor` accepted a root `overrides` value for an npm workspace written relative to the
  root (`file:./app/vendor/egdev/…`), a form npm cannot install: it resolves a root override path
  from the app folder and fails with ENOENT. DS010 now reports that form together with the one to
  write, the app's own specifier (`file:./vendor/egdev/…`), and DS016 suggests it for a missing
  override. Refs #604, #705.

### Upgrade notes

- DS053 is a warning only: `ds:doctor` still exits 0 and no flag changes that. Expect findings on
  the first run, because nothing checked these values before. A test run over Quorb's
  `src/styles.css`, which sits outside its `themeDirectory`, reported 268. Fix each finding with the
  matching token, or add an allowlist entry tied to an issue.
- An npm workspace that already holds a root `overrides` entry written relative to the root now
  fails `doctor` with DS010; rewrite it in the app-relative form the message shows.
- `init` and `upgrade` no longer stop with the DS002 message for an app that has no lockfile or
  `packageManager` of its own inside a workspace. When the app is listed in the workspace packages
  they run in workspace mode; when it is not, they stop with exit 2 and name the workspace root.
- In an npm workspace app, the fallback command in the agent block `init` writes points below the
  app, where npm does not install `@egdev/mcp`; use the server path in `.mcp.json`. Tracked in #711.

## 0.10.0

### Fixed

- `egdev-ds doctor` works for an app that is one package of a pnpm or npm workspace. It reported
  DS002 (`Cannot detect the package manager`) and DS015 (`@egdev/tokens resolves outside the
  project`) even when the design system was vendored and resolved correctly. It now finds the
  workspace root (the nearest `pnpm-workspace.yaml` or `package.json` with `workspaces`, never
  above the repository root) and reads the lockfile, the `packageManager` pin and the overrides
  there. It also accepts a package resolved below the root's `node_modules`, which is pnpm's store
  or npm's hoisted copy. A tampered tarball (DS012), a wrong installed version or a foreign link
  (DS015) and a missing override (DS016) still fail, and the output for single-package apps is
  unchanged. In a workspace the header names the root and `--json` adds `workspaceRoot`. (#604)
- `egdev-ds upgrade` printed `Add pnpm ds:doctor to CI.` even when the app's CI already ran it.
  It now prints that step only when no workflow under `.github/workflows` of the app, its
  workspace root or its repository root mentions `ds:doctor` outside a comment. `init` still
  prints it.

### Upgrade notes

- `init` and `upgrade` are not workspace-aware yet: they write inside the app folder only. For an
  app with no lockfile or `packageManager` of its own, in a workspace, they still stop with the
  DS002 message (exit 2), and `status` shows the manager as `unknown`. Only `doctor` resolves the
  workspace root.

## 0.9.0

### Changed

- `egdev-ds upgrade` now installs from a five-package release set: Tokens, UI, System, MCP and
  CLI. `@egdev/effects` moved to egdev-website, its only consumer, so homepage effects can ship
  with site changes instead of waiting for a design-system release. See the
  [extraction decision](../../docs/DECISIONES.md#egdeveffects-moves-to-egdev-website-3-december-2026).
  Refs #683, #684.

### Upgrade notes

- `upgrade` leaves an existing `@egdev/effects` dependency and its tarball untouched and prints
  a one-line notice to stderr. Vendor the effects code you use or remove it from your app, then
  drop the dependency. `egdev-ds doctor` still applies its ordinary source checks to vendored code.

## 0.8.0

- Fresh dual-package `init` uses combined CSS when the selected effects tarball exports it.
  `upgrade --add effects` gives UI-only apps manual switch instructions without editing their
  styles or modules. DS030 accepts combined or the legacy split pair and rejects mixing.
  Existing split entries and older release sets retain their prior behavior. Refs #392.

## 0.7.0

- `doctor` DS046 and DS047 treat design-system components imported through a local barrel exactly as direct imports. A
  barrel is a non-test `.ts` or `.tsx` file under `sourceDirectory` with a named re-export from `@egdev/ui` or
  `@egdev/effects` (`export { Button } from '@egdev/ui'`, aliased or not; type-only re-exports are ignored). A named,
  aliased or namespace import of one of its names, reached by a relative path or by an alias in `tsconfig.json`
  `compilerOptions.paths` (comments and trailing commas allowed; `extends` is not followed), is checked as the component
  it re-exports, with that package's `classNameAllows`. Apps that import through a barrel, such as egdev-website with
  `@/components/egdev-ui`, can therefore see new DS046 and DS047 errors: resolve them through the component API or an
  issue-backed allowlist entry. (#582)
- New `doctor` warning DS049 for a barrel the guard cannot follow, once per file: it has an `export *`, an
  `export * as NS` or a local re-export of an imported binding, or no import in a scanned non-test `.tsx` file resolves
  to it (for example an alias missing from `tsconfig.json` `paths`), so DS046 and DS047 do not check what it re-exports.
  It cannot be allowlisted and `--fail-on-pending` does not change it. DS040, DS041, DS048 and every other check are
  unchanged. (#582)

## 0.6.0

- `doctor` DS040 no longer reports a raw `<a>` in a file that renders `Prose`: Prose styles the bare anchors of long-form
  content at the reading size, so DS `Link`, with its smaller label step, is the wrong element there. A file counts when
  one of its JSX elements is an import of the export `Prose`, named, aliased or as a namespace member, from any module,
  so an app's own barrel works; an anchor anywhere in that file is accepted. `button`, `input` and `label` are still
  reported there, files that do not render `Prose` are unchanged, and no other check, flag or exit code changes. An
  allowlist entry that covered such an anchor becomes stale (DS042): remove it. (#580)

## 0.5.0

- `doctor` DS046 also checks static classes on components imported from `@egdev/effects` and reads their
  `classNameAllows` from the project's vendored `@egdev/system` artifact. An allowance applies only to imports from
  its own package, so a class on `HomeTemplateAnchor` may set its published geometry (`width`, `height`, their
  constraints and `aspect-ratio`), while any other non-placement property on a class passed to an `@egdev/effects`
  component is reported as it already is for `@egdev/ui`. Apps that upgrade the CLI may therefore see new DS046
  errors on CSS-file rules for classes passed to effects components: resolve them through the component API, the
  published geometry or an issue-backed allowlist entry. Tailwind utilities and inline styles stay outside DS046;
  DS047, DS048 and the checks for `@egdev/ui` are unchanged. (#566)

## 0.4.0

- `doctor` DS046 accepts each component's additional `classNameAllows` properties from the project's vendored
  `@egdev/system` artifact, falling back silently to the base list when unavailable or invalid. Refs #530.
- New `init` agent blocks describe the DS046 `className` contract and provide stdio MCP and `design/system.md`
  fallbacks when the MCP server is unavailable; existing marked blocks are left unchanged and can be edited by hand.
  Refs #530.

## 0.3.0

- `egdev-ds init` creates or appends marked design system agent rules in `AGENTS.md`, or names an unmarked ancestor
  as a manual next step. It backfills already-vendored projects, preserves existing bytes and user edits, and includes
  the write in plans, dry runs and rollback; `upgrade` never changes the guide. Refs #530.

- `doctor` DS048 reports static DOM selector and class queries that depend on DS `.eg-*` markup in non-test `.ts` and
  `.tsx` files, unless an issue-backed guard exception covers the call. Its message uses the normalized matched string
  with the original quote style; the guard reuses parsed TypeScript sources across checks. Refs #530.

- `doctor` DS047 reports app selectors that reach into an `@egdev/ui` component's internal structure, including
  placement-only declarations, unless an issue-backed guard exception covers the rule. Refs #530.

- `doctor` DS046 reports app CSS classes that change the appearance or layout of an `@egdev/ui` component outside the
  placement-only allowance, unless the selector has an issue-backed guard exception. It collects static class candidates
  inside conditional expressions and object literals. `min-width` and `min-height` are allowed only at literal zero,
  optionally followed by a CSS length unit or `%`, and with optional `!important`. Refs #530.

## 0.2.0

- `egdev-ds upgrade` reports allowlisted mitigations resolved by a release as next steps; `doctor --from`
  reports DS052 warnings only at the release commit. Both consider used packages and list their resolving
  versions once per mitigation. Older releases without `resolves` remain supported. Refs #522.

- `egdev-ds doctor <project> --fail-on-pending` reports pending DS043 placeholders as errors for consumer CI, with
  the same message and exit 1. Without the flag they remain warnings; the local `ds:doctor` script is unchanged.

- `egdev-ds init` checks `CONTRIBUTING.md` up to the repository root for a marked consumer-requests summary. It writes
  only in the project: an unmarked ancestor guide becomes a manual next step. Project writes appear in the plan, preserve
  existing bytes and user edits, respect dry runs and rollback, and are never changed by `upgrade`. A linked or
  irregular project guide is never written and never fails the run; without the block it becomes a manual next step.

## 0.1.1

- `egdev-ds status <project> [--from <dir>] [--json]` (#486): a read-only report of the vendored commit and each
  vendored `@egdev` package's version, file and specifier style, derived from the vendored file names. With `--from`
  it also reports the release commit and whether an upgrade is available. It writes nothing, spawns nothing and
  refuses (exit 2) the `none`, unsafe, `foreign` and mixed states.
- `localRepo` in a new `egdev-ds.json` now defaults to the name of the nearest ancestor folder that holds a `.git`
  entry (a directory or a worktree's file; no git command runs), falling back to the package name (#485). The plan
  shows it: `create  egdev-ds.json  localRepo=<value>`. `doctor` uses the same default when the file is missing.
- `--local-repo <name>` for `init` and `upgrade` sets `localRepo` when `egdev-ds.json` is created. An existing file
  keeps its value, and a different `--local-repo` prints a note on stderr.
- `doctor` DS051 warns when the `design/system.md` header (`<!-- Generated from EGDEV design system <commit>; … -->`)
  records a commit other than the vendored one. It looks from the project up to its repository root and is skipped
  without the file, a recorded commit or a single vendored commit.
- A type-only entry (#488): `import type { GuardAllowlistEntry } from '@egdev/cli'` types
  `design-system-allowlist.ts` with the entry shape doctor validates (DS042). `DesignSystemAllowlist` is the array type.
  The package adds `types` and a types-only `exports` entry; it has no runtime entry and no new dependency.

## 0.1.0

- First release of `egdev-ds`: argument parsing, `--help`, `--version`, exit codes 0/1/2 and `--json` output.
- `egdev-ds doctor <project>` checks the vendored install, lockfile integrity, peers, CSS entry, the design-system guard
  and MCP wiring, with stable `DS0xx` codes. The guard moved here from the `egdev-design-system` skill and resolves
  `typescript` and `postcss` from the consumer project.
- `egdev-ds init <project>` vendors the release set (with `@egdev/cli` as a devDependency) and writes the
  `package.json` dependencies, overrides, `ds:doctor` script and `packageManager`, the `pnpm-workspace.yaml`
  overrides, the CSS entry imports, `egdev-ds.json`, `.mcp.json` and, with `--accent`, `src/theme/accent-host.ts`.
  It runs the package manager install and verifies every vendored integrity. Writes are atomic and roll back on
  failure. Conflicts are refused unless `--force`. `--dry-run` writes nothing, and a second run is a no-op.
- `egdev-ds upgrade <project>` replaces the vendored set as one unit from a newer release, only for the `@egdev`
  packages the app already declares. It verifies sha256 and internal and external peer coherence, refuses dirty
  releases without `--allow-dirty`, copies the new tarballs into the existing vendor folder, rewrites every specifier
  (dependencies, npm and pnpm overrides, `pnpm-workspace.yaml`), pre-rewrites the npm lock, prints the changelog diff
  from the tarballs' `CHANGELOG.md`, installs and verifies the lockfile, rolls back on failure, and removes the old
  tarballs after success. A run at the release commit is a no-op.
- `egdev-ds upgrade <project> --add <list>` adds packages from the release to an app that is already vendored, such as
  `cli` or `effects`, with the file effects `init` gives them: the dependency or devDependency, external peers, npm `$`
  overrides or pnpm pins, CSS imports for `ui` and `effects`, `scripts.ds:doctor` and `egdev-ds.json` for `cli`, and
  `.mcp.json` for `mcp`. Without `--add`, upgrade still adds nothing.
- `@egdev/cli` is part of the release set: `pnpm release:pack` packs it and `release.json` lists it.
