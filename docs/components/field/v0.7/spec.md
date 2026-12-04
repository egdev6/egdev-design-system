# Field v0.7 — independent rich secondary guidance

- **Amends:** [Field v0.6](../v0.6/readout-scale-amendment.md) and the existing [message composition](../v0.2/message-amendment.md). Unmentioned promises carry forward.
- **Request and authority:** [#682](https://github.com/egdev6/egdev-design-system/issues/682), [ODD T3 / S7 and owner decision L2](../../../../odd/tasks/quorb-requests-676-677-682.md#log). This snapshot records the authorized direction; it is not a separate exact-payload approval receipt.
- **Status:** Owner-approved direction in L2; exact snapshot and visual review pending.
- **Snapshot identity:** `version: v0.7`; `contentSHA256: sha256:6b855e527365a961d78def2c8d8062e9df020079c87b18151735a7523a9c464a`; `visualHashes: VIS-01 Pending`; `approvalReference: odd/tasks/quorb-requests-676-677-682.md#log (L2, #682 scope)`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/84`; `latestPublishedComment: Pending`.
- **Hash definition:** SHA-256 of the UTF-8 payload from the anchored `## 1. Purpose and scope` through EOF, LF with final newline, excluding tracking metadata.

## 1. Purpose and scope

The published `@egdev/ui` Field molecule can compose a default path in code, a documentation link or a supplemental reset button without consumer-owned `eg-*` markup, generated ids or a cloned control. Existing plain hints lose to errors by design; widening that prop alone would not meet the need for guidance that persists. Reuse Field with a separate slot and compose the existing FieldMessage atom. Do not introduce a new component, validation, command or focus manager.

## 2. Anatomy and composition

Add an optional description-tone [FieldMessage v0.3](../../field-message/v0.3/spec.md) after the control and existing message/counter. The description stays inside the Field root, not inside Label or the Radix Slot. It is not a landmark and exposes no new selector API; FieldMessage owns its `eg-field-message` marker. The label, hint/error, counter, readout, compatible controls and Radix Slot remain as before.

## 3. Public API

| Prop | Type | Rule |
| --- | --- | --- |
| `aside` | `ReactNode`, optional | Supplemental, independently visible description; absent, empty-string and boolean values render nothing. |
| `hint` / `error` | `string`, optional | Unchanged; a non-empty error replaces the hint. |
| `hintTone` | `Exclude<FieldMessageTone, 'error'>`, optional | Unchanged; governs the hint only, not the aside. |

No new state, events, exports, ref or `asChild`. Native root attributes are unchanged; `aside` is consumed as content, not forwarded as an attribute. It does not have a scalar Control; see the `WithAside` story.

**Prop conventions.** The [registry](../../../../skills/_shared/prop-naming.json) and [generated reference](../../../prop-naming.md) have no matching name, alias or semantic entry. Record `aside` as `field-aside` (rich secondary content for one control, linked as a description and independent of validation), Field type `ReactNode` and source symbol `FieldProps`. L2 approves the name for this meaning; the S8 owner records that scope and source bytes. No aliases or exceptions. `field-hint`, `field-error` and `field-guidance-tone` remain unchanged.

## 4. Behavior

For meaningful `aside` content, show the description independently of a hint or error. Error still sets the existing invalid semantics and replaces only the hint. With no aside there is no extra element or description id. Consumers own the value, action handlers, child disabled states and meaningful slot content.

## 5. Accessibility

Field creates a separate stable id with `useId()` for the aside. Radix Slot keeps child-supplied description ids first and deduplicated; Field adds the existing hint/error and visible counter ids in order, followed by the aside id. The aside never replaces the accessible label, changes validity or creates a live region.

Interactive content in the aside stays separately focusable after the control in every layout. The description itself adds no tab stop. `aria-describedby` contributes text, not actionable semantics; **never make the aside the only route to an action**. Provide an equivalent route outside it, such as direct entry of the default value for a supplemental reset button. Keep accessible names and focus indicators on the controls themselves.

## 6. Appearance

The separate aside uses the same neutral FieldMessage description treatment whatever `hintTone` or error is present. In stacked layout it follows the bottom row; in either choice layout it aligns with the label column. The aside does not inherit the primary control's dimming, and its own disabled descendants do not dim the primary Field parts. Existing typography scoping applies to all FieldMessage roots; no new appearance override. The six existing files retain their roles. No stylesheet, tokens, dependencies or dynamic geometry.

**Visual reference:** VIS-01 (rich settings-path guidance with an error) is pending; visual conformity is **Not evaluated**. Earlier Field captures do not establish conformity for the new slot.

## 7. Acceptance criteria

| ID | Observable promise | Check |
| --- | --- | --- |
| AC-01 | With external ids, a hint and a counter, the aside has a distinct id last among Field-owned descriptions. With an error, only the hint yields, the aside remains visible and the relationship stays stable. Removing the aside removes its id. | Public Field rerender and accessible description test. |
| AC-02 | A link and button in the aside are independently reachable in tab order after the control, and the button can be activated. No handwritten system markers are needed. | Public Field test in all three layouts; `WithAside` story. |
| AC-03 | Existing string inputs, message and control contracts remain intact. | Consumer type assertions and existing Field regressions. |

See the [implementation plan](implementation-plan.md) and [observed evidence](implementation-evidence.md).
