# SearchTrigger v0.3 — implementation plan

**Authority:** [amendment](spec.md), [Wave 2](../../../proposals/website-vi/pulso-parity-wave-2.md), [L18–L19](../../../../odd/tasks/pulso-parity.md#log). Preserve [v0.2](../v0.2/implementation.md) behavior.

1. Add public tests to `SearchTrigger.test.tsx` that pin the launcher paint in the named composition without changing Kbd, text, compact or focus semantics.
2. In `types.ts`, add static CVA using the existing TopBar marker and a root-only capability selector. Replace the well paint only in that scope and preserve independent focus. The current hook and JSX continue to assemble the recipes. No stylesheet, extra module or new public marker.
3. Add a certified-scene `SearchTrigger.stories.tsx` example that uses the actual TopBar parts. Preserve standalone examples.
4. Run focus gates; parent integrates naming source revisions and verifies actual CSS, packed and browser behavior separately.
