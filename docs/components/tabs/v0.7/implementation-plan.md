# Tabs v0.7 — implementation plan

**Scope:** [#732](https://github.com/egdev6/egdev-design-system/issues/732) · [ODD T1 / S1–S2 and L1–L2](../../../../odd/tasks/tabs-actions-732.md#log) · [specification](spec.md). This records the plan delegated by T1, not release or publication authority.

1. Pin pre-change markup through server rendering. Add public tests for row order, native keyboard traversal, unchanged panels, and scroll paging after mounting actions in a full-width strip. Extend installed docgen, Controls and production CSS checks.
2. Add the optional `ReactNode` and static row/slot utilities in `types.ts`; compose the row in `useTabs.ts`, consuming `actions` before native prop passthrough. In `Tabs.tsx`, append an unpainted, nonshrinking slot after the existing strip (including its scroll buttons). Render the new row only with actions. Keep panels and their fill behavior outside it. Rebind the existing list measurement when inserting or removing the row.
3. Add the English `WithActions` story with a neutral `Add account` Button. Reuse the approved `trailing-actions` naming convention, refresh the reviewed source pins, and regenerate the catalog before the system artifact. Refresh generated documentation and the enumerated packed `TabsProps` fixture; append the UI and system Unreleased entries.
4. Run the focused and delegated integration checks and record observed evidence. Leave full Verify, live Storybook and browser geometry, packed consumer execution, and delivery to the parent.
