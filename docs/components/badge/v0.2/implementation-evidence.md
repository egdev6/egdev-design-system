# Badge v0.2 implementation evidence

## Authority and scope

[Wave 2](../../../proposals/website-vi/pulso-parity-wave-2.md) and [L18–L19](../../../../odd/tasks/pulso-parity.md#log); see the [amendment](spec.md) and [plan](implementation-plan.md). The hook only adds paint for the brand soft Badge. The selectors require the existing NowCard status slot under a Pulso document, and use the bounded-host predicate for tint.

## Observed checks

- RED: `pnpm test packages/ui/src/atoms/badge` — exit 1; the actual NowCard label lacked qualified, opaque and forced-colors paint; 23 passed.
- GREEN: `pnpm test packages/ui/src/atoms/badge packages/ui/src/molecules/now-card packages/ui/src/molecules/tip-card` — exit 0; 112/112 tests in three files.
- PRESERVE: the solid brand label, nonbrand treatments, public Badge recipe, passive semantics and TipCard/NowCard behavior remain. The added selectors cannot paint in Grafito.

## Remaining verification

Story: `Atoms/Badge` → `PulsoNowTag`. The current card fixture is not certified, so it shows the opaque path. Packed, composited contrast and visual conformity: **Not evaluated**. Refresh the existing Badge registry source usages; no new API or conventions.

## Parent registry integration

Refresh the existing usage source revisions below. Reviewed file: `packages/ui/src/atoms/badge/types.ts` → `sha256:39714704c108a8d50b6b3719164dc6ad38281ef2790be47249e67fe2681cd60e`.

- Badge / BadgeProps: `visual-treatment`, `surface-material-tone`, `leading-icon`.

Regenerate the registry view; do not change convention text, approvals or historical receipts.
