# TopBar v0.6 — implementation plan

**Authority:** [amendment](spec.md), [Wave 2](../../../proposals/website-vi/pulso-parity-wave-2.md), [L18–L19](../../../../odd/tasks/pulso-parity.md#log). The [v0.5 plan](../v0.5/implementation-plan.md) controls unchanged behavior.

1. Amend the public glass assertions in `TopBar.test.tsx` first; cover certified and uncertified scope, fallback, forced-colors paint and explicit/scroll precedence. Preserve the existing Dialog tests and row limits.
2. In `types.ts`, replace only the obsolete Pulso paint. Use positive capability/support/preference guards, static state selectors and their opaque counterpart. In `useTopBar.ts`, attach safe transparent backing only when the existing parts/items indicate a search/navigation host, without reading the document or changing state.
3. Reuse the isolated Pulso story preview for certified and bright uncertified scroll samples. No stylesheet, extra module, layout, shared-overlay or barrel change.
4. Run focus gates and report obsolete shared CSS pins and registry/derived output changes to the parent for integration.
