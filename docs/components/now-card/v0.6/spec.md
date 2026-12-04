# NowCard v0.6 — Pulso parity amendment

## Authority and scope

- Base contract: [previous version](../v0.5/spec.md); promises not amended here remain in force.
- Approved delta: [S3 / T13](../../../../odd/tasks/pulso-parity.md#specs), the [Wave 2 adoption table](../../../proposals/website-vi/pulso-parity-wave-2.md#adoption-one-component-contract-at-a-time); [L18](../../../../odd/tasks/pulso-parity.md#log) (batch approval and tokens) and [L19](../../../../odd/tasks/pulso-parity.md#log) (separate plan gate waived; include the plan in the PR). This snapshot records the approved scope, not a new approval or visual adoption.
- **Snapshot identity:** `version: v0.6`; `contentSHA256: 4252ee4fcd0c2b2ab0868fcfc396e22709e957e6c3bb3e566fed326537bb805f`; `visualHashes: Pending`; `approvalReference: L18 (delta), L19 (implementation)`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/276`; `latestPublishedComment: Pending`.
- **Hash definition:** SHA-256 of UTF-8 bytes from the exact `## 1. Purpose and scope` heading through EOF, including its final LF.

## 1. Purpose and scope

Reuse the exported NowCard molecule, its badge and body/footer parts, and Surface's internal Pulso Glass card recipe. This supersedes v0.5's solid frame/painted footer and no-hover rule in Pulso only. Keep both density steps, supplied content and the native approved structure; passive paint does not make the article interactive.

## 2. Anatomy and composition

The existing `eg-now-card` article is named by its heading. The optional `eg-now-card__badge` still comes first, followed by the heading, `eg-now-card__body` and optional `eg-now-card__foot`. Keep the footer detail, optional StepMeter and supplied action on their existing parts and in their supplied order. No new wrapper, marker or direct Radix primitive.

## 3. Public API

The [v0.5 inputs and layout allowances](../v0.5/spec.md#3-public-api), native forwarding, protected semantics and named exports remain in force. No new prop, state, default, ref or `asChild`. The two host attributes are CSS scope and capability, not component input. Retain the [registry](../../../../skills/_shared/prop-naming.json) IDs `heading-title` → `title`, `heading-level` → `level`, `preset-dimensions` → `size`, `leading-status-badge` → `statusBadge` and `leading-status-presentation` → `statusPresentation`; no naming exception.

## 4. Behavior

Only the Pulso document root opts into this paint. A certified dark backdrop and usable filter are required for glass. Both densities may take the reference hover paint, with no translation, transition, pointer cursor, event or additional focus stop. Missing, unknown and descendant-only registers keep the original article and footer treatments. Title, badge and footer presence still follow the existing rules.

## 5. Accessibility

Keep the heading/name relationship, badge reading order, visible date/detail, existing focus on the supplied action and unchanged tab order. The rim and glow are decorative. Hosts can assert `data-eg-pulso-glass="bounded"` only where the [Wave 2 contrast limit](../../../proposals/website-vi/pulso-parity-wave-2.md#contrast-proof-and-safety-gate) holds; otherwise the frame is opaque. Reduced transparency, missing filter support and forced colors follow Surface v0.2. Consumer-supplied content still needs adequate contrast against the real paint.

## 6. Appearance

Use [Surface v0.2](../../surface/v0.2/spec.md) on the article: white .08, 16px blur, red .22 border and `--shadow-card` when bounded; near-black when uncertified or unsupported. The Pulso hover border is red .45 and the bounded-hover shadow **replaces** the resting shadow (P:198–202,888; M:14–19,99–104). No inherited sheen or elevation under the glass; no new motion. Inside the Pulso card the footer has transparent fill and only the white .07 top separator (`--color-border-subtle`), not a second painted plane. The established badge and status-band options are not restyled by the card.

Use static token-backed CVA and per-part `cn()`. Keep the six existing source-file roles and supported outer layout merging. **No stylesheet.** The colocated `PulsoCards.css.test.ts` checks production CSS for the card batch, not a new component runtime module.

### Expected-design visual reference

VIS-01: bounded Now card at rest/hover, with visible badge and footer, versus opaque and Grafito controls. Provenance: the approved Wave 2 P/M citations; reproduce at 1440×900 CSS px @2x with loaded fonts, then narrow. Matching capture and scene contrast: Pending. Visual conformity: **Not evaluated**.

## 7. Acceptance criteria

| ID | Promise | Check |
| --- | --- | --- |
| NC6-01 | Both densities use the adopted root paint and hover; no extra interactivity. | Public article and production CSS, including Surface fallback rules. |
| NC6-02 | The footer is transparent with a top separator under Pulso only. | Public part and emitted scoped declarations. |
| NC6-03 | Existing badge, title, body, footer, parts and Grafito paint survive. | Existing public suite and `PulsoGlass` story; packed/browser comparison pending. |

## Amendment (#698 S1, 4 December 2026)

This component's own API, classes and recipes are unchanged. It composes the Surface Pulso Glass card recipe and the Badge status tag (the tag is covered by the Badge amendment), whose gate changed: glass now applies by default inside the existing bound and support gates instead of behind `(not (prefers-reduced-transparency: reduce)) and (not (forced-colors: active))`, which is false in browsers without the feature (Firefox) ([#698](https://github.com/egdev6/egdev-design-system/issues/698) item 1). `(prefers-reduced-transparency: reduce)` restores the near-black fill with no filter or glow, `(forced-colors: active)` restores system paint, and both together keep system paint; A scratch real-browser comparison (Chromium 159 and Firefox 159) found no resolved-style difference in Chromium and Firefox 159 without the media feature resolving like Chromium. See the [Surface amendment](../../surface/v0.2/spec.md). This is an amendment, not a new snapshot.
