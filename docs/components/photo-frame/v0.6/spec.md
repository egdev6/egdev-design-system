# Component contract — PhotoFrame

Status: Approved by the owner on 2026-11-30 (spec and implementation plan, odd/tasks/website-backlog-v2.md, L14).

- **Version / recovery:** v0.6 at this path, for [consumer request #614](https://github.com/egdev6/egdev-design-system/issues/614) ([ODD T7, S1–S5](../../../../odd/tasks/website-backlog-v2.md#specs)). Amends the effective [v0.4 geometry](../v0.4/spec.md) + [auto-height](../v0.4/auto-height-amendment.md) + [v0.5 fit contract](../v0.5/fit-amendment.md); those snapshots stay unchanged.
- **Snapshot identity:** `version: v0.6`; `contentSHA256: 40ac9ea689d838e2919660d6a92992ecbd9ceaa74550fe094c4f4dd8eb6a0c4f`; `visualHashes: Pending`; `approvalReference: Pending`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/95`; `latestPublishedComment: Pending for v0.6`.
- **Hash definition:** SHA-256 of UTF-8 from the exact `## 1. Purpose and scope` heading through EOF, with LF line endings and the final LF. Tracking metadata above that heading is excluded.

## 1. Purpose and scope

About needs a tall rounded portrait with a red rim and soft halo; About, Live and Community need captions that read on the photograph; Live needs a slight static lean. Content, images, crop choices and localized captions stay with the consumer. This reopens the [v0.5 exclusion of changes to caption and `variant`](../v0.5/fit-amendment.md#1-purpose-and-scope) only. The supported ratios, fitting, focal points, native media behavior and passive figure semantics are not reopened. No image tint, interactive enlargement, new photo component or effect choreography.

**Cataloging draft — variant of the existing `@egdev/ui` atom.** The [public UI barrel](../../../../packages/ui/src/index.ts) and [atom barrel](../../../../packages/ui/src/atoms/photo-frame/index.ts) export PhotoFrame; its [props/recipes](../../../../packages/ui/src/atoms/photo-frame/types.ts), [hook](../../../../packages/ui/src/atoms/photo-frame/usePhotoFrame.ts), JSX and tests show caption below a reserved or host-sized frame, a neutral default Surface and a framed Surface with a static, reduced-motion-safe lean. Reuse suffices for the tall ratio, crop and Live tilt; it does not suffice for on-photo captions or the About finish. Despite the issue's baseline description, [LiveBand's existing browser check](../../live-band/v0.1/observed/browser-check.md#field-flood-and-motion-lb-04-gates-4-and-5) observed the framed photo already tilted at rest and on hover and level with reduced motion. Composition in each app would duplicate caption/figure semantics and the paint rules; no extraction or new component is warranted. This remains one passive editorial image, not a card or control. No change to other LiveBand parts, including the [separate VOD preview draft](../../live-band/v0.2/spec.md).

## 2. Anatomy and composition

| Part | Responsibility | Element / base | Content |
| --- | --- | --- | --- |
| Root | Passive figure and layout boundary | Native `figure` | Media followed by at most one caption |
| Media frame | Reserves the frame and paints its rounded Material edge | Existing `surfaceVariants` on a `div`; existing `AspectRatio` for presets/numbers | One clipped viewport with a native `img`; `auto` still bypasses AspectRatio |
| Caption | Context for the image, visually below or at its logical lower edge | Native `figcaption`, last direct child of `figure` in either layout | Original plain text, with a solid Material backing only in the overlay treatment |

No direct Radix interaction base; keep the existing AspectRatio primitive backed by the installed `@radix-ui/react-aspect-ratio` for reservation only. Preserve `eg-photo`, `eg-photo__img`, `eg-photo__cap`, `eg-photo__label` and `data-ratio`, `data-focal-point`, `data-variant`; only the new normalized variant value can extend the last marker. No new part selector, ref, children or `asChild`.

## 3. Public API

| Prop | Proposed type | Required | Default or rule |
| --- | --- | --- | --- |
| `captionPlacement` (new) | `PhotoFrameCaptionPlacement = 'below' \| 'overlay'` | No | `below` (also for unknown values). Requests an on-photo treatment for a nonblank `imageCaption`; `ratio="auto"` retains the below layout in the recommended option. |
| `variant` (widened) | `PhotoFrameVariant = 'default' \| 'framed' \| 'accented'` | No | `default` (also for unknown values). `framed` retains its current frame and lean; `accented` is level and adds the signature finish only in the Pulso document register. Outside it the accent option uses neutral default paint. |
| `imageCaption` | `string` | No | Unchanged: missing or blank omits the caption and any caption-only gap; nonblank text is supplied by the host. |
| `ratio`, `fit`, `focalPoint` | Existing types and values | No | `landscape`, `cover`, `center`; keep `portrait` (4:5), numeric ratios, `auto`, `contain` and all nine positions. No new portrait preset. |

- **Naming:** [Registry source](../../../../skills/_shared/prop-naming.json), [generated view](../../../prop-naming.md) and [workflow](../../../../skills/_shared/component-contract.md#prop-naming-registry) checked for caption, placement/position/side, finish/variant and tilt/rotation names and alternatives. `imageCaption` → `image-caption` remains text, not placement. `inline-caption-layout` is for collection captions; `icon-placement`, `dialog-action-placement` and `container-edge-placement` are different placements. Propose **`image-caption-placement` → `captionPlacement`**, type `PhotoFrameCaptionPlacement`, for positioning the existing native image caption in flow or on the framed image. Excludes new slots, figure naming, crop, arbitrary coordinates and non-image collections. **Naming approval pending** for this new name. `variant` reuses approved `visual-treatment`; confirm the component-specific `accented` value in this spec, not a convention rename. `ratio` → `aspect-ratio`, `fit` → `image-fit`, `focalPoint` → `image-focal-point` are unchanged. `pointer-tilt` is pointer-responsive motion, not this static pose; no new `tilt` or `register` prop and no naming exception proposed.
- **Reviewed API evidence:** `source: {path: packages/ui/src/atoms/photo-frame/types.ts, symbol: PhotoFrameProps, revision: sha256:fad6ce9bb92ea38a215c7c0f105bc1ba18c4a5e14144724a09bb984981b017b6}` is the inspected baseline, not evidence of the proposed prop. Review the actual declarations and refresh the usages from that file only after separately authorized implementation.
- **Native props / refs:** Keep `src` and `alt` required; existing image attributes, load/error events, lazy loading and async decoding stay on the image, allowed native figure attributes and outer `className` on the root. No new forwarding or ref promise.
- **State and compatibility:** Not applicable: no managed state or events beyond current native callbacks. Omitted inputs keep the v0.5 default output, including existing framed/contain consumers. Exports are additive, but narrowing or exhaustive maps over `PhotoFrameVariant` will need an `accented` case; no React matrix claim from types alone.

## 4. Behavior

| Input / change | Expected result |
| --- | --- |
| No `captionPlacement`, `below`, or an invalid value | Existing below layout, DOM and spacing; the new prop is not forwarded. |
| Nonblank caption with `overlay` and a reserved ratio | A short caption sits over the photo at block-end, logical inline-start, in one selectable backed label. Its placement does not change image reservation, load, `fit` or `focalPoint`. Long text wraps without truncation; excess can flow below the overlap rather than clipping or forcing a fixed text box. |
| No caption, whitespace-only caption, or overlay with `auto` | No caption or caption-only paint for blank inputs. With `auto` and nonblank input, keep the below layout and existing definite-height responsibility. For very shallow reservations or captions that would obstruct the image, prefer the safe below layout to unreadable or clipped text; agree the fallback before accepting the plan. |
| Live with `framed`; About with `accented` | Existing framed media leans at rest without hover/press animation; the overlay caption stays level. `accented` stays level even in Pulso. Removing motion never changes layout, content or crop. |
| Image loads, fails or props change | Native events and the existing resource/alt handling are unchanged. The caption stays visible during load/failure; changing where it sits must not remount the image or duplicate text. |

No new `data-state`. The host chooses a suitable image, a short contextual caption and a proportion (`portrait` is the first About candidate; an existing numeric ratio can refine composition). Leave fit/crop consumer-owned; the plate may cover lower image detail, and `below` remains available when all details must stay visible, especially attachments with `contain`.

## 5. Accessibility

Native figure/image/caption relationships and reading order stay intact. Caption does not replace alternative text; explicit `alt=""` still marks decorative media. No focus target, action, announcement or custom keyboard handling; text can be selected. Require at least 4.5:1 caption text contrast with the resolved opaque backing, including light/dark imagery, letterboxing and failed loads; do not infer it from [#608's card matrix](../../../proposals/website-iv/608-web-register.md#5-accessibility-and-contrast). Verify reflow/RTL, text zoom, reduced motion and forced colors. The rim/halo is decorative and conveys no state or information.

## 6. Appearance

| Axis | Supported treatments | Restrictions |
| --- | --- | --- |
| Caption placement | Below (default), over the lower logical edge | One caption in the same DOM position. Preserve wrapping, reading order and image geometry. |
| Frame | Existing `default`/`framed`; proposed `accented` | `accented` is exclusive of `framed`; no separate tilt or radius axis. The register opts in the accent paint, not the caption. |

Use static token-backed CVA and per-part `cn()`. Retain the default raised Surface (`surface-1`, light edge, paired elevation, token `xl` radius); keep framed Surface/inset and its existing token-derived tilt (`--tilt-max`), with no transform under reduced motion. For the overlay caption, propose a compact **opaque Surface** (`surface-2`, neutral `fg-default`, existing radius/padding and the caption's current `text-label-eyebrow` recipe). No backdrop blur, full-photo scrim, opacity on the image or sampled color. Keep a solid readable backing under reduced transparency; respect system colors without the decorative glow.

For `accented`, use the default rounded Surface and existing neutral elevation. Under [#608](../../../proposals/website-iv/608-web-register.md) `:root[data-eg-register="pulso"]`, add a thin decorative `--color-alpha-red-22` rim and **`--shadow-pulso-glow`** as separate additive decoration outside the image clip. Keep the light edge and both elevation layers when glow is unavailable or suppressed; no copied shadow tuple. Do not use `--color-surface-pulso-card` behind the image or caption: a translucent card-body finish cannot guarantee caption contrast over arbitrary photos. The host uses the glow on the portrait only when it is the view's one signature treatment, not in parallel with another halo. Missing/unknown register retains neutral paint. No new token or token value proposed; any extra role requires **pending owner confirmation**.

**Layout / files:** Root `className` keeps the existing outer-layout-only agreement, composed after the root recipe; no part override or arbitrary appearance permission. Preserve the supported image prop routing and legacy reset behavior, including the native image geometry supplied via AspectRatio, with no new dynamic CSS geometry or inline appearance. `types.ts` owns types/recipes, `usePhotoFrame.ts` resolves props and part classes, `PhotoFrame.tsx` renders the native anatomy, tests/stories cover new and old treatments, and `index.ts` carries the one additive type export. **No stylesheet** or internal module; legacy CSS is untouched.

### Expected-design visual reference

| ID | Requested reference | Status |
| --- | --- | --- |
| VIS-01 | About-like tall portrait: rounded rim and soft glow, legible caption on the photo. | Pending expected-design source/capture/adoption |
| VIS-02 | Framed Live photo: slight lean with level caption; compare reduced-motion version and neutral Community-style overlay. | Pending |
| VIS-03 | Narrow/zoom and long localized caption, including a bright photo and readable solid fallback. | Pending |

#614 cites the website Pulso HTML/source and a comparison board; they were not inspected or adopted. The LiveBand check is historical **observed** evidence for tilt only, not a v0.6 expected reference. Agree source revision and authorize a read-only preview and real component-zone captures under the [capture guide](../../../design/README.md). Propose dark, 1440×900 and 390×844 CSS px, settled fonts, normal and reduced preferences; record actual browser/version, DPR, crop, date, source and hashes. Visual conformity is **Not evaluated**.

## 7. Acceptance criteria

| ID | Observable promise | Planned check | Evidence |
| --- | --- | --- | --- |
| PF6-01 | One native figcaption; default/unknown and blank paths preserve v0.5; no prop leakage or remount. | Public DOM, rerender, native image callbacks and existing fingerprints in `PhotoFrame.test.tsx`. | Pending |
| PF6-02 | A short backed caption reads on the image; a long label reflows without clipping; `auto` stays below. Image reservation, cover/contain and focal position stay independent. | Role/text and ratio assertions plus built CSS/browser geometry in narrow/RTL/zoom and constrained hosts; VIS-01/03. | Pending |
| PF6-03 | Accent is level and decorates only the opted-in Pulso frame; neutral/off-feature fallbacks retain Material, and the image is not filtered. | Actual CSS emission, packed computed paint and glow/fallback comparisons including legacy CSS; VIS-01. | Pending |
| PF6-04 | Existing framed incline, reduced-motion leveling and passive semantics work with the new caption. Text contrast meets the requirement on arbitrary media. | Browser at rest/hover, preference emulation, forced colors and contrast checks over loaded/failed light/dark images; VIS-02/03. | Pending |
| PF6-05 | API is additive and has real Controls; old consumers still resolve existing types, CSS and semantics. | Docgen and enhancer tests, packed React 18/19 fixtures and consumer checks (including AttachmentField); no generated output claimed here. | Pending |

### Owner decisions before any plan approval

| Decision | Recommendation and alternatives |
| --- | --- |
| Caption policy and naming | Approve `captionPlacement` / `image-caption-placement` separately; choose a lower-edge opaque plate with wrap/reflow and the below escape for `auto` or unsuitable geometry. If that cannot be kept readable without runtime measurement, narrow supported overlay geometry or retain below for those compositions. Do not approve a contrast-dependent transparent caption. |
| Finish, radius and pose | Approve `variant="accented"`, existing rounded radius and #608 glow for the About signature only; reuse `framed` for Live, no new tilt input. Alternatively retain a neutral frame and defer the halo, or return for a revised independent-tilt proposal if another composition needs tilt without `framed`. |
| Visual source and closure | Use the cited reference read-only with explicit source/capture permission; adopt exact VIS hashes or explicitly leave visual conformity unevaluated. Do not treat the historical tilt check as new design approval. |

**Stop at the catalog/spec gate.** The [conditional implementation-plan draft](implementation-plan.md) is not submitted for approval until the cataloging and exact spec snapshot are approved and the outstanding choices are resolved. Then approve the plan separately; code, owner Storybook verification and a per-issue PR are later gates. No token, dependency, code or external write is authorized here.
