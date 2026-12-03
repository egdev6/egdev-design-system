# Component contract — Closing v0.3: Pulso CTA composition

- **Version / status:** v0.3 implementation snapshot of the owner-approved [T7 Closing amendment](../../../proposals/website-vi/t7-closing.md), [S4/T14](../../../../odd/tasks/pulso-parity.md#tasks).
- **Approval / recovery:** [Pulso parity, L18 and L19](../../../../odd/tasks/pulso-parity.md#log) approve the bounded Pulso delta and waive separate plan approval. See the [implementation plan](implementation-plan.md). The [v0.1 contract](../v0.1/spec.md) and [v0.2 titleVariant amendment](../v0.2/amendment.md) otherwise remain in force.
- **Snapshot identity:** `version: v0.3`; `contentSHA256: c3d0ac962d5ab4afeefb8b6082badbbe01077c0bad1f70369aa501c554cfa94f`; `visualHashes: VIS-01/02 → Pending`; `approvalReference: odd/tasks/pulso-parity.md, L18 (T7 Closing delta) and L19 (plan waiver)`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/319`; `latestPublishedComment: Pending for v0.3`.
- **Hash definition:** SHA-256 of UTF-8 bytes from the exact `## 1. Purpose and scope` heading through EOF, with LF line endings and the final LF. The digest identifies this snapshot, not a hash quoted in the owner decision.

## 1. Purpose and scope

Reuse the passive Closing organism. The Pulso host supplies up to three named, independent actions with leading decorative icons and optional decorative media. Closing owns placement of copy, row and media, not CTA behavior, URLs, rendering adapters, register selection or choreography.

## 2. Anatomy and composition

Keep copy first in DOM, followed by decorative media when supplied. CTA children are rendered once and in the order supplied. Use existing Button with an explicit decorative `icon` and `iconPosition="start"`, including for a compatible `asChild` anchor. Closing neither inspects nor clones the children and does not change Button’s global default.

## 3. Public API

No prop, default or export changes. Retain the required `children` slot and existing `media`, title and rank inputs including `titleVariant`. `iconPosition` remains Button’s existing `icon-placement` [registry](../../../../skills/_shared/prop-naming.json) convention, not a Closing prop. No naming exception or registry usage is added; parent only refreshes existing Closing source-byte evidence.

## 4. Behavior

Keep the wrapping row. If the third control does not fit after the first two, it moves intact to another line without a fixed action-count breakpoint. With room, all three can sit on one line. The host chooses `labelWrap` only when label text itself must reflow. Preserve semantic order, native destinations, target/rel and child lifecycle, as well as the no-media single column.

## 5. Accessibility

Each supplied CTA is a named native control or anchor with decorative leading icon. DOM and Tab order match the supplied order; wrapping does not change either. Keep native activation and the host’s existing accessible scene and heading semantics. The host remains responsible for target size, focus, localization and decorative, non-focusable media.

## 6. Appearance

With media above 860px, retain the two tracks (1.25fr / 1fr) and use only `--gap-pulso-closing-grid` for their gap (P:431). Keep original stacked and no-media rules, including the narrow gap and ordering. The Pulso host supplies the Wave 1 usable width without double gutters (1200px at x=120 at the cited viewport); Closing adds no page gutter. The CTA row retains the existing flex-wrap, 12px gap and 32px top margin under Pulso spacing (P:137,435). The reference uses 48px controls with a 10px icon gap; compose the existing medium Button. Button paint belongs to Wave 2 and is unchanged here.

Static scoped CVA and existing per-part `cn()`; six component roles remain with colocated CSS assertions. **No stylesheet.** Grafito and unknown registers retain the existing gap and rendering. Closing’s original placement-only `className` contract remains.

### Expected-design visual reference

VIS-01: the three supplied CTAs with the split grid at the [proposal’s P/M reference conditions](../../../proposals/website-vi/t7-closing.md). VIS-02: compare the point where the third wraps and the 860px stacking boundary. No width for the actual localized actions or reference wrap breakpoint was measured. Captures/hashes are pending. Visual conformity: **Not evaluated**.

## 7. Acceptance criteria

| ID | Observable promise | Check |
| --- | --- | --- |
| CL3-01 | Three named leading-icon actions stay native, stable and in order; an unspecified icon side remains trailing. | Public composition and keyboard tests; `PulsoThreeActions`. |
| CL3-02 | The wide Pulso split grid alone gains the new gap, keeping the narrow gap and flex wrapping. | Public layout and production CSS tests; measure wrap and boundary with actual fonts/labels in a browser. |
| CL3-03 | Host owns its usable width; title, media and Grafito footprint remain unchanged. | Existing public tests and unscoped CSS; matched host/packaged comparison pending. |
