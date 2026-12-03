# Button v0.5 implementation evidence

## Authority and scope

[Wave 2](../../../proposals/website-vi/pulso-parity-wave-2.md) and [L18–L19](../../../../odd/tasks/pulso-parity.md#log); see the [amendment](spec.md) and [plan](implementation-plan.md). The Button hook composes the scoped CTA recipe after the existing Material recipe. It does not change the state machine, JSX, registry conventions or the reusable `buttonVariants` function.

## Observed checks

- RED: `pnpm test packages/ui/src/atoms/button` — exit 1; four public paint assertions failed because the primary, reset, secondary and forced-colors recipes were absent; 55 passed.
- GREEN: same command — exit 0; 59/59 passed. Public native and Slot renderings carry the scoped paint, eligibility guards and focus rules. Existing disabled/loading, wrapping and motion tests and neutral/dark preservation passed.
- Grafito continues to resolve the existing Button recipes; only root-scoped utilities were added. Neutral, dark and the shared composition are not changed.

## Remaining verification

Story: `Atoms/Button` → `PulsoActions`. Browser cascade, composited contrast, packed consumers and visual conformity: **Not evaluated**. Refresh the existing registry source revisions for `ButtonProps`; no new rows or approval changes.

## Parent registry integration

Refresh the existing usage source revisions below. Reviewed file: `packages/ui/src/atoms/button/types.ts` → `sha256:6d3580bbffe6d541870eeb188ede9155d9d0fb8c719686397281293cb605aa05`.

- Button / ButtonProps: `preset-dimensions`, `visual-treatment`, `leading-icon`, `icon-placement`, `pending-activity`, `slot-composition`, `control-label-wrap`.

Regenerate the registry view; do not change convention text, approvals or historical receipts.
