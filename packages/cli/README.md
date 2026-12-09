# @egdev/cli

`egdev-ds` installs, upgrades and checks the EGDEV design system in a consumer app. It has no package dependencies;
its guard resolves `typescript` and `postcss` from the project. The approved spec is
[docs/distribution/egdev-ds-cli.md](../../docs/distribution/egdev-ds-cli.md).

This release ships `init`, `upgrade`, `doctor` and `status`.

## Usage

From a design system checkout:

```text
node <ds-repo>/packages/cli/bin/egdev-ds.mjs init <project> [--from <dir>] [--dry-run]
node <ds-repo>/packages/cli/bin/egdev-ds.mjs upgrade <project> [--from <dir>|gh:<tag>] [--add <list>] [--dry-run]
node <ds-repo>/packages/cli/bin/egdev-ds.mjs doctor <project> [--from <dir>] [--fail-on-pending] [--json]
node <ds-repo>/packages/cli/bin/egdev-ds.mjs status <project> [--from <dir>|gh:<tag>] [--json]
```

Or from the CLI tarball of a release, without a checkout:

```text
npm exec --yes --package=<release>/egdev-cli-<version>.tgz -- egdev-ds init <project>
```

After `init`, the CLI is vendored as a devDependency, so `npm run ds:doctor` or `pnpm ds:doctor` runs it.

```text
egdev-ds init    <project> [--from <dir>] [--packages <list>] [--css tailwind|native] [--css-entry <path>]
                           [--local-repo <name>] [--accent] [--no-install] [--offline] [--allow-dirty] [--force]
                           [--dry-run] [--json]
egdev-ds upgrade <project> [--from <dir>|gh:<tag>] [--add <list>] [--local-repo <name>] [--no-install] [--offline]
                           [--allow-dirty] [--dry-run] [--json]
egdev-ds doctor  <project> [--from <dir>] [--fail-on-pending] [--json]
egdev-ds status  <project> [--from <dir>|gh:<tag>] [--json]
egdev-ds --help | --version
```

- `<project>` is the app directory that holds its `package.json`, relative to the current directory.
- `--from <dir>` is a `release:pack` folder with `release.json`. `init` and `upgrade` default to
  `../egdev-design-system/release`, resolved against the current directory. `doctor` uses it only for the release
  checks (DS014 commit comparison, DS017 hashes and DS052 resolved mitigations). Without `--from`, those checks are
  reported as `skipped`.
  `status` uses it only to report the release commit and whether an upgrade is available.
- `--from gh:<tag>` selects a GitHub Release of `egdev6/egdev-design-system` for `upgrade`
  or `status`. An invalid or missing Git tag exits 2 before downloading. With a valid tag
  and `gh` read access, the CLI downloads the assets to a temporary folder, verifies every
  tarball's SHA-256 against `release.json`, and removes the download when the command ends.
  For `init` or `doctor`, download the assets separately and pass a local folder.
- `--json` prints exactly one JSON document on stdout.

## `init`

`init` adds the design system to an app that has no `@egdev` packages yet. It detects the package manager, the
framework, the CSS mode and the CSS entry, prints the plan, then applies it as one transaction.

| Flag | Effect |
| --- | --- |
| `--packages <list>` | Comma-separated from `tokens,ui,system,mcp`. Default `tokens,ui,system,mcp`. `cli` is always added. A package whose `@egdev` dependency or peer is not selected is refused. |
| `--css tailwind\|native` | Overrides CSS mode detection. |
| `--css-entry <path>` | The CSS file for the imports, relative to `<project>`. Must exist inside it. |
| `--local-repo <name>` | `localRepo` for a new `egdev-ds.json` (letters, digits, `.`, `_`, `-`; otherwise exit 2). An existing file keeps its value; a different flag prints a note on stderr. |
| `--accent` | Creates `src/theme/accent-host.ts` when it is missing. |
| `--no-install` | Skips the install and prints the exact command instead. Integrities stay unverified. |
| `--offline` | Adds `--offline` to the install. |
| `--allow-dirty` | Accepts a release packed from a dirty tree (`"dirty": true` in `release.json`). |
| `--force` | Replaces conflicting values in the keys the CLI owns. It never deletes a file or another key. |
| `--dry-run` | Prints the plan and writes nothing, `node_modules` included. |

### What `init` writes

| File | npm | pnpm |
| --- | --- | --- |
| `vendor/egdev/egdev-<pkg>-<version>-<commit7>.tgz` | Copied from the release; sha256 checked against `release.json` | Same |
| `package.json` `dependencies` | `@egdev/tokens` and `@egdev/ui` as `file:./vendor/egdev/…`; `react` and `react-dom` `19.3.0` only when absent | Same |
| `package.json` `devDependencies` | `@egdev/system`, `@egdev/mcp`, `@egdev/cli` | Same |
| `package.json` `scripts.ds:doctor` | `egdev-ds doctor .` | Same |
| `package.json` `overrides` | `"@egdev/<dep>": "$@egdev/<dep>"` for each internal dependency (mcp → system) | — |
| `package.json` `packageManager` | — | `pnpm@10.34.6` when absent |
| `pnpm-workspace.yaml` | — | `overrides:` pins every selected package; `strictPeerDependencies: true` when absent. Edited as text, so comments survive. Uses `pnpm.overrides` instead when `package.json` has it. |
| CSS entry | Tailwind: `@egdev/tokens/theme.css` and component CSS after `@import "tailwindcss"`. Native: `@egdev/tokens/tokens.css` and component CSS at the top, after any `@charset`. Existing lines are kept, never reordered. | Same |
| `egdev-ds.json` | Created with the defaults when missing; `localRepo` is `--local-repo` or the repository folder (see Configuration) | Same |
| `.mcp.json` | `mcpServers.egdev-design-system` when mcp is selected; other servers are kept | Same |
| `CONTRIBUTING.md` | Checks up to the repository root for a marked [consumer requests](../../docs/distribution/consumer-requests.md) summary; otherwise creates or appends it in the project, or names an ancestor file as a manual next step | Same |
| `AGENTS.md` | Checks up to the repository root for marked design system agent rules; otherwise creates or appends them in the project, or names an ancestor file as a manual next step | Same |
| lockfile | Written by `npm install`, then every vendored integrity is checked against the tarball's sha512 | `pnpm install --no-frozen-lockfile` (pnpm freezes the lockfile under `CI=true`), same check |

The CSS entry is `src/app/globals.css` or `app/globals.css` for Next.js. For Vite, it is the first local `.css`
file that the `index.html` entry module imports. If that module already imports `@egdev/*.css`, the CSS counts as
wired and `init` leaves it alone. `init` never edits JS or TS modules.

