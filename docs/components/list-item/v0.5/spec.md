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
