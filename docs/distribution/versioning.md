# Versioning and changelogs

The design system ships to products as versioned tarballs, from a local folder or a GitHub
Release. This document owns the version policy, the bump procedure and the changelog format;
the install steps live in [install.md](./install.md).

Registry publication (npm or GitHub Packages) is **not** decided. Preparing a release does not
commit, tag, push or publish anything.

## Release set

The release set is:

| Package | Content |
| --- | --- |
| `@egdev/tokens` | Token CSS source and compiled native artifact |
| `@egdev/ui` | Component library |
| `@egdev/system` | Design system data artifact (`design-system.json`, generated `system.md`) |
| `@egdev/mcp` | Offline, read-only MCP server over the `@egdev/system` artifact |
| `@egdev/cli` | The `egdev-ds` command: `init`, `upgrade` (with `--add`), `doctor` and `status` for consumer apps ([egdev-ds-cli.md](./egdev-ds-cli.md)) |

`pnpm release:pack` packs the release-set members that exist in the workspace, in the order above.
A new member joins the same run when its package lands; the script never needs a second packing
path, and a missing member is simply not part of the set yet. `pnpm release:pack --out-dir <dir>`
writes the same output to another folder (tests use a temporary one, so they never replace
`release/`).

Every tarball ships its package `CHANGELOG.md`, so a consumer can read the sections between two
releases from the tarballs alone.

### Release provenance: `release.json`

After the packed manifests pass verification, `release:pack` writes `release/release.json` next to
the tarballs. A failed verification writes no `release.json`.

```json
{
  "schemaVersion": 1,
  "commit": "<40-hex design system HEAD at pack time>",
  "dirty": false,
  "packages": [
    {
      "name": "@egdev/ui",
      "version": "0.3.1",
      "file": "egdev-ui-0.3.1.tgz",
      "sha256": "<64-hex>",
      "tarballBytes": 420000,
      "distBytes": 2700000
    }
  ],
  "resolves": [
    { "issue": 123, "package": "@egdev/ui", "version": "0.3.1" }
  ]
}
```

- `commit` is `git rev-parse HEAD` in this repository at pack time.
- `dirty` is `true` when `git status --porcelain` reports any modified, staged or untracked file
  (ignored files such as `release/` do not count). `release:pack` records the flag and still packs;
  consumers refuse a dirty release unless they opt in explicitly.
- `packages` lists every tarball written by the run, in release-set order, with the sha256 of the
  file on disk. `@egdev/cli` is the last entry. `tarballBytes` measures the compressed file;
  `distBytes`, when present, sums regular file sizes under the package's local `dist/` at pack time.
  These size fields are additive in schema version 1 and do not replace hash verification.
- `resolves` collects `(#N)` issue references from every versioned section of each packed
  `CHANGELOG.md`, including earlier versions but never `## Unreleased`. Comma lists such as
  `(#12, #34)` also work. It records each issue and package once, at the oldest section where the
  pair appears, sorted by issue number and then package name. With no references it is `[]`.
  The field is additive: older `schemaVersion: 1` releases may omit it.
- The file has no timestamp and a fixed key order, so the same tarballs, build sizes, and tree
  provenance give byte-identical output. It is written under a temporary name and renamed into place.

## Independent versions, manual bumps

Each package carries its **own** version in `packages/<name>/package.json`. There is no lockstep
version or release tooling dependency: the owner chooses the versions, reviews the edits and
commits them manually. `release:pack` never writes a version.

