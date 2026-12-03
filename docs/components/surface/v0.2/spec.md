# Surface v0.2 — Pulso Glass amendment

## Authority and scope

- Base contract: [#106 v0.1](../v0.1/implementation-evidence.md); all existing promises remain in force.
- Approved delta: [Wave 2 Pulso Glass](../../../proposals/website-vi/pulso-parity-wave-2.md#named-recipe--pulso-glass), [L18](../../../../odd/tasks/pulso-parity.md#log). [L19](../../../../odd/tasks/pulso-parity.md#log) authorizes implementation with the plan in the PR.
- **Snapshot identity:** `version: v0.2`; `contentSHA256: c7127d0f17c1efacb412ba7117813a1a9418c1b89e264852a34916f1470c5e4a`; `visualHashes: Pending`; `approvalReference: L18 (approved delta), L19 (implementation)`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/106`; `latestPublishedComment: Pending`.
- **Hash definition:** SHA-256 of the UTF-8 payload from `## 1. Purpose and scope` through EOF, including its final LF.

## 1. Purpose and scope

Reuse Surface structure for the named in-flow card treatment rather than introducing a tone. The recipe is available to approved implementations within the package only. Ordinary elevated, well and floating overlay surfaces do not opt in.

## 2. Anatomy and composition

The existing Surface element or Radix Slot child retains the border box, content and native semantics. The recipe replaces its paint without creating a second layer or element. The existing `eg-surface` marker stays put.

## 3. Public API

No prop, variant, ref, export, placement override or convention changes. The five existing [registry entries](../v0.1/implementation-evidence.md#registry) are retained. The host attribute `data-eg-pulso-glass="bounded"` attests to the proposal's backdrop bound; it is not a Surface prop or a register switch.

## 4. Behavior

Only the named recipes take effect under a Pulso document root. When a certified local scope or root supplies the bound and backdrop filters are supported, the card uses glass unless transparency is reduced or forced colors are active. Evidence-backed cards may opt into hover paint; that does not make an article or section interactive.

## 5. Accessibility

Keep the existing native semantics, tab order and ref/Slot behavior. The rim and glow are decorative. For certified glass, the post-filter backdrop must meet the approved per-channel limit at each sampled pixel, and supplied ink must meet the proposal's contrast requirements. An uncertified or unsupported host receives opaque near-black. Forced colors use system surface, ink and line colors. No motion is added.

## 6. Appearance

Over a bounded backdrop: white .08, 16px blur, red .22, xl radius, and `--shadow-card` replace the old sheen and elevation (P:6,10,16,80–81). Approved hover replaces the rim and shadow with `--color-border-brand` and `--shadow-glow-active` (P:199,212,289). Otherwise use `--color-primitive-neutral-950` with no filter or glow. No stylesheet. The six-file Surface structure remains; a colocated CSS test exercises the production stylesheet, not a component module.

## 7. Acceptance

| ID | Promise | Check |
| --- | --- | --- |
| SUR2-01 | Named paint compiles under the root and bound, without sheen; only opted-in cards get hover paint. | Production CSS test and isolated story. |
| SUR2-02 | Unqualified, reduced-transparency and unsupported glass are opaque; forced colors use system paint. | Emitted selector, media and support checks; browser comparison pending. |
| SUR2-03 | Generic Surface, including Grafito, keeps its original public contract. | Existing Surface matrix plus bounded-host preservation. |

Target provenance is the approved proposal's P/M citations. Visual conformity: **Not evaluated**.
