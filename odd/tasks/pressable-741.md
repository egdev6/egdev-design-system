# Consumer request #741: Pressable primitive (bare interactive control)

Quorb request; the owner chose a new primitive on 2026-12-07 in this session. Plans go in the commit.

## Specs

- S1 (#741): "The widget strip needs a circular, non-button-looking interactive control (consumer-set diameter, e.g. 34-56px) that wraps a GaugeGroup (density=compact, up to 3 rings + center content) and behaves as a button (click, hover, focus-visible, aria-label/aria-expanded, pointer handlers for drag-reorder)."
- S2 (owner, L2): new primitive (working name `Pressable`, final name confirmed against the prop/component naming conventions): native `<button type="button">` (optionally `asChild` via Slot), no background, border or padding; `radius` md or full per L3 (originally proposed as `shape` circle or rounded); size given by its content; only the DS focus-visible ring plus subtle token-backed hover/pressed feedback and `disabled`; forwards `onClick`, pointer events, `aria-label`, `aria-expanded` and other native props; requires an accessible name because the content is usually decorative.

## Tasks

- T1 — S1–S2 primitive (cataloging, spec, component) — worker — done (11 tests; name Pressable confirmed)
- T2 — rename shape → radius (L3) + integration (barrel, registry, catalog, artifacts) — worker — done (5,077 tests; prepass 0; Chromium orb captures reviewed)
- T3 — full Verify, PR, release, close #741, notify Quorb — parent — done (PR #744, release #745; #741 closed; Quorb notified)

## Log

- L1: Quorb issue #741 (author sosan, 2026-12-07), consumer quorb#327 widget orb; current mitigation neutralizes a neutral Button's paint from consumer CSS.
- L2: Owner 2026-12-07: asked "tendría sentido una primitiva?", then approved "Sí, primitiva Pressable" (shape circle/rounded, content-sized, DS focus ring, accessible name required).
- L3: Integration stopped at the naming gate: `shape` conflicts with the approved `corner-radius` convention (`radius`). Owner 2026-12-07 chose "Renombrar a `radius`": `Pressable radius?: 'md' | 'full'` (full = circle for square content such as the orb), following the approved convention with no exception.
