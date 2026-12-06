# Consumer request #731: Carousel rail edge fade and hidden scrollbar (opt-in)

Website request from the owner, relayed by the website session on 2026-12-06. Joins the held release batch (#724–#729). Plans go in the commit.

## Specs

- S1 (#731): Carousel `trackLayout="rail"` in Pulso: "edge fade at both ends like pulso.html .tips-rail mask linear-gradient(90deg, transparent, #000 12%, #000 88%, transparent)".
- S2 (#731): "hide the platform scrollbar (scrollbar-width:none) keeping native scroll, controls and progress."
- S3 (#731): "Opt-in per instance is fine." Defaults keep today's rail.
- S4 (#731 scope update, L3): "add the pulso.html coverflow perspective to the rail: container perspective 1400px; per card --d (signed distance from centre in card widths, ±2.5) and --ad (min 1.6, |d|); transform translateZ(ad*-120px) rotateY(d*-14deg) scale(1-ad*.1), opacity 1-ad*.45, image brightness 1-ad*.35; centre card flat; reduced motion flat." Exact values: issue comment (copy at /var/tmp/issue-731-coverflow.md). Opt-in per instance.
- S5 (owner exception, L4): limited exception — only the Carousel rail with the opt-in coverflow: two validated, clamped numeric custom properties (`--eg-rail-d` in ±2.5, `--eg-rail-ad` in 0–1.6) set inline on each slide from the scroll position and read by static utilities; no color or other inline appearance; flat under reduced motion.

## Tasks

- T1 — S1–S3 Carousel rail options (component, spec, tests, stories) — worker — done (136 tests; Chromium fixture)
- T1b — S4–S5 coverflow (component + exception text draft) — worker — done (3D verified in Chromium; exception text in v0.7 evidence)
- T2 — integration (exception text, registry, re-pins, catalog, artifacts) — worker — done (5,006 tests; prepass 0 mismatches)
- T3 — full Verify, PR, merge; release stays on hold per owner — parent — pending

## Log

- L1: Website session relay 2026-12-06 (correlation 6078b9135b10aa45d8b4aae3e6c3ab9a): "new consumer request from Enrique: #731 — Carousel trackLayout="rail" in Pulso: (1) edge fade at both ends like pulso.html .tips-rail mask linear-gradient(90deg, transparent, #000 12%, #000 88%, transparent); (2) hide the platform scrollbar (scrollbar-width:none) keeping native scroll, controls and progress. Opt-in per instance is fine."
- L2: Owner 2026-12-06: "no lances release todavia, vamos a incluir más ajustes" — release held; #731 joins the batch.
- L3: Website session relay 2026-12-06 (correlation 7085f21c80ddcb7718ed829db4fa28ab): owner-approved scope update for #731 — pulso.html coverflow perspective on the rail (values in S4).
- L4: Owner 2026-12-06 approved "la excepción acotada": only Carousel rail coverflow; `--eg-rail-d` (±2.5) and `--eg-rail-ad` (0–1.6) validated and clamped, inline per slide, read by static utilities; nothing else inline; flat with reduced motion.
- L5: Owner 2026-12-06: "ten en cuenta también el tema 3d" — the coverflow must be a real 3D effect (perspective 1400px, translateZ depth, rotateY toward the centre), with no flattening ancestor (mask, overflow, filter) and the centre card on top; verify in a browser.
