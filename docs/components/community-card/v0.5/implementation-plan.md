# CommunityCard v0.5 — implementation plan

**Authority:** [spec](spec.md), the [Wave 2 adoption table](../../../proposals/website-vi/pulso-parity-wave-2.md#adoption-one-component-contract-at-a-time) and [T7 CommunityCard](../../../proposals/website-vi/t7-community-card.md); [L18](../../../../odd/tasks/pulso-parity.md#log) (batch approval and tokens) and [L19](../../../../odd/tasks/pulso-parity.md#log) (separate plan gate waived; include the plan in the PR). Build on the existing [Surface v0.2 recipe](../../surface/v0.2/spec.md).

1. From the public article, pin the glass selection, unpainted structural header, title and direct paragraph scope, with no extra signature or hover. Add production CSS assertions to `../now-card/PulsoCards.css.test.ts` in the molecule source tree for the scoped frame/layout/text rules.
2. In `types.ts`, retain the Grafito recipes, replace the Pulso signature and header paint, and add the approved responsive padding, row minimum and text utilities. In `useCommunityCard.ts`, compose the unmodified Surface v0.2 resting recipe; no changes to slot selection, native semantics or JSX. Keep the six source-file roles. No stylesheet.
3. Update `PulsoCommunity` and `PulsoCommunityNarrow` to show the bounded composition and preserve `GrafitoCommunity` as a comparison.
4. Run focused card and Surface tests, typecheck and lint; record registry, package checks and catalog handoff separately from any unrun browser/packed proof.
