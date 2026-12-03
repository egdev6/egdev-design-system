# Component contract — PhotoFrame v0.7: Pulso caption and framed pose

- **Version / status:** v0.7 implementation snapshot of the owner-approved [T7 PhotoFrame amendment](../../../proposals/website-vi/t7-photo-frame.md), [S4/T14](../../../../odd/tasks/pulso-parity.md#tasks).
- **Approval / recovery:** [Pulso parity, L18 and L19](../../../../odd/tasks/pulso-parity.md#log) approve the scoped treatment and waive separate plan approval. See the [implementation plan](implementation-plan.md); [v0.6](../v0.6/spec.md) remains in force for other registers.
- **Snapshot identity:** `version: v0.7`; `contentSHA256: f1c4e3ef61e15deb3492003353489f73a91bc503ffe4616d6203101df5ad8fa2`; `visualHashes: VIS-01/02 → Pending`; `approvalReference: odd/tasks/pulso-parity.md, L18 (T7 PhotoFrame delta) and L19 (plan waiver)`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/95`; `latestPublishedComment: Pending for v0.7`.
- **Hash definition:** SHA-256 of UTF-8 bytes from the exact `## 1. Purpose and scope` heading through EOF, with LF line endings and the final LF. The digest identifies this snapshot, not a hash quoted in the owner decision.

## 1. Purpose and scope

Keep the passive PhotoFrame atom. Make a requested Pulso overlay caption legible on arbitrary image paint and let the existing framed treatment settle on fine-pointer hover. Reuse the current parts and reservation; do not extract a wrapper, add interaction or change About's level accented pose.

## 2. Anatomy and composition

Keep the native figure, existing Surface media with AspectRatio where reserved, native image and at most one final figcaption. The label keeps the same selectable text; an empty CSS pseudo-element supplies the diamond. There is no new part marker, wrapper, accessible text, click target or focus stop.

## 3. Public API

Use existing `captionPlacement="overlay"` (`image-caption-placement`) and `variant="framed"` (`visual-treatment`), as recorded in the [registry](../../../../skills/_shared/prop-naming.json). No changes to types, defaults, naming conventions, source props, ratio, fit, focal point, events or prop routing. The source hash alone changes for existing usages; parent refreshes it. The document register is not a React input.

## 4. Behavior

No caption for blank input; below by default, for unsupported requests, for `auto` and for ratios wider than 2:1. Keep overlay in flow: a bound on the overlap protects shallow/narrow reservations and long labels can extend below without clipping, truncating or covering the media. Moving the caption between treatments does not remount the image. Hover only transforms the framed media, and neither the figure's reservation nor the caption transforms with it.

## 5. Accessibility

Label and alternative text remain independent and in their existing reading order. Where alpha is available, a local .62 black matte places white text against no brighter than sRGB 96.9/255, giving about 6.20:1 at the worst white-image pixel. It covers the whole readable label, not just a stop in an image vignette. Retain the existing opaque Surface under reduced transparency or unavailable alpha and use Canvas/CanvasText in forced colors. The decorative marker conveys no meaning. Reduced motion keeps the media level without transitions; no new keyboard action is implied.

## 6. Appearance

| Pulso part | Treatment |
| --- | --- |
| Valid overlay caption | Existing uppercase display eyebrow, 8px square neon diamond rotated 45°, 10px gap. An 18px logical caption inset and one-line overlap budget leave a 16px block-end inset when space allows (P:161–164). Retain padding around text for the local matte and in-flow spillover when constrained. |
| Matte | `--color-bg-pulso-photo-caption` (.62 black) on the label only, without sheen, edge shadow or blur in the matte mode. Opaque Surface or system color fallback. |
| Framed media | `--tilt-max/3` at rest, `--tilt-max/4` at ≤860px. At fine-pointer hover settle level and scale by `--scale-pulso-photo-hover`, with the existing 300ms spring tokens and the no-preference motion guard (P:363–364,474–475,499,520–521). Default and accented stay level. |

No changes to image fit, host reservation or the layout-only `className` contract. Keep existing Surface calls and reset styles, with scoped static CVA for the new recipe. Keep the six roles and colocated CSS assertions. **No stylesheet.** Outside Pulso the existing opaque overlay and static framed pose resolve unchanged.

### Expected-design visual reference

VIS-01: bright/contained photo with a Pulso overlay caption, following the [About reference conditions](../../../proposals/website-vi/t7-photo-frame.md); the matte is an intentional contrast difference. VIS-02: Live framed photo at rest and hovered, on either side of 860px and with reduced motion. Matched captures and visual hashes are pending. Visual conformity: **Not evaluated**.

## 7. Acceptance criteria

| ID | Observable promise | Check |
| --- | --- | --- |
| PF7-01 | Native image, caption and safe fallback remain; a valid Pulso overlay gains the non-semantic marker and matte. | Public render/rerender and production CSS; browser geometry and light/dark/failure contrast to measure. |
| PF7-02 | Framed-only pose, level caption, bounded hover and reduced-motion behavior; legacy/Grafito pose unchanged. | Public variant tests and emitted motion guards; framed story plus matched computed/browser bounds pending. |
| PF7-03 | Long labels remain visible with no new semantics or public API. | Existing fit, ratio, native image and fallback tests; matched long/RTL and zoom checks pending. |
