# Deduplicate components[].variants in design-system.json (#714)

Follow-up from #709 D12. Breaking schema change for artifact readers; needs a spec and owner approval before implementation.

## Specs

- S1 (#714): "Deduplicate the repeated variant entries (for example an interned variant table referenced by id). This is a breaking schema change (`schemaVersion` 2.0.0) for readers (`@egdev/mcp`, `system.md` renderer, any app reading the artifact), so it needs a spec and owner approval, and should be decided before the next size limit is reached."
- S2: Readers keep working: `@egdev/mcp` and the `system.md` renderer read 2.0.0 (and, if decided, still accept 1.0.0); the artifact docs describe the migration for any external reader.

## Tasks

- T1 — S1–S2 proposal with measured savings (docs only) — worker — in progress
- T2 — owner approval — parent — pending
- T3 — implementation (builder, readers, tests, docs) — worker — pending
- T4 — integration, Verify, PR, release, close #714 — parent — pending

## Log

- L1: Owner 2026-12-05: "714".
