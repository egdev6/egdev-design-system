# Component contract — Carousel v0.6: Pulso poster rail

- **Version / status:** v0.6 implementation snapshot of the owner-approved [T7 Carousel amendment](../../../proposals/website-vi/t7-carousel.md), [S4/T14](../../../../odd/tasks/pulso-parity.md#tasks).
- **Approval / recovery:** [Pulso parity, L15 and L18](../../../../odd/tasks/pulso-parity.md#log) approve reversing v0.5’s host-track-only sizing and undimmed neighbors **in the Pulso rail only**. L19 waives separate plan approval for this task; see the [plan](implementation-plan.md). The [v0.5 spec](../v0.5/spec.md) remains in force elsewhere.
- **Snapshot identity:** `version: v0.6`; `contentSHA256: 1544bf4eef46bd0f3597b3e29b7a5f1ee09ebea15c676700e0636b2d4518f60d`; `visualHashes: VIS-01/02 → Pending`; `approvalReference: odd/tasks/pulso-parity.md, L18 (T7 Carousel delta) and L19 (plan waiver)`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/80`; `latestPublishedComment: Pending for v0.6`.
- **Hash definition:** SHA-256 of UTF-8 bytes from the exact `## 1. Purpose and scope` heading through EOF, with LF line endings and the final LF. The digest identifies this snapshot, not a hash quoted in the owner decision.

## 1. Purpose and scope

Reuse the exported Carousel molecule for a manually navigated Pulso tips rail. The host gives the rail the available section width, not the reading column. Carousel insets the header and progress while preserving native slide geometry and controls. The poster content, section and composition remain host-owned. No new carousel, autoplay, loops, cloning, coverflow, zoom or fixed-height layout.

## 2. Anatomy and composition

The existing header (name, counter, previous/next IconButtons and optional trailing action) and progress remain siblings of the scrollport. Only the scrollport takes the unwrapped section width. Retain the named group, existing native snap track, real ordered slide groups and status. TipCard owns its 2:3 cover and semantic caption; no Radix Carousel primitive or new part marker is needed.

## 3. Public API

| Existing input | Pulso interpretation |
| --- | --- |
| `trackLayout="rail"` | Center equal-width responsive posters. Supply an unwrapped host; do not force bleed with negative viewport margins. |
| `variant="current-emphasis"` | Keep the accepted frame and opt into decorative neighboring TipCard dimming on the rail only. On `full-width` it still resolves to default. |
| `actions` | One optional supplied named element after controls, including when empty. No cloning or change to its behavior. |

[Registry](../../../../skills/_shared/prop-naming.json): `carousel-track-layout`, `visual-treatment` and `trailing-actions` remain the mappings. No prop, type, default, export, ref, convention or scoped naming exception changes. Existing source-byte revisions are refreshed by parent integration.

## 4. Behavior

Use the same symmetric flex bookends, snap alignment and accepted identity. An empty track gets no bookends; a sole item and terminal items can still reach center. Controlled rejection realigns without committing or announcing. Width, breakpoints, and decorative paint do not emit navigation requests, alter drag/select behavior or change tab stops. Arbitrary slide content still remains read-only.

## 5. Accessibility

Keep the R1 border, visible counter, named controls, roving focus and status. Preserve the focus ring and forced-colors cue; in a narrow Pulso track leave inline space for the ring around the centered slide. Dimming never applies to a current or focus-within slide, in reduced motion or in forced colors. Do not mask the track, rasterized text, a Badge, the caption, arbitrary slide contents or the focus ring.

## 6. Appearance

- At rest the rail uses `--size-pulso-rail-poster`; at ≤700px use the compact token and an 18px gap; at ≥961px use the desktop token. Cap the basis at the available track size less a bounded token-backed focus allowance. Keep the 28px normal gap and 28px / 40px block padding, changing the padding to 20px / 28px at ≥961px (P:254,268,584–596). The paired bookends use the same basis as the real slides.
- Header and progress fit the centered usable row (`--content-max`, one pair of `--gutter` insets); progress retains its shorter meter cap. No negative margins or change to the default or full-width tracks.
- Use the proposal’s settled-neighbor brightness `1 − .35 = .65` on a decorative copy of the TipCard Surface background behind its contents. TipCard covers carry real post text ([current contract](../../../../packages/ui/src/molecules/tip-card/types.ts)); the filter cannot act on their pixels, and the reference edge mask is omitted rather than risking readable paint. No whole-slide filter/opacity, extra halo, depth or transform. The backing inherits the existing Surface paint.
- Use static root-scoped CVA utilities and per-part `cn()`. In Grafito, unknown registers and other layouts the prior utilities and resolved output stay in force. The placement-only `className` contract stays v0.5’s. Six component roles stay; production CSS assertions are colocated. **No stylesheet.**

### Expected-design visual reference

VIS-01: settled tips rail at the [proposal’s P/M conditions](../../../proposals/website-vi/README.md#evidence) (1440×900, DPR 2). VIS-02: narrow and RTL rail at first/last positions with visible keyboard focus. Proposed captures and hashes are pending. The source 3D, whole-poster opacity and masking of readable content are intentionally excluded. Visual conformity: **Not evaluated**.

## 7. Acceptance criteria

| ID | Observable promise | Check |
| --- | --- | --- |
| CR6-01 | Pulso rail bleeds to section edges, header/progress are constrained, responsive basis and end clearance preserve native snap. | Public render and production CSS; still measure first/middle/last/single, viewport boundaries, narrow width, RTL and no body overflow in a browser. |
| CR6-02 | Only neighboring decorative TipCard backing dims; active/focused slides, text, meaningful images and preference fallbacks are unmasked. | Production selector and declarations, accepted-state/focus regressions and `PulsoPosterRail`; still compare real focus and paint. |
| CR6-03 | Existing selection, actions, empty and focus rules survive, with no Grafito or layout changes outside the scope. | Existing public suite and original CSS rules; matched computed baseline and packed consumer pending. |
