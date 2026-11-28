# HomeTemplate v0.2 — main-thread cost, phases 1 and 2 (#585)

- **Status:** Implementation note with observed evidence, written on 2026-11-28 for the consumer request [#585](https://github.com/egdev6/egdev-design-system/issues/585) (egdev-website: "a bounded per-frame cost for the effects on large viewports"). Internal change only: it adds no prop, no export, no token, no dependency and no stylesheet, and it changes no marker, default or visual. The [v0.2 spec](spec.md) and the [plan](implementation-plan.md) are untouched; the ODD task is `odd/tasks/effects-main-thread-585.md` (S2 to S7 for §1 to §5, S8 to S12 for [§6](#6-phase-2-frame-time-step-down-585)). The commit is made by the parent.
- **Scope:** `HomeTemplate` isotipo loop (`useHomeTemplate.ts`, `homeTravel.ts`), the shared scene (`isotipoScene.ts`, used by `Isotipo3D` as well) and the shared ambient engine (`particleStreaks.ts`, used by `AmbientBackground` as well). Phase 2 (a frame-time step-down of both loops, chosen after the website measurement) is recorded in [§6](#6-phase-2-frame-time-step-down-585); a converged-pose skip and a public quality prop stay deferred.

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

GPU-backed frame cost and the website's Lighthouse TBT, TTI and long tasks (T3); Firefox and Safari (the motion events are standard, and an engine without `transitionrun` still gets the end-of-motion measurement); a converged-pose skip and a quality prop (not planned; the MSAA samples, the pixel-ratio cap and the 30 fps cadence are phase 2, §6); real touch hardware and screen readers (nothing semantic changed).

## 5. Code map

Line references of the request (L2 of the ODD task) were off in the working tree; these are the verified ones, on the code before the change: isotipo `draw` and its unconditional reschedule `useHomeTemplate.ts:467-496`; anchor reads and sticky walk `:514-545` (called every frame through `refresh`, `:593-601`); ambient resize call `:248-254`. `isotipoScene.ts`: sway `:415`, fit key `:451-457` with `JSON.stringify` at `:456`, fit `:458-475`, the two `Vector4` `:534-535`, `antialias` `:90`, four-sample target `:307`, passes `:552-558`. `particleStreaks.ts`: per-frame glow `:272-286`, resize `:367-382`.

## 6. Phase 2: frame-time step-down (#585)

- **Status:** Implementation note with observed evidence for specs S8 to S12 of `odd/tasks/effects-main-thread-585.md`. Internal change only: no prop, public type, export, token, dependency or stylesheet changes, and nothing changes on a machine whose frames stay at or below 50 ms. The commit is made by the parent.
- **Why.** The website measurement of phase 1 (L6 of the ODD task) showed that phase 1 did not change the steady-state cost of the effects, and that the page sometimes falls into a "bad mode": 1 of 8 desktop runs had 20 back-to-back long tasks of 56 to 96 ms from about 2.2 s to 4.7 s (TBT 689 ms against a typical 160 ms), 2 of 8 were partial. Those are runs of slow frames, which a per-frame saving does not remove; the loops now measure their own frame time and lower their own cost for the rest of the mount.

### 6.1 Detector and thresholds (`frameBudget.ts`)

One small internal module, not exported from the package, with a pure API driven by timestamps: `createFrameBudget(steps)` returns `{ step, frame(now), reset() }`. It owns no timer, no `requestAnimationFrame` and no DOM, so it is deterministic to test.

| Rule | Value |
| --- | --- |
| Measured interval | Between two consecutive animation frames of the same loop (the `now` its callback receives) |
| Slow frame | An interval above **50 ms**; exactly 50 ms is fast |
| Slow run | **5** consecutive slow frames; it takes one step and the run starts again from zero |
| Fast frame | Resets the run |
| Not measured | The first frame after a start, after a hidden-tab resume, after an offscreen pause (S4) and after a zero-target stop, however large its interval |
| Monotonic | `step` never decreases; `reset()` keeps it; after the last step the detector does nothing |
| Odd timestamps | A non-finite timestamp is not measured and ends the run; a timestamp that goes backwards counts as a fast frame |

The exclusions are one mechanism: every stop of a loop calls `reset()`, which forgets the previous timestamp and ends the run in progress. The first frame after any restart therefore has no previous frame to be measured against, and the frames before and after a pause are not "consecutive". A slow run split by a stop does not add up.

### 6.2 Ladder

One step per slow run, in this order. The step takes effect on the frame that completes the run, before that frame renders or draws.

| Loop | Step | Effect on the frames that follow | Where |
| --- | --- | --- | --- |
| Isotipo | 1 | The composite render target loses its multisampling (`samples` 4 to 0); its GPU storage is released and the next frame allocates it again without samples | `isotipoScene.ts`, `stepDown` |
| | 2 | Pixel ratio cap 1: `min(ratio, 1.75 or 1.25, 1)`, applied at once and on every later `resize`; a ratio already below 1 is not raised | `isotipoScene.ts`, `stepDown` and `pixelRatio` |
| | 3 | Every second frame renders (30 fps at 60 Hz); a skipped frame still moves `time` and `intro` by its own interval (at most 50 ms, as before), so the pose keeps real pace | `useHomeTemplate.ts`, `draw` |
| Ambient | 1 | Backing ratio cap 1: the store is derived again from the ratio the owner asked for; no particle is created or moved, the glow gradient is rebuilt once | `particleStreaks.ts`, `capRatio` |
| | 2 | Every second frame draws; a skipped frame's time (at most 0.1 s per callback, as before) is moved by the next drawn frame, so the motion keeps real pace | `particleStreaks.ts`, the `start` loop |

- **Order.** The cheapest quality loss first and the cadence last, because 30 fps is the loss a person can see: fewer samples on the edges of a small 3D mark, then the pixel ratio, then the cadence; for the soft ambient streaks, the ratio first, then the cadence.
- **The first frame after a restart always renders**, whatever the cadence, and a static render (`renderOnce`, reduced motion) ignores it.
- **Ambient step 1 is a no-op at ratio 1 or below.** The area cap of §1.4 already holds a store at 1920 × 1080 device pixels, so a 1920 × 1080 viewport at ratio 1 or 2 is already at ratio 1. The step matters below full HD at a higher ratio: 1280 × 720 at ratio 2 is held at 1.5 (a 1920 × 1080 store), and the step lowers it to 1 (1280 × 720).
- **Monotonic per mount, independent per loop.** The isotipo budget lives in a hook ref, not in the scene: a zone table change rebuilds the scene, and the new scene is brought to the step the mount had reached before its first frame. The ambient budget belongs to the engine of the mount. A remount starts both loops at full quality, and a viewport resize keeps both steps (the ratio caps are state of the scene and of the engine, applied by every `resize`). The two loops can run at the same time while the director crossfades between zones, and each keeps its own step regardless of the other's activity.
- **Reach.** The ambient engine takes the budget as an optional fifth argument of `createParticleStreaks`; `AmbientBackground` on its own passes none and `Isotipo3D` on its own never calls `stepDown`, so both are unchanged. The public `dist/index.d.ts` is unchanged.

### 6.3 Limitation: the renderer's `antialias`

The `WebGLRenderer` of the isotipo scene is created with `antialias: true`. In three r160 that value is read once, in the constructor, and passed to `getContext` (`WebGLRenderer.js:244`); a WebGL context attribute cannot be changed afterwards, and a new context needs a new canvas element, which the template does not own. **Step 1 therefore only lowers the samples of the composite render target** the scene renders into, which is where the isotipo does its multisampling (the second pass draws a textured quad that has no edges); the multisampled default framebuffer of the context stays allocated. The existing loader test that pins `antialias: true` is unchanged, and a new test pins that the renderer is never re-created by a step.

### 6.4 Nothing changes at or below 50 ms (S12)

- With every frame at or below 50 ms no step is taken and the inputs are the ones of 0.2.15. Pinned with values computed from the 0.2.15 tree: 300 frames of a 16 to 50 ms cycle (with frames of exactly 50 ms) in the isotipo zone give the same `render` arguments (the `time` and `intro` of six of them are written in the test, and the digest of all 300 calls is `f83f71ff`), and in the ambient zone the same 300 frames draw the same operations (digest `6e99d91`); the ambient engine on its own, with no budget, which is what `AmbientBackground` runs, draws the same operations in 200 such frames (digest `1945ae3c`). All three values are identical on the 0.2.15 tree and on the change.
- Reduced motion, a hidden tab, a zero target and the offscreen pause behave as before; a test pins that reduced motion schedules no frame, so nothing can step.
- The engine with no budget never steps, however slow its frames; a budget that never steps draws exactly the operations of an engine without one.

### 6.5 Tests

From the repository root, `pnpm exec vitest run packages/effects` is 19 files and 519 tests (436 before, 83 added in four new files). **No existing test file was modified**; every new case lives in a new file. Run against the 0.2.15 sources (with only the detector module present, since the other suites need it to load):

| Spec | New tests | Failed on the former code |
| --- | --- | --- |
| S9 | `frameBudget.test.ts` (14): thresholds, four slow then a fast one, five in a row, exactly 50 ms, 50.001 ms, the run restarting after a step, the first frame however far its timestamp, `reset()` ending the run, non-finite and backwards timestamps | All: the module did not exist |
| S9 to S11, scene | `isotipoScene.quality.test.ts` (19): samples 4 to 0 and the target reallocated, a target created after the step, the pixel cap now and on every resize (low and coarse viewports included), never raising a ratio below 1, idempotent and monotonic steps, the renderer never re-created, framing and both passes kept, no composite on the legacy path, disposal | 12 of 19 (the 7 that pass pin the default samples and ratios) |
| S9 to S11, ambient engine | `particleStreaks.budget.test.ts` (21): the ratio cap on the frame that completes the run and on every later resize, no particle re-created, the glow rebuilt once, nothing written at ratio 1, every second frame, motion equal to an engine that draws every frame, exact distances for 20, 80 and 300 ms callbacks, the first frame after a restart, the contract with the budget (every timestamp once, reset on start and stop) | 18 of 21 (the 3 that pass pin an engine without a budget, equal to 0.2.15, and a budget that never steps) |
| S9 to S12, hook | `HomeTemplate.frameBudget.test.tsx` (29): both loops, five exclusions each (first frame, hidden tab, offscreen pause, zero target), the ladder in order, the step before the render, cadence and time through skipped frames, the first frame after a restart, a rebuilt scene, a remount, a viewport resize, independent loops, the S12 pins and reduced motion | 24 of 29 (the 5 that pass are the S12 pins, reduced motion, no step across zone changes and the pose of the travel) |

The frame clock of the hook and engine tests is a manual `requestAnimationFrame` queue with a mocked `performance.now`, so every interval is exact; the ambient layer runs on the real engine behind a recording 2D context.

**Mutation checks.** 56 mutations, one edit to a source file at a time, each reverted byte for byte (SHA-256 of the four sources compared after every batch): the detector thresholds and rules (50 to 49 and 51, `<=` to `<`, 5 to 4 and 6, the run not reset by a fast frame or by a step, `reset()` keeping the timestamp or the run, no stop at the last step, the first frame measured against 0, non-finite timestamps measured, the ladder lengths, a slow frame counting double), the hook wiring (reset, skip parity, skipped time, throttle step, step sent to the scene, step re-applied to a rebuilt scene, budget recreated per scene, no budget for the ambient engine, dt cap and intro rate), the engine (cap kept, glow, transform, particles re-created, reset on start and stop, skipped time, cadence, step thresholds, requested ratio, store rewritten) and the scene (samples, release, pixel cap step, stored ratio, monotonic step, step after disposal, low-viewport cap). All 56 were caught. Three survived at first and led to a test each: the loop stopped while throttled must render its first frame after a restart, a step must never raise a store already below ratio 1, and a restart must not carry the time of a skipped frame.

### 6.6 Browser observation

**Method.** The Storybook static build of the story `templates-hometemplate--default` (the stories glob restricted to that file), built from two scratch trees (the 0.2.15 tree from `git archive` and the working tree) and served from loopback, read in Chrome for Testing 153.0.8010.12 (headless, software WebGL through SwiftShader: ANGLE on Vulkan SwiftShader, `maxSamples` 4) with `playwright-core`; scripts and builds live outside the repository. The page is instrumented before it loads: it records the timestamp of every animation frame, long tasks, the size of both canvases, and counts `clear`, `blitFramebuffer` (the MSAA resolve), draws and `renderbufferStorageMultisample` calls of every WebGL context and the full-canvas `fillRect` calls of the ambient layer, so each step is read from its effect and not from the code. The detector was also replayed offline on the recorded timestamps and predicted the step frames. "Fast clock" runs hand the loops synthetic timestamps 16.7 ms apart while the real frames stay as slow as they are.

3D layer, 1920 × 1080 at device scale 2 (a 4K-class display: a 3360 × 1890 WebGL canvas), 25 s per run, real clock:

| Build | Run | rAF frames | Interval ms (median / p95 / max) | Longest slow run | Steps (frame, time) | What changed in the page |
| --- | --- | --- | --- | --- | --- | --- |
| 0.2.15 | A | 200 | 117 / 150 / 567 | 107 | none | MSAA resolve 1 per frame and canvas 3360 × 1890 to the end |
| 0.2.15 | B | 96 | 183 / 883 / 1583 | 42 | none | same |
| Change | C | 637 | 33 / 50 / 533 | 11 | 1 at frame 14 (2.1 s), 2 at frame 19 (2.7 s) | MSAA resolves stop after step 1; canvas 3360 × 1890 to 1920 × 1080 after step 2 |
| Change | D | 610 | 33 / 83 / 1217 | 11 | 1, 2 and 3 at frames 11, 16 and 23 (3.5, 4.8 and 5.8 s) | as C, then `clear` calls per frame alternate 2, 0, 2, 0 |
| Change, fast clock | | 201 | 117 / 150 / 583 (real) | 191 (real) | **none** | MSAA resolve 1 per frame and canvas 3360 × 1890 to the end |

- **Frame time.** Where the 0.2.15 build stays at 117 and 183 ms per frame (the two runs of the same build differ by 1.5 times: the host is shared, so compare the shape of the runs and not a single value), the change recovers to a median of 33 ms (30 fps) once its steps are taken, after 2 to 6 s.
- **Fast clock.** With synthetic 16.7 ms timestamps the loops never stepped although the real frames were 117 ms apart, which shows that the steps follow the frame timestamps the loop sees, and a machine that keeps its frame clock fast is not touched.
- **At device scale 1** (a 1920 × 1080 canvas) the same machine sits right at the threshold: median 50 ms, p95 50 to 67 ms, longest slow run 3 in both builds, so nothing stepped and nothing changed in either (MSAA resolve 1 per frame, canvas 1920 × 1080 to the end). A steady 20 fps (three vsyncs, 50 ms) is the boundary itself; the five-in-a-row rule absorbs its jitter.
- **Long tasks** in the 3D runs are page load in every run of both builds (3 to 5 tasks totalling 440 to 1190 ms in the first seconds); the software-GL cost of the 3D layer sits in the GPU process and shows in the frame interval, not in main-thread long tasks. After its steps the change had one further task in two runs (238 ms in C, somewhere after step 2; 297 ms in D, within a second of step 2), and the 0.2.15 runs none later.
- **Output.** The screenshot after the steps (1920 × 1080 at scale 2, scaled to CSS size) is visually the same as the 0.2.15 one: no black or stale frame after the target is reallocated.

Ambient layer, 1280 × 720 at device scale 2 (ratio 1.5, a 1920 × 1080 store) under 30 times CPU throttling (`Emulation.setCPUThrottlingRate`), 20 s per run, real clock:

| Build | Frames | Steps | What changed in the page | rAF callback ms per frame (mean) |
| --- | --- | --- | --- | --- |
| 0.2.15 | 372 and 457 | none (the detector would have stepped at 2.5 s and 8.2 s) | store 1920 × 1080 and 2 full-canvas fills per frame to the end | 8.2 and 7.0 over the run |
| Change | 425 | 1 at frame 40 (3.8 s), 2 at frame 125 (8.3 s) | store 1920 × 1080 to 1280 × 720, then fills per frame alternate 0, 2, 0, 2 | 12.1 before, 12.1 after step 1, 5.8 after step 2 |
| Change | 424 | 1 at frame 232 (13.8 s) | store 1920 × 1080 to 1280 × 720 | 12.1 before, 8.3 after |

At 1920 × 1080 and device scale 1 the ambient layer never engaged, with the CPU unthrottled or throttled 6 and 30 times (median 33 ms, longest slow run 1 to 6 in 0.2.15 and 1 to 4 in the change), and its store is already at ratio 1 there.

**Not claimed.** Main-thread long-task counts under 30 times throttling are noisy (22 to 54 in 20 s for 0.2.15, 56 to 68 for the change) and showed no consistent difference, so no ambient long-task improvement is claimed here; the ambient evidence is that each step engages and that the per-frame JavaScript halves after step 2 in the first run above.

**Risk to know.** That configuration (1280 × 720 at scale 2, 30 times throttling) is unstable on this host for both builds: the page was unresponsive for minutes in 5 of the 16 runs of the new build (4 stalls of about 155 s, 264 s, 115 s and over three minutes, the first of them script and the others mostly or entirely not script, plus 1 harness failure) and in 4 of the 12 runs of 0.2.15 (all harness failures; in the two whose cause was captured, `page.waitForSelector` timed out at 60 s because the page never rendered). No stalled run of the new build had taken a step before it stalled (two used the fast clock; in the other two the store was still 1920 × 1080 and the longest slow run was 2), so the only new work they ran was the detector's arithmetic. A control batch in reverse order (the new build first, 4 runs each) had no stall in the new build and 2 timeouts in 0.2.15. I attribute the stalls to the emulation (30 times throttling plus SwiftShader on a shared host) but cannot prove it, so they are listed and not explained away. Every 3D run (unthrottled, scale 1 and 2) was clean.

### 6.7 Not evaluated

The website's Lighthouse bad-mode frequency and severity (T5); GPU-backed hardware; Firefox and Safari; displays other than 60 Hz (the 50 ms threshold is three vsyncs at 60 Hz); an ambient long-task benefit (not shown above, under 30 times throttling).

### 6.8 Code map

Line references on the changed tree. `frameBudget.ts` (72 lines, all new): the thresholds and ladder sizes `:8-14`, the `FrameBudget` type `:16-31`, `createFrameBudget` `:33-72`. `useHomeTemplate.ts`: the import `:6`, the isotipo budget ref `:54`, the ambient engine receiving its budget `:205`, the effect-local budget and `skipNext` `:490-496`, the reset in `stop()` `:521-522`, `elapse` `:584`, the budget block of `draw` `:596-608`, a rebuilt scene brought to the reached step `:806-808`. `isotipoScene.ts`: the step state and `pixelRatio` `:296-299`, the target created with the step's samples `:321`, `resize` storing the ratio `:374-375`, `stepDown` `:387-400`. `particleStreaks.ts`: `backingRatio` with its cap `:70`, the engine documentation and fifth argument `:75-88`, the step state `:125-129`, `stop()` resetting `:406`, `capRatio` `:408-421`, `resize` remembering the ratio `:435-436`, the `start` reset and loop `:458-491`.
