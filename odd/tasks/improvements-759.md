# #759: Automated axe checks in CI and a unified overlay token (#728)

Part of the DS improvements roadmap (#762). Specs reference the issue as filed; read it with `gh issue view 759` before work. Plans go in the commit.

## Specs

- S1 (#759): implement the issue's Proposal and meet its Acceptance as filed in https://github.com/egdev6/egdev-design-system/issues/759.
- S2 (repo rules): follow AGENTS.md (English artifacts, tokens only, no new dependencies or token values without owner confirmation, Conventional Commits). Keep behavior for existing consumers unless the issue says otherwise.
- S3: dev dependencies approved by the owner (L2). Run axe on every Storybook story in Chromium (Storybook Vitest addon / Vitest browser mode) with `a11y.test: 'error'`, as a CI job and an npm script. Existing violations: fix them if small and in-scope; otherwise mark the specific story with a justified, temporary `a11y.test: 'todo'` and list them. Token VALUES in packages/tokens/src/theme.css need separate owner confirmation: for #728, measure and propose the minimal overlay percentage that keeps AA over white, but do not change theme.css; report the proposal.

## Tasks

- T1 — S1–S3 implementation, tests and docs — worker — done

### T1 evidence

- Dependencies provisioned by the parent: `@storybook/addon-vitest@10.6.9`, `@vitest/browser-playwright@4.1.12`, `playwright@1.63.0`. The CLI story gate uses the existing Storybook index and preview in a separate Vitest config; the jsdom suite is unchanged. The new CI job builds tokens and installs Chromium independently of the existing jobs.
- RED: `pnpm test:storybook` exited 1 with 87 axe failures and 1,036 passing stories (112 files, 1,123 stories).
- GREEN: `pnpm test:storybook` exited 0 with 1,123 passing stories (112 files) in Chromium 153.0.8010.12. Of the 87 original failing stories, 29 now pass axe in error mode and 58 have story-local, non-blocking `todo` findings. No global axe rule was disabled.
- PRESERVE: `pnpm test` exited 0 (175 files, 5,089 tests); `pnpm lint` exited 0 (1,191 files); `pnpm typecheck` exited 0 (root and workspace typechecks).

**Fixed:** the shared TopBar brand link and Pressable `CompactOrb` now use names consistent with their visible text. Footer `Grafito`/`WrappedGrafito` use the quiet legal link; SectionShell `ViewportThenContent` uses on-flood text for the link. NowCard `HeadingRanks` has a continuous heading order; PageHeader `HeadingLevels` and SectionHeader `MissingOptionalParts`, `HeadingLevels`, and `Multilingual` use a page-content landmark rather than duplicate banners. Panel `FillHost` and Prose `Overflow` expose a keyboard focus target inside their scrollable content. Timeline `Sizes` has distinct region names. The Grafito SectionNav fixtures now include the visible index and section name in the disclosure label but retain the contrast todo. Pulso SectionNav previews render in their own iframe rather than importing a second generated Vitest suite; a play check waits for their navigation to appear before axe runs.

**Temporary story exceptions** (names are CSF exports):

| Story module | Stories | Remaining finding |
| --- | --- | --- |
| ArticleFeature | `Default`, `PulsoGlass`, `GenerativeCover`, `GenerativeCoverWithMark`, `Widths` | `color-contrast`: axe treats the approved 7%-white decorative cover word as text. |
| BlogGrid | `Default`, `EmptyRows`, `WithoutArchive`, `ComposedLinks`, `Wide`, `Narrow`, `LongContent`, `HostComposition` | Same decorative ArticleFeature cover word. |
| CalendarGrid | `Default`, `TodayAndPast`, `AddIntent`, `MoveMenu`, `NonAcceptingDays`, `WorkWeek`, `Stacked`, `LocalizedMessages` | `color-contrast`: the approved Grafito Today/weekday ink on the tinted lane is 4.45:1. |
| CommandPalette | `Default` | `label-content-name-mismatch`: the visible, decorative SearchTrigger shortcut is not part of the approved name. |
| Field | `Disabled`, `TrailingDisabled` | `color-contrast`: approved disabled dimming lowers non-interactive hint/counter contrast to 2.41:1. |
| Pagination | `Window` | `color-contrast`: the approved dimmed, aria-hidden unavailable Previous/Next placeholders measure 3.23:1. |
| SearchTrigger | `MacHint`, `WindowsHint`, `Disabled`, `FullWidth`, `Activation` | `label-content-name-mismatch`: axe includes the decorative shortcut in the visible label, but the approved accessible name excludes it. |
| SectionNav | `Default`, `Controlled`, `LastWrap`, `LongLocalizedNames`, `Progress`, `Hover`, `ManySections`, `Responsive` | `color-contrast`: the approved Grafito neon numbers on the overlay measure 4.01:1 on the story backdrop. |
| Timeline | `Default`, `EventOrder`, `ElapsedTime`, `ConsumerLayout`, `EqualTimes`, `Short`, `WallClock`, `Highlighted`, `RichEvent`, `Chat`, `ChatSilent`, `ChatBatch`, `RTL`, `PlatformNames`, `Command`, `WithAvatars`, `Localized`, `Narrow`, `HighlightedCommand` | `color-contrast`: the approved Grafito small brand event/command ink measures 4.36:1 on the red tint and 4.30:1 on the command tint. |
| WebTemplate | `CatalogPage` | Same decorative ArticleFeature cover word. |

### #728 white-underlay measurement (owner decision pending)

`node scripts/overlay-contrast.mjs` exited 0. Chromium 153.0.8010.12 resolves the compiled token values for each document register. The script composites the fill used inside `Surface tone="overlay"` and relevant local tints over white in sRGB; blur and saturation leave uniform white unchanged. It uses unrounded WCAG ratios and rounds each minimum up to a hundredth of a percentage point. This is interior text contrast, not a screenshot measurement or a claim about arbitrary backdrops. Fixed-paint text roles such as on-flood and on-status are evaluated on their own colors, not on the overlay.

| Text role or composite | Grafito current (84%) | Grafito minimum | Pulso current (90%) | Pulso minimum |
| --- | ---: | ---: | ---: | ---: |
| Body default | 9.27:1 | 62.29% | 13.27:1 | 58.95% |
| Body secondary | 5.78:1 | 76.75% | 8.26:1 | 72.71% |
| Body muted | 3.64:1 | 90.21% | 5.21:1 | 85.62% |
| Brand default (canvas role) | 2.34:1 | none | 3.35:1 | none |
| Brand hover | 2.60:1 | none | 3.72:1 | 96.46% |
| Brand raised / default Link | 2.34:1 | none | 5.34:1 | 84.90% |
| Link hover | 4.30:1 | 85.34% | 6.15:1 | 80.93% |
| Soft brand Badge (red-250 with 12% tint) | 3.75:1 | 90.14% | 4.95:1 | 86.62% |
| Timeline highlighted event (brand ink on 10% tint) | 2.36:1 | none | 5.03:1 | 86.20% |
| Timeline chat command (brand ink on 3% white tint) | 2.15:1 | none | 4.89:1 | 87.52% |
| Timeline highlighted body | 5.82:1 | 75.64% | 7.77:1 | 72.18% |
| Timeline highlighted emphasis | 9.34:1 | 59.49% | 12.48:1 | 56.61% |
| Timeline highlighted timestamp | 3.67:1 | 90.75% | 4.90:1 | 87.04% |
| CalendarGrid Today (brand ink on 7% tint) | 2.36:1 | none | 5.13:1 | 85.68% |

**No opacity alone reaches AA for every current role.** For example, the neon ink used by Grafito brand-raised and Pulso brand-default peaks below AA at both ends: 3.96:1 on white versus 3.92:1 on solid Grafito and 4.42:1 on solid Pulso. Grafito brand-hover also only reaches 4.35:1 on solid level 2. Intermediate mixes cannot improve on both endpoints.

**Conditional proposal:** use `color-mix(in srgb, var(--color-surface-2) 93%, transparent)` in both registers if the owner also approves using red-250 for small brand text inside overlays, retaining red-200 for Link hover, and keeping canvas-only neon off overlays. The modeled common minimum is 92.23%; at 93% the worst measured role is 4.614:1. If retaining Pulso's red-light brand-hover ink on the overlay while replacing only roles that cannot pass at any opacity, the common minimum is 96.46% (97% whole). No tokens or consumer component paints were changed, and no known-shortfall assertion was added. The #728 token change and visual regression follow-up remain separate from this gate.

## Log

- L1: Owner 2026-12-09: "armalo y empieza. abre hasta 3 subagentes que paralelicen trabajo hasts terminar. la de diseño dejala prndiente psra el final" — after approving the audit issues ("Crear issues agrupadas (recomendado)"). Roadmap: #762.
- L2: Owner 2026-12-09 approved the dev dependencies for #759: "Sí, aprobá las dependencias" (@storybook/addon-vitest, @vitest/browser with Playwright/Chromium).
