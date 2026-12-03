# Chip v0.4 implementation evidence

## Authority and scope

[Wave 2](../../../proposals/website-vi/pulso-parity-wave-2.md) and [L18–L19](../../../../odd/tasks/pulso-parity.md#log); see the [amendment](spec.md) and [plan](implementation-plan.md). The static hook branch alone composes the named recipe. The existing public `chipVariants`, toggle, link and ChipGroup paths are unchanged.

## Observed checks

- RED: `pnpm test packages/ui/src/atoms/chip` — exit 1; three assertions failed for missing named passive paint and both qualified fills; 49 passed.
- GREEN: `pnpm test packages/ui/src/atoms/chip packages/ui/src/molecules/chip-group packages/ui/src/organisms/notes-board packages/ui/src/molecules/project-card` — exit 0; 154/154 tests in four files. The production compiler emitted the two exact composition selectors and fill variables. The ProjectCard tag marker is escaped so Tailwind does not turn its underscores into descendant spaces.
- PRESERVE: public static semantics, toggle and current-link behavior passed. Scoped declarations are inert for other compositions and outside Pulso.

## Remaining verification

Story: `Atoms/Chip` → `PulsoStaticCompositions`. Packed visuals and composited contrast: **Not evaluated**. Parent refreshes Chip registry source revisions, not convention approvals or link-state metadata.

## Parent registry integration

Refresh the existing usage source revisions below. Reviewed file: `packages/ui/src/atoms/chip/types.ts` → `sha256:4da80c7735cb91715ee0e1103f128cb1f510b2945b2bc991f73f76aa028378d1`.

- Chip / ChipProps: `leading-icon`, `pressed-state`, `initial-uncontrolled-pressed`, `pressed-change`, `new-tab-navigation`, `new-tab-notice`, `render-mode`.

Regenerate the registry view; do not change convention text, approvals or historical receipts.
