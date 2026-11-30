# Component contract — CommunityCard v0.4

Status: Approved by the owner on 2026-11-30 (spec and implementation plan, odd/tasks/website-backlog-v2.md, L17).

- **Request / scope:** [#640](https://github.com/egdev6/egdev-design-system/issues/640), split from #609; [ODD T9, S1–S5](../../../../odd/tasks/website-backlog-v2.md#specs). Depends on [#397 / v0.3](../v0.3/spec.md) (PR #628); preserves the [v0.2 anatomy and layout](../v0.2/spec.md) and its [responsive amendment](../v0.1/responsive-breakpoint-amendment.md) except for the Pulso paint and title below. No previous approval covers this delta. The [companion plan](implementation-plan.md) is conditional.
- **Snapshot identity:** `version: v0.4`; `contentSHA256: 264fc78796db260ab6cdfab60339e480451564bfdc8f8d1b54061c7cb13d9130`; `visualHashes: VIS-01/02 → Pending`; `approvalReference: Pending`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/281`; `latestPublishedComment: Pending for v0.4`.
- **Hash definition:** SHA-256 of UTF-8 LF bytes from the exact `## 1. Purpose and scope` heading through EOF, including the final LF. Metadata above that heading is excluded.

## 1. Purpose and scope

The Pulso CommunityCard should read as a warm raised card with a soft red glow on the chosen signature card, no inner header divider, and the complete “Gentleman Programming” name on one line in the intended desktop column. The app card and presentation remain Grafito. This is not a request for assets, a new header layout, card activation, a new grid or a change to the #397 mark. Domain names, artwork and actions stay in the consumer.

**Cataloging draft — reuse the public molecule and refine its Pulso presentation; isolate any selection API to the glow.** The [component barrel](../../../../packages/ui/src/molecules/community-card/index.ts) and [UI barrel](../../../../packages/ui/src/index.ts) expose `CommunityCard`, `CommunityCardMark` and `CommunityCardAction`. The [hook](../../../../packages/ui/src/molecules/community-card/useCommunityCard.ts) uses `surfaceVariants` for the raised root and the higher solid band; [the recipes](../../../../packages/ui/src/molecules/community-card/types.ts) apply a bottom hairline to the band and a fluid `text-title-section` title. Reuse unchanged yields the #608 tint but neither removes the line nor provides a controlled title fit or glow. Keep the molecule in `@egdev/ui`: its heading, mark, body and optional action belong together. The existing [Community grid recipe](../../web-catalog/v0.1/scene-recipes.md#community-scene) composes two co-visible cards; one register alone cannot select just one of them for the glow. Prefer a register-only finish if the approved layout has a single CommunityCard as its sole signature. If co-visible quiet peers must remain, recommend the small explicit `featured` variant below for the glow only, using the existing Material signature vocabulary. Do not select by title, child content, card order, JS or consumer paint overrides. No separate anatomy to compose, extract or ship as a new molecule.

**Baselines:** Current worktree source and `LongContent`/`Widths` stories show the pre-#397 implementation. The inspected `feat/397-community-card-mark-image` snapshot at `0c56aaa` already carries `CommunityCardMarkImage` / `CommunityCardMarkImageProps`. Use the latter on the integrated baseline, not a second copy of the image change. v0.3 excluded tint, glow, divider and title changes; reopen only those exclusions in Pulso for #640, not mark art or fit.

## 2. Anatomy and composition

| Part | Native element / role | Responsibility |
| --- | --- | --- |
| `eg-community-card` | Named passive `article` | Raised frame, header band, then body |
| `eg-community-card__band`, `eg-community-card__mark` | `div`s, optional top row | Stable band height with or without mark; optional eyebrow and one supplied passive mark; no visible bottom divider in Pulso |
| `eg-community-card__mark-image` | Native `img` from #397 | Remains inside the existing mark; no new fit, paint, input or layout |
| Heading, body, `eg-community-card__action` | Native `h2`–`h6`, `div`s | Full heading, ordered copy, optional supplied Button/Link pinned under stretch |

No direct Radix base. The single supplied action owns any Radix Slot composition, keyboard and focus. Hoist only the same direct/fragment mark children; preserve all public markers and the native tree. No ref or `asChild` on the card.

## 3. Public API

| Input | Type / default | Rule |
| --- | --- | --- |
| `title`, `level`, `eyebrow`, `children`, `className` | Existing [v0.2](../v0.2/spec.md#3-public-api) inputs | Keep the string title, rank, optional relationship and supplied content. No changed requiredness, heading-name or forwarding rules |
| `variant` **only if CC-D1 selects explicit glow** | Optional `'default' \| 'featured'`, default `default` | `featured` requests the decorative signature glow only in the Pulso document. `default`, omitted or unsupported runtime values render no glow. In Grafito both resolve to the existing appearance. No control/state semantics or forwarded attribute |
| Mark, image mark, and action props | Existing [v0.3](../v0.3/spec.md#3-public-api) inputs | Preserve native `src`, `alt`, intrinsic `width`/`height`, existing custom marks and action composition; no #640 prop or export for the mark |

Forwarding of allowed native article attributes, protected semantics, existing layouts and named exports remain as on the integrated v0.3 base. No controlled state, new callback or new named type required for the proposed inline union. React 18/19 compatibility is a planned packed check.

**Naming:** Checked the [registry source](../../../../skills/_shared/prop-naming.json), [generated view](../../../prop-naming.md) and [workflow](../../../../skills/_shared/component-contract.md#prop-naming-registry) by meaning, names and aliases. Retain `heading-title`, `heading-level`, `heading-eyebrow`. **Pending name/use approval on the explicit route:** reuse approved `visual-treatment` → `CommunityCard.variant?: 'default' | 'featured'`, following `ProjectCard`'s existing [`default` / `featured` names](../../../../packages/ui/src/molecules/project-card/types.ts) without reusing its hot recipe. This is visual emphasis, not `surface-material-tone`, `section-register`, `heading-title-variant`, status or rank. No matching alias or exception is needed; do not change the global entry or its approval. Current reviewed evidence: `source: {path: 'packages/ui/src/molecules/community-card/types.ts', symbol: 'CommunityCardProps', revision: 'sha256:f001e74ec0adbb10a144b034f878a2ee2a50cb51e6fc2c92f1ceb0205357b66e'}`. Review and hash the integrated `types.ts` when materializing any approved usage; this digest does not include #397's branch delta. On the register-only route there is no new prop name to approve.

## 4. Behavior

| Context / input | Observable result |
| --- | --- |
| Pulso root, ordinary card | Red-toned body and higher tonal header, no inner divider, typography as in §6; no glow unless this is the approved signature treatment |
| Pulso signature card | One quiet red glow behind the raised frame; never a hover/pressed state. On the explicit route, only `variant='featured'` selects it; the host picks at most one signature per visible composition, including any featured ProjectCard |
| Missing, unknown or descendant-only register | Preserve the Grafito divider, fluid title and raised frame even if `featured` is supplied on the explicit route |
| Intended wide column and reference-length name | Full heading stays visually on one line, without clipping or abbreviating the name |
| Narrow column, zoom, larger type, or longer names | Wrap the full heading, including unbroken tokens if necessary, with no overflow, clamping, ellipsis, hidden duplicate or tooltip substitute. Pinned action and mark fit retained |

No new internal state, card event, hover animation, polling or icon-only signal. Keep blank-title rejection, rank normalization, fixed-band reservation, eyebrow omission/clamp and mark/action order.

## 5. Accessibility

The complete native heading still names the `article` via its generated ID. Neither glow, divider removal nor presentation changes name, role, heading level or reading order. Keep #397's decorative/meaningful image alternatives and the existing decorative eyebrow marker. The card adds no tab stop; the single supplied action keeps name, native keyboard behavior, visible focus and an unclipped touch target in supported host compositions. Check readable text contrast ≥4.5:1 on the actual Pulso body and band fills, focus/control boundaries per their own contract and no meaning conveyed only by glow or hue. No announcement or reduced-motion effect; keep solid readability in reduced transparency and forced colors.

## 6. Appearance

- **Register and Material:** Under the [#608](../../../proposals/website-iv/608-web-register.md) `:root[data-eg-register="pulso"]` (`feat/608-web-register` at `dc2e2dc`), compose the unchanged `surface-1` frame and `surface-2` header through `surfaceVariants`. Preserve sheen, light edge, neutral outer hairline and both elevation layers. Keep the header band's tone, top edge, fixed height, padding and mark capacity; remove its **bottom border** only in Pulso, so the join is tonal, not a drawn divider. Solid tint is sufficient for the recommended route; `--color-surface-pulso-card` is an optional alpha exception, not the default and not this proposed recipe.
- **Signature exception:** Add existing `--shadow-pulso-glow` as one decorative layer to `--shadow-edge` and `--shadow-elev-1` on the approved Pulso signature card. No halo on the band, text or mark; no new border color, substituted elevation or weakened action focus. Guard the glow when the token is unavailable (including unsupported color mixing), in reduced transparency and forced colors; the normal Material edge/elevation recipe remains, subject to the system palette. No backdrop blur, opacity, handwritten glow, shared Surface change or change to #608's single-signature limit.
- **Title:** Keep display family, uppercase treatment, foreground and full native text. Use the existing fixed `--text-heading-section` step from [#612](../../../proposals/website-v/612-web-type-scale.md) (`feat/612-web-type-scale` at `bb6fed7`) instead of the fluid `--text-title-section` in Pulso only. Keep wrap opportunities so the reference name fits an approved wide host column without forcing a single line at all widths. Preserve the existing Grafito title recipe and local 48rem rules; no new threshold, fit-to-width script or reference pixel size. Confirm fit in the two-card layout with real fonts before closing the spec decision.
- **Layout and files:** Preserve root and mark/action `className` layout-only surfaces and recognized `cn()` merge precedence. Use static token-backed CVA in `types.ts` and existing `useCommunityCard.ts` per-part composition; `CommunityCard.tsx` retains native JSX, `CommunityCard.test.tsx`/`CommunityCard.stories.tsx` cover the delta, `index.ts` retains v0.3 exports. **No stylesheet** or additional module. No inline appearance, dynamic geometry, legacy migration, new token or dependency; any added or changed token value is pending owner confirmation.

### Expected-design visual reference

| ID | Proposed scenario (component-zone crop) | Source / status |
| --- | --- | --- |
| VIS-01 | Wide Pulso Community grid: full example name on one line, tonal header without an inner rule, quiet peer beside the chosen signature card if required | #640 cites egdev-website `egdev-foundation/reference-web/pulso.html` and `pulso-source.html`. Exact revision, actual column width, signature scope and owner adoption Pending |
| VIS-02 | Narrow and wide comparison with and without mark, long wrapping title and unchanged Grafito divider; fallback to solid, no glow | Matched preview and conditions Pending. #397 mark references do not establish #640 visual conformity |

Propose dark 1440×900 and 390×844 CSS px, measure actual card content width, include 767/768 for the existing local breakpoint and a zoom/reflow check. Agree on fonts, device scale, browser/version, motion/transparency and forced-color preferences, representative mark fixture, crop, tool/date and hashes per the [capture guide](../../../design/README.md). No source capture was authorized or adopted. Visual conformity **Not evaluated**.

## 7. Acceptance criteria

| ID | Observable promise | Planned proof | Observed |
| --- | --- | --- | --- |
| CC4-01 | Pulso warm frame and band; no inner divider at fixed band height; untouched Grafito paint and divider | Built/packed CSS computed styles and rects with both mark states and absent/unknown/nested-only cases; VIS-01/02 | Pending |
| CC4-02 | The chosen Pulso signature adds one glow to the full elevation; quiet peers and disabled/unsupported glow contexts do not acquire a halo or lose base Material | Public selection/fallback checks (if prop), production CSS/browser paints, one-signature grid and focus checks; VIS-01/02 | Pending |
| CC4-03 | Reference-length title occupies one complete line in the agreed wide column; at narrow width/zoom or greater length the full name wraps and remains accessible with no horizontal scrolling | Browser text rects with loaded fonts, long word and 320 CSS px reflow; role/name and rank checks; VIS-01/02 | Pending |
| CC4-04 | v0.3 raw image, mark image, custom mark, no mark, action pinning and tab order survive with no new marker, asset or native leakage | Existing render, image/metadata and browser layout checks; `Widths`, `LongContent` and matched Pulso stories | Pending |
| CC4-05 | Static design ships in native and Tailwind CSS modes; if approved, the new finite prop is documented with no new convention or unowned style permission | Real docgen/enhancer/browser Controls and packed React 18/19 SSR/client; registry usage and no-stylesheet guards | Pending |

### Owner decisions before plan approval

| ID | Choices | Recommendation |
| --- | --- | --- |
| CC-D1 | **A:** register-only glow if the approved scene has one CommunityCard and no competing signature; **B:** separate selection of a single glowing card among co-visible cards; **C:** tint-only while glow ownership is deferred (does not complete #640) | Keep tint, divider and title register-only. Prefer A when it actually satisfies the scene; for the documented two-card grid use B with `variant='featured'` only for the glow, pending explicit approval of the Material exception and scoped name/use |
| CC-D2 | Keep the tonal band without its inner line and use the fixed title step with narrow wrapping; or defer until another title/column fit is reviewed if the expected desktop measure cannot fit the example name | Use the fixed existing step, agree a real desktop column and allow full text to wrap when space is insufficient. Do not force one line at every width or clip text |
| CC-D3 | Review written contract with VIS pending; or wait for approved read-only reference, fixtures and captures before visual decisions | Review bounded changes now, confirm the comparable wide/narrow conditions and adopt their exact references before owner visual sign-off. #397 artwork remains separate |

Resolve cataloging, recipe and any naming choice before approving the exact spec; review the plan separately afterward. #640 is the consumer request, not a new canonical component issue. This draft authorizes no implementation, capture or publication.
