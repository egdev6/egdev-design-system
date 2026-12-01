# Component contract — HomeTemplate v0.3 fixed-placement amendment (#641)

Status: Approved by the owner on 2026-11-30 (spec and implementation plan, odd/tasks/website-backlog-v2.md, L17).

- **Authority:** [ODD T9, S1–S5](../../../../odd/tasks/website-backlog-v2.md#specs); [v0.1 owner approval](../v0.1/owner-approval.md), [plan approval](../v0.1/plan-approval.md) and [v0.2 amendment](../v0.2/spec.md) remain authoritative except for the proposed opt-in delta. The split request is not an approval.
- **Snapshot identity:** `version: 0.3`; `contentSHA256: 8ae3ed6bc820c109f343f58c9dcfc84f017110503864c4ef6487f9c31b754ada`; `visualHashes: Pending`; `approvalReference: Pending`; `canonicalIssue: Pending` (consumer request #641); `latestPublishedComment: Pending`.
- **Hash:** SHA-256 of UTF-8 bytes from the exact `## 1. Purpose and scope` heading line through EOF, including final LF; header metadata excluded.

## 1. Purpose and scope

Amend HomeTemplate's approved scroll choreography for [#641](https://github.com/egdev6/egdev-design-system/issues/641). In the proposed opt-in, each isotipo stays in its own scene's measured media slot. Scroll can bring that slot into view and change which scene owns the layer, but it does not pull the mark out of the slot, interpolate to another slot, or drive its pose. The mark may still move from its own animation. “Fixed” here means **fixed to the slot**, not pinned to the screen: native section scrolling and host-authored sticky layout still move the slot in viewport coordinates.

**Exact amendment.** If approved, this adds an alternative to the [v0.1 contract §1, §2 and §4](../v0.1/spec.md), where both pose and anchor-box targets are continuous functions of scroll and one layer travels between anchors. The [approved travel implementation](../../../../odd/tasks/web-catalog.md#log) (L80, `homeTravel.ts`) mixes signed viewport boxes and scroll-derived poses and adds hero parallax. In fixed mode only, replace those three operations with the selected, unmodified anchor box and a scene-local rest pose. Do not change the default travel path, zone/band calculation, ambient profile interpolation, 3D/ambient exclusion, callbacks, v0.2 anchor sizing contract or [A1–A3](../v0.1/bounded-amendment.md). No scroll snapping, smoothing, added scroll length, new animation timeline, halo change or grain.

**Cataloging draft — reuse HomeTemplate with an opt-in behavior amendment.** It remains the page template in `@egdev/effects`, available with `HomeTemplateAnchor` from the [public effects barrel](../../../../packages/effects/src/index.ts). Its [hook](../../../../packages/effects/src/home-template/useHomeTemplate.ts) and [travel helper](../../../../packages/effects/src/home-template/homeTravel.ts) own the current behavior. No public setting disables travel while retaining the director and shared canvas. A cosmetic variant cannot change projection/pose. Composing standalone Isotipo3D instances would leave handoff and fallback coordination to the consumer and may multiply WebGL contexts. Extraction/new component is not needed; no `@egdev/ui` effect import.

## 2. Anatomy and composition

| Part | Native element / reason | Responsibility |
| --- | --- | --- |
| Template root and content | Existing `div` hosts | Same layer order and consumer content; no additional wrappers or landmarks. |
| Isotipo layer | One existing transparent, fixed `canvas` | Reuse the private scene and confinement pass; render at most one current anchor. |
| `HomeTemplateAnchor` | Existing measured `div` and fallback wrapper | Host owns the box and decorative fallback via existing placement and geometry allowances. No fixed/sticky CSS is imposed. |
| Ambient and vignette | Existing canvas and decorative `div` | Nothing changes. |

No Radix primitive applies to this passive projection. Keep `eg-home-template`, `eg-home-template-anchor`, and the existing state and fallback markers.

## 3. Public API

| Prop / event | Type | Required | Default or rule | Description |
| --- | --- | --- | --- | --- |
| `HomeTemplateProps.isotipoPlacement` | `'travel' \| 'fixed'` | No | `travel`; omitted or unknown runtime value uses travel | Opt in to slot-stationary projection and independent pose animation for all eligible 3D zones of this instance. Never forwarded to the DOM. |
| `zoneTable`, `HomeTemplateAnchor.zone`, `onZoneChange` | Existing types | Unchanged | Unchanged | Configure zones/anchors and report active identity as before. |

The host supplies the setting (e.g. `<HomeTemplate isotipoPlacement="fixed" … />`), independent of the document register; the website chooses whether to adopt it. No uncontrolled state or new event. A prop change reevaluates geometry and invalidates prior paint readiness without remounting the template; no event merely for the placement change. Native attributes, refs (none exposed), exports and existing className precedence are unchanged.

**Naming approval pending.** Checked the [registry source](../../../../skills/_shared/prop-naming.json) and [generated view](../../../prop-naming.md) by meaning, name and aliases. `anchor-corner-position` / `position` selects physical corners; `floating-side` / `side` is for floats; `effect-scene` / `scene` names a pose family, not a choreography policy. `visual-treatment` and `disclosure-motion` do not cover this. Propose **`isotipo-placement` → `isotipoPlacement`** for `HomeTemplateProps` (`'travel' \| 'fixed'`, optional), no aliases or exceptions; separate convention approval required. Reviewed baseline source: `{path: packages/effects/src/home-template/types.ts, symbol: HomeTemplateProps, revision: sha256:7a2ebcff1f56f09b5aa6c2013f22f9f307549f8261ecb1d93664c8eef7732d3e}`; the proposed field is not in those bytes. Existing `choreography-zone-table` → `zoneTable`, `anchor-zone-binding` → `zone` and `zone-change` → `onZoneChange` are unchanged.

## 4. Behavior

| Condition | Fixed-mode result | Event |
| --- | --- | --- |
| Within one eligible 3D zone, with measurable visible anchor | Paint at its current unmodified box. Its base pose is the scene's existing authored static pose, not `sceneProgress(scrollY)`; allow existing renderer-local intro/idle motion, with no reset or pose change just for scrolling within the zone. | Existing identity policy only. |
| Band between two eligible 3D zones, either direction | Use the outgoing side for `t < 0.5` and the incoming side at/above the midpoint, using the existing ordered director endpoints. Cut directly between selected boxes/poses; no intermediate position or pose. Reaching the same scroll point from either direction chooses the same slot. | Existing identity policy only. |
| Band with only one eligible 3D side | Hold that side's box and base pose while its 3D target is nonzero; the original opacity handoff to/from ambient stays. Keep width gates (including `mobileIsotipo: false` at ≤760 CSS px) and anchor choice independent of fallback visibility. | Existing identity policy only. |
| Selected anchor missing, zero-area, invalid, not visible, or not yet painted | Do not borrow the other box. Reveal all unrelated/unready fallbacks; suppress or clear stale output. Only a successful visible paint of the current selection may hide its own fallback. Resize, native scroll and layout remeasurement may resume when valid/in view; offscreen, hidden and zero-target animation stops still apply. | No new event. |
| Reduced motion, invalid bands, unavailable/lost WebGL, SSR or pending import | Reduced motion draws the selected static pose on eligible changes, never an animation loop. Invalid bands remain inert per A1; SSR/unavailable paint is fail-open with decorative fallbacks and content visible. | Existing identity/recovery policy only. |

## 5. Accessibility

Layer and fallbacks remain decorative; the host supplies decorative fallback content only. Preserve `aria-hidden` on canvases, no pointer interception or extra tab stops. The template owns no keyboard, focus, announcement, section navigation, or heading semantics; the host retains the existing landmarks, skip link and native anchor behavior. Reduced motion applies initially and on change without hiding content or changing focus.

## 6. Appearance

- This behavior axis does not add material or layout variants. Retain the approved layer recipe, existing token colors and renderer-side projection/confinement, root placement-only className and the anchor's [v0.2 geometry allowances](../v0.2/spec.md). No new inline appearance/geometry or change to the numeric opacity exception. #608 governs host canvas paint independently.
- **No stylesheet.** Existing roles: `types.ts` (prop, existing CVA), `useHomeTemplate.ts` (projection choice, lifecycle and existing per-part `cn()`), `HomeTemplate.tsx` (JSX), `HomeTemplate.test.tsx` and existing focused suites (behavior), `HomeTemplate.stories.tsx` (examples), `index.ts` (unchanged exports). Keep the existing anchor part and private `homeTravel.ts` (projection math), `homeDirector.ts` (unchanged choreography rules), and `frameBudget.ts` (unchanged #585 policy). No new token or dependency.

### Expected-design visual reference

| ID | Proposed scenario (real capture pending) | Criterion |
| --- | --- | --- |
| VIS-01 | Two eligible anchors in a desktop scene, same-slot scroll samples plus both sides of the handoff; report slot-relative position and pose at a controlled clock. | HT3-01/02 |
| VIS-02 | Narrow layout with a gated zone, reduced motion and a no-WebGL companion view. | HT3-03/04 |

Agree the expected reference source/revision, e.g. the issue-cited comparison or an owner-supplied reference, before authorizing a read-only preview and browser capture. Proposed conditions: Chromium version recorded, 1440×900 and 390×844 CSS px, DPR 1, dark Pulso root, fonts loaded, motion conditions above, record transparency preference and crop the scene/anchor zone. The v0.1 adopted captures document the **travel** contract only. No new capture, visual hash or adoption; visual conformity **Not evaluated**.

## 7. Acceptance criteria

| ID | Observable promise | Planned proof | Observed |
| --- | --- | --- | --- |
| HT3-01 | Fixed mark aligns to one measured anchor across scroll offsets; equal-time draws within a scene use the same pose despite scroll. Time can animate the mark in place. | Public render harness in `HomeTemplate.isotipo.test.tsx`; real-browser `FixedAnchors` (VIS-01). | Pending |
| HT3-02 | Crossing the midpoint in either direction changes slot directly, never both or an intermediate box; identity notifications and ambient handoff are unchanged. Only the selected, painted anchor hides its fallback. | Two distinct box/projection, fallback and callback probes; VIS-01. | Pending |
| HT3-03 | Mobile gate, invalid layout, offscreen pause, lost/unavailable WebGL and recovery retain content/fallback and lifecycle rules. | Existing lifecycle/frame-budget suites plus fixed-mode failure/recovery cases; VIS-02. | Pending |
| HT3-04 | Reduced motion snaps without running a loop; toggling preference or placement cannot commit stale paint. | Public rerender/preference probes and packed browser test; VIS-02. | Pending |
| HT3-05 | Omission, explicit travel and invalid runtime input preserve existing behavior and public markers; no unrelated DOM attributes, ref or exported helper. | Preserve `TwoAnchorTravel`, compare default vs explicit/invalid and check public typings/SSR. | Pending |

### Owner decisions

1. **Approve fixed-to-slot as an explicit opt-in (recommended)**, preserve travel by default, and let the website opt in. If “fixed” instead means viewport-pinned through native scroll, return for a separate choice of pin geometry and lifecycle; that is not this draft. Replacing the default requires a separate compatibility decision.
2. **Approve the midpoint cut and scroll-independent authored rest poses (recommended)**, or defer for a defined effect/pose transition if a cut at the zone boundary is not acceptable. Do not reintroduce travel implicitly.
3. Approve the naming proposal independently and confirm the reference/capture route. Then approve the exact amended spec and, separately, a re-pinned [implementation plan](implementation-plan.md). The T9 draft is not approval of any stage.
