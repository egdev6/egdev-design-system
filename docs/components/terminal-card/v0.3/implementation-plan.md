# TerminalCard v0.3 — implementation plan

**Authority:** [spec](spec.md), the [Wave 2 adoption table](../../../proposals/website-vi/pulso-parity-wave-2.md#adoption-one-component-contract-at-a-time) and [T7 TerminalCard](../../../proposals/website-vi/t7-terminal-card.md); [L18](../../../../odd/tasks/pulso-parity.md#log) (batch approval and tokens) and [L19](../../../../odd/tasks/pulso-parity.md#log) (separate plan gate waived; include the plan in the PR). Build on the existing [Surface v0.2 recipe](../../surface/v0.2/spec.md).

1. Test the public group and bar for the resting paint, scoped width default and supported layout merging. Add production CSS assertions to `../now-card/PulsoCards.css.test.ts` in the molecule source tree for the zero-specificity width and bar resets.
2. In `types.ts`, implement the token-backed width default and transparent bar with one bottom line, only under the Pulso document root; keep list geometry. In `useTerminalCard.ts`, compose the frame through the existing Surface v0.2 recipe without hover. Preserve the existing six source-file roles. No stylesheet.
3. In `TerminalCard.stories.tsx`, update `PulsoAboutColumn` to show the bounded default and a normal host width override; leave the Grafito examples and caret unchanged.
4. Run the card and Surface focused checks, typecheck and lint. Provide shared re-pins and registry source revisions for the parent; browser layout remains separate.
