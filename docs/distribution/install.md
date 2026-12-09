# Installing the design system in an app

The design system ships to products as **versioned tarballs**, without a registry. The five
release-set packages are available together from a local folder or an owner-published GitHub
Release: `@egdev/tokens`, `@egdev/ui`, `@egdev/system`, `@egdev/mcp` and `@egdev/cli`.

There are two ways to install them:

- **`egdev-ds`**, the `@egdev/cli` command, is the supported way. It vendors the set, edits
  `package.json`, the overrides and the CSS entry, installs, verifies every integrity and checks the
  result. Start with [the CLI guide](#install-with-egdev-ds).
- **The [manual fallback](#manual-fallback)** is one shell block that installs `tokens` and `ui` by hand. Use it when the CLI does not fit, or to see each step.

Versions and bump rules live in [versioning.md](./versioning.md). The CLI reference (every flag,
plan format, JSON output and doctor code) is [packages/cli/README.md](../../packages/cli/README.md);
the approved design is [egdev-ds-cli.md](./egdev-ds-cli.md).

## Producing a release

`pnpm release:pack` (repository root) builds the workspace, then writes one tarball per
release-set package into `release/`, named after the package manifest version
(`egdev-ui-0.3.1.tgz`). Each tarball ships the package `CHANGELOG.md`. Next to the tarballs it
writes `release.json`, which records the design system commit, whether the tree was dirty, and the
sha256 of every tarball (see [versioning.md](./versioning.md#release-provenance-releasejson)).

- The command prints one line per tarball plus one `release.json` line.
- It fails with exit code 1, without writing `release.json`, if a packed manifest still contains a
  `workspace:` specifier, or if a package has no `CHANGELOG.md` section for the version being packed.
- `pnpm release:pack --out-dir <dir>` writes to another folder instead of `release/`. The folder is
  emptied on every run, so the command refuses (exit 1) a folder that holds anything other than
  tarballs, `release.json` and its own staging leftovers.

Both installation paths consume exactly the tarballs of one `release:pack` run. The owner
can [attach that set to a GitHub Release](./versioning.md#publish-a-github-release-owner-only)
instead of handing consumers a local folder.

## Prerequisites

- **Node.js 24**, the range declared by `engines` in the repository root and all packages that
  ship Node executables (`@egdev/cli`, `@egdev/mcp`, and `@egdev/system`). The app's CI must run
  Node 24 too: move a CI pinned to Node 22 before adding `ds:doctor` (Nexo had to, egdev6/nexo#67).
- **pnpm or npm** in the app. For pnpm, use the `pnpm@10.34.6` pin the repository uses, so tarball
  resolution behaves identically. yarn and bun are not supported.
- **Vite or Next.js.** `egdev-ds` finds the CSS entry through `index.html` (Vite) or
  `src/app/globals.css` / `app/globals.css` (Next.js).
- **React and `react-dom`** are peers of `@egdev/ui`. The versions tested by
  this repository are 18.3.1 and 19.3.0; the range the packed manifest accepts is the
  `peerDependencies` entry inside the tarball.
- **`typescript` and `postcss`** resolvable from the app, for `egdev-ds doctor`'s guard.
- `@egdev/ui` declares `@egdev/tokens` as a peer, and `@egdev/mcp` depends on `@egdev/system`.
  Resolve them from the same tarball set so their exact versions stay compatible.

## Install with `egdev-ds`

### Run it the first time

The app has no `@egdev` packages yet, so the first run comes from the design system:

```text
# From a design system checkout:
node <ds-repo>/packages/cli/bin/egdev-ds.mjs init <project>

# Or from the CLI tarball of a release:
npm exec --yes --package=<release>/egdev-cli-<version>.tgz -- egdev-ds init <project>
```

- `<project>` is the app folder that holds its `package.json`, relative to the current directory.
- `--from <dir>` selects the release folder. Without it, the CLI uses
  `../egdev-design-system/release`, resolved against the current directory. Run it from the
  folder next to your design system checkout, such as the `nexo` root with `<project>` = `apps/hub`.
- `init` vendors `@egdev/cli` as a devDependency. From then on, run it from the app:
  `npx egdev-ds …`, `pnpm exec egdev-ds …`, or the `ds:doctor` script.

### `init`: add the design system

```text
egdev-ds init apps/hub --dry-run          # print the plan, write nothing
egdev-ds init apps/hub                    # apply it
egdev-ds init . --packages tokens,ui,system,mcp --accent
```

`init` detects the package manager, the framework, the CSS mode (Tailwind or native) and the CSS
entry, prints the plan, then applies it as one transaction:

| File | Effect |
| --- | --- |
| `vendor/egdev/egdev-<pkg>-<version>-<commit7>.tgz` | Copied from the release, sha256 checked against `release.json`. |
| `package.json` | `tokens` and `ui` in `dependencies`, `system`, `mcp` and `cli` in `devDependencies`, as `file:./vendor/egdev/…`; `react` and `react-dom` only when absent; `scripts.ds:doctor`. npm: `$` overrides for internal dependencies. pnpm: `packageManager` when absent. |
| `pnpm-workspace.yaml` | pnpm only: an override pinning every vendored package, and `strictPeerDependencies: true` when the file is new. Edited as text: comments survive. |
| CSS entry | The token file of the mode and the [component stylesheet for the selected packages](#component-stylesheets). Existing lines are never reordered or duplicated. |
| `egdev-ds.json` | The doctor options, created with defaults. |
| `.mcp.json` | The `egdev-design-system` MCP server, next to any other server. |
| `src/theme/accent-host.ts` | Only with `--accent`. |
| lockfile | `npm install` or `pnpm install --no-frozen-lockfile`, then every vendored integrity is verified. |

- The default packages are `tokens,ui,system,mcp`; `cli` is always added. Prewired imports are not migrated.
- A key `init` owns that already holds another value is a **conflict**: every conflict is listed,
  nothing is written, and the command exits 2. `--force` replaces only those values.
- A failed install or integrity check restores every file byte for byte (exit 1).
- A second run at the same release prints `Already at <commit>; …; no changes.`
- Run `init` once per app. An app that is already vendored is upgraded instead.

### `doctor`: check the app

```text
npm run ds:doctor                         # or: pnpm ds:doctor
egdev-ds doctor apps/hub --from ../egdev-design-system/release
egdev-ds doctor . --json
```

`doctor` checks the vendored install (paths, files, lockfile integrities, no `workspace:` links,
one commit), the overrides, the internal and external peers, the CSS imports, the design-system
guard (raw `<button>`, `<input>`, `<a>`, `<label>` and `.eg-*` selectors outside the theme folder),
the MCP wiring, and warns about hand-written colors, type, spacing, radii and z-index layers in app
CSS (DS053). Each finding has a stable `DS0xx` code; errors exit 1, warnings do not. With `--from`, it also compares the
app with that release. Add `ds:doctor` to the app's CI, on Node 24, and to the app's `pre-push` hook
([below](#run-the-doctor-before-every-push)).

`doctor` loads the app's allowlist and runs the app's own `typescript` and `postcss`: run it only on
projects you trust, as you would their tests.

### Run the doctor before every push

CI is the merge check, but it is not always on: GitHub Actions can be disabled or unavailable. Run the
same check in the app's `pre-push` hook, so a push is refused locally when the guard finds an error or
an allowlist entry still holds a `<repo>#TBD-*` placeholder:

- pnpm: `pnpm ds:doctor --fail-on-pending`
- npm: `npm run ds:doctor -- --fail-on-pending`

Run it from the app folder. Warnings do not fail it. Placeholders do: file the Consumer request and
replace the placeholder before pushing, or push with `--no-verify` (lefthook also honors
`LEFTHOOK=0`). CI stays the authoritative check wherever it runs. `doctor` loads the app's own
`typescript` and its allowlist and reads every guarded file, so time it on your app before you make the
hook mandatory.

`egdev-ds init` prints this as a next step, and `egdev-ds upgrade` prints it until a `pre-push` hook in
the repository mentions `ds:doctor`. Neither command writes a hook file or installs a hook: the
configuration usually lives at the repository root, outside the app folder, and installing a hook is a
git action. Add it yourself:

| Hook manager | Where | Add |
| --- | --- | --- |
| lefthook | `lefthook.yml` at the repository root | a job under `pre-push` |
| husky | `.husky/pre-push` | one command line |
| simple-git-hooks | `simple-git-hooks` in the root `package.json` | a `pre-push` entry |
| none | | lefthook, as the EGDEV repositories use: add `lefthook` as a devDependency, add the file below, then run `lefthook install` once per clone (Nexo and Recado keep a `hooks:install` script for it and no `prepare`) |

lefthook: add the job to the `jobs` list when `pre-push` already exists (with the `commands` form, add
a command with the same `run` and `root`). `root` is the app folder relative to the repository root;
omit it when the app is the repository root. The `jobs` items (`name`, `run`, `root`), the `commands`
form and `LEFTHOOK=0` were checked against the lefthook 2.2.1 schema and binary that this repository
installs.

```yaml
pre-push:
  jobs:
    - name: ds-doctor
      root: apps/hub/
      run: npm run ds:doctor -- --fail-on-pending
```

husky: append one line to `.husky/pre-push`, with the `cd` when the app is not the repository root.

```text
cd apps/hub && npm run ds:doctor -- --fail-on-pending
```

simple-git-hooks: add the entry, then run `npx simple-git-hooks` to apply it.

```json
{ "simple-git-hooks": { "pre-push": "cd apps/hub && npm run ds:doctor -- --fail-on-pending" } }
```

The husky and simple-git-hooks snippets follow each tool's documented hook form but were **not run or
checked against a live install** in this repository, because no EGDEV app uses either: confirm them
against the tool's documentation when you adopt one.

### `upgrade`: move to a newer release

```text
egdev-ds upgrade apps/hub --dry-run       # plan plus the changelog of every package
egdev-ds upgrade apps/hub
egdev-ds upgrade apps/hub --add cli       # also vendor @egdev/cli, which the app lacks
```

- The whole set moves as one unit: every vendored tarball is replaced by the one from the new
  release, in the folder and `file:` style the app already uses. Legacy names without a commit are
  renamed to `<version>-<commit7>`.
- Only declared or pinned packages in the current release set are upgraded. A legacy `@egdev/effects`
  dependency is left alone, with a one-line stderr notice. Its code and styles now belong to the site
  (see the [extraction decision](../DECISIONES.md#egdeveffects-moves-to-egdev-website-3-december-2026)).
- **`--add <list>`** explicitly adds supported release packages, for example `cli` or `ui`.
  For a Vite module that imports styles directly, the CLI prints the import to add.
- Ordinary `upgrade` never migrates CSS imports.
- `upgrade` checks the sha256 of every tarball, internal versions and the installed external peers
  before writing; it rewrites every specifier, pre-rewrites the npm lock, installs and verifies. A
  failure restores every file (exit 1); old tarballs are removed only after success.
- Conflicts from `--add` are listed and nothing is written (exit 2): `upgrade` has no `--force`.

### Upgrade or check a GitHub Release

Use a CLI version that supports `gh:<tag>` and install the GitHub CLI (`gh`) with read access to
`egdev6/egdev-design-system`. Use the exact tag of the release:

```text
egdev-ds status apps/hub --from gh:<tag>
egdev-ds upgrade apps/hub --from gh:<tag> --dry-run
egdev-ds upgrade apps/hub --from gh:<tag>
```

Both commands download `release.json` and the tarballs to a temporary directory, verify the
SHA-256 of every tarball, then use the same flow as for a local folder. A missing or mismatched
asset fails before any app change or install. Temporary downloads are removed when the command
finishes. `status` only compares and reports; a dry run still downloads but does not touch the app.

`--offline` only applies to the package manager. With no network or for `init` and `doctor`, use
`--from <dir>`: download `release.json` and all the tarballs of the same GitHub Release into one
folder first if needed. Local-folder usage and defaults are unchanged.

### Apps in a pnpm or npm workspace

`init` and `upgrade` also work for an app that is one package of a pnpm or npm workspace, such as `app/` in a pnpm
workspace. Run them from the workspace root with the app as `<project>`, or from inside the app:

```text
egdev-ds init app --dry-run               # the plan names the root and every root file it would write
egdev-ds upgrade app
```

- The app must be **listed in the workspace packages** (`packages` in `pnpm-workspace.yaml` for pnpm, `workspaces` in
  `package.json` for npm) and must have no lockfile of its own. An app that is not listed is refused with exit 2
  and nothing written. The workspace root keeps the lockfile and, for pnpm, `pnpm-workspace.yaml`.
- **In the app:** the vendored tarballs (`<app>/vendor/egdev`), the dependencies, `scripts.ds:doctor`, `egdev-ds.json`,
  `.mcp.json`, the CSS entry and the guides, as for any app. In an npm workspace the `.mcp.json` server path points
  to the hoisted package at the workspace root (for example `../node_modules/@egdev/mcp/dist/index.js`); pnpm keeps the
  app path, because `<app>/node_modules/@egdev/mcp` links into the root store.
- **In the workspace root,** and only there: the `@egdev/*` override entries. pnpm pins every selected package in
  `pnpm-workspace.yaml` (or `pnpm.overrides` of the root `package.json` when that object exists), with paths
  relative to the root: `file:./app/vendor/egdev/…`. npm gets an entry in the root `package.json` `overrides` for
  the internal dependency only (`@egdev/system` when `mcp` is selected), written like the app's own dependency, because npm
  resolves a root override's path from the app folder: `file:./vendor/egdev/…`. The CLI never writes `packageManager` or
  `strictPeerDependencies` at the root, and never removes `node_modules` there.
- **The install** runs from the workspace root and updates the root lockfile; every vendored integrity is verified
  against it. A failure restores every file, the root's included.
- **The plan shows `../` paths** for root files (`edit    ../pnpm-workspace.yaml  overrides.@egdev/ui = …`), the header
  names the root (`egdev-ds init app (pnpm workspace: .., vite, native)`) and `--json` adds `"workspaceRoot": ".."`.
  `--dry-run` writes nothing, the root included.
- **One vendored set serves the whole workspace:** overrides apply to every package, so a second app that vendors its own
  tarballs would re-point the first. The CLI refuses it as a conflict (`init`) or a foreign override (`upgrade`); `init --force`
  replaces only the conflicting value, which re-points any other app's pin.
- `egdev-ds doctor` and `egdev-ds status` read the root the same way. A workspace app with its own lockfile is its own
  root and keeps the single-package behavior.

### Flags shared by `init` and `upgrade`

| Flag | Effect |
| --- | --- |
| `--from <dir>` | The release folder. |
| `--dry-run` | Print the plan and leave the app untouched, `node_modules` included. |
| `--json` | Print one JSON document on stdout. |
| `--no-install` | Skip the install and print the command to run. Integrities stay unverified. |
| `--offline` | Add `--offline` to the install. |
| `--allow-dirty` | Accept a release packed from a dirty tree (`"dirty": true` in `release.json`). |

Exit codes: `0` success or already current; `1` failed and rolled back, an unreadable release, or
doctor errors; `2` misuse, conflicts or a refused precondition, with nothing written. The CLI never
runs `git`: review the diff before committing.

## Component stylesheets

Load `@egdev/ui/styles.css` after the tokens when using UI:

| CSS mode | Imports in order |
| --- | --- |
| Tailwind | `tailwindcss`, `@egdev/tokens/theme.css`, `@egdev/ui/styles.css` |
| Native | `@egdev/tokens/tokens.css`, `@egdev/ui/styles.css` |

`doctor` reports DS030 for missing required imports and DS031 for mixing token modes or omitting
the Tailwind import before the theme. The UI stylesheet carries the TopBar container queries.

## Stacking in apps

Use the [stacking scale](../tokens-reference.md#stacking-layers) by role: for example, use
`z-modal` in Tailwind or `z-index: var(--z-index-modal)` in CSS for an app drawer and its scrim.
Keep `0`–`9` and negative integers for local stacking in a context you own. Equal layers in the
same context follow DOM order. A layer cannot lift descendants out of a stacking context created
by a transformed, filtered or isolated host.

If the app needs an intermediate layer not supplied by the design system, declare
`--z-index-app-<name>` in the configured `themeDirectory` and use `var(--z-index-app-<name>)` in
app CSS. Use `@theme` there if you also want a Tailwind utility. If several apps need the
same layer, [request a shared token](consumer-requests.md). DS053 warns about `z-index` integer
literals of 10 or more outside `themeDirectory` and `var()` in scanned CSS; it does not scan
Tailwind class strings or JSX inline styles.

## WebTemplate canvas

`WebTemplate` is a transparent page frame. The app owns the document canvas, inherited text and
fonts, and any decorative layers. A `pro` section and the transparent areas of a `show` section
reveal that backdrop. Installing the packages or running `egdev-ds init` does not paint the canvas.

Load the [token and UI stylesheets](#component-stylesheets) for your mode.

Add this rule to your app's global CSS after the imports:

```css
body {
  background-color: var(--color-bg-canvas);
  color: var(--color-fg-default);
  font-family: var(--font-sans);
}
```

The active tokens must be in scope on `body` or an ancestor such as `:root`. A register set only on
a descendant of `body` cannot change the body's paint. Current packages resolve the canvas token to
Grafito. The same rule will use the website's black canvas when [the website register (#608)](https://github.com/egdev6/egdev-design-system/issues/608)
is available and in scope; apps keep Grafito. Keep the canvas tied to its token, not a scrim,
an effects color, or a hard-coded substitute.

## Next.js App Router

The UI package preserves module boundaries and client directives, so a Server Component page
that imports `@egdev/ui` directly now builds (covered by the packed CLI consumer test since #756).
The verified pattern for rendering and hydration is still a client entry in your app for App
Router routes, re-exporting only the UI symbols the route needs:

```tsx
// src/app/ui-client.ts
'use client';

export { Badge } from '@egdev/ui';
```

```tsx
// src/app/page.tsx — a Server Component
import { Badge } from './ui-client';

export default function Page() {
  return <Badge>Available</Badge>;
}
```

Alternatively, import `@egdev/ui` inside an app-local Client Component wrapper. Pass supported
serializable props from the server route; keep callbacks and client state inside the wrapper.
Keep global [stylesheet imports](#component-stylesheets) in the app layout's shared CSS entry
(for example, `src/app/globals.css`).

`Badge` is a Client Component in this setup and can still render in the initial server HTML.
The client entry does not disable SSR or require `dynamic(..., { ssr: false })`.

## Manual fallback

Run this from an empty folder. `EGDEV_RELEASE_DIR` must point at the folder written by
`pnpm release:pack` in the design system repository. The tarballs get the same
`vendor/egdev/egdev-<pkg>-<version>-<commit7>.tgz` names that `egdev-ds` uses, so a manual install
can be upgraded by the CLI later.

```sh
set -euo pipefail

: "${EGDEV_RELEASE_DIR:?set EGDEV_RELEASE_DIR to the folder written by pnpm release:pack}"

# 1. Verify each tarball against release.json and copy it as
#    vendor/egdev/egdev-<pkg>-<version>-<commit7>.tgz. Prints the two file names.
mkdir -p vendor/egdev src
files=$(node - "$EGDEV_RELEASE_DIR" tokens ui <<'JS'
const { createHash } = require('node:crypto');
const { copyFileSync, readFileSync } = require('node:fs');
const { join } = require('node:path');
const [release, ...names] = process.argv.slice(2);
const record = JSON.parse(readFileSync(join(release, 'release.json'), 'utf8'));
if (record.dirty) {
  console.error(`Warning: ${release} was packed from a dirty tree.`);
}
const files = names.map((name) => {
  const entry = record.packages.find((item) => item.name === `@egdev/${name}`);
  if (!entry) {
    throw new Error(`release.json does not list @egdev/${name}`);
  }
  const source = join(release, entry.file);
  if (createHash('sha256').update(readFileSync(source)).digest('hex') !== entry.sha256) {
    throw new Error(`${entry.file}: sha256 differs from release.json`);
  }
  const file = `egdev-${name}-${entry.version}-${record.commit.slice(0, 7)}.tgz`;
  copyFileSync(source, join('vendor/egdev', file));
  return file;
});
console.log(files.join(' '));
JS
)
read -r tokens ui <<<"$files"

# 2. package.json: `file:` dependencies, React peers and the pinned package manager.
cat > package.json <<JSON
{
  "name": "egdev-consumer",
  "private": true,
  "type": "module",
  "packageManager": "pnpm@10.34.6",
  "dependencies": {
    "@egdev/tokens": "file:./vendor/egdev/${tokens}",
    "@egdev/ui": "file:./vendor/egdev/${ui}",
    "react": "19.3.0",
    "react-dom": "19.3.0"
  },
  "devDependencies": {
    "@tailwindcss/vite": "4.3.3",
    "tailwindcss": "4.3.3",
    "vite": "8.3.4"
  }
}
JSON

# 3. pnpm-workspace.yaml: route the cross-package peers to the same tarballs. Without the
#    overrides, `@egdev/ui` asks the registry for `@egdev/tokens` instead of reading the tarball.
cat > pnpm-workspace.yaml <<YAML
overrides:
  '@egdev/tokens': 'file:./vendor/egdev/${tokens}'
  '@egdev/ui': 'file:./vendor/egdev/${ui}'
YAML

# 4. One Vite build per CSS mode; EGDEV_CSS_MODE selects the mode.
cat > vite.config.ts <<'TS'
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

const tailwind = process.env.EGDEV_CSS_MODE === 'tailwind';

export default defineConfig({
  plugins: tailwind ? [tailwindcss()] : [],
  build: {
    outDir: tailwind ? 'dist/tailwind' : 'dist/native',
    emptyOutDir: true,
    rolldownOptions: {
      input: tailwind ? 'src/with-tailwind.css' : 'src/without-tailwind.css',
      output: { assetFileNames: 'styles.css' }
    }
  }
});
TS

# 5. Mode A: Tailwind in the consumer, tokens as the `@theme` source.
cat > src/with-tailwind.css <<'CSS'
@import "tailwindcss";
@import "@egdev/tokens/theme.css";
@import "@egdev/ui/styles.css";
CSS

# 6. Mode B: no Tailwind in the consumer, the compiled token artifact instead.
cat > src/without-tailwind.css <<'CSS'
@import "@egdev/tokens/tokens.css";
@import "@egdev/ui/styles.css";
CSS

# 7. Install exactly the packed tarballs. --strict-peer-dependencies turns a missing or
#    conflicting peer (React, @egdev/tokens) into a failed install instead of a warning.
pnpm install --ignore-scripts --no-frozen-lockfile --strict-peer-dependencies

# 8. Both CSS modes must build from the installed tarballs.
EGDEV_CSS_MODE=tailwind pnpm exec vite build
EGDEV_CSS_MODE=native pnpm exec vite build
```

`scripts/package-release.test.mjs` runs that block verbatim, from an empty temporary folder,
against the tarballs produced by a real `pnpm release:pack` into a temporary output folder, and
asserts that the install and both builds succeed. This is the only executable `sh` block in the
guide; apply the [canvas rule](#webtemplate-canvas) separately in your app's CSS.

### Why each step is required

1. **Verify and copy the tarballs.** The sha256 check proves the files are the ones `release:pack`
   recorded. A `file:` dependency pointing into the design system repository would keep the
   consumer coupled to a checkout path; copying into `vendor/egdev/` makes it reproducible from its
   own tree. The `<version>-<commit7>` name changes with every release, so npm never keeps a stale
   integrity, and the commit shows in `package.json` diffs.
2. **`file:` dependencies.** Both `@egdev` packages are installed from the `.tgz` files
   themselves, so the consumer gets exactly the compiled `dist/` and stylesheets that
   `release:pack` verified, with no registry lookup and no workspace link.
3. **Overrides.** `@egdev/ui` declares `@egdev/tokens` as a peer. pnpm uses the exact vendored
   tarball rather than a registry version or a `link:` into a workspace.
4. **CSS modes.** The packages never inject global CSS from JavaScript; the consumer imports what
   it uses. Both modes ship from the same tarballs:
   - **Mode A — Tailwind in the consumer.** `@import "tailwindcss"` first, then
     `@egdev/tokens/theme.css` (the `@theme` source) and `@egdev/ui/styles.css`.
     Utilities written in consumer templates are generated by the consumer.
   - **Mode B — no Tailwind in the consumer.** `@egdev/tokens/tokens.css` is the compiled native
     artifact. `@egdev/ui/styles.css` carries the component styles and utilities, so no
     Tailwind pipeline is needed.

   In both modes the tokens declare `color-scheme: dark` on `:root`, because the system ships a
   single dark theme: native scrollbars, form controls and other browser UI render dark. An app
   rule for `color-scheme` on `:root` has the same specificity, so whichever stylesheet loads last
   wins.
5. **`--strict-peer-dependencies`.** The React and `@egdev/tokens` peers are checked at
   install time. A consumer that silently installs an untested React version is the failure mode
   this flag removes.

### Verify the install

After the block succeeds, the packages in `node_modules/@egdev/` are real installs, not workspace
links, and no installed manifest mentions `workspace:`:

```text
node_modules/@egdev/tokens   -> vendor/egdev/egdev-tokens-<version>-<commit7>.tgz contents
node_modules/@egdev/ui       -> vendor/egdev/egdev-ui-<version>-<commit7>.tgz contents
dist/tailwind/styles.css     -> mode A output
dist/native/styles.css       -> mode B output
```

### Upgrading a manual install

`egdev-ds upgrade` handles it: the names already follow its convention. Add `--add cli` to vendor
the CLI as well. By hand instead:

1. Run `pnpm release:pack` again in the design system repository. The folder is emptied on every
   run, so it never mixes two releases.
2. Replace **all** the tarballs in `vendor/egdev/` with step 1 of the block, update the file names
   in `package.json` and `pnpm-workspace.yaml`, and remove the old tarballs. The packages pin each
   other to the versions packed in the same run, so a partial replacement fails the strict peer
   check.
3. Repeat steps 7 and 8 of the block (`pnpm install` then both builds). Commit the updated tarballs
   with your product. The `@egdev` packages come from those tarballs; other dependencies may be
   fetched from a registry during installation.
