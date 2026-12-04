# #705 — `init` and `upgrade` for an app in a pnpm or npm workspace

Status: **Approved** by the owner on 4 December 2026 for pnpm and npm, with the amendment wording of D1 and the npm override form of the [Step 0 result](#step-0-result-parent-4-december-2026) ([`odd/tasks/tooling-702-705.md`](../../../odd/tasks/tooling-702-705.md) L2 and L3). Implemented in T4; the [implementation record](#implementation-record-t4) lists the differences from the draft below.

[Issue #705](https://github.com/egdev6/egdev-design-system/issues/705), follow-up to [#604](https://github.com/egdev6/egdev-design-system/issues/604) · contract it amends: [CLI manual](../../distribution/egdev-ds-cli.md) §5.1 rule 6 and §9.3, and the [Workspaces section of the CLI README](../../../packages/cli/README.md#workspaces)

Labels follow the manual: **[E]** is evidence observed in a cited file or source; **[I]** is a proposal or inference.

## Proposal in short

- `init` and `upgrade` (and, read only, `status`) resolve the workspace root with the helper #604 added, `findWorkspaceRoot`, bounded by the repository root. They work in **workspace mode** when the app has no lockfile of its own and is listed in the root's workspace packages.
- In workspace mode they write, outside `<project>`, **only** the root's `@egdev/*` override entries (`pnpm-workspace.yaml` for pnpm, `package.json` `overrides` for npm) and the root lockfile. Everything else stays in the app: tarballs under `<app>/vendor/egdev`, dependencies, scripts, `egdev-ds.json`, `.mcp.json`, CSS entry and guides.
- Override values are **relative to the root** (`file:./app/vendor/egdev/…`). App dependencies stay relative to the app (`file:./vendor/egdev/…`).
- The package manager runs from the root and updates the root lockfile. The CLI deletes nothing outside `<project>`.
- The plan, `--dry-run` and `--json` show every root write with a `../` path and name the root, as `doctor` does.
- The pnpm layout already exists by hand in Guasa. The npm layout is modelled from source only, so the **npm half ships only if a real-npm scratch check passes**; otherwise pnpm ships alone and npm workspaces get a dedicated refusal.

## Evidence

### What refuses today, and what #604 already built [E]

- `init` and `upgrade` read the app alone: `detectPackageManager(project, manifest)` (`packages/cli/src/init.mjs:513`, `packages/cli/src/upgrade.mjs:162`). An app with no lockfile and no `packageManager` of its own gets `Cannot detect the package manager: add a lockfile or packageManager.` with exit 2 and nothing written (`packages/cli/src/detect.mjs:56-88`). The issue's case is Guasa, with its app in `app/`.
- #604 gave `doctor` the pieces this needs: `findWorkspaceRoot` (`detect.mjs:120`), `detectWorkspacePackageManager` (`:141`), `rebaseSpec` and `rootRelativeSpec` (`:196`, `:207`), the `root` parameter of `checkLockfile` (`packages/cli/src/lockfile.mjs:38`) and the workspace logic in `doctor.mjs:581-668`.
- Manual §5.1 rule 6 ends on the open item: "Resolving the root for the two writing commands needs its own amendment, because they write inside `<project>` only (§9.3)" (`docs/distribution/egdev-ds-cli.md:243`). §9.3 says "Every write target resolves inside `<project>`" (`:540`).

### Where writes are confined today [E]

- `assertSafeTarget(project, path)` refuses any `..` segment (`packages/cli/src/apply.mjs:59-63`) and any symlink, hard link or non-file (`:73`). `transact` snapshots every write and `watch` file and restores them byte for byte on failure (`:146`).
- `runInstall` removes `<project>/node_modules/@egdev` and spawns the package manager in `<project>` (`init.mjs:242-246`).
- npm `overrides` are written into the app's `package.json` (`packages/cli/src/manifest.mjs:167`). pnpm overrides go to the app's `pnpm-workspace.yaml`, created with `strictPeerDependencies: true` when missing (`packages/cli/src/pnpm-workspace.mjs:134`), and `packageManager` is pinned to `pnpm@10.34.6` when absent (`manifest.mjs:178`).
- `verifyLock` reads the app's manifest, workspace file and lockfile (`init.mjs:181`). `rewriteNpmLock` rewrites only the root `""` entry's specifiers (`lockfile.mjs:166`) and only entries whose `resolved` already reads `file:(./)?vendor/…` (`:182`): a root lock holds `file:app/vendor/…`, so it would match none.

### The pnpm layout is already in the wild [E]

Guasa (`/home/egdev/proyectos/guasa`), an app in `app/` of a pnpm workspace, vendored by hand:

- `pnpm-workspace.yaml:1-14`: `packages` lists `packages/*` and `app`, and `overrides:` pins all five packages as `'@egdev/ui': 'file:./app/vendor/egdev/egdev-ui-0.10.0-5239419.tgz'`.
- `app/package.json:15-16,31-33`: the dependencies are `file:./vendor/egdev/egdev-…tgz`, relative to the app.
- `pnpm-lock.yaml:296-297`: `'@egdev/ui@file:app/vendor/egdev/egdev-ui-0.10.0-5239419.tgz'` with `resolution: {integrity: sha512-…, tarball: file:app/vendor/egdev/…}`, and `:2890` `'@egdev/tokens': file:app/vendor/egdev/egdev-tokens-0.6.1-5239419.tgz` inside a snapshot.
- The root `package.json:8` pins `pnpm@11.28.10`, so DS003 already warns about the design system's `pnpm@10`.

So pnpm accepts root-relative override values with app-relative dependencies, and writes root-relative `file:` paths in the root lockfile. Two gaps: a human or agent wrote that layout, not the CLI, and pnpm 10.34.6, the pin the design system tests, has not been run on it.

### The npm layout is modelled, not observed [E and I]

- No consumer is an npm workspace. Nexo's `apps/hub` has its own lockfile and nothing above it declares `workspaces`.
- #604 modelled the npm lock from arborist's source (`packages/cli/tests/helpers.mjs:485-540`): `resolved: "file:app/vendor/…"` without `./`. DS016 already tells the owner to write `file:./app/vendor/…` at the root. The issue states the check was never run against a real npm install.
- npm's documentation says overrides are read from the root only: "Overrides are only considered in the root `package.json` file for a project. Overrides in installed dependencies (including workspaces) are not considered in dependency tree resolution", and values may be `file:` specifiers (npm 11.19.1, `docs/content/configuring-npm/package-json.md:873-874,888-889`).
- Reading arborist in npm 11.19.1 (Node 24.22.2), `node_modules/@npmcli/arborist/lib/`:
  1. `from-path.js:9-18`: for an edge that carries an override, the base for a relative `file:` spec is the **root's realpath**, "to allow things like overriding a dependency with a tarball file that's a relative path from the project root". `dep-valid.js` and the prefetch at `arborist/build-ideal-tree.js:1114-1121` use it.
  2. `arborist/build-ideal-tree.js:1161`, `#nodeFromEdge`, builds the node for a missing or invalid edge and resolves **`edge.spec` against `edge.from.path`**, the dependent's own folder. `edge.spec` is the override value when one applies (`edge.js:205-228`).
  3. `#fetchManifest` caches manifests by `spec.raw` (`build-ideal-tree.js:1328-1347`), and `spec.raw` is `name@rawSpec` whatever the base path is (`node_modules/npm-package-arg/lib/npa.js:158-161`). The prefetch in point 1 is commented "This is somehow load bearing" (`build-ideal-tree.js:1115-1117`). A manifest prefetched against the root can therefore satisfy the later lookup that used the dependent's folder [I].
  4. `$name` override values are looked up in the **root** package's dependencies and, when absent there, in the **dependent's own** package (`edge.js:207-226`). For the edge `@egdev/mcp → @egdev/system` the dependent is the packed `@egdev/mcp`, whose range for `@egdev/system` is not a tarball. A `$` reference cannot carry the tarball path in a workspace whose root does not declare `@egdev/system`, which is why DS016 asks for the path.
- Net [I]: a literal root-relative override *probably* resolves, through the coupling in point 3 rather than by a documented contract. The single-package case passes in CI (AC19), but there the app is the root and the two bases coincide, so that run says nothing about a workspace member. Only a real install settles it, on each npm minor the project supports.

## Detection

### When workspace mode applies

`init` and `upgrade` use workspace mode when **all** hold:

1. `findWorkspaceRoot(project)` returns a directory other than `<project>`: the nearest folder from `<project>` upwards, `<project>` included, holding a `pnpm-workspace.yaml` or a `package.json` with `workspaces`, never above the repository root (the nearest `.git` ancestor, or `<project>` alone without one). This is exactly the #604 helper; a single-package app and a one-package workspace (`packages: [.]`) keep `root === project`.
2. `<project>` has neither `package-lock.json` nor `pnpm-lock.yaml`. A project with a lockfile of its own is its own root for the writing commands, as before, so those apps behave byte for byte as today. This is the same test `doctor` uses to choose the lockfile (`doctor.mjs:667-668`).
3. `<project>` is **listed** in the workspace definition of the root: `packages` in `pnpm-workspace.yaml` for pnpm, `workspaces` (an array, or an object with a `packages` array) in `package.json` for npm.

The package manager is `detectWorkspacePackageManager` as `doctor` uses it: the app's own signals first (a `packageManager` pin), then the root's (lockfile, then `packageManager`). Manual §5.1 rules 2 and 5 apply to the root: both lockfiles, yarn and bun are refused as before.

### Membership matcher

No glob library and no deprecation warnings: a small matcher, tested, in `detect.mjs`.

- Each pattern is trimmed, loses a leading `./` and a trailing `/`, and a leading `!` marks an exclusion. Segments are literal, `*` (any characters within one segment) or `**` (zero or more segments).
- The project, as a `/`-separated path from the root (`app`, `apps/hub`), is listed when some inclusion matches and no exclusion does.
- A pattern using any other glob syntax (`?`, `[…]`, `{…}`, `(…)`) never matches. The refusal below tells the owner to add a plain entry. pnpm ignores `package.json` `workspaces`, so for pnpm only `pnpm-workspace.yaml` counts.

## What is written where

For the app at `app` below the root. `<file>` is `vendor/egdev/egdev-<pkg>-<version>-<commit7>.tgz`. `init` writes `file:./<file>` in the app and `file:./<app>/<file>` in the root. `upgrade` keeps the folder and the `file:` or `file:./` style each location already uses, as it does today.

| What | In `<project>` | In the workspace root |
| --- | --- | --- |
| Tarballs | `copy` to `<file>`; old ones removed after success | nothing |
| `package.json` | `dependencies`, `devDependencies`, `scripts.ds:doctor` as `file:./<file>`, React peers when absent. No `overrides`, no `packageManager` | nothing |
| pnpm overrides | nothing | `pnpm-workspace.yaml` `overrides:`, or the root `package.json` `pnpm.overrides` when that object already exists: **every** selected package, `'@egdev/ui': 'file:./app/vendor/egdev/egdev-ui-….tgz'` |
| npm overrides | nothing | root `package.json` `overrides`: only the internal dependencies, today `@egdev/system` when `@egdev/mcp` is selected, `"@egdev/system": "file:./app/vendor/egdev/egdev-system-….tgz"`. `--packages tokens,ui` writes no root manifest at all |
| `strictPeerDependencies`, `packageManager` | not written | **not written**: a global pnpm setting or pin would change every package of the workspace |
| Lockfile | none | root `pnpm-lock.yaml` or `package-lock.json`: written by the install; for npm also pre-rewritten, see below |
| `egdev-ds.json`, `.mcp.json`, CSS entry, `CONTRIBUTING.md`, `AGENTS.md`, `--accent` file | as today | nothing |
| `node_modules/@egdev` | removed in `<project>` when present, as today | **never removed**: hoisted copies are shared, and the install plus `verifyLock` and `doctor` DS015 already catch a stale one |
| Install | | `pnpm install --no-frozen-lockfile` or `npm install`, with the root as the working directory; `--offline` as before |

npm lock in workspace mode ([I], to be confirmed by the scratch check): the pre-install rewrite must (a) match `resolved` through `rebaseSpec(resolved, prefix)` so `file:app/vendor/…` is recognized, (b) rewrite the specifiers in the **member's entry** (`packages["app"]`) as it does for the root `""` entry, and (c) write `resolved` back root-relative. `verifyLock` and `checkLockfile` already take the root and count only entries below the app.

Existing owned-key rules apply to the root keys: a root override that holds a different value is a conflict (exit 2, nothing written, `--force` on `init` replaces only that value), and `upgrade` rewrites only specifiers that point at this app's tarballs.

## Safety

| Condition | Result |
| --- | --- |
| Root found, app has no lockfile, app not listed | Exit 2, nothing written: `<app> is not listed in the workspace packages of <root>: add it to pnpm-workspace.yaml packages (pnpm) or package.json workspaces (npm).` For `<app>` = `app` and root `..`: `app is not listed in the workspace packages of ..: add it to pnpm-workspace.yaml packages (pnpm) or package.json workspaces (npm).` |
| pnpm detected, root has no `pnpm-workspace.yaml` | The same refusal: pnpm ignores `package.json` `workspaces` |
| Root holds both lockfiles | `Both package-lock.json and pnpm-lock.yaml exist; remove one.` (existing text, now applied to the root), exit 2 |
| Root holds the other manager's lockfile | Exit 2: `The workspace root has <lockfile>, not the lockfile of <manager>: use one package manager for <project> and its root.` |
| A root target is a symlink, a hard link or not a regular file | Exit 2 before any write: `Unsafe target: ../pnpm-workspace.yaml is a symlink, a hard link or not a regular file.` |
| A root override already holds another value | `Conflict: ../pnpm-workspace.yaml overrides.@egdev/ui is "file:./other/vendor/…"; egdev-ds sets "file:./app/vendor/…".`, exit 2, nothing written; `init --force` replaces only that value |
| `upgrade` finds a root override pointing at another folder or a registry range | Existing `foreign` refusal with the root path: `app declares @egdev/ui as file:./other/vendor/… (../pnpm-workspace.yaml overrides); upgrade replaces only vendored tarballs.` |
| Root `pnpm-workspace.yaml` the text editor cannot place (flow mappings, anchors) | Existing refusal with the snippet to add, naming `../pnpm-workspace.yaml` and the root-relative values |
| Install or integrity failure, an unwritable root file | Transaction rolls back: every root file is restored byte for byte, copied tarballs and created folders removed, exit 1 |
| `--dry-run` | Writes nothing anywhere, root included (§9.10), and prints the root writes |

**One design system set per workspace.** Overrides apply to the whole workspace, so a second app vendoring its own tarballs would re-point the first. v1 supports one DS app per workspace and relies on the conflict and `foreign` rows above to refuse a second one; the guide says so.

**The CLI never** creates a file in the root itself (the install may create the lockfile there), edits another key of a root file, deletes anything outside `<project>`, runs a process other than the detected package manager (§9.2), or runs `git` (§9.1).

## Plan, text and JSON

Paths stay relative to `<project>`, so root files read `../…`, the same convention as DS findings (`../pnpm-lock.yaml`). The header names the root exactly as the `doctor` header does.

```text
egdev-ds init app (pnpm workspace: .., vite, native) from ../egdev-design-system/release at 5239419
  copy    vendor/egdev/egdev-tokens-0.6.1-5239419.tgz  sha256 3f1c…
  …
  edit    package.json  dependencies.@egdev/tokens = file:./vendor/egdev/egdev-tokens-0.6.1-5239419.tgz
  …
  edit    ../pnpm-workspace.yaml  overrides.@egdev/tokens = file:./app/vendor/egdev/egdev-tokens-0.6.1-5239419.tgz
  …
  edit    src/index.css  +@import "@egdev/tokens/tokens.css"
  create  egdev-ds.json  localRepo=guasa
  create  .mcp.json  mcpServers.egdev-design-system
  run     pnpm install --no-frozen-lockfile  in ..
Dry run: nothing written.
```

- The `run` action keeps the command in `path` and adds `in ..` as its `detail`. `--no-install` prints `Run pnpm install --no-frozen-lockfile in the workspace root (..).` as its next step.
- An npm `upgrade` also lists the pre-install lock rewrite: `edit    ../package-lock.json  node_modules/@egdev/ui = file:app/vendor/egdev/egdev-ui-….tgz`.
- `--json` keeps `schemaVersion: 1` and adds `"workspaceRoot": ".."` after `packageManager`, in the same position `formatDoctorJson` uses (`packages/cli/src/plan.mjs:47-53`), for `init`, `upgrade` and `status`. `actions[].path` carries the `../` paths. Both the header suffix and the field are absent for single-package apps, so their output does not change.
- `status` becomes workspace aware as well, read only: it uses the root's package manager instead of `unknown`, and prints the root in its header and JSON.
- Not changed: the CI and hook next steps (`Add pnpm ds:doctor to CI.` stays as written; `upgrade` already looks for workflows at the root), `doctor` (already workspace aware, and now the oracle for what `init` and `upgrade` write), flags (none added) and exit codes.

## Verifying npm root-relative `file:` overrides

The issue asks to verify what #604 modelled. This is a gate, then a regression test.

### Step 0 — scratch check, before any npm code (T4)

Outside the repository, in a `mktemp -d` folder, with the npm that Node 24 ships (record `node --version` and `npm --version`) and the real tarballs of `pnpm release:pack --out-dir <scratch>/release`. Fixture: a root `package.json` with `"private": true` and `"workspaces": ["app"]`; `app/package.json` with `file:./vendor/egdev/…` dependencies for `tokens`, `ui` (dependencies) and `system`, `mcp` (devDependencies) and React 19.3.0; the tarballs in `app/vendor/egdev/`; an empty `.git` folder for later `egdev-ds` runs. Each case starts from a fresh copy and an empty npm cache for `@egdev/*`.

| Case | Setup | Question |
| --- | --- | --- |
| A | root `overrides` `"@egdev/system": "file:./app/vendor/egdev/egdev-system-….tgz"`, no lockfile, `npm install` from the root | Does the first install resolve the transitive `@egdev/mcp → @egdev/system` edge to the vendored tarball, with no registry request for `@egdev/*`? Check `node_modules/@egdev/system/package.json` against the tarball, and repeat with `npm install --offline` |
| B | A, then `npm install` again, then `npm ci` | Is the lock stable, and does `npm ci` accept it |
| C | the override as `"@egdev/system": "$@egdev/system"` | Does it fail or reach the registry, as point 4 of the source reading predicts |
| D | the override relative to the app, `file:./vendor/egdev/…` | Does it fail, which would confirm the root as the base |
| E | after A, rewrite the lock and the specifiers to a second release as `upgrade` will, then `npm install` | Does npm replace the nodes, with the new `resolved` and `integrity` and no stale copy |
| F | A, with the install run from `app/` and with `npm install -w app` from the root | Do all entry points agree on the tree and the lock |
| G | read-only inspection of the lock from A | The exact `resolved` strings of `@egdev/*`, the keys and fields of the member entry `app` and of `node_modules/…/app`, whether `""` records `overrides`, and where each package was hoisted |

The same fixture with a `pnpm-workspace.yaml` and the pnpm 10.34.6 pin covers the pnpm layout for the version the design system tests, since Guasa runs pnpm 11.

### What the outcome decides

| Outcome | Decision |
| --- | --- |
| A, B, E and F pass offline for `@egdev/*`, and G matches the lock assumptions in [What is written where](#what-is-written-where) | Implement npm as proposed |
| G differs from the assumptions | Adjust the lock rewrite to the observed shape; the proposal's write list is unchanged |
| A fails for a first install, but E passes because the lock already holds the `@egdev/*` entries | `init` cannot rely on root-relative overrides. Ship pnpm alone, or the owner approves a further amendment: the root declares `@egdev/system` in `devDependencies` so a `$` reference resolves. That key is **not** in the §9.3 wording below and needs its own decision |
| A fails | npm workspaces stay refused, with `<app> is a package of an npm workspace at <root>; init and upgrade support pnpm workspaces only.` pnpm ships alone |

### Regression — real installs in the end-to-end test

Add a pnpm workspace consumer and an npm workspace consumer to `scripts/cli-consumer.test.mjs` (the AC19 test, `:761`): `init` → real install → `ds:doctor` exit 0 → build → `upgrade` against the second pack → `ds:doctor` exit 0 → a second `upgrade` prints `Already at …`. They reuse the scratch fixture. Doctor's header there reads `egdev-ds doctor . (npm workspace: .., vite, native)`. Record the step 0 result, with the versions and the observed lock, in `docs/proposals/tooling-2026-12/705-implementation-evidence.md` (the pattern of [`website-i/389-implementation-evidence.md`](../website-i/389-implementation-evidence.md)).

## Proposed amendment text

### §9.3, item 3

Replace the item with:

> 3. **Stay inside `<project>`, except for the workspace root's override and lockfile files.** Every write target resolves inside `<project>`, with symlinks and multi-link files refused as targets; linked or irregular project guides instead use the non-failing manual guidance in §6.7. Precedent: `packages/system/src/cli.mjs:26-47`. **Exception** (amendment `odd/tasks/tooling-702-705.md` S4, [#705](https://github.com/egdev6/egdev-design-system/issues/705)): when `<project>` is one package of a pnpm or npm workspace and `init` or `upgrade` run in workspace mode (§5.1 rule 6), they also write these files of the workspace root, and nothing else outside `<project>`: `pnpm-workspace.yaml`, only the `@egdev/*` entries of its `overrides:` block; `package.json`, only the `@egdev/*` entries of its `overrides`, or of its `pnpm.overrides` when the manager is pnpm and that object already exists; and the lockfile of the detected package manager, `package-lock.json` or `pnpm-lock.yaml`, which the package manager's install writes and which the CLI also rewrites before the install for npm. Each of these files obeys every rule that holds for a project file: a symlink, a multi-link file or a file that is not a regular file is refused with exit 2 before anything is written; the write is atomic; it belongs to the transaction and is restored byte for byte on failure; and it appears in the plan, in `--dry-run` and in `--json` with its path relative to `<project>`, such as `../pnpm-workspace.yaml`. The CLI creates no file in the workspace root itself, edits no other key of these files, writes neither `packageManager` nor `strictPeerDependencies` there, deletes nothing outside `<project>`, and writes nothing in a sibling package or above the root. Vendored tarballs, the dependency fields and scripts of `package.json`, `egdev-ds.json`, `.mcp.json`, the CSS entry and the guides stay in `<project>`. The package manager runs with the workspace root as its working directory (§9.2). Reads outside `<project>` are limited to `--from`, ancestor `.mcp.json` files (read only), the existence of ancestor `.git` entries and ancestor `design/system.md` files up to the repository root (DS051, read only), ancestor `CONTRIBUTING.md` and `AGENTS.md` files up to that root (S12 and S8, read only), the project's Node-resolved `typescript`, `postcss` and `@egdev/system/design-system.json` (S9, read only), for `doctor`, `init`, `upgrade` and `status` in a workspace the root's `package.json`, `pnpm-workspace.yaml`, lockfile and `node_modules`, plus the `pnpm-workspace.yaml` and `package.json` of each folder up to the repository root while the root is looked for (S2, #604, and S4, #705, read only), the `.github/workflows` folders of the workspace root and the repository root for the `upgrade` CI line (S4b, read only), and the CLI's own files.

### §5.1, rule 6

Replace the heading and the last three sentences, keeping the root-resolution sentences between them:

> 6. **Workspaces** (amendment `odd/tasks/backlog-553-604-513.md` S2, [#604](https://github.com/egdev6/egdev-design-system/issues/604), for `doctor`; amendment `odd/tasks/tooling-702-705.md` S4, [#705](https://github.com/egdev6/egdev-design-system/issues/705), for `init`, `upgrade` and `status`). Rules 1 to 5 read `<project>` first. Only when `<project>` has no lockfile and no `packageManager` of its own (the rule 4 case), the commands repeat them at the **workspace root**: *[existing sentences from "the nearest directory from `<project>` upwards" through "behave exactly as before. An ambiguity or an unsupported manager found in `<project>` is reported as it is."]* `doctor` and `status` only read it. `init` and `upgrade` run in **workspace mode** when the root is not `<project>`, `<project>` has no lockfile of its own, and `<project>` is listed in the packages of the root's workspace definition: `packages` in `pnpm-workspace.yaml` for pnpm, `workspaces` in `package.json` for npm, matching literal segments, `*`, `**` and `!` exclusions. An app that is not listed is refused with exit 2 and the message `<project> is not listed in the workspace packages of <root>: add it to pnpm-workspace.yaml packages (pnpm) or package.json workspaces (npm).` A project with a lockfile of its own is its own root for these two commands, as before. What workspace mode writes is in §6.9 and §9.3.

### New §6.9, "Workspaces (`init` and `upgrade`)"

> In workspace mode the files of §6.2 to §6.7 are written in `<project>` as for any app, except as this table says. `<app>` is the path of `<project>` below the root, with `/` separators.
>
> | File | pnpm | npm |
> | --- | --- | --- |
> | `<project>/vendor/…` tarballs, `package.json` dependencies and `scripts.ds:doctor` | as §6.1 and §6.2, written `file:./vendor/…` | same |
> | `<project>/package.json` `overrides`, `packageManager` | not written | not written |
> | root `pnpm-workspace.yaml` `overrides:`, or root `package.json` `pnpm.overrides` when that object exists | every selected package, `file:./<app>/vendor/egdev/<file>` | — |
> | root `package.json` `overrides` | — | the internal dependencies (§6.3), `file:./<app>/vendor/egdev/<file>`; none when no selected package has one |
> | root `strictPeerDependencies`, `packageManager` | not written | — |
> | root lockfile | `pnpm install --no-frozen-lockfile` from the root, then §6.7 verification | before `upgrade`'s install, entries below `<app>` are rewritten as §7.7 describes, then `npm install` from the root and the same verification |
>
> The CLI removes `node_modules/@egdev` in `<project>` only. Conflicts follow §9.7 with the root file named relative to `<project>`. One vendored set per workspace: the overrides are workspace-wide.

### §7, §13, header and README

- **§7:** a sentence in step 1 (workspace mode applies, §5.1 rule 6), in step 4 (the installed React and React DOM are looked up from `<project>` up to the root, as DS021 does, because npm hoists them there), in step 7 (root override values are rewritten from their app-relative form and written back root-relative; the npm lock rewrite includes the member's entry), and in step 8 (the install runs in the root).
- **Header:** append to the amendments list "`init` and `upgrade` in pnpm and npm workspaces (§5.1 rule 6, §6.9, §9.3), amendment `odd/tasks/tooling-702-705.md` S4 ([#705](https://github.com/egdev6/egdev-design-system/issues/705))".
- **`packages/cli/README.md`:** replace the last paragraph of "Workspaces" ("`init`, `upgrade` and `status` still work on the app's own files only …") with a pointer to the new section; add the plan example above to "Plan output", one bullet each to the `init` and `upgrade` "Safety" lists, and the `workspaceRoot` field to the JSON notes.
- **`docs/distribution/install.md`:** a new subsection after "`upgrade`: move to a newer release", with no `sh` fence (`scripts/package-release.test.mjs:1254-1256` counts them): "Apps in a pnpm or npm workspace", saying the app must be listed in the workspace packages and have no lockfile of its own, what stays in the app, what goes in the root with root-relative paths, that the install runs from the root and updates the root lockfile, that the plan shows `../` paths, that `--dry-run` writes nothing in the root, that one vendored set serves the workspace, and that unlisted apps are refused.
- **`packages/cli/CHANGELOG.md`:** `## Unreleased`; a change to the files `init` and `upgrade` write is a **minor** bump under 0.x (`docs/distribution/versioning.md:101-102`).

Proposed acceptance criteria (the numbers continue after AC30 of the [#704 proposal](704-recommend-doctor-pre-push.md)):

| AC | Criterion | Test |
| --- | --- | --- |
| AC31 | `init` in a pnpm workspace app (Guasa layout) writes exactly the app files of §6 plus the root `pnpm-workspace.yaml` overrides with root-relative values; installs with the root as working directory; verifies the root lockfile; `doctor` on the result exits 0; the set of changed paths equals the expected list; plan and JSON show the `../` paths and `workspaceRoot` | Unit `workspace-write.test.mjs` |
| AC32 | Same for an npm workspace app: root `overrides` for `@egdev/system` only when `mcp` is selected, none for `--packages tokens,ui`; root lock verified; `doctor` clean | Unit `workspace-write.test.mjs` |
| AC33 | `upgrade` in both: rewrites app specifiers, root overrides (written back root-relative) and, for npm, the root lock entries including the member's; removes old tarballs under the app; installs from the root; a second run prints `Already at …`; `doctor` clean | Unit `workspace-write.test.mjs` |
| AC34 | Refusals: app not listed, pnpm without `pnpm-workspace.yaml`, root with both lockfiles or the other manager's, symlinked or hard-linked root file, root override conflict, `upgrade` with a foreign root override: exit code, exact message, and every byte of the tree, root included, unchanged | Unit `workspace-write.test.mjs` |
| AC35 | Install failure and integrity mismatch restore every root file byte for byte and remove copied tarballs (exit 1); `--dry-run` leaves the root byte-identical and prints the root writes | Unit `workspace-write.test.mjs` |
| AC36 | PRESERVE: single-package apps, a one-package workspace (`packages: [.]`), an app with a lockfile of its own inside a workspace, and an app with its own `pnpm-workspace.yaml` behave and print byte for byte as before; `status` in a workspace app reports the root's manager | Existing init, upgrade, status and workspace tests; differential script |
| AC37 | Real pnpm and npm workspace consumers: `init` → install → `ds:doctor` → build → `upgrade` → `ds:doctor` | `scripts/cli-consumer.test.mjs`; step 0 evidence recorded |

## Implementation sketch (T4, not part of this approval)

- **`detect.mjs`:** one resolver that returns `{ root, prefix, rootManifest, packageManager }` for workspace mode, built from `findWorkspaceRoot`, `detectWorkspacePackageManager`, `rebaseSpec` and `rootRelativeSpec`, plus the membership matcher. Refusals are `RefusedError`s.
- **`apply.mjs`:** `transact` accepts root targets from a closed set (`pnpm-workspace.yaml`, `package.json`, `package-lock.json`, `pnpm-lock.yaml`) and checks each with `assertSafeTarget(root, name)`. Project targets keep the `..` ban untouched, so no `..` path ever reaches a write; the plan renders root files as `toPosix(relative(project, join(root, name)))`.
- **`init.mjs` and `upgrade.mjs`:** read the root files, compute the vendored state over the app's specifiers plus the root overrides rebased to the app (as `doctor` does), plan the root edits with the existing `planWorkspace`, `rewriteWorkspace` and `own` helpers (new file label, root-relative value), pass the root as the working directory to `runInstall`, and call `verifyLock` with the root. The peer lookup of step 4 searches up to the root.
- **`manifest.mjs`:** `planManifest` in workspace mode leaves `overrides` and `packageManager` out of the app manifest and returns the root override entries instead.
- **`lockfile.mjs`:** `rewriteNpmLock` takes the app prefix, matches `resolved` through `rebaseSpec`, rewrites the member's entry and writes `resolved` back root-relative.
- **`plan.mjs` and `status.mjs`:** the `workspace: ..` header suffix, the `workspaceRoot` JSON field, and the root's package manager for `status`.
- **No new flag, dependency, token or config key.** `args.mjs` and the usage text do not change.

## Tests (T4, test first)

- New fixtures in `packages/cli/tests/helpers.mjs`, modelled on `freshNpmVite` and the #604 fixtures `pnpmWorkspaceFixture` and `npmWorkspaceFixture` (`helpers.mjs:400,487`): `freshPnpmWorkspace()` and `freshNpmWorkspace()`, an app with no vendored state in a workspace with a `.git` folder and a root lockfile, plus variants for `packages: [.]`, an app lockfile and an unlisted app.
- New `packages/cli/tests/workspace-write.test.mjs`, separate from the doctor-focused `workspace.test.mjs`, covering AC31 to AC35. The assertions that carry the weight: the exact set of changed paths compared with `treeContents` before and after; the fake runner records `cwd` equal to the root and no process besides the package manager; `doctor` run in process on the result is the oracle for what was written.
- Unit tests for the membership matcher, one row per syntax form and per refusal, and for the lock rewrite on the shape the scratch check observes.
- **PRESERVE** (AC36): `init`, `upgrade`, `status`, `workspace` and `ci-hint` tests pass unchanged.
- **Differential check** before finishing, since the change touches `transact`, `assertSafeTarget`, `runInstall`, `verifyLock`, `rewriteNpmLock`, `collectSpecifiers`, `planManifest`, `planWorkspace` and the plan formatters, all shared with every existing command: as one script, run `init --dry-run`, `init`, `upgrade --dry-run`, `upgrade`, `status` and `doctor` over the existing fixtures (npm + Vite, pnpm + Next.js, a one-package workspace, an app with its own lockfile in a workspace, an app with its own `pnpm-workspace.yaml`) against the base commit in a `mktemp -d` copy and against the change, and compare stdout, stderr, exit code and the resulting tree. The one expected difference is the new workspace input, which the base refuses with the DS002 text and the change handles.

## Risks

- **npm resolution** is unproven until step 0 runs. The source reading says it can work, through an undocumented cache coupling; a future npm could change that, which is what the end-to-end consumer is for.
- **The root `package.json` is a shared file.** The CLI re-serializes JSON with two-space indentation like every JSON it edits ([D8](#owner-decisions)), so a hand-formatted root can show whitespace churn beyond the one key. The plan names the key.
- **One DS app per workspace.** Overrides are workspace-wide, so a second app is refused rather than served.
- **A whole-workspace install** (`pnpm install`, `npm install` at the root) can be slower than an install in one app and can surface another package's problem, in which case the transaction rolls back. Filtering (`--filter`, `-w`) is not proposed because it changes the lockfile in subtler ways.
- **Matcher gaps.** A workspace definition that uses glob forms the matcher does not know is refused as unlisted, with a message that says how to fix it. That is a false refusal, never a wrong write.
- **Lexical root detection.** As in #604; a symlinked app folder is not specially handled.
- **pnpm 10 versus 11.** The layout is proven on 11 by hand; step 0 runs 10.34.6.

## Owner decisions

- **D1 — Approve the §9.3 amendment wording above?** Recommended: yes, writes outside `<project>` limited to the root's `@egdev/*` override entries and the package manager's lockfile, under the same safety rules as project files, and no deletion outside `<project>`.
- **D2 — When does workspace mode apply?** Recommended: the root is not the project, the app has no lockfile of its own, and the app is listed in the root's workspace packages; an app with its own lockfile keeps today's behavior byte for byte.
- **D3 — Refuse an app that is not listed in the workspace packages?** Recommended: yes, exit 2 with nothing written, because the root's overrides and install would not reach it.
- **D4 — Path forms?** Recommended: root overrides use `file:./<app>/vendor/egdev/<file>`, app dependencies stay `file:./vendor/egdev/<file>`, and tarballs stay under the app.
- **D5 — Never write `packageManager` or `strictPeerDependencies` at the root, and never remove `node_modules` outside `<project>`?** Recommended: yes.
- **D6 — npm?** Recommended: root `overrides` only for internal dependencies, as literal root-relative paths, shipped only if the step 0 scratch check with real npm passes; otherwise pnpm ships alone and npm workspaces get the dedicated refusal.
- **D7 — One design system app per workspace in v1?** Recommended: yes, refused through the conflict and `foreign` rules; the guide states it.
- **D8 — Re-serialize the root `package.json` like every JSON the CLI edits?** Recommended: yes, for consistency, with the edited key shown in the plan; a text-preserving edit would be new code for one file.
- **D9 — Install scope?** Recommended: the whole workspace from the root, unfiltered, as the issue says.
- **D10 — Make `status` workspace aware?** Recommended: yes, read only, using the root's package manager.
- **D11 — Plan and JSON?** Recommended: `workspace: ..` in text headers and `"workspaceRoot": ".."` in `init`, `upgrade` and `status` JSON, `schemaVersion` stays 1, both absent for single-package apps.
- **D12 — `init --force` in workspace mode?** Recommended: it replaces only the conflicting root override values, never deletes, and the guide warns that this re-points any other app's pins.
- **D13 — Evidence and regression?** Recommended: add pnpm and npm workspace consumers to the end-to-end test and record step 0 in `705-implementation-evidence.md`.
- **D14 — Release?** Recommended: a minor bump of `@egdev/cli`, with the CHANGELOG entry, no dependency or token change.

## Step 0 result (parent, 4 December 2026)

Real npm 11.19.1, offline, scratch workspace (root `package.json` with `"workspaces": ["app"]`; `app/vendor/egdev/egdev-tokens-0.13.0.tgz`; the app depends on that tarball and on a scratch package `@x/uses-tokens` that depends on the registry range `@egdev/tokens@0.13.0`):

| Root `overrides["@egdev/tokens"]` | `npm install` | Resolution |
| --- | --- | --- |
| `file:./app/vendor/egdev/egdev-tokens-0.13.0.tgz` (root-relative) | exit 254, `ENOENT … /app/app/vendor/egdev/…` | npm resolved the override against the app folder |
| `file:./vendor/egdev/egdev-tokens-0.13.0.tgz` (app-relative) | exit 0 | `node_modules/@egdev/tokens` → `file:app/vendor/egdev/…` 0.13.0; the transitive dependency is satisfied by the same node |
| `$@egdev/tokens` | exit 0 | same resolution (undocumented when the root declares no such dependency) |

Consequence for D4/D6: npm workspace support can ship, but the root `overrides` must use the **app-relative** form (`file:./vendor/egdev/<file>`, identical to the app's own dependency specifiers), not the root-relative form proposed above; pnpm keeps root-relative paths in `pnpm-workspace.yaml`. The #604 doctor rule that accepts root-relative npm overrides should be revisited in T4 (it accepts a form npm cannot install).

## Implementation record (T4)

- **The npm override form is app-relative, superseding the draft.** Everywhere above that shows an npm root override as `file:./app/vendor/egdev/<file>` (the proposal in short, "What is written where", the §6.9 table, AC32, D4 and D6), the shipped form is the app's own specifier, `file:./vendor/egdev/<file>`, because npm resolves a root override's path from the app folder (Step 0 result, L2). pnpm keeps root-relative paths in `pnpm-workspace.yaml`, as Guasa has by hand. The manual's §6.9 and §9.3 say so.
- **The #604 doctor rule is fixed.** DS010 reports a root npm `overrides` value written relative to the root (`Unsafe vendored path: <name> (<written>); npm resolves root override paths from the app folder, not the root: write <app form>.`) once, for every `@egdev/*` entry whether or not the app needs it, and DS016 suggests the app's own specifier for a missing override. A new `rootSpecifiers` helper in `detect.mjs` is the single reader of a root's overrides for `doctor`, `init`, `upgrade` and `status`, so doctor stays the oracle for what is written.
- **As proposed:** workspace mode (a root above the app, no lockfile of the app's own, the app listed by the small matcher, which is exported and tested); `transact` accepts root files from the closed set `package.json`, `pnpm-workspace.yaml`, `package-lock.json`, `pnpm-lock.yaml`, each checked with `assertSafeTarget(root, name, label)` before the plan is shown; `planWorkspace` and `rewriteWorkspace` take a file label; `planRootOverrides` plans the root entries with `own`; the install runs with the root as its working directory and removes only the project's `node_modules/@egdev`; `rewriteNpmLock` takes the app prefix; `workspaceRoot` in the plan header and JSON of `init`, `upgrade` and `status`; `status` reads the root's package manager; no new flag, dependency, token or config key.
- **AC37 and the real-install evidence, done (T5).** The pnpm and npm workspace consumers are AC37 in `scripts/cli-consumer.test.mjs` (real pnpm 10.34.6 and npm 11.19.1, also part of `pnpm test:cli:consumer`), and [`705-implementation-evidence.md`](705-implementation-evidence.md) records what they show. The unit tests use a fake installer that models each manager's layout; the real npm lock confirmed the shapes the lock rewrite assumed (the member entry `packages["app"]` with the app's own specifiers, root-relative `resolved: "file:app/vendor/…"` entries, and a frozen `npm ci` that accepts the result).
- **`.mcp.json` in an npm workspace, fixed (T5 follow-up).** AC37 found that `init` wired `app/.mcp.json` to `node_modules/@egdev/mcp/…` below the app, which npm never creates because it hoists the package to the root: DS050 warned and an MCP client started in the app could not launch the server. `init` and `upgrade --add mcp` now write `../node_modules/@egdev/mcp/dist/index.js` for an npm workspace app (the root relative to the app, as `workspace.reference`). pnpm and single-package apps keep the plain path, so the draft's "as today" for `.mcp.json` in "What is written where" holds for them only. No root write is added and DS050 needed no change. The finding, the fix and its limits: [the evidence page](705-implementation-evidence.md#finding-and-fix-ds050-in-an-npm-workspace) and §6.9 of the manual.
- **Not done here:** no version bump (the `packages/cli/CHANGELOG.md` entry sits under `## Unreleased`).
- **Edge to know:** an app with a `packageManager` pin but no lockfile, inside a workspace root, that is not listed there, used to work as a single-package app and is now refused (D3, exit 2, nothing written).
