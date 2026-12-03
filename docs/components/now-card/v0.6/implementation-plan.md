# NowCard v0.6 — implementation plan

**Authority:** [spec](spec.md), the [Wave 2 adoption table](../../../proposals/website-vi/pulso-parity-wave-2.md#adoption-one-component-contract-at-a-time); [L18](../../../../odd/tasks/pulso-parity.md#log) (batch approval and tokens) and [L19](../../../../odd/tasks/pulso-parity.md#log) (separate plan gate waived; include the plan in the PR). Build on the existing [Surface v0.2 recipe](../../surface/v0.2/spec.md).

1. Add public tests for both densities, glass/hover utilities and the transparent footer. Exercise the emitted production selector and top separator in `PulsoCards.css.test.ts` (write-free Vite build); use the Surface tests for common guarded paint.
2. Compose `pulsoGlassCardVariants({ hoverPaint: true })` with the existing frame through `useNowCard.ts`. In `types.ts`, reset the footer fill with Pulso-only utilities and keep its existing geometry and Surface composition outside Pulso.
3. Preserve JSX, public exports and the existing status/StepMeter/action tests. Document the host capability in `NowCard.stories.tsx` and show a bounded card beside an opaque example. No stylesheet.
4. Run the card and Surface focused checks, typecheck and lint. Record source-byte hashes and shared re-pins; leave catalog, registry and artifact changes to the parent.
