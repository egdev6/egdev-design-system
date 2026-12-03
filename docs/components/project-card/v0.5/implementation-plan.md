# ProjectCard v0.5 — implementation plan

**Authority:** [spec](spec.md), the [Wave 2 adoption table](../../../proposals/website-vi/pulso-parity-wave-2.md#adoption-one-component-contract-at-a-time); [L18](../../../../odd/tasks/pulso-parity.md#log) (batch approval and tokens) and [L19](../../../../odd/tasks/pulso-parity.md#log) (separate plan gate waived; include the plan in the PR). Build on the existing [Surface v0.2 recipe](../../surface/v0.2/spec.md).

1. Render standard and featured cards through the public components. Pin equal Pulso recipes, still-present Grafito treatments, and unchanged upper well/scrim and interactive surface.
2. In `useProjectCard.ts`, compose the shared Surface v0.2 recipe with hover enabled after the existing root variants; no JSX, slot, well, scrim or part changes. Clarify the scoped featured appearance in `types.ts`; keep all six source-file roles. No stylesheet.
3. Add a `PulsoGlass` story comparing standard and featured frames over a dark bounded host. Keep variant, code, backdrop and footer examples intact.
4. Run the card and Surface focused checks, typecheck and lint. Record registry source revisions, story inventory and catalog/packed follow-ups for the parent.
