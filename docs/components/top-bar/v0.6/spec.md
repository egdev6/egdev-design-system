# TopBar v0.6 — Pulso scrolled glass

- **Amends:** [TopBar v0.5](../v0.5/spec.md), only the painted header. Canonical [#292](https://github.com/egdev6/egdev-design-system/issues/292).
- **Approval:** [Wave 2](../../../proposals/website-vi/pulso-parity-wave-2.md) and [L18](../../../../odd/tasks/pulso-parity.md#log); L19 records the implementation process. No new approved visual hash or published snapshot.

- **Snapshot identity:** `version: v0.6`; `contentSHA256: 10cf87db24c6f7f06f15a152b4d815cf401782c1990fac5a90991ad6bc2ee59f`; `visualHashes: Pending`; `approvalReference: L18 (approved delta), L19 (implementation)`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/292`; `latestPublishedComment: Pending`.
- **Hash definition:** SHA-256 of the UTF-8 payload from `## 1. Purpose and scope` through EOF, including its final LF.

## 1. Purpose and scope

Reuse the existing fixed header and replace its Pulso glass finish, not layout, width, routing or mobile navigation.

## 2. Anatomy and composition

The existing header owns its bottom line and paint. The row, navigation, part slots and portalled Dialog sheet retain their roles and separation.

## 3. Public API

No new or changed own props. Retain the prior naming entries for `initialBackground`, `contentWidth` and mobile navigation, and the same native state, children and layout-only merged className. Only the root backdrop capability can authorize fixed translucency.

## 4. Behavior

Explicit state still wins; the existing scroll threshold and reset still select glass when applicable. Explicit solid initial backing is retained. For a transparent unscrolled or explicitly transparent header with search/navigation, an uncertified root gets the accessible solid backing without changing `data-state`. No local assertion grants fixed glass.

## 5. Accessibility

Keep the existing navigation and sheet keyboard/focus behavior. Without a certified root or usable filter, or with reduced transparency, the glass state is opaque and filter-free. Forced colors use system paint with visible navigation focus and a non-color current cue.

## 6. Appearance

For certified resolved glass, use .55 near-black, 16px blur plus 140% saturation, a bottom-only .22 red line and no sheen, bevel or shadow (P:90–91, M:1022–1026). Otherwise, use opaque near-black with the same decorative line. Do not recolor the mobile sheet or shared overlays. Non-Pulso keeps v0.5 paint. No stylesheet or extra implementation module.

## 7. Acceptance

| ID | Promise | Check |
| --- | --- | --- |
| TB6-01 | Resolved glass attaches only the new recipe, with independent support and preference guards. | Public header DOM and CSS emission review. |
| TB6-02 | Unqualified transparent search/navigation remains readable; solid/no-control choices and explicit state are preserved. | Public fixtures; light/dark and certified stories. |
| TB6-03 | Existing geometry, focus, scrolled state, sheet and Grafito paint stay in place. | TopBar and Dialog tests; independent browser check pending. |

Expected-design provenance: P/M in the approved proposal. Visual conformity: **Not evaluated**.
