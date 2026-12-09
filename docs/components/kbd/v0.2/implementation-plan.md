# Kbd v0.2 — implementation plan

**Scope:** Approved Option A for [#776 T1](../../../../odd/tasks/quorb-776.md#tasks); [v0.2 delta](spec.md). The existing recipe remains the default.

1. Add public Kbd tests for tighter padding, stable typography and speech semantics in `sm`, and the identical omitted/explicit `md` recipe.
2. Add the optional size and static CVA axis in `types.ts`. Consume it in `useKbd.ts` without forwarding a DOM attribute. Preserve the JSX, export boundary and default class recipe. **No stylesheet** or dependency changes.
3. Add `Small`, verify the Docgen and composed select, check the shipped token utilities, and update the reviewed source pin under `preset-dimensions`.

**Evidence:** The public compact test initially received the old padding. The [T1 evidence](../../../../odd/tasks/quorb-776.md#tasks) records the final results and the ShortcutRecorder composition check.
