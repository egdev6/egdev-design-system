# #754: Compute registry pins, amendment receipts, spec hashes and test inventories

Part of the DS improvements roadmap (#762). Specs reference the issue as filed; read it with `gh issue view 754` before work. Plans go in the commit.

## Specs

- S1 (#754): implement the issue's Proposal as filed in https://github.com/egdev6/egdev-design-system/issues/754: `props:rebase <path…>`, `props:receipt <conventionId>`, `docs:hash [--check]`, and snapshot-based inventories.
- S2 (repo rules): follow AGENTS.md (English artifacts, no new dependencies, Conventional Commits). Keep existing behavior of `props:check`/`props:docs` unchanged.
- S3 (open decision in the issue): keep review explicit — rebase only named files, print a diff/summary of every changed pin; never auto-rebase everything. Snapshot migration may be limited to the inventories listed in the issue if a full migration is too large; report what remains.

## Tasks

- T1 — S1–S3 implementation, tests and docs — worker — done
  - RED: 10 new assertions failed before the CLI entry points and receipt-derived projection existed; the existing checks passed. The added legacy-scope case also failed before those formats were supported.
  - GREEN: `pnpm props:check`, `pnpm test:props` (170 passed), `pnpm lint`, `pnpm typecheck`, and `pnpm test` (175 files, 5,084 tests passed) all exited 0.
  - Read-only `pnpm docs:hash --check`: 187 current, 45 stale, 33 pending, 4 unparseable (exit 1 for the historical findings). No historical docs rewritten.
  - The reviewed Storybook snapshot preserves all 137 own-prop counts. Artifact row and story inventories remain unchanged.

## Log

- L1: Owner 2026-12-09: "armalo y empieza. abre hasta 3 subagentes que paralelicen trabajo hasts terminar. la de diseño dejala prndiente psra el final" — after approving the audit issues ("Crear issues agrupadas (recomendado)"). Roadmap: #762.
