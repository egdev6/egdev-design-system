# SectionNav v0.5 — Pulso dock glass and type

- **Amends:** [SectionNav v0.4](../v0.4/spec.md), only the named dock presentation. Canonical component issue [#301](https://github.com/egdev6/egdev-design-system/issues/301) is retained.
- **Approval:** [Wave 2](../../../proposals/website-vi/pulso-parity-wave-2.md) and [T7 dock](../../../proposals/website-vi/t7-section-nav.md), [L18–L19](../../../../odd/tasks/pulso-parity.md#log). New expected-design capture hashes are pending.

- **Snapshot identity:** `version: v0.5`; `contentSHA256: 8177b3b3b10770fa90ce3b768d8418525628befe23654b77af6d8c8a848294db`; `visualHashes: Pending`; `approvalReference: L18 (approved delta), L19 (implementation)`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/301`; `latestPublishedComment: Pending`.
- **Hash definition:** SHA-256 of the UTF-8 payload from `## 1. Purpose and scope` through EOF, including its final LF.

## 1. Purpose and scope

Reuse the existing fixed SectionNav, Surface, Popover and ProgressBar for the Pulso reference dock. Do not introduce a second navigator or change Grafito.

## 2. Anatomy and composition

The pill Surface holds the named disclosure and separate native next link. The actual portalled PopoverContent paints the plain ordered index; its list element does not paint a second layer. The progress layer clips to the pill, independently of controls and focus.

## 3. Public API

No new prop, state, marker, export or registry convention. `activeId` remains `active-section-id`; `value` is host supplied. Disclosure props, callbacks, visible/named fallback, link and layout-only className contracts are unchanged.

## 4. Behavior

Only explicit disclosure opens the index. Hover and actual open state affect the pill paint, not navigation or focus ownership. Keep controlled/uncontrolled requests, the wrapped next destination, and the empty/unmatched paths unchanged. Let the existing ProgressBar clamp and display the supplied value.

## 5. Accessibility

Keep native names, order, Radix dismissal/focus restoration and the current-location underline. Preserve at least 44px dock hit targets and allow localized names to reflow without clipping focus. Progress stays decorative and hidden from assistive technology; hosts still supply equivalent text. A document-root capability is required for translucent fixed and portalled paint; use opaque/forced-colors fallbacks when required and no added motion.

## 6. Appearance

- Pill: .86 fill, 16px backdrop blur, red .22 rim and black elevation plus base glow. At hover/open use red .45 and active glow (P:622–623). Keep safe areas, opaque fallback and no decorative glow without qualification.
- Pill minimums: 52px and 46px at ≤520px, from the approved spacing arithmetic. Children fit the inner box after the rim and grow for wrapping (P:622,655). Name/number are display family, 800, 19px/22px and 18px respectively, both 16px compact. Name is uppercase white, number tabular neon, with .08em and .06em tracking. Separator is 1×18px red .45 (P:624–628,655).
- Index: separate .92 fill, red .22 rim and black shadow, no pill halo. Use 20px corners, 8px padding and a 230px minimum that can shrink in Radix availability and safe areas. Row labels retain case, body family 15px/600 and the current underline alongside red .12 (P:641–654).
- The existing 2px Pulso edge progress track and brand fill remain square-ended, clipped only in their decorative layer (P:639–640). No stylesheet or extra implementation module.

## 7. Acceptance

| ID | Promise | Check |
| --- | --- | --- |
| SN5-01 | Pill and actual portal have independently scoped glass and opaque/system fallbacks. | DOM state and candidate CSS assertions. |
| SN5-02 | Type and minimums match the scoped recipes; index stays plain, case-preserving and safe-area bounded. | Public parts and compact/long RTL stories; browser geometry pending. |
| SN5-03 | Progress, focus, wrapping next, dismissal and Grafito are preserved. | Existing SectionNav/Popover/ProgressBar regressions. |

Expected-design provenance: P/M in the approved proposals. Visual conformity: **Not evaluated**.

## Amendment (#698 S1, 4 December 2026)

Pulso glass no longer waits on `prefers-reduced-transparency`. The recipes were gated by `@media (not (prefers-reduced-transparency: reduce)) and (not (forced-colors: active))`, which is false in browsers without the feature (Firefox), so the opaque fallback always won there ([#698](https://github.com/egdev6/egdev-design-system/issues/698) item 1). It covers the dock pill (fill, filter, resting glow and hover/open glow) and the dock list (fill and filter). Glass now applies by default inside the existing bound and support gates; `(prefers-reduced-transparency: reduce)` restores the opaque fill, no filter and the plain elevation without the glow, `(forced-colors: active)` restores system paint, and both together keep system paint. Each override repeats the glass selector and variant chain, so it has the same specificity and is emitted later; one media list covers both preferences where the opaque and system values are the same. A scratch real-browser comparison (Chromium 159 and Firefox 159; rest, hover, active and keyboard focus; bounded, unbounded and Grafito hosts; each combination of normal, reduced transparency and forced colors) found no resolved-style difference in Chromium and Firefox 159 without the media feature resolving like Chromium. It is not a committed test. Grafito, unbounded Pulso hosts, the no-filter fallback and every other value are unchanged. This is an amendment, not a new snapshot: the identity above stays that of the approved version. Evidence: `packages/ui/src/test/glass-gate-form.test.ts`, `packages/ui/src/test/pulso-glass-gate.css.test.ts` and `SectionNav.test.tsx`.

## Amendment (#698 S6, 4 December 2026)

The Pulso open index shows the Pixel and the zone number of every row ([#698](https://github.com/egdev6/egdev-design-system/issues/698) item 6, [S6](../../../../odd/tasks/pulso-698.md#specs)). [v0.4 §2](../v0.4/spec.md) promised "no visible Pixel or number in the list" (Pixel `display:none`, number visually hidden) and [T7](../../../proposals/website-vi/t7-section-nav.md) kept that plain link list; the consumer asked for the Grafito rows' icons and numbers with the Pulso row finish. This reverses only that promise (v0.4 SN4-03's "plain links" keep meaning ordered, named links with the current cue), not the rest of the plain index. The number was already part of each row's accessible name, so names, order, the current-location cue, Radix focus and dismissal are unchanged, and the disclosure chevron stays hidden in Pulso. The Pixel and the number keep their existing recipes (Pixel state from the host's active position, display-family tabular number in raised brand ink); no new color is introduced.

Each Pulso row takes the reference finish through existing tokens: radius `--radius-md` (12px in Pulso), inline inset `--space-3` and block inset `--space-2`, ink `--color-fg-secondary` (`#CCC`), and white ink (`--color-fg-default`, with a system-color twin in forced colors) on the current row, which keeps the red .12 tint, the underline and the inset focus ring. The row name drops the inherited 0.08em tracking (1.2px at 15px) for `--text-label-default--letter-spacing` (0), matching the reference's normal tracking. Grafito rows, the dock pill and every other register are unchanged; every new utility is scoped to the Pulso register.

**Row height (owner decision [L4](../../../../odd/tasks/pulso-698.md#log), 4 December 2026).** The reference row measures 41.25px (`pulso.html` P:647, M:1472–1500: a 15px line at 1.55 with 9px block padding). No existing token expressed it, so the owner approved a Pulso-scoped token, `--size-pulso-dock-row-min: 41px`, declared beside `--size-pulso-dock-list-min` in `packages/tokens/src/theme.css`. A Pulso row takes it only on fine pointers, through `[:root[data-eg-register=pulso]_&]:pointer-fine:min-h-(--size-pulso-dock-row-min)`, so touch and pointer-less devices keep the existing 56px minimum (`min-h-14`, 56px under Pulso) and the 44px minimum of §5. The Pulso row is also `box-border`, so its `--space-2` block inset sits inside those minimums, as the dock trigger recipe already does: without it, a document that ships no border-box reset (the library ships no preflight) measured the rows at the minimum plus the 16px inset: 72px without a fine pointer, and 57px once the fine rule applies (by arithmetic). Not applied, because the consumer did not ask for them: row hover paint, the glow on the active Pixel, and the reference's muted (`#888`) and neon number ink. Visual conformity: **Not evaluated** against a captured reference. A scratch Chromium 148 pass over the production stylesheet (not a committed test) resolved a Pulso row to 12px radius, `8px 12px` inset, `rgb(204,204,204)` ink (white and `rgba(255,0,54,.12)` when current), a visible 8×12px Pixel and number, and a name with normal tracking; Grafito rows resolved as before. A second pass with the built stylesheet and tokens over a static fixture of the real row classes, under Chrome's pointer settings, resolved a Pulso row to a border-box `min-height` of 41px and a rendered height of 41px with a fine pointer, and 56px with a coarse or absent pointer; Grafito rows stayed 44.8px under every pointer type.

| ID | Promise | Check |
| --- | --- | --- |
| SN5-02 (clarified by #698 S6) | "Plain" means the index paints no second layer and adds no reference row engine; it no longer means that the Pixel and number are hidden in Pulso. | `SectionNav.test.tsx`, `SectionNav.css.test.tsx`. |
| SN5-04 (#698 S6) | Every Pulso row shows its Pixel and zone number, with the 12px radius, token inset, `#CCC` ink, white current row and untracked name, all scoped to the Pulso register. Grafito classes, accessible names, Pixel states and focus are unchanged. | `SectionNav.test.tsx` (public rows and exact unscoped classes), `SectionNav.css.test.tsx` (production CSS, selectors and forced-colors order); `PulsoOpen` story. |
| SN5-05 (#698 S6, L4) | Pulso rows are 41px tall on fine pointers and keep the 56px minimum on touch, with the inset inside the box. Grafito rows are unchanged. | `SectionNav.test.tsx` (public row classes), `SectionNav.css.test.tsx` (the emitted `@media (pointer: fine)` rule and the border-box), the packed browser check `SN4-03/06` in `scripts/package-consumption.test.mjs` (56px and 44.8px without a fine pointer), and the storybook preview pin in `storybook-css.test.ts`. |

## Amendment (#708)

Approved on 5 December 2026 ([#708, L2](../../../../odd/tasks/followups-708-711.md#log)). The fixed dock root uses `z-fixed` (200), tied with TopBar in the same stacking context and below the focused skip row and modal overlays. The index's Popover stacking is unchanged in stage 1; this does not add a stacking guarantee across contexts or change the dock or index API.
