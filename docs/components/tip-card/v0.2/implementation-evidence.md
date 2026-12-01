# TipCard v0.2 — implementation evidence

## Scope and authority

- T8, S4–S5. The [spec](spec.md) and [implementation plan](implementation-plan.md) payload hashes match their recorded SHA-256 values. Owner decision L14 selects the opaque `--color-surface-0` caption backing for every user, with system colors in forced-colors mode. The proposed scrim token was not added. No stylesheet, dependency, register, public export inventory, legacy CSS or Carousel changes.
- `variant` reuses `visual-treatment`. All five usage records for `TipCardProps` cite the reviewed source bytes; the `cover-badge` approval and TipCard exception are unchanged.
- No captures were taken. Visual conformity: **Not evaluated**. Owner Storybook review remains a separate gate.

## Acceptance evidence

| Row | Observed RED | Observed GREEN or preserved behavior |
| --- | --- | --- |
| TC-01 | `variant="default"` and an unknown value leaked to the native article. | Omitted, explicit default and unknown values share the unpainted below-cover caption. Existing blank-title, badge, named article, crop and placement cases pass. |
| TC-02 | The cover and caption had no shared stage or CSS track; the shipped baseline did not overlap. | One 2:3 cover and one badge-first caption. Short captions meet the poster edge; long text and unbroken words wrap and spill below the cover without clipping or page overflow. |
| TC-03 | No clipped well or opaque backing was present. | The compiled CSS paints one opaque caption over an isolated well, with no background image or filter on the caption. Shipped CSS preserves the legacy card, but inheritance of its coverflow variables does not dim or move either React treatment. |
| TC-04 | The new appearance leaked through the rail's native article. | The named poster preserves its heading rank and image alternative with no new tab stop. The rail moves focus and accepted state on Arrow Right; Chromium observes the focus treatment above the current-slide glow and a forced-color outline. |
| TC-05 | AST, installed metadata and compiled CSS had no new API, control or geometry. | Installed enhancer has no TipCard diagnostics. Built Docs renders one native select with `Choose option...` → `default` → `overlay` and documents the default without supplying it as an arg. Artifact, naming, packed types, SSR/CSR and CSS checks pass. |

## Chromium conditions and results

Headless Google Chrome 148.0.7778.167 on Linux. Local shipped native tokens and UI CSS, no consumer CSS patch or Tailwind compiler. The Pulso comparison supplies the exact scoped rules from `bb6fed71b008acf0ff27378e553f975ebfb3290a` (#612, stacked on #608 at `dc2e2dcd4f02fb370f3bf1c09d32b6795ca36382`) on a document with `data-eg-register="pulso"`. The Grafito document uses the unchanged defaults. White, black, split-tone and deliberately broken local images exercise crop, contrast and reservation. Test widths are 320/240 CSS px and 160 CSS px at 2× CSS zoom (not browser UI zoom). The narrow case includes the stacked #617 rail.

- At 320 CSS px the cover viewport measures 294.81 × 442.22 CSS px in both registers. A short caption shares the outer PhotoFrame edge without spill and leaves the upper image exposed. The padded caption uses separate token-backed inline and block spacing so the wider #612 type fits within the shared `--space-16` row.
- On the narrow failed-image and rail cases the 2:3 reservation holds at 2× CSS zoom; text rectangles fit within the opaque backing. The longer caption claims a normal-flow row below the cover. The rail's focused slide stays centered and its frame is within the scrollport.
- Computed title/brand-badge contrast is 18.26:1/5.31:1 in Grafito and 19.77:1/5.31:1 in Pulso. Forced-colors/reduced-motion Chromium probes preserve the geometry and resolve both text pairs to 21:1. The backing is opaque without any preference or feature query; reduced transparency was not separately emulated. Other engines and real platform contrast settings were not evaluated.

The browser harness initially needed a shared SSR root for unique heading IDs, comparison against the bordered PhotoFrame edge rather than its inner image, and live capture of the Docs select's selected index rather than reparsing its static HTML. None changes the component contract.

## Foreground checks

| Command | Observed result |
| --- | --- |
| `pnpm exec vitest run packages/ui/src/molecules/tip-card/TipCard.test.tsx --maxWorkers=2 --no-cache --configLoader runner` | RED exit 1, 5 failed; GREEN exit 0, 36/36 |
| `pnpm exec vitest run packages/ui/src/lib/storybook-docgen.test.ts packages/ui/src/lib/storybook-controls.test.ts packages/ui/src/lib/storybook-css.test.ts --maxWorkers=2 --no-cache --configLoader runner` | RED exit 1, 4 failed; GREEN exit 0, 573/573 |
| `pnpm test:tokens` | Exit 0, 73/73; token source unchanged |
| `pnpm props:docs`; `pnpm props:check`; `pnpm test:props` | Exit 0 each, 145/145 naming tests |
| `PYTHONDONTWRITEBYTECODE=1 python3 scripts/build_catalog.py` | Exit 0, 127 rows |
| `pnpm artifact --write`; `pnpm artifact --check`; `pnpm system:docs`; `pnpm system:check` | Exit 0 each |
| `pnpm mcp:readme`; `pnpm test:artifact`; `pnpm test:system`; `pnpm test:mcp` | Exit 0 each; 73/73, 48/48 and 20/20 tests |
| `pnpm typecheck`; `pnpm lint`; `pnpm build`; `pnpm storybook-build` | Exit 0 each; Storybook has bundler warnings only |
| `pnpm test` | Exit 0, 4,811/4,811 across 168 files |
| `pnpm test:package-exports` | RED exit 1, 2 failed; GREEN exit 0, 164/164 including Chromium geometry and built Docs. Use `EGDEV_CAROUSEL_CHROME`, `EGDEV_TIPCARD_STORYBOOK=1`, and the scoped Pulso CSS in `EGDEV_TIPCARD_PULSO_TOKENS`. |
| `pnpm test:package-consumption` | Exit 0, 14/14; React 18.3.1 and 19.3.0 each 7/7, network enabled with an isolated OS-temp store/cache |
