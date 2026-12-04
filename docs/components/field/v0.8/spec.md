# Field v0.8 — ShortcutRecorder compatibility

- **Amends:** [Field v0.7](../v0.7/spec.md). Unmentioned promises carry forward.
- **Authority and status:** [#686](https://github.com/egdev6/egdev-design-system/issues/686), [ODD S6 / L2](../../../../odd/tasks/shortcut-recorder-686.md#log); owner-approved direction, exact snapshot and visual review pending. See the [ShortcutRecorder plan](../../shortcut-recorder/v0.1/implementation-plan.md).
- **Snapshot identity:** `version: v0.8`; `contentSHA256: sha256:ff8c37b82a8a56925cb088337a62ad654810b193967b3c27e825329fac8f7860`; `visualHashes: Pending`; `approvalReference: odd/tasks/shortcut-recorder-686.md#log (L2, #686 scope)`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/84`; `latestPublishedComment: Pending`.
- **Hash definition:** SHA-256 of the UTF-8 payload from `## 1. Purpose and scope` through EOF, LF with final newline, excluding tracking metadata.

## 1. Purpose and scope

In the default stacked layout, a single [ShortcutRecorder](../../shortcut-recorder/v0.1/spec.md) is a compatible Field child. The consumer does not hand-wire a generated id, label or descriptions. Both choice layouts remain for Checkbox/Switch; no general multi-control layout is introduced.

## 2. Anatomy and composition

Use the existing Field Radix Slot and native Label. ShortcutRecorder routes Slot's attributes to the one native record button, not to the composite root or its clear action. No change to Field runtime markup, recipe, slots or dependencies.

## 3. Public API

Add ShortcutRecorder to the documented stacked `children: ReactElement` contract. No changed prop types, own names, defaults, events, or exports. The [registry](../../../../skills/_shared/prop-naming.json) needs only revised evidence for existing `FieldProps` usages in `packages/ui/src/molecules/field/types.ts`: `sha256:0543cf82826a4dce8380f97a26976d2d3bc305e5fe0fcd426c9211969e0a9e8d`. No new entry.

## 4. Behavior

A visible Field label activates the associated record button. Hint is still replaced by a non-empty error; aside remains visible and independent. Field does not start recording itself, own the value, or emit a change.

## 5. Accessibility

Field's Label targets the record button (with a generated or supplied id). Keeping the existing native-label override rules, Field supplies name and description without new required props. Slot keeps child-supplied description ids first and deduplicated and appends the Field ids as before; the recorder adds its status id after those. A Field error sets the record button's invalid semantics when the consumer omits conflicting `aria-invalid` as before. Clear keeps its own name and no Field-injected descriptions. Aside remains independently reachable after the recorder's actions.

## 6. Appearance

Unchanged Field layout and Material ownership. No stylesheet. Visual conformity is **Not evaluated**; prior Field captures do not establish conformity for the new composition.

## 7. Acceptance criteria

- The public Field test resolves the record button by the Field label, activates it by clicking the label, and preserves native focus plus the Field hint/error and mixed-content aside descriptions. Clear remains separate, and the aside link follows it in tab order.
- A supplied record button id and child-first described-by deduplication still work, including a visually hidden Field label.
- Existing Field cases remain unchanged. See [ShortcutRecorder implementation evidence](../../shortcut-recorder/v0.1/implementation-evidence.md).
