# Component contract — CommunityCard

Status: Approved by the owner on 2026-11-30 with the recommended options (odd/tasks/website-backlog-v2.md, L7). Implementation plan pending separate approval.

- **Version / recovery:** v0.3, local amendment at `docs/components/community-card/v0.3/spec.md`. Approval is Pending. [v0.2](../v0.2/spec.md), its [approval record](../v0.2/approval.md), and the [v0.1 responsive amendment](../v0.1/responsive-breakpoint-amendment.md) remain in force except for the additive part proposed below.
- **Current situation / pending decisions:** The exported slot accepts a native image or wordmark, but has no exported image part. The part API, artwork handoff and visual reference in §7 are undecided.
- **Snapshot identity:** `version: v0.3`; `contentSHA256: 5198fdb09c2f08e88e66f5ce808651495c4436389673ccd60ec8a9f275e53b7e`; `visualHashes: VIS-01/02 → Pending`; `approvalReference: Pending`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/281`; `latestPublishedComment: Pending for this amendment`.
- **Hash definition:** SHA-256 of the UTF-8 LF payload from `## 1. Purpose and scope` through EOF including the final newline; metadata above is excluded. Approval must identify the version, payload digest, adopted visual hashes (if any), and scope.

## 1. Purpose and scope

- **Need:** [#397](https://github.com/egdev6/egdev-design-system/issues/397) requests a named image part with source, alternative text and intrinsic dimensions, plus a wordmark option. The [owner's follow-up](https://github.com/egdev6/egdev-design-system/issues/397#issuecomment-7275346918) asks the website to replace the Stack & Flow text mark in the Discord card with its real logo in Pulso's black square badge. The system supplies image markup and fit; the website supplies approved artwork, copy and the link. The package does not ship third-party artwork or require a consumer to write a raw `<img>` for this case. This part is not a Next.js image optimizer.
- **Cataloging proposal:** Keep the `@egdev/ui` CommunityCard molecule: it coordinates a mark, a community name, copy and one supplied action. Compose **one new scoped part** (`CommunityCardMarkImage`) in its existing mark slot, not a standalone atom or a new card variant. Reusing the slot alone (including the [Community recipe](../../web-catalog/v0.1/scene-recipes.md#community-scene)) supports both images and wordmarks already, but leaves each consumer to author image markup and dimensions. No current variant supplies that part. `Logo` owns EGDEV artwork, `Avatar` is a disc with an identity fallback, and `PhotoFrame` owns a figure and media viewport; none matches the small, uncropped mark. No existing image part can be extracted from the card; the current direct-child utilities are just caps. Keep the existing custom wordmark route instead of adding a second branded renderer.
- **Observed evidence:** Inspected `packages/ui/src/molecules/community-card/{types.ts,useCommunityCard.ts,CommunityCard.tsx,index.ts,CommunityCard.test.tsx,CommunityCard.stories.tsx}`, `packages/ui/src/index.ts:65`, and the [catalog](../../../CATALOGO.md). The public exports are `CommunityCard`, `CommunityCardMark`, `CommunityCardAction` and their types. The implemented v0.2 card has a local clamped eyebrow and a fixed band; examples already show a raw image and a custom named wordmark. This is source evidence, not visual verification of v0.3.
- **Non-goals:** No card tint, glow, divider removal, title sizing/one-line title, or layout change: those stay in the CommunityCard follow-up to [#609](https://github.com/egdev6/egdev-design-system/issues/609#issuecomment-7277346592). No new website register, card tone, asset loader, image fallback system, or changes to apps' Grafito treatment. The image part does not depend on the #608 recipe or #612 scale work.

## 2. Anatomy and composition

| Part | Native element | Responsibility / allowed content |
| --- | --- | --- |
| Card and header band (unchanged) | Named `article`, band and optional row `div`s | Reserved band; leading local relationship line if supplied; trailing mark if supplied. The existing known-part partition hoists only direct `CommunityCardMark` elements, including inside fragments. |
| `CommunityCardMark` (unchanged) | Trailing `div` | Exactly one passive child: the proposed image part, a consumer native image, or a consumer wordmark (named `role="img"` or decorative if redundant). Do not nest a mark inside another mark. |
| `CommunityCardMarkImage` (proposed) | One native `img`; no wrapper | Sole image child of the existing mark. It is not itself a hoistable child of the card. No additional children. |
| Body and `CommunityCardAction` (unchanged) | Body `div`, native heading and action `div` | Heading, ordered copy, and optional supplied Button or Link in body flow; no new interactive region. |

No Radix base for the passive card/mark parts; any interaction or Slot use stays with the supplied action. Preserve `eg-community-card`, `eg-community-card__band`, `eg-community-card__mark` and `eg-community-card__action`. Proposed image marker: `eg-community-card__mark-image`; it is not an appearance override.

Example (the website supplies the approved asset and dimensions; its image repeats the card heading):

```tsx
<CommunityCard title="Stack & Flow" eyebrow="My community">
  <CommunityCardMark>
    <CommunityCardMarkImage src={artwork.src} alt="" width={artwork.width} height={artwork.height} />
  </CommunityCardMark>
</CommunityCard>
```

## 3. Public API

| Input | Type | Required / default | Contract |
| --- | --- | --- | --- |
| `CommunityCardMarkImage.src` | `string` | Yes; none | Consumer image URL passed as native `src`; must not be blank. |
| `CommunityCardMarkImage.alt` | `string` | Yes; none | Meaningful native alternative, or explicitly `""` if decorative. Omission is not equivalent to empty alt; whitespace-only non-empty strings are invalid. |
| `CommunityCardMarkImage.width`, `.height` | `number` each | Yes; none | Positive safe integers giving intrinsic pixel dimensions (or equivalent intrinsic ratio for scalable art); passed as native attributes. These are not requested CSS display sizes. |
| `CommunityCardMark.children` | `ReactElement` | Yes; none | Existing one-child contract, including consumer images and wordmarks rendered untouched. The new element satisfies it without widening it. |
| `CommunityCard` and `CommunityCardAction` | Existing [v0.2 inputs](../v0.2/spec.md#3-public-api) | Unchanged | No changes to title, level, eyebrow, children, native article protection, or any existing layout surface. |

- **Native props / refs:** The new type `CommunityCardMarkImageProps` derives a narrow API from the native image attributes: only the four required inputs above, with string URL/alt and numeric dimensions. It forwards only those attributes and the part's own classes. No ref, `asChild`, `className`, `style`, arbitrary ARIA/role overrides, focus or event handlers. Consumers needing custom loading or rendering can continue to supply their own passive element in the original slot. Existing article and part forwarding remains unchanged.
- **Prop conventions:** Reviewed the [source](../../../../skills/_shared/prop-naming.json), [generated view](../../../prop-naming.md) and [workflow](../../../../skills/_shared/component-contract.md#prop-naming-registry) by meaning, name and aliases. Retain approved `heading-title` → `title: string`, `heading-level` → `level?: CommunityCardLevel`, and `heading-eyebrow` → `eyebrow?: string`. `trailing-actions` describes the supplied action, not an own prop. Reviewed baseline: `{path: 'packages/ui/src/molecules/community-card/types.ts', symbol: 'CommunityCardProps', revision: 'sha256:f001e74ec0adbb10a144b034f878a2ee2a50cb51e6fc2c92f1ceb0205357b66e'}`; `CommunityCardMarkProps` reviewed in the same file. The four inputs project native image attributes, not independent design-system naming axes: `identity-image-source` describes a component-owned loading/fallback contract, `accessible-name`/`label` does not replace native `alt`, and no size preset expresses intrinsic dimensions. No new convention, alias or exception; no implemented image symbol or registry changes claimed.
- **State / compatibility:** Not applicable to controlled/uncontrolled inputs: no own state or notifications. Proposed additive named part and props-type exports from the component and package barrels. Existing exports, API, markers and raw/wordmark consumers remain valid; React 18/19 package compatibility is a planned check.

## 4. Behavior

| Initial state / input | Proposed result | Event |
| --- | --- | --- |
| One valid image part in a mark, with or without eyebrow | One image in the trailing mark slot; attributes describe the original resource. No extra node, text wordmark, fallback, focus target, or action is generated. | None from the card/part |
| Missing, blank or non-string source; missing, non-string or whitespace-only non-empty alt; missing, non-numeric, fractional, non-positive or unsafe dimension | Invalid part renders no image and issues no image request. Optional enclosing mark remains consumer-composed; the reserved band, heading, copy and action stay. No coercion or generated alternative. | None |
| Valid input, but the source is unavailable | Let the browser handle the failed resource and native alternative. Do not fetch a replacement. The card name and action remain available and do not move as a result of the image loading or failing. | Native load/error only; no new callbacks |
| Raw image, custom wordmark, or omitted mark | Preserve v0.2 behavior, including direct/fragment partition, optional row, existing fit obligations for custom marks and pinned action in a stretched card. | No change |

No new state marker, animation, network work beyond native image loading, automatic asset lookup or title-derived alt. The consumer supplies accurate dimensions, usable artwork and the original v0.2 layout and one-mark/one-action responsibilities.

## 5. Accessibility

- A meaningful logo uses native image semantics and gets its accessible name from `alt`; it does not label the card. When it repeats the visible community name (the proposed Stack & Flow usage), use `alt=""`; screen readers receive the community name from the heading, not a second logo name. The article remains named only by that heading via its existing generated ID. The existing raw/wordmark alternatives retain their named-or-decorative rules.
- The new part is never a link, control or keyboard stop. The supplied Button/Link remains the only action, with its existing focus, keyboard, touch and target rules. No live region or announcement is introduced; no information depends on the badge's black background. For a named image, the alternative must convey meaningful information even if the asset does not load.

## 6. Appearance

| Axis | Proposed rule | Limits |
| --- | --- | --- |
| Mark presentation | New contained image, existing custom wordmark or no mark | No new card or part `variant`, `size` or `tone`. No automatic square crop. |
| Image fit | Fit within the slot's existing `max-h-16` and `max-w-[calc(var(--space-24)*2)]` cap (153.6 × 51.2 CSS px, width × height) and the narrower space the row allows | Preserve intrinsic aspect; no stretching, cropping or obscuring the eyebrow. Use the existing token cap and static contain/shrink utilities scoped to the new part. Maintain the approved 153.6 × 51.2 px width × height obligation for consumer wordmarks. |
| Website square badge | Recommended: consumer provides a square logo asset already backed in black | The part paints no plate, tint, border, sheen or shadow of its own. The art is not a new Material recipe, color token, or package default. |

Leave the v0.2 `surface-1` raised frame, `surface-2` band and hairline through existing `surfaceVariants`, 76.8/83.2 px fixed band below/at 48rem, 12.8 px local two-line eyebrow, body and pinned action unchanged. The approved 48rem grant is local to CommunityCard. No dynamic CSS geometry: HTML intrinsic metadata is not inline styling. No additional token or dependency required for the recommended route. If the owner instead wants the system to paint a black plate behind transparent art, confirm a **mark-specific Material recipe and semantic token mapping** before planning it; any new token or value in `packages/tokens/src/theme.css` is Pending separate owner confirmation. Neither a modal scrim nor the future website surface recipe is a badge token by default.

Keep root and legacy mark/action `className` limits and recognized layout-only `cn()` precedence; no new image class merge, arbitrary CSS override, or legacy migration. **No stylesheet** or additional module. In the six existing file roles: `types.ts` declares type/English controls/static CVA, `useCommunityCard.ts` derives validated part props/classes, `CommunityCard.tsx` renders the part, `CommunityCard.test.tsx` and `CommunityCard.stories.tsx` cover the delta and preservation, and `index.ts` exposes the named exports.

### Expected-design visual reference

| Visual ID | Proposed component-zone capture | Source / status |
| --- | --- | --- |
| VIS-01 | Stack & Flow CommunityCard with square black-backed logo in its trailing mark; same band/body/action with and without mark | [Owner's Pulso description](https://github.com/egdev6/egdev-design-system/issues/397#issuecomment-7275346918) is textual context; approved artwork and identifiable preview/version Pending. |
| VIS-02 | Wide/tall image plus unchanged custom wordmark at narrow and wide sizes | Approved comparison source, image and adoption Pending. The v0.1 glass capture is not evidence for this amendment. |

Propose 390, 767, 768 and 1280 CSS-px viewports (16 px browser initial font for the breakpoint comparison), component crops and dark theme. Agree on exact viewport heights, device scale, browser/version, loaded fonts, motion/transparency settings and approved source, then obtain read-only hosting and browser permission before real Playwright MCP captures. Record crop, provenance, date/tool and exact PNG hashes in the spec and separate metadata per [capture guide](../../../design/README.md); owner adoption is separate. No authorized identified preview or approved Stack & Flow file was supplied for this draft. Capture Pending; visual conformity **Not evaluated**.

## 7. Acceptance criteria

All checks below are planned, not observed. Stories supplement rather than replace tests.

| ID | Observable promise | Planned check / story | Observed evidence |
| --- | --- | --- | --- |
| CCM-01 | The public part and type render one native image in the existing trailing slot, with explicit source, alt and numeric attributes, no new wrapper or forwarding of unsupported props. | Public import, render and type cases (including missing inputs and unsupported ref/children); nested/direct-fragment composition; `WithMarkImagePart`. | Pending |
| CCM-02 | Invalid inputs render no image; a failed valid resource has only native behavior; absence/loading/failure does not change the fixed band or body/action position. | Public render and injected-prop cases for §4; deferred/failed image and matched geometry in a real browser. | Pending |
| CCM-03 | Named images expose the supplied name; decorative images are excluded from the accessibility tree; the heading still names the card, and only the action is tabbable. | Role/name/tree assertions and user-event tab sequence; named and decorative image stories; browser accessibility review. | Pending |
| CCM-04 | Square, wide and tall artwork visibly preserves ratio and fits without overlap at the approved caps; the local eyebrow clamp, band heights, Surface paint, title wrapping and action alignment remain. | Built-CSS and browser geometry for paired cards, narrow/wide widths, both sides of 48rem, and long eyebrow; VIS-01/02. | Pending |
| CCM-05 | Existing raw image/custom wordmark/mark omission, fragment partition, article semantics, supported layout merges and action remain compatible. | Preserve public DOM, class-merge and tab tests; `WithImageMark`, `WithWordmarkMark`, `LongEyebrow`, `Widths`. | Source inspection only; rerun Pending |
| CCM-06 | The part ships with static token-backed utilities and documented controls, without package artwork, dependency additions, or a new stylesheet. | Real docgen/enhancer and browser Controls (source/alt text, dimensions numeric); packed React 18/19 export, render and CSS checks without a consumer Tailwind compiler. | Pending |
| CCM-07 | Adoption replaces only the Stack & Flow text mark with the owner-confirmed black-backed square asset and does not require a raw image in the website call site. | Owner's Storybook check, then consumer markup/asset review and comparison with VIS-01 when separately authorized; no #609 card styling. | Asset and verification Pending |

### Spec closure and blocking decisions

| ID | Owner choice | Recommendation |
| --- | --- | --- |
| CC-D1 | Approve the four-input `CommunityCardMarkImage` inside the existing slot and keep its existing custom wordmark option, or retain recipe-only composition without a part (leaves the #397 API request unmet). | Approve the additive part; retaining the slot avoids a breaking wordmark migration. |
| CC-D2 | Adopt a consumer-owned black-backed square logo (confirm the approved asset/rights and intrinsic dimensions), or request a separate painted-plate proposal before planning the consumer swap. If the asset is unavailable, leave the existing text mark until approved artwork is available. | Use the approved asset with empty alt when it duplicates the heading. Do not block the generic part on inventing artwork. |
| CC-D3 | Approve this exact snapshot with captures explicitly Pending, or defer approval until a comparable source/capture is available. | Review the contract now; capture and adopt visual references before the owner Storybook handoff. |

Seven blocks and checks are drafted; decisions, visual evidence and scoped approval are not closed. #397 is the request, not a replacement for canonical #281. Keep historical snapshots unchanged; adopting later visuals must bind a recoverable snapshot with their hashes. Once these decisions are recorded, request a separately approved implementation plan and owner Storybook verification before an issue-scoped PR. No GitHub mutation, code, token, dependency or asset change is authorized by this draft.
