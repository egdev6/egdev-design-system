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

## Amendment (#698 S1, 4 December 2026)

Pulso glass no longer waits on `prefers-reduced-transparency`. The recipes were gated by `@media (not (prefers-reduced-transparency: reduce)) and (not (forced-colors: active))`, which is false in browsers without the feature (Firefox), so the opaque fallback always won there ([#698](https://github.com/egdev6/egdev-design-system/issues/698) item 1). It covers the editorial row link: the resting and hover fills and the filter. Glass now applies by default inside the existing bound and support gates; `(prefers-reduced-transparency: reduce)` restores the opaque fill with no filter, `(forced-colors: active)` restores system paint, and both together keep system paint. Each override repeats the glass selector and variant chain, so it has the same specificity and is emitted later; one media list covers both preferences where the opaque and system values are the same. A scratch real-browser comparison (Chromium 159 and Firefox 159; rest, hover, active and keyboard focus; bounded, unbounded and Grafito hosts; each combination of normal, reduced transparency and forced colors) found no resolved-style difference in Chromium and Firefox 159 without the media feature resolving like Chromium. It is not a committed test. Grafito, unbounded Pulso hosts, the no-filter fallback and every other value are unchanged. This is an amendment, not a new snapshot: the identity above stays that of the approved version. Evidence: `packages/ui/src/test/glass-gate-form.test.ts`, `packages/ui/src/test/pulso-glass-gate.css.test.ts` and `BlogGrid.test.tsx`.
