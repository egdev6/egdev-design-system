# FieldMessage v0.3 — rich description content

- **Amends:** [FieldMessage v0.2](../v0.2/spec.md). Unmentioned promises carry forward.
- **Request and authority:** [#682](https://github.com/egdev6/egdev-design-system/issues/682), [ODD T3 / S7 and owner decision L2](../../../../odd/tasks/quorb-requests-676-677-682.md#log). This snapshot records the authorized direction; it is not a separate exact-payload approval receipt.
- **Status:** Owner-approved direction in L2; exact snapshot and visual review pending.
- **Snapshot identity:** `version: v0.3`; `contentSHA256: sha256:f01edbf53f554f0e4628212eec7f4d900aa87c98a87bf13c8b71f85d1525f4b0`; `visualHashes: VIS-01 Pending`; `approvalReference: odd/tasks/quorb-requests-676-677-682.md#log (L2, #682 scope)`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/179`; `latestPublishedComment: Pending`.
- **Hash definition:** SHA-256 of the UTF-8 payload from the anchored `## 1. Purpose and scope` through EOF, LF with final newline, excluding tracking metadata.

## 1. Purpose and scope

Reuse the existing exported `@egdev/ui` atom for rich form-control guidance, including code, links and supplemental buttons. v0.2's public children type allowed only text, so ordinary reuse could not replace the consumer's manual annotation markup. This amendment extends the description tone, not the component's responsibility. The atom does not own application actions, validation, focus, or announcements.

## 2. Anatomy and composition

Strings retain the v0.2 paragraph and text span. A non-string description uses a neutral `div` root and `div` content part so flow content does not implicitly close a paragraph during HTML parsing. Both use the same public `eg-field-message` root marker, text recipe and optional decorative Icon. The container adds no role or tab stop. No Radix primitive is needed for this wrapper; Field and the supplied interactive components keep their existing behavior.

## 3. Public API

| Prop | Rule |
| --- | --- |
| `children` | Required. `ReactNode` for `tone="description"` or an omitted tone; `string` for `info`, `warning`, `success` and `error`. Strings can still use a dynamically selected tone. |
| `tone` | Same five tones and `description` default. |
| `icon` | Same optional decorative override and derived defaults. |

Native attributes (including `id`, `className`, `role` and `aria-live`) still reach the root; no ref or `asChild` is exposed. The existing named exports are unchanged. Metadata: `children` has no scalar Control because it can contain a React node; the `RichDescription` story demonstrates it. `tone` and `icon` keep their selects.

**Prop conventions.** The [registry](../../../../skills/_shared/prop-naming.json) and [generated reference](../../../prop-naming.md) retain `surface-material-tone` (`tone`) and `leading-icon` (`icon`). Update the existing proposed `field-message-content` (`children`) semantics and `FieldMessageProps` usage for the description-only widening during S8; no new entry, alias or change of convention status is implied.

## 4. Behavior

An empty string still renders nothing. A description whose top-level input is null, undefined or boolean also renders nothing; numbers such as zero are content. Consumers should provide meaningful rendered content for compound nodes. Changing the tone of a string keeps the paragraph and id. No additional event, wrapper state or effect is introduced.

## 5. Accessibility

The message does not replace the control label. Its id may be referenced by the control's `aria-describedby`; Field owns that association when composed. Description text is read as text through that relation. A supplied link or button keeps its own name, semantics and native focus; it must not be the only route to an action. The component adds no announcement, focus target or invalidity, and icons remain decorative.

## 6. Appearance

Rich and plain descriptions use the existing neutral typography, color and icon policy. Semantic tones and the root className layout-only contract remain unchanged. The six existing files retain their roles. No stylesheet. No new tokens, dependencies, Material treatment or dynamic geometry.

**Visual reference:** the [v0.2 five-tone specimen](../v0.2/field-message-five-tones.png) applies to the historical string treatment only. VIS-01 for rich description is pending; visual conformity is **Not evaluated**.

## 7. Acceptance criteria

| ID | Observable promise | Check |
| --- | --- | --- |
| AC-01 | A rich description retains code and a link within its identified root after HTML parsing, with the neutral recipe and without implicit live or focus attributes. | Public SSR/DOM test; `RichDescription` story. |
| AC-02 | Scalar empty descriptions leave no shell; zero renders. | Public render and rerender test. |
| AC-03 | Only description admits rich children. Other tones keep their text anatomy, exact tone set, icon policies and native attribute forwarding. | Consumer type assertions and existing runtime regressions. |

See the [implementation plan](implementation-plan.md) and [observed evidence](implementation-evidence.md).
