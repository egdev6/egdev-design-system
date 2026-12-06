# Consumer request #737: Pulso Closing show title splits words on wide screens

Website request from the owner, relayed by the website session on 2026-12-06. Ships with #736. Plans go in the commit.

## Specs

- S1 (#737): "Closing show title splits «¿CONSTRUIM/OS» at >=1300 px: font 118-132 px vs a ~590 px column; Hero already caps show at 96 px under Pulso, the Closing does not). Expected: cap the Closing show title (e.g. 96 px like Hero) so words never split."
- S2: mirror Hero's existing Pulso cap for `titleVariant="show"` (`min(var(--text-title-show), var(--text-display-show))`), token-backed; Grafito and the `hero` title variant unchanged.

## Tasks

- T1 — S1–S2 Closing show-title cap (component, spec, tests) — worker — done (40 tests; Chromium: fits with ~55 px spare at 1300–1920 px)
- T2 — integration with #736 (worker), full Verify, PR, release, close #737, notify website — parent — in progress

## Log

- L1: Website session relay 2026-12-06 (correlation 5655e162909eed0161e8339e87f22d85): owner request — cap the Closing show title like Hero so words never split. Issue #737.
