# ListItem v0.5 — Pulso editorial row paint

- **Amends:** the [editorial row contract](../v0.2/spec.md) and effective [v0.4 action-spacing amendment](../v0.4/spacing-amendment.md), only for default-status editorial row paint in Pulso. Canonical component issue [#88](https://github.com/egdev6/egdev-design-system/issues/88).
- **Authority:** consumer [#688](https://github.com/egdev6/egdev-design-system/issues/688), [T1 / S1 and S6, L1–L2](../../../../odd/tasks/pulso-glass-688.md); implementation plan alongside this spec per [Pulso parity L19](../../../../odd/tasks/pulso-parity.md#log).
- **Snapshot identity:** `version: v0.5`; `contentSHA256: 8ad180b58b911a3269bd0a4ae1ffde6224cd34172a8f730860f891cf91c59d15`; `visualHashes: Pending`; `approvalReference: #688 / S1, S6 and L1–L2`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/88`; `latestPublishedComment: Pending`.
- **Hash definition:** SHA-256 of the UTF-8 payload from `## 1. Purpose and scope` through EOF, including its final LF.

## 1. Purpose and scope

Reuse the existing raised editorial variant for Pulso's note and blog rows. This finish does not introduce a row variant, change the tonal ladder, or affect `editorial-divided`, non-default status paint or other registers.

## 2. Anatomy and composition

The existing Surface-backed root (or its Radix Slot child) owns the paint. Keep the date, body/title/meta and trailing zones, order and geometry. A linked row is still a native anchor and no wrapper is added.

## 3. Public API

No prop, default, export, marker or layout-only `className` change. Retain the [registry](../../../../skills/_shared/prop-naming.json) entries `visual-treatment`, `preset-dimensions`, `item-presentation-status`, `slot-composition` and `heading-level`. `data-eg-pulso-glass="bounded"` is the [Surface host assertion](../../surface/v0.2/spec.md), not a new ListItem prop.

## 4. Behavior

Only a default-status `variant="editorial"` row under a Pulso document root receives the new paint. A certified local or root backdrop, filter support and allowed transparency enable glass. Only the native anchor row gets the hover fill and rim; passive rows remain inert. Navigation, status ownership and reduced-motion behavior are unchanged.

## 5. Accessibility

Keep the native tab stop and a separate focus ring. Unqualified, reduced-transparency and unsupported-filter hosts get an opaque backing without blur. In forced colors use system paint and an independent `Highlight` focus outline. The rim is decorative, not a focus indicator. The host must meet the [same backdrop and ink limits](../../../proposals/website-vi/pulso-parity-wave-2.md#contrast-proof-and-safety-gate) as the prior row recipe.

## 6. Appearance

Use `--color-surface-pulso-row` (near-black .60), `--blur-glass` (16px), the subtle rim, no sheen and no decorative shadow. Qualified link hover uses `--color-surface-pulso-row-hover`; the rim uses `--color-alpha-red-22` on link hover as specified by #688 S1, superseding BlogGrid v0.3's .45 rim on these rows. The solid fallback uses `--color-primitive-neutral-950` and keeps the hover rim without glass. No stylesheet. Reference CSS: `pulso.html` P:7,10,277–278,302–303; see #688 for consumer comparisons. New comparable visuals: **Not evaluated**.

## 7. Acceptance

| ID | Promise | Check |
| --- | --- | --- |
| LI5-01 (S1) | Qualified default editorial roots use the .60/16px row finish; only links get the .22 hover rim, including inside BlogGrid. | Production CSS emitted for public rows, including owner selectors; `EditorialPulsoGlass` story. |
| LI5-02 (S6) | Ungated Pulso rows fall back to opaque, forced colors and focus remain distinct, and unrelated paint is unchanged. | Emitted capability/fallback rules plus existing variants, states and native link tests. |

## Amendment (#698 S1, 4 December 2026)

Pulso glass no longer waits on `prefers-reduced-transparency`. The recipes were gated by `@media (not (prefers-reduced-transparency: reduce)) and (not (forced-colors: active))`, which is false in browsers without the feature (Firefox), so the opaque fallback always won there ([#698](https://github.com/egdev6/egdev-design-system/issues/698) item 1). It covers the editorial row fills (resting and hover) and the filter. Glass now applies by default inside the existing bound and support gates; `(prefers-reduced-transparency: reduce)` restores the opaque fill with no filter, `(forced-colors: active)` restores system paint, and both together keep system paint. Each override repeats the glass selector and variant chain, so it has the same specificity and is emitted later; one media list covers both preferences where the opaque and system values are the same. A scratch real-browser comparison (Chromium 159 and Firefox 159; rest, hover, active and keyboard focus; bounded, unbounded and Grafito hosts; each combination of normal, reduced transparency and forced colors) found no resolved-style difference in Chromium and Firefox 159 without the media feature resolving like Chromium. It is not a committed test. Grafito, unbounded Pulso hosts, the no-filter fallback and every other value are unchanged. This is an amendment, not a new snapshot: the identity above stays that of the approved version. Evidence: `packages/ui/src/test/glass-gate-form.test.ts`, `packages/ui/src/test/pulso-glass-gate.css.test.ts` and `PulsoGlass688.css.test.tsx`.

## Amendment (#553, 4 December 2026)

ListItem keeps a visible keyboard focus indicator in forced colors ([#553](https://github.com/egdev6/egdev-design-system/issues/553)). ListItem draws its ring as a box-shadow in three conditions (the whole-row `editorial` link, the whole-row `editorial-divided` link and the `empty` action), each with `focus-visible:outline-none`; `forced-colors: active` suppresses the shadow, so a focused row drew nothing outside the Pulso register, whose editorial rows already carried their own forced-colors outline. Headless Chrome 148 with forced colors emulated resolved `box-shadow: none` and `outline-style: none` on the focused row link or empty-state action, in both the Grafito and the Pulso registers, so nothing was drawn.

- **Change.** `listItemVariants` adds the four static utilities `forced-colors:focus-visible:outline-solid`, `forced-colors:focus-visible:outline-(length:--focus-width)`, `forced-colors:focus-visible:outline-offset-(--focus-offset)` and `forced-colors:focus-visible:outline-[color:Highlight]` once for each of the three conditions, each under the same `data-[variant=…]:[&:is(a)]:` or `data-[state=empty]:` condition as its ring, so the outline lands on exactly the control that drew the ring. The Pulso editorial rules carry the same values at a higher specificity and are not touched.
- **Cascade.** Each forced-colors rule has the same selector shape, and therefore the same specificity, as the outline removal it stands in front of, and is emitted after it in the utilities layer, so it wins. `outline-solid` must stay in each set: the width utility restates `outline-style` from `--tw-outline-style`, which an outline removal sets to `none`.
- **Normal mode is unchanged.** Every added rule sits inside `@media (forced-colors: active)`; twelve new compiled rules are emitted (four for each of the three conditions), all inside forced colors. The ring, the outline removal and every other class stay as they were.
- **Scope.** No prop, default, export, registry convention, token, dependency or stylesheet changes. The `editorialRow` Pulso variant is unchanged. This is an amendment, not a new snapshot: the identity above stays that of the approved version and is not recomputed for this appended section.

Evidence: `packages/ui/src/molecules/list-item/ListItem.test.tsx` (`ListItem forced-colors focus (#553)`): the public classes of the editorial and editorial-divided link rows and of the empty-state button and link, the absence of any normal-mode outline utility, and the compiled rules (selectors, condition, declarations) with their cascade over each outline removal. RED before the change: 5 of the 6 new tests failed (the public classes of the three conditions and the compiled rules, which did not exist yet); the normal-mode test passed; GREEN after it: all 41 tests of the file pass. A scratch real-browser comparison (Chrome 148, forced colors emulated over CDP, real keyboard focus; the real components rendered with the production stylesheet and tokens; the base is the previous commit) over 43 scenarios in Grafito and Pulso found every normal-mode state identical across up to 856 computed properties, focused and at rest, and in forced colors only outline properties changed, the focused rows resolved `solid`, 2px, offset 2px in the `Highlight` system color after the change; the Pulso editorial row was already drawing the same outline and is identical before and after. It is not a committed test. Real Windows High Contrast themes and visual conformity: **Not evaluated**.
