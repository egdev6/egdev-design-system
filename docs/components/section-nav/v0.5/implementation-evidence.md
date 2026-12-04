# SectionNav v0.5 implementation evidence

## Authority and scope

[T7 dock](../../../proposals/website-vi/t7-section-nav.md), [Wave 2](../../../proposals/website-vi/pulso-parity-wave-2.md) and [L18–L19](../../../../odd/tasks/pulso-parity.md#log); see the [amendment](spec.md) and [plan](implementation-plan.md). The class lands on the actual portalled PopoverContent. The pill uses its existing child trigger's Radix state; shared Popover and ProgressBar are unchanged.

## Observed checks

- RED: `pnpm test packages/ui/src/organisms/section-nav` — exit 1; four public paint/type/geometry assertions failed; 47 passed.
- GREEN: `pnpm test packages/ui/src/organisms/section-nav packages/ui/src/molecules/popover packages/ui/src/atoms/progress-bar` — exit 0; 107/107 tests in three files. The pill and list replace, rather than compose with, the shared overlay filter and its saturation. The tests cover the portal target, open versus hover, scoped dimensions/type, retained current cue and decorative progress.
- PRESERVE: existing native wrap and disclosure, dismissal/focus restoration, progress clamping and generic app utilities passed. The added selectors cannot paint outside the Pulso root.

## Integration and remaining verification

English Pulso stories isolate dark certified and bright uncertified previews. Review 519/520/521px and narrow RTL, 44px targets, focus, progress paint and composited contrast in a browser and in packed consumers. Visual conformity: **Not evaluated**. Parent owns revised shared preview geometry/paint pins (`storybook-css.test.ts:830`) and packed browser pins (`scripts/package-consumption.test.mjs:14383` and `:14399`). The shared typography test (`cn.test.ts:36`) needs to distinguish the two local dock sizes from public typography utility aliases. No packed command was run in this work unit.

## Parent registry integration

Refresh the existing usage source revisions below. Reviewed file: `packages/ui/src/organisms/section-nav/types.ts` → `sha256:4ff38acbd5f5b3f446a4f95e5b6b1cd1eac699182e1ecad5e2e2ca7eeed37dac`.

- SectionNav / SectionNavProps: `active-section-id`, `primary-value`, `accessible-name`, `collection-items`, `open-state`, `initial-uncontrolled-open`, `open-change`, `navigation-intent`.

Regenerate the registry view; do not change convention text, approvals or historical receipts.

## Amendment evidence (#698 S6)

[**S6**](../../../../odd/tasks/pulso-698.md#specs) · [Amendment](spec.md#amendment-698-s6-4-december-2026) · [Plan](implementation-plan.md#amendment-plan-698-s6)

### Observed

- RED: `pnpm exec vitest run packages/ui/src/molecules/language-switcher packages/ui/src/organisms/section-nav --maxWorkers=2` before the change: exit 1; in `SectionNav.test.tsx` 3 public-row assertions failed (hidden Pixel and number, absent row finish, absent name tracking) and 2 preserve checks passed. After a harness fix to the stylesheet path, `pnpm exec vitest run packages/ui/src/molecules/language-switcher/LanguageSwitcher.css.test.tsx packages/ui/src/organisms/section-nav/SectionNav.css.test.tsx --maxWorkers=2`: exit 1, 7 failed and 1 passed across the two files; the 4 SectionNav production-CSS checks failed (absent row utilities, absent current-row twin, absent tracking, `display:none` still emitted for the Pixel).
- GREEN: `pnpm exec vitest run packages/ui/src/molecules/language-switcher packages/ui/src/organisms/section-nav packages/ui/src/test/glass-gate-form.test.ts packages/ui/src/molecules/popover packages/ui/src/atoms/progress-bar packages/ui/src/atoms/pixel --maxWorkers=2`: exit 0, 8 files, 152/152. Keyboard and Popover behavior (focus cycle, Escape and outside dismissal, controlled requests), progress, accessible names, Pixel states and the contrast guard passed unchanged.
- PRESERVE: the exact unscoped (Grafito) classes of the row, number, name and Pixel are pinned and unchanged; the disclosure chevron keeps its Pulso hiding.
- `pnpm typecheck` and the scoped `pnpm exec biome check` of both component folders: exit 0.

### Row height (SN5-05, owner decision L4)

- RED: `pnpm exec vitest run packages/ui/src/organisms/section-nav packages/ui/src/organisms/top-bar packages/ui/src/test packages/ui/src/molecules/list-item/PulsoGlass688.css.test.tsx --maxWorkers=2`: exit 1, 7 failed and 163 passed; the two SN5-05 tests were among the failures (the public rows lacked the `pointer-fine` utility, and the production stylesheet did not emit it).
- GREEN: after adding `[:root[data-eg-register=pulso]_&]:pointer-fine:min-h-(--size-pulso-dock-row-min)`, the same command extended with `packages/ui/src/atoms/icon-button packages/ui/src/molecules/language-switcher packages/ui/src/molecules/social-links`: exit 0, 13 files, 264/264. The production-CSS test requires the rule inside `@media (pointer: fine)` only, with `min-height: var(--size-pulso-dock-row-min)`, above the base `min-h-14`.
- RED (border-box): a packed Chromium run then measured the Pulso rows at 72px, because the 56px minimum applied to the content box and the 16px inset sat outside it (57px by arithmetic once the fine rule applies). The tests were extended first: `pnpm exec vitest run packages/ui/src/organisms/section-nav --maxWorkers=2`: exit 1, 2 failed and 60 passed (the class and production-CSS assertions for `box-border`), and `pnpm test:package-consumption`: exit 1, `SN4-03/06` failed with `pulso row 0 is 72px`.
- GREEN (border-box): with `[:root[data-eg-register=pulso]_&]:box-border` on the row recipe, `pnpm exec vitest run packages/ui/src/organisms/section-nav packages/ui/src/lib/storybook-css.test.ts --maxWorkers=2`: exit 0, 3 files, 196/196; after `pnpm build`, `pnpm test:package-consumption`: exit 0, 58/58, with Pulso rows at 56px and Grafito rows at 44.8px.
- Fine pointer: headless Chrome in the packed harness reports `pointer: none`, and the DevTools protocol cannot emulate `pointer: fine` there, so the packed check covers the no-fine-pointer path. A scratch Chrome 148 run with `--blink-settings` pointer types over the built stylesheet and tokens, on a static fixture of the real row classes (not a committed test), measured: Pulso with a fine pointer, `min-height: 41px`, border-box, rows of 41px (the long third row wraps and measures 55px); Pulso with a coarse pointer and with no pointer, 56px; Grafito under fine and coarse, 44.8px.

### Parent integration and re-pins

- Registry: the eight usages of `packages/ui/src/organisms/section-nav/types.ts` (all `SectionNavProps`) now carry `sha256:28cd2cf795434196065d4a60cb80ad912b0bedeb60d9115cbdb36e73539663f6`, the hash of the file with the row-height lines, and `docs/prop-naming.md` is regenerated. No prop changed.
- `packages/ui/src/lib/storybook-css.test.ts` (`emits document-scoped anatomy…`): the Pulso `sr-only` expectation is dropped because no shipped source emits that utility any more; `hidden` (the chevron) and the rest stay. A new test in the same file pins the row finish, the border-box and the minimum inside `@media (pointer: fine)` in the Storybook preview CSS.
- `scripts/package-consumption.test.mjs`: `pulsoClass + 'sr-only'` is removed from the SectionNav contextual-selector list; `SN4-03/06` expects the Pulso row's Pixel `block` and its number `static`, as in Grafito, and measures the row height (56px Pulso, 44.8px Grafito). `scripts/package-exports.test.mjs` drops the same `sr-only` from its recipe list and requires the fine-pointer utility.
- No story added or renamed (`PulsoOpen` description only). The Pulso-scoped token `--size-pulso-dock-row-min` is declared in `packages/tokens/src/theme.css`; the system artifact is regenerated.
