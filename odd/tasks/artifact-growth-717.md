# Review artifact growth and what the size limits protect (#717)

Follow-up from #714 (owner decision: do not deduplicate; rethink the limit). Analysis and proposal first, then owner decision, then implementation.

## Specs

- S1 (#717): "Explain the growth: which sections grow per component or per release (size breakdown by top-level key and per component), and whether any of it is avoidable redundancy that needs no schema break."
- S2 (#717): "Decide what the size limits are for: what consumers (the MCP server, `system.md`, agents' context) actually need, and which limit is meaningful (for example keep only the 1 MiB check, a per-section budget, or a growth-per-component budget)."
- S3 (#717): "Record the decision in docs/distribution/design-system-artifact.md and adjust scripts/design-system-artifact.test.mjs accordingly."

## Tasks

- T1 — S1–S2 analysis and proposal (docs only) — worker — done (792,350 B; MCP load 3.66 ms / 1.39 MiB)
- T2 — owner decision — parent — done (L2: approve D1–D4)
- T3 — S3 implementation (docs, size tests, advisory growth report) — worker — done (106 artifact tests, report + advisory CI summary)
- T4 — Verify, PR, close #717 (no package release: repo tooling and README only) — parent — in progress

## Log

- L1: Owner 2026-12-05: "encaramos" (start #717).
- L2: Owner 2026-12-05 approved all four recommendations of docs/proposals/tooling-2026-12/717-artifact-growth-and-limits.md: D1 keep the strict 1 MiB check on design-system.json, retire the 832 KiB per-file failure; D2 advisory per-key, per-export, shipped JSON, compressed tarball and system.md byte deltas on artifact-changing PRs; D3 keep compact schema 1.0.0 and its values (no stripping defaults, no dedupe, no gzip retune); D4 prefer scoped lookup, no hard system.md or response cap until a reader budget is measured.
