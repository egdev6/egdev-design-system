# Component contract — TipCard v0.2: over-poster caption

Status: Approved by the owner on 2026-11-30 (spec and implementation plan, odd/tasks/website-backlog-v2.md, L14).

- **Amends:** [v0.1](../v0.1/spec.md) and its [approved plan](../v0.1/implementation-plan.md). [#618](https://github.com/egdev6/egdev-design-system/issues/618) reopens OQ-2 (caption below the cover and no scrim) only for the proposed opt-in. Review the combined Think scene after [#617 / Carousel v0.5](../../carousel/v0.5/spec.md).
- **Approval / recovery:** Cataloging, exact spec, recipe, token and visual adoption pending. [Website backlog v2, T7, S1–S5](../../../../odd/tasks/website-backlog-v2.md#specs); the [companion plan](implementation-plan.md) is conditional.
- **Snapshot identity:** `version: v0.2`; `contentSHA256: e5c31422a4d98e7b14866f123e9c59c2159b1831b7a2a519719c4bb83c334c3f`; `visualHashes: Pending`; `approvalReference: Pending`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/279`; `latestPublishedComment: Pending for v0.2`.
- **Hash definition:** SHA-256 of UTF-8 bytes from the exact `## 1. Purpose and scope` heading through EOF, with LF line endings and the final LF; metadata above it is excluded.

## 1. Purpose and scope

**Outcome.** Read the category badge and technical title together over the lower edge of a 2:3 poster. They share a row when space allows, wrap in reading order, and remain legible over real media, when an image fails, and in a narrow rail. The card stays passive and source content belongs to its reader-facing host.

**Cataloging draft — variant on the existing molecule.** The [UI barrel](../../../../packages/ui/src/index.ts) exports TipCard and its types. [TipCardProps](../../../../packages/ui/src/molecules/tip-card/types.ts), [JSX](../../../../packages/ui/src/molecules/tip-card/TipCard.tsx) and [hook](../../../../packages/ui/src/molecules/tip-card/useTipCard.ts) compose a passive named article, PhotoFrame, a solid Badge and a below-cover caption. Reuse unchanged does not provide overlap. PhotoFrame's `imageCaption` is a plain below-image caption; it cannot take a badge and heading, and moving TipCard's internals into host CSS or PhotoFrame changes their contracts. An opt-in variant meets the same poster responsibility with no extraction, no new export and no general-purpose media overlay. It stays a **molecule** in `@egdev/ui` because named poster, cover and caption form one unit.

**Preserve:** fixed cover ratio and crop API; required title and meaningful `alt`; the existing default frame, caption and wrap; badge presence rules; no links, state, zoom, dimming, hover or own active glow. Carousel owns selection and emphasis. No host data or legacy migration.

## 2. Anatomy and composition

| Part | Existing / proposed responsibility |
| --- | --- |
| Named `article.eg-tip-card` | Native article labelled by its existing generated heading; keep the raised Surface frame and public marker. |
| Media | Same `PhotoFrame`, fixed `2 / 3`, caller `src`/`alt`/`focalPoint`, no `imageCaption`. Overlay layout groups it with the caption in a radius-clipped Material well. |
| Caption `eg-tip-card__cap` | Existing caption content in DOM order, once: optional solid brand Badge, then native heading at `level`. Overlay aligns it with the media's lower edge and uses one backing below the text. It stays in flow so longer content can extend beyond the image. |
| Backing | One local scrim only behind the caption on the well; CSS paint, not a semantic node or hit target. An opaque fallback takes the same place. Neither dims the entire card. |

Reuse Badge, PhotoFrame and Surface recipes without changing or reaching into their internals. No direct Radix base: passive content, with AspectRatio already provided by PhotoFrame. No child slot, ref, `asChild`, event or new selector contract.

## 3. Public API

| Prop | Proposed type | Default or rule |
| --- | --- | --- |
| `variant` (new to TipCard) | `'default' \| 'overlay'`, optional | Constant `default` keeps today's caption below the cover. `overlay` requests the bounded over-poster caption and its backing. Unknown untyped values use `default`. |
| `title`, `level`, `badge` | Existing `string`, `TipCardLevel`, `string` | No change: blank title warns in development and returns nothing, rank defaults to 3, absent/blank badge omits the pill. Heading rank does not pick the type style. |
| `src`, `alt`, `focalPoint` | Existing image props | Unchanged: meaningful alternative describing the poster content, center crop by default, fixed 2:3 reservation. |

**Naming lookup.** [Registry](../../../../skills/_shared/prop-naming.json), [generated view](../../../prop-naming.md), and [workflow](../../../../skills/_shared/component-contract.md#prop-naming-registry) checked by meaning, name and aliases. Reuse approved `visual-treatment` → `variant` as a component-specific union; owner confirms the adoption, not a new global name. `inline-caption-layout` / `inline` is for a collection's caption alongside its content, not overlay/paint, and `image-caption` / `imageCaption` is not a heading-plus-badge mode. Keep `heading-title`, `heading-level`, `image-focal-point` and the approved [TipCard-scoped `cover-badge` exception for `badge`](../v0.1/cover-badge-approval.json); do not rename it or use `thumbnail-badge`. Reviewed source: `{ path: "packages/ui/src/molecules/tip-card/types.ts", symbol: "TipCardProps", revision: "sha256:52f98142773c41abd44c12076e57e1f821235a0cd78cacba20667119a4da9ce6" }`. Final usage needs fresh reviewed bytes, not this baseline hash.

Own `variant` is consumed, not forwarded. Native article attributes and protected naming/interaction boundaries, existing exports, outer placement/width/margin-only `className` and no public ref stay unchanged. No controlled or uncontrolled state.

## 4. Behavior

| Condition | Expected outcome |
| --- | --- |
| Omitted / `default` | Same cover, then unpainted below-cover caption, with v0.1 badge and wrapping behavior. No overlay well/scrim. |
| `overlay` with short badge and title | Media and caption share a lower edge; badge then title side by side where they fit, with no duplication. Without a badge the heading keeps the caption position and no pill gap is reserved. |
| Narrow width, long title or larger type | Caption wraps in order; permit normal-flow growth onto the well below the image if the bounded overlap is insufficient. Preserve the cover reservation, never squash the image, clip text or truncate with ellipses. No page-level overflow in supported rail/zoom scenarios. Caller supplies a short category that fits as a badge. |
| Image missing or fails to load | Keep the reserved image area, readable heading, badge and backing. No JS image sampling, loading state, silent name change or automatic replacement art. |
| Reduced transparency / unsupported scrim | Use the solid well-toned backing in the same placement; in forced colors use readable system colors. No hand-written gradient fallback. |
| Pointer / keyboard | No new events, focus targets or hover response. The host Carousel remains responsible for navigation and the current frame. |

## 5. Accessibility

The heading and `useId()` relationship still name the article independently of badge or image. Keep media, badge and heading exposed in the existing order, with full text; the scrim adds neither a name nor a live announcement. WCAG AA: require at least **4.5:1** ordinary title and badge text against their actual resolved backgrounds in both registers, including bright imagery and the opaque fallback. Badge meaning is spelled out; no interaction or touch target is added. Do not use the screenshot or word wrap to infer assistive technology behavior.

## 6. Appearance

**Proposed Material recipe, explicitly pending owner approval.** Follow the structure, not the values, of [ProjectCard's approved well + single scrim](../../project-card/v0.2/approval.md): compose `surfaceVariants({ tone: 'well', padding: 'none', radius: 'xl' })` on the local media stage inside the existing raised article, isolate the layers, keep the actual photo unfiltered, then apply **one** scrim backing the lower caption. No stacked scrims, custom gradient, backdrop blur or darkening the whole image. ProjectCard's approval is specific to that card; its `--color-alpha-black-42` over white gives only about 3.04:1 with white text and is not a safe universal title backing.

**New token proposal — pending owner confirmation:** `--color-bg-media-caption-scrim` in `packages/tokens/src/theme.css`, a single neutral black alpha fill (candidate 60% opacity) for this overlay only until another approved use exists. Over a white bound it yields about 5.74:1 with the existing white `--color-fg-default`; this is an sRGB source-over and WCAG luminance calculation, not a browser measurement. Solid fallback is `--color-surface-0`, with system ink/background for forced colors. Do not copy the alpha value into a utility or broaden modal `--color-bg-scrim`, [#608's](../../../proposals/website-iv/608-web-register.md) `--color-surface-pulso-card` (controlled reading scene fill, not a photo scrim), or `--shadow-pulso-glow`. No dependency proposal.

Use existing mono label typography, Badge paint and token spacing; review type expansion under [#612](../../../proposals/website-v/612-web-type-scale.md). Keep the overlay region bounded and focus effects outside the card; no dynamic inline geometry, no new CSS class state. Static CVA in `types.ts` with per-part `cn()`; recognize only supported outer layout class merges. Preserve `eg-tip-card__cap` and the legacy neutralizers: verify the shipped layer wins against old absolute/gradient `.eg-tip-card__cap`, including inherited coverflow vars. Do not edit legacy CSS or add `!important`.

**Files.** Six existing roles under `packages/ui/src/molecules/tip-card/`: `types.ts` (props/CVA), `useTipCard.ts` (resolved presentation and per-part classes), `TipCard.tsx` (JSX), `TipCard.test.tsx`, `TipCard.stories.tsx` and `index.ts` (exports unchanged). **No stylesheet** or extra internal module. If these utilities cannot meet contrast, geometry or legacy cascade, stop for a new recipe decision.

### Expected-design visual reference

| ID | Proposed component-zone reference | Status |
| --- | --- | --- |
| VIS-01 | #618's reported Think source (`egdev-website/egdev-foundation/reference-web/pulso.html`): ordinary badge and title over a 2:3 cover, reviewed within the #617 rail. | Source revision, PNG and approval pending. |
| VIS-02 | Narrow overlay with long title, bright and failed-image checks, and solid fallback. Include a default v0.1 comparison without adopting the old preview as v0.2 expected design. | Source/capture and approval pending. |

Agree conditions and read-only capture authorization through the [guide](../../../design/README.md); suggested desktop and 390 CSS px page views plus actual slide width, with browser/version, DPR, fonts, register, reflow/preferences, crop, source revision, date/tool and hashes. The cited issue comparison is not an approved image. Visual conformity: **Not evaluated**.

## 7. Acceptance criteria

| ID | Observable promise | Planned check / story |
| --- | --- | --- |
| TC-01 | Default and unknown values retain below-cover caption, marker and public semantics. Blank title and optional badge behavior are unchanged. | Public DOM tests and built-css baseline; `Default`. |
| TC-02 | Overlay places badge then full title on the poster when they fit and wraps/reflows without shrinking the 2:3 reservation. | DOM order/reservation plus computed geometry under #612, narrow rail and zoom; `Overlay` and `OverlayLongLabel`, VIS-01/02. |
| TC-03 | Only one caption scrim on a well; no legacy overlay/coverflow leak. Text is readable on white, dark and failed media and in solid/system-color fallback. | Compiled CSS, browser contrast and stacking in both registers; `Overlay`, VIS-02. |
| TC-04 | One named passive article, unchanged heading rank/alternative, no nested control; Carousel still owns active emphasis and focus. | Role/name/tab tests and post-#617 packed/browser composition. |
| TC-05 | The approved variant and constant default appear through docgen and the actual select widget; shipped native and Tailwind CSS and artifacts agree. | AST, installed Controls, packed/type tests and token checks. |

No implementation or browser result observed. **Owner decisions:** (A) **Approve the opt-in overlay and bounded in-flow spillover**, or keep captions below and defer #618. (B) **Approve the one-scrim Material recipe and explicitly confirm the proposed token/value**, or choose an opaque well-toned on-poster caption with no token and return for plan revision. The weaker ProjectCard alpha is not an alternative for arbitrary images. (C) **Use the reported Think-zone source** after revision/capture authorization, or leave conformity pending. Spec approval and separate plan approval are required after the decisions; no code, token edit or external write is authorized.
