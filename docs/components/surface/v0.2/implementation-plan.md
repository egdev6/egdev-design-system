# Surface v0.2 — implementation plan

**Authority:** [v0.2 amendment](spec.md), [Wave 2](../../../proposals/website-vi/pulso-parity-wave-2.md) and [L18–L19](../../../../odd/tasks/pulso-parity.md#log). See the [v0.1 evidence](../v0.1/implementation-evidence.md) for the unchanged base.

1. In `Surface.css.test.ts`, build the production stylesheet in memory and pin the opaque, bounded, hover and forced-colors paint. In `Surface.test.tsx`, preserve the ordinary public recipe inside a certified host.
2. In `types.ts`, add a package-internal static CVA paint recipe for named in-flow cards. Compose it with Surface via `cn()`. Keep `surfaceVariants`, JSX, hook and export barrels unchanged; do not make glass a public tone. Retain all six existing files. No stylesheet.
3. Add a scoped `Surface.stories.tsx` example that contrasts certified and uncertified card paint without changing other stories.
4. Run focused tests, then the batch checks. Parent refreshes registry source revisions for the unchanged Surface props and checks packed/browser paint and contrast separately.
