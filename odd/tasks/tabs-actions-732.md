# Consumer request #732: Tabs end-of-strip actions slot

Quorb request, accepted by the owner on 2026-12-06 in this session. Joins the held batch. Plans go in the commit.

## Specs

- S1 (#732): "A supported slot for end-of-strip actions on `Tabs` — e.g. an `actions?: ReactNode` prop rendered inside the tab-list row (after the scroll area, before/after scroll buttons), so the strip keeps its actions without reducing the width of the tab panels. The slot should be reserved in the row only (the panels below keep full width), and it should compose with the existing scroll buttons when the strip overflows."
- S2 (owner, L2): a Tabs variant: optional `actions`, in the same row but outside the tablist (Radix keyboard navigation untouched), composing with the scroll buttons; without `actions`, markup identical to today.

## Tasks

- T1 — S1–S2 Tabs `actions` + integration (registry, re-pins, catalog, artifacts) — worker — done (5,036 tests; reuses approved trailing-actions)
- T2 — full Verify, PR, merge; release held — parent — in progress

## Log

- L1: Quorb issue #732 (author sosan, 2026-12-06), consumer: settings drawer accounts tabs with an "Añadir cuenta" button.
- L2: Owner 2026-12-06: "Sí, como variante de Tabs" — optional `actions` outside the tablist, composes with scroll buttons, no change without it.
