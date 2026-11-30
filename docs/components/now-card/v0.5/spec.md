# Component contract — NowCard v0.5

Status: Approved by the owner on 2026-11-30 (spec and implementation plan, odd/tasks/website-backlog-v2.md, L17).

- **Request / scope:** [#639](https://github.com/egdev6/egdev-design-system/issues/639), split from #609; [ODD T9, S1–S5](../../../../odd/tasks/website-backlog-v2.md#specs). Amends the [effective v0.4 contract](../v0.4/spec.md) ([approval](../v0.4/approval.md)) for the opted-in web document only. The [companion plan](implementation-plan.md) is conditional.
- **Snapshot identity:** `version: v0.5`; `contentSHA256: d985604138b43fb557abba7e0986613f6504f11dbb0642149b05e4c6423602b9`; `visualHashes: VIS-01/02 → Pending`; `approvalReference: Pending`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/276`; `latestPublishedComment: Pending for v0.5`.
- **Hash definition:** SHA-256 of UTF-8 LF bytes from the exact `## 1. Purpose and scope` heading through EOF, including the final LF. Metadata above that heading is excluded.

## 1. Purpose and scope

Build/status cards on the website should look warm and raised, with larger card titles. The consumer's streaming example should show an icon and the localized next date without a second visible text link. NowCard remains a passive current-activity article; it owns no activity types, streaming platform, localization, scheduling, link destination, or whole-card activation.

**Cataloging draft — reuse the public molecule with the inherited Pulso treatment; compose the date in the consumer.** [`NowCard`, `NowCardBody`, `NowCardFooter`, `NowCardDetail`](../../../../packages/ui/src/molecules/now-card/index.ts) are public via the [UI barrel](../../../../packages/ui/src/index.ts). The [hook](../../../../packages/ui/src/molecules/now-card/useNowCard.ts) already composes `surface-1` and a `surface-0` footer; [`types.ts`](../../../../packages/ui/src/molecules/now-card/types.ts) already connects both title densities to #612-scaled steps. This doesn't satisfy the paint or size outcome on the old Grafito-only base, but does on the recommended #608+#612 route without a new card variant. The existing `WithNextDate` [story](../../../../packages/ui/src/molecules/now-card/NowCard.stories.tsx) proves the public composition shape (detail with `time` and one labelled IconButton); it is source evidence, not a render check. A new card or footer prop would encode product content or duplicate available parts. Extraction or a new component is not needed: status, heading, body and footer remain one generic `@egdev/ui` molecule.

**Explicit reopen of [v0.4 §1 non-goals](../v0.4/spec.md#1-purpose-and-scope), pending owner approval:** v0.4 kept the card without a tone axis and ruled out changes to Surface. Reopen the **resolved outer frame and lower band paint** for the document's Pulso tonal levels only, plus the title's resolved scale. The no-public-tone-axis rule still applies, the shared Surface implementation/API and recipe calls remain unchanged, and the v0.4 badge/band recipe (R1) keeps its existing scope and defaults. Neither Badge, NowStrip, ProjectCard, StepMeter nor tokens are changed by #639. No alpha card finish, glow, extra footer part or change to app defaults.

## 2. Anatomy and composition

| Part | Native element / role | Responsibility |
| --- | --- | --- |
| `eg-now-card` | `article` | Passive elevated frame named only by the generated heading |
| `eg-now-card__badge` | Optional `span` | `statusBadge` first; existing `badge` or `band` presentation |
| Heading and `eg-now-card__body` | Native `h2`–`h6` and body `div` | Title then supplied copy; density is not heading rank |
| `eg-now-card__foot`, `eg-now-card__detail` | Optional `div` and `span` | Lower band, readable context/date and at most one supplied action (optional StepMeter rules unchanged) |

No direct Radix base, new wrapper or part marker. Date is phrasing content in the existing detail. For a required stream destination, compose the existing `IconButton asChild` (its Radix Slot owns composition) with a native anchor and an existing decorative system Icon; the card does not wrap or inspect it.

## 3. Public API

| Input | Type / default | Rule |
| --- | --- | --- |
| `title`, `level` | `string` required; `2 \| 3 \| 4 \| 5 \| 6`, default `3` | Visible name and semantic rank |
| `size` | `'md' \| 'sm'`, default `md` | Existing two densities; neither clips text |
| `statusBadge`, `statusPresentation` | `ReactNode` optional; `'badge' \| 'band'`, default `badge` | First slot, unchanged v0.4 content and presentation rules |
| `children`, `className` | Optional `ReactNode`, optional `string` | Body/footer in reading order, existing approved layout only |

Retain [v0.4](../v0.4/spec.md#3-public-api) and [v0.3 footer](../v0.3/spec.md) APIs, protected native article forwarding, no ref/asChild on NowCard, and all parts and named exports. No controlled/uncontrolled behavior or new event. Supplied action and native `time` attributes remain consumer-owned. React 18/19 compatibility awaits packed checks.

**Naming:** Checked the [registry source](../../../../skills/_shared/prop-naming.json), [generated view](../../../prop-naming.md) and [workflow](../../../../skills/_shared/component-contract.md#prop-naming-registry) by meaning, names and aliases. Retain `heading-title`, `heading-level`, `preset-dimensions`, `leading-status-badge` and `leading-status-presentation` for `title`, `level`, `size`, `statusBadge` and `statusPresentation` respectively. `section-register` is not a document selector prop; do not extend `surface-material-tone` or add `nextDate`, `streamIcon` or `titleVariant`. No new or changed own names, convention or exception needs approval. Reviewed `NowCardProps` in `types.ts` at `sha256:cb4f5e4ccf91666842b318fea264723dd64753a5e0bbef392c4f21c4ca49873a`; no source-revision change on this route.

## 4. Behavior

| Context / input | Observable result |
| --- | --- |
| Pulso root on #608+#612 | Same DOM and API; warm body and lower footer, raised title steps for `md` and `sm`; no client detection or flashed app styling |
| Missing, unknown or descendant-only register | Grafito paint and type remain v0.4; no card probes the host |
| Streaming with a known next date | Consumer supplies the complete localized label and visible date (`SIGUIENTE: <date>` in the request's Spanish locale), with the date in `<b><time dateTime="…">…</time></b>`. Use one icon alongside it and omit the former text link from markup, not by CSS. Recommend preserving a needed destination in that single icon-only anchor; if the owner chooses a date-only footer, use a decorative Icon inside the detail instead |
| No next date | Consumer omits the date detail rather than supplying a blank prefix or synthesized date. No fallback or fetching in the component; any valid remaining action is the host's decision |
| Long content or stretched NowStrip row | Wrap title/date/body at narrow measure; preserve card edges and aligned footer bands for the existing stretch cases, not equal headings across badge-present and badge-absent cards |

No new state marker, content inspection, special streaming card mode, date parsing or emitted event. Existing blank title, invalid rank/presentation, badge absence and other detail/action/StepMeter cases remain as approved.

## 5. Accessibility

The generated native heading names the article from `title`; `level` is unchanged. The date is visible text, not an icon-only status or live announcement; the consumer supplies valid `dateTime`, localized text and language where needed. A decorative glyph is hidden from assistive technology. On the linked route use the existing IconButton accessible label and native anchor behavior: one footer tab stop, visible focus, Enter activates the destination and an unclipped mobile target of at least 44 CSS px. On the passive route there is no footer tab stop. No competing or nested link, keyboard handler or announcement. Check readable text/metadata contrast ≥4.5:1 on the body/foot fills, system focus over tinted paint and forced-color operation. Motion and transparency fallbacks stay static and solid on the recommended route.

## 6. Appearance

| Axis | Proposed rule |
| --- | --- |
| Material | [#608](../../../proposals/website-iv/608-web-register.md) (`feat/608-web-register` at `dc2e2dc`) resolves the existing semantic `--color-surface-1` raised frame and `--color-surface-0` solid lower band to Pulso's warm ladder. Keep Surface's sheen, top light edge and two elevation shadows on the frame; leave the low footer and hairline, without extra elevation on the footer. No `--color-surface-pulso-card` translucent finish, glow, backdrop blur or hover lift |
| Title | Keep `text-heading-small` at `md` and `text-body-large` at `sm`. [#612](../../../proposals/website-v/612-web-type-scale.md) (`feat/612-web-type-scale` at `bb6fed7`) supplies larger computed steps (24 vs 19.2, 20 vs 16 CSS px respectively in the source), not literal sizes in the card. Preserve density hierarchy, heading rank, insets, line wrapping and independent body/metadata recipes |
| Streaming detail | Preserve the footer band and existing emphasized value/metadata recipe; the consumer composes the icon, wording, spacing and date with existing parts/tokens. English story text uses “Next:”, not built-in copy. No new layout or color override on the root or footer |

Follow the [register decision](../../../DECISIONES.md#web-and-app-registers-30-november-2026). Only the host's `:root[data-eg-register="pulso"]` selects the values. Retain root and part `className` layout-only merge through `cn()`; recognized utility conflicts only, no appearance or hiding/reordering permission. No dynamic geometry. **No stylesheet** or additional module. The six existing roles remain: `types.ts` holds API/CVA; `useNowCard.ts` composes parts; `NowCard.tsx` renders them; `NowCard.test.tsx` and `NowCard.stories.tsx` verify and explain behavior; `index.ts` retains named exports. The recommended route changes no production component file, token or dependency; any added or changed token value is pending owner confirmation.

### Expected-design visual reference

| ID | Proposed scenario (component-zone crop) | Source / status |
| --- | --- | --- |
| VIS-01 | Wide Pulso status row at compact density, plus a standard-density card; larger headings and warm frame/low footer compared to identical Grafito props | #639 cites egdev-website `egdev-foundation/reference-web/pulso.html` and `pulso-source.html`. Exact revision, crop and owner adoption Pending |
| VIS-02 | Streaming detail with icon and complete date, wide and stacked/narrow; long content wraps and the chosen action remains usable | Identified preview, date fixture and approved icon role Pending; v0.4 capture plans are not #639 evidence |

Propose dark 1440×900 and 390×844 CSS px, matching host widths where compared; include a reflow and mixed strip probe. Record source/version, loaded fonts, DPR, browser/version, motion/transparency, crop, date/tool and hashes per the [capture guide](../../../design/README.md). No source capture was authorized or adopted. Visual conformity **Not evaluated**.

## 7. Acceptance criteria

| ID | Observable promise | Planned proof | Observed |
| --- | --- | --- | --- |
| NC5-01 | Pulso warm raised frame, lower footer and larger titles at both densities; same Grafito computed style outside the root scope | Compare actual packed token/UI CSS under absent, unknown, descendant-only and Pulso register; `Sizes`, VIS-01 | Pending |
| NC5-02 | Streaming shows icon and readable localized date with valid native `time`, no separate text link and exactly the selected action/tab count | `WithNextDate` English composition, public role/name/tab/anchor checks, later separately authorized localized consumer fixture; VIS-02 | Pending |
| NC5-03 | Existing badge/band and footer variants, StepMeter, protected heading identity and reading order remain; long text wraps and valid stretched footer bands align | Preserve v0.4 suite; mixed NowStrip geometry and 320 CSS px reflow, computed focus/contrast for selected route | Pending |
| NC5-04 | No new public prop/export, Surface or token edit; packed React 18/19 renders and styles without a consumer Tailwind compiler | Existing docgen, controls, packed SSR/client and production-style checks, plus Tailwind mode | Pending |

### Owner decisions before plan approval

| ID | Choices | Recommendation |
| --- | --- | --- |
| NC-D1 | Reopen v0.4 solely for the resolved Pulso Material frame and #612 title scale, or hold for a more specific paint/title proposal after comparison | Use existing solid tones and type steps; no local tone axis, Surface edit or pixel-size override |
| NC-D2 | One labelled icon-only link retains an existing needed stream destination; or use a decorative icon and date with no footer action | Reuse the single IconButton route if retaining the current destination; confirm it is needed before adopting the actionable example. If the footer is informational only, choose the passive route. Neither renders a separate text link |
| NC-D3 | Review the written contract with VIS pending, or defer visual decisions until an identified source can be compared | Review the bounded contract now; adopt exact visual references before owner visual sign-off |

Approve the cataloging and this exact resolved spec before the separate plan gate. Prior approvals and historical snapshots stay intact; #639 does not replace canonical #276 or authorize code, captures or publication.
