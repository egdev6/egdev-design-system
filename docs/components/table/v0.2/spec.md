# Component contract — Table v0.2

- **Status:** Delta implemented for [#776 T1](../../../../odd/tasks/quorb-776.md#tasks); exact snapshot and expected-design approval pending. The [v0.1 contract](https://github.com/egdev6/egdev-design-system/issues/122) and [implementation plan](../v0.1/implementation-plan.md) remain authoritative outside this delta.
- **Snapshot identity:** `version: v0.2`; `contentSHA256: Pending`; `visualHashes: VIS-01 and VIS-02 Pending`; `approvalReference: Pending (exact snapshot)`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/122`; `latestPublishedComment: Pending`.
- **Hash definition:** SHA-256 of the UTF-8 payload from the purpose heading through EOF, including the final LF.

<!-- contentSHA256-scope: ## 1. Purpose and scope -->

## 1. Purpose and scope

Extend the existing Table molecule for dense settings screens. Keep native table semantics and the existing sort, selection, sizing, scroll and composition contracts. Consumer CSS over Table internals is not needed.

## 2. Anatomy and composition

The existing native caption carries the hidden treatment itself. The row-header and data cells remain native `th` and `td`. Radix ScrollArea, the viewport group, column headers, selector controls and public markers are unchanged.

## 3. Public API

| Prop | Type | Rule |
| --- | --- | --- |
| `hideLabel` | `boolean` | Default `false`. When true, hide the caption visually without occupying space or removing the accessible name. |
| `TableProps.verticalAlign` | `'top' \| 'center'` | Optional. Defaults to `top`; applies to populated body cells, including row headers and the optional selection column. |
| `TableColumn.verticalAlign` | `'top' \| 'center'` | Optional. Overrides alignment for that column's body cells only; omission inherits the table value. |

[Prop conventions](../../../prop-naming.md): `hideLabel` continues to use `visually-hidden-label`. The two `verticalAlign` fields share the proposed `table-cell-vertical-alignment` entry (pending owner approval; no aliases or exceptions). This is distinct from `floating-align` and `cross-axis-alignment`. Usage evidence is pinned to [`types.ts`](../../../../packages/ui/src/molecules/table/types.ts) in the [registry](../../../../skills/_shared/prop-naming.json). No new size, ref, or composition API.

## 4. Behavior

Alignment changes only placement within populated rows in either `data` or `details` mode. It does not change horizontal alignment, column headers, the empty message, row ordering, selection, or emitted events.

## 5. Accessibility

The native caption still names the table, and its same instance-specific ID names the viewport group. The hidden caption is clipped and positioned out of flow, not removed or marked `aria-hidden`. Keyboard and control relationships are unchanged.

## 6. Appearance

Use the static `sr-only` caption treatment and `align-top` / `align-middle` cell utilities from CVA. Visible caption padding, cell spacing, typography, and the Material frame still use the existing token recipes. No stylesheet, inline appearance, dependency, or new token. The existing six files and supported frame `className` placement remain unchanged.

Visual references: VIS-01 (a hidden caption above compact rows) and VIS-02 (mixed-height centered rows with a top-aligned column) are pending. Visual conformity is **Not evaluated**.

## 7. Acceptance criteria

- **S1:** `HiddenLabelNoGap` shows no band above the header. Check the named table and viewport, the caption's own hidden class, and zero header offset from the viewport using shipped CSS.
- **S2:** `CenteredRows` shows center alignment with one column override. Check the unchanged top default, both override directions, and actual CSS on the body cells.
- See the [implementation plan](implementation-plan.md) and [observed T1 evidence](../../../../odd/tasks/quorb-776.md#tasks).
