# SectionPanel: neutral named section panel (#624)

Consumer request #624 (Quorb Settings sections; unwanted "Ready" badge from ModuleCard). Spec and plan approved 2026-12-01.

## Specs

- S1: SectionPanel v0.1 — docs/components/section-panel/v0.1/spec.md (AC-01–AC-10, D1–D4), plan docs/components/section-panel/v0.1/implementation-plan.md. Shared band recipes extracted into module-card/types.ts; ModuleCard emitted classes and DOM unchanged (AC-08).

## Tasks

- T0 — spec + plan docs commit — inline — done (e192da1)
- T1 — S1 SectionPanel implementation (single unit) — worker — done (213e7af, 854 authored lines accepted as one unit)
- T2 — independent verification (Risk: item 3, ModuleCard shared internals) — verify — done (PASS; 72-render differential byte-identical vs 4855de6)
- T3 — PR, required checks, merge — inline — in progress (owner granted)

## Log

- L1: Owner approved the new SectionPanel direction for #624 ("si"), the spec ("si") with D1–D4 via structured questions, and the plan ("si"). Public commitment posted on #624 (comment 7312922097): issue stays open until a release ships SectionPanel.
- L2: T2 independent verification PASS (72-render ModuleCard differential byte-identical vs 4855de6). Owner granted push, PR and merge after required checks: "si". PR cites Refs #624 (not Resolves) so the issue stays open until a release ships SectionPanel.
