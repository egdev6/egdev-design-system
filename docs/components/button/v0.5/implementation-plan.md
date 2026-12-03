# Button v0.5 — implementation plan

**Authority:** [amendment](spec.md), [Wave 2](../../../proposals/website-vi/pulso-parity-wave-2.md), [L18–L19](../../../../odd/tasks/pulso-parity.md#log). See [v0.4 evidence](../v0.4/implementation.md) for the unchanged base.

1. In `Button.test.tsx`, first pin the emitted classes of the actual native and slotted actions for the scoped rest, hover, pressed, blocked, focus and system paint. Preserve neutral/dark and the prior wrapping/activation tests.
2. In `types.ts`, add static CVA for the approved paint, including precedence over the prior hover and press shadows. Compose through `useButton.ts` with `cn()` without changing the existing shared `buttonVariants` composition, state or DOM.
3. Add a `Button.stories.tsx` example in an isolated Pulso document. Keep the public component and variant APIs, six files, token source, dependencies and legacy unchanged. No stylesheet.
4. Gate on the focused tests then batch checks; parent refreshes registry source revisions, verifies distributed and packed paint, and compares actual focus/contrast.
