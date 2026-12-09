# #728: Overlay contrast over light content

Follow-up of #759 measurements; part of roadmap #762. Plans go in the commit.

## Specs

- S1 (#728): "Fix this at the overlay, not in each ink: decide how the overlay recipe guarantees contrast over light underlays (higher opacity, a stronger fallback layer, or a documented constraint), measure every brand and body text role inside overlays in both registers, and keep the Material overlay rules in docs/MATERIAL.md consistent."
- S2 (owner, L2): "93% + decisiones de tinta (recomendado)": overlay color-mix of level 2 at 93% in both registers (Grafito and Pulso), red-250 for small brand text on overlays, red-200 for Link hover, no canvas-only neon inside overlays. Token value changes in packages/tokens/src/theme.css are approved by this decision.
- S3 (repo rules): AGENTS.md; keep the solid fallback and reduced-transparency behavior; update docs/MATERIAL.md; an automated contrast check (scripts/overlay-contrast.mjs) must assert AA for every role over white in both registers; remove the #771 `todo` flags only for stories this fixes.

## Tasks

- T1 — S1–S3 tokens, ink rules, tests, docs — worker — completed and verified (not committed)

### T1 evidence

`node scripts/overlay-contrast.mjs` checked computed paint in Chromium 153.0.8010.12 with a uniform
white underlay. RED exited 1 on the original 84% Grafito / 90% Pulso overlay, with 17 of 38 ratios
below the applicable AA threshold. GREEN exited 0 with all 38 ratios passing, no unsupported images,
and the expected Link ink and opaque, filter-free reduced-transparency treatment. The token contract
also passed against the authored and compiled CSS, including the no-mix solid fallback.

| Role | AA | Grafito before → after | Pulso before → after |
| --- | ---: | ---: | ---: |
| Body: default | 4.5 | 9.275 → 12.558 | 13.270 → 14.567 |
| Body: secondary | 4.5 | 5.775 → 7.820 | 8.263 → 9.070 |
| Body: muted | 4.5 | 3.643 → 4.933 | 5.212 → 5.722 |
| Brand: canvas role on overlay | 4.5 | 2.343 → 5.057 | 3.352 → 5.866 |
| Brand: hover | 4.5 | 2.600 → 5.057 | 3.720 → 5.866 |
| Brand: raised | 4.5 | 2.343 → 5.057 | 5.344 → 5.866 |
| UI: focus ring ink | 3 | 2.343 → 3.173 | 13.270 → 14.567 |
| Link: default | 4.5 | 2.343 → 5.057 | 5.344 → 5.866 |
| Link: hover | 4.5 | 2.343 → 5.819 | 5.344 → 6.750 |
| Soft brand Badge | 4.5 | 3.754 → 4.884 | 4.949 → 5.360 |
| Timeline: highlighted brand event | 4.5 | 2.360 → 4.929 | 5.026 → 5.456 |
| Timeline: chat command | 4.5 | 2.148 → 4.614 | 4.888 → 5.380 |
| Timeline: highlighted command | 4.5 | 2.360 → 4.929 | 5.026 → 5.456 |
| Timeline: highlighted body | 4.5 | 5.817 → 7.621 | 7.772 → 8.437 |
| Timeline: highlighted emphasis | 4.5 | 9.341 → 12.239 | 12.480 → 13.549 |
| Timeline: highlighted timestamp | 4.5 | 3.669 → 4.808 | 4.902 → 5.322 |
| CalendarGrid: Today | 4.5 | 2.362 → 4.985 | 5.134 → 5.593 |
| CalendarGrid: current weekday | 4.5 | 2.362 → 4.985 | 5.134 → 5.593 |
| CalendarGrid: new metadata | 4.5 | 4.055 → 6.464 | 6.880 → 6.880 |

For CalendarGrid's new metadata, `rgba(255, 0, 54, 0.11)` was the worst linear-gradient stop in
both registers, before and after the change. Ratios were compared before display rounding.
The baseline Link kept its default ink on hover; these are rendered ratios, not substituted tokens.

Removed `a11y.test: 'todo'` from eight SectionNav stories: `Default`, `Controlled`, `LastWrap`,
`LongLocalizedNames`, `Progress`, `Hover`, `ManySections`, and `Responsive`. All passed the axe
Storybook gate. The other 50 story flags, including Timeline and CalendarGrid on non-overlay hosts,
remain for #771.

| Verification | Observed result |
| --- | --- |
| `pnpm props:rebase packages/ui/src/primitives/surface/types.ts packages/ui/src/atoms/link/types.ts` | Exit 0; 10 pins refreshed. |
| `pnpm tokens` | Exit 0; rebuilt native tokens. |
| `pnpm generate` | Exit 0; refreshed generated artifacts. |
| `pnpm generate:check` | Exit 0; artifacts are current. |
| `pnpm --filter @egdev/tokens run test` | Exit 0; 103 passed. |
| `pnpm lint` | Exit 0. |
| `pnpm typecheck` | Exit 0. |
| `pnpm test` | Exit 0; 5,146 tests in 180 files. |
| `pnpm test:storybook` | Exit 0; 1,123 tests in 112 files, including the eight re-enabled stories. |

## Log

- L1: Owner 2026-12-09: "armalo y empieza. abre hasta 3 subagentes que paralelicen trabajo hasts terminar. la de diseño dejala prndiente psra el final" — roadmap #762.
- L2: Owner 2026-12-09 chose for #728: "93% + decisiones de tinta (recomendado)". Recorded on #728.
