# Button v0.5 — Pulso CTA amendment

- **Amends:** [v0.4 label wrapping](../v0.4/label-wrap-amendment.md) and [v0.3 hover motion](../v0.3/hover-motion-amendment.md) in paint only.
- **Approval:** [Wave 2 Button adoption](../../../proposals/website-vi/pulso-parity-wave-2.md#adoption-one-component-contract-at-a-time), [L18](../../../../odd/tasks/pulso-parity.md#log); plan recorded under L19. Canonical [#53](https://github.com/egdev6/egdev-design-system/issues/53); this version is unpublished.

- **Snapshot identity:** `version: v0.5`; `contentSHA256: 4c52c764689d312d62bdc6b703708a7103d132a2b95e6f1ad294fefc817b84e0`; `visualHashes: Pending`; `approvalReference: L18 (approved delta), L19 (implementation)`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/53`; `latestPublishedComment: Pending`.
- **Hash definition:** SHA-256 of the UTF-8 payload from `## 1. Purpose and scope` through EOF, including its final LF.

## 1. Purpose and scope

Reuse Button and its existing primary/secondary treatments for Pulso. No other variant or register changes.

## 2. Anatomy and composition

The native/Slot root remains the whole hit target; label, icon and loading Spinner keep their roles and order. The existing `eg-btn` and icon marker stay unchanged.

## 3. Public API

No new or changed props, names, defaults, exports or registry conventions. The existing `variant` choice, `labelWrap`, ref, native forwarding and layout-only `className` keep their prior contracts. A backdrop assertion is a host capability, not a component argument.

## 4. Behavior

Only enabled, non-pressed hover can glow. Disabled, loading and pressed-only states do not have a decorative shadow. The existing press movement, activation guards, Slot and pending focus behavior stay intact.

## 5. Accessibility

Keep the separate white focus with its dark gap and no movement under reduced motion. In forced colors supply system paint and an independent focus outline. Secondary tint requires a certified dark backdrop; otherwise, use opaque near-black with its red rim and white label. Reduced transparency uses this same secondary fallback without decorative glow.

## 6. Appearance

Primary is flat neon with black text, transparent border and no image/shadow at rest. Enabled hover uses the lighter red and `--shadow-cta-hover` (P:9,15,66–68,73). Secondary uses red .12 and a red .45 rim on a qualified backdrop; enabled hover uses red .22, a neon rim and `--shadow-glow-base`. No second blur, sheen or bevel (P:9–12,69–70). Both preserve independent focus even on hover. Neutral, dark and all Grafito paint remain as before. No stylesheet or extra implementation module.

## 7. Acceptance

| ID | Promise | Check |
| --- | --- | --- |
| BTN5-01 | Primary is flat until eligible hover; focus and activation remain independent of glow. | Rendered Button paint/state tests and Pulso story. |
| BTN5-02 | Secondary uses bounded tint and hover paint, or the opaque fallback, without a second blur. | Rendered Button paint and fallback tests. |
| BTN5-03 | Existing variants, wrapping and motion retain their contracts; forced colors get independent focus. | Public behavior suite and emitted/real paint review. |

The approved proposal provides the P/M references. Browser comparison and visual conformity: **Not evaluated**.

## Amendment (#698 S1, 4 December 2026)

Pulso glass no longer waits on `prefers-reduced-transparency`. The recipes were gated by `@media (not (prefers-reduced-transparency: reduce)) and (not (forced-colors: active))`, which is false in browsers without the feature (Firefox), so the opaque fallback always won there ([#698](https://github.com/egdev6/egdev-design-system/issues/698) item 1). It covers the primary CTA hover glow and the secondary tint fills, hover border and hover glow. Reduced transparency leaves the secondary hover border as is, because the base hover rule already paints it; forced colors restore `ButtonText`. Glass now applies by default inside the existing bound and support gates; `(prefers-reduced-transparency: reduce)` restores the opaque fill and no glow, `(forced-colors: active)` restores system paint, and both together keep system paint. Each override repeats the glass selector and variant chain, so it has the same specificity and is emitted later; one media list covers both preferences where the opaque and system values are the same. A scratch real-browser comparison (Chromium 159 and Firefox 159; rest, hover, active and keyboard focus; bounded, unbounded and Grafito hosts; each combination of normal, reduced transparency and forced colors) found no resolved-style difference in Chromium and Firefox 159 without the media feature resolving like Chromium. It is not a committed test. Grafito, unbounded Pulso hosts, the no-filter fallback and every other value are unchanged. This is an amendment, not a new snapshot: the identity above stays that of the approved version. Evidence: `packages/ui/src/test/glass-gate-form.test.ts`, `packages/ui/src/test/pulso-glass-gate.css.test.ts` and `Button.test.tsx`.

## Amendment (#553, 4 December 2026)

Button keeps a visible keyboard focus indicator in forced colors ([#553](https://github.com/egdev6/egdev-design-system/issues/553)). The Material focus ring is a box-shadow, which `forced-colors: active` suppresses, and the base recipe removes the outline, so a focused Button drew nothing. Headless Chrome 148 with forced colors emulated resolved `box-shadow: none` and `outline-style: none` on every focused Button treatment in the Grafito register and on the Pulso neutral and dark treatments; only the Pulso primary and secondary treatments already drew an outline, through the Pulso-scoped utilities added in this version. This completes the forced-colors half of §5 and BTN5-03 ("forced colors get independent focus") for every treatment and register, not only the Pulso CTAs.

- **Change.** The base recipe adds four static utilities: `forced-colors:focus-visible:outline-solid`, `forced-colors:focus-visible:outline-(length:--focus-width)`, `forced-colors:focus-visible:outline-offset-(--focus-offset)` and `forced-colors:focus-visible:outline-[color:Highlight]`. They are the set LiveBand, Chip and Pagination already use, so the production stylesheet already emits all four rules. Every size and treatment, in both registers, gets a `--focus-width` line at `--focus-offset` in the `Highlight` system color, on the native button and on a slotted link, also while loading (focus is retained).
- **Cascade.** Each forced-colors rule has the same specificity as `focus-visible:outline-none` and is emitted after it in the utilities layer, so it wins; the legacy `.eg-btn:focus-visible` rule sits in the lower components layer. `outline-solid` must stay in the set: the width utility restates `outline-style` from `--tw-outline-style`, which `outline-none` sets to `none`. The Pulso primary and secondary utilities keep their own forced-colors focus rule (same values, higher specificity); nothing there changes.
- **Normal mode is unchanged.** All four rules sit inside `@media (forced-colors: active)`, and Button on its own adds no rule to the stylesheet (Chip, Pagination and LiveBand already emit the four), so a build before and after that change alone is byte-identical. The rest of the #553 batch adds forced-colors rules only, each listed in its own component's amendment; outside forced colors the whole stylesheet is unchanged. `focus-visible:outline-none` and the `--shadow-focus` ring stay as they were, and the recipe carries no other outline utility outside forced colors.
- **Scope.** No prop, default, export, registry convention, token, dependency or stylesheet changes. `Collapsible` composes `buttonVariants` for its trigger and therefore receives the same outline. This is an amendment, not a new snapshot: the identity above stays that of the approved version.

Evidence: `Button.test.tsx` (`Button forced-colors focus (#553)`): the public native and slotted classes for every treatment, size and loading state, the absence of any normal-mode outline utility, and the compiled rules (selector, `@media (forced-colors: active)` condition, declarations, cascade order over `outline-none` and over the width utility). RED before the change: 13 of the new tests failed; GREEN after it: all of the file's tests pass. A scratch real-browser comparison (Chrome 148, forced colors emulated over CDP; keyboard focus on every treatment as a native button and as a slotted link, Grafito and Pulso; the base recipe from the previous commit against the new one) found every normal-mode state identical across all 804 (Grafito) and 841 (Pulso) computed properties, rest and focused; in forced colors only the focused states changed, and only `outline-style`, `outline-width`, `outline-offset` and the `--tw-outline-style` variable, to `solid`, `2px` and `2px` (the variable follows `outline-style`), drawn in the system `Highlight` color. It is not a committed test. Real Windows High Contrast themes and visual conformity: **Not evaluated**.
