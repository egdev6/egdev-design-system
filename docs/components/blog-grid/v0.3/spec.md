# Component contract — BlogGrid v0.3: Pulso editorial row paint

- **Amends:** [BlogGrid v0.2](../v0.2/spec.md), only the painted editorial anchor. Canonical component issue [#296](https://github.com/egdev6/egdev-design-system/issues/296).
- **Approval:** [Wave 2 adoption](../../../proposals/website-vi/pulso-parity-wave-2.md) and [L18–L19](../../../../odd/tasks/pulso-parity.md#log); this delegated scope includes BlogGridRow only. New expected-design capture hashes are pending.

- **Snapshot identity:** `version: v0.3`; `contentSHA256: c006cc60aac1a5492829c7e5ac289a439f0463ce550b4cf27534414d8c5a2f07`; `visualHashes: Pending`; `approvalReference: L18 (approved delta), L19 (implementation)`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/296`; `latestPublishedComment: Pending`.
- **Hash definition:** SHA-256 of the UTF-8 payload from `## 1. Purpose and scope` through EOF, including its final LF.

## 1. Purpose and scope

Reuse the existing row composition for the Pulso editorial link. This does not change the separate featured ArticleFeature, list arrangement, archive or any shared ListItem recipe.

## 2. Anatomy and composition

The existing li remains unpainted. Its direct editorial anchor carries the paint, retains its native destination and remains the one whole-row focus target. Title and description keep their existing roles and source.

## 3. Public API

No new or changed prop, ref, export, marker or registry convention. Keep the existing editorial ListItem/Slot composition and layout-only root className.

## 4. Behavior

Only the default editorial anchor at the named row adopts the recipe, at rest and on hover. Other statuses, divided rows and unrelated links retain their prior finishes. Neither hover nor a backdrop assertion changes navigation, link behavior or list semantics.

## 5. Accessibility

Keep the native tab order and independent focus ring. Qualified rows require a certified dark backdrop and use the proposed safe text/paint stack. Otherwise use opaque near-black. With forced colors, remove optics and provide an independent system focus outline. Existing reduced-motion behavior remains.

## 6. Appearance

Default row: .6 near-black, 16px blur, white .07 rim, no sheen or shadow. Hover: .7 dark gray, red .45 rim and still no shadow (P:7,10,302–303; M:551–556,614–619). Unqualified, reduced-transparency and unsupported paths are opaque without backdrop filtering. No stylesheet or extra implementation module.

## 7. Acceptance

| ID | Promise | Check |
| --- | --- | --- |
| BG3-01 | Named paint targets only the direct editorial anchor; bounded, opaque and forced-color rules are distinct. | Public composition and emitted CSS checks. |
| BG3-02 | Native link order, focus, layout, descriptions and paint outside the named scope are unchanged. | BlogGrid and ListItem regressions; story comparison. |

Reference: P/M in the approved proposal. Visual conformity: **Not evaluated**.
