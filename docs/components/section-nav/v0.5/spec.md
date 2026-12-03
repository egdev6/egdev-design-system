# SectionNav v0.5 — Pulso dock glass and type

- **Amends:** [SectionNav v0.4](../v0.4/spec.md), only the named dock presentation. Canonical component issue [#301](https://github.com/egdev6/egdev-design-system/issues/301) is retained.
- **Approval:** [Wave 2](../../../proposals/website-vi/pulso-parity-wave-2.md) and [T7 dock](../../../proposals/website-vi/t7-section-nav.md), [L18–L19](../../../../odd/tasks/pulso-parity.md#log). New expected-design capture hashes are pending.

- **Snapshot identity:** `version: v0.5`; `contentSHA256: 8177b3b3b10770fa90ce3b768d8418525628befe23654b77af6d8c8a848294db`; `visualHashes: Pending`; `approvalReference: L18 (approved delta), L19 (implementation)`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/301`; `latestPublishedComment: Pending`.
- **Hash definition:** SHA-256 of the UTF-8 payload from `## 1. Purpose and scope` through EOF, including its final LF.

## 1. Purpose and scope

Reuse the existing fixed SectionNav, Surface, Popover and ProgressBar for the Pulso reference dock. Do not introduce a second navigator or change Grafito.

## 2. Anatomy and composition

The pill Surface holds the named disclosure and separate native next link. The actual portalled PopoverContent paints the plain ordered index; its list element does not paint a second layer. The progress layer clips to the pill, independently of controls and focus.

## 3. Public API

No new prop, state, marker, export or registry convention. `activeId` remains `active-section-id`; `value` is host supplied. Disclosure props, callbacks, visible/named fallback, link and layout-only className contracts are unchanged.

## 4. Behavior

Only explicit disclosure opens the index. Hover and actual open state affect the pill paint, not navigation or focus ownership. Keep controlled/uncontrolled requests, the wrapped next destination, and the empty/unmatched paths unchanged. Let the existing ProgressBar clamp and display the supplied value.

## 5. Accessibility

Keep native names, order, Radix dismissal/focus restoration and the current-location underline. Preserve at least 44px dock hit targets and allow localized names to reflow without clipping focus. Progress stays decorative and hidden from assistive technology; hosts still supply equivalent text. A document-root capability is required for translucent fixed and portalled paint; use opaque/forced-colors fallbacks when required and no added motion.

## 6. Appearance

- Pill: .86 fill, 16px backdrop blur, red .22 rim and black elevation plus base glow. At hover/open use red .45 and active glow (P:622–623). Keep safe areas, opaque fallback and no decorative glow without qualification.
- Pill minimums: 52px and 46px at ≤520px, from the approved spacing arithmetic. Children fit the inner box after the rim and grow for wrapping (P:622,655). Name/number are display family, 800, 19px/22px and 18px respectively, both 16px compact. Name is uppercase white, number tabular neon, with .08em and .06em tracking. Separator is 1×18px red .45 (P:624–628,655).
- Index: separate .92 fill, red .22 rim and black shadow, no pill halo. Use 20px corners, 8px padding and a 230px minimum that can shrink in Radix availability and safe areas. Row labels retain case, body family 15px/600 and the current underline alongside red .12 (P:641–654).
- The existing 2px Pulso edge progress track and brand fill remain square-ended, clipped only in their decorative layer (P:639–640). No stylesheet or extra implementation module.

## 7. Acceptance

| ID | Promise | Check |
| --- | --- | --- |
| SN5-01 | Pill and actual portal have independently scoped glass and opaque/system fallbacks. | DOM state and candidate CSS assertions. |
| SN5-02 | Type and minimums match the scoped recipes; index stays plain, case-preserving and safe-area bounded. | Public parts and compact/long RTL stories; browser geometry pending. |
| SN5-03 | Progress, focus, wrapping next, dismissal and Grafito are preserved. | Existing SectionNav/Popover/ProgressBar regressions. |

Expected-design provenance: P/M in the approved proposals. Visual conformity: **Not evaluated**.
