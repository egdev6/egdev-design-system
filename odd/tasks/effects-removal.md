# Remove @egdev/effects from the design system (step 3)

Owner-approved extraction (docs/DECISIONES.md, "@egdev/effects moves to egdev-website", 3 December 2026). The site confirmed it no longer depends on @egdev/effects; this removes the package and every DS reference, then releases a CLI without effects.

## Specs

- S1: Delete `packages/effects` and its workspace wiring (root scripts, pnpm workspace/lockfile, tsconfig references, Storybook stories/config that load effects, the Logo story Isotipo3D reference). `@egdev/ui` and `@egdev/tokens` must not change behavior.
- S2: CLI drops effects: the release set goes from six packages to five (`packages/cli/src/{css,upgrade,appearance-guard,plan,release}.mjs` and any other reference; `GUARDED_PACKAGES` without `@egdev/effects`). `egdev-ds upgrade` on a consumer that still lists `@egdev/effects` must not fail: it leaves that dependency alone or removes it with a clear notice (choose the least surprising behavior, document it, test it). `doctor` keeps working for consumers that vendored effects code.
- S3: System artifact, MCP and catalog stop describing effects components (`scripts/build-artifact.mjs`, `scripts/catalog_data.py`, `docs/CATALOGO.md`, `docs/catalog.json`, generated `packages/system/*`, MCP README); schema unchanged unless removal requires it.
- S4: Release and distribution: `scripts/lib/pack-packages.mjs` five-package set, `docs/distribution/{versioning,install,egdev-ds-cli}.md`, AGENTS.md package table, README mentions, `docs/ARQUITECTURA.md`.
- S5: Tests: remove effects-specific suites and cases (package-consumption effects cases, pilot effects pages, `scripts/lib/home-atmosphere-probe.mjs`, `scripts/fixtures/home-atmosphere.mjs`, prop-naming registry rows for effects evidence); keep every non-effects assertion; full Verify list green.
- S6: Effects component docs (`docs/components/{home-template,ambient-background,isotipo-3d,scroll-reveal}`) leave the DS (the site vendored them); leave a short pointer in DECISIONES, not dangling links.
- S7: Release `@egdev/cli` and `@egdev/system` (+ `@egdev/mcp` patch) per versioning.md; notify the egdev-website session when the CLI without effects is released.

## Tasks

- T1 — S1–S6 removal + tests — worker (+ parent deletions) — done (CLI RED 1 fail → GREEN 288)
- T2 — S5 full Verify list — parent — done (17/17 incl. test:package-release, after docs deletions)
- T3 — PR + CI + merge — parent — in progress
- T4 — S7 release + pack + notify site — parent — pending

## Log

- L1: egdev-website session (correlation 92c19a6efc8e626359f97da9a95ecdd6), 2026-12-03: "CONFIRMED, the site no longer depends on @egdev/effects. ... Your step 3 (removal PR) can proceed. Please transfer #645 and #670 to egdev6/egdev-website now ... The site will keep CLI 0.8.0 and run no egdev-ds upgrade until your cli without effects is released; tell me when it is."
- L2: Transferred #670 → egdev6/egdev-website#69 and #645 → egdev6/egdev-website#70.
- L3: Worker cannot delete files; parent deleted packages/effects, the two home-atmosphere scripts and docs/components/{home-template,ambient-background,isotipo3d,scroll-reveal}; three approval receipts relocated byte-identical to docs/decisions/; hash-bound history kept; 17 usage-less conventions stay approved; S2: upgrade leaves a consumer's @egdev/effects entry untouched with one stderr notice.
