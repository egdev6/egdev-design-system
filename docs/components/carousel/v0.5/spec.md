# Component contract — Carousel v0.5: multi-poster rail and header action

Status: Approved by the owner on 2026-11-30 (spec and implementation plan, odd/tasks/website-backlog-v2.md, L14).

- **Amends:** [v0.4](../v0.4/spec.md) and its [approval, OQ-6](../v0.4/approval.md#resolved-decisions). [#617](https://github.com/egdev6/egdev-design-system/issues/617) is the follow-up to [#557](https://github.com/egdev6/egdev-design-system/issues/557), not a duplicate. All promises outside the deltas below stay in force.
- **Approval / recovery:** Cataloging, exact spec and visual adoption pending. [Website backlog v2, T7, S1–S5](../../../../odd/tasks/website-backlog-v2.md#specs). The [companion plan](implementation-plan.md) is conditional, not the next gate already passed.
- **Snapshot identity:** `version: v0.5`; `contentSHA256: 1fb9f358607425ffb16901cc191666e46e59ef5ced296f5daaa0ceff08c00ac5`; `visualHashes: Pending`; `approvalReference: Pending`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/80`; `latestPublishedComment: Pending for v0.5`.
- **Hash definition:** SHA-256 of UTF-8 bytes from the exact `## 1. Purpose and scope` heading through EOF, with LF line endings and the final LF; metadata above it is excluded.

## 1. Purpose and scope

**Outcome.** A manually navigated read-only poster rail that fits several 2:3 posters in a wide host, centers the accepted poster, emphasizes it without moving or dimming its neighbors, and can place one supplied action in the header. The host owns the poster content, localizes the collection and action labels, and supplies its destination. No Pulso copy, imagery, URL or layout constants are baked into Carousel.

**Cataloging draft — extend the existing variant/layout and compose an action.** [Public UI barrel](../../../../packages/ui/src/index.ts) and [Carousel barrel](../../../../packages/ui/src/molecules/carousel/index.ts) export Carousel and its types. [CarouselProps](../../../../packages/ui/src/molecules/carousel/types.ts) and [the hook](../../../../packages/ui/src/molecules/carousel/useCarousel.ts) show two single-slide-width tracks and one accepted `aria-current` slide. Reuse the existing `current-emphasis` treatment, but neither layout allows at-rest neighbors. External composition can supply a Link and passive TipCards but cannot configure the internal snap track or put the action in the header without duplicating it. This stays a **molecule** in `@egdev/ui`: it coordinates one collection and its controls, not a page section. Nothing merits extraction or a new export; TipsSlider remains a composition.

**Changed promises.** Reopen OQ-6 and v0.4's start/end padding-below-gap rule **only** for `rail`. Extend the allowed layout combination for R1 to include `rail`. Add the optional header slot; the old header remains the default. Do not reopen the `full-width` suppression of emphasis, read-only slide policy, no coverflow/3D/hover zoom, no autoplay/looping, or legacy TipsSlider migration. [#618](https://github.com/egdev6/egdev-design-system/issues/618) follows this work, not the reverse.

## 2. Anatomy and composition

| Part | Semantics and responsibility |
| --- | --- |
| Root and header | Existing named `div` group and visible label, counter and previous/next IconButtons. Optional trailing sibling slot after the controls; independent of the scrollport. |
| Header action | One supplied named Link or Button; no cloning, trigger wrapper, fixed copy, or Carousel-owned action handler. The element keeps its native behavior. |
| Track and slides | Existing horizontal snap scrollport and ordered named slide groups. `rail` reserves end space to center real slides, not copies or extra slide roles. Read-only content such as TipCard fills the slide width for a flush frame. |
| Progress, instructions and status | Existing ProgressBar and VisuallyHidden semantics. They follow the accepted slide, not the set of exposed neighbors. |

**Radix:** No matching Carousel primitive; keep the approved native-scroll and bounded keyboard model. Composed atoms keep their own implementations. No new Radix package, root ref, `asChild`, or public part API. Preserve `eg-carousel` and existing composed markers; no state mirror or added legacy selectors.

## 3. Public API

| Prop | Proposed type | Default or rule |
| --- | --- | --- |
| `trackLayout` (changed) | `'default' \| 'full-width' \| 'rail'` | Constant `default`. `rail` is an opt-in centered multi-item track with the platform scrollbar policy of the default track. |
| `variant` (combination extended) | `'default' \| 'current-emphasis'` | Constant `default`. `current-emphasis` applies to `default` and `rail`. It still silently resolves to plain on `full-width`. |
| `actions` (new to Carousel) | `ReactElement \| null \| false`, optional | One supplied named Link or Button in the header; absent, `null` or `false` yields no slot wrapper. The consumer must not use a fragment to supply multiple actions; Carousel does not inspect or clone the element. Available with every layout, including an empty rail. |

**Naming lookup.** [Registry](../../../../skills/_shared/prop-naming.json), [generated view](../../../prop-naming.md), and [workflow](../../../../skills/_shared/component-contract.md#prop-naming-registry) checked by meaning, name and aliases. `actions` reuses approved `trailing-actions` as a single-element usage; do not invent a competing `headerAction` or reuse PageHeader's scoped `leadingAction` exception. `trackLayout` reuses `carousel-track-layout`. Its approved use text enumerates the two old modes: recommend renewing the convention approval with this `whenToUse`: “Choose a padded default track, a full-width track with a visually hidden scrollbar, or a centered multi-item rail, while retaining native scrolling.” No new ID. `variant` keeps `visual-treatment`; it is paint, not geometry, and `highlighted` is not a current-slide selector. Proposed types above belong only to Carousel. Reviewed source: `{ path: "packages/ui/src/molecules/carousel/types.ts", symbol: "CarouselProps", revision: "sha256:b5d8a17ca366b1f34f28e8f92f21277728ee123bbda84af6d8314857863a1a9e" }`. The slot does not exist in that source yet. Confirm the mappings with the owner; re-review and hash the final source before updating usages.

Native `div` forwarding, protected names/instructions, root width/margin/placement-only `className` and public exports stay unchanged. Do not forward the three own props as DOM attributes. Controlled and uncontrolled selection keep `value`/`defaultValue`/`onValueChange` and their existing initialization and fallback. No inferred React-version compatibility.

## 4. Behavior

| Condition | Expected outcome |
| --- | --- |
| Wide host, settled interior item | At 960 CSS px of **track** width with one item on each side, show at least three complete posters including the centered current poster. Larger hosts can reveal additional neighbors; do not stretch one poster to fill the row. |
| Narrow host, settled | At a representative 320 CSS px **track** width, fit the current poster and show a neighbor peek when one exists. Preserve reachable scroll, all copy, and no page-level overflow under reflow. The viewport clips non-current slides intentionally; it never hides them from assistive technologies. |
| First / last; single / empty / invalid | Center first and last without wrapping or clones; space at a missing neighbor is expected. Center a sole item without phantom navigation; preserve disabled boundaries, safe empty state and localized messaging. Keep an explicitly supplied header action available. |
| Native scroll, swipe, drag, controls or slide keys | Existing bounded requests. Exactly one current identity drives counter, progress, focus eligibility, status and paint. Mid-gesture nearest position does not commit or glow; on settlement, a controlled request still requires acceptance. Rejection realigns without another request. |
| Resize, reorder, item removal or layout switch | Retain valid accepted identity or follow existing fallback. Use the existing absolute, tolerance-guarded realignment and focus repair; geometry-only changes do not announce or emit a navigation request. |
| Header action activation / removal | Only the supplied native activation runs. No slide request, selection change or live announcement. Insertion must not remount the controls; if the action disappears or disables, its focus lifecycle belongs to its consumer. |

## 5. Accessibility

Keep named groups, position and instructions, the single `aria-current` slide tab stop, and native previous/next names and disabled boundaries. LTR/RTL arrows, Home and End act only from a slide; Tab/Shift+Tab follow DOM order (enabled previous/next, supplied action, current slide). Any disabled-button focus repair/fallback must target Carousel-owned controls or the existing slide/root, never the supplied action. No new landmark, live message or link inside slides. The visible position counter, not hue or glow alone, identifies progress.

Check fully visible keyboard focus against the current frame and clipped scrollport edges, including a distinct forced-colors focus cue when shadows are suppressed. Maintain the existing control gap and touch targets; the consumer supplies a named action with the required touch target, no nested controls, and controls its external-link semantics. No new keyboard model, motion in reduced motion, or claimed browser/AT result.

## 6. Appearance

| Axis | Rule |
| --- | --- |
| `default` / `full-width` | Same actual insets, gap, basis, scrollbar and focus as v0.4. Only explicit `actions` changes the header. |
| `rail` | Equal-width centered-snap slides, token-backed gap and symmetric end space; size from the available track, not from JS, viewport pixels or individual child width. Rail content may wrap/grow vertically; neither card nor focus is cropped to impose a fixed height. |
| `current-emphasis` on `rail` | Reuse R1's transparent reserved frame and existing `--color-border-brand`, `--shadow-glow-base` and `--radius-xl`. Style only `aria-current="true"`; `--shadow-focus` wins. Same size and full brightness for neighbors, no extra elevated wrapper or signature halo. The transition is paint-only and removed for reduced motion. |

**Material / register.** The wrapper is structural apart from the bounded extension of [R1](../v0.4/spec.md#6-appearance); poster content owns Surface paint. Use existing spacing/focus tokens and static CVA literals in `types.ts` with per-part `cn()`. #608's [document register](../../../proposals/website-iv/608-web-register.md) and [#612's type/row scale](../../../proposals/website-v/612-web-type-scale.md) are host decisions; test the rail in both Pulso and Grafito. Do not use `--color-surface-pulso-card` to paint the track or increase R1 to `--shadow-pulso-glow`. No new token or dependency; no inline geometry, interpolated classes, invented breakpoint token or consumer part override. Recognized root placement utilities merge last; not a paint override or general cascade promise.

**Files.** Keep the six roles: `types.ts` (props/CVA); `useCarousel.ts` (layout resolution and owned focus); `Carousel.tsx` (slot JSX); `Carousel.test.tsx` and `Carousel.stories.tsx`; `index.ts` (unchanged exports). **No stylesheet**, extra internal module or legacy edits.

### Expected-design visual reference

| ID | Proposed component-zone reference | Status |
| --- | --- | --- |
| VIS-01 | #617's reported Pulso Think zone (`egdev-website/egdev-foundation/reference-web/pulso.html`): wide rail with a settled middle poster and header action. Compare intent, not exact sizes or coverflow. | Source revision, PNG and approval pending. |
| VIS-02 | Same composition at narrow track width, first/last and a keyboard-focused current slide, including forced-colors check as separately recorded evidence. | Source/capture and approval pending. |

Agree the source revision and conditions under the [capture guide](../../../design/README.md); suggested 1440×900 and 390×844 viewports with track width recorded. Record DPR, browser/version, loaded fonts, register, motion/transparency/forced-colors settings, crop, date/tool and hashes. The request cites comparisons; their bytes have not been inspected, and no existing capture is adopted. Visual conformity: **Not evaluated**.

## 7. Acceptance criteria

| ID | Observable promise | Planned check / story |
| --- | --- | --- |
| CR-01 | Two old layouts and their emphasis/focus matrix are unchanged when omitted; new axis does not leak to DOM. | Existing Carousel tests, packed computed baseline, `Default` / `CurrentEmphasisFullWidth`. |
| CR-02 | Wide neighbors and narrow peek; real first/middle/last centered with unchanged slide widths, no phantom items or page overflow. | Built CSS and browser boxes/snap, RTL, resize and zoom; `PosterRail`, VIS-01/02. |
| CR-03 | A single accepted identity owns paint, counter, status and keyboard; controlled accept/reject, drag/scroll and empty/invalid/single/dynamic rules survive. | Public `Carousel.test.tsx` plus real pointer/native scroll and fractional-width alignment. |
| CR-04 | One named independent action, outside slides, follows controls in DOM, remains available on empty, no remount or focus repair onto it. | Tab/Enter or Space, absence/null/false, empty, disabled and removed action/control regressions; `RailWithAction`, VIS-01/02. |
| CR-05 | Current frame uses R1, focus is distinguishable and unobscured, no hard clip of the current glow; reduced motion and forced colors work. | Actual CSS emission/cascade and real browser focus and contrast checks, not class-string snapshots; VIS-02. |
| CR-06 | Published type/defaults, enum choices and action documentation agree in Docs and packed consumers. | Docgen/Controls, native CSS consumer with React 18/19, artifact and naming checks. |

No implementation result observed. **Owner decisions before spec closure:** (A) **Approve the opt-in rail** with the wide/narrow fit targets and R1, or keep single-slide layouts and return #617 for re-scoping. (B) **Approve `actions` as the single trailing element slot** on all layouts, or leave the action in host composition outside Carousel. (C) **Extend the existing track-layout naming convention text only** to include a centered multi-item rail, or hold the new value for naming review. (D) **Use the reported Think reference read-only** after revision/capture authorization, or leave visual conformity pending. Freeze accepted choices and exact snapshot before seeking separate plan approval. No code, token, capture or external action is authorized by this file.
