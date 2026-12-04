# ProjectCard v0.5 — Pulso parity amendment

## Authority and scope

- Base contract: [previous version](../v0.4/spec.md); promises not amended here remain in force.
- Approved delta: [S3 / T13](../../../../odd/tasks/pulso-parity.md#specs), the [Wave 2 adoption table](../../../proposals/website-vi/pulso-parity-wave-2.md#adoption-one-component-contract-at-a-time); [L18](../../../../odd/tasks/pulso-parity.md#log) (batch approval and tokens) and [L19](../../../../odd/tasks/pulso-parity.md#log) (separate plan gate waived; include the plan in the PR). This snapshot records the approved scope, not a new approval or visual adoption.
- **Snapshot identity:** `version: v0.5`; `contentSHA256: 87fc11b15a6a42b841b43adcb13f23f86cf275396274a735e83c933641f2e8d3`; `visualHashes: Pending`; `approvalReference: L18 (delta), L19 (implementation)`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/275`; `latestPublishedComment: Pending`.
- **Hash definition:** SHA-256 of UTF-8 bytes from the exact `## 1. Purpose and scope` heading through EOF, including its final LF.

## 1. Purpose and scope

Reuse ProjectCard and compose the Surface v0.2 Pulso Glass recipe on its outer frame, not on its supplied artwork, code or actions. This replaces the Pulso interpretation of the solid default and hot featured frame. There is no new catalog component, variant or behavior.

## 2. Anatomy and composition

The passive named `eg-project-card` article, decorative lead/status, native heading, body, tags, code and footer keep their reading order and public markers. The optional upper well, Backdrop and Mark slots and the single scrim for a supplied backdrop keep the existing structure and ownership. No new wrapper, marker or direct Radix primitive.

## 3. Public API

Retain the [effective API](../v0.4/spec.md#3-public-api) and protected native forwarding. `variant="featured"` retains the Grafito signature and its index ink; it does not add a second outer halo in Pulso. Defaults, supported layout-only class merging, exports and the documented one-to-three footer actions are unchanged. No new prop, event, ref or `asChild`. Existing [registry](../../../../skills/_shared/prop-naming.json) usages are retained: `heading-title`, `heading-level`, `heading-eyebrow`, `decorative-index`, `leading-status-badge`, `visual-treatment` and `preset-dimensions` on ProjectCard; `accessible-name` and `collection-items` on ProjectCardCode; `collection-items` on ProjectCardTags. No new name or exception.

## 4. Behavior

Only the Pulso document root selects the new paint. In both variants hover affects rim and, where certified and supported, glow only. No added cursor, motion, event or tab stop. Uncertified or unsupported paint is opaque. Absent, unknown or descendant-only registers retain the existing default and featured finishes. Supplied slots and layout are unchanged.

## 5. Accessibility

Keep the native heading and article name, hidden decorative index/backdrop, readable status/content and independent action focus. Hosts may assert the bounded backdrop only under the [Wave 2 contrast gate](../../../proposals/website-vi/pulso-parity-wave-2.md#contrast-proof-and-safety-gate). The existing media scrim does not certify arbitrary artwork; contrast behind the ProjectCard backdrop slot is the consumer's separate responsibility. Reduced transparency and forced colors follow Surface v0.2. The rim and glow have no semantic meaning.

## 6. Appearance

Compose [Surface v0.2](../../surface/v0.2/spec.md) on the outer frame: white .08 glass, 16px blur, red .22 rim and `--shadow-card` at rest, with an opaque near-black path without blur/glow. In both variants hover uses the red .45 rim and, on usable glass, `--shadow-glow-active` **instead of** the resting shadow (P:211–215,918,934; M:125–130,248–253). Do not stack tonal sheen, the Grafito hot finish or another signature layer on the Pulso frame. Leave the inset wells, media scrim, index ink and sizes alone.

Static token-backed CVA and `cn()` preserve supported root and part layout. Keep the six source-file roles. **No stylesheet** or additional runtime module.

### Expected-design visual reference

VIS-01: standard and featured Pulso cards at rest/hover, with one optional upper-zone artwork comparison; include opaque and Grafito controls. Provenance: Wave 2 P/M at 1440×900 CSS px @2x, then narrow with loaded fonts. No comparable capture or arbitrary-artwork contrast result yet. Visual conformity: **Not evaluated**.

## 7. Acceptance criteria

| ID | Promise | Check |
| --- | --- | --- |
| PC5-01 | Both variants use the same Pulso outer paint/hover without layering the hot halo. | Public roots and Surface production CSS; `PulsoGlass` story. |
| PC5-02 | Upper and code wells, one optional scrim, existing marker/slot behavior and Grafito recipes survive. | Public render and existing variants, layout and actions coverage. |
| PC5-03 | Glass requires a bounded and supported host; opaque and forced-color paths remain readable. | Surface CSS and packed/browser verification pending. |

## Amendment (#698 S1, 4 December 2026)

This component's own API, classes and recipes are unchanged. It composes the Surface Pulso Glass card recipe and the static Chip tags (covered by the Chip amendment), whose gate changed: glass now applies by default inside the existing bound and support gates instead of behind `(not (prefers-reduced-transparency: reduce)) and (not (forced-colors: active))`, which is false in browsers without the feature (Firefox) ([#698](https://github.com/egdev6/egdev-design-system/issues/698) item 1). `(prefers-reduced-transparency: reduce)` restores the near-black fill with no filter or glow, `(forced-colors: active)` restores system paint, and both together keep system paint; A scratch real-browser comparison (Chromium 159 and Firefox 159) found no resolved-style difference in Chromium and Firefox 159 without the media feature resolving like Chromium. See the [Surface amendment](../../surface/v0.2/spec.md). This is an amendment, not a new snapshot.
