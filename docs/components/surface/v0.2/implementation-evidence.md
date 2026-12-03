# Surface v0.2 implementation evidence

## Authority and scope

[Wave 2](../../../proposals/website-vi/pulso-parity-wave-2.md) and [L18–L19](../../../../odd/tasks/pulso-parity.md#log); see the [amendment](spec.md) and [plan](implementation-plan.md). The package-internal CVA composes card paint with Surface. No public tone, prop, stylesheet or export was added.

## Test-first evidence

- RED: `pnpm test packages/ui/src/primitives/surface` — exit 1; three production CSS failures for missing opaque, certified and forced-colors utilities. All 17 generic Surface tests passed.
- GREEN: same command — exit 0; 20/20 tests in two files. The production compiler emits the expected root selector, bounded scope, standard/prefixed support alternatives, transparency/forced-colors guards and token declarations. The output checks read flattened CSS, including ancestor conditions.
- PRESERVE: generic raised, well and overlay recipes, Slot, refs and layout merge remain unchanged, including inside a certified host. The extra paint selectors have no effect outside the Pulso document.

## Visual review handoff

Story: `Primitives/Surface` → `PulsoGlassCard`. Browser/composited contrast, packed consumers and approved-reference comparison: **Not evaluated**. The parent must refresh the five source revisions listed in the [v0.1 registry evidence](../v0.1/implementation-evidence.md#registry); API and convention approvals are unchanged.

## Parent registry integration

Refresh the existing usage source revisions below. Reviewed file: `packages/ui/src/primitives/surface/types.ts` → `sha256:6e77f4c18645efa3514306db3115ace2c992e4bb21cd1d1ab25978a485db5565`.

- Surface / SurfaceProps: `surface-material-tone`, `surface-elevation`, `slot-composition`, `inner-padding`, `corner-radius`.

Regenerate the registry view; do not change convention text, approvals or historical receipts.
