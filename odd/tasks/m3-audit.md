# Catalog-wide M3 contract audit

Owner-initiated initiative: audit @egdev/ui components against the M3 component contract with skills/components-auditor, plan first.

## Specs

- S1: Plan the audit before running it: inventory of exported components by level, what M3 compliance means today (skills/_shared/component-contract.md, components-auditor procedure), existing audit/evidence records, cost per component, batching and order, how findings become issues/fixes, and a roadmap proposal for owner approval.
- S2: No component changes until the owner approves the plan.

## Tasks

- T1 — S1 audit plan proposal (docs only) — worker — done (105 units / 170 exports; 65–67 batches estimated)
- T2 — owner decision — parent — done (L2: wave 0 scanner only)
- T3 — wave 0: read-only advisory pre-pass scanner + baseline findings report — worker — done (13 tests; baseline 127 findings: 5 mismatch, 122 candidate)
- T4 — Verify, PR, CI, merge; present findings for the owner to decide the manual audits — parent — in progress

## Log

- L1: Owner 2026-12-05: "auditoria" (choose the catalog-wide M3 audit planning over waiting).
- L2: Owner 2026-12-05 chose "Solo la ola 0 (escáner)": implement only wave 0, the read-only advisory catalog-wide pre-pass scanner (plan D2); manual audits (pilot and waves A–D) and decisions D1, D3–D8 stay open until the owner reviews the scanner findings.
