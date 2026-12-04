# #705 — Workspace `init` and `upgrade` implementation evidence

Scope: the [approved proposal](705-init-upgrade-in-workspaces.md) (S4 of [`odd/tasks/tooling-702-705.md`](../../../odd/tasks/tooling-702-705.md)), its AC37, and the step 0 check that gated npm. The unit tests of AC31 to AC36 and the code differences from the draft are in the proposal's [implementation record](705-init-upgrade-in-workspaces.md#implementation-record-t4); this page records what only the real package managers can show.

## Step 0: real npm, before any npm code

Run by the parent on 4 December 2026 (`odd/tasks/tooling-702-705.md` L2), with npm 11.19.1, offline, in a scratch workspace: a root `package.json` with `"workspaces": ["app"]`; `app/vendor/egdev/egdev-tokens-0.13.0.tgz`; an app that depends on that tarball and on a scratch package `@x/uses-tokens`, which depends on the registry range `@egdev/tokens@0.13.0`.

| Root `overrides["@egdev/tokens"]` | `npm install` | Resolution |
| --- | --- | --- |
| `file:./app/vendor/egdev/egdev-tokens-0.13.0.tgz` (root-relative) | exit 254, `ENOENT … /app/app/vendor/egdev/…` | npm resolved the override against the app folder |
| `file:./vendor/egdev/egdev-tokens-0.13.0.tgz` (app-relative) | exit 0 | `node_modules/@egdev/tokens` → `file:app/vendor/egdev/…` 0.13.0; the transitive dependency is satisfied by the same node |
| `$@egdev/tokens` | exit 0 | the same resolution; undocumented when the root declares no such dependency |

Result: the proposal's reading of arborist predicted that a root-relative literal *probably* resolves, through a manifest-cache coupling rather than a documented contract. The observation refuted it: npm resolves a root override path from the folder of the app that depends on it. npm workspace support therefore shipped with the **app-relative** form (`file:./vendor/egdev/<file>`, identical to the app's own specifier), pnpm kept root-relative paths in `pnpm-workspace.yaml`, and the #604 doctor rule that accepted the root-relative npm form was fixed (DS010 reports it with the form to write; DS016 suggests the app's own specifier). The proposal's decision table row "Implement npm as proposed" applied, with that one change of form.

## AC37: real pnpm and npm workspace consumers

`node --test --test-name-pattern='AC37' scripts/cli-consumer.test.mjs`, also part of `pnpm test:cli:consumer`. It packs the built workspace into a scratch folder (release A) and derives release B from the same tarballs under another commit, as AC19 does; then each consumer runs the flow below with the real package manager, from the real tarballs and the real registry for everything else.

### Fixture and provenance

