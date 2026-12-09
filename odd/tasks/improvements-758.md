# #758: TabBar forced-colors focus; verify CommandPalette focus

Part of the DS improvements roadmap (#762). Specs reference the issue as filed; read it with `gh issue view 758` before work. Plans go in the commit.

## Specs

- S1 (#758): implement the issue's Proposal and meet its Acceptance as filed in https://github.com/egdev6/egdev-design-system/issues/758.
- S2 (repo rules): follow AGENTS.md (English artifacts, tokens only, no new dependencies or token values without owner confirmation, Conventional Commits). Keep behavior for existing consumers unless the issue says otherwise.
- S3: match the #553 forced-colors focus pattern used by Button and Switch; add tests through the public components. Version the affected component specs only if their contract text changes.

## Tasks

- T1 — S1–S3 implementation, tests and docs — worker — done (RED 5 → GREEN 34; full suite 5,089 green after building tokens; lint, typecheck, props, artifact, system checks)

## Log

- L1: Owner 2026-12-09: "armalo y empieza. abre hasta 3 subagentes que paralelicen trabajo hasts terminar. la de diseño dejala prndiente psra el final" — after approving the audit issues ("Crear issues agrupadas (recomendado)"). Roadmap: #762.
