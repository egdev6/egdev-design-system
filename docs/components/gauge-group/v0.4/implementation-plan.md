# GaugeGroup v0.4 — implementation plan

**Scope and authority:** [#724 Quorb follow-up](https://github.com/egdev6/egdev-design-system/issues/724#issuecomment-7455988024), [ODD T1 / S1–S2 and S4](../../../../odd/tasks/series-color-724b.md#specs), [L1–L2](../../../../odd/tasks/series-color-724b.md#log) and the [v0.4 spec](spec.md). This bounded plan accompanies the implementation; it is not a separate approval receipt.

**Plan identity:** `contentSHA256: sha256:72fad49c26a15ee74268af8c97683e6ad1a239c70f39bb1789171ede77bb9c6b`, SHA-256 of UTF-8 bytes from `## 1. Bounded work` through EOF, including the final LF.

## 1. Bounded work

1. Test through the public GaugeGroup export before changing implementation: independent arc paint on omitted and explicit normal states; exact fallback markup for conditions, unavailable values and rejected colors; compact and hidden-list composition for preset and numeric sizes.
2. In `types.ts`, add optional `GaugeGroupRing.color` with English metadata. Define the single static paint utility in a private CVA recipe. Do not copy the existing Gauge track, condition or geometry recipes.
3. In `useGaugeGroup.ts`, reuse the current measurement model and scope the local ProgressBar-style hex guard to normal, available readings. Keep the existing value style. Set `--eg-gauge-ring-color` only on the chosen arc; compose the color utility with the existing arc recipe using `cn()`. The list has no swatch and does not change.
4. Keep JSX, exports and the geometry-only stylesheet unchanged. Add `SeriesColorOrb` with three illustrative quota colors and visible text. Do not add tokens, dependencies, shared helpers, manual controls or adapters.

## 2. Verification and handoff

| Check | Command or evidence |
| --- | --- |
| RED → GREEN / preserve, both components | `pnpm exec vitest run --no-cache --configLoader runner packages/ui/src/molecules/gauge-group/GaugeGroup.test.tsx packages/ui/src/atoms/progress-bar/ProgressBar.test.tsx` |
| Types and lint | `pnpm typecheck`, then `pnpm lint`. |
| Shared integration (T2) | Apply the exact arc-only exception, registry usage and reviewed source re-pins, exception audit, story inventory, artifact and package-test re-pins in the [evidence](implementation-evidence.md). |
| Later verification (T2/T3) | Check emitted CSS and the arc's computed paint, a packed React consumer without Tailwind, installed Storybook metadata/Controls, and comparable browser and accessibility output. |

Edits are limited to GaugeGroup implementation and versioned docs for this component. No shared or historical file edits, commits, or remote actions belong to this unit.
