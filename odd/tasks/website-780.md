# #780: Black floating surfaces in Pulso

egdev-website request (egdev6/egdev-website#101). Read `gh issue view 780`. Plans go in the commit.

## Specs

- S1 (#780): "The owner wants the floating surfaces of the website (Pulso register) to have a **black background**, matching the page, instead of the current red-tinted grey." Affected: site search palette (CommandPalette dialog), SectionNav popover, mobile navigation menu sheet/dialog. "Readability and contrast over light content (the AA goal of #728) must be kept."
- S2 (approach): in the Pulso register only, the overlay fill becomes the Pulso page black (its canvas token) mixed at 93% with a solid canvas fallback, in packages/tokens/src/theme.css (token change requested by the owner via #780). Grafito is unchanged. Keep the #728 ink rules, edge/elevation/blur and reduced-transparency behavior; update docs/MATERIAL.md.
- S3 (proof): scripts/overlay-contrast.mjs must still pass AA for every role over white in both registers (report Pulso before/after); update artifact/package pins only as a direct consequence, with comments naming #780.

## Tasks

- T1 — S1–S3 — worker — done. The token contract and the shared-fill Chromium assertions failed
  before the fix. After it, 106 token tests, all 38 AA checks, and 7 portalled panel checks passed.
  Chromium 153.0.8010.12 computed `color(srgb 0 0 0 / 0.93)` for the Pulso Surface probe,
  CommandPalette (1280 px), and TopBar mobile menu (390 px), replacing
  `color(srgb 0.172549 0.0666667 0.0980392 / 0.93)`. Grafito kept its 93% level-2 fill.
  All requested CI gates exited 0; the package-export gate excluded SectionShell as requested
  and reported 4 additional skips. The parent runs the package-consumption suite.

| Pulso ink over white | Before | After |
|---|---:|---:|
| Body: default | 14.567:1 | 18.756:1 |
| Body: secondary | 9.070:1 | 11.679:1 |
| Body: muted | 5.722:1 | 7.368:1 |
| Brand: canvas role on overlay | 5.866:1 | 7.554:1 |
| Brand: hover | 5.866:1 | 7.554:1 |
| Brand: raised | 5.866:1 | 7.554:1 |
| UI: focus ring | 14.567:1 | 18.756:1 |
| Link: default | 5.866:1 | 7.554:1 |
| Link: hover | 6.750:1 | 8.692:1 |
| Soft brand Badge | 5.360:1 | 7.037:1 |
| Timeline: highlighted brand event | 5.456:1 | 7.153:1 |
| Timeline: chat command | 5.380:1 | 7.083:1 |
| Timeline: highlighted command | 5.456:1 | 7.153:1 |
| Timeline: highlighted body | 8.437:1 | 11.060:1 |
| Timeline: highlighted emphasis | 13.549:1 | 17.762:1 |
| Timeline: highlighted timestamp | 5.322:1 | 6.977:1 |
| CalendarGrid: Today | 5.593:1 | 7.305:1 |
| CalendarGrid: current weekday | 5.593:1 | 7.305:1 |
| CalendarGrid: new metadata | 6.880:1 | 6.880:1 |

## Log

- L1: Owner 2026-12-09: "haz la issue de website y luego seguimos con las otras. Puedes abrir hasta 3 subagentes en paralelo hasta terminar"
- L2: Owner confirmed #780 applies only to the shared overlay fill. In Chromium, the
  SectionNav popover already renders near-black per #698: `rgb(10, 10, 10)` without a bounded
  backdrop, and `rgba(10, 10, 10, 0.92)` with a bounded backdrop. Both branches are unchanged.
  If egdev-website still sees level 2, re-measure the opened popover's computed background on
  the real page with the installed CSS and Pulso register before proposing another change.
