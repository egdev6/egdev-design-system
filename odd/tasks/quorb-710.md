# Quorb request #710: ColorSwatchGroup size and hidden value, GaugeGroup density

Consumer request #710 (Quorb), triaged and approved by the owner in the issue comments (2026-12-05): https://github.com/egdev6/egdev-design-system/issues/710#issuecomment-7435863337 and #issuecomment-7435956182.

## Specs

- S1 (item 1): ColorSwatchGroup "`size?: 'md' | 'sm'`, with `md` as today's default and `sm` mapping the patch to the 32 px step, gaps scaled accordingly. 32 px stays above the WCAG 2.2 target-size minimum, and focus and selection rings keep their current treatment."
- S2 (item 2): ColorSwatchGroup "a way to hide that current-value line visually while keeping it available to assistive technology (e.g. `hideValue`), for consumers that already show the current value elsewhere." The line is the group-level `<output>` ("label: value"); option labels are already visually hidden.
- S3 (item 3): GaugeGroup "`density?: 'default' | 'compact'`. `default` keeps today's geometry; no change for existing consumers. `compact` sets the gap between rings to half the stroke: slot insets of 0, 1.5 and 3 strokes, and center insets of 1, 2.5 and 4 strokes for one, two and three readings. With three readings the clear center becomes ≈ 43 % of the diameter (29 % today). It applies to preset and numeric sizes alike, and composes with `hideList`. No `centerScale`/`centerSize` prop: the center keeps filling the clear area."

## Tasks

- T1 — S1 + S2 ColorSwatchGroup — worker — done (32/32 tests; sm = size-10 patch, size-12 hit target)
- T2 — S3 GaugeGroup density — worker — done (66 tests; 3 rings clear center 42.86 %)
- T3 — integration (registry incl. new conventions per the approved names, shared tests, catalog, artifacts) + Verify — worker + parent — integrated (4,960 tests); full Verify by parent
- T4 — PR, release, close #710, notify Quorb — parent — pending

## Log

- L1: Quorb session (correlation 399cf1a038bdc1adf666102c4c8f8ead): "#710 is triaged and APPROVED (owner decision 2026-12-05) ... Please follow the usual cataloging/spec/plan flow and tell this session when a release ships it."
- L2: Owner in this session, 2026-12-05: "si" (start #710). Plans in the commit (pulso-parity L19 precedent). Prop names as in the approved spec: `size`, `hideValue`, `density`.
