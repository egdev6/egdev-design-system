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