UI installs load `@egdev/ui/styles.css` after tokens. See the [stylesheet guide](../../docs/distribution/install.md#component-stylesheets).

### Plan output

```text
egdev-ds init apps/hub (npm, vite, native) from ../egdev-design-system/release at e712915
  copy    vendor/egdev/egdev-tokens-0.5.0-e712915.tgz  sha256 5a00fb193bd0…
  edit    package.json  dependencies.@egdev/tokens = file:./vendor/egdev/egdev-tokens-0.5.0-e712915.tgz
  keep    package.json  dependencies.react = ^19.3.0
  edit    package.json  overrides.@egdev/system = $@egdev/system
  edit    src/index.css  +@import "@egdev/tokens/tokens.css"
  create  egdev-ds.json  localRepo=nexo
  create  .mcp.json  mcpServers.egdev-design-system
  create  CONTRIBUTING.md  consumer requests summary
  create  AGENTS.md  design system agent rules
  run     npm install
Dry run: nothing written.
```

- For an app in a pnpm or npm workspace (see [Workspaces](#workspaces)) the header names the root and the plan lists the
  root's files with `../` paths; the install runs from the root:

  ```text
  egdev-ds init app (pnpm workspace: .., vite, native) from ../egdev-design-system/release at 5239419
    copy    vendor/egdev/egdev-tokens-0.6.1-5239419.tgz  sha256 3f1c…
    edit    package.json  dependencies.@egdev/tokens = file:./vendor/egdev/egdev-tokens-0.6.1-5239419.tgz
    edit    ../pnpm-workspace.yaml  overrides.@egdev/tokens = file:./app/vendor/egdev/egdev-tokens-0.6.1-5239419.tgz
    create  egdev-ds.json  localRepo=guasa
    run     pnpm install --no-frozen-lockfile  in ..
  Dry run: nothing written.
  ```

  With `--no-install` the next step is `Run pnpm install --no-frozen-lockfile in the workspace root (..).`
- A real run ends with `Initialized at e712915; <n> vendored integrities verified.`, the next steps and
  `Review the diff before committing.` The next steps include `Add pnpm ds:doctor to CI.` and, right after it, the
  pre-push step: `Add pnpm ds:doctor --fail-on-pending to the pre-push hook (lefthook: lefthook.yml).` It names the hook
  manager found from the project up to its repository root (lefthook, husky or simple-git-hooks, with the file to edit
  relative to the project), or `to a pre-push hook (no hook manager found; see <install guide>)`. `init` always prints
  it. See [Run the doctor before every push](../../docs/distribution/install.md#run-the-doctor-before-every-push).
- A second run at the same commit verifies and prints `Already at e712915; <n> vendored integrities verified; no changes.`
  If either marked block is missing and no ancestor guide calls for a manual step, `init` plans and writes the missing
  project block even at the same commit, without reinstalling.
- `init` checks `CONTRIBUTING.md` from the project through the nearest ancestor with a `.git` entry, inclusive. Without
  a repository root it checks only the project. A marked block in any checked file needs no action, except for the
  linked-project case below. If the nearest guide is an ancestor without a block, `init` leaves it unchanged and prints
  a manual next step with its project-relative path. Like other next steps, that guidance is text-only, not a JSON write
  action. A project `CONTRIBUTING.md` that is a symlink, a hard link or not a regular file is never written: if it
  already holds the block nothing happens; otherwise `init` prints `Add the consumer requests summary to CONTRIBUTING.md
  by hand; it is a link or not a regular file.`, without checking ancestors.
- `init` also checks `AGENTS.md` through the nearest `.git` ancestor, or only the project without a repository root.
  An ordered `<!-- egdev-ds:agents -->` / `<!-- /egdev-ds:agents -->` pair in any checked file needs no action, even
  when a nearer guide is unmarked. Otherwise, the nearest unmarked ancestor stays untouched and `init` prints
  `Add the design system agent rules to <project-relative path>.` as a text-only manual step. A project guide that is
  a symlink, hard link or not a regular file is never written or refused; if no checked file has the block, `init`
  prints `Add the design system agent rules to AGENTS.md by hand; it is a link or not a regular file.`
  The block tells agents to use the DS and query the `egdev-design-system` MCP server configured in `.mcp.json` when
  available; otherwise use the vendored `@egdev/mcp` over stdio (the `command` and `args` of that `.mcp.json` entry,
  run from the folder that holds the file) or the project's `design/system.md`. It names no script path, so it reads
  the same in every layout: the `.mcp.json` entry holds the path that is right for the app, for example
  `../node_modules/@egdev/mcp/dist/index.js` in an npm workspace app (see [Workspaces](#workspaces)). It states:
  "Classes passed to DS components may set only CSS properties in their `className` contract (placement plus the
  component's published `classNameAllows`); anything else is DS046." It also tells agents to follow the
  [consumer request flow](../../docs/distribution/consumer-requests.md) for missing capabilities. A block scaffolded
  now also says not to hand-write colors, font sizes or weights, spacing, radii or z-index layers (DS053) and names the
  MCP tools `find_capability` and `draft_consumer_request`. Existing marked blocks keep their previous wording until an
  app edits them by hand. In an npm workspace, if the block still names `node node_modules/@egdev/mcp/dist/index.js`,
  replace that missing path with the pointer to `.mcp.json`.
- Either project block is appended with at least one blank line, preserving all existing bytes and any extra blank
  lines. CRLF files keep their line-ending style. Existing content between the markers is never rewritten. Both writes
  appear in text and JSON plans, respect dry runs and roll back with the transaction.
- With `--json`, `actions` lists `{ verb, path, detail }`, a copy's `detail` has the full sha256, and `result` is
  `planned`, `applied`, `current` or `failed`. In workspace mode the document adds `"workspaceRoot": ".."` after
  `packageManager`, and `actions[].path` carries the `../` paths; both are absent for a single-package app.

### Safety

- `init` never runs `git`. The only process it starts is the detected package manager. It never writes a hook file or
  installs a hook: the pre-push step is printed text, and hook files are only read.
- Every write stays inside `<project>`, with one exception: an app in a pnpm or npm workspace also writes the
  workspace root's `@egdev/*` override entries and its lockfile, and nothing else outside the project (see
  [Workspaces](#workspaces)). Symlinks, hard links and non-files are refused as write targets; the two guide
  files instead receive the non-failing manual treatment described above.
- Each file is written to a temporary sibling and renamed into place. If a write, the install or the integrity
  check fails, every touched file is restored byte for byte, the copied tarballs and created folders are removed,
  and the exit code is 1.
- A key the CLI owns with a different value is a conflict. Every conflict is listed on stderr and nothing is
  written (exit 2), unless `--force`. Existing tarballs with different bytes are never overwritten.
- `init` refuses (exit 2) a project vendored at another commit or with a mixed set (use `upgrade`), a dirty release
  without `--allow-dirty`, and any ambiguous detection. A release that lacks a selected package, `@egdev/cli`
  included, is refused with exit 1.

## `upgrade`

`upgrade` replaces the vendored set of an app that already uses the design system with the set of a newer release,
as one unit. Without `--add`, it never adds a package: only the `@egdev` packages the app declares, or pins through an
override, are upgraded, and only if they belong to the current release set. `upgrade`, including `--add`, never
edits `CONTRIBUTING.md` or `AGENTS.md`.

A legacy `@egdev/effects` declaration and its tarball are left unchanged. Upgrade writes one notice to stderr:

```text
@egdev/effects is no longer shipped by the design system; the site owns this code. Dependency left unchanged.
```

This also applies to dry runs and JSON mode. JSON stdout remains a single plan document. The site owns the
[extracted code](../../docs/DECISIONES.md#egdeveffects-moves-to-egdev-website-3-december-2026); `doctor` still checks the site's UI install and applies its ordinary
source guard rules to local code.

| Flag | Effect |
| --- | --- |
| `--add <list>` | Comma-separated from `tokens,ui,system,mcp,cli`. Adds each named package the app does not declare yet, with the same file changes as `init` (see below). A package the app already declares is just upgraded. |
| `--local-repo <name>` | `localRepo` for the `egdev-ds.json` that `--add cli` creates. Otherwise it changes nothing and prints a note on stderr. |
| `--no-install` | Skips the install and prints the exact command instead. Integrities stay unverified. |
| `--offline` | Adds `--offline` to the install. Use a local release folder if the command cannot access the network. |
| `--allow-dirty` | Accepts a release packed from a dirty tree. |
| `--dry-run` | Prints the plan and changelog diff without changing the app. A GitHub Release source still downloads and verifies the assets. |

There is no `--packages` and no `--force`: the set moves as one unit, and every key `upgrade` rewrites is already a
vendored specifier. A conflict in a key `--add` owns is listed and nothing is written (exit 2).

### Adding packages: `--add`

`--add` is the explicit opt-in (owner decision L11 in the spec, §7.2) for an app that is already vendored, for example
one vendored before `@egdev/cli` joined the release set:

```text
egdev-ds upgrade apps/hub --add cli --dry-run
egdev-ds upgrade . --add ui
```

For each added package, in the same transaction as the upgrade:

- The tarball is copied to the folder of the app's first vendored dependency, with its `file:` or `file:./` style.
- `package.json` gets the entry `init` writes: `tokens` and `ui` in `dependencies`; `system`, `mcp` and `cli` in
  `devDependencies`. React peers are added only when absent. npm uses a `$` override for internal dependencies
  such as MCP → system; pnpm pins each added tarball.
- The CLI wires the token or UI stylesheet for an added package. With a Vite module that already imports
  the design system styles, it prints the missing import as a next step instead of rewriting the module.
  Ordinary `upgrade` never migrates CSS imports.
- `cli` adds `scripts.ds:doctor` and, when it is missing, `egdev-ds.json` (plan line `create  egdev-ds.json  localRepo=<value>`).
  `mcp` adds the `.mcp.json` server.
- An added package has no changelog diff. An internal dependency it needs that the app does not declare is refused
  (exit 2) with `… upgrade adds no packages: pass --add <pkg>.` A package the release does not list exits 1.
- A repeated `--add` at the same release is a no-op: `Already at …`.

### What `upgrade` checks first

- The app has vendored `@egdev` specifiers only. Nothing vendored (use `init`), a registry range, a `workspace:` or
  `link:` specifier, or an unsafe `file:vendor/` path is refused with exit 2. A mixed set, including legacy names
  without a commit, is upgraded.
- The release lists every upgraded package, and each tarball's sha256 matches `release.json`; otherwise exit 1.
- No upgraded tarball declares a `workspace:` or `link:` specifier, and every `@egdev` dependency or peer names the
  version of that package in the same release (exit 1). One the app does not declare is refused with exit 2.
- The external peers of the new tarballs (`react`, `react-dom`) are satisfied by the installed versions;
  otherwise exit 2: update them first.
- A dirty release is refused with exit 2 unless `--allow-dirty`.

### What `upgrade` writes

| File | Effect |
| --- | --- |
| `vendor/…/egdev-<pkg>-<version>-<commit7>.tgz` | Copied from the release into the folder each package already uses; sha256 checked again while copying. Unchanged versions are copied too, so the whole set carries one commit. |
| `package.json` | Every `@egdev` specifier in the dependency fields, npm `overrides` (nested ones included) and `pnpm.overrides`, keeping its `file:` or `file:./` style. npm: a missing `$` override for a new internal dependency is added. pnpm: a missing pin is added. |
| `pnpm-workspace.yaml` | The `@egdev` values of `overrides:`, edited as text: quotes, comments and layout survive. |
| `package-lock.json` | npm only, before installing: each replaced entry gets the new `version`, `resolved`, sha512 `integrity` and packed metadata, and the root entry follows `package.json`. |
| lockfile | `npm install` or `pnpm install --no-frozen-lockfile` after removing `node_modules/@egdev`, then every vendored integrity is checked, and no lock entry may still point at an old tarball. |
| old tarballs | Removed after success. |

### Plan output

```text
egdev-ds upgrade apps/hub (npm, vite, native) from ../egdev-design-system/release at b54222c
  copy    vendor/egdev-ui-0.4.0-b54222c.tgz  sha256 1f0c3a9be2d4…
  edit    package.json  dependencies.@egdev/ui = file:vendor/egdev-ui-0.4.0-b54222c.tgz
  keep    package.json  overrides.@egdev/system = $@egdev/system
  edit    package-lock.json  node_modules/@egdev/ui = file:vendor/egdev-ui-0.4.0-b54222c.tgz
  remove  node_modules/@egdev
  run     npm install
  remove  vendor/egdev-ui-0.3.1-e712915.tgz
Changelog (e712915 → b54222c):
  @egdev/ui 0.3.1 → 0.4.0
    ## 0.4.0

    - Adds Tabs orientation.
  @egdev/system 0.4.1 unchanged version
Dry run: nothing written.
```

- The changelog diff comes from the `CHANGELOG.md` inside each new tarball: the sections newer than the installed
  version, up to and including the new one. A legacy name without a commit shows as `unversioned`.
- A real run ends with `Upgraded to b54222c; <n> vendored integrities verified.`, the next steps and
  `Review the diff before committing.` The step `Add pnpm ds:doctor to CI.` (`Add npm run ds:doctor to CI.` for npm) is
  left out when a workflow already references `ds:doctor`: any `.yml` or `.yaml` file under `.github/workflows` of the
  project, its [workspace root](#workspaces) or its repository root that mentions it outside a YAML comment. `init` always
  prints the step.
- The pre-push step (`Add pnpm ds:doctor --fail-on-pending to the pre-push hook (…)`, as in `init`) follows the CI line
  and is left out when a `pre-push` hook already runs `ds:doctor`: the top-level `pre-push:` block of a lefthook file
  (`lefthook.yml`, `lefthook.yaml`, `.lefthook.yml`, `.lefthook.yaml`), `.husky/pre-push`, or the `pre-push` entry of
  `simple-git-hooks` (a `package.json` key or `.simple-git-hooks.json`), in the project or any folder up to its repository
  root, mentions it outside a `#` comment. A mention in `pre-commit:` or in a script a hook calls does not count, so the
  step can print once too often, never too rarely.
- After a successful text upgrade, the next steps include each guard allowlist mitigation whose DS issue appears in the
  release's `resolves` for a package the project uses, including packages just added with `--add`. One step per entry
  lists its relevant resolving packages and first versions in package-name order, and the source line when available.
  An unloadable allowlist is silently skipped. Older releases without `resolves` still work and have no notices.
- A run at the release commit verifies and prints `Already at b54222c; <n> vendored integrities verified; no changes.`,
  with or without an `--add` package the app already declares. Like other next steps, these notices are not printed in
  `--dry-run` or included in `--json`.
- With `--json`, the document adds `changelog`: `[{ name, from, to, notes }]`, where `notes` holds the markdown
  sections, `""` for an unchanged version and `null` when the tarball has no `CHANGELOG.md`.

### Safety

- `upgrade` follows the same rules as `init`: no `git`, writes only inside `<project>` (an app in a workspace also
  rewrites its root's `@egdev/*` override entries and lockfile; see [Workspaces](#workspaces)), atomic writes, and one
  transaction. If a copy, a write, the install or the integrity check fails, `package.json`, the lockfile and
  `pnpm-workspace.yaml` are restored byte for byte (the workspace root's too) and the copied tarballs are removed
  (exit 1). `node_modules/@egdev` is not restored; run the install again.
- `upgrade` reads, and never writes, the hook configuration files named above from the project to its repository root
  to decide the pre-push step; it installs no hook. Apart from downloading an explicitly selected
  GitHub Release, it starts only the package manager.
- Old tarballs are removed only after success. If a removal fails, the run exits 1 with
  `Cannot remove <file> (<code>); new installation is intact.` and nothing is rolled back.

## `status`

`status` prints what an app has vendored, for people and for app scripts (the `design/system.md` sync, an MCP check)
that need the design system commit without parsing file names themselves. It is read-only with respect to the app
and never runs `git`. There is no state file; the vendored state comes from the file names in `package.json`
and `pnpm-workspace.yaml`. A local status check starts no process.

```text
egdev-ds status apps/hub (npm, vite, native)
Vendored at ba7a38e:
  @egdev/tokens  0.5.1  file:vendor/egdev-tokens-0.5.1-ba7a38e.tgz
  @egdev/ui      0.3.2  file:vendor/egdev-ui-0.3.2-ba7a38e.tgz
  @egdev/system  0.4.2  file:vendor/egdev-system-0.4.2-ba7a38e.tgz
  @egdev/mcp     0.4.2  file:vendor/egdev-mcp-0.4.2-ba7a38e.tgz
  @egdev/cli     0.1.0  file:vendor/egdev-cli-0.1.0-ba7a38e.tgz
Release check skipped: pass --from <dir>.
```

- Packages are listed in release-set order with their version and full specifier. The version comes from the file
  name; the dependency-field specifier wins over an override.
- With `--from <dir>` or `--from gh:<tag>`, the last line names the release source and reports
  `upgrade available.` or `up to date.`
- With `--json`:

  ```json
  {
    "schemaVersion": 1,
    "command": "status",
    "project": "apps/hub",
    "packageManager": "npm",
    "framework": "vite",
    "cssMode": "native",
    "release": null,
    "commit": "ba7a38e",
    "packages": [{ "name": "@egdev/ui", "version": "0.3.2", "file": "vendor/egdev-ui-0.3.2-ba7a38e.tgz", "style": "file:" }],
    "upgradeAvailable": null
  }
  ```

  `commit` has the 7 characters of the file names. `style` is `file:` or `file:./`. `release` is `{ dir, commit }` and
  `upgradeAvailable` a boolean with `--from`; both are `null` without it.
- For an app in a pnpm or npm workspace with no lockfile of its own, `status` uses the workspace root's package manager
  instead of `unknown`, reads the root's overrides like `upgrade` does, and names the root: the header reads
  `egdev-ds status app (pnpm workspace: .., vite, native)` and the JSON adds `"workspaceRoot": ".."` after
  `packageManager`.
- Exit 0 when the vendored set is consistent. A project with nothing vendored, an unsafe `file:vendor/` path, a
  registry, `workspace:` or `link:` specifier, or a mixed set is refused with exit 2 and one stderr line, as `upgrade`
  refuses them.

## Tests

- `pnpm test:cli`: unit tests with synthetic tarballs and a fake package manager.
- `pnpm test:cli:consumer`: the end-to-end run (spec AC19). It packs the built workspace into a temporary folder, then
  npm + Vite and pnpm + Next.js consumers run `init` (the npm one from the CLI tarball), the real install, `ds:doctor`,
  a production build, `upgrade` and `ds:doctor` again. Run `pnpm build` first. It needs the network: it is skipped with a
  message when `registry.npmjs.org` does not resolve or with `EGDEV_SKIP_CLI_CONSUMER=1`, and fails offline when `CI`
  is set. CI runs both.

## Exit codes

| Code | Meaning |
| --- | --- |
| 0 | Success, or already current. `doctor` found no error; warnings and skipped checks do not fail. `status` read a consistent vendored set. |
| 1 | `doctor` found at least one error (including pending DS043 with `--fail-on-pending`); a release download failed or a release is unreadable, inconsistent or lacks a selected package; `init` or `upgrade` failed and was rolled back; or an old tarball could not be removed after a successful upgrade. |
| 2 | Misuse (unknown, duplicate or missing-value flag, missing `<project>`), a missing release folder, an ambiguous detection, conflicts without `--force`, or a refused precondition. Nothing is written. |

Results go to stdout. Errors go to stderr, one line each; misuse adds the usage line.

## Doctor output

| Flag | Effect |
| --- | --- |
| `--fail-on-pending` | Reports pending DS043 placeholders as errors (exit 1) instead of warnings. Other findings are unchanged. Intended for the consumer CI merge check; the local `ds:doctor` script remains warning-only for placeholders. |

```text
egdev-ds doctor apps/hub (npm, vite, native)
DS014 skipped Release check skipped: pass --from <dir>.
DS017 skipped Release check skipped: pass --from <dir>.
DS051 skipped Skipped: no design/system.md in the project or up to its repository root.
DS052 skipped Release check skipped: pass --from <dir>.
0 errors, 0 warnings, 4 skipped.
```

Each finding prints as `<code> <severity> [<file>[:<line>]: ]<message>`. With `--json`:

```json
{
  "schemaVersion": 1,
  "command": "doctor",
  "project": "apps/hub",
  "packageManager": "npm",
  "framework": "vite",
  "cssMode": "native",
  "release": { "dir": "../egdev-design-system/release", "commit": "<40-hex>" },
  "actions": [],
  "findings": [{ "code": "DS040", "severity": "error", "message": "…", "file": "src/view.tsx", "line": 3 }],
  "result": "failed"
}
```

`result` is `current` when there is no error and `failed` otherwise. `release` is `null` without `--from`.

For an app that is one package of a pnpm or npm workspace, the header names the workspace root relative to the project,
`egdev-ds doctor app (pnpm workspace: .., vite, native)`, and the JSON document adds `"workspaceRoot": ".."`. Both are
absent otherwise (see [Workspaces](#workspaces)).

## Doctor checks

Codes are stable: a code is never reused for another check.

| Code | Severity | Check |
| --- | --- | --- |
| DS001 | error | `package.json` exists and parses. Nothing else runs without it. |
| DS002 | error | The package manager is detectable and supported: one lockfile, or `packageManager`; pnpm or npm. In a workspace, the workspace root's when the app has neither. |
| DS003 | warning | pnpm `packageManager` major differs from `pnpm@10`. The pin is the app's, else the workspace root's. |
| DS010 | error | Every `@egdev/*` specifier is a safe `file:vendor/…/egdev-*.tgz` path, also in the lockfile. In an npm workspace, a root `overrides` value written relative to the root (`file:./app/vendor/…`) is reported with the form to write, because npm resolves it from the app folder and cannot install it. |
| DS011 | error | Every vendored tarball exists and is readable. |
| DS012 | error | Every vendored lockfile integrity matches the tarball's sha512, and every vendored specifier is in the lockfile. In a workspace, the root lockfile's entries below the app (`file:app/vendor/…`). |
| DS013 | error | No `workspace:` or `link:` specifier for `@egdev/*` in `package.json`, `pnpm-workspace.yaml` or installed manifests. |
| DS014 | error | All vendored files carry one commit. With `--from`, a different release commit is a warning: `upgrade available`. |
| DS015 | error | Each declared `@egdev` package is installed inside the project with the vendored tarball's version. In a workspace, also below the workspace root's `node_modules` (pnpm's `.pnpm` store, npm's hoisted copy). |
| DS016 | error | Overrides: npm `$` overrides for internal dependencies; pnpm overrides for every vendored dependency. In a workspace, read from the workspace root: pnpm values relative to the root, npm values written like the app's own specifier. |
| DS017 | error | With `--from` at the same commit, each vendored tarball's sha256 matches `release.json`. |
| DS020 | error | Each installed `@egdev` package's `@egdev/*` dependency or peer is installed at the required version. |
| DS021 | error | External peers (`react`, `react-dom`) satisfy the packed ranges (exact, `^`, `\|\|`). |
| DS030 | error | Missing mode-appropriate token or UI stylesheet. Checks the detected CSS entry and Vite module imports. |
| DS031 | error | `theme.css` follows `@import "tailwindcss"`; `tokens.css` and `theme.css` are not both imported. |
| DS040 | error | Guard: raw `<button`, `<input`, `<a`, `<label` in non-test `.tsx` under `sourceDirectory`, unless a sole `asChild` child, allowlisted, or an `<a` in a file that renders `Prose` (see [Guard allowlist](#guard-allowlist)). |
| DS041 | error | Guard: `.eg-*` or `[role=tab]` selectors in CSS outside `themeDirectory`, or CSS that does not parse. |
| DS042 | error | Guard allowlist: invalid issue, empty reason, TODO mismatch, stale entry, or a file that does not load. |
| DS043 | warning (error with `--fail-on-pending`) | Guard: `<localRepo>#TBD-*` placeholders pending. |
| DS044 | error | `typescript` or `postcss` is not resolvable from the project; the guard needs both. |
| DS045 | error | `egdev-ds.json` is missing or invalid. |
| DS046 | error | Guard: an app CSS rule outside `themeDirectory` uses a class on a UI component, imported directly or through a local barrel, to set properties outside the base placement list and that component's `classNameAllows` contract. |
| DS047 | error | Guard: an app CSS selector reaches into the internal structure of an `@egdev/ui` component, imported directly or through a local barrel. |
| DS048 | error | Guard: app code queries DS markup by its `.eg-*` class markers. |
| DS049 | warning | Guard: a local barrel of `@egdev/ui` that DS046 and DS047 cannot follow, so they do not check what it re-exports: an `export *`, an `export * as NS`, a local re-export of an imported binding, or no scanned import resolves to it. Not allowlistable; `--fail-on-pending` does not change it. |
| DS050 | warning | `@egdev/mcp` is a dependency, but no `.mcp.json` in the project or an ancestor wires an existing `egdev-design-system` script, resolved from the folder of that `.mcp.json`. |
| DS051 | warning | The nearest `design/system.md`, from the project up to its repository root (the nearest folder with `.git`), records a design system commit in its first line (`<!-- Generated from EGDEV design system <commit>; … -->`) other than the vendored one: regenerate it. Skipped without the file, a recorded commit or a single vendored commit. |
| DS052 | warning | With `--from` at the same vendored commit, each guard allowlist entry whose `egdev6/egdev-design-system#N` issue occurs in `resolves` for a package the project uses names a mitigation to remove. One warning lists the relevant resolving packages and versions in package-name order, with the source line when available. Skipped without `--from`; with a release whose `resolves` is empty or absent it adds no finding; otherwise skipped when the vendored commit is mixed, absent or differs from the release, or when the allowlist cannot be loaded; `--fail-on-pending` does not change its severity. |
| DS053 | warning | Guard: app CSS under `sourceDirectory`, outside `themeDirectory` and `exclude`, hand-writes a value where `@egdev/tokens` has a token family: a literal color (hex, named, or a color function with no `var()` and no `from`) in a color property or a custom property; a `px` or `rem` length (other than `0` and `±1px`) in `font-size`, `padding`, `margin`, `gap` or `border-radius`; a number or `bold`, `bolder`, `lighter` in `font-weight`; the size and weight in `font`; a positive integer literal of 10 or more in `z-index`, including inside `calc()` but not `var()`. One finding per declaration. Allowlistable by file and declaration; `--fail-on-pending` does not change it. See [Guard allowlist](#guard-allowlist). |

## Workspaces

`doctor` works for an app that is one package of a pnpm or npm workspace (`egdev-ds doctor app` from the workspace root,
or `egdev-ds doctor .` from the app, as `pnpm --filter <app> ds:doctor` runs it). The **workspace root** is the nearest
folder from the app upwards, the app included, that holds a `pnpm-workspace.yaml` or a `package.json` with `workspaces`,
never above the repository root (the nearest folder with `.git`; only the app without one). Without such a folder the app
is its own root, so single-package apps, including a one-package workspace (`packages: [.]`), report exactly as before.

In a workspace:

- **Package manager (DS002, DS003).** The app's own lockfile or `packageManager` decides. When it has neither, the
  workspace root's does. An ambiguity or an unsupported manager in the app is reported as it is.
- **Lockfile (DS012).** The app's own lockfile, else the root's. Root lock paths are relative to the root
  (`file:app/vendor/egdev/egdev-ui-0.3.1-e712915.tgz` for the app at `app`); only the entries below the app count, and
  findings name the file relative to the app (`../pnpm-lock.yaml`). A tampered tarball still fails DS012.
- **Install (DS015, DS020, DS021).** The install is looked up from the app up to the root (npm hoists workspace
  dependencies into the root `node_modules`). A resolution inside the app, or below the root's `node_modules` (pnpm's
  `.pnpm` store), is accepted, with the same version check as before. Any other place, such as a sibling workspace package
  or a folder outside the root, is reported as `resolves outside the project and the workspace node_modules`.
- **Overrides (DS010, DS011, DS016).** npm and pnpm read overrides from the root only (`pnpm-workspace.yaml` `overrides:`,
  root `package.json` `pnpm.overrides` or npm `overrides`). pnpm writes their `file:` paths relative to the root
  (`file:./app/vendor/egdev/egdev-ui-0.3.1-e712915.tgz`), and `doctor` rebases them to the app before comparing them with
  the app's dependencies. npm resolves a root override's relative path from the app folder, so an npm root override is
  written like the app's own specifier (`file:./vendor/egdev/egdev-system-0.4.1-e712915.tgz`) and is read as it is. The
  root-relative form, which npm cannot install (it fails with `ENOENT … /app/app/vendor/…`), is reported once as DS010
  with the form to write. Findings keep the text as written, and a missing npm override is shown the way it must be
  written in the root file. Overrides in the app's own files still count. `$name` refers to a dependency of the root
  package, so for a missing npm override the message suggests the app's own specifier when the app declares the package.

### `init` and `upgrade` in a workspace

`init` and `upgrade` run in **workspace mode** when the workspace root is not the app, the app has no lockfile of its
own, and the app is listed in the root's workspace packages: `packages` of `pnpm-workspace.yaml` for pnpm, `workspaces`
of `package.json` for npm. The patterns match literal segments, `*`, `**` and `!` exclusions; any other glob syntax never
matches. An app with a lockfile of its own is its own root and behaves as before. Detection stops with exit 2 and
nothing written when the app is not listed
(`app is not listed in the workspace packages of ..: add it to pnpm-workspace.yaml packages (pnpm) or package.json workspaces (npm).`),
the root holds both lockfiles or the other manager's, or pnpm finds no `pnpm-workspace.yaml` at the root.

| What | In the app | In the workspace root |
| --- | --- | --- |
| Tarballs, dependencies, `scripts.ds:doctor`, `egdev-ds.json`, CSS entry, guides | Written as for any app, `file:./vendor/egdev/…` | Nothing |
| `.mcp.json` server entry | The script path relative to the app, where the manager installs the package: `node_modules/@egdev/mcp/dist/index.js` for pnpm, which links it below the app; `../node_modules/@egdev/mcp/dist/index.js` for npm, which hoists it to the root and leaves nothing below the app (`../../node_modules/…` from `apps/hub`) | Nothing |
| pnpm overrides | Nothing: no `overrides`, no `packageManager` | `pnpm-workspace.yaml` `overrides:` (or `pnpm.overrides` of the root `package.json` when that object exists): every selected package, relative to the root, `file:./app/vendor/egdev/…` |
| npm overrides | Nothing | Root `package.json` `overrides`: only the internal dependencies (`@egdev/system` when `mcp` is selected), written like the app's own specifier. `--packages tokens,ui` writes no root manifest. |
| Lockfile | Nothing | The install writes it; for npm `upgrade` also rewrites the entries below the app and the member's specifiers first |
| `node_modules/@egdev` | Removed, as before | Never removed |

- The package manager runs with the root as its working directory (`pnpm install --no-frozen-lockfile`, `npm install`),
  unfiltered, and the install is verified against the root lockfile.
- The CLI never creates a file in the root, edits another key of a root file, writes `packageManager` or
  `strictPeerDependencies` there, or deletes anything outside the app. A root file that is a symlink, a hard link or not a
  regular file is refused before anything is written. Every root write is atomic, belongs to the transaction and is
  restored byte for byte on failure; `--dry-run` writes nothing, the root included.
- Overrides are workspace-wide, so v1 supports one design system app per workspace. A root override that holds another
  value is a conflict (`init --force` replaces only that value and re-points any other app's pin), and `upgrade` refuses a
  root override that points at another folder or a registry range, naming `../pnpm-workspace.yaml` or `../package.json`.
- `doctor` on the result is the oracle for what was written. The full contract is
  [§6.9 of the manual](../../docs/distribution/egdev-ds-cli.md#69-workspaces-init-and-upgrade) and §9.3.

## Configuration: `egdev-ds.json`

```json
{ "schemaVersion": 1, "sourceDirectory": "src", "themeDirectory": "src/theme/", "localRepo": "egdev-website", "exclude": ["src/app/(payload)"] }
```

- `sourceDirectory`: the guarded tree. Default `src`.
- `themeDirectory`: the only place where CSS may target DS internals. Default `src/theme/`.
- `localRepo`: the repository for local issue references (`<localRepo>#N`, `<localRepo>#TBD-slug`). Default: the
  name of the nearest folder, from the project up, that holds a `.git` entry (a directory, or a worktree's `.git`
  file; no git command runs). Without one, or when that name is not a repository name, the `package.json` name
  without its scope. `init` and `upgrade --add cli` write this value unless `--local-repo` is passed; doctor uses the
  same default when the file is missing.
- `exclude`: project-relative paths the guard skips, such as generated routes.

A missing or invalid file is DS045; the other checks still run with the defaults.

## Guard allowlist

The guard reads `<sourceDirectory>/design-system-allowlist.ts`, which exports `designSystemAllowlist`. It is loaded
with Node's built-in type stripping, so the file may hold only `import type` lines and the array literal. A missing
file is an empty allowlist. The guard resolves `typescript` and `postcss` from the project; doctor runs the project's
own copies.

DS040 accepts a raw `<a` in a non-test `.tsx` file that renders `Prose`, which styles the bare anchors of long-form
content at the reading size: DS `Link` uses a smaller label step there. A file counts when one of its JSX elements is
`Prose` imported by that export name from any module (`import { Prose }`, `import { Prose as Reading }` or a namespace
member such as `<DS.Prose>`, from `@egdev/ui`, an app barrel such as `@/components/egdev-ui` or a relative path). The
exemption resolves no modules (DS046 and DS047 do follow local barrels, below), so a type-only import, a default
import, a re-export, a barrel alias that renames the export and a name shadowed by a parameter or local do not count. An anchor anywhere in that file is accepted, inside the
`Prose` element or outside it, so an unrelated raw `<a` in the same file passes too, and so does one in a file that
imports an app component under the export name `Prose`. `<button`, `<input` and `<label` are still reported there, and
each file is judged alone: an anchor in a separate converter file stays reported, so keep it in the file that renders
`Prose`, use an issue-backed exception or use `Link`. DS041 and DS046 to DS048 are unchanged. An exception that covered
an anchor now accepted becomes stale (DS042): remove it. The guard does not check `href`, `rel`, `target` or the link
text, and a bare anchor has none of what `Link` adds for an external link (`target`, a safe `rel`, a hidden notice), so
set them yourself.

DS046 checks static classes on JSX components imported from `@egdev/ui` in non-test `.tsx` files
under `sourceDirectory`, including aliased and namespace imports. It collects string literals and static template parts
anywhere in the `className` expression, including conditional branches, logical operands, array elements and values,
and non-computed string or identifier object keys. It never evaluates variables and ignores computed object keys
(verification amendment, `odd/tasks/app-side-consumer-flow.md` T1). It checks CSS rules under `sourceDirectory` outside
`themeDirectory`, honoring `exclude`. A class must occur in the selector's last compound; a class only on an ancestor
is not checked by DS046. Media and nested rules are checked. One finding per rule names the selector, component and
non-placement properties. An exception uses the CSS file and the exact whitespace-normalized rule selector as its
`file` and `pattern`; duplicate rules need separate entries. An entry also covering a DS041 selector is used once.

The permitted declarations are custom properties (`--*`), `margin` and `margin-*`, `align-self`, `justify-self`,
`place-self`, `flex`, `flex-grow`, `flex-shrink`, `flex-basis`, `order`, `grid-area`, `grid-column*` and `grid-row*`.
`min-width` and `min-height` are also permitted only as literal `0`, optionally followed by `%` or a CSS length unit,
case-insensitively and including with `!important`. The accepted units are `px`, `em`, `rem`, `ex`, `ch`, `cap`, `ic`,
`lh`, `rlh`, `vw`, `vh`, `vi`, `vb`, `vmin`, `vmax`, `svw`, `svh`, `lvw`, `lvh`, `dvw`, `dvh`, `cqw`, `cqh`, `cqi`,
`cqb`, `cqmin`, `cqmax`, `cm`, `mm`, `q`, `in`, `pt` and `pc`. Other values, including `0foo`, `auto`, `min-content`,
`calc()` and `var()`, are findings under the base list; `width`, `max-width`, `height` and `max-height` are also
outside that list, even at zero.

DS046 extends the base list with the component's `classNameAllows` CSS properties in the project's vendored
`@egdev/system/design-system.json` (amendment `odd/tasks/app-side-consumer-flow.md` S9). It resolves the artifact from
`<project>` using Node module resolution, not the design system checkout. Aliased and namespace imports use the real
export name. For example, a SelectTile contract can allow `width` and `grid-template-columns` while `color` still
requires the component API or an issue-backed exception. If the artifact is missing, unreadable or invalid, or has no
entry for the component, DS046 silently uses the base list. DS047 and DS048 do not use these allowances. An allowlist
entry for a now-permitted rule becomes stale unless the rule still has another offending declaration.

Only `@egdev/ui` imports can use these allowances. Site-owned components do not extend the UI contract.

Everything else requires the component API or an issue-backed exception. DS046 does not inspect Tailwind utilities,
inline `style` or structural selectors whose DS class occurs only in an earlier compound. DS053 has its own list of
what it does not inspect, below.

DS047 checks those structural selectors: a static class on an imported `@egdev/ui` component followed by a descendant
or child combinator reaches into DS-owned markup when the last compound has no app-owned class. Any declaration
counts, including placement-only declarations. App-owned classes are static candidates collected by the same rules
from `className` on any JSX element in the scanned non-test `.tsx` files. For example, `.note-detail > footer` is a
finding, while `.note-detail .note-detail__actions` is not when the app applies `note-detail__actions` in JSX.
A sibling combinator immediately after the component compound is not a finding; a final `.eg-*` class is reported by
DS041 instead. Comma lists are checked selector by selector; one finding per rule names the offending parts. Media and
nested rules are checked. DS046 and DS047 allowlist entries use the CSS file and the full whitespace-normalized rule
selector. For a rule that triggers DS047, a full-selector entry also covers its DS041 parts. A DS041 entry for one
comma-list part covers only that part, not other parts or DS046/DS047; it remains used while that part exists. Duplicate
rules need separate entries. Existing DS042 stale and DS043 pending rules apply.

A component imported through a local barrel is checked by DS046 and DS047 exactly as if it were imported directly
(amendment `odd/tasks/doctor-barrels-582.md` S2 to S5). A barrel is a non-test `.ts` or `.tsx` file under
`sourceDirectory`, honoring `exclude`, with at least one value re-export from `@egdev/ui`, such as
egdev-website's `@/components/egdev-ui`. The guard follows its named re-exports (`export { Button } from '@egdev/ui'` and
`export { Card as Panel } from '@egdev/ui'`; type-only ones are ignored) without TypeScript module resolution. A named,
aliased or namespace import of one of those names in a non-test `.tsx` file becomes an owner of the component the barrel
re-exports, with that package's `classNameAllows` and the same shadowing, type-only and default-import rules as a direct
import; DS047 still treats only `@egdev/ui` owners as structural. A name the barrel does not re-export from `@egdev/*`,
such as its own wrappers, is not an owner. DS040, DS041 and DS048 are unchanged.

An import reaches a barrel, one hop, when it resolves to the barrel's file: a relative specifier, or one matched by
`compilerOptions.paths` in `<project>/tsconfig.json` (comments and trailing commas are allowed), relative to
`compilerOptions.baseUrl` or the tsconfig directory, with `*` wildcards substituted as TypeScript does and each target
tried in order; patterns or targets with more than one `*` are ignored, as TypeScript rejects them. A candidate is tried
as written, then with `.ts`, `.tsx`, `/index.ts` and `/index.tsx`. `extends` is not followed, a bare `baseUrl` without a
`paths` entry resolves nothing, and a missing or unreadable `tsconfig.json` adds no mappings and no finding.

DS049 warns, once per barrel file, when the guard cannot follow a barrel, so DS046 and DS047 do not check what it
re-exports: it has an `export *`, an `export * as NS` or a local re-export of an imported binding
(`import { Button } from '@egdev/ui'; export { Button }`), or no import in a scanned non-test `.tsx` file resolves to it,
typically because its alias is missing from `paths`. Re-export each component by name from its package and import the
barrel by a relative path or a `paths` alias. DS049 cannot be allowlisted (an entry for it is stale, DS042) and
`--fail-on-pending` does not change it. An app that updates the CLI and imports components through a barrel can see new
DS046 and DS047 errors; resolve them through the component API or an issue-backed exception.

DS048 checks non-test `.ts` and `.tsx` files under `sourceDirectory`, honoring `exclude`. It reports one finding per
call to `querySelector`, `querySelectorAll`, `closest` or `matches` on any receiver when the static first argument
contains a `.eg-*` class selector. It also checks static arguments to `getElementsByClassName` and
`classList.contains`, `add`, `remove` and `toggle` for whole `eg-*` class tokens. Literal element access such as
`el['closest'](...)` and optional chaining are supported. Attribute selectors alone, other class names and dynamic
arguments are ignored. String literals, no-substitution templates and the static parts of interpolated templates are
checked; interpolated expressions are not evaluated. For a template, the first static part containing a marker is the
exception pattern. Findings render the method with that same normalized static string, retaining its original single,
double or backtick delimiter, and omit type arguments, other arguments and template substitutions. Formatting around
an argument does not change the message. The guard's test-file rule excludes `__tests__/`, `.test.ts`, `.spec.ts`, `.test.tsx` and
`.spec.tsx`; story files are scanned unless they match that rule. Use a ref or app-owned wrapper instead, or an
issue-backed entry whose `file` is the source file and `pattern` is the exact whitespace-normalized static selector
or class string as written (without quotes or template delimiters). Duplicate calls need separate entries. DS042
validation and stale-entry rules and DS043 pending rules apply.

DS053 warns about hand-written values in app CSS where `@egdev/tokens` ships a token family (amendment
`odd/tasks/tooling-702-705.md` S2, [#703](https://github.com/egdev6/egdev-design-system/issues/703); stacking layers
in [#708](https://github.com/egdev6/egdev-design-system/issues/708)). It reads the declarations of `.css` files, CSS modules included, under `sourceDirectory`, outside `themeDirectory` and `exclude`, with
the project's `postcss`. A file that does not parse is DS041 and produces no DS053. One warning per declaration:

| Class | Properties | Counts as hand-written | Resolve with |
| --- | --- | --- | --- |
| Color | `color`, `background`, `background-color`, `background-image`, `border` and its side and logical forms (with or without `-color`; not `border-width`, `border-style` or `border-radius`), `outline`, `outline-color`, `fill`, `stroke`, `stop-color`, `flood-color`, `lighting-color`, `caret-color`, `accent-color`, `column-rule`, `column-rule-color`, `text-decoration`, `text-decoration-color`, `text-emphasis`, `text-emphasis-color`, `text-shadow`, `box-shadow`, `filter`, `scrollbar-color`, `-webkit-text-fill-color`, `-webkit-text-stroke`, `-webkit-text-stroke-color`, `-webkit-tap-highlight-color`, and **any custom property** | A literal color anywhere in the value: `#` with 3, 4, 6 or 8 hex digits, a named color, or a color function (`rgb()`, `hsl()`, `oklch()`, `color()`, …) whose arguments hold no `var()` and no `from`; the literal colors among the arguments of `color-mix()` and gradients | `var(--color-*)` |
| Font size | `font-size`; the size in the `font` shorthand | A `px` or `rem` length other than `0` and `±1px` | `var(--text-<recipe>)` |
| Font weight | `font-weight`; the weight in `font` | Any number, or `bold`, `bolder`, `lighter` | `var(--text-<recipe>--font-weight)`, or the DS typography components |
| Spacing | `padding`, `margin` and their side and logical longhands, `gap`, `row-gap`, `column-gap`, `grid-gap` | A `px` or `rem` length other than `0` and `±1px` | `var(--space-N)` or `var(--spacing-N)` |
| Radius | `border-radius` and its corner and logical longhands | A `px` or `rem` length other than `0` and `±1px` | `var(--radius-*)` |
| Layer | `z-index` | A positive integer literal of 10 or more outside `var()`, including in `calc()` | `var(--z-index-<layer>)` |

- Use a named layer for role-based stacking. DS053 allows `auto`, CSS-wide keywords, integers from 0 to 9, negatives,
  and `var()` with or without a fallback. For example, `calc(var(--z-index-modal, 400) + 1)` passes; changing the offset
  to 100 warns. App-owned layers can be named `--z-index-app-<name>` in `themeDirectory` or `@theme`. Request a shared
  layer through the [consumer request flow](../../docs/distribution/consumer-requests.md).
- A custom property is checked for colors only: `--hub-blur: 12px` is an app parameter, while `--brand: #ff0036` is a
  palette entry that belongs in `themeDirectory`.
- Never findings: `0` and `±1px` (the hairline); keywords (`inherit`, `none`, `auto`, `normal`, `transparent`,
  `currentColor`) and system colors (`CanvasText`, `Highlight`, …); everything inside `var()`, fallbacks included
  (`var(--space-4, 16px)`); strings, `url()` and comments; units other than `px` and `rem` (`em`, `%`, `ch`, viewport and
  container units); every property without a token family (`width`, `height`, `top`, `inset`, `line-height`,
  `letter-spacing`, `opacity`, `transition`, `border-width`); at-rule conditions (`@media (max-width: 400px)`);
  and declarations inside `@font-face`, `@property`, `@counter-style`, `@font-feature-values`, `@page`, `@theme` (where
  a Tailwind app names its own tokens) and `@media print`. Nested rules and `@media`, `@supports`, `@layer`,
  `@container`, `@scope`, `@starting-style` and `@keyframes` are read. Math functions are read:
  `calc(var(--space-2) + 3px)` is a finding for `3px`.
- A finding reads `DS053 warning src/first-run/first-run.css:4: font-weight: 700 uses hand-written font weight 700: use
  --text-*--font-weight tokens or add an allowlist entry with an issue.` The snippet is `<property>: <value>`, whitespace
  collapsed, without `!important`; with several classes it lists each (`font size 12px, font weight 700`) and the
  families joined by ` and `. `--json` carries the same finding as an ordinary warning object.
- To keep a value, add an allowlist entry whose `file` is the CSS file and whose `pattern` is the snippet, tied to an
  issue like the other guard checks:

  ```ts
  { file: 'src/first-run/first-run.css', pattern: 'font-weight: 700', issue: 'egdev6/egdev-design-system#530', reason: 'Awaiting a bold body-default recipe.' }
  ```

  One entry covers one occurrence, in source order; two identical declarations need two entries. Name a value once in
  `themeDirectory` and use `var()` elsewhere to avoid a pile of entries. There is no inline suppression comment. A
  fixed declaration leaves its entry stale (DS042, an error); `<localRepo>#TBD-*` placeholders count for DS043.
- DS053 is a warning: it never changes an exit code and `--fail-on-pending` does not touch it. A later flag that makes
  it an error, and a default flip, are separate decisions.
- **Not inspected:** shadow geometry, durations, easing and breakpoints, `width`, `height`, `top`, `inset`,
  `line-height`, `letter-spacing` and `opacity`, JSX `style` objects, Tailwind class strings (including `z-50`), and
  SCSS, Less and CSS-in-JS templates. The check is not gated on the installed tokens version.

`@egdev/cli` publishes a type-only entry (`types/index.d.ts`) with the entry shape doctor validates (DS042), so the
allowlist is checked at compile time:

```ts
import type { GuardAllowlistEntry } from '@egdev/cli';

// Exact opening tags, selectors and query strings: remove each entry when its workaround goes away.
export const designSystemAllowlist: readonly GuardAllowlistEntry[] = [
  { file: 'src/Swatch.tsx', pattern: '<input type="color" />', issue: 'my-app#21', reason: 'Awaiting a DS swatch.' },
  {
    file: 'src/Switcher.tsx',
    pattern: '<Cluster gap={4}>',
    issue: 'egdev6/egdev-design-system#391',
    reason: 'Awaiting the DS switcher.',
    kind: 'component-gap',
    comment: '// TODO(egdev-design-system#391): Replace with the DS switcher.'
  }
];
```

`file`, `pattern`, `issue` and `reason` are required strings; `kind` is only `'component-gap'`, which needs the matching
TODO `comment`. `DesignSystemAllowlist` is the same array type. The package has no runtime entry: use `import type`,
which Node strips when doctor loads the file.

**Doctor and upgrade execute project code.** Loading the allowlist imports a module from the project, and the guard runs
the project's `typescript` and `postcss`. After a successful text upgrade, `upgrade` loads the allowlist when the release
contains resolved issues. Run these commands only on projects you trust, as you would their tests.
