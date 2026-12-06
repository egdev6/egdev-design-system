# ProgressBar v0.4 — implementation plan

**Scope and authority:** [#724 Quorb follow-up](https://github.com/egdev6/egdev-design-system/issues/724#issuecomment-7455988024), [ODD T1 / S1, S3–S4](../../../../odd/tasks/series-color-724b.md#specs), [L1–L2](../../../../odd/tasks/series-color-724b.md#log) and the [v0.4 spec](spec.md). This plan is recorded with the implementation and does not authorize shared integration or publication.

**Plan identity:** `contentSHA256: sha256:3016f0beb9bb27faf8a879c8ee7129b26b0944918948507f50020afe5a997faf`, SHA-256 of UTF-8 bytes from `## 1. Bounded work` through EOF, including the final LF.

## 1. Bounded work

1. Add public render regressions before changing implementation. Compare a muted bar with valid color to the same no-color muted markup in `sm` (edge) and `lg`. Rerender between tinted default and muted with the same color. Preserve normal color and invalid v0.3 cases, including exact fallback markup and no warnings.
2. In `useProgressBar.ts`, only derive `fillColor` when the resolved visual variant is `default`. Reuse the current hex validator, conditional fill CVA and value style. No changes to the Radix renderer, exports, CVA recipes, property names, validator or geometry.
3. Update `color` and `variant` JSDoc and English autodocs. Keep `FillColors` on the default variant and add `MutedWithColor`. `Default` still leaves optional arguments unset. No stylesheet, tokens, dependencies or manual controls.

## 2. Verification and handoff

| Check | Command or evidence |
| --- | --- |
| RED → GREEN / preserve, both components | `pnpm exec vitest run --no-cache --configLoader runner packages/ui/src/molecules/gauge-group/GaugeGroup.test.tsx packages/ui/src/atoms/progress-bar/ProgressBar.test.tsx` |
| Types and lint | `pnpm typecheck`, then `pnpm lint`. |
| T2/T3 | Refresh shared contract, audit, registry source and artifact pins; verify packed default and muted cases without Tailwind and see the browser for actual paint and media behavior. No new static CSS class is required for ProgressBar. |

See the [observed evidence](implementation-evidence.md). No shared or historical files, commits, or remote actions belong to this unit.
