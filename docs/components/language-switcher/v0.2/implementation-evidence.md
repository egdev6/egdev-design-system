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
