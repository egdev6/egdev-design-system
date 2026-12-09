# Table v0.2 — implementation plan

**Scope:** [#776 T1 / S1–S2 and S4](../../../../odd/tasks/quorb-776.md#tasks); [v0.2 delta](spec.md). The component implementation does not grant global approval to the proposed naming convention.

1. Add public tests for a named, out-of-flow caption and whole-table and per-column alignment. Preserve the visible caption, top default, row-header semantics, and selection column.
2. Keep the existing six files. In `types.ts`, describe the two alignment fields and declare static caption/cell variants. In `useTable.ts`, resolve alignment once per cell and keep the new prop out of native attributes. In `Table.tsx`, put the caption class on the native element and render its text directly. No stylesheet.
3. Add `HiddenLabelNoGap` and `CenteredRows` to the real component's stories. Verify the table-level select and its documented default with the registered Storybook metadata integration.
4. Verify the shipped CSS, Chrome header offset and table accessibility names, and alignment precedence. Check the proposed registry entry and regenerate the catalog, prop reference and system artifact.

**Evidence:** The public tests first failed on the visible-flow caption and both alignment cases. The [T1 evidence](../../../../odd/tasks/quorb-776.md#tasks) records the final local gates; a comparable expected-design reference and manual assistive-technology review remain pending.
