# HomeTemplate v0.6 — startup recovery and Pulso isotipo light

Status: Bounded implementation authorized under [ODD T9 / S4, L15](../../../../odd/tasks/pulso-parity.md#log). New browser visual and performance evidence is pending.

- **Authority:** [#670](https://github.com/egdev6/egdev-design-system/issues/670), [#645](https://github.com/egdev6/egdev-design-system/issues/645), [#610](https://github.com/egdev6/egdev-design-system/issues/610), and [ODD T9 / S4, L15–L16](../../../../odd/tasks/pulso-parity.md#log). L15 chooses “Reintentar y avisar” and “Luz radial tras el isotipo”; the latter is independent of the Wave 2 glass recipe. L16 identifies the mount-only reads, swallowed exception and fixed-canvas filter.
- **Snapshot identity:** `version: 0.6`; `contentSHA256: 92d26f46e2f87e51a7934d06f3cf5b22baaf6aee8a4138b56d77e22019c60f44`; `visualHashes: Pending`; `approvalReference: odd/tasks/pulso-parity.md#log (L15, outcome scope)`; `canonicalIssue: Pending` (the three linked issues are requests/tracking); `latestPublishedComment: Pending`.
- **Hash:** SHA-256 of UTF-8 bytes from the exact `## 1. Purpose and scope` heading line through EOF, including final LF; header metadata excluded.

## 1. Purpose and scope

Reuse the existing [exported HomeTemplate and AmbientBackground](../../../../packages/effects/src/index.ts). Recover from late token CSS without changing the engine color grammar. Replace the Pulso drop-shadow with soft light behind the projected isotipo instead of processing the whole viewport on every draw. HomeTemplate remains a template and AmbientBackground a standalone effect in `@egdev/effects`. Do not replace the choreography or introduce a new component, renderer, dependency, token, ambient finish, grain or glass.

This amendment changes startup for HomeTemplate's two layers and standalone AmbientBackground. For HomeTemplate only, it supersedes the [v0.7 projected isotipo filter recipe](../../isotipo3d/v0.7/spec.md). Keep [v0.4 atmosphere](../v0.4/spec.md), [v0.5 budget](../v0.5/decision-memo.md), standalone Isotipo3D and earlier placement/fallback work otherwise intact.

## 2. Anatomy and composition

| Part | Native element / role | Responsibility |
| --- | --- | --- |
| Ambient and isotipo | Existing decorative canvases | Keep the current sizes, stacking, targets and renderers. No viewport canvas filter. |
| Page vignette | Existing fixed decorative `div` | Keep its token and position. Its decorative SVG child provides viewport coordinates, not viewport paint. |
| Isotipo light | One SVG `foreignObject` and native `div` | Paint only the committed projection's slot, above the vignette and behind the mark. No extra canvas or public part. |
| Content and anchor | Existing consumer content, measured anchor and its fallback | Keep sizing, projection, fallback and native semantics. |

Nothing interactive is added; no Radix primitive applies. Existing public markers and the four top-level layers stay in order.

## 3. Public API

**No new or changed props, events, refs, exports or className permissions.** Continue to opt in on the owning document root with `data-eg-register="pulso"` set before first paint. A register on a nested element does not opt in. In the [registry source](../../../../skills/_shared/prop-naming.json) and [generated view](../../../prop-naming.md), `choreography-zone-table` → `zoneTable`, `anchor-zone-binding` → `zone`, `zone-change` → `onZoneChange`, and `isotipo-placement` → `isotipoPlacement` are unchanged. No naming proposal or exception.

## 4. Behavior

| Condition | Result |
| --- | --- |
| All color tokens are readable at mount | Start as before without adding a retry frame or load listener. |
| At least one required token is unreadable | Retry once on the next animation frame and once on the owning window's `load` if its document is not complete. Either trigger may arrive first. On success, cancel any remaining attempt, start once, and apply the current motion, profile and zone state. Keep accepting only three- or six-digit hex with the existing trimming; no fallback colors or wider parser. |
| Retry opportunities are exhausted | Log one warning naming the component and the unreadable palette. Keep content and the existing CSS/SVG fallback; do not loop or retry on scroll. |
| Engine construction throws or the isotipo scene promise rejects while live | Log one warning naming the component and the failed construction, with the original error. Keep the existing fail-open behavior; do not retry construction. Normal unavailable contexts and a scene aborted by unmount do not warn. |
| Unmount or scene replacement | Cancel the pending frame/listener and dispose resources. A cancelled callback cannot start an engine or issue a warning. Warn at most once per failed layer of a mounted instance, including effect replay. |
| Pulso isotipo successfully paints a visible slot | Paint a radial light within that same signed viewport box, following fixed or interpolated travel projection and the existing layer opacity. No glow before a successful paint, on an invisible/invalid/zero-target projection, when hidden, or on renderer failure. Grafito, missing, unknown or nested-only register retain their previous resolved render. |

No new behavior events. The ambient theme change is a separate ODD task.

## 5. Accessibility

The light is hidden from assistive technology, nonfocusable, and pointer-transparent. It does not announce startup failure. Reduced motion keeps a static light under a successful static paint; reduced transparency and forced colors omit the light. The template owns no new focus, controls or hit testing. Keep fallback content and focus indicators on the existing foreground path.

## 6. Appearance

- **Bounded Pulso recipe:** use the existing decorative `--color-alpha-red-22` ink, fading to transparent at the slot edges using static radial utilities. If the ink is absent, use transparent paint. This is a soft light under the mark rather than a silhouette shadow; it does not reuse `--shadow-pulso-glow` or re-enable the legacy WebGL halo under Pulso. That token and the standalone/Grafito halo are untouched.
- **Geometry:** the SVG coordinate frame is inert off-register. Only its rectangular child paints; its native position/size attributes reuse the renderer's validated projection, with no new layout reads or animation loop. No dynamic utility strings, inline CSS geometry, CSS filters, new spacing/paint values, or CSS stylesheet.
- **Files:** keep the existing six file roles, anchor, tests, and director/travel/budget modules. `ambient-background/tokenStartup.ts` is private, shared only by the two effect hooks; it coordinates the bounded token startup and once-only warning. Both existing rendering engines and their parsers remain unchanged.

### Expected-design visual reference

| ID | Reference / intended check | Status |
| --- | --- | --- |
| VIS-01 | Supplied `pulso.html`: slot at line 46, radial source and feathering at 2025–2033, and #610's side-by-side report. Compare the light behind the mark at fixed desktop timestamps near the hero and scene handoff. | Source inspected; no adopted image or hash. |
| VIS-02 | Same live slot on Pulso/Grafito and reduced motion/transparency, forced colors and unavailable WebGL. | Browser comparison pending. |

Record browser/version, fixed scroll positions, viewport (1440×900 and 390×844 CSS px), DPR, register, motion/transparency/contrast settings and loaded fonts. These conditions are for visual review, not the #645 performance gate. Visual conformity is **Not evaluated**.

## 7. Acceptance criteria

| ID | Observable promise | Proof |
| --- | --- | --- |
| HT6-01 | Late colors recover independently on either attempt; invalid CSS still fails strict hex. | Public render tests with mocked computed style, frame and load timing. |
| HT6-02 | Missing colors and thrown startup failures warn once; cancellation removes startup work and preserves fallback. | Exact warning, state/paint and unmount assertions. |
| HT6-03 | No canvas filter; one token-backed radial light in the committed Pulso projection only. Grafito paint unchanged. | Public render geometry and utility emission; VIS-01/02 for actual rendered paint. |
| HT6-04 | #645 is rechecked only with representative presented-frame and long-task evidence. | [Approved budget and scenario](../v0.5/decision-memo.md); site trace if no matching local probe. |

See the [implementation plan](implementation-plan.md) and [observed evidence](implementation-evidence.md). Previous spec snapshots and publication history are not rewritten.
