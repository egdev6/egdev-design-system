# Tabs v0.7 — trailing row actions

- **Amends:** the [v0.6 contract](../v0.6/scroll-buttons-hit-area-amendment.md), including the approved [scroll buttons](../v0.4/scroll-buttons-amendment.md) and [fill](../v0.5/fill-amendment.md) behavior. Unmentioned promises stay unchanged.
- **Authority:** consumer [#732](https://github.com/egdev6/egdev-design-system/issues/732) and [ODD T1, S1–S2 and L1–L2](../../../../odd/tasks/tabs-actions-732.md#log). L1 records the account drawer use case; L2 accepts an optional slot outside the tablist with unchanged markup when absent. T1 delegates the [bounded implementation plan](implementation-plan.md). The scope decision is not separate approval of this snapshot digest or a visual capture.
- **Snapshot identity:** `version: v0.7`; `contentSHA256: 688acc1a16739279eeaa6bf1ff45ca792d436488fa0e54056f121855e52d8731`; `visualHashes: Pending`; `approvalReference: #732 / ODD L1–L2 (bounded scope)`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/107`; `latestPublishedComment: Pending`.
- **Hash definition:** SHA-256 of the UTF-8 payload from `## 1. Purpose and scope` through EOF, including its final LF.

## 1. Purpose and scope

Give an accounts drawer a strip-level **Add account** Button without using up the active panel's width. The public `Tabs` export already owns the strip, but cannot reserve space in it for a consumer action. A sibling of the entire component narrows both strip and panel; positioning over internals relies on unsupported selectors. Reuse the `@egdev/ui` Tabs molecule with this opt-in composition. No new component, interaction model, dependency or token.

## 2. Anatomy and composition

Without actions, keep the existing Root, optional scroll area, List/Triggers, scroll buttons and Content unchanged. With actions, the root starts with one flex row:

| Row order | Part | Contents |
| --- | --- | --- |
| 1 | Tab strip | The Radix List, or the existing scroll area with the List, start scroll button, then end scroll button in DOM order. The buttons still overlay the list's edges. |
| 2 | Actions slot | A plain nonshrinking `div` at the strip's logical trailing side. Consumer nodes stay outside both the tablist and the scroll area. |

Panel wrappers are direct siblings of the row and keep the root's full available width. The row and slot have no public selector or role. The `eg-tabs` marker remains on the root.

## 3. Public API

| Prop | Type | Required | Rule |
| --- | --- | --- | --- |
| `actions` | `ReactNode` | No | Render supplied content after the strip and its scroll controls, before the panels. Omitted, nullish, boolean and empty-string inputs add no markup. |

Reuse approved [`trailing-actions`](../../../../skills/_shared/prop-naming.json) → `TabsProps.actions?: ReactNode` per the [registry workflow](../../../../skills/_shared/component-contract.md#prop-naming-registry). Append a usage and refresh the source pins; no new alias, exception, approval or convention. Storybook documents the prop but disables its controller because the whole type is not serializable; `WithActions` supplies the example. There is no injected default, new export, ref, `asChild` or change to native root props. `actions` is consumed, not forwarded as an attribute.

## 4. Behavior

| Configuration | Result |
| --- | --- |
| No actions | Byte-identical markup for all existing options. |
| Actions, underline | The scroll area flexes in the width left by the slot, regardless of `fullWidth` (which still does not change underline). |
| Actions, `fullWidth` segmented or outline | The scroll area flexes in the width left by the slot. Columns stay equal when they fit and retain existing overflow and `labelWrap` behavior otherwise. |
| Actions, intrinsic segmented or outline | The list remains intrinsic and non-scrolling; the slot follows it. `labelWrap` still wraps labels as before. Use `fullWidth` when the intrinsic strip and actions do not fit. |
| Actions, `fill` | The row is the fixed region; the active panel retains its existing block-axis scrolling and focus behavior. |

The slot never scrolls with the tabs or changes selection on its own. Existing list scroll measurement and pointer controls continue to operate on the list, excluding the actions. Mounting or removing the row rebinds that measurement; no custom focus restoration is added. Consumers supply compact action content and leave enough room for the strip and its scroll controls. The component does not wrap the strip and action onto separate rows.

## 5. Accessibility

Radix still owns automatic activation, tab and panel roles and relationships, arrow-key roving focus, Home/End and disabled skipping. The scroll buttons remain `aria-hidden` and outside the tab order. Leaving the focused active tab with Tab reaches the first focusable action in document order, then any later actions, then the active panel. With no focusable action the existing focus order is unchanged. Consumer controls retain their native semantics, accessible names, focus indicators, touch sizing and handlers. Tabs adds no toolbar role, focus stop, announcements or key handlers for the slot.

## 6. Appearance

The row centers the strip and actions on the block axis and uses `gap-2`, backed by `--space-2`. The action slot does not shrink; a scrollable strip uses `min-w-0 flex-1`. The list's Material treatment (Surface well for segmented/outline), buttons, underline sizes, masks, reduced-motion and forced-colors recipes stay unchanged. Actions bring their own paint, such as the existing neutral Button. No inline appearance or new `className` surface.

Keep the six existing files: `types.ts` for public props and static CVA, `useTabs.ts` for composition and measurement, `Tabs.tsx` for markup, the public behavior tests and English stories, and the unchanged `index.ts`. `tabs.css` keeps its approved scroll-driven masking role only. No new stylesheet or internal module.

**VIS-01:** `WithActions` in a narrow accounts drawer, including overflow and keyboard focus. #732 describes the expected layout but supplies no approved comparable capture. Visual conformity: **Not evaluated**.

## 7. Acceptance criteria

| ID | Promise | Check |
| --- | --- | --- |
| TA-01 (S2) | No actions preserves the pre-v0.7 markup. | Public SSR digest across all existing layout options and explicit absence checks. |
| TA-02 (S1–S2) | The actions are after the strip and its buttons, outside the tablist. The panel remains an unchanged root child. | DOM, ARIA and production CSS checks across variants, sizes and layout options; `WithActions` demonstrates a narrow use case. |
| TA-03 (S1–S2) | Scrolling pages only the list, arrows stay in the tabs, and Tab goes to the action before the panel. | Public keyboard and overflow geometry-mock tests. Browser rects and pointer behavior are separate checks. |
| TA-04 (T1) | Consumers can discover the optional node and use it without a controller or required argument. | Real docgen and installed Storybook extraction, registry, artifact, system and MCP checks. Packed consumer and live Controls verification remain with T2. |

See the [implementation evidence](implementation-evidence.md) for observed results.
