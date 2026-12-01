# Component contract — ArticleFeatureCover

- **Version:** v0.3 (ArticleFeature family)
- Status: Approved by the owner on 2026-11-30 with the recommended options (odd/tasks/website-backlog-v2.md, L7). Implementation plan pending separate approval.
- **Approval / recovery:** This file is the review snapshot; preserve [ArticleFeature v0.1](../v0.1/spec.md), its [badge-name amendment](../v0.1/badge-name-amendment.md) and the [approved v0.2 description](../v0.2/approval.md).
- **Current situation / pending decisions:** [#619](https://github.com/egdev6/egdev-design-system/issues/619), Website VI in [#491](https://github.com/egdev6/egdev-design-system/issues/491). The generative cover can show a word; its media slot takes over the entire plate. This draft opens only the decorative-mark part of v0.1's mark/halo non-goal.
- **Snapshot identity:** `version: 0.3`; `contentSHA256: 6b495bdeb3ebe5f32c0b09a38f4be6af17c382837da43201de4d12cdbb4426f8`; `visualHashes: VIS-01 → Pending`; `approvalReference: Pending`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/280`; `latestPublishedComment: Pending (this snapshot unpublished)`.
- **Hash definition:** SHA-256 of UTF-8 bytes from the full `## 1. Purpose and scope` line through EOF, including the final LF; metadata above it is excluded.

## 1. Purpose and scope

- **Need / non-goals:** Allow a caller-supplied decorative mark beside the existing decorative word (e.g. `/SRC`) in the generative cover. No default isotype, halo, new plate paint, image overlay mode or second link. Copy, art and product branding stay with the consumer.
- **Cataloging decision — amendment:** Extend the existing cover of a featured-article link, a molecule in `@egdev/ui`. Reuse the existing generative well, word, `Badge`, `AspectRatio` and the separate `PhotoFrame` branch. A variant cannot supply the art. Consumer composition via `children` replaces the word; baking the word and mark into a media image would forfeit the generative layout. No new component or extraction.
- **Public evidence:** `packages/ui/src/index.ts:26,48` and the ArticleFeature folder `index.ts:1–8` publish Logo, ArticleFeature and ArticleFeatureCover. `packages/ui/src/molecules/article-feature/ArticleFeature.tsx:63–75` and `useArticleFeature.ts:125–165` show the media/plate branch and separate Badge. Inspected `types.ts:147–202`, `GenerativeCover` and `MediaCover` stories, and the cover render, media-warning and name tests.

## 2. Anatomy and composition

| Part | Responsibility | Native element / Radix primitive | Allowed content |
| --- | --- | --- | --- |
| Cover and reservation | Keep the card's first part at 16:8 (2:1) | Cover `div` and existing public AspectRatio over `@radix-ui/react-aspect-ratio` | One plate or one media element |
| Generative plate | Existing recessed well, oversized word and adjacent optional mark | Existing plate `div`; word `span`; proposed adjacent decorative `span` | Word first, one noninteractive decorative element after it |
| Media branch | Fill the same reservation instead of the plate | `PhotoFrame ratio="auto"` through existing `children` | One media child; not combined with the mark |
| Badge | Independent featured flag above either branch | Existing brand-solid Badge | Existing optional text |

The card stays a native anchor or one consumer anchor via `@radix-ui/react-slot`; no new interactive primitive. Keep `eg-article-feature`, `eg-article-feature__cover`, `eg-article-feature__meta` and `eg-article-feature__action`. The mark wrapper is internal; do not adopt the legacy `.eg-article-feature__mark` selector and its hover motion (`packages/ui/src/styles/legacy/bundle.css:365–368`).

## 3. Public API

| Prop / event | Type | Required | Default or rule | Description |
| --- | --- | --- | --- | --- |
| `coverMark` (proposed) | `ReactElement \| null` | No | Omitted; no fixed default tag | One purely decorative, unfocusable element beside a nonblank generative word. Example: unlinked `<Logo variant="mark" size="lg" />`. |
| `coverWord` | `string` | No | Blank/omitted renders no word; media wins | Existing decorative word; does not become rich content. |
| `children` | `ReactNode` | No | Documented single `PhotoFrame ratio="auto"` | Unchanged replacement-media slot; not the mark slot. |
| `badge`, `className` | `string`, `string` | No | Blank badge omitted; no extra class | Existing independent badge and documented cover layout only. |

**Prop conventions:** Searched the [registry](../../../../skills/_shared/prop-naming.json) and [generated view](../../../prop-naming.md) by meaning, name and aliases per the [workflow](../../../../skills/_shared/component-contract.md#prop-naming-registry). Keep `decorative-cover-word` → `coverWord` and the approved `cover-badge` scoped exception `ArticleFeatureCover` → `badge`. Propose `decorative-cover-mark` → `coverMark`: one noninteractive decorative artwork element beside the generative cover word, never replacement media, a badge or a source of meaning. `leading-icon` applies to label glyphs, not this cover artwork; `scene-media` is not the generative mark and `decorative-center-content` is ring-specific. Proposed, no aliases or exceptions, `approval: null` until separately approved. Component-specific type: `ReactElement | null`. Reviewed baseline `source: {path: "packages/ui/src/molecules/article-feature/types.ts", symbol: "ArticleFeatureCoverProps", revision: "sha256:7adcf6ea1db188214aaa20f1e8c9a8706ac7a7d206d5d306ac4b5bf8d71294ac"}`; the new declaration does not yet exist. Re-review and hash the changed source before recording a usage. English JSDoc `@control false` with a `@controlReason` pointing to the example story, not a manual argType.

**Native props / refs / state:** The cover still accepts only its declared inputs, not a new native pass-through, ref or `asChild` API. The card's native/Slot branches, exports and `description` stay unchanged. No managed state or emitted event.

## 4. Behavior

| Condition | Proposed result | Emitted event |
| --- | --- | --- |
| Mark and nonblank word, no media | Word then mark in the existing well; ordinary badge behavior | None |
| Omitted/null mark, or out-of-type non-element | Render the current cover without a mark wrapper | None |
| Missing/blank word, or a media child | No mark wrapper. A media child still wins; existing word/ratio warnings are unchanged, with no new mark warning. | None |

Neither slot adds a `data-state`. Preserve `data-cover="generative"` / `"media"`, media-child precedence and the current empty well. Consumer must not supply a linked Logo, focusable descendants, or meaningful content inside the mark. A React element check is not validation of a custom child's subtree.

## 5. Accessibility

The wrapper uses `aria-hidden="true"` like the decorative word; the child's image label must not enter the card name (including the default name of unlinked Logo). Logo image mode uses a named non-focusable span and does not accept `aria-hidden` on that span; the cover wrapper provides the hiding boundary without altering Logo. The mark is not a target, tab stop or accessible-name reference. Tab/Shift+Tab and Enter on the single whole-card anchor remain native. Keep visible badge text, headings/description and meaningful media alternatives in the existing name calculation; native name overrides still work. No live region or new touch target.

## 6. Appearance

- **Variant / defaults:** No new size or appearance axis. No mark means the same plate, word treatment and spacing. With a mark, put it after the word at inline end of the plate, with a token-backed gap and its own space within the reservation. At narrow widths the decorative word may clip within its area rather than overlap the mark; the card must not gain horizontal overflow. The consumer supplies art sized to fit; no dynamic inline styles or hard-coded art dimensions.
- **Tokens / Material:** Keep `surfaceVariants` for the card and the recessed well, word `text-title-display` / `text-alpha-white-07`, the 2:1 reservation, overlay badge and existing focus/reduced-motion treatment. The mark adds no paint or movement of its own. If the chosen visual needs a different scale or halo, stop for separate token/recipe approval. Do not change the app/web register or type scale.
- **Classes / files:** Static CVA in `types.ts` with `cn()` per part; no new consumer override or part class contract. Existing root/cover layout classes merge as before. `types.ts` owns API/layout, `useArticleFeature.ts` derives branch and classes, `ArticleFeature.tsx` renders; tests/stories prove the delta, `index.ts` keeps the exports. No stylesheet or extra module.

### Expected-design visual reference

| Visual ID | Image / scenario | Source and conditions | Status |
| --- | --- | --- | --- |
| VIS-01 | Pending — generative cover with word, mark and badge at wide and narrow card widths; compare no-mark and media cases | Issue's Pulso Blog comparison is a reference lead. [v0.1 VIS-01](../v0.1/spec.md#expected-design-visual-reference) is historical and is not adopted here. Agree source/revision, art scale and alignment, viewport/DPR, browser, theme, fonts, preferences and cover crop before capture. | Pending |

Follow the [capture guide](../../../design/README.md); no capture or visual approval. Visual conformity **Not evaluated**. The expected difference is the added mark in the well, not parity with the historical radial halo.

## 7. Acceptance criteria

| ID | Observable promise | Planned test / method | Planned story / visual check | Observed evidence |
| --- | --- | --- | --- | --- |
| AF3-01 | With word and mark, both appear in order inside the 2:1 generative plate; the badge remains separate. | `ArticleFeature.test.tsx` render cases, plus browser plate bounds, no-overlap and no-overflow checks at narrow/wide widths using packed CSS. | `GenerativeCoverWithMark`, VIS-01 | Pending |
| AF3-02 | Omitted/null mark or blank word produces no mark wrapper; PhotoFrame still wins even with both inputs, preserving the existing ratio and word-warning behavior. No unrelated DOM changes. | Render matrix for absence/invalid mark, marked empty well and media; preserve existing word-only, media and v0.2 description cases. | `GenerativeCover`, `MediaCover`, VIS-01 | Pending |
| AF3-03 | Named Logo does not change the card's accessible name; each anchor branch has exactly one tab stop and retains visible badge and other naming text. | Test named Logo with and without the slot, role/name and Tab/Enter on native and slotted cards; browser focus and contrast on the retained treatment. | `GenerativeCoverWithMark`, VIS-01 | Pending |
| AF3-04 | Optional slot stays a documented, non-editable control row; the package ships the static layout utilities with no consumer compiler. | Review JSDoc and real docgen/Controls; built CSS and packed React 18/19 fixtures; registry checks only after approved new usage. | `GenerativeCoverWithMark` Controls | Pending |

### Spec closure

- [x] Source observations and proposed runtime checks are separated; the seven blocks cover the delta.
- [ ] Record the decisions below and approve the exact snapshot. Visual evidence and implementation-plan approval remain separate.

**Owner decisions (blocking):** Approve only a mark paired with a nonblank generative word and never on media (recommended), or return for a separate mark-only/media-overlay scope. Separately approve or decline the proposed `decorative-cover-mark` convention. Choose/adopt the visual source, art scale and alignment for the existing well (recommend the Pulso Blog cover as reference for placement, not halo paint) under separate capture authorization. Approve a later implementation plan before source/registry work; this file authorizes no code, token, dependency or external write.
