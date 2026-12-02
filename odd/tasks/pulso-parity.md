# Pulso register: literal parity with pulso.html (#665, #666, #667)

Consumer requests #665/#666/#667 (egdev-website, evidence in /tmp/ws-merge/pulso-ev and the private ds-references branch). Owner decision 2026-12-01: the pulso register targets literal parity with pulso.html.

## Specs

- S1: Decision record — amend docs/DECISIONES.md ("Web vs app registers"): pulso = literal pulso.html parity (geometry, type, material glass, white focus); Grafito apps unchanged. Owner answers (verbatim choices): "Sí, paridad", "Sí, valores reales", "Sí, con prueba de contraste", "Sí, blanco".
- S2: Wave 1 token amendments — pulso scope in packages/tokens/src/theme.css: (A) ~20 geometry overrides (radius/space/control sizes), (B) re-based #612 type table (~12 values from the measured target), (D) white focus ring + 3:1 contrast check. Spec amendments to #612's table + a geometry/focus addendum required before implementation.
- S3: Wave 2 Material glass — MATERIAL.md amendment (glass fill, red rim, glow, hover-glow, flat primary at rest, warm ambient) + scoped tokens + contrast proof; then per-component adoption (Surface, Button, TopBar .55, dock) with plan approvals.
- S4: Wave 3 component fixes/amendments — probable defects first: WebTemplate/SectionShell double 54px offset, Live archive card padding (#665.3); then Hero (glow, SÍGUEME, y-offset), tips rail bleed + dimmed sides, SectionNav dock, PhotoFrame caption dot + tilt, Discord single band, closing icon order, TerminalCard width, measure x=120.
- S5: Evidence bounce-back — reply on #665/#666/#667: triage verdict, items re-classified as approved-decision gaps now accepted, evidence noise to re-measure (font stack rows, #666 table mismatch, #613 selector mismatch, grafito-zone contamination) after the site's cleanup.

## Tasks

- T0 — feature doc + triage replies on #665/#666/#667 — inline — done (triage comment posted on all three issues, 2026-12-01)
- T1 — S1+S2 spec amendments (decision record, #612 re-base, geometry/focus addendum) — worker — done, awaiting owner approval (docs/proposals/website-vi/pulso-parity-wave-1.md, 612 amendment, DECISIONES 2 Dec)
- T2 — S2 Wave 1 token implementation — worker — pending (after T1 approval)
- T3 — S2 independent verification — verify — pending
- T4 — S3 Wave 2 Material glass spec (owner approval gate) — pending
- T5 — S3 Wave 2 implementation + verify — pending
- T6 — S4 Wave 3 defect fixes (offset, padding) — pending
- T7 — S4 Wave 3 per-component amendments — pending
- T8 — release + close #665/#666/#667 — pending (needs grants)

## Log

- L1: Triage verdict (explorer, 2026-12-01): most measured diffs trace to approved #608/#612 decisions, not defects; root classes A geometry, B type, C material glass, D focus, E component layout, F evidence noise. Probable true defects: WebTemplate/SectionShell double offset; #665.3 archive card padding; #610 silent engine failure on non-hex color.
- L2: Owner approved literal parity (four structured answers above).
- L3: References copied for workers to /tmp/pulso-ref (pulso.html, pulso-source.html from egdev-website egdev-foundation/reference-web; values.md from egdev-website origin/ds-references 2026-12-01).
