# TipCard v0.3 — Pulso poster amendment

## Authority and scope

- Base: [v0.2](../v0.2/spec.md), including the approved opaque caption and reflow documented in its [evidence](../v0.2/implementation-evidence.md).
- Approved paint-only delta: [#688](https://github.com/egdev6/egdev-design-system/issues/688), [T2 / S3, S4, S6](../../../../odd/tasks/pulso-glass-688.md#specs). [#688 log L2–L4](../../../../odd/tasks/pulso-glass-688.md#log) records implementation authority, approval of the poster shadow and its equivalent RGBA token. The [plan](implementation-plan.md) ships beside this spec under the L19 precedent.
- **Snapshot identity:** `version: v0.3`; `contentSHA256: 50f95964f09b14870fc23126a308c5eeaed09034ef9253a7fdc1da95f2cd1297`; `visualHashes: Pending`; `approvalReference: #688 log L2–L4 (scoped delta and token)`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/279`; `latestPublishedComment: Pending`.
- **Hash definition:** SHA-256 of UTF-8 bytes from the exact `## 1. Purpose and scope` heading through EOF, including its final LF.

## 1. Purpose and scope

Reuse the existing overlay poster in `@egdev/ui`. Match the near-black frame and single local caption scrim in Pulso. Do not change the default poster, legacy styles, generic Surface, PhotoFrame, Badge, Carousel, or any other register.

## 2. Anatomy and composition

The named article, its local clipped media stage, fixed 2:3 PhotoFrame and one caption remain. The article owns the rim and shadow. The stage keeps its geometry without a second rim or well shadow in Pulso. Keep the badge then title order and the in-flow overflow row for long copy. Apply the scrim only to the lower caption area; do not filter the artwork or dim the whole card. Its decorative fade is not a new DOM part or a pointer target. No direct Radix primitive is needed for this passive composition.

## 3. Public API

Preserve the [v0.2 API](../v0.2/spec.md#3-public-api), including `variant="overlay"`, the constant default, required title and media, crop and heading rank. No new prop, state, event, ref, export or public class. The [registry](../../../../skills/_shared/prop-naming.json) retains `visual-treatment`, `heading-title`, `heading-level`, `image-focal-point` and the TipCard `cover-badge` exception.

## 4. Behavior

Only overlay posters under the Pulso document root receive this finish; a descendant-only register does not select it. Omitted, explicit default and unrecognised values, as well as other registers, keep the current layout and paint. Failed media and long text retain the cover reservation. Reduced transparency or lack of color-mix support uses an opaque caption; forced colors use system paint and no shadow. The scrim covers only the lower poster area and does not sample the site backdrop. No blur or host certification is needed.

## 5. Accessibility

Preserve the article's heading-based name, image alternative, reading order and passivity. The rail owns keyboard focus. The visible badge remains solid neon with black text. Keep all caption text, including wrapped lines, on the full-strength part of the scrim. Target at least 4.5:1 ordinary-text contrast against white and failed media and during reflow.

## 6. Appearance

Use `--color-primitive-neutral-950` for the `#0A0A0A` frame and stage, `--color-alpha-red-22` for the frame's 1px rim, and the approved `--shadow-pulso-tip-poster` (`0 20px 50px 0 rgba(0, 0, 0, .6)`) for its sole decorative elevation. Omit the shadow in forced colors. The separate dock-list shadow is not used.

One local scrim combines a `linear-gradient(transparent, color-mix(in srgb, var(--color-primitive-black) 85%, transparent) 55%)` fade directly above the caption with the same full-strength paint underneath its contents. The fade is a `--space-10`-high pseudo-element that ends at the caption's top edge, with no overlapping alpha layers. This keeps every line on the dark paint without changing the existing overlap track, text padding or cover ratio. Unsupported mixing and reduced transparency use opaque near-black without a fade. Forced colors use Canvas and CanvasText.

Use static scoped CVA, `cn()` and the existing six source-file roles. **No stylesheet.** The colocated CSS test exercises public renders against the production CSS entry.

### Expected-design visual reference

VIS-01: [#688's poster comparison](https://github.com/egdev6/egdev-design-system/issues/688) and supplied `pulso.html` lines 259–262. The issue reports Chromium 1440 × 900 @2× crops. No new approved comparable capture; visual conformity: **Not evaluated**.

## 7. Acceptance criteria

| ID | Promise | Planned check |
| --- | --- | --- |
| TC3-01 (S3/S6) | Overlay alone uses the exact Pulso frame and decorative shadow; no other Surface usage changes. | Public render and production CSS checks, default and Grafito controls. |
| TC3-02 (S3/S6) | One caption-only fade with opaque/system fallback; 2:3 layout, wrap, passivity and readability survive. | Production CSS and browser geometry/contrast checks; English overlay story. |
| TC3-03 (S4/S6) | The category stays solid neon with black text; the register does not restyle other Badges. | Public render and packed CSS preservation. |

## Amendment (#698 S1, 4 December 2026)

Pulso glass no longer waits on `prefers-reduced-transparency`. The recipes were gated by `@media (not (prefers-reduced-transparency: reduce)) and (not (forced-colors: active))`, which is false in browsers without the feature (Firefox), so the opaque fallback always won there ([#698](https://github.com/egdev6/egdev-design-system/issues/698) item 1). It covers the overlay caption scrim (a custom property) and its fade, which have no bounded-backdrop gate, only their `color-mix()` support gate. Glass now applies by default inside the existing bound and support gates; `(prefers-reduced-transparency: reduce)` restores the plain near-black caption backing with no fade, `(forced-colors: active)` restores system paint, and both together keep system paint. Each override repeats the glass selector and variant chain, so it has the same specificity and is emitted later; one media list covers both preferences where the opaque and system values are the same. A scratch real-browser comparison (Chromium 159 and Firefox 159; rest, hover, active and keyboard focus; bounded, unbounded and Grafito hosts; each combination of normal, reduced transparency and forced colors) found no resolved-style difference in Chromium and Firefox 159 without the media feature resolving like Chromium. It is not a committed test. Grafito, unbounded Pulso hosts, the no-filter fallback and every other value are unchanged. This is an amendment, not a new snapshot: the identity above stays that of the approved version. Evidence: `packages/ui/src/test/glass-gate-form.test.ts`, `packages/ui/src/test/pulso-glass-gate.css.test.ts` and `TipCard.css.test.tsx`.

## Amendment (#708)

Approved on 5 December 2026 ([#708, L2](../../../../odd/tasks/followups-708-711.md#log)). Use `z-raised` for the overlay caption. It still resolves to 10 for the lift over media and stays below fixed chrome in the same stacking context. This changes neither the default caption nor the overlay's paint, layout or API.
