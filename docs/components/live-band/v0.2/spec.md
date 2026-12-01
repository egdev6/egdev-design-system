# Component contract — LiveBand v0.2: LiveBandVod recording preview

Status: Approved by the owner on 2026-11-30 (spec and implementation plan, odd/tasks/website-backlog-v2.md, L14).

- **Amends:** only the `LiveBandVod` part of [LiveBand v0.1](../v0.1/spec.md), its [approved plan](../v0.1/implementation-plan.md) and shipped children-only implementation. [#620](https://github.com/egdev6/egdev-design-system/issues/620) does not amend the [rows contract](../v0.1/rows-part-amendment.md).
- **Approval / recovery:** Cataloging, exact spec, naming, recipe and visuals pending. [Website backlog v2, T7, S1–S5](../../../../odd/tasks/website-backlog-v2.md#specs); the [companion plan](implementation-plan.md) is conditional.
- **Snapshot identity:** `version: v0.2`; `contentSHA256: a1ed56e9ec2c5264609f776487d812e613a5dc5c471e512294787814db9d5255`; `visualHashes: Pending`; `approvalReference: Pending`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/302`; `latestPublishedComment: Pending for v0.2`.
- **Hash definition:** SHA-256 of UTF-8 bytes from the exact `## 1. Purpose and scope` heading through EOF, with LF line endings and the final LF; metadata above it is excluded.

## 1. Purpose and scope

**Outcome.** The featured recording link can reserve a thumbnail, visibly indicate “watch” with a play glyph, and present the recording's duration as readable metadata. It still navigates to a consumer-supplied destination; it is not a video player, button, or second action.

**Cataloging draft — compose existing public pieces in the existing organism part.** The [UI barrel](../../../../packages/ui/src/index.ts) and [LiveBand barrel](../../../../packages/ui/src/organisms/live-band/index.ts) export `LiveBandVod` and its props. [LiveBandVodProps](../../../../packages/ui/src/organisms/live-band/types.ts) and [JSX](../../../../packages/ui/src/organisms/live-band/LiveBand.tsx) show a Surface-painted single anchor with arbitrary noninteractive children, no managed media. The current [stories](../../../../packages/ui/src/organisms/live-band/LiveBand.stories.tsx) emulate the result with custom child markup, not a component contract. No visual variant of the current anchor alone can supply the missing image and duration. App composition remains possible but would repeat the same preview/crop, play and duration treatment; recommend optional composition **inside** the existing part. [PhotoFrame](../../../../packages/ui/src/atoms/photo-frame/types.ts) accepts numeric ratios and meaningful/empty `alt`; [Icon](../../../../packages/ui/src/atoms/icon/types.ts) already supports `play` and `filled`. ArticleFeature's article-link anatomy is not a recording preview and IconButton would be a nested control. No extraction or new export: the recordings grid still owns the organism responsibility, and the featured link stays its independently placeable part in `@egdev/ui`.

**Non-goals.** No built-in recording title, “latest” or platform label, video controls, player, timestamp parsing, auto-fetch, new destination policy, extra landmark, or changes to list rows, the archive link, Countdown, Field or Streams geometry. Managed media does not pull the host's title/date/badge into the thumbnail.

## 2. Anatomy and composition

| Part | Semantics and ownership |
| --- | --- |
| `LiveBandVod` anchor | Existing native `a`, whole-card navigation and raised Surface frame. Consumer supplies valid `href` and noninteractive named content. |
| Optional managed media | One passive `PhotoFrame` with numeric `16 / 9`, standard center cover crop and no tilt, caption or image filter; appears before supplied children. |
| Play | Existing filled `Icon name="play"` centered over the thumbnail on a small solid Surface plate. Decorative and non-focusable: no nested link, button, accessible label or click handler. |
| Duration | Optional visible, opaque-backed plain text at the logical trailing edge near the top of the media. A long localized value can grow into adjoining space, not obscure the play glyph. With no managed media, nonblank duration is normal-flow metadata after children. |
| Consumer body | Existing children remain in supplied order and are never cloned, searched or replaced; caller uses just the intended title, date and optional badge when opting into managed media. |

No direct Radix base: native navigation, passive PhotoFrame/AspectRatio and Icon composition in the existing package. Preserve `eg-live-band` on Field and the VOD's existing Surface marker. Do not reuse legacy `eg-live-band__vod`/`__thumb`/`__dur`/`__play` selectors, add a public part override, ref, `asChild` or new dependency.

## 3. Public API

| Prop | Proposed type | Default or rule |
| --- | --- | --- |
| `href`, `children` | Existing required `string` and `ReactNode` | Unchanged. Children still supply the visible recording name; do not include a second link/control, or duplicate the managed media/duration. |
| `thumbnail` (new) | `Pick<PhotoFrameProps, 'src' \| 'alt'>`, optional (both `string` fields required if supplied) | None. Missing input, non-string fields, whitespace-only source, or whitespace-only nonempty alt omit the managed media and play glyph. Pass an explicit `alt: ''` only for a decorative image with name/content elsewhere. |
| `durationText` (new) | `string`, optional | None. A nonblank localized display string, e.g. “1 hr 23 min”, is trimmed and shown once. Missing, blank and non-string inputs omit duration; no parsing or unit/default text. |

**Naming lookup.** [Registry](../../../../skills/_shared/prop-naming.json), [generated view](../../../prop-naming.md), and [workflow](../../../../skills/_shared/component-contract.md#prop-naming-registry) checked by image/cover/thumbnail/media, length/time/duration, names and aliases. `preview-thumbnail` / `thumb` is decorative selectable-option data, not a recording preview with meaningful alt. `scene-media` / `media` is consumer content/slot, not this typed image input; `auto-dismiss-duration` / `duration` explicitly excludes media length. No matching conventions found. Both proposals are **pending separate naming approval** (`approval: null`, no aliases or exceptions):
- `recording-thumbnail` → `thumbnail`: image descriptor for the preview of a linked recording; `LiveBandVod` type above, not selectable-option metadata, a playback source or an interactive slot.
- `recording-duration-text` → `durationText`: optional localized display text giving the total length of a recording; `LiveBandVod` `string`, not elapsed time, a deadline, animation or dismissal.

Reviewed source for both: `{ path: "packages/ui/src/organisms/live-band/types.ts", symbol: "LiveBandVodProps", revision: "sha256:d0a8750e8c2d31d275aa6b3a00093d69c72b0b0bee7fc254da84fcc017f9a853" }`. Neither field exists there today; review and hash the final source when recording usages. `src` and `alt` are reused native image properties, not new VOD conventions. No registry change in this draft.

Compatible native anchor forwarding and protected attributes (including no event-handler, style or `className` override on VOD) stay as shipped. Consume new props before passing native attributes; no new public type export, state, callback or ref.

## 4. Behavior

| Condition | Expected outcome |
| --- | --- |
| Both optional props absent | Same children-only link, markup, paint, keyboard and native attributes. |
| Valid thumbnail | One 16:9 thumbnail and one decorative play glyph. Keep the same supplied body and destination; add no playback or click event. |
| Duration present / absent | Show supplied text once with the media, or after children when no media is supplied. Blank or missing duration adds no placeholder. Long copy wraps without truncation, overlap or page overflow in tested narrow layouts. |
| Omitted/invalid thumbnail or failed image | Invalid/absent input leaves media and play out. If a valid source fails to load, reserved media and the plate remain, the link still navigates, and duration and named children stay readable. No generated cover or new load/error workflow. |
| Activation | Native keyboard/pointer navigation once anywhere on the existing anchor, including the media. Rows and archive remain separate links. No motion or hover scaling. |

## 5. Accessibility

The host supplies descriptive visible link text; informative image alt conveys only additional media information. The ordinary link name includes exposed text, including duration, unless the consumer intentionally supplies compatible native naming attributes; the consumer must not mask the visible name or lose necessary duration information. No generated aria-label, live region or new keyboard handlers. Tab/Shift+Tab reach one VOD link in existing order; Enter navigates. Play is hidden from the accessibility tree and is not an icon-only control. Ensure visible, unobscured token focus (and a system-color outline when shadows are suppressed in the managed treatment) on the whole anchor, with the real hit area checked at narrow widths. Verify ≥4.5:1 for ordinary duration text and ≥3:1 for the play shape against its plate and required indicators against their actual backgrounds. No claim about a separate play target or the appearance of caller-authored legacy children.

## 6. Appearance

Retain the link's raised Surface finish and PhotoFrame's own media framing (`variant="default"`, not `framed`). Center a recognizable play triangle on a compact round, **opaque** Surface plate (recommended Surface tone `surface-2`, radius `full`); use the same solid tonal family and a smaller radius for duration, with existing `--text-meta`, token padding and readable ink. Duration stays at the media edge where it fits; use bounded, in-flow reflow rather than absolute text clipping or pixel-fit measurement. The thumbnail keeps 16:9 even if metadata grows beyond it. No halo, tint on the image, handwritten gradient, backdrop filter or image-dependent color. Reduced transparency already has solid backing; use readable system colors in forced colors. No new motion, token or dependency.

Use static CVA recipes and per-part `cn()`; keep the focus ring out of the media clipping boundary. No dynamic geometry, inline appearance, placement by id or consumer CSS overrides. [#608](../../../proposals/website-iv/608-web-register.md) scopes the selected palette to the document and [#612](../../../proposals/website-v/612-web-type-scale.md) adjusts type on web only. Neither requires a VOD prop or changes its meaning; verify the solid plates and wrapping in both registers without borrowing Pulso card alpha or glow.

**Files.** Keep `types.ts` and `useLiveBand.ts` (VOD prop resolution and classes), `LiveBand.tsx` (compose PhotoFrame/Icon), `LiveBand.test.tsx`, `LiveBand.stories.tsx` (archive integration), and `index.ts` (exports unchanged). Proposed extra Storybook entry `LiveBandVod.stories.tsx` documents the already-public VOD part with real VOD Controls: the organism story's meta is `LiveBandField`, not VOD. No new runtime module or additional component. **No stylesheet**; leave the shipped legacy bundle unchanged.

### Expected-design visual reference

| ID | Proposed component-zone reference | Status |
| --- | --- | --- |
| VIS-01 | #620's reported Pulso Live archive zone (`egdev-website/egdev-foundation/reference-web/pulso.html`), recording preview with a visible play glyph and duration alongside the archive. Compare outcomes, not its fixed dimensions or radial/hover treatment. | Source revision, PNG and approval pending. |
| VIS-02 | Narrow archive with long localized duration/title; compare keyboard focus, broken thumbnail and solid/forced-colors conditions as appropriate. | Source/capture and approval pending. |

Agree read-only source/revision and capture conditions with the owner under the [guide](../../../design/README.md); suggested 1440×900 and 390×844 viewports, recording card width, crop, browser/version, DPR, loaded fonts, register and preferences, date/tool and visual hashes. The issue comparison has not been inspected or adopted; historic v0.1 boards are not v0.2 expected design. Visual conformity: **Not evaluated**.

## 7. Acceptance criteria

| ID | Observable promise | Planned check / story |
| --- | --- | --- |
| LV-01 | Children-only anchor, named navigation and archive/Field/Streams/rows behavior stay as shipped. | Existing `LiveBand.test.tsx`, native forwarding, packed SSR/client and preserved organism stories. |
| LV-02 | Thumbnail uses one reserved PhotoFrame and decorative play glyph; duration appears once, including duration-only and blank cases. Public attrs do not leak. | Role/name/image/empty input tests; `WithRecordingPreview`, VIS-01. |
| LV-03 | Broken media, long localized text, small hosts and larger web type keep the picture geometry, visible duration and unblocked play. | Built CSS geometry, image failure and reflow/zoom in both registers; `LongDuration`, VIS-02. |
| LV-04 | One tab stop/link action, visible focus and readable opaque marks; no legacy pose, extra control, animation or duplicate navigation. | Keyboard, pointer, contrast, forced-colors and reduced-motion checks with native CSS; VIS-02. |
| LV-05 | Docs and ship artifacts expose optional props with supported controls and keep all public exports. | AST/docgen + registered Controls, packed native CSS/type fixtures, registry and artifact checks. |

No implementation/browser result observed. **Owner decisions:** (A) **Approve optional managed thumbnail/duration composition and the two names**, with independent registry approval, or keep the children-only host composition and revise this plan to documentation/consumer work. (B) **Approve the opaque Surface plate treatment and duration by the media edge with in-flow expansion**, or keep duration in the metadata flow at all sizes and revise the plan. (C) **Use the reported Live archive source** after revision/capture permission, or leave visual conformity pending. No edits outside these drafts or approval of a later gate are implied.
