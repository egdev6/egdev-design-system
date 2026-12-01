# Carousel v0.5 — implementation evidence

## Scope and authority

- [Spec](spec.md), payload SHA-256 `1fb9f358607425ffb16901cc191666e46e59ef5ced296f5daaa0ceff08c00ac5`.
- [Plan](implementation-plan.md), payload SHA-256 `387f723a69a1019554fc6d75c06e450d14982db74186df135a44e16354435258`.
- T8, S4–S5; owner approval of the spec and plan is recorded in `odd/tasks/website-backlog-v2.md`, L14. The [naming receipt](prop-naming-approval.json) renews only the `carousel-track-layout` use text and preserves its prior receipt. `trailing-actions` and `visual-treatment` gain or update only Carousel usage evidence.
- No stylesheet, public export, token, dependency, TipCard, legacy CSS, or Storybook configuration change. No captures were taken. Visual conformity: **Not evaluated**.

## Acceptance evidence

| Row | Observed RED | Observed GREEN or preserved behavior | Remaining evidence |
| --- | --- | --- | --- |
| CR-01 | Rail rendered the old full basis in the component test. | The original 109 tests still pass. The four default/full-width layout and emphasis combinations retained the same computed padding, gap, scrollbar policy and slide widths before and after the build. No new own attribute reached the DOM. | Other engines. |
| CR-02 | The preview had no token-backed rail geometry. The baseline Chromium probe measured visible widths `0 / 960 / 0` in a 960 px track. | Shipped CSS centers real first, middle and last slides using two non-empty pseudo-element bookends. At 960 px, all three 256 px posters are visible; at 320 px, the 243.19 px poster shows peeks of 15.58 and 16.45 px. No page overflow. At 320.5 px RTL and 320 px RTL with 2× CSS zoom, both endpoints remain reachable. | Live resize and the non-Chromium matrix. |
| CR-03 | Current-identity scenarios had no rail emphasis or forced-color rail cue. | Public component tests preserve one accepted identity, including drag, scroll settlement, controlled rejection, layout switch and keyboard acceptance; reorder preserves the live message without announcing again, and invalid/empty input stays empty. The largest drift in the physical Chromium scroll probe was 0.438 px. | Real pointer/touch and hydrated native settling. |
| CR-04 | Accessible link/button missing; `actions` leaked as an attribute in the baseline. | Native activation, forward/reverse Tab order, absence/null/false, control identity, empty availability and consumer focus lifecycle pass. Packed SSR/CSR pass on React 18 and 19. The Chromium fixture's wrapped action fits at 320 px, measures 51.88 px tall, and does not overlap the navigation hit areas. | Owner's localized examples in the actual host. |
| CR-05 | The compiled preview had no forced-color rail focus selector, and on the baseline no glow was computed for rail. | Actual shipped CSS resolves focus above the glow; at least 19.18 px of track space surrounds the focused poster in the measured cases. Chromium emulation removes the shadow, changes the outline on focus, and disables the transition under reduced motion. | Pixel-level glow visibility and contrast against the real host, and real Windows contrast. |
| CR-06 | The installed extractor returned only `default` / `full-width` and had no `actions` row. Packed baseline SSR did not render the action. | Final extraction retained `default`, `full-width`, `rail` in that order; only layout and treatment have explicit defaults. The action stays documented with Controls disabled and a `RailWithAction` reason. Installed metadata tests had zero owned diagnostics. Three new stories are in the static Storybook index. The artifact and consumers agree on the API. | Owner's browser check of actual Docs/Controls widgets. |

### Browser conditions

Headless Google Chrome 148.0.7778.167 on Linux, 1280 × 900 viewport, default tokens and packaged UI CSS (no consumer Tailwind). The read-only SSR fixture uses default TipCards, one Button composed as a native link, and no external fonts or images. Geometry is measured after native horizontal scrolling. The 2× case uses CSS zoom; it is not evidence from a browser UI zoom session. The test removes its own fixture and profile.

The #608 register and #612 web type/width revisions are not in the verification worktree; the plan's linked proposal files are absent here. Run matched Grafito/Pulso documents after those exact revisions are available; set `data-eg-register="pulso"` on the document, not Carousel. Firefox, WebKit and WebView2 were not evaluated. This evidence does not adopt VIS-01/02 or replace owner Storybook verification.

## Foreground checks

| Command | Result |
| --- | --- |
| `pnpm exec vitest run packages/ui/src/molecules/carousel/Carousel.test.tsx --maxWorkers=2 --no-cache --configLoader runner` | RED exit 1, 7 failed; GREEN exit 0, 116/116 |
| `pnpm exec vitest run packages/ui/src/lib/carousel-docgen.test.ts packages/ui/src/lib/storybook-controls.test.ts packages/ui/src/lib/storybook-css.test.ts --maxWorkers=2 --no-cache --configLoader runner` | RED exit 1, 7 failed; GREEN exit 0, 401/401 |
| `pnpm props:docs` | Exit 0; generated view refreshed |
| `pnpm props:check` | Exit 0; exact source and approval revisions valid |
| `pnpm test:props` | Exit 0, 145/145 |
| `PYTHONDONTWRITEBYTECODE=1 python3 scripts/build_catalog.py` | Exit 0; 127 rows |
| `pnpm artifact --write` | Exit 0 |
| `pnpm system:docs` | Exit 0 |
| `pnpm artifact --check` | Exit 0 |
| `pnpm system:check` | Exit 0 |
| `pnpm mcp:readme` | Exit 0; examples refreshed from the server |
| `pnpm test:artifact` | Exit 0, 72/72 |
| `pnpm test:system` | Exit 0, 48/48 |
| `pnpm test:mcp` | Exit 0, 20/20 |
| `pnpm typecheck` | Exit 0 |
| `pnpm lint` | Exit 0 |
| `pnpm test` | Exit 0, 4,802/4,802 across 168 files |
| `pnpm build` | Exit 0; shipped native CSS and declarations verified |
| `pnpm storybook-build` | Exit 0; standard bundle warnings only |
| `pnpm test:package-exports` | With `EGDEV_CAROUSEL_CHROME=/usr/bin/google-chrome`: RED exit 1 against baseline artifacts, 3 failed; GREEN exit 0, 162/162 including the real Chromium probe |
| `pnpm test:package-consumption` | Exit 0, 14/14; React 18.3.1 and 19.3.0 each 7/7. Network enabled, stores isolated in OS temp. |

The original verification cycle found two test-harness assumptions: the artifact expresses omission as `default: null`, and a browser viewport rectangle must be remeasured after `scrollIntoView` can scroll the page vertically. Both corrections leave the intended assertions in place. The first artifact run exceeded a 120-second tool timeout; the final run completed in 107 seconds. No checks were disabled.
