# ColorSwatchGroup v0.3 — implementation evidence

**Scope:** [#710](https://github.com/egdev6/egdev-design-system/issues/710), [ODD T1, S1–S2 and L2](../../../../odd/tasks/quorb-710.md#log), [spec](spec.md), [plan](implementation-plan.md). S3 and T3 integration are separate.

## Observed evidence

| Check | Result |
| --- | --- |
| RED — `pnpm test packages/ui/src/molecules/color-swatch-group/ColorSwatchGroup.test.tsx` | Exit 1; 30 passed, 2 failed. S1 received the old `size-12` patch instead of `size-10`; S2 received the visible output classes instead of `sr-only`. The default case already passed. |
| GREEN — same focused command | Exit 0; 32 passed. Both outer and preset gaps, hit targets, patch, spectrum and ring sizes follow the preset. The existing focus and selection utility treatment and tab order remain. The same polite output reflects accepted updates while visually hidden. |
| PRESERVE — same focused command | Omitted and explicit defaults retain the current dimensions, visible output and polite status. Existing validation, controlled values, callbacks, disabled behavior and color-patch boundaries still pass. |
| `pnpm typecheck` | Exit 0; root TypeScript and all applicable workspace checks passed. |
| `pnpm lint` | Exit 0; Biome checked 1167 files, no fixes applied. |

The default is still a `size-12` decorative patch inside a `size-14` hit target. The `sm` patch is the token-backed `size-10` step (10 × 3.2px = 32px in Grafito); the hit target stays two steps larger, `size-12` (38.4px). Pulso continues to apply its own spacing tokens. The JSX, outline widths/offsets and forced-colors utilities did not change. The stories `Compact` and `HiddenValue` demonstrate the opt-ins; the default presets story still uses neither.

**Not evaluated:** computed CSS, browser target size, pixel parity in Grafito/Pulso, contrast or spoken AT output. The jsdom checks verify token classes, role, retained live-region node and update semantics, not rendering or assistive technology. CSS build/packed consumer and live Storybook Controls evidence were not run in T1.

## Registry handoff

The reviewed source is [`ColorSwatchGroupProps`](../../../../packages/ui/src/molecules/color-swatch-group/types.ts) at whole-file revision `sha256:7deb68df21c3e14ec3f0c62050aaa5a8bd3087edc4b066a11e529313fc8799cd`. No shared registry file changed in T1.

Append this usage to the approved `preset-dimensions` convention without changing its approval:

```json
{
  "component": "ColorSwatchGroup",
  "type": "'md' | 'sm'",
  "status": "existing",
  "source": {
    "path": "packages/ui/src/molecules/color-swatch-group/types.ts",
    "symbol": "ColorSwatchGroupProps.size",
    "revision": "sha256:7deb68df21c3e14ec3f0c62050aaa5a8bd3087edc4b066a11e529313fc8799cd"
  }
}
```

Add the following proposed convention; the approved component prop name is not an approval of the global convention.

```json
{
  "id": "visually-hidden-value",
  "name": "hideValue",
  "meaning": "Visually hides a current-value output while preserving it and its live announcement in the accessibility tree.",
  "whenToUse": "The surrounding layout already presents the current value and does not need a duplicate visible value line.",
  "avoid": "Removing the current value, hiding it from assistive technology or suppressing its live updates.",
  "status": "proposed",
  "approval": null,
  "aliases": [],
  "exceptions": [],
  "usages": [
    {
      "component": "ColorSwatchGroup",
      "type": "boolean",
      "status": "existing",
      "source": {
        "path": "packages/ui/src/molecules/color-swatch-group/types.ts",
        "symbol": "ColorSwatchGroupProps.hideValue",
        "revision": "sha256:7deb68df21c3e14ec3f0c62050aaa5a8bd3087edc4b066a11e529313fc8799cd"
      }
    }
  ]
}
```

### Shared re-pins for T3

- In `skills/_shared/prop-naming.json`, refresh the six existing usages of this `types.ts` from the old `sha256:2d388517b084716cfb50c655d4ee8369454c608c192573f545b8fc3f4fed20d8` revision to the reviewed revision above: `accessible-name` (both `label` members), `primary-value` (both `value` members), `choice-options` (`options`) and `interactive-value-change` (`onValueChange`). Keep the historical `customLabel` exception receipt intact.
- In `scripts/prop-naming.test.mjs`, add the reviewed usages and the new post-receipt convention to the historical projection lists; update the ColorSwatchGroup live-usage count from 6 to 8. The T1-only convention count grows from 211 to 212 (208 to 209 excluding Indicator); combine this delta with T2 at integration. `scripts/design-system-artifact.test.mjs` also pins the total convention count. The ColorSwatchGroup recipe-name list is unchanged.
- Regenerate `docs/prop-naming.md`, the catalog from `scripts/catalog_data.py`, and `packages/system/design-system.json` and `packages/system/system.md` together during integration. The live recipe and API metadata gain the two options; existing props and markers remain.
