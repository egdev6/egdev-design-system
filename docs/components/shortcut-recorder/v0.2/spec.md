# Component contract — ShortcutRecorder v0.2

- **Status:** Delta implemented for [#776 T1](../../../../odd/tasks/quorb-776.md#tasks); exact snapshot and expected-design approval pending. All other promises of the [v0.1 contract](../v0.1/spec.md) are unchanged.
- **Snapshot identity:** `version: v0.2`; `contentSHA256: Pending`; `visualHashes: VIS-01 Pending`; `approvalReference: Pending (exact snapshot)`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/686`; `latestPublishedComment: Pending`.
- **Hash definition:** SHA-256 of the UTF-8 payload from the purpose heading through EOF, including the final LF.

<!-- contentSHA256-scope: ## 1. Purpose and scope -->

## 1. Purpose and scope

Add a compact preset to the existing settings molecule so consumers can match nearby small actions without CSS overrides. Recording behavior and the stored chord format do not change.

## 2. Anatomy and composition

Keep the native outline IconButton, neutral Button, and one [Kbd v0.2](../../kbd/v0.2/spec.md) per key. No new parts or Radix behavior. The root marker remains `eg-shortcut-recorder`.

## 3. Public API

`size?: 'sm' | 'md'` defaults to `md`. Both values form an ascending contiguous subset of the shared size scale. [Prop convention](../../../prop-naming.md): `size` uses the approved `preset-dimensions` entry, pinned to [`ShortcutRecorderProps`](../../../../packages/ui/src/molecules/shortcut-recorder/types.ts) in the [registry](../../../../skills/_shared/prop-naming.json). No alias, exception, or new naming approval.

## 4. Behavior

Size affects presentation only. Capture, cancel, clear, feedback, controlled and uncontrolled values, and callbacks are unchanged. Changing size does not emit a value change.

## 5. Accessibility

Names, Field relationships, polite status, focus, and keyboard behavior remain as in v0.1. The compact spacing leaves clearance around the IconButton's existing expanded target under default tokens. Use the original preset when the clear action needs the Button's larger touch target.

## 6. Appearance

| Recorder size | Record IconButton | Clear Button | Keycaps | Action gap |
| --- | --- | --- | --- | --- |
| `sm` | `sm` | `sm` | `sm` | `gap-4` |
| `md` (default) | `lg` | `lg` | `md` | `gap-3` |

The `md` mapping preserves the prior appearance, including both large controls. The atoms still own their token geometry, Material, and focus treatment. The recorder uses only its existing layout composition and token gap variants; no stylesheet, inline sizes, new tokens, dependencies, or overrides.

Visual reference VIS-01 (a compact recorder with a saved chord) is pending. Visual conformity is **Not evaluated**.

## 7. Acceptance criteria

- **S3:** The `Small` story and public tests show compact record and clear controls and tighter keycaps. Tests pin the existing default and explicit `md` and verify the saved readout and accessible description.
- See the [implementation plan](implementation-plan.md) and [observed T1 evidence](../../../../odd/tasks/quorb-776.md#tasks).
