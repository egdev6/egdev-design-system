# Component contract — Link

- **Version:** v0.6
- Status: Approved by the owner on 2026-11-30 with the recommended options (odd/tasks/website-backlog-v2.md, L7). Implementation plan pending separate approval.
- **Approval / recovery:** This file is the review snapshot. [Link v0.5](../v0.5/spec.md) and [Button v0.3's no-hover-motion amendment](../../button/v0.3/hover-motion-amendment.md) remain the baseline.
- **Current situation / pending decisions:** [#607](https://github.com/egdev6/egdev-design-system/issues/607), Website VI in [#491](https://github.com/egdev6/egdev-design-system/issues/491). Source reproduction only; the shared legacy change and its parity boundary require explicit owner approval.
- **Snapshot identity:** `version: 0.6`; `contentSHA256: 4c169f18ca8e0be0151ec37dbbd664056bf5c31163be728b8dabfd0f9569ea12`; `visualHashes: VIS-01 → Pending; VIS-02 → Pending`; `approvalReference: Pending`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/61`; `latestPublishedComment: Pending (this snapshot unpublished)`.
- **Hash definition:** SHA-256 of UTF-8 bytes from the full `## 1. Purpose and scope` line through EOF, including the final LF; metadata above it is excluded.

## 1. Purpose and scope

- **Need / non-goals:** A Button slotted onto Link must not nudge the Button-owned icon on hover. Keep Link's external-link behavior and standalone arrow motion and Button's existing press feedback. Do not retune icon size, hover ink, borders, or other Link/Button treatment, nor retire the legacy bundle. The issue also reports size and color rules; those are not changes in this draft.
- **Cataloging decision — amendment (composition parity fix):** Reuse the existing Link and Button atoms in `@egdev/ui`, with a narrow correction to Link's legacy selector. `arrow={false}` alone does not work; no visual variant is needed for two existing contracts to coexist. A consumer override would target an internal icon, and a bare anchor would drop Link's built-in new-tab behavior. No extraction or new component.
- **Public evidence:** `packages/ui/src/index.ts:5,13,25` publishes Button, Icon and Link. Reviewed their React rendering, the Link/Button types and hooks, and the existing `AsChildLink`, `External`, `WithoutArrow` and `Quiet` stories. Those examples do not demonstrate the combined packed-CSS hover result.

## 2. Anatomy and composition

| Part | Responsibility | Native element / Radix primitive | Allowed content |
| --- | --- | --- | --- |
| Shared root | Button treatment on Link navigation; one focus stop | Link's `<a>` via Button's `@radix-ui/react-slot` | One Link child with a visible label and a destination |
| Button icon | Button-owned decoration, start or end | `span.eg-btn__icon[aria-hidden]` | Consumer glyph, e.g. `Icon`; existing loading replacement |
| Link additions | Optional Link-owned arrow and external notice | Decorative SVG; `@radix-ui/react-visually-hidden` notice | Existing arrow and localized text |

**Public markers:** Preserve `eg-btn`, `eg-link`, `eg-btn__icon` and `eg-icon`. No extra wrapper, marker or slot. Link has its own optional `asChild`, but the reproduction uses a native Link as Button's single slotted child.

## 3. Public API

| Prop / event | Type | Required | Default or rule | Description |
| --- | --- | --- | --- | --- |
| Button `asChild`, Link `href` | `boolean`, `string` | No; yes for native Link | `asChild` defaults to `false` | Set Button `asChild` to compose one anchor with the Link destination. |
| Button `icon`, `iconPosition` | `ReactNode`, `'start' \| 'end'` | No | No icon; `end` | Both positions keep the Button glyph stationary on hover. |
| Link `arrow` | `boolean` | No | `true` | `false` hides only Link's arrow; recommend it when Button supplies the glyph. |
| Link `external`, `newTabText` | `boolean`, `string` | No | `false`; `(opens in a new tab)` | Keep `target="_blank"`, safe deduplicated `rel` and one hidden notice when external. |

**Prop conventions:** [Source](../../../../skills/_shared/prop-naming.json), [generated view](../../../prop-naming.md), [lookup workflow](../../../../skills/_shared/component-contract.md#prop-naming-registry). No own prop change, proposed entry or exception. Existing mappings: `slot-composition` → `asChild`; `leading-icon` → `Button.icon` (existing Button scope); `icon-placement` → `iconPosition`; `trailing-arrow` → `arrow`; `new-tab-navigation` → `external`; `new-tab-notice` → `newTabText`. Reviewed unchanged `LinkProps` in `packages/ui/src/atoms/link/types.ts` (`sha256:38f79b26ada7091484423cec50726c9094c1321c51938dedbe6bcd8524ffffc9`) and `ButtonProps` in `packages/ui/src/atoms/button/types.ts` (`sha256:26547d7d24fb9a9e8f5a3850d09ef9e010dce123f62c8fcc3db7c9ccf16cb11e`).

**Native props / refs / compatibility:** No type, baseline defaults, ref forwarding, DOM or exports change. Link still forwards its anchor ref; the Slot composes onto that anchor and retains native attributes/activation. No new controlled state or event.

## 4. Behavior

- **Source reproduction (observed in source, not browser):** Compose `<Button asChild icon={<Icon name="arrow-right" />}><Link href="https://example.com" external arrow={false}>Read more</Link></Button>`. `packages/ui/src/atoms/button/Button.tsx:10–21` slots the label and the Button icon wrapper onto its child; `packages/ui/src/atoms/link/Link.tsx:21–25` renders those children independently of `showArrow`. The resulting shape is an `a.eg-link.eg-btn` with an `.eg-btn__icon` span containing `svg.eg-icon` (`packages/ui/src/atoms/icon/types.ts:108–110`). Link's `transform-none` arrow recipe (`link/types.ts:101–105`) does not attach to the supplied icon. Button resets the **wrapper** (`button/types.ts:104–108`), but a transform on the SVG is not inherited or canceled by that reset.
- **Matching rule:** `packages/ui/src/styles/legacy/bundle.css:88–92` sets an icon transition at line 88 and hover root color/border at line 89. At line 90, both `.eg-link:hover .eg-icon` and `.eg-link.is-hover .eg-icon` reach the Button SVG and apply `transform: translate(2px,-2px)`. The bundle is present in the package's components layer (`packages/ui/src/styles/index.css:10–12`).
- **Proposed result:** Hover entry, hover exit and the existing legacy `.is-hover` fixture do not displace the Button glyph. This governs the Button-owned icon, not a second, Link-owned arrow the caller chooses to leave on. Uncomposed Link hover, button press, focus, loading/disabled behavior and native navigation are unchanged; no state, event or new class is emitted.

## 5. Accessibility

One native link with its visible name and, when external, the existing localized new-tab notice; the glyph and arrow stay hidden and unfocusable. Tab/Shift+Tab and Enter are native; there is no button-role or Space-key emulation on the anchor. Preserve the existing focus ring, reduced-motion and Button disabled/loading policies. No live announcements or new touch-target promise.

## 6. Appearance

- **Variant / defaults:** Not applicable to the delta. Link `plain` (default), `quiet` and deprecated `underlined`, and all existing Button sizes/variants, retain their recipes. No token, Material, size, color, press or dynamic-geometry change.
- **Minimal proposed fix:** Keep line 90's declaration and append the zero-specificity guard `:where(:not(.eg-link.eg-btn > .eg-btn__icon *))` to the target `.eg-icon` in **both** selectors. Only exclude a glyph in Button's direct icon slot on the shared root. No `!important`, new reset, root color selector change or standalone arrow change; unchanged selectors remain in their current layer. This is a proposed exception to the legacy freeze, not permission to migrate other legacy rules.
- **Classes / files:** Existing per-part CVA and `cn()` layout merge boundaries stay unchanged; `className` is not an escape hatch for this bug. No stylesheet for Link and no extra module. The existing six file roles stay intact (types/CVA, hook, JSX, tests, stories and barrel); only the shared selector and the future regression evidence/story would change under a separate plan.

### Expected-design visual reference

| Visual ID | Image / scenario | Source and conditions | Status |
| --- | --- | --- | --- |
| VIS-01 | Pending — external Button link, Button glyph at rest and hovered; focus also shown separately | Issue's Pulso comparison is a reference lead, not an adopted visual. Propose packed-CSS story at desktop and narrow widths, normal and reduced motion. | Pending |
| VIS-02 | Pending — ordinary Link with an arrow, native Button and a CSS-only Link fixture before/after | Matched baseline and candidate component crops. Pin browser/version, viewport, DPR, theme, fonts, preferences, source revision and capture provenance before capture. | Pending |

No capture is asserted. Use the [capture guide](../../../design/README.md) and obtain separate permission/adoption; visual conformity **Not evaluated**. CSS measurements, not an image alone, prove no motion.

## 7. Acceptance criteria

| ID | Observable promise | Planned test / method | Planned story / visual check | Observed evidence |
| --- | --- | --- | --- | --- |
| LK6-01 | With a shared root and a system glyph at either position, resting, entering and settled hover and hover exit leave glyph position unchanged; forced legacy hover does not nudge it; no added reduced-motion displacement. | Real browser, built and packed CSS with no app Tailwind compiler. Compare glyph relative to root, computed `transform` and `translate` on the SVG/wrapper, and root geometry; reproduce baseline then verify candidate. | External Button Link, VIS-01 | Selector path traced above; browser pending |
| LK6-02 | One operative anchor; same destination, localized notice, safe external attributes and tab stop; Link arrow absent in this example; Button start/end glyphs remain decorative. | Extend the composed case in `Button.test.tsx`; assert role/name, target/rel, Enter and blocked activation for existing disabled/loading cases. | External Button Link, VIS-01 | Pending |
| LK6-03 | Standalone Link arrow/underline, including `quiet`, and plain legacy Link hover stay as before. Button press/focus and composed ink/icon dimensions stay at baseline. | Preserve existing Link/Button tests; packed browser before/after comparison of real hover, `.is-hover`, motion preference, focus and press; check unrelated legacy markup. | `Quiet`, native Button and legacy control fixture, VIS-02 | Pending |

### Spec closure

- [x] Source observations and proposed runtime checks are separated; the seven blocks cover the delta.
- [ ] Record the decisions below and approve the exact snapshot. Visual evidence and implementation-plan approval remain separate.

**Owner decision (blocking):** Approve this exact motion-only scope and allow the one guarded legacy selector change **conditional on parity for the unaffected cases** (recommended), or defer and leave legacy CSS intact. Size/ink or a broader legacy migration needs a separate proposal and approval, not a larger fix here. Approve the payload and agree the visual source/conditions before reference adoption; the implementation plan and owner Storybook verification are later gates. No code, token, dependency or external write is authorized.

## Amendment (#553, 4 December 2026)

Link keeps a visible keyboard focus indicator in forced colors ([#553](https://github.com/egdev6/egdev-design-system/issues/553)). The ring is a box-shadow (`focus-visible:[box-shadow:var(--shadow-focus)]`), which `forced-colors: active` suppresses, and the recipe removes the outline (`focus-visible:outline-none`), so a focused Link drew nothing. Headless Chrome 148 with forced colors emulated resolved `box-shadow: none` and `outline-style: none` on the focused link (plain, underlined and quiet, native or slotted), in both the Grafito and the Pulso registers, so nothing was drawn.

- **Change.** The base of `linkVariants` adds the four static utilities `forced-colors:focus-visible:outline-solid`, `forced-colors:focus-visible:outline-(length:--focus-width)`, `forced-colors:focus-visible:outline-offset-(--focus-offset)` and `forced-colors:focus-visible:outline-[color:Highlight]`, the set that Button, IconButton, Chip, Pagination and LiveBand already use, so the plain, underlined and quiet treatments all get the outline, and so does a slotted link, which shares the recipe.
- **Cascade.** Each rule has the same specificity as the `focus-visible:outline-none` it stands in front of and is emitted after it in the utilities layer, so it wins. `outline-solid` must stay in the set: the width utility restates `outline-style` from `--tw-outline-style`, which an outline removal sets to `none`.
- **Normal mode is unchanged.** Every added rule sits inside `@media (forced-colors: active)`; the four rules were already in the production stylesheet (Chip, Pagination and LiveBand emit them), so for this component no rule is added. The ring, the outline removal and every other class stay as they were.
- **Scope.** No prop, default, export, registry convention, token, dependency or stylesheet changes. A Button composed with a Link (#607) carries both recipes; the duplicate utilities are identical. This is an amendment, not a new snapshot: the identity above stays that of the approved version and is not recomputed for this appended section.

Evidence: `packages/ui/src/atoms/link/Link.test.tsx` (`Link forced-colors focus (#553)`): the public classes of the link in all three variants, the absence of any normal-mode outline utility, and the compiled rules with their cascade over the outline removal. RED before the change: 3 of the 6 new tests failed (the three variants lacked the four classes, while the stylesheet assertions passed because the compiled rules already existed); GREEN after it: all 36 tests of the file pass; the v0.4 class-set pins keep their original set and are now compared together with the four utilities, so the rest of the recipe is still proven unchanged. A scratch real-browser comparison (Chrome 148, forced colors emulated over CDP, real keyboard focus; the real components rendered with the production stylesheet and tokens; the base is the previous commit) over 43 scenarios in Grafito and Pulso found every normal-mode state identical across up to 856 computed properties, focused and at rest, and in forced colors only outline properties changed, the focused link resolved `solid`, 2px, offset 2px in the `Highlight` system color after the change. It is not a committed test. Real Windows High Contrast themes and visual conformity: **Not evaluated**.
