# Consumer request #729: LanguageSwitcher flags only (opt-in)

Website request, owner-approved and relayed by the website session on 2026-12-06. Plans go in the commit.

## Specs

- S1 (#729): "Each option shows only its flag, at a size that still reads as a comfortable target (keep the existing touch-target rules). The language name stays the accessible name of each link (and `lang`/`hreflang` as today), so screen readers still announce "Español" / "English". The current language stays distinguishable without the text: the Pulso secondary style it already has (red .12 fill, red .45 border) and `aria-current`; whether the check mark stays is the DS's call (the owner's wording suggests flags only)."
- S2 (owner scope update, L2): "the flag-only LanguageSwitcher must be opt-in per instance; visible language names stay the default."
- DS decisions (L3): prop `hideLabel` (reuses the approved `visually-hidden-label` convention, default `false`); the check mark is not rendered when `hideLabel` is set; the current item must stay distinguishable by a non-text cue in both Pulso and Grafito (verify; report if Grafito has none).

## Tasks

- T1 — S1–S2 LanguageSwitcher `hideLabel` + integration (registry, re-pins, catalog, artifacts) — worker — done (4,989 tests; test:artifact parity waits for the concurrent #731 Carousel props; Grafito current item already distinct)
- T2 — full Verify, PR, release with #724–#727, close #724–#727 and #729, notify Quorb and website — parent — pending

## Log

- L1: Website session relay 2026-12-06: new consumer request from Enrique, #729, "LanguageSwitcher showing only the flags ... label kept as the accessible name (plus lang/hreflang), current item still distinguishable via the Pulso secondary style + aria-current; check mark is your call (owner said "flags only")."
- L2: Website session relay 2026-12-06: owner scope update ("modificarlo para que sea opcional"): opt-in per instance; visible names stay the default.
- L3: Parent decisions 2026-12-06, reported to the owner: prop name `hideLabel` (approved convention), no check mark when hidden.
