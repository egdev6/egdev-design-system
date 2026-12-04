# Component contract — ShortcutRecorder

- **Version / status:** v0.1; owner-approved direction in [L2](../../../../odd/tasks/shortcut-recorder-686.md#log). Exact snapshot and visual review pending.
- **Approval / recovery:** [ODD T1 / S1–S7 / L2](../../../../odd/tasks/shortcut-recorder-686.md) defines the approved scope; the spec and [plan](implementation-plan.md) travel with the code. This is not a separate exact-payload approval receipt.
- **Snapshot identity:** `version: v0.1`; `contentSHA256: sha256:4d6f5e103095096e6b00ed9216a607c9942a1c1a105625dd6fdd0237d5191cb0`; `visualHashes: VIS-01 Pending`; `approvalReference: odd/tasks/shortcut-recorder-686.md#log (L2, #686 scope)`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/686`; `latestPublishedComment: Pending`.
- **Hash definition:** SHA-256 of the UTF-8 payload from `## 1. Purpose and scope` through EOF, LF with final newline, excluding tracking metadata.

## 1. Purpose and scope

Change or remove one application-managed keyboard binding in settings by pressing a combination, not by typing an accelerator. The component does not register global hotkeys, detect conflicts or convert to Tauri/Electron accelerator syntax.

### Cataloging decision

**New molecule**, `@egdev/ui`, `packages/ui/src/molecules/shortcut-recorder/`. The public barrel and [catalog](../../../CATALOGO.md) expose Button, IconButton, Kbd, FieldMessage and Field. Kbd represents one key, Button and IconButton activate an action, Field describes a control, and SearchTrigger displays a shortcut hint. None owns recording. It is not a visual variant of any of them (or of a text Input): it coordinates different capture/clear actions, validation feedback and a shared selection. Nexo already composes the pieces in-app ([#686](https://github.com/egdev6/egdev-design-system/issues/686)); L2 records a separate hand-built Quorb control. There is no existing shared recorder to extract. Reuse those atoms in one generic molecule instead of repeating their orchestration per app.

## 2. Anatomy and composition

| Part | Native element / base | Responsibility |
| --- | --- | --- |
| Root, actions and keycap row | Structural divs | Lay out the component and mark its state without an extra focus stop. |
| Readout | One Kbd per key or FieldMessage | Expose the stored combination or an explicit empty state. |
| Record control | Native IconButton with keyboard Icon | Labelable capture target and explicit activation. |
| Clear control | Native Button | Separate action, present only for a non-null value. |
| Status | Persistent native `role="status"` with FieldMessage and VisuallyHidden | Expose the readout, recording prompt, rejected-input feedback, application error and nonvisual capture/cancel feedback. |

No Radix recorder primitive; native button activation and focus remain native. IconButton and VisuallyHidden reuse Radix and [Field](../../field/v0.8/spec.md) composes through its existing Label and Slot. There is no new overlay, focus manager or `asChild` API. The only public class marker owned here is `eg-shortcut-recorder`.

## 3. Public API

| Prop | Type | Rule |
| --- | --- | --- |
| `value` | `ShortcutRecorderValue \| null` | Optional. A supplied value, including null, controls the display; undefined selects uncontrolled mode. |
| `defaultValue` | `ShortcutRecorderValue \| null` | Initial uncontrolled value; defaults to null and is ignored in controlled mode. |
| `onValueChange` | `(value: ShortcutRecorderValue \| null) => void` | Optional. Emits a captured value once (including a retry of the same chord), or null once per clear. No emission for prop updates, rejects or cancels. |
| `error` | `string` | Optional, consumer-owned; a non-empty error remains inline until changed by the consumer and marks the record control invalid. |
| `messages` | `Partial<ShortcutRecorderMessages>` | Optional. Non-empty copy and formatter overrides; omitted entries use the English defaults below. |

`ShortcutRecorderValue` is a read-only object with a non-empty tuple `modifiers` of `ShortcutModifier` and one string `key`. The unique modifier order is `ctrl`, `alt`, `shift`, `meta`; Meta stands for the platform Meta/Win/Super modifier. Key uses layout-sensitive DOM `KeyboardEvent.key`, lowercasing ASCII letters and mapping the space character to `Space`; named keys such as `ArrowLeft` are unchanged. Example: `{ modifiers: ['ctrl', 'shift'], key: 'k' }`. Consumers pass this same normalized form as `value` or `defaultValue` and retain the same control mode for the mount. The component emits no key code, platform glyph, global event, or accelerator string.

| Message key | English default |
| --- | --- |
| `record` | Record shortcut |
| `clear` | Clear shortcut |
| `empty` | No shortcut |
| `recording` | Press the keys… |
| `invalid` | Use at least one modifier and one other key. |
| `canceled` | Recording canceled. |
| `captured` | Shortcut captured. |
| `modifierLabel(modifier)` | Ctrl, Alt, Shift, Meta |
| `keyLabel(key)` | Uppercase ASCII letters for display; otherwise the key's name. |

**Inherited attributes:** `id`, `aria-labelledby`, `aria-describedby` and `aria-invalid` reach the record button, not the group or clear button. `className` targets the outer root. No public ref, form value/submit behavior, custom button events or control replacement. In stacked Field, omit overriding name attributes to let the native Field label name the button.

**Prop conventions:** [registry](../../../../skills/_shared/prop-naming.json) and [generated view](../../../prop-naming.md): `primary-value` (`value`), `initial-uncontrolled-value` (`defaultValue`), `interactive-value-change` (`onValueChange`), `field-error` (`error`), `localized-messages` (`messages`, including the fallback name of the internal record action, not an outer label). No new convention, aliases or exceptions. Source for all five usages: `packages/ui/src/molecules/shortcut-recorder/types.ts`, `ShortcutRecorderProps`, revision `sha256:2261879735e356b6bfa217fc711bdc23fbb38f0fd820979af233e7ecc787f151`. Recording is not a passive `keyboard-shortcut-hint` usage.

## 4. Behavior

| Initial state / action | Observable result | Emission |
| --- | --- | --- |
| Not recording; activate record | Enter recording; focus the native button and show “Press the keys…”, retaining the stored readout. | None |
| Recording; press Escape or leave button focus | Cancel, dismiss prompt/feedback, keep the old value. | None |
| Recording; press a modifier alone or a key without any supported modifier | Show the inline rejection and keep recording, without changing the saved value or validity. | None |
| Recording; press a supported chord | Capture the first eligible non-modifier keydown, leave recording and remove rejection feedback. Controlled mode waits for the consumer's value. | Normalized value |
| Non-null value; activate clear | Dismiss transient feedback and request empty. Return focus to the record button before clear can disappear. | null |
| App supplies non-empty error | Show the error inline and describe/mark the record button invalid; capture feedback does not replace it. | None |

Root `data-state` is `recording` (including rejection), else `idle` with a value, else `empty`. Capture is local to the record button while active. Escape (even modified) cancels; Tab and Shift+Tab traverse normally and cancel through blur. Other delivered keydowns while recording are consumed so they do not activate the button or bubble to application shortcuts. Repeated keydowns are ignored; unavailable, composing or modifier-only key events are not recordable. AltGraph does not count as Ctrl+Alt. OS/browser-reserved chords and events intercepted before this button are not guaranteed to reach it.

## 5. Accessibility

Native activation by click, Enter or Space starts recording. Native Tab order remains intact; Escape leaves focus on the initiating button. The only directed focus is to the record button on activation (including pointer platforms that do not focus buttons automatically) and on clear before removal of the clear button. No trap, roving focus or document listeners. Both buttons keep their atom's token-backed focus-visible treatment and touch target.

The record action's localized hidden name works standalone; an associated Field Label or explicit `aria-labelledby` can name that button instead. Clear always has its own visible name. Field supplies label, hint or replacing error, and optional aside using its ordinary published contract. Incoming description ids stay first and the recorder's stable status id is appended; a non-empty recorder error sets `aria-invalid`, otherwise incoming invalid semantics are retained.

A persistent polite atomic status announces the readout and visible messages. Canceled and captured feedback is also available to assistive technology; “Shortcut captured.” does not claim that a controlled value was applied or registered. Local rejections and the consumer error are distinct, readable cues, not color-only signals.

## 6. Appearance

No public visual variants. Static CVA part recipes define non-painted, wrapping layout with EGDEV spacing. Kbd, IconButton (outline/lg), Button (neutral/lg), and FieldMessage keep their own Material, focus and motion behavior. No new Surface is painted and no dynamic geometry is used. `className` supports root placement (margins, alignment and flex/grid item placement), merged last with `cn()` for recognized utility conflicts only; no part or appearance override API.

Six meaningful files: `types.ts` (API/recipes), `useShortcutRecorder.ts` (state/keyboard/ARIA), `ShortcutRecorder.tsx` (composition), `ShortcutRecorder.test.tsx` (public behavior), `ShortcutRecorder.stories.tsx` (autodocs), and `index.ts` (exports). **No stylesheet** or additional internal module. No token, dependency or legacy changes.

**Visual reference:** VIS-01 (a stacked settings field with a stored binding, active prompt and consumer error) is pending; there is no approved comparable capture. Visual conformity is **Not evaluated**.

## 7. Acceptance criteria

| ID | Observable promise | Check / example |
| --- | --- | --- |
| S1 | One Kbd per key, or a visible empty state. | Public render and state tests; Default / WithShortcut. |
| S2 | Explicit activation shows the exact prompt; Escape and blur cancel without emission or a changed binding. | user-event activation, Escape and Tab tests. |
| S3 | First valid chord emits once in normalized order; rejected input gives inline feedback without committing. | user-event capture/retry, exact payload and unchanged readout tests. |
| S4 | Clear is present only with a value and requests null without submitting or abandoning focus. | Keyboard clear test; WithShortcut. |
| S5 | App-supplied error is visible and linked to invalid semantics independently of capture feedback. | Error and recovery test; Unavailable. |
| S6 | Native name and tab order, polite status updates, Field label/hint/error/aside relationships. | Public DOM tests in both suites; WithField. Browser and screen-reader review pending. |
| S7 | Controlled and uncontrolled value plus optional translation without app accelerator conversion. | Prop rerender and localized copy/payload tests; CustomCopy / WithField. |

See the [implementation plan](implementation-plan.md) and [observed evidence](implementation-evidence.md).