- Observed: Node v24.22.2, npm 11.19.1, pnpm 10.34.6, Vite 8.3.4, React and React DOM 19.3.0, TypeScript 6.0.3, PostCSS 8.5.29. Release record `ee05e5a1d682a827f81b2a97778639d1ec125937`, `dirty: true` (the uncommitted #702 to #705 work); packages `@egdev/tokens` 0.13.0, `@egdev/ui` 0.23.1, `@egdev/system` 0.26.1, `@egdev/mcp` 0.4.30, `@egdev/cli` 0.10.0.
- The layout follows Guasa, the app that motivated the issue: `app/` beside `packages/*` in a workspace whose root holds an empty `.git` folder (the boundary `egdev-ds` searches up to). `packages/shared` is a second member the design system never touches, so the installs run over a real multi-package workspace. The app has no lockfile, no `packageManager` and nothing vendored.
  - **pnpm:** the root `package.json` pins `pnpm@10.34.6`; `pnpm-workspace.yaml` lists `packages/*` and `app`; no root lockfile.
  - **npm:** the root `package.json` declares `workspaces: ["packages/*", "app"]` and a minimal root `package-lock.json`.
- The version of each manager is read inside the workspace root, where the pin decides it. A bare `pnpm --version` outside a pinned folder is not the version the test uses: on the verifying machine `pnpm` is a Corepack shim, and outside a pinned folder it printed 11.28.10 in an ordinary shell and 12.26.0 with the test's fresh Corepack cache.

### The flow, asserted for each manager

1. `init app --from <release A>` from the workspace root. pnpm runs the repository's `bin/egdev-ds.mjs`; npm bootstraps from the `@egdev/cli` tarball with `npm exec --yes --package=<tarball>`, as the AC19 npm consumer does. The text plan reads `egdev-ds init app (<manager> workspace: .., vite, native) from …` and the run ends `Initialized at ee05e5a; 5 vendored integrities verified.`
2. The layout, read from the manager's own files: the five tarballs sit under `app/vendor/egdev` and nowhere else; the app has no lockfile, no `overrides` and no `packageManager`, and its dependency specifiers are `file:./vendor/egdev/<file>`; the root keeps the lockfile and the overrides (below). `app/.mcp.json` names the server script by a path that exists from the app (`node_modules/@egdev/mcp/dist/index.js` for pnpm, `../node_modules/@egdev/mcp/dist/index.js` for npm, [the finding below](#finding-and-fix-ds050-in-an-npm-workspace)), and `node <that path>` run from the app starts the server.
3. `ds:doctor` from the app, through the manager's script: exit 0, no warning and a header `egdev-ds doctor . (<manager> workspace: .., vite, native)`.
4. The app's `build` script (`vite build`) writes `app/dist/index.html`.
5. `upgrade .` from inside the app, against release B: `Upgraded to 0fbc729; 5 vendored integrities verified.` The layout assertions run again; no file the CLI wrote (root and app manifests, lockfile, `pnpm-workspace.yaml`) still mentions release A.
6. `ds:doctor` again, then a second `upgrade .`: `Already at 0fbc729; 5 vendored integrities verified; no changes.`
7. A frozen reinstall from the root (`npm ci`, `pnpm install --frozen-lockfile`) succeeds, leaves the lockfile byte for byte as it was, and `ds:doctor` reports the same again.

### Result

| Run | Outcome |
| --- | --- |
| `node --test --test-name-pattern='AC37' scripts/cli-consumer.test.mjs` | exit 0, 3 passed (the parent and two consumers): pnpm 9.2 s, npm 16.8 s |
| `pnpm test:cli:consumer` | exit 0, 12 passed, 118 s: Website #389 (2 flows), AC19 (the npm UI-only consumer and the four production cascades, unchanged) and AC37 (pnpm 8.7 s, npm 12.1 s) |

| Manager | `ds:doctor` after `init`, after `upgrade` and after the frozen reinstall |
| --- | --- |
| pnpm 10.34.6 | `0 errors, 0 warnings, 4 skipped.` (DS014, DS017, DS051 and DS052 skip without `--from` or `design/system.md`) |
| npm 11.19.1 | `0 errors, 0 warnings, 4 skipped.`, as pnpm. Before [the DS050 fix](#finding-and-fix-ds050-in-an-npm-workspace) it was `0 errors, 1 warning, 4 skipped.`, the warning being DS050 |

**Base reference.** The base CLI (`HEAD` before #705, extracted with `git archive`) refuses both layouts at the first step: `egdev-ds init app --from <release> --allow-dirty` in the pnpm and in the npm workspace exits 2 with `Cannot detect the package manager: add a lockfile or packageManager.` and writes nothing. That is the failure the test's first `init` would report on the old code.

### What the real managers wrote

**npm 11.19.1** (the root `package-lock.json` after `init`; the same shape after `upgrade`, with the new commit in each path):

- Root `package.json`: `overrides` holds exactly `{ "@egdev/system": "file:./vendor/egdev/egdev-system-0.26.1-ee05e5a.tgz" }`, the app-relative form of the step 0 result, for the transitive `@egdev/mcp → @egdev/system` edge. No other key changed.
- Every `@egdev/*` entry is `node_modules/@egdev/<name>` with `resolved: "file:app/vendor/egdev/<file>"`, root-relative and **without** `./`, an `integrity` that `doctor` (DS012) compares with the tarball, and `dev: true` for `system`, `mcp` and `cli`. No entry resolves to a registry URL.
- The member entry `packages["app"]` holds `name`, `dependencies` and `devDependencies` with the app's own specifiers, `file:./vendor/egdev/<file>`; `node_modules/@consumer/app` is `{ "resolved": "app", "link": true }`.
- The root entry `packages[""]` records `name` and `workspaces` and **no** `overrides`.
- Hoisting: all five packages sit in the root `node_modules/@egdev/`, and `app/node_modules` does not exist. `@egdev/mcp`'s dependency on `@egdev/system` is satisfied by the same vendored node.
- These are the shapes the proposal assumed for the lock rewrite: `file:app/vendor/…` recognized through the app prefix, the member entry rewritten, and `resolved` written back root-relative.

**pnpm 10.34.6:**

- Root `pnpm-workspace.yaml`: `overrides:` holds the five packages as `'@egdev/<name>': 'file:./app/vendor/egdev/<file>'`, root-relative, as Guasa has them by hand. No `strictPeerDependencies` and no `packageManager` is written, and the root `package.json` keeps its three keys.
- `pnpm-lock.yaml` records the same root-relative values in its `overrides:` block and keys each package `'@egdev/<name>@file:app/vendor/egdev/<file>'`, with no `./`.
- The install covers the whole workspace, root and members; `app/node_modules/@egdev/<name>` are symlinks into `node_modules/.pnpm/@egdev+<name>@file+app+vendor+egdev+<file>/…` at the root.
- `pnpm install --frozen-lockfile` reports `Lockfile is up to date, resolution step is skipped` and leaves the lock unchanged.

### Scratch observations outside the test

Run once by hand in a scratch workspace with the same releases (npm 11.19.1; every command exit 0):

- After `init` and `upgrade`, `npm ci` from the root added 186 packages, accepted the lock and left `package-lock.json`, the root `package.json` and the app `package.json` byte-identical.
- `npm install` run from `app/`, and `npm install -w app` run from the root, left the same three files byte-identical, so the entry points agree on the tree and the lock.
- `egdev-ds upgrade .` from inside the app and `egdev-ds upgrade app` from the root both worked; `egdev-ds status app` printed `egdev-ds status app (npm workspace: .., vite, native)` and, for pnpm, `"packageManager": "pnpm"` with `"workspaceRoot": ".."` in `--json`.

### Step 0 cases, against what has been observed

| Case | Question | Evidence |
| --- | --- | --- |
| A | Does the first install resolve the transitive edge to the vendored tarball? | Yes: the first `npm install` of `init` ends with every `@egdev/*` entry resolved to a `file:` path and `doctor` accepting version and integrity. Not repeated with `npm install --offline`. |
| B | Is the lock stable, and does `npm ci` accept it? | Yes: the frozen reinstall step of AC37 and the scratch `npm ci`. |
| C | The `$` override form | Parent's step 0 only: it resolves, undocumented. The CLI does not use it. |
| D | The override relative to the app | Parent's step 0: app-relative installs, root-relative fails with ENOENT. |
| E | Does npm replace the nodes after `upgrade` rewrites the lock and the specifiers? | Yes: the lock holds the new `resolved` paths, the install and the frozen reinstall accept it, and no file mentions release A. The two releases ship byte-identical tarballs under other names, as in AC19, so the check covers the paths, not changed contents. |
| F | Do the entry points agree? | Yes, from the scratch run (install from `app/`, `-w app` from the root). |
| G | The shape of the lock | Recorded above. |

## Finding and fix: DS050 in an npm workspace

**Resolved** in the T5 follow-up of S4 (`odd/tasks/tooling-702-705.md` L7). AC37 found a gap that the unit tests could not: after a clean `init` or `upgrade` in an **npm** workspace, `ds:doctor` exited 0 but printed one warning:

```text
DS050 warning @egdev/mcp is a dependency, but no .mcp.json in the project or an ancestor has an egdev-design-system server whose script exists.
```

### The finding

- Cause: `init` wrote `app/.mcp.json` with the constant `node_modules/@egdev/mcp/dist/index.js` (`MCP_ENTRY`, `packages/cli/src/init.mjs`). npm hoists the workspace's packages to the root `node_modules`, so `app/node_modules` does not exist and the path did not resolve from the app. DS050 resolves the script against the folder of the `.mcp.json` it reads, so it reported exactly that. pnpm was unaffected: `app/node_modules/@egdev/mcp` is a symlink.
- The consequence was real, not cosmetic: `node node_modules/@egdev/mcp/dist/index.js` run from `app/` throws `MODULE_NOT_FOUND`, while the same command run from the workspace root starts the server. An agent started in `app/` could not launch the vendored MCP server from that `.mcp.json`.
- The unit tests did not see it because they assert only doctor **errors** (`doctorErrors`), and the doctor-focused npm fixture of #604 puts `.mcp.json` at the workspace root, where the hoisted path resolves. The consumer test pinned the observed state for npm (`0 errors, 1 warning, 4 skipped.`, warning codes `['DS050']`), so a change in either direction would fail visibly.

### The fix

The open choice was to wire `.mcp.json` to the path where the install put the package, to write it at the workspace root (another entry in the §9.3 root-write list), or to document a known limit. The first was taken: it adds no root write, so the §9.3 list does not change.

- `mcpEntry(workspace, packageManager)` in `packages/cli/src/init.mjs` gives the server entry, and `planMcp` takes it as its third argument. `init` and `upgrade --add mcp` both call it, so the two share one rule. For an npm workspace app the script is `<root reference>/node_modules/@egdev/mcp/dist/index.js`, with `workspace.reference` the root relative to the app: `../node_modules/…` for `app`, `../../node_modules/…` for `apps/hub`. For pnpm, and for every app outside workspace mode, the entry is the constant it was, byte for byte.
- The file stays `<project>/.mcp.json`: no root file is added or written. An existing `egdev-design-system` entry with another path is a conflict as before (`init --force` replaces only that entry; `upgrade` has no `--force`), so an npm workspace app that already holds the plain path is told what to set.
- DS050 needed no change. It reads `.mcp.json` from the project upwards and tests `existsSync(resolve(<folder of that .mcp.json>, script))`, which already accepts `../node_modules/@egdev/mcp/dist/index.js` once the install put the file there. A test pins three cases: the hoisted path is accepted, the plain path below an app without `node_modules` is flagged, and a script name that does not exist is flagged.
- The path is chosen when `init` plans, from the manager's default layout, before any install. Layouts that nothing here observed are not covered: npm keeping the package below the app because another workspace member needs a different version of it, and pnpm with `node-linker=hoisted`. The manual (§6.9) says to edit the entry in those cases; DS050 warns when the path does not exist from the app.

### What the tests show

- Unit, `packages/cli/tests/workspace-write.test.mjs`. Red on the unchanged code, each on the assertion of the `.mcp.json` entry: `init` in an npm workspace app (the path, resolvable from the app, no new root write, no DS050); the nested app `apps/hub` (`../../node_modules/…`); an existing `.mcp.json` (another server stays, an equal entry is kept, the plain path is a conflict that `--force` replaces); and `upgrade --add mcp` in an npm workspace app. Green after the change: 31 of 31 in the file. Passing on the unchanged and on the changed code: `init` in a pnpm workspace app keeps the plain path (PRESERVE), an app with a lockfile of its own inside a workspace keeps it (AC36 PRESERVE), and the DS050 cases above. `packages/cli/tests/upgrade-add.test.mjs` adds a PRESERVE for `upgrade --add mcp` in a single-package app.
- Differential: the two test files run against a copy of the CLI with only the two `planMcp` call sites reverted gave 36 passing and exactly those four failing; against the changed code, 40 of 40.
- Real managers, `scripts/cli-consumer.test.mjs` (AC37): the npm entry of `managers` now expects `0 errors, 0 warnings, 4 skipped.`, like pnpm. After `init` and after `upgrade`, `app/.mcp.json` holds `../node_modules/@egdev/mcp/dist/index.js` for npm and `node_modules/@egdev/mcp/dist/index.js` for pnpm, the file exists from the app, `@egdev/mcp` sits below the app only with pnpm, and `node <path>` run from the app (stdin closed) exits 0 instead of failing with `MODULE_NOT_FOUND`.

## Preservation

T5 integration, before the DS050 fix: `pnpm test:cli` passed 376 of 376, `pnpm test:cli:consumer` 12 of 12 (the AC19 consumers and Website #389 unchanged), `pnpm test:package-pilot` 27 of 27 and `pnpm test:mcp` 101 of 101. The refactor of the consumer test moved the app files of `npmViteConsumer` into a shared `viteApp` helper with identical output.

After the DS050 fix: `pnpm test:cli` 383 of 383 (the 376 plus seven new tests), `pnpm test:cli:consumer` 12 of 12, `pnpm test:mcp:packed` exit 0, `pnpm lint` and `pnpm typecheck` exit 0. `pnpm test:package-pilot` and `pnpm test:mcp` were not run again: the fix touches neither package.

`pnpm test:mcp:packed` failed on this machine before (CI does not run it). Its temp consumer sat outside the repository, so Corepack ran its default pnpm (11), which appends `/v11` to the `--store-dir` that the repository's pnpm 10 had printed, and the offline install stopped with `ERR_PNPM_NO_OFFLINE_TARBALL`. The test now pins the consumer's `packageManager` to the version in the root `package.json`.