1. Decide which packages changed, including [dependents](#coupling-between-packages).
2. Choose a bump for each of those packages with the [semver rules below](#semver-under-0x).
   A `major` bump from 0.x means opting in to 1.0.0; it is not the default for breaking changes.
3. Collect the release notes under a top `## Unreleased` section in each package's
   `CHANGELOG.md`. `release:pack` skips that section and checks the first versioned one.
4. Run `pnpm release:prepare` from the repository root, for example:

   ```text
   pnpm release:prepare --ui minor --system minor --mcp patch --tokens none --cli none
   ```

   The package flags accept `major`, `minor`, `patch`, `none`, or a higher explicit version
   such as `0.32.1` (plain `X.Y.Z`). Omitted packages default to `none`. The command updates
   the chosen versions, promotes their `## Unreleased` headings, and updates versioned
   `workspace:` pins between release-set packages and their specifiers in `pnpm-lock.yaml`.
   A tokens bump also updates the independent version pin in the tokens contract test.
   Shorthand such as `workspace:*` still follows the workspace version. A missing top
   `## Unreleased` section, inconsistent lockfile pin, or tokens contract test that does not
   pin the current version exactly once stops preparation before any edits.
   An all-`none` selection does nothing.

   The command runs `pnpm generate` (Python 3 is required for the catalog), then checks
   `pnpm release:pack` in a temporary directory. It does not replace `release/`.
   Generation refreshes tokens, the catalog, prop naming docs, `design-system.json`,
   `system.md` and the MCP README examples in that order. The examples record installed
   versions, design system identity and response digests, leaving the requests and prose as
   authored. If generation or packing fails, fix the failure and rerun that check rather than
   bumping the versions again.
5. Review the summary and diff. Run `pnpm generate:check` to catch stale outputs without
   changing the worktree. It builds tokens and MCP in temporary storage and compares
   `tokens.css` if a local copy exists (it is not tracked). CI Verify and the pre-push hook
   run this same check. Run `pnpm test:mcp` for the MCP server tests.
6. Commit the manifests, changelogs, lockfile, updated tokens test pin and refreshed tracked
   artifacts together. For local distribution, run `pnpm release:pack` from that clean commit to
   write `release/`.

On PRs that change `design-system.json` or `system.md`, Verify includes the advisory
[`pnpm artifact:growth` report](design-system-artifact.md#size-and-growth). It is not a release gate.

When several packages change together, bump each one that changed. Packages that did not change
keep their version and their tarball name.

### `@egdev/cli`

`egdev-ds` reads `release.json` and the tarballs it sits next to; it never pins the versions of the
other packages, so a new release of them needs no CLI bump. Bump `@egdev/cli` when the command
itself changes:

- A change to the files `init` or `upgrade` write, a flag, an exit code, the plan or JSON format,
  or a doctor check is a **minor** bump under 0.x.
- A fix that keeps those contracts is a **patch** bump.
- Doctor codes are stable: a code is never reused for a different check.

Apps vendor the CLI as a devDependency (`egdev-ds init` adds it; `egdev-ds upgrade --add cli` adds
it to an app vendored before it joined the set), so it moves with the rest of the set.

## Semver under 0.x

Every package is below `1.0.0`. Until a package is declared stable:

| Change | Version |
| --- | --- |
| Breaking change to the public API, exports, CSS entry points or peer requirements | **minor** (`0.3.0` → `0.4.0`) |
| New backwards-compatible capability | **minor** |
| Backwards-compatible fix | **patch** (`0.1.0` → `0.1.1`) |

Pre-1.0 semver allows breaking changes in a minor version, and this repository uses that
allowance instead of promoting a package to `1.0.0` early. Two consequences follow:

- A `^0.x.y` range only accepts the same minor version, so consumers never receive a breaking
  `0.x` change through a caret range. Product consumption is by exact tarball, which removes the
  ambiguity entirely.
- `1.0.0` is a separate, explicit decision per package. It is not implied by any bump here.

## Changelog format

One `CHANGELOG.md` per package, in English, newest section first:

```text
# Changelog — `@egdev/<name>`

## <version>

- <Change, in the imperative or past tense, one line per user-visible change.> (#123)
```

- The first versioned `##` heading (after any `## Unreleased`) must match the package
  manifest. `release:pack` compares the heading with the packed version and fails with one
  stderr line per package where they differ.
- Group entries as `Added`, `Changed`, `Deprecated`, `Removed`, `Fixed` or `Security` subsections
  once a section has more than a couple of entries.
- Describe the effect on a consumer, not the internal refactor.
- Cite each fully resolved issue as `(#N)`; this citation is required for consumer requests, so
  release metadata can notify consumers when their mitigations can be removed. Only `(#N)` (or a
  comma list of such references) counts as resolved; use plain `#N` or `Refs #N` for partial work.

## Coupling between packages

- `@egdev/tokens` is a peer of `@egdev/ui`. Packing pins it to the exact workspace version.
- `@egdev/mcp` depends on the packed `@egdev/system` version.
- **Consume tarballs as one set from one `release:pack` run.** When a dependency changes, bump and
  re-pack its dependents according to the policy above to keep the packed set coherent.

## Publish a GitHub Release (owner only)

After the release changes have landed, the owner creates and pushes the release tag manually.
From a clean checkout of that exact tag, with authenticated GitHub CLI (`gh`) and release
permissions in `egdev6/egdev-design-system`, run:

```text
pnpm release:publish-gh --tag <tag> --dry-run
pnpm release:publish-gh --tag <tag>
```

The dry run prints the pack and upload plan without running either command. The real run packs a
fresh set in a temporary directory and creates a GitHub Release with `release.json` and exactly
the tarballs recorded in it. It refuses to publish a dirty set and tells `gh release create` to
require an existing remote tag (`--verify-tag`), not create one. It leaves local `release/`
untouched. This step is never triggered by a merge; no workflow publishes automatically.

Consumers can use [`egdev-ds status` or `upgrade` with `--from gh:<tag>`](./install.md#upgrade-or-check-a-github-release).

## What this policy does not do

- No `changesets`, `semantic-release` or other release dependency.
- No automated version commits, tags or GitHub releases.
- No registry publication, `publishConfig` or auth configuration.
- No token value changes: token values stay an owner-approved change in
  `packages/tokens/src/theme.css`.
