# ListItem v0.5 — implementation evidence (#688)

[**S1 and S6**](../../../../odd/tasks/pulso-glass-688.md#specs) · [Specification](spec.md) · [Plan](implementation-plan.md)

## Observed

- RED: `pnpm exec vitest run packages/ui/src/molecules/list-item packages/ui/src/molecules/language-switcher packages/ui/src/organisms/blog-grid --maxWorkers=2 --no-cache --configLoader runner` exited 1: 4 failed / 66 passed. Both ListItem cases failed for absent public paint utilities (qualified fill and opaque fallback).
- GREEN: the same command exited 0, 70/70 tests across four files. The production CSS emitted the bounded row fill, both blur declarations, the anchor-only .22 hover border, opaque fallback and independent system focus. Slots, variants, status cues and keyboard regressions passed.
- `pnpm typecheck` and final `pnpm lint`: exit 0. No new props, tokens or component stylesheet. The prior tonal utilities are retained; the new selectors do not match Grafito or other registers.

Story: **Molecules/ListItem → EditorialPulsoGlass**. Packed consumer, browser comparison/contrast and actual focus appearance: **Not evaluated** by this change.

## Parent integration and re-pins

- Refresh all five usages of `packages/ui/src/molecules/list-item/types.ts` in `skills/_shared/prop-naming.json`: `sha256:7436a478a4ba4f1b59ed5e9082eb0ab2f2ac4e5a884c1aacc9d083d40e6c0a90` → `sha256:b49ddd507453a6b366d2cd4c8384b5021e2a23801f40a1581bc77d837f1469a6`. Symbols: `ListItemProps` (`preset-dimensions`, `visual-treatment`, `slot-composition`, `item-presentation-status`); `ListItemTitleProps` (`heading-level`). Regenerate `docs/prop-naming.md`; do not change convention approvals.
- The [BlogGrid v0.3 wrapper paint](../../blog-grid/v0.3/spec.md) still emits the older .45 rule in `packages/ui/src/organisms/blog-grid/types.ts:72`. ListItem's scoped owner marker has higher specificity on the supported direct-anchor composition. If retiring the now-redundant wrapper paint, re-pin `packages/ui/src/organisms/blog-grid/BlogGrid.test.tsx` and the BlogGrid contract to the ListItem-owned recipe, not to the old wrapper selectors.
- Link v0.5 from the ListItem row in `scripts/catalog_data.py`; regenerate catalog and `packages/system/design-system.json` / `packages/system/system.md`. Parent verifies shipped CSS without a consumer Tailwind compiler and the real bounded, opaque and forced-color row in and outside BlogGrid.
