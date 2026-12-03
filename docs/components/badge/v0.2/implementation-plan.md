# Badge v0.2 — implementation plan

**Authority:** [amendment](spec.md), [Wave 2](../../../proposals/website-vi/pulso-parity-wave-2.md), [L18–L19](../../../../odd/tasks/pulso-parity.md#log). Preserve [v0.1](../v0.1/implementation.md) contract.

1. In `Badge.test.tsx`, first pin brand soft paint in the actual NowCard slot and preserve solid and nonbrand modes. Verify a passive label and unchanged public composition.
2. In `types.ts`, add scoped static CVA using the existing status-slot marker. Compose in `useBadge.ts` only for brand soft, leaving the public `badgeVariants` helper, NowCard and TipCard unchanged. No stylesheet.
3. Add an isolated Pulso NowCard example to `Badge.stories.tsx`, with the opaque path where the scene cannot be certified.
4. Run focus gates; parent integrates source revisions and verifies packed and browser paint separately.
