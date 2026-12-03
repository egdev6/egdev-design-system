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
