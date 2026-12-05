# Review artifact growth and what the size limits protect (#717)

Follow-up from #714 (owner decision: do not deduplicate; rethink the limit). Analysis and proposal first, then owner decision, then implementation.

## Specs

- S1 (#717): "Explain the growth: which sections grow per component or per release (size breakdown by top-level key and per component), and whether any of it is avoidable redundancy that needs no schema break."
- S2 (#717): "Decide what the size limits are for: what consumers (the MCP server, `system.md`, agents' context) actually need, and which limit is meaningful (for example keep only the 1 MiB check, a per-section budget, or a growth-per-component budget)."
- S3 (#717): "Record the decision in docs/distribution/design-system-artifact.md and adjust scripts/design-system-artifact.test.mjs accordingly."

## Tasks

- T1 — S1–S2 analysis and proposal (docs only) — worker — in progress
- T2 — owner decision — parent — pending
- T3 — S3 implementation (docs, size tests, any non-breaking redundancy removal) — worker — pending
- T4 — Verify, PR, release if needed, close #717 — parent — pending

## Log

- L1: Owner 2026-12-05: "encaramos" (start #717).
