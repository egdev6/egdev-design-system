# GaugeGroup v0.5 — implementation evidence

Observed checks for the [v0.5 spec](spec.md) under the [plan](implementation-plan.md), [ODD T1–T4](../../../../odd/tasks/gaugegroup-decorative-746.md#tasks).

## Observed checks

| Check | Result |
| --- | --- |
| RED | `GaugeGroup.test.tsx`: the four decorative render, geometry, validation and Pressable composition tests failed before implementation (4 failed, 86 passed). |
| GREEN | `GaugeGroup.test.tsx` and `Pressable.test.tsx`: 101 passed, including the CompactOrb composition rewritten without `foreignObject`. |
| Types | `tsc -p packages/ui/tsconfig.json --noEmit` clean. |
| Registry | `pnpm props:docs`, `pnpm props:check` (valid, view up to date) and `pnpm test:props` (158 passed). |
| Integration | Recorded in the [ODD log](../../../../odd/tasks/gaugegroup-decorative-746.md#log) with the full suite result. |

## Registry and shared re-pins (T2)

- `skills/_shared/prop-naming.json`: `decorative-separation` meaning, whenToUse and avoid widened to passive visual decoration hidden from assistive technology; approval moved to [this version's receipt](prop-naming-approval.json) with `semanticAmendments` against the molecule-specs receipt. Appended `GaugeGroupProps` → `decorative: boolean`. Re-pinned all 13 existing GaugeGroup `types.ts` usages to the new file digest.
- `scripts/prop-naming.test.mjs`: historical reconstruction maps `decorative-separation` to its previous receipt; `decorative-separation` joins the GaugeGroupProps post-receipt usages; a dedicated test binds the amendment and both usages.
- `scripts/catalog_data.py` notes point to GaugeGroup v0.5 and Pressable v0.2; `docs/CATALOGO.md`, `docs/catalog.json`, `packages/system/design-system.json`, `packages/system/system.md`, `docs/prop-naming.md` and `packages/mcp/README.md` regenerated.
- `scripts/design-system-artifact.test.mjs` and `packages/ui/src/lib/storybook-controls.test.ts`: new prop row, type, boolean control and convention components.
