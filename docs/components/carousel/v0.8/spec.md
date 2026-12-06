# Component contract — Carousel v0.8: smooth rail navigation

- **Version / status:** v0.8 implementation delta for [#736](https://github.com/egdev6/egdev-design-system/issues/736). All other promises in [v0.7](../v0.7/spec.md) and its base versions stay in force.
- **Authority:** [S1–S2, T1 and L1](../../../../odd/tasks/carousel-smooth-736.md#log) record the owner request relayed by the website session and the delegated implementation scope. See the [plan](implementation-plan.md) and [evidence](implementation-evidence.md).
- **Snapshot identity:** `version: v0.8`; `contentSHA256: bea187b83683548a6c9be96c015a296a6e09a58e16c82264f6e343fcb24575b5`; `visualHashes: no new reference`; `approvalReference: odd/tasks/carousel-smooth-736.md, L1 (requested behavior; no separate snapshot or visual approval)`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/80`; `latestPublishedComment: Pending for v0.8`.
- **Hash definition:** SHA-256 of UTF-8 bytes from the exact `## 1. Purpose and scope` heading through EOF, with LF line endings and the final LF.

## 1. Purpose and scope

Reuse the exported Carousel and its native snap track. The consumer's root placement and document scroll styles cannot drive the internal scrollport. Match the `pulso.html` reference by letting the browser move between the rail's accepted slides while coverflow reads the moving rail. Do not add a scroll mode, an animation engine, autoplay or a new component.

## 2. Public API and appearance

No new prop, default, export, markup, token, dependency, style recipe or inline geometry. The [existing `carousel-track-layout` convention](../../../../skills/_shared/prop-naming.json) still names the same three layouts. The existing `trackLayout` description documents the motion rule; its type, default and naming approval are unchanged. Motion is **rail-only** and independent of `variant` and `coverflow`. Omitted, `default` and `full-width` navigation stays instant: the request concerns the multi-poster rail, not those single-slide layouts.

Keep native snap and the [v0.7 appearance and projection](../v0.7/spec.md#6-appearance). No stylesheet. Track CSS remains unchanged; motion is a behavior on individual scroll commands, not a CSS rule applied to all scrolling.

## 3. Behavior and accessibility

| Trigger | Alignment |
| --- | --- |
| Previous/next or ArrowLeft/ArrowRight, Home or End on a rail | Once the requested identity is accepted, center it with native smooth scroll. Read `prefers-reduced-motion: reduce` at that scroll call; use instant positioning when it matches or motion preferences cannot be queried. Keep direction-aware arrows and bounded Home/End. |
| Previous/next or the same keys on non-rail layouts | Instant, as before. |
| Initial positioning (including a middle `defaultValue`), resize or other geometry correction, external value changes not accepting a navigation request | Instant, without issuing a new value request. |
| Native scroll, touch/pen pan or mouse drag | Existing native input, snap and accepted-value settlement. Mouse drag still scrolls relatively; navigation alignment never does. |

Keep absolute `scrollTo` and the [WebView2 alignment protection](../v0.2/full-width-track-amendment.md#4-behavior): ignore drift below 0.5 CSS px. Superseding a movement toward another slide may stop that trip by scrolling to the existing offset without a nudge. A controlled rejection does not move the rail toward the rejected slide. The accepted item immediately drives the counter, current state, progress and focus eligibility; the visual scroll does not produce selection requests for pass-through slides. Focus handoff uses `preventScroll`, so moving focus does not jump the rail.

Settle a smooth trip on `scrollend` at its target, or after a quiet timeout if the event is unavailable or inconclusive. An in-flight trip does not re-snap on intermediate frames, repeated renders or initial resize-observer notifications. Once it ends, the existing tolerance governs any instant correction. New user scroll or drag input can take over. Coverflow continues updating the same two allowed CSS values from the actual slide boxes in a coalesced animation frame, including between accepted positions. The reduced-motion and forced-colors coverflow fallbacks remain unchanged.

## 4. Acceptance criteria

| ID | Observable requirement |
| --- | --- |
| CR8-01 (S1) | Rail controls and all navigation keys smooth-scroll only for accepted targets and when motion is allowed; reduced motion uses instant positioning. Other layouts, mount and resize stay instant. |
| CR8-02 (S2) | Absolute tolerance, controlled acceptance, focus, native input and exactly one navigation request survive scroll frames, completion, retargeting and synchronous host events. Native `scrollend` or the quiet fallback ends motion without premature snap. |
| CR8-03 (S2) | On an opted-in rail, projection values follow successive scroll frames. A real Chromium smoke records intermediate positions and per-frame values, not just the final snap or CSS class. |

Expected motion source: the reference described in [#736](https://github.com/egdev6/egdev-design-system/issues/736). No new approved visual capture or matched appearance comparison; visual conformity is **Not evaluated**.
