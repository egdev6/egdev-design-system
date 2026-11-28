# HomeTemplate v0.2 — main-thread cost, phase 1 (#585)

- **Status:** Implementation note with observed evidence, written on 2026-11-28 for the consumer request [#585](https://github.com/egdev6/egdev-design-system/issues/585) (egdev-website: "a bounded per-frame cost for the effects on large viewports"). Internal change only: it adds no prop, no export, no token, no dependency and no stylesheet, and it changes no marker, default or visual. The [v0.2 spec](spec.md) and the [plan](implementation-plan.md) are untouched; the ODD task is `odd/tasks/effects-main-thread-585.md` (S2 to S7). The commit is made by the parent.
- **Scope:** `HomeTemplate` isotipo loop (`useHomeTemplate.ts`, `homeTravel.ts`), the shared scene (`isotipoScene.ts`, used by `Isotipo3D` as well) and the shared ambient engine (`particleStreaks.ts`, used by `AmbientBackground` as well). Phase 2 items stay deferred pending the website measurement: MSAA and pixel-ratio cap of the 3D layer, a 30 fps or converged-pose skip, and a public quality prop.

## 1. What changed

| Spec | Before | After |
| --- | --- | --- |
| S2 | Every isotipo frame called `getBoundingClientRect` on both endpoint anchors and walked their ancestors with `getComputedStyle(parent).position`. | The anchor box and the sticky flag are cached per anchor and read from the layout only when something may have moved the box. The frame loop reads no layout. |
| S3 | The 32-step camera fit re-ran on every frame, because the idle sway (`group.rotation.y`) was part of its key string; each frame built a key with `JSON.stringify` and two `Vector4`. | The fit re-runs only when its geometric inputs change, they are compared as numbers in a preallocated array, and the viewport and scissor vectors are two scratch instances reused by every frame. |
| S4 | The loop rendered and rescheduled itself forever while its zone owned the 3D layer, even with the anchor far outside the viewport. | The loop stops scheduling frames while the projection cannot draw a pixel inside the viewport, and resumes on the next event that brings it back. |
| S5 | The ambient backing store was `innerWidth × dpr` by `innerHeight × dpr` (dpr up to 2) and each frame created a new radial gradient and its color strings. | The backing store is capped at 1920 × 1080 device pixels, and the glow gradient is created once per resize or glow-opacity change. |

### 1.1 S2 — anchor measurement cache (`useHomeTemplate.ts`)

- **Cache.** One entry per anchor node (a `WeakMap` inside the isotipo effect): the box in viewport coordinates, the sticky flag, the `epoch` and the `generation` it was measured at.
- **Invalidation.** `epoch` is a counter in a hook ref. It advances on a `scroll` event, on a `resize` event (immediately, not after the 150 ms debounce, so the frames between the event and the measurement use the new boxes with the old viewport, as before), on an anchor `ResizeObserver` notification (through the existing `onScroll` path), and when a CSS motion above an anchor starts or ends. `generation` is the director's existing measurement counter: `measure()` (mount, `load`, fonts, visibility, body resize, debounced resize, zone table and children changes, anchor removal) advances it, which refreshes both the box and the sticky flag. A cached entry is used only while both match.
- **Sticky flag.** It depends on computed styles, not on scrolling, so it is read once per measurement instead of on every scroll frame.
- **CSS motion.** A CSS transition or animation on an ancestor of an anchor (for example the `translate` of `ScrollReveal`) moves the box without a scroll, resize or observer notification. Listeners on the content element track `transitionrun`/`transitionstart`/`animationstart` and `transitionend`/`transitioncancel`/`animationend`/`animationcancel` whose target contains a registered anchor. Each motion is tracked on its own, transitions by `propertyName` and animations by `animationName`, so an element running several motions keeps measuring until the last one ends. While one runs, frames measure as they did before (and the loop does not pause); when it ends the box is measured once more. This goes beyond the trigger list of S2 and keeps the rendered output unchanged for that composition.
- **Consequence to know.** A box that moves by other means, without any of those events (a script animating `transform` frame by frame, a layout change that keeps the body height), is picked up at the next scroll, resize, measurement or motion event instead of on the next frame. A CSS animation that never ends above an anchor keeps S2 and S4 from saving anything for that page, but cannot make the output wrong.

### 1.2 S3 — scene (`isotipoScene.ts`)

- **Fit inputs.** Yaw, pitch, fov, aspect, group scale and, with a projection, viewport, anchor box, padding, feather, the unbanded view angles, `ex` and `halo` are written into a `Float64Array` and compared with the array of the last fit. The set matches the former key string except for the rotation. `resize()` still forces a new fit.
- **Sway.** The fit is taken with `group.rotation.y = 0`; the sway (`sin(time × 0.3) × 0.02 × (1 − explosion)`) is applied after the fit, so it never invalidates it. The framing is therefore a function of the inputs alone, not of when the last fit happened.
- **Deviation from the former framing.** At rest, with `time = 0` and under reduced motion (where the sway is 0) the camera is identical to the former one, which the pinned tests assert to 6 decimals. With the sway the former fit followed it and the camera distance grew with `|rotation|`; the new one keeps the rest distance. Measured with the former code on the hero pose, an 800 × 600 viewport and a 200 × 100 anchor: rotation 0.0113 rad (time 2) is 0.13 % farther than rest, and rotation 0.0200 rad (time 5, the amplitude) is 0.23 % farther, about 1.2 px on a 540 px isotipo. The isotipo is therefore at most 0.23 % larger than before at the sway peaks and equal at its zero crossings.
- **Allocations.** The `JSON.stringify` key and the two `Vector4` per frame are gone. The two scratch vectors are created with the composite pass, so the legacy path of `Isotipo3D` allocates none.

### 1.3 S4 — offscreen pause (`useHomeTemplate.ts`, `homeTravel.ts`)

- **Predicate.** `projectionVisible(projection)` (`homeTravel.ts`) is true when the rounded anchor grown by its padding, which is the rectangle the composite pass lets pixels through, reaches the viewport. It tests the projection, not the DOM box: the hero scene shifts the projection by `min(scrollY, viewport height) × 0.3`, and exploded pieces and the halo extend up to the padding, so a DOM box that has left the viewport can still be drawing.
- **Pause.** `draw` renders the frame, and reschedules itself only if the projection is visible or a CSS motion runs. A frame whose projection is outside the viewport is rendered once: the mask makes it transparent, which clears the canvas, so no stale sliver stays on screen. Then nothing is scheduled.
- **Resume.** The next scroll, resize, anchor resize, measurement or CSS motion runs `update`, which schedules frames again when the projection is visible. `update` also schedules one frame when an anchor is not painted yet (so the fallback is hidden exactly as before, even for an anchor that starts outside the viewport), and when the canvas may still hold a non-transparent frame. The painted state is never cleared by the pause, so the fallback does not flash on re-entry.
- **Unchanged stops.** Hidden tab, zero target, null travel, mobile suppression and reduced motion behave as before. The intro assembly advances only while frames run, so an anchor that starts outside the viewport plays it when it first comes into view.

### 1.4 S5 — ambient backing store and glow gradient (`particleStreaks.ts`)

- **Cap: 1 920 × 1 080 = 2 073 600 device pixels.** The effective ratio is `min(requested ratio, 2, sqrt(cap ÷ (width × height)))`, the store is `floor(width × ratio)` by `floor(height × ratio)`, and `setTransform` uses the effective ratio, so drawing stays in CSS pixels. The canvas keeps its CSS size (the host classes make it cover the viewport), the store spans it, and the engine writes no inline size.
- **Why this value.** It is the largest value for which a 1920 × 1080 viewport at ratio 1 is not reduced (the spec's floor), and it equals the physical pixel count of a full-HD display, so every display of that resolution (1920 × 1080 at 100 %, 1536 × 864 at 125 %, 1280 × 720 at 150 %) keeps a native store. The ambient layer is low-contrast glow and thin streaks, which tolerate a lower-resolution store, while the per-frame fill cost of the two full-canvas fills is proportional to the store area. A larger cap would keep 1440p at ratio 1 native but would still leave 4K at 4 times the full-HD cost.
- **Effect (before to after).**

  | Viewport, ratio | Store before | Store after | Effective ratio |
  | --- | --- | --- | --- |
  | 1920 × 1080, 1 | 1920 × 1080 | 1920 × 1080 | 1 |
  | 1280 × 720, 1.5 | 1920 × 1080 | 1920 × 1080 | 1.5 |
  | 800 × 600, 2 and 390 × 844, 3 | 1600 × 1200 and 780 × 1688 | unchanged | 2 |
  | 1440 × 900, 2 | 2880 × 1800 | 1821 × 1138 | 1.265 |
  | 2560 × 1440, 1 | 2560 × 1440 | 1920 × 1080 | 0.75 |
  | 3840 × 2160, 1 or 2 | 3840 × 2160 or 7680 × 4320 | 1920 × 1080 | 0.5 |

- **Glow gradient.** The radial gradient and its four `rgba(...)` stops are built when a frame first needs them after a resize or a change of `backgroundGlowOpacity` (the director interpolates it between profiles), and reused by every other frame. Its coordinates and stops are the former ones, which the tests pin.
- **Reach.** The engine owns `resize` and the gradient, so `AmbientBackground` (standalone) gets both changes too; its props, types and markers are unchanged. `useHomeTemplate` and `useAmbientBackground` still pass `min(devicePixelRatio, 2)` to the engine, which applies the area cap on top.

## 2. Tests

From the repository root, after the change, `pnpm exec vitest run packages/effects` is 15 files and 433 tests (359 before, 74 added). Each new test was run against the former file of the source it covers: the ones that state a new behavior failed there and pass now; the ones pinned with values computed from the former code passed on both.

| Spec | New tests | Failed on the former code |
| --- | --- | --- |
| S2 and S4, hook | `HomeTemplate.isotipo.test.tsx` (18): no layout read in 12 idle frames; scroll, resize, anchor resize and measurement each refresh the boxes and the next frame uses them; sticky flag measured once per measurement; CSS motion keeps frames measuring and ends with one more measurement; unrelated motion is ignored; no frame scheduled with the anchors outside, after a single blank frame, resumed on re-entry; the padding keeps the loop alive; an anchor that starts outside paints once; an update ahead of the pending frame still clears the canvas; a transition starting above a resting loop wakes it; pins of the draw inputs at five scroll positions and of the sticky and non-sticky lab progress, computed with the former code | 15 of 18 (the three pins pass on both) |
| S4, helper | `homeTravel.test.ts` (23): `projectionVisible` for inside, partial, padding-only, far, edge and rounding cases, other viewports and zero padding | 23 of 23 (the function did not exist) |
| S3 | `isotipoScene.projection.test.ts` (12): fit runs once while only the sway changes (projected and legacy), once per geometric change, again after `resize`; no `JSON.stringify` and no new viewport or scissor vector per frame; renderer state restored from each frame; framing pinned from the former code at rest, with an anchor off the viewport edge and during the intro; the at-rest framing under the sway | 7 of 12, plus the 2 reshaped existing assertions below |
| S5 | `particleStreaks.test.ts` (21): backing store for 14 sizes and ratios, exact cap, CSS size untouched, notifications only for a real change of the effective size, gradient once per resize and per opacity change (`renderOnce` and the running loop), background and glow draw order, coordinates and stops pinned | 12 of 21 |

Mutation checks (one edit to a source file at a time, each reverted byte for byte): 23 mutations of the cache, the pause, the motion tracking, the fit inputs, the scratch vectors, the cap and the gradient invalidation. Two survived at first and led to a test each (a resize event bumping the epoch before the debounce, a transition starting above a resting loop); a third, an epoch bump inside `measure()`, was redundant with the `generation` and was removed. All the others were caught by at least one test.

**Existing assertions changed (S6: they pinned what S2 and S3 remove).** `isotipoScene.projection.test.ts`: the case that required `draw(input, 1, 1)` (only the `time`, so only the sway, differs) to re-run the fit now requires that it does not; `isotipoScene.loader.test.ts`: after `{ time: 2, intro: 0.5 }`, the frame at `time: 3` expected more than one camera placement and now expects none, and checks the group rotation. `HomeTemplate.isotipo.test.tsx`: the two tests that moved a mocked anchor box or collapsed it between ticks, with no event, and expected the next frame to see it now dispatch the event that moves a real box (a scroll, or the anchor's `ResizeObserver` notification); the first one is renamed accordingly. The renderer double of `isotipoScene.projection.test.ts` also records the vectors it is handed. Every other existing test is unmodified.

## 3. Browser observation

**Method.** The Storybook static build of the story `templates-hometemplate--default`, built from the former tree and from the changed tree, served from loopback and read in Chrome for Testing 153.0.8010.12 (headless, software WebGL through SwiftShader, no GPU) with `playwright-core`, scratch scripts outside the repository. Each row is a 10 s idle window after 5 s of settling, device scale 1, motion enabled. The page counted `requestAnimationFrame` callbacks (and the time inside them), calls to `getBoundingClientRect`, `getComputedStyle` and `createRadialGradient`, and long tasks; the DevTools `Performance.getMetrics` supplied main-thread time. The "below the fold" and "stretched zone" rows stretch the experiment zone to 500vh and push its anchor 300vh down in place, so the 3D layer stays active while the anchor is far outside the viewport (the existing stories have no such layout: on `default` the director fades the 3D layer out before its anchor leaves the viewport).

1920 × 1080:

| Scenario | Build | rAF callbacks | `getBoundingClientRect` | `getComputedStyle` | Radial gradients | Long tasks (count / ms) | rAF ms per callback |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 3D layer, anchor in view | before | 105 | 210 | 210 | 0 | 105 / 10236 | 1.92 |
| | after | 85 | 0 | 0 | 0 | 85 / 10145 | 1.32 |
| Ambient layer | before | 241 | 0 | 0 | 241 | 45 / 2545 | 0.72 |
| | after | 411 | 0 | 0 | 0 | 2 / 109 | 0.40 |
| 3D zone, anchor below the fold | before | 123 | 246 | 246 | 0 | 123 / 10037 | 1.25 |
| | after | **0** | 0 | 0 | 0 | **0 / 0** | 0 |
| 3D zone, anchor in view (stretched) | before | 119 | 238 | 238 | 0 | 119 / 10113 | 1.47 |
| | after | 50 | 0 | 0 | 0 | 50 / 10392 | 2.30 |

3840 × 2160, same scenarios: the ambient store goes from 3840 × 2160 to 1920 × 1080 and the ambient rows go from 80 callbacks, 80 long tasks (10024 ms) and 9827 ms of main-thread time to 301 callbacks, no long task and 3867 ms; the below-the-fold row goes from 22 callbacks (21 long tasks, 10730 ms) to 0.

**Reading the numbers.** Layout reads (two anchors, two reads per frame before), radial-gradient creations (one per frame before) and the paused loop are exact counters and do not depend on the machine. The cadence and the time of the 3D rows belong to the software rasterizer: the main thread is blocked by it (about 10 s of task time in every 3D row, before and after), the cadence moved by up to 30 % between repeated runs of the same build (three 8 s runs of the stretched-zone row: 99, 97 and 68 callbacks before; 86, 93 and 65 after), and the script time of the 3D rows was 111 to 205 ms in both builds. They show no regression, not a GPU gain: the real measurement is the website's Lighthouse run (T3).

**Rendered output.** Reduced-motion screenshots at 1280 × 900 at six scroll positions (3D only, ambient only and both), with `Math.random` seeded and `performance.now` fixed, are byte-identical (SHA-256) between the two builds. A 2560 × 1440 capture of the ambient zone from the changed build has a 1920 × 1080 store inside a 2560 × 1440 CSS box, with the same corner colors and luminance as before.

## 4. Not evaluated

GPU-backed frame cost and the website's Lighthouse TBT, TTI and long tasks (T3); Firefox and Safari (the motion events are standard, and an engine without `transitionrun` still gets the end-of-motion measurement); the 30 fps or converged-pose skip, the MSAA and pixel-ratio cap and a quality prop (phase 2); real touch hardware and screen readers (nothing semantic changed).

## 5. Code map

Line references of the request (L2 of the ODD task) were off in the working tree; these are the verified ones, on the code before the change: isotipo `draw` and its unconditional reschedule `useHomeTemplate.ts:467-496`; anchor reads and sticky walk `:514-545` (called every frame through `refresh`, `:593-601`); ambient resize call `:248-254`. `isotipoScene.ts`: sway `:415`, fit key `:451-457` with `JSON.stringify` at `:456`, fit `:458-475`, the two `Vector4` `:534-535`, `antialias` `:90`, four-sample target `:307`, passes `:552-558`. `particleStreaks.ts`: per-frame glow `:272-286`, resize `:367-382`.
