# LanguageSwitcher v0.2 — Pulso chip paint

- **Amends:** the [v0.1 contract](../v0.1/spec.md) for Pulso paint only. Canonical component issue [#391](https://github.com/egdev6/egdev-design-system/issues/391).
- **Authority:** consumer [#688](https://github.com/egdev6/egdev-design-system/issues/688), [T1 / S5 and S6, L1–L2](../../../../odd/tasks/pulso-glass-688.md); implementation plan alongside this spec per [Pulso parity L19](../../../../odd/tasks/pulso-parity.md#log).
- **Snapshot identity:** `version: v0.2`; `contentSHA256: d3e908a1157f379ff71ec99ebb7f02774a94ca57e25d50793e2c73820429c136`; `visualHashes: Pending`; `approvalReference: #688 / S5, S6 and L1–L2`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/391`; `latestPublishedComment: Pending`.
- **Hash definition:** SHA-256 of the UTF-8 payload from `## 1. Purpose and scope` through EOF, including its final LF.

## 1. Purpose and scope

Keep the composed locale pair. In Pulso replace its warm well and link paint with the chip finish. Generic Surface and Chip, other registers, and TopBar's placements keep their contracts.

## 2. Anatomy and composition

Keep the named Surface group, wrapping Cluster list, two native Chip links, optional artwork and check. Only the existing group and its own links receive scoped paint.

## 3. Public API

No new prop, default, ref, export, public part or layout-only `className` allowance. Retain `accessible-name`, `collection-items` and `leading-icon` in the [registry](../../../../skills/_shared/prop-naming.json); use the existing `aria-current="true"` for the current link.

## 4. Behavior

A Pulso document with an approved local or root backdrop can enable the translucent fill using the [Surface host assertion](../../surface/v0.2/spec.md). TopBar and portalled contexts remain subject to the [host certification rules](../../../proposals/website-vi/pulso-parity-wave-2.md#contrast-proof-and-safety-gate). The opaque fallback is used if unbounded, reduced transparency is requested, or filter support is absent. Outside Pulso the well and Chip link paint are unchanged. Link order, current-marker ownership, navigation and data validation are unchanged.

## 5. Accessibility

The check still supplements current paint. Preserve keyboard focus, link names, language attributes and target sizes. Use system paint in forced colors and keep Chip's independent focus outline and the switcher's focus underline. Neither the subtle hairline nor translucency provides the focus indicator. No blur or motion is added.

## 6. Appearance

Apply `--color-bg-pulso-chip` (white .04) and the subtle line to both the container and the current option, without warm gradients or inset shadows. The other option stays transparent over the group, with no warm hover fill. Use solid near-black for the group and current option when the chip fill does not qualify. No stylesheet. Source is the approved substitution in #688 S5, using `pulso.html` P:7,82 and the scoped [Chip v0.4](../../chip/v0.4/spec.md) precedent; Pulso has no LanguageSwitcher reference. Visual conformity: **Not evaluated**.

## 7. Acceptance

| ID | Promise | Check |
| --- | --- | --- |
| LS2-01 (S5) | Qualified Pulso group and current link use the white .04 chip fill, subtle rim and no warm image or bevel. | Public pair and production CSS; `PulsoChipPaint` story. |
| LS2-02 (S6) | Opaque/system fallbacks and the focus/current distinctions are retained; Grafito and standalone Chip/Surface are unchanged. | Emitted selector, media and support checks and existing locale navigation tests. |

## Amendment (#698 S1, 4 December 2026)

Pulso glass no longer waits on `prefers-reduced-transparency`. The recipes were gated by `@media (not (prefers-reduced-transparency: reduce)) and (not (forced-colors: active))`, which is false in browsers without the feature (Firefox), so the opaque fallback always won there ([#698](https://github.com/egdev6/egdev-design-system/issues/698) item 1). It covers the group tint and the current-link tint. Glass now applies by default inside the existing bound and support gates; `(prefers-reduced-transparency: reduce)` restores the opaque fill, `(forced-colors: active)` restores system paint, and both together keep system paint. Each override repeats the glass selector and variant chain, so it has the same specificity and is emitted later; one media list covers both preferences where the opaque and system values are the same. A scratch real-browser comparison (Chromium 159 and Firefox 159; rest, hover, active and keyboard focus; bounded, unbounded and Grafito hosts; each combination of normal, reduced transparency and forced colors) found no resolved-style difference in Chromium and Firefox 159 without the media feature resolving like Chromium. It is not a committed test. Grafito, unbounded Pulso hosts, the no-filter fallback and every other value are unchanged. This is an amendment, not a new snapshot: the identity above stays that of the approved version. Evidence: `packages/ui/src/test/glass-gate-form.test.ts`, `packages/ui/src/test/pulso-glass-gate.css.test.ts` and `PulsoGlass688.css.test.tsx`.

## Amendment (#698 S5, 4 December 2026)

In Pulso the current locale reads as the secondary style ([#698](https://github.com/egdev6/egdev-design-system/issues/698) item 5, [S5](../../../../odd/tasks/pulso-698.md#specs); `pulso.html` `.btn-secondary`: `--r12` fill, `--r45` border, white text). The link marked `aria-current="true"` takes the Button secondary mapping instead of the chip finish: `--color-alpha-red-12` as the fill inside the existing bound and support gate, `--color-border-brand` (red .45) as the rim in every Pulso host, and the white ink that Chip's current recipe already gives it. This supersedes only the current-option half of §6 (the white .04 fill and subtle line for "both the container and the current option") and of LS2-01. The group keeps the white .04 chip fill and the subtle line, and the other option stays transparent over the group with the subtle line and its hover rim. Grafito, standalone Chip and standalone Surface are unchanged.

Fallbacks follow the existing chain and the Button secondary precedent. Outside a bounded host, with reduced transparency or without filter support the current link keeps its opaque near-black fill and now carries the red rim. Forced colors keep system paint, including a system border (`CanvasText`) on the same selector, emitted later. The current link gets no hover, active or glow change because it is not a button; the check still supplements the paint and focus stays independent. No new prop, default, token, stylesheet, export or registry convention. A scratch Chromium 148 pass over the production stylesheet (not a committed test) resolved the bounded current link to `rgba(255,0,54,.12)` fill, `rgba(255,0,54,.45)` border and white text, the unbounded one to `rgb(10,10,10)` with the same rim and text, the group to `rgba(255,255,255,.04)`, and the other option to a transparent fill with the `rgba(255,255,255,.07)` rim; Grafito resolved as before. Visual conformity: **Not evaluated** against a captured reference.

| ID | Promise | Check |
| --- | --- | --- |
| LS2-01 (amended by #698 S5) | The qualified group keeps the white .04 chip fill and the subtle rim. The current link no longer uses them; see LS2-03. | `LanguageSwitcher.css.test.tsx`. |
| LS2-03 (#698 S5) | In Pulso the current link paints `--color-alpha-red-12` inside the bound and support gate, `--color-border-brand` in every host, and keeps white ink. The red rules select only the native current marker and stay inside the Pulso register. | `LanguageSwitcher.css.test.tsx`: public pair and production CSS; `PulsoChipPaint` story. |
| LS2-04 (#698 S5) | The opaque fill, the system fill and the system border of the current link, and the group and other-option finish, are retained. | `LanguageSwitcher.css.test.tsx` and the shared gate rows listed in the [evidence](implementation-evidence.md#amendment-evidence-698-s5). |
