# LanguageSwitcher v0.2 — implementation evidence (#688)

[**S5 and S6**](../../../../odd/tasks/pulso-glass-688.md#specs) · [Specification](spec.md) · [Plan](implementation-plan.md)

## Observed

- RED: `pnpm exec vitest run packages/ui/src/molecules/list-item packages/ui/src/molecules/language-switcher packages/ui/src/organisms/blog-grid --maxWorkers=2 --no-cache --configLoader runner` exited 1: 4 failed / 66 passed. Both LanguageSwitcher cases failed for absent public paint utilities (qualified chip tint and opaque fallback).
- GREEN: the same command exited 0, 70/70 tests across four files. Production CSS emitted the gated chip fill on the group and current link, with the current selector tied to native `aria-current="true"`. The scoped neutral rules clear the warm hover/current gradients and bevel, preserve independent focus, and emit the opaque and forced-color fallbacks. Native links, current check, pair validation and TopBar composition regressions passed.
- `pnpm typecheck` and final `pnpm lint`: exit 0. Outside Pulso the retained Surface and Chip classes keep the Grafito well, link and active gradient; standalone Surface and Chip paths were not changed.

Story: **Molecules/LanguageSwitcher → PulsoChipPaint**. Packed consumer, browser contrast/focus in both TopBar placements, and visual conformity: **Not evaluated** by this change.

## Parent integration and re-pins

- Refresh all four usages of `packages/ui/src/molecules/language-switcher/types.ts` in `skills/_shared/prop-naming.json`: `sha256:45fb4b0711d5426cfd685bd4f82716fe1c8fc4a9a470b138d9108fc969aad32d` → `sha256:04e2572536acd82ee46345a469e2765f831f14c9282373d66519f45fec96e9ba`. Symbols: `LanguageSwitcherProps.label` and `LanguageSwitcherItem.label` (`accessible-name`), `LanguageSwitcherProps.items` (`collection-items`), `LanguageSwitcherItem.icon` (`leading-icon`). Regenerate `docs/prop-naming.md`; do not change convention approvals.
- Append `PulsoChipPaint` to the exact exported-story list in `packages/ui/src/lib/storybook-docgen.test.ts:1499` before the shared suite. This pin was inspected, not run in the focused check.
- Link v0.2 from the LanguageSwitcher row in `scripts/catalog_data.py`; regenerate catalog and `packages/system/design-system.json` / `packages/system/system.md`. Parent verifies packed CSS without consumer Tailwind and checks that uncertified TopBar and portalled contexts retain the opaque chip backing.

## Amendment evidence (#698 S5)

[**S5**](../../../../odd/tasks/pulso-698.md#specs) · [Amendment](spec.md#amendment-698-s5-4-december-2026) · [Plan](implementation-plan.md#amendment-plan-698-s5)

### Observed

- RED: `pnpm exec vitest run packages/ui/src/molecules/language-switcher/LanguageSwitcher.css.test.tsx packages/ui/src/organisms/section-nav/SectionNav.css.test.tsx --maxWorkers=2` before the change: exit 1, 7 failed and 1 passed across the two files. For LanguageSwitcher, 3 failed (LS2-03 paint, LS2-03 current-marker scoping, LS2-04 forced colors), each on the absent `border-border-brand` utility, and 1 passed (the retained opaque fill).
- GREEN: `pnpm exec vitest run packages/ui/src/molecules/language-switcher packages/ui/src/organisms/section-nav packages/ui/src/test/glass-gate-form.test.ts packages/ui/src/molecules/popover packages/ui/src/atoms/progress-bar packages/ui/src/atoms/pixel --maxWorkers=2`: exit 0, 8 files, 152/152. The production CSS emits the fill on the bound-and-support selector, the rim on the current selector and the system border on the same selector, later; native navigation, pair validation and TopBar composition regressions passed.
- PRESERVE: the group and other-option finish, the opaque fill and every Grafito class are unchanged. The unscoped Chip classes of the current link were not touched.
- `pnpm typecheck` and the scoped `pnpm exec biome check` of both component folders: exit 0.

### Parent integration and re-pins

- Registry: refresh the four usages of `packages/ui/src/molecules/language-switcher/types.ts` (`LanguageSwitcherProps.label`, `LanguageSwitcherItem.label`, `LanguageSwitcherProps.items`, `LanguageSwitcherItem.icon`): `sha256:04e2572536acd82ee46345a469e2765f831f14c9282373d66519f45fec96e9ba` → `sha256:e98a01682ed5694aeacb1051c5bb8ef951a6be6c3ea68dd577824f49b2fdd1eb`, then regenerate `docs/prop-naming.md`. The hash is that of the delivered file; recompute it after any further edit.
- `packages/ui/src/test/pulso-glass-gate.css.test.ts`, recipe `LanguageSwitcher current link`: change `glass` from `bg-[color:var(--color-bg-pulso-chip)]` to `bg-alpha-red-12`. The `named` map already holds that utility, and the `reduced` and `forced` values are unchanged.
- `packages/ui/src/molecules/list-item/PulsoGlass688.css.test.tsx`, test `S5: replaces the warm well…`: the current link no longer carries the chip tint. Replace `expectPaint(active, `${current}${bound}`, 'bg-[color:var(--color-bg-pulso-chip)]', chipFill, 'glass')` with `bg-alpha-red-12` and `/background-color:\s*var\(--color-alpha-red-12[,)]/`, and refresh the test title. Its `border-border-subtle` assertion on `active` still passes (both links share that class) but is no longer the current link's resolved border.
- No story added or renamed, so the exported-story pin at `packages/ui/src/lib/storybook-docgen.test.ts:1499` is unchanged. No catalog, system or token change.
