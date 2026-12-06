# Icon v0.7 — implementation evidence

**Scope:** [#725](https://github.com/egdev6/egdev-design-system/issues/725), [S2 / T2 and owner decision L2](../../../../odd/tasks/requests-724-725.md#log). See the [spec delta](spec.md) and [implementation plan](implementation-plan.md).

## Verification

- **RED:** `pnpm exec vitest run packages/ui/src/atoms/icon/Icon.test.tsx --maxWorkers=2 --no-cache --configLoader runner` exited 1 (5 failed, 96 passed). Both names failed descriptor lookup at `useIcon.ts:67`. The glyph record and Gallery still had 54 entries, and the provenance header still counted one derived glyph.
- **GREEN:** The same focused command exited 0 (103 passed in one file). This covers the two literal paths, their default paint and accessibility, the exhaustive public name set and Gallery, and the provenance header. The existing Twitch case passed in RED and GREEN; the full Icon file retained its existing coverage.
- `pnpm typecheck`: exit 0. `pnpm lint`: final exit 0 (1,172 files). Earlier lint runs flagged the new Icon assertion's wrapping, corrected here, and a concurrent ProgressBar formatting issue, corrected separately.

## Geometry check

Parsed absolute SVG commands, including cubic control points and repeated argument groups. Inflating their coordinate envelope by 0.875 on all sides conservatively includes the 1.75 stroke and its round caps and joins. Bounds are `(min x, min y, max x, max y)` in the `0 0 24 24` viewBox.

| Glyph | Coordinate bounds | Stroked envelope | Minimum padding |
| --- | --- | --- | --- |
| `tiktok` | `(2.5, 3, 21.5, 22)` | `(1.625, 2.125, 22.375, 22.875)` | 1.125 |
| `discord` | `(2.25, 4.5, 21.75, 19)` | `(1.375, 3.625, 22.625, 19.875)` | 1.375 |

Rendered the implemented paths as scratch SVGs with the shared stroke attributes using FFmpeg's librsvg decoder. The alpha previews at 16px and Pulso's 20px preserved TikTok's hollow bowl and offset flag and Discord's eye separation and controller silhouette beside Twitch. The system scratch directory was cleaned by the verification script; no image was retained. This is a glyph geometry check, not a Storybook, packed-consumer or browser integration check. Visual conformity is **Not evaluated** because no comparable expected-design reference was approved.

## T3 shared re-pins (not edited here)

- `packages/ui/src/lib/storybook-docgen.test.ts` and `storybook-controls.test.ts`: add both names to `expectedIconNames`, move the length and uniqueness assertions from 54 to 56 for `Icon.name`, `EmptyState.icon`, and `FieldMessage.icon`, and update the docgen description of `Icon.name`.
- `skills/_shared/prop-naming.json`: update the `icon-glyph-name` usage count and re-pin the four source revisions for `IconProps` (`icon-glyph-name`, `preset-dimensions`, `accessible-name`, and `filled-glyph`) to `sha256:33d4d0e687a421e2353050cdb8b720240839e4750777ad20d724fffe577ccd64`. Regenerate `docs/prop-naming.md`.
- `scripts/catalog_data.py`: update the Icon row's count and provenance and link this amendment. Regenerate `docs/CATALOGO.md` and `docs/catalog.json`.
- `scripts/design-system-artifact.test.mjs`: the published `Icon.name` description and enum length are pinned to 54. Regenerate `packages/system/design-system.json` and `packages/system/system.md`; no separate 54-name assertion was found in `packages/system/tests/`.
- `packages/mcp/tests/capability-invariants.test.mjs`: recompute the 821 pin after regeneration. The current artifact counts 54 names each on `Icon.name`, `EmptyState.icon`, `FieldMessage.icon`, and `Indicator.badgeIcon`, so two names add eight enum entries: projected **829**, not 823. Refresh the description in `packages/mcp/tests/capability-fixture.mjs:103` separately.
- Record the additive names in the release notes, including the impact on exhaustive `IconName` maps. Do not rewrite historical changelog counts.
