# T7 — PhotoFrame: caption diamond and framed tilt

**Draft amendment, not a new spec version** · [Approval batch](README.md) · [#614](https://github.com/egdev6/egdev-design-system/issues/614). `P` and `M` use the [batch evidence key](README.md#evidence).

## Current contract and reversal

[PhotoFrame v0.6](../../components/photo-frame/v0.6/spec.md) was approved in [L14](../../../odd/tasks/website-backlog-v2.md#log). It uses a solid caption plate for a valid `captionPlacement="overlay"`, keeps the caption level, keeps `accented` level, and limits `framed` to a static lean without hover/press animation. Reopen the fixed opaque overlay backing and static-only pose in Pulso, not crop, ratio, image events, native semantics or the unframed default. This is the existing [exported atom's media and caption recipes](../../../packages/ui/src/atoms/photo-frame/types.ts); [the hook](../../../packages/ui/src/atoms/photo-frame/usePhotoFrame.ts) already handles valid overlay versus safe below placement. No app reimplementation of the figure/caption, and no new wrapper component.

## Reference and proposal

- **Caption:** In the Pulso overlay, add the decorative red **diamond**, not a circle: source calls for an `8 × 8px` neon square rotated `45deg`, `10px` gap, `18px` logical inline insets and `16px` block-end offset. Label is Barlow Condensed, uppercase white, `14px`/700 with `.12em` tracking (P:9,20,161–164; M:1235,1243–1247). Reuse Wave 1's eyebrow token, spacing and neon color. Make the dot a CSS decoration with no accessible text; keep the native, selectable, single caption and its safe flow/reflow.
- **Caption backing:** The source has a transparent label over an image vignette and lower black fade, with a `.62` fade end stop (P:161–164; M:1236,1250). Exact worst underlying paint is **undeterminable** for all images, crops and long captions. Recommend a local neutral matte at the source's `.62` black strength behind the full readable label, with no second tonal bevel or blur. Using that strength everywhere under text (not just at the gradient stop) is an intentional accessibility difference: over white it gives sRGB `(96.9,96.9,96.9)`, `L=.119280`, white contrast `1.05/.169280 = 6.20:1`. Use the existing opaque Surface plate without effects when transparency is reduced/unavailable, system ink/Canvas in forced colors, and keep below placement for `auto`, unsupported ratios, or when caption content cannot fit safely. This is a photo-caption recipe, not Wave 2 glass.
- **`variant="framed"` only:** Source Live setup is a `4:3` frame at `+2deg` rest, `+1.5deg` at ≤860px, then `0deg` and `scale(1.01)` on fine-pointer hover (`300ms` spring; P:19,363–364,474–475,499,520–521,1103–1105). The actual component already uses `--tilt-max/3` at rest; use `--tilt-max/4` compact and scope the hover settle to the media part, with no focus/click behavior, no transform or transition under reduced motion, scaled bounds that do not clip nearby content, and the caption kept level. Geometry of this visual pose must not change the reserved layout/crop. Keep About's `accented` and default frames level.

Use the existing `captionPlacement="overlay"` (`image-caption-placement`) and `variant="framed"` (`visual-treatment`) in the [registry](../../../skills/_shared/prop-naming.json), per-part static CVA and `cn()`. No `captionDot`, `tilt`, new variant, new public marker or stylesheet. Keep ratios, fitting and focal-point API, image/caption order, alt, and blank/no-caption and unsupported-ratio behavior. The 4:3 sample is a host ratio, not a new default. If an About composition currently uses `auto`, the host must supply a suitable reserved ratio to request a caption on the photo; do not disable the `auto` safety rule.

| Proposed scoped token | Exact value | Gate |
| --- | --- | --- |
| `--color-bg-pulso-photo-caption` | `rgba(0, 0, 0, .62)` (P:161 end-stop strength, proposed as bounded local matte) | needs owner confirmation |
| `--scale-pulso-photo-hover` | `1.01` (P:364,475) | needs owner confirmation |

**Grafito / unavailable evidence.** Grafito and unknown register keep the current overlay plate and static framed pose. M:1170–1252 measures the About caption, not the Live tilt or pseudo-element box. Rendered hover angles/footprint and all-image parity of the exact source gradients are **undeterminable** from those measurements. The P angles and marker geometry are authored target values, not measurements.

## Planned acceptance

- In `PhotoFrame.test.tsx`, check one native figure/caption, original alt, correct blank/unsupported-ratio fallback, and unchanged image/load behavior on re-render. Preserve default and `accented` variants and Grafito output.
- Browser: compare actual overlay insets and diamond, the local matte contrast on white/dark, failed and contained/letterboxed images, and long/RTL/zoom wrapping and safe flow. Compare framed rest/hover on both sides of the sourced breakpoint, no movement with reduced motion, and opaque/forced-colors fallbacks. Measure actual clip/bounds and verify no new tab stop. Request About and Live visual crops independently. Visual conformity: **Not evaluated**.
