# TerminalCard v0.3 — Pulso parity amendment

## Authority and scope

- Base contract: [previous version](../v0.2/spec.md); promises not amended here remain in force.
- Approved delta: [S3 / T13 and S4 / T14](../../../../odd/tasks/pulso-parity.md#specs), the [Wave 2 adoption table](../../../proposals/website-vi/pulso-parity-wave-2.md#adoption-one-component-contract-at-a-time) and [T7 TerminalCard](../../../proposals/website-vi/t7-terminal-card.md); [L18](../../../../odd/tasks/pulso-parity.md#log) (batch approval and tokens) and [L19](../../../../odd/tasks/pulso-parity.md#log) (separate plan gate waived; include the plan in the PR). This snapshot records the approved scope, not a new approval or visual adoption.
- **Snapshot identity:** `version: v0.3`; `contentSHA256: 1989c2f5bdebefd46cddca9c7a2e4aec772b01fb9e0e1d433d28120becf7bedb`; `visualHashes: Pending`; `approvalReference: L18 (delta), L19 (implementation)`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/277`; `latestPublishedComment: Pending`.
- **Hash definition:** SHA-256 of UTF-8 bytes from the exact `## 1. Purpose and scope` heading through EOF, including its final LF.

## 1. Purpose and scope

Reuse the public TerminalCard molecule for the About column; replace v0.2's tinted frame and raised title band and reopen its no-cap default for Pulso only. This is a passive definition group, not a terminal emulator or layout primitive.

## 2. Anatomy and composition

The named `eg-terminal-card` group keeps `eg-terminal-card__bar` for the supplied path/shell and decorative glyph, followed by the existing definition list and its ordered `dt`/`dd` pairs. No wrapper, extra plane, change to list columns or direct Radix primitive.

## 3. Public API

The [v0.2 API](../v0.2/spec.md#3-public-api), blank-label rejection, optional shell, status tone, caret, protected semantics and exports remain. No width prop, ref or `asChild`. The root `className` still accepts the existing outer-layout width/inline-size and constraints. The [registry](../../../../skills/_shared/prop-naming.json) usages are unchanged: `accessible-name` → `label`, `collection-items` → list `items`, `shell-label` → bar `shell`, `surface-material-tone` → row `tone`, and `terminal-caret` → row `caret`.

## 4. Behavior

Only under a Pulso document root, the default frame width is `min(100%, 420px)`: use the narrower host column, remain start-aligned in the About stack and keep `min-w-0` and the existing wrapping. A supported host width/inline-size can still replace the default; constraints operate normally. Missing, unknown and nested-only registers leave width entirely to the host. Geometry is independent of whether the backdrop is certified.

## 5. Accessibility

The label, shell/path, and ordered row texts remain visible and unchanged; the group has no tab stop. The caret remains decorative and static under reduced motion. A decorative rim or line is not a control boundary. Apply the [Wave 2 capability and contrast gate](../../../proposals/website-vi/pulso-parity-wave-2.md#contrast-proof-and-safety-gate) and retain the opaque/forced-color routes. Verify all ink on the actual background.

## 6. Appearance

Use the resting [Surface v0.2](../../surface/v0.2/spec.md) card paint: white .08 fill, 16px blur, red .22 rim and one `--shadow-card` tuple only when the backdrop is bounded and filters/preferences allow it; otherwise opaque near-black without blur or glow. No hover. The Pulso bar is transparent and has only a white .07 bottom separator (P:172–178,863; M:274–279,294–299), with no separate fill, sheen or edge shadow.

Use the existing `--container-pulso-terminal` (420px, P:172; M:286) in a static, document-scoped, zero-specificity default width on the border box. Do not layer a separate maximum-width ceiling that would defeat ordinary layout overrides. Apply paint and geometry with CVA and per-part `cn()`; keep all six source-file roles. **No stylesheet** or additional runtime module.

### Expected-design visual reference

VIS-01: bounded About column at 1440×900 CSS px @2x at rest, then stacked/narrow and wider host override; compare opaque/Grafito and reduced-motion caret. Provenance: T7 and Wave 2 P/M. Matching loaded-font capture, dimensions and contrast are pending. Visual conformity: **Not evaluated**.

## 7. Acceptance criteria

| ID | Promise | Check |
| --- | --- | --- |
| TC3-01 | Pulso resting glass/fallback on the frame and only the separator on the bar. | Public group/bar and emitted CSS; `PulsoAboutColumn`. |
| TC3-02 | 420px or available width by default, ordinary host overrides keep precedence, Grafito stays uncapped. | Public class merge and production selector/expression; packed browser geometry pending. |
| TC3-03 | Naming, ordered definitions, optional shell, caret and wrapping are unchanged. | Existing public suite, `Widths`, `LongValues` and `ReducedMotion`. |

## Amendment (#698 S1, 4 December 2026)

This component's own API, classes and recipes are unchanged. It composes the Surface Pulso Glass card recipe, whose gate changed: glass now applies by default inside the existing bound and support gates instead of behind `(not (prefers-reduced-transparency: reduce)) and (not (forced-colors: active))`, which is false in browsers without the feature (Firefox) ([#698](https://github.com/egdev6/egdev-design-system/issues/698) item 1). `(prefers-reduced-transparency: reduce)` restores the near-black fill with no filter or glow, `(forced-colors: active)` restores system paint, and both together keep system paint; A scratch real-browser comparison (Chromium 159 and Firefox 159) found no resolved-style difference in Chromium and Firefox 159 without the media feature resolving like Chromium. See the [Surface amendment](../../surface/v0.2/spec.md). This is an amendment, not a new snapshot.
