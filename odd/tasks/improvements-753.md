# #753: One command to regenerate all generated artifacts, and a drift check in CI

Part of the DS improvements roadmap (#762). Specs reference the issue as filed; read it with `gh issue view 753` before work. Plans go in the commit.

## Specs

- S1 (#753): implement the issue's Proposal and meet its Acceptance as filed in https://github.com/egdev6/egdev-design-system/issues/753.
- S2 (repo rules): follow AGENTS.md (English artifacts, tokens only, no new dependencies or token values without owner confirmation, Conventional Commits). Keep behavior for existing consumers unless the issue says otherwise.
- S3: `pnpm generate` and `pnpm generate:check`; add a `generate:check` step to CI Verify. Do not restructure CI jobs or caching (that is #757).

## Tasks

- T1 — S1–S3 implementation, tests and docs — worker — done

## Log

- L1: Owner 2026-12-09: "armalo y empieza. abre hasta 3 subagentes que paralelicen trabajo hasts terminar. la de diseño dejala prndiente psra el final" — after approving the audit issues ("Crear issues agrupadas (recomendado)"). Roadmap: #762.
- L2: T1 verified S1–S3. CI Verify and pre-push check drift; no jobs or caching changed.
  - `node --test scripts/generate.test.mjs`: RED exit 1 (3 expected failures); GREEN exit 0 (3/3).
  - `pnpm generate:check`: exit 0 with fresh tracked outputs and no local token or MCP build.
  - `pnpm lint`: exit 0 (1,189 files); `pnpm typecheck`: exit 0.
  - `pnpm test:artifact`: exit 0 (125/125); `pnpm test:system`: exit 0 (54/54).
