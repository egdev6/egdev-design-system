# Component contract — Isotipo3D v0.7 projected glow amendment (#642)

Status: Approved by the owner on 2026-11-30 (spec and implementation plan, odd/tasks/website-backlog-v2.md, L17).

- **Authority:** [ODD T9, S1–S5](../../../../odd/tasks/website-backlog-v2.md#specs). [Effective base and engine recovery](../v0.4/contract-recovery.md) and [interaction amendment](../v0.5/interaction-amendment.md) stand. [v0.6](../v0.6/spec.md) is a prior local pose draft, not authority to change the renderer.
- **Snapshot identity:** `version: 0.7`; `contentSHA256: 46eb23f82c2b6a54387f8a734fd24f83ce59448d26be8b1a758f181e423515e8`; `visualHashes: Pending`; `approvalReference: Pending`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/47` (#642 is the consumer outcome); `latestPublishedComment: Pending`.
- **Hash:** SHA-256 of UTF-8 bytes from the exact `## 1. Purpose and scope` heading line through EOF, including final LF; header metadata excluded.

## 1. Purpose and scope

In [#642](https://github.com/egdev6/egdev-design-system/issues/642), the website needs a soft red glow that follows the projected isotipo instead of a visible circular halo edge. Inspect the mark in hero, chapter, lab and closing scenes; a viewer should see a diffuse falloff, not a circle, rectangle or second outline. This is a finish, not a change to light, model, animation, position, focus or layout. No card/photo glow, vignette change, grain, or pixel parity with Pulso.

**Cataloging draft — variant of the existing isotipo effect, at its HomeTemplate integration.** Isotipo3D is an atom effect (one brand mark) in `@egdev/effects`; [HomeTemplate](../../../../packages/effects/src/home-template/HomeTemplate.tsx) is the existing choreography template. The [public barrel](../../../../packages/effects/src/index.ts) exports both, but HomeTemplate does not mount the public atom: its hook calls the shared [private scene engine](../../../../packages/effects/src/atoms/isotipo3d/isotipoScene.ts). That engine allocates an additive radial halo sprite and sets its opacity on render. Unchanged reuse cannot suppress it in the projected path; filtering a wrapper would retain the sprite and affect other paint. Choose a bounded finish in the existing renderer/host, not a new wrapper, extracted engine, React component or public paint prop. It introduces no choreography to Isotipo3D.

## 2. Anatomy and composition

| Part | Native element / renderer | Contract |
| --- | --- | --- |
| Scene stack | Existing HomeTemplate root with separate ambient, vignette, isotipo canvas and content | Unchanged order and hit testing; filter never wraps content or affects ambient. |
| Projected mark | Existing alpha-enabled, viewport-fixed canvas and renderer-side confinement | Draw the mark without the legacy sprite in the opted-in composition. The glow reads the rendered alpha, not the canvas bounds. |
| No-WebGL path | Existing consumer-supplied decorative anchor fallback | Render unchanged and unfiltered, with no synthetic halo. |

No Radix primitive is needed for decorative paint. Existing `eg-home-template`, `eg-home-template-anchor`, and `eg-isotipo-3d` markers are preserved; no new public part selector. Interactive standalone Isotipo3D retains its existing semantics, refs and gestures.

## 3. Public API

**No new or changed React prop, event, export, ref or native forwarding.** When the host's document element has the existing #608 `data-eg-register="pulso"` at first paint, the **HomeTemplate** projection selects the soft finish. The document selector is not a prop, a subtree register or a live register-switch API. A missing, different or descendant-only register keeps the current finish. Standalone `Isotipo3D` stays unchanged even in a Pulso document; no app migration.

**Naming:** no proposals (reviewed [registry source](../../../../skills/_shared/prop-naming.json) and [generated view](../../../prop-naming.md)). This does not add a use of `visual-treatment` → `variant` or change the existing `effect-scene` → `scene` and `layer-opacity` → `opacity` conventions. The private sprite setting is not a prop.

## 4. Behavior

| Condition | Result | Events |
| --- | --- | --- |
| Pulso root, shipped glow token and filter supported | Only the projected canvas uses the soft glow. No old sprite behind it and no change to scene framing/depth, alpha confinement of the mark or layer handoff. | Existing HomeTemplate events only. |
| Pulso root, missing/unsupported token/filter, forced colors or reduced transparency | Bare projected mark; do not restore the circular halo, set an inline color, or borrow an app shadow. | None added. |
| Reduced motion | Same static scene and loop policy as before; any permitted glow is static on its frame. Nothing animates the filter. | None added. |
| No/failed WebGL, SSR/import pending, offscreen, zero opacity or hidden document | Preserve the existing fallback and stop/cleanup policy; no stale glow without visible painted pixels and no filter on the fallback subtree. | None added. |
| Other registers and standalone Isotipo3D | Original sprite, gestures and rendering, independent of #641 placement. | Existing callbacks only. |

## 5. Accessibility

The projected mark and glow are decorative and never a focus indicator or source of information. No pointer/touch capture, tab stop, ARIA, live region or semantic changes. Preserve visible, unobscured focus on page controls and usable contrast over the worst visible glow; keep the foreground above the effects. Suppress added decoration in forced colors and reduced transparency; no added displacement or temporal effects in reduced motion.

## 6. Appearance

- **Bounded recipe G1:** apply `filter: drop-shadow(var(--shadow-pulso-glow))` using static token-backed utilities on the existing transparent projected canvas only. The mask still confines the model; the soft falloff may extend beyond the model's confinement as decoration within the viewport, but must not show a visible mask seam or rectangle. No box-shadow on the canvas, hand-authored gradient, veil, extra WebGL pass/context, inline paint, or arbitrary CSS overrides. This is an explicit opt-in exception to the [HomeTemplate compositor's prior paint recipe](../../home-template/v0.1/owner-approval.md), not a new Material surface or permission to filter other elements.
- **Register token:** reuse `--shadow-pulso-glow` from [#608](../../../proposals/website-iv/608-web-register.md), verified in `feat/608-web-register` at `dc2e2dc` under the exact root scope and `color-mix` feature guard. This is dependency on that integration, not evidence that the branch's CSS is shipped here. No new or edited token or dependency. Keep the Material signature budget: no concurrent extra glow or doubled halo in this scene.
- **No stylesheet.** Existing HomeTemplate CVA in `types.ts` and per-part `cn()` in `useHomeTemplate.ts` apply the canvas recipe. Isotipo3D's six roles remain `types.ts` (public types/CVA), `useIsotipo3D.ts` (lifecycle), `Isotipo3D.tsx` (markup), `Isotipo3D.test.tsx` (public behavior), `Isotipo3D.stories.tsx` (examples), `index.ts` (exports). Only the already-private `isotipoScene.ts` gains the scoped engine choice; no new module or new className surface.

### Expected-design visual reference

| ID | Proposed scenario (real capture pending) | Criterion |
| --- | --- | --- |
| VIS-01 | Projected hero/chapter and lab/closing, fixed timestamps; include one near viewport/mask edge to check falloff. | ISO7-01 |
| VIS-02 | Same scene unopted and opted with reduced transparency/forced colors, plus no-WebGL fallback. | ISO7-02/03 |

Issue-cited Pulso reference provenance is not enough for adoption. Agree source/revision, then authorize captures in Chromium (version recorded), 1440×900 and 390×844 CSS px, DPR 1 and dark register, fonts loaded, motion/contrast preferences noted, crop around the active media and adjacent focusable content. Prior v0.3/v0.6 images are historical, not evidence for this finish. Hashes/adoption pending; visual conformity **Not evaluated**.

## 7. Acceptance criteria

| ID | Observable promise | Planned proof | Observed |
| --- | --- | --- | --- |
| ISO7-01 | In the Pulso host, only visible mark alpha produces a soft falloff at all four scenes; no legacy sprite, hard edge, crop seam, or focus disruption. | Projected path and emitted CSS checks; compare real browser paint, contrast and focus against VIS-01 under comparable conditions. | Pending |
| ISO7-02 | Missing/unsupported glow and reduced transparency/forced colors produce no replacement halo; reduced motion is static; no-WebGL fallback and zero-target layer do not glow. | Packed browser fallback matrix and lifecycle checks; VIS-02. | Pending |
| ISO7-03 | Non-Pulso/unknown/nested register and standalone atom preserve actual paint, behavior, callbacks and public types/markers. | Unopted and standalone before/after renderer and browser cases; VIS-02. | Pending |
| ISO7-04 | No new paint loop, measurement, resource leak or #585 lifecycle regression; glow does not introduce scroll stalls. | Existing lifecycle/projection suites and a real-browser matched glow on/off scroll trace; record results separately from visual evidence. | Pending |

### Owner decisions

1. **Approve G1 on the projected HomeTemplate path only (recommended)**, with bare-model/unchanged-fallback behavior where glow is unavailable. Extending it to standalone uses or consumer SVG fallback would require a separate accessibility and compatibility contract; defer instead of filtering opaque or interactive content.
2. **Confirm #608 is integrated** in the native and Tailwind consumers before implementation; do not copy the value from the issue or branch. Confirm the capture source and the expected falloff at confinement edges. If CSS cannot meet the appearance and scroll checks on the existing layer, stop for a bounded redesign decision.
3. Approve this exact spec and the [implementation plan](implementation-plan.md) separately, with the approved visual evidence identified. No code, capture, token or dependency change is authorized by this draft.
