# #588 — egdev-system-md writes the commit header DS051 reads

Branch `fix/system-md-header-588`. Issue egdev6/egdev-design-system#588, reported by the egdev-website session during the
#580 consumer check. Gates: owner mechanism choice → test-first implementation → verification → PR → release.

## Specs

- S1 — #588, verbatim: "Regenerating `design/system.md` with the design system's own tool keeps DS051 checkable, so apps
  do not need a local sync script to get the freshness check." Owner choices, verbatim: "A (Recomendado)", "Escribir sin
  cabecera (Recomendado)", "No, issue aparte (Recomendado)".
- S2 — Commit source. `egdev-system-md` reads `<cwd>/package.json`; when `dependencies` or `devDependencies` maps
  `@egdev/system` to a vendored tarball whose file name is `egdev-system-<version>-<commit>.tgz` (`<commit>` 7–40
  lowercase hex), that `<commit>` is used. A new `--commit <sha>` option (7–40 lowercase hex) overrides it; any other
  `--commit` value is a usage error with the existing usage-error behaviour. A missing or unreadable `package.json` is
  not an error.
- S3 — Header. With a commit, `--write` writes exactly
  ``<!-- Generated from EGDEV design system <commit>; regenerate: `egdev-system-md --write`. -->`` then one empty line,
  then the unchanged `renderSystemMd(artifact)` output. The first line matches DS051's regex
  (`packages/cli/src/doctor.mjs:61`), so `egdev-ds doctor` checks it. `renderSystemMd`, `packages/system/system.md`,
  `pnpm system:docs`, the MCP `get_design_system_md` output and its digests are unchanged.
- S4 — `--check` builds the same expected content as `--write` would (with or without header, by S2) and compares bytes;
  its exit codes and messages are unchanged.
- S5 — Without a commit, `--write` writes the bare render as today, exits 0, and prints to stderr exactly
  ``egdev-system-md: no vendored @egdev/system commit found; wrote design/system.md without the DS051 header (pass --commit <sha>).``
  (with the actual target path in place of `design/system.md`). The existing stdout line is unchanged in every case.
- S6 — Docs: `docs/distribution/system-md.md` (options, header, commit source), the DS051 note in
  `docs/distribution/egdev-ds-cli.md` §8, the `egdev-system-md` usage text, and an `## Unreleased` entry in
  `packages/system/CHANGELOG.md` citing `(#588)`. The release version is decided at release time.

## Tasks

| ID | Specs | Task | Route | Status | Commit |
|---|---|---|---|---|---|
| T1 | S1 | Mechanism choice | owner | Done (L3) | this branch |
| T2 | S2–S6 | Test-first implementation and docs | worker + verifier | Done (L4–L5) | this branch |
| T3 | S1–S6 | PR, owner merge, release, close #588, notify the apps | inline | pending | pending |

Risk: item 3 — the `egdev-system-md` CLI contract (new option, new header, new stderr notice) that apps already call.

## Log

- L1 — Owner request, verbatim: "vamos con los pendientes por orden".
- L2 — Read-only exploration (task mx0gy26r-5-p61q): `egdev-system-md` accepts only `--write|--check [--file <path>]`
  (`packages/system/src/cli.mjs:19-25`) and reads its own `../design-system.json` (`:48`); the renderer's comment sits on
  line 17, not line 1. No commit exists in the artifact or builder; it exists only in vendored tarball names
  (`packages/cli/src/detect.mjs:122-128`). DS051 regex `/^<!-- Generated from EGDEV design system ([0-9a-f]{7,40})(?![0-9a-f])/`
  on the first line (`doctor.mjs:61,290-293`). The website and Nexo prepend that header through local scripts and also
  strip a trailing space on empty anatomy arrows (` → `). Changing `renderSystemMd` would break the golden, MCP
  byte-equality, README digests and both apps' MCP checks.
- L3 — Owner choices recorded in S1. The arrow trailing-space fix goes to a separate issue.
- L4 — T2 worker (mx0ha50p-6-ppud): `packages/system/src/cli.mjs` gains `parseArgs` and `vendoredCommit`; usage
  `egdev-system-md --write|--check [--file <path>] [--commit <sha>]`. RED 10/11 failing, GREEN 11/11; `test`, `test:cli`,
  `test:mcp`, typecheck and lint exit 0; `system:docs` leaves `packages/system/system.md` unchanged. Interpretations: a
  `file:` specifier is required; hex is lowercase only (S2); `dependencies` wins over `devDependencies`; the S5 notice
  names the absolute target path, like the existing stdout line.
- L5 — Independent verification (mx0hst62-7-8h47): S2–S6 pass, no blockers. `test:system` 46/46, `test:mcp` 20/20,
  `test:cli` 288/288. Main vs branch on 30 argument cases with no package.json and with `workspace:*`: identical except
  the authorized S5 notice, the S6 usage text and accepted `--commit`. End to end, `--write` in a vendored fixture at
  4350877 gave no DS051 finding; `--commit b54222c` gave the DS051 warning. Its precedence test was added (12/12).
