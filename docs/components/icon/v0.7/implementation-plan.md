# Icon v0.7 — implementation plan

**Scope:** [#725](https://github.com/egdev6/egdev-design-system/issues/725), [S2 / T2 and owner decision L2](../../../../odd/tasks/requests-724-725.md#log). Include this plan with the implementation per L2. [Spec delta](spec.md). Shared integration stays with T3.

| File | Responsibility |
| --- | --- |
| `Icon.test.tsx` | Raise the exhaustive set and Gallery inventories to 56. Pin each new path's rendered node, root stroke treatment, and omitted, empty and explicit label modes. Keep Twitch as the existing brand comparison and verify provenance in the data-module check. Capture RED before modifying glyph data or types. |
| `icon-paths.ts` | Add the two hand-drawn paths to the existing brand group. Record the derived provenance and update the sum to 56. |
| `types.ts` | Widen `IconName` in the same order as the record and update both descriptions; keep requiredness, controls, variants and defaults. |
| `Icon.stories.tsx` | Update the English count and call out the new brands in Gallery. Gallery already draws the descriptor keys, so no additional story or manual control is needed. |
| `Icon.tsx`, `useIcon.ts`, `index.ts` | Preserve the SVG and AccessibleIcon markup, descriptor resolution, CVA/ARIA behavior and public exports. |

Keep all six meaningful files and the existing internal data-only module. No stylesheet. Geometry, not styling or composition, changes; the component inherits the existing stroke token and root utilities.

## Verification

1. Run the focused file before and after the implementation.
2. Run `pnpm typecheck` and `pnpm lint`.
3. Parse the two path definitions, expand the coordinate envelope by half the 1.75 stroke width and verify at least 1 unit of clearance on all edges. Rasterize at the default and Pulso sizes using the same round stroke treatment. This is a geometry check, not an approved design comparison or a consumer/browser check.
4. Report shared re-pins for Storybook extraction and Controls, the prop registry, catalog, system/MCP artifacts and fixtures, and release notes. Do not regenerate them from T2.

```sh
pnpm exec vitest run packages/ui/src/atoms/icon/Icon.test.tsx --maxWorkers=2 --no-cache --configLoader runner
pnpm typecheck
pnpm lint
```
