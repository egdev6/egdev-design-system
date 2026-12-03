# BlogGrid v0.3 — implementation plan

**Authority:** [amendment](spec.md), [Wave 2](../../../proposals/website-vi/pulso-parity-wave-2.md), [L18–L19](../../../../odd/tasks/pulso-parity.md#log). Preserve [v0.2](../v0.2/spec.md) rows and descriptions.

1. Add public tests to `BlogGrid.test.tsx` first for paint scoped to the direct anchor and existing focus/navigation. Pin the emitted target so no paint falls on the wrapper.
2. In `types.ts`, extend the static BlogGridRow recipe with scoped direct-child utilities (the row already targets its anchor for height). No cloned children, runtime element inspection, shared ListItem edits or stylesheet; keep the existing hook, JSX and barrels.
3. Add a `BlogGrid.stories.tsx` scenario with a certified dark local row backing. Do not edit the featured card, archive or consumer.
4. Run focus gates; parent integrates any source revisions/derived output and verifies browser/packed contrast and focus separately.
