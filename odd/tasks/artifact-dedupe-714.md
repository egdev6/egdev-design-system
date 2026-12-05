# Deduplicate components[].variants in design-system.json (#714)

Follow-up from #709 D12. Breaking schema change for artifact readers; needs a spec and owner approval before implementation.

## Specs

- S1 (#714): "Deduplicate the repeated variant entries (for example an interned variant table referenced by id). This is a breaking schema change (`schemaVersion` 2.0.0) for readers (`@egdev/mcp`, `system.md` renderer, any app reading the artifact), so it needs a spec and owner approval, and should be decided before the next size limit is reached."
- S2: Readers keep working: `@egdev/mcp` and the `system.md` renderer read 2.0.0 (and, if decided, still accept 1.0.0); the artifact docs describe the migration for any external reader.

## Tasks

- T1 — S1–S2 proposal with measured savings (docs only) — worker — done (design A saves 30,817 B; 92,317 B headroom; 7–28 days runway)
- T2 — owner decision — parent — done (L2: do not deduplicate)
- T3 — implementation — dropped (L2)
- T4 — record proposal, close #714, open growth follow-up — parent — in progress

## Log

- L1: Owner 2026-12-05: "714".
- L2: Owner 2026-12-05: "No deduplicar; replantear el límite". #714 closed as not planned (one-time 30,817 B saving does not justify a breaking schema 2.0.0); proposal kept as the measurement record. Follow-up: https://github.com/egdev6/egdev-design-system/issues/717 (growth analysis and what the size limits protect).
