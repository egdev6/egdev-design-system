# GaugeGroup v0.3 — implementation evidence

**Scope:** [#710 item 3](https://github.com/egdev6/egdev-design-system/issues/710#issuecomment-7435956182), [ODD T2 / S3](../../../../odd/tasks/quorb-710.md#specs) and [owner decision L2](../../../../odd/tasks/quorb-710.md#log). See the [spec](spec.md) and [plan](implementation-plan.md). The component delta is implemented; emitted CSS verification needs the generated token prerequisite below. T3 integration and PR review are separate.

## Observed checks

| Check | Command | Result |
| --- | --- | --- |
| RED | `pnpm exec vitest run --no-cache --configLoader runner packages/ui/src/molecules/gauge-group/GaugeGroup.test.tsx` | Exit 1: 11 failed, 55 passed. Explicit `default` leaked into the DOM, compact two- and three-reading slots kept full-stroke gaps, and the 32 px hidden-list case retained a `5W` rather than `4W` center inset. The four single-reading cases already had no inter-ring gap to change. |
| GREEN / PRESERVE | `pnpm exec vitest run --no-cache --configLoader runner packages/ui/src/molecules/gauge-group/GaugeGroup.test.tsx` | Exit 0: 66 passed, including after the test formatting fix. All three presets and a fractional numeric size exercise all three reading counts. Default geometry assertions still pass; omitted and explicit `default` render identical markup for the representative preset and numeric paths. A 32 px compact diagram is unchanged by `hideList`, and the reading list, meters and cue stay discoverable by role and description. |
| Existing emitted CSS regression | `pnpm exec vitest run --no-cache --configLoader runner packages/ui/src/lib/storybook-css.test.ts -t 'compiles GaugeGroup slot and shared-center geometry'` | Exit 1: preview build failed in `packages/ui/src/lib/storybook-css.test.ts:718`; 134 tests skipped, no assertions ran. `.storybook/preview.css:2` could not resolve `packages/tokens/dist/tokens.css`. Provisioning the built token CSS and adding compact-specific emitted assertions are T3 work, not an edit to this component. |
| Types | `pnpm typecheck` | Exit 0: root and four workspace typechecks passed. |
| Lint | `pnpm lint` | Final exit 0: 1167 files checked. The first run failed on formatting in `GaugeGroup.test.tsx`; only that file needed a formatting correction. |

The component test uses DOM declarations, not computed layout. Browser geometry and visual parity, screen readers, installed Controls widgets and packed React consumers are **Not evaluated**. No new reference capture or visual approval is claimed.

## Geometry evidence

For diameter `D`, numeric stroke `W = D / 14` is unchanged. Each compact slot starts `1.5W` inside its predecessor, so the gap after a `W` stroke is `0.5W`. The three-reading center begins at `3W + W = 4W` from each side. Its clear diameter is `D − 2 × 4W = (3/7)D`, or **42.86%**. Default insets are `0, 2W, 4W`, with the three-reading center starting `5W` from each side: `D − 10W = (2/7)D`, or **28.57%**. At 32 px this is **13.71 px** compact versus **9.14 px** default. These are geometric values, not measurements of rendered pixels or the artwork inside the center.

Preset diameters remain `--space-14`, `--space-20` and `--space-24` with stroke `--space-1`. The same compact gap and inset factors apply, so the preset center follows `D − 8W` using its own token ratio. With the built-in proportional scale, this is about 42.86%, 60%, and 66.67%, respectively. No preset stroke or diameter was rescaled to impose the numeric ratio.

The only new geometry declarations are literal slot inset factors `1.5`, `3` and center inset factors `2.5`, `4` in the existing CVAs. They multiply the existing `--eg-gauge-stroke`; the per-part merge leaves one inset declaration. No new inline property, interpolated utility, stylesheet role or appearance override was introduced.

## Registry and shared re-pins (T3)

There is no matching `density` convention or alias. L2 approves the component's prop name; this exact registry candidate is proposed pending the separate convention approval. The source hash is the reviewed whole-file byte hash.

```json
{
  "id": "ring-density",
  "name": "density",
  "meaning": "Selects the radial spacing between concentric measurement rings without changing the diagram diameter or stroke.",
  "whenToUse": "A concentric measurement diagram offers a compact half-stroke gap to leave more room inside the innermost ring.",
  "avoid": "Overall dimensions (use size), general layout gaps (use gap), hiding readings, or independently resizing center content.",
  "status": "proposed",
  "aliases": [],
  "exceptions": [],
  "approval": null,
  "usages": [
    {
      "component": "GaugeGroup",
      "type": "'default' | 'compact'",
      "status": "existing",
      "source": {
        "path": "packages/ui/src/molecules/gauge-group/types.ts",
        "symbol": "GaugeGroupProps",
        "revision": "sha256:6265b44bedc401d3e3611e62ef09e72d5c054b569de6b005d75e63aba0aa3ec2"
      }
    }
  ]
}
```

- Re-pin all 11 existing usages from `sha256:4d66990850b03a7fc6bdf88b541005c0876f68d803c8cba65790a3a285ba158e` to the new `types.ts` hash above. `GaugeGroupProps`: `accessible-name`, `collection-items`, `decorative-center-content`, `preset-dimensions`, `visually-hidden-list`. `GaugeGroupRing`: `accessible-name`, `primary-value`, `measurement-text-equivalent`, `consumer-selected-condition`, `condition-description`, `unavailable-measurement-message`. No existing usage type changes. Add `ring-density` to the GaugeGroupProps coverage in `scripts/prop-naming.test.mjs` and regenerate `docs/prop-naming.md`.
- `packages/ui/src/lib/storybook-docgen.test.ts`: add `CompactOrb` immediately after `DiagramOnly` in the exact story list; assert optional `density` with finite `default` and `compact` choices, `@control select`, and bare default `default`. `packages/ui/src/lib/storybook-controls.test.ts`: assert the installed select, the same choices, and default summary `default` without adding optional args to `Default`.
- `packages/ui/src/lib/storybook-css.test.ts` and `scripts/package-exports.test.mjs`: extend the GaugeGroup assertions with slot factors `1.5`, `3` and center factors `2.5`, `4`, retaining the existing declarations. `scripts/package-consumption.test.mjs`: exercise three compact rings with `hideList` without a Tailwind compiler and the new literal-union boundary, preserving the existing default/preset and single-ring fixtures.
- Re-pin `scripts/catalog_data.py` and the GaugeGroup spec path in `scripts/design-system-artifact.test.mjs` to v0.3; regenerate the catalog and `packages/system` artifacts. No additional public export, stylesheet import or static-source inventory line is needed.
