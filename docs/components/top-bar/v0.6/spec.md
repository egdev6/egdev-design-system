# TopBar v0.6 — Pulso scrolled glass

- **Amends:** [TopBar v0.5](../v0.5/spec.md), only the painted header. Canonical [#292](https://github.com/egdev6/egdev-design-system/issues/292).
- **Approval:** [Wave 2](../../../proposals/website-vi/pulso-parity-wave-2.md) and [L18](../../../../odd/tasks/pulso-parity.md#log); L19 records the implementation process. No new approved visual hash or published snapshot.

- **Snapshot identity:** `version: v0.6`; `contentSHA256: 10cf87db24c6f7f06f15a152b4d815cf401782c1990fac5a90991ad6bc2ee59f`; `visualHashes: Pending`; `approvalReference: L18 (approved delta), L19 (implementation)`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/292`; `latestPublishedComment: Pending`.
- **Hash definition:** SHA-256 of the UTF-8 payload from `## 1. Purpose and scope` through EOF, including its final LF.

## 1. Purpose and scope

Reuse the existing fixed header and replace its Pulso glass finish, not layout, width, routing or mobile navigation.

## 2. Anatomy and composition

The existing header owns its bottom line and paint. The row, navigation, part slots and portalled Dialog sheet retain their roles and separation.

## 3. Public API

No new or changed own props. Retain the prior naming entries for `initialBackground`, `contentWidth` and mobile navigation, and the same native state, children and layout-only merged className. Only the root backdrop capability can authorize fixed translucency.

## 4. Behavior

Explicit state still wins; the existing scroll threshold and reset still select glass when applicable. Explicit solid initial backing is retained. For a transparent unscrolled or explicitly transparent header with search/navigation, an uncertified root gets the accessible solid backing without changing `data-state`. No local assertion grants fixed glass.

## 5. Accessibility

Keep the existing navigation and sheet keyboard/focus behavior. Without a certified root or usable filter, or with reduced transparency, the glass state is opaque and filter-free. Forced colors use system paint with visible navigation focus and a non-color current cue.

## 6. Appearance

For certified resolved glass, use .55 near-black, 16px blur plus 140% saturation, a bottom-only .22 red line and no sheen, bevel or shadow (P:90–91, M:1022–1026). Otherwise, use opaque near-black with the same decorative line. Do not recolor the mobile sheet or shared overlays. Non-Pulso keeps v0.5 paint. No stylesheet or extra implementation module.

## 7. Acceptance

| ID | Promise | Check |
| --- | --- | --- |
| TB6-01 | Resolved glass attaches only the new recipe, with independent support and preference guards. | Public header DOM and CSS emission review. |
| TB6-02 | Unqualified transparent search/navigation remains readable; solid/no-control choices and explicit state are preserved. | Public fixtures; light/dark and certified stories. |
| TB6-03 | Existing geometry, focus, scrolled state, sheet and Grafito paint stay in place. | TopBar and Dialog tests; independent browser check pending. |

Expected-design provenance: P/M in the approved proposal. Visual conformity: **Not evaluated**.

## Amendment (#698 S1, 4 December 2026)

Pulso glass no longer waits on `prefers-reduced-transparency`. The recipes were gated by `@media (not (prefers-reduced-transparency: reduce)) and (not (forced-colors: active))`, which is false in browsers without the feature (Firefox), so the opaque fallback always won there ([#698](https://github.com/egdev6/egdev-design-system/issues/698) item 1). It covers the glass state: the translucent fill and the blur and saturation filter. Glass now applies by default inside the existing bound and support gates; `(prefers-reduced-transparency: reduce)` restores the opaque fill with no filter, `(forced-colors: active)` restores system paint, and both together keep system paint. Each override repeats the glass selector and variant chain, so it has the same specificity and is emitted later; one media list covers both preferences where the opaque and system values are the same. A scratch real-browser comparison (Chromium 159 and Firefox 159; rest, hover, active and keyboard focus; bounded, unbounded and Grafito hosts; each combination of normal, reduced transparency and forced colors) found no resolved-style difference in Chromium and Firefox 159 without the media feature resolving like Chromium. It is not a committed test. Grafito, unbounded Pulso hosts, the no-filter fallback and every other value are unchanged. This is an amendment, not a new snapshot: the identity above stays that of the approved version. Evidence: `packages/ui/src/test/glass-gate-form.test.ts`, `packages/ui/src/test/pulso-glass-gate.css.test.ts` and `TopBar.test.tsx`.

## Amendment (#698 S4, 4 December 2026)

The desktop navigation links were `text-body-large`, which resolves to 20px and weight 500 under the Pulso register; Pulso nav links are 15px and weight 600 (`pulso.html:96`, `.nav-links a`) ([#698](https://github.com/egdev6/egdev-design-system/issues/698) item 4). TopBar has no size option, and none is added: the Pulso register supplies the metrics.

**Change.** `topBarLinkVariants` adds two utilities scoped to the Pulso document root, `[:root[data-eg-register=pulso]_&]:text-[length:var(--text-pulso-nav-link)]` (size) and `[:root[data-eg-register=pulso]_&]:[font-weight:var(--text-pulso-nav-link--font-weight)]` (weight). They read two new Pulso-scoped tokens that the owner approved ([L3](../../../../odd/tasks/pulso-698.md#log), 4 December 2026): `--text-pulso-nav-link` (15px) and `--text-pulso-nav-link--font-weight` (600), declared once in the Pulso scope of `packages/tokens/src/theme.css`, so Grafito never resolves them (the new `TopBar.css.test.ts` pins both values and their absence from the base theme). The first draft reused the pair SectionNav's dock rows use, `--text-row-label` and `--text-label-default--font-weight`; the owner chose a dedicated pair so that nav links and dock rows can move independently. The Pulso rules out-rank `text-body-large` by specificity, not source order, and they also out-rank the `aria-[current=page]` weight of the current link, which resolves to 600 either way. Line height stays the `text-body-large` leading; the link is a full-height flex item, so it does not change the 68px row, the `gap-8` spacing, the 44.8px minimum target, the underline bar, hover or focus. Grafito keeps `text-body-large`. The compact sheet links (`topBarSheetLinkVariants`), the brand, End, search and user parts and every prop are unchanged; the Pulso reference's mobile list is a different, larger treatment and is out of scope.

**Plan (in the commit; owner waiver L19 of the pulso-parity record).** Surfaces: `types.ts`, `TopBar.test.tsx`, and the new `TopBar.css.test.ts` beside the component; no new story, because `PulsoScrollGlass` and `PulsoBoundedGlass` already render the desktop links in the Pulso document. RED: assert the public links carry the Pulso size and weight beside `text-body-large`, then compile the production stylesheet and require the two scoped declarations, their precedence over the Grafito utility, and the resolved token values. GREEN: add the two classes (first on the reused pair, then moved to the L3 pair). PRESERVE: the existing link finish, sheet, glass and focus tests; the sheet links keep `text-body-large` and gain no Pulso class.

**Evidence.** RED: `pnpm test packages/ui/src/test packages/ui/src/atoms/photo-frame packages/ui/src/organisms/top-bar` failed the two new S4 tests (the Pulso classes were absent). GREEN: the TopBar tests passed with them. **L3 swap:** RED: with the tests moved to the dedicated pair and the implementation still on the reused pair, `pnpm exec vitest run packages/ui/src/organisms/section-nav packages/ui/src/organisms/top-bar packages/ui/src/test packages/ui/src/molecules/list-item/PulsoGlass688.css.test.tsx --maxWorkers=2` exited 1 with 7 failed and 163 passed; three of the failures were TopBar's (the public links lacked the new classes, the emitted rules were missing, and the reused tokens were still referenced). GREEN: after the two-utility swap, the same command extended with the icon-button, language-switcher and social-links folders exited 0 with 13 files and 264/264. `packages/ui/src/lib/cn.test.ts` now lists `pulso-nav-link` beside the dock sizes among the Pulso-scoped sizes that are used only through length-qualified utilities. A scratch Chromium 148 pass over the built stylesheet and tokens (static fixture from the real recipe classes, not a committed test) resolved both the current and the other link to 15px and weight 600 in the Pulso document and, without `data-eg-register`, to the unchanged 16px with weights 600 and 500, identical to the result of the pre-#698 stylesheet, so Grafito is unchanged. Visual conformity to approved captures: **Not evaluated**. The TopBar usage source revisions in the prop-naming registry are refreshed for `types.ts` (no prop changed).

## Amendment (#708)

Approved on 5 December 2026 ([#708, L2](../../../../odd/tasks/followups-708-711.md#log)). Use `z-fixed` (200) on the root: it ties with SectionNav, sits above sticky headers and raised content, and sits below a focused WebTemplate skip row and modal overlays in the same stacking context. The compact sheet puts its directly enclosing portal overlay on `z-modal` (400) via `[:has(>_&)]:z-modal`. The sheet and CommandPalette share the modal layer; their DOM order breaks a tie. The supported root `className` z-index override still wins through `cn()`. No other Dialog receives a layer here, and there is no new cross-context stacking guarantee.
