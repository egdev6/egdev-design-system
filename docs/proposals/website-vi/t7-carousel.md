# T7 — Carousel: Pulso tips rail

**Draft amendment, not a new spec version** · [Approval batch](README.md) · [#617](https://github.com/egdev6/egdev-design-system/issues/617). `P` and `M` use the [batch evidence key](README.md#evidence). No visual adoption is claimed.

## Current contract and reversal

[Carousel v0.5](../../components/carousel/v0.5/spec.md#1-purpose-and-scope) was approved with its plan ([L14](../../../odd/tasks/website-backlog-v2.md#log)). It promises host-track-based sizing, a centered, full-brightness set of neighbors and no dimming, coverflow or hover zoom. **Reverse the host-track-only sizing and undimmed neighbors promises for the Pulso rail.** Do not reopen controlled acceptance, no autoplay/looping, read-only slide contents, no cloning, or the `full-width` layout's suppression of emphasis. This stays the exported Carousel molecule: the [track CVA](../../../packages/ui/src/molecules/carousel/types.ts), [hook](../../../packages/ui/src/molecules/carousel/useCarousel.ts) and [header/track/progress JSX](../../../packages/ui/src/molecules/carousel/Carousel.tsx) already own the scrollport, snap, center calculation and controls. App-only overrides cannot safely reach those parts; no new component or scroll engine.

## Target and proposed class delta

| Reference | Proposed behavior |
| --- | --- |
| The tips header and progress are in wrapped rows, the rail is their unwrapped sibling (P:43,983–995,1006–1008). The centered snap track uses `calc(50% - var(--tw) / 2)` inline end space, `28px` gap and `28px 40px` block-start/end padding (P:254). | In Pulso, mount `trackLayout="rail"` in the full available section width, not inside the column. Constrain its header/progress to the shared usable row; the track alone bleeds to the section edges. Use existing symmetric end-space logic with the new basis, not negative viewport margins that cause document overflow. |
| Base poster width `clamp(180px, calc((100svh - 400px) / 1.5), 280px)` (P:254); at ≤700px `min(240px, 70vw)` and `18px` gap (P:268); at ≥961px `clamp(150px, calc((100svh - 560px) / 1.5), 280px)` and `20px / 28px` block padding (P:584–596). Reserved poster ratio `2 / 3` (P:259). | Static, responsive rail basis in `types.ts`, capped at the available track size for narrow embedding; retain native scroll/snap. Desktop reference computes `226.67 × 340px` before box rounding at 1440×900, consistent with the settled `226.656 × 339.984px` (M:1258,1274–1275). Preserve host-supplied poster contents. |
| Edge mask fades to full coverage at `12%` through `88%` (P:254). P normalizes center offset by poster width + `28px`, clamps signed distance to ±2.5 and absolute distance `a` to 1.6 (P:1291–1294). Image brightness is `1 − .35a` (minimum .44); whole-poster opacity is `1 − .45a` (minimum .28). The authored 3D adds `-120px × a` depth, `-14deg × d` Y rotation, `1 − .1a` scale and `1400px` perspective (P:253,258–260). | On the existing `variant="current-emphasis"` Pulso rail, keep the accepted poster clear and dim the sides with the **image** brightness formula. Reuse existing center math; apply the fade to decorative poster paint, not text, focus or the whole slide. The finite distance may be represented as non-public data for static CSS, not inline appearance; a fallback can use the settled neighbor brightness `.65` at `a=1`. No new coverflow/hover zoom in this amendment. Whole-slide opacity can put white text at about **2.27:1** over black at `.28`; do not adopt it. |
| The source removes dimming/transforms for reduced motion (P:269); current-slide paint and focus differ (P:257,264). | Keep unmasked focus and the existing accepted-slide border/indicator. No mask/dim for reduced-motion or forced-colors users, for a focused/current slide, or where the fade would mask readable content. Leave arbitrary non-poster slides undimmed; coordinate only the existing TipCard poster paint, not caption/Badge semantics. |

Keep `trackLayout="rail"` (`carousel-track-layout`), `variant="current-emphasis"` (`visual-treatment`) and `actions` (`trailing-actions`) under the [registry](../../../skills/_shared/prop-naming.json). No new props, part override, state classes or stylesheet. Keep native controls and bounded roving focus; apply paint using accepted state and internal presentation data only. Host layout is described in the [Think disposition](t7-think-zone.md).

| Proposed scoped token | Exact value | Gate |
| --- | --- | --- |
| `--size-pulso-rail-poster` | `clamp(180px, calc((100svh - 400px) / 1.5), 280px)` (P:254) | needs owner confirmation |
| `--size-pulso-rail-poster-compact` | `min(240px, 70vw)` (P:268) | needs owner confirmation |
| `--size-pulso-rail-poster-desktop` | `clamp(150px, calc((100svh - 560px) / 1.5), 280px)` (P:596) | needs owner confirmation |
| `--mask-pulso-rail-edge` | `linear-gradient(90deg, transparent, #000 12%, #000 88%, transparent)` (P:254; use the existing black token for the opaque stops) | needs owner confirmation |
| `--number-pulso-rail-dim-strength` | `.35` (P:260) | needs owner confirmation |

**Grafito / unavailable evidence.** Grafito, unknown register and other layouts retain v0.5 widths, scrollbar policy, brightness and geometry. Exact side-posture/opacity in the old DS comparison is **undeterminable**: the non-current selector did not match (M:1280–1308). The live updated site footprint and 3D visual equivalence are not claimed.

## Planned acceptance

- Browser with built CSS: measure rail edges vs constrained header/progress, centered first/middle/last and sole slide, poster basis/ratio, padding and no body overflow. Check the two sourced media boundaries, short/tall viewports, narrow embedding, RTL and zoom. Measure at M:3 conditions as well as an actually narrow viewport.
- Unit/regression: keep accepted identity, existing arrow and action order, keyboard/pointer/drag, controlled rejection, changes in items, absent action, empty and unwrapped/terminal cases in `Carousel.test.tsx`. Focus and screen-reader status still describe the accepted slide.
- Compare decorative brightness and label/focus visibility in normal, reduced-motion and forced-colors modes and the unchanged Grafito fixture. Recheck the packed native consumer and request a matched rail capture with TipCard. Visual conformity: **Not evaluated**.
