# CommunityCard v0.5 — Pulso parity amendment

## Authority and scope

- Base contract: [previous version](../v0.4/spec.md); promises not amended here remain in force.
- Approved delta: [S3 / T13 and S4 / T14](../../../../odd/tasks/pulso-parity.md#specs), the [Wave 2 adoption table](../../../proposals/website-vi/pulso-parity-wave-2.md#adoption-one-component-contract-at-a-time) and [T7 CommunityCard](../../../proposals/website-vi/t7-community-card.md); [L18](../../../../odd/tasks/pulso-parity.md#log) (batch approval and tokens) and [L19](../../../../odd/tasks/pulso-parity.md#log) (separate plan gate waived; include the plan in the PR). This snapshot records the approved scope, not a new approval or visual adoption.
- **Snapshot identity:** `version: v0.5`; `contentSHA256: 59fddb9653da2672a4e2308a47f8148c993b43f0e3b3325d1041fb371fa3e1bf`; `visualHashes: Pending`; `approvalReference: L18 (delta), L19 (implementation)`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/281`; `latestPublishedComment: Pending`.
- **Hash definition:** SHA-256 of UTF-8 bytes from the exact `## 1. Purpose and scope` heading through EOF, including its final LF.

## 1. Purpose and scope

Reuse the public CommunityCard molecule for both Discord cards. Supersede v0.4's raised band, fixed band reservation and separate signature glow in Pulso only. Retain the host's grid, supplied marks/actions and existing Grafito card.

## 2. Anatomy and composition

Keep the named `eg-community-card` article, structural `eg-community-card__band` and optional eyebrow/mark row, the display heading and existing body, native `eg-community-card__mark-image` and `eg-community-card__action`. No new node, slot, marker, or behavior. The supplied action owns its own native or Radix semantics.

## 3. Public API

Retain `title`, `level`, `eyebrow`, free copy, mark, image and action APIs and the existing layout-only `className` surfaces. Native forwarding, exports and protected naming remain. No featured or other prop, ref or `asChild`. Existing [registry](../../../../skills/_shared/prop-naming.json) IDs are `heading-title`, `heading-level` and `heading-eyebrow`; no change to `visual-treatment` or any convention/exception.

## 4. Behavior

Both cards use the same resting Pulso finish. No hover paint or new activation. Uncertified or unsupported hosts use the opaque fallback; absent, unknown or descendant-only registers keep Grafito paint, layout and type. In Pulso the band marker remains, but an empty header does not reserve height or an extra gap. Long titles remain fully visible and wrap naturally. Optional content and the pinned action retain the same DOM order and behavior.

## 5. Accessibility

Keep the accessible native heading/name, image alternatives and supplied action as the only tab stop. The rim and shadow are decorative. Do not assert the backdrop capability unless the [Wave 2 contrast limit](../../../proposals/website-vi/pulso-parity-wave-2.md#contrast-proof-and-safety-gate) holds; reduced transparency and forced colors use the Surface v0.2 fallbacks. Verify actual inks, focus and touch targets on the intended host.

## 6. Appearance

- **One plane:** compose the resting [Surface v0.2](../../surface/v0.2/spec.md) paint on the article: white .08, 16px blur, red .22 rim and `--shadow-card` when certified/supported. Keep the single opaque near-black fallback and system colors; remove the header fill, image, border and shadow, and remove v0.4's extra signature glow.
- **Pulso layout:** 16px gaps, 32px outer padding and a 72px top-row minimum when there is header content. At viewport widths ≤760px, use 24px outer padding and no top-row minimum (P:406–408,417). The host owns the columns. Neither higher band nor mark fit is changed in Grafito.
- **Pulso type:** uppercase display heading, weight 800 and fluid `--text-heading-section`, with scoped `--leading-pulso-community-title` (.9). Direct prose paragraphs in the body use Barlow at the Pulso body default size (16px), the existing 400 body weight token, secondary ink, `--leading-pulso-community-copy` (1.55) and `--measure-pulso-community-copy` (44ch). The measure does not affect the heading, mark, rich content or action (P:409–411; M:410–434).

Static token-backed CVA and `cn()` only. Keep the six source-file roles and existing supported host layout and merge precedence. **No stylesheet** or additional runtime module.

### Expected-design visual reference

VIS-01: co-visible Discord cards at 1440×900 CSS px @2x, one glass plane each, with loaded fonts; include narrow, long-title, opaque and Grafito controls. Provenance: T7 and Wave 2 P/M. Matched captures and actual scene/size measurements are pending. Visual conformity: **Not evaluated**.

## 7. Acceptance criteria

| ID | Promise | Check |
| --- | --- | --- |
| CC5-01 | One shared resting plane even when two cards coexist; no raised header or extra signature. | Public article/parts, emitted CSS and `PulsoCommunity`. |
| CC5-02 | Exact scoped title leading, 44ch direct prose, wide/narrow token layout without truncation. | Public structure and production CSS; `PulsoCommunityNarrow` and browser measurements pending. |
| CC5-03 | Grafito recipes, optional content, image fit, focus and pinned action remain. | Existing render suite and `GrafitoCommunity`; packed verification pending. |

## Amendment (#698 S1, 4 December 2026)

This component's own API, classes and recipes are unchanged. It composes the Surface Pulso Glass card recipe, whose gate changed: glass now applies by default inside the existing bound and support gates instead of behind `(not (prefers-reduced-transparency: reduce)) and (not (forced-colors: active))`, which is false in browsers without the feature (Firefox) ([#698](https://github.com/egdev6/egdev-design-system/issues/698) item 1). `(prefers-reduced-transparency: reduce)` restores the near-black fill with no filter or glow, `(forced-colors: active)` restores system paint, and both together keep system paint; A scratch real-browser comparison (Chromium 159 and Firefox 159) found no resolved-style difference in Chromium and Firefox 159 without the media feature resolving like Chromium. See the [Surface amendment](../../surface/v0.2/spec.md). This is an amendment, not a new snapshot.
