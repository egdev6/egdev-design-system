# Component contract — Carousel v0.7: optional rail edge treatment and coverflow

- **Version / status:** v0.7 implementation snapshot for [#731](https://github.com/egdev6/egdev-design-system/issues/731); amends [v0.6](../v0.6/spec.md) only as described below.
- **Approval / recovery:** [S1–S5, T1/T1b and L1–L4](../../../../odd/tasks/carousel-rail-731.md#log) record the request, the owner-approved coverflow and numerical exception, and the release hold. This is the local snapshot of that scope, not a published comment or separate approval of naming conventions or visual assets. See the [implementation plan](implementation-plan.md) and [evidence](implementation-evidence.md).
- **Snapshot identity:** `version: v0.7`; `contentSHA256: 25a4d73c7b6d966bb118bf4a778b0f7a43009637d5cb529675a62f116a25e14e`; `visualHashes: VIS-01/02 → Pending`; `approvalReference: odd/tasks/carousel-rail-731.md, L1–L4 (behavior and exception; saved snapshot approval pending)`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/80`; `latestPublishedComment: Pending for v0.7`.
- **Hash definition:** SHA-256 of UTF-8 bytes from the exact `## 1. Purpose and scope` heading through EOF, with LF line endings and the final LF.

## 1. Purpose and scope

Extend the [exported Carousel molecule](../../../../packages/ui/src/index.ts) with three independent presentation flags for the existing native rail. Reuse its scrollport, slide groups and controls: the placement-only root `className` cannot reach the scrollport, and an external carousel or custom gesture stack would duplicate selection and accessibility. Consumers still own the posters and their content. No autoplay, links or controls inside slides, cloning, new scrolling mode, or change to the `default` or `full-width` layout.

## 2. Anatomy and composition

The existing named group contains the header (label, counter, previous/next IconButtons and optional action), native snap scrollport with ordered slide groups, ProgressBar, instructions and status. Edge presentation does not add roles, tab stops or data markers. When coverflow is enabled, a presentation-only shell surrounds the scrollport; each slide group keeps its stable snap and focus box and gets a single inner poster wrapper. The optional mask belongs to that outer shell when coverflow is enabled and to the scrollport otherwise. Header, progress and controls never enter either mask. Keep `eg-carousel`, the existing `aria-controls` relationship, and the native model; there is no Radix Carousel primitive or new public part API.

## 3. Public API

| Prop | Type | Default | Scope and effect |
| --- | --- | --- | --- |
| `fadeEdges` | `boolean`, optional | `false` | Fade both horizontal viewport edges on the rail, in either register. |
| `hideScrollbar` | `boolean`, optional | `false` | Visually hide the rail's native scrollbar, not the scroll container. This amends v0.5/v0.6's policy of retaining the platform scrollbar on a rail only when enabled. |
| `coverflow` | `boolean`, optional | `false` | Add scroll-linked 3D presentation to neighboring rail posters in either register. Independent of `variant`. |

Only `trackLayout="rail"` uses the flags. Other layouts accept and ignore them; `full-width` still hides its scrollbar as part of its own layout, even with `hideScrollbar={false}`. No flag is forwarded as a DOM attribute. Omitting all flags produces the same markup as before. `trackLayout`, `variant`, native prop forwarding, root placement-only `className`, public exports and absence of refs/`asChild` are unchanged.

[Canonical registry](../../../../skills/_shared/prop-naming.json) and [generated view](../../../prop-naming.md) checked by name, aliases and meaning. `trackLayout` keeps `carousel-track-layout` and `variant` keeps `visual-treatment`. None of `layer-opacity`, `visual-treatment`, `container-edge-placement` or the existing `hide*` conventions denotes these independent behaviors. Propose `scroll-track-edge-fade` → `fadeEdges`, `native-scrollbar-visibility` → `hideScrollbar` and `scroll-track-coverflow` → `coverflow`, each an optional Carousel boolean. [Exact rows and source revisions](implementation-evidence.md#registry-handoff-t2) are for T2; global naming approval and registry edits are separate.

## 4. Behavior

- The accepted identity still drives counter, progress, roving focus and status. Controls, keys, native scroll and mouse drag use the same snap boxes, geometry and controlled acceptance as v0.6. A presentation flag or a new coverflow frame never requests a selection. The scroll area retains native overflow and snap even when the scrollbar is not drawn.
- Start at the accepted identity, including a supplied middle `defaultValue`. Server output and initial client markup give every coverflow slide zero offsets. After positioning, a single pending animation frame coalesces scroll, resize/resize-observer and commit updates. Measure the untransformed slide boxes relative to the visible track center; use adjacent centers for the actual pitch (card width plus the applied gap, including responsive/register changes), and the box width for a single slide. Read all boxes before writing; no per-frame React state, CSS transition, or scroll command. Use physical left/right signs in LTR and RTL.
- Finite signed distance in pitches becomes `--eg-rail-d` clamped to `[-2.5, 2.5]` and `--eg-rail-ad = min(1.6, abs(d))`. Invalid or unmeasurable geometry and sub-half-pixel centering drift use zero. Turning coverflow off or unmounting cancels any queued frame. Enabling or disabling coverflow changes the presentation subtree, not the accepted identity; consumers cannot rely on descendants retaining DOM identity across that switch.

## 5. Accessibility

Keep the named read-only slide groups, Tab order, previous/next names and disabled states, Arrow/Home/End navigation, accepted-state focus repair and polite status. The visible counter remains even when the native scrollbar is hidden. Native wheel, touch and mouse input are not replaced; projected posters do not acquire a click-to-select action.

Clear the edge mask while the viewport contains focus, on `prefers-reduced-transparency: reduce`, and on `forced-colors: active`. No snap padding changes are needed: the existing keyboard path centers the accepted focus box and the mask cannot attenuate it. Both accepted and focused posters are flat and fully opaque even during movement; their existing visible focus indicator and current-emphasis frame stay on the untransformed group. In forced colors or reduced motion the entire coverflow is flat, unfiltered and fully opaque; keep the existing system outline. The edge mask is static, not a motion effect.

Opt-in peripheral content can be attenuated at rest: center the poster to read it at full strength, and leave the options off where information must be legible simultaneously on every partially visible poster. The mask and coverflow never hide content from the accessibility tree.

## 6. Appearance

- **Edge fade (S1):** a static horizontal alpha mask equivalent to `linear-gradient(90deg, transparent, #000 12%, #000 88%, transparent)`: the middle 76% is fully opaque. Use `--mask-pulso-rail-edge` where present and the same profile with `--color-primitive-black` for the opaque stops elsewhere. The gradient contributes coverage, not color or an overlay, Surface, or Material finish. No token change, authored stylesheet, layout offset, or register gating is needed. The mask does not set scrollbar policy.
- **Scrollbar (S2):** reuse the full-width track's static `scrollbar-width: none` and `::-webkit-scrollbar { display: none }` utilities on the scrollport. Do not replace `overflow-x: auto` or touch its snap and bookends.
- **Coverflow (S4):** the scrollport owns `perspective: 1400px` with its origin at the visible viewport center. The untransformed slide and the projected poster use `transform-style: preserve-3d`; no grouping property on the slide between perspective and poster flattens it. The optional mask is outside that 3D path. On inactive, unfocused posters only, the inner wrapper uses `translateZ(calc(ad * -120px)) rotateY(calc(d * -14deg)) scale(calc(1 - ad * .1))`, `opacity: calc(1 - ad * .45)`, and `brightness(calc(1 - ad * .35))` on descendant images. Hide backfaces without disabling pointer events. Give the current/focused group local stacking priority (`z-1`); the current-emphasis frame continues to follow the accepted group.
- **Limited exception (S5):** only the two validated unitless coverflow numbers go inline on the slide group. The approved constants above are 3D projection/compositing parameters, not spacing or new Material paint. All geometry and compositing declarations are static CVA utilities composed with `cn()`. Coverflow replaces v0.6's Pulso-only decorative backing dimming rather than stacking with it; it does not change TipCard's own paint. Without coverflow, the original v0.6 dimming and frame are unchanged.
- Keep the six roles (`types.ts`, hook, JSX, tests, stories, barrel), with the existing colocated production CSS checks. **No stylesheet**, public part-class override, other inline appearance, dependency or token change.

### Expected-design visual reference

| ID | Scenario and source | Status |
| --- | --- | --- |
| VIS-01 | #731's `pulso.html` tips rail (P:254,258–260,1291–1294 in the [reference notes](../../../proposals/website-vi/t7-carousel.md)); Pulso, wide track, accepted middle TipCard with all three opt-ins. | Source comparison/approved capture pending. |
| VIS-02 | Narrow first/last positions and keyboard focus; compare Grafito and Pulso, with separate forced colors, reduced motion and reduced transparency cases. | Approved capture pending. |

Use the [capture guide](../../../design/README.md) to record viewport, DPR, browser/version, fonts, register, crop and preferences against the expected design. Smoke observations with synthetic posters do not establish matched visual conformity: **Not evaluated**.

## 7. Acceptance criteria

| ID | Observable promise | Check |
| --- | --- | --- |
| CR7-01 (S1) | Exact two-edge alpha profile outside focus/preference fallbacks, only on the rail viewport or its outer coverflow shell. | Public classes/DOM, production stylesheet, Chromium and `PosterRailWithFade` / `PulsoPosterRailWithFade`. |
| CR7-02 (S2) | Both native scrollbar hiding forms on the scrollport only. Controls and native scroll still move accepted identity, focus and progress. | Public navigation and native settlement, production stylesheet, Chromium. |
| CR7-03 (S3) | Each flag is independent and off by default; non-rail markup and the prior full-width scrollbar policy are unchanged. | Public markup comparisons and original layout suite. |
| CR7-04 (S4) | True, centered perspective and specified poster treatment; full-strength current/focused poster with frame, no double dimming, flat in forced colors/reduced motion. | `PulsoPosterRailWithCoverflow`, public focus/structure, production CSS and projection smoke in both registers. |
| CR7-05 (S5) | Only two validated, clamped values on rail coverflow slides, with zero SSR values and coalesced, cancellable updates from native geometry. | Public SSR/DOM, LTR/RTL, responsive pitch, invalid measurement and lifecycle tests. |

Observed results and pending integration are in the [implementation evidence](implementation-evidence.md).
