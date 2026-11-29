# #585 — effects keep the main thread free on large viewports (phase 1)

Branch `perf/effects-main-thread-585`. Consumer request egdev6/egdev-design-system#585 from egdev-website. Phase 1 is
internal only: no public API, prop or visual change. Gates: owner scope choice → test-first implementation →
verification → PR → release → website Lighthouse measurement → decide phase 2.

## Specs

- S1 — #585, verbatim: "The home keeps the `@egdev/effects` ambient canvas and the Isotipo 3D scene, but the page stays
  responsive while they run: scrolling and clicks are not delayed by the effects." … "The need is a bounded per-frame
  cost for the effects on large viewports, so a page that composes them does not hold the main thread continuously."
  Owner choices, verbatim: "Fase 1: 1+2+3+4 (Recomendado)" and "La web con Lighthouse (Recomendado)".
- S2 — No layout reads in the HomeTemplate isotipo frame loop. The anchor rect and the sticky-ancestor flag
  (`useHomeTemplate.ts` ~:597-630, `getBoundingClientRect` and the `getComputedStyle(parent).position` walk) are measured
  outside the rAF callback (on mount, `measure()`, scroll, resize and the existing ResizeObserver) and read from a cache in
  the loop. Rendered output for the same scroll position and viewport is unchanged.
- S3 — No repeated fit or per-frame allocations. The idle sway no longer invalidates the camera fit (`isotipoScene.ts`
  ~:477, :511-529): the 32-step fit runs only when its geometric inputs (viewport, anchor rect, projection) change. No
  per-frame `JSON.stringify` (~:513) and no per-frame `Vector4` allocation from `getViewport`/`getScissor` (~:633-634).
  The rendered pose and framing are unchanged.
- S4 — Offscreen pause. The isotipo loop stops scheduling frames while its anchor is fully outside the viewport (or travel
  is null) and resumes when it re-enters, as it already does for a hidden tab and a zero target. No frame is scheduled
  while paused.
- S5 — Ambient canvas cost bounded by area. The ambient backing store (today `innerWidth*dpr × innerHeight*dpr`, dpr
  ≤ 2) is capped at a maximum pixel count, scaling the effective dpr down on large viewports, with the canvas still
  covering the viewport at CSS size. The glow gradient and its color strings are created once per resize, not per frame.
  The cap value is chosen so that a 1920×1080 viewport at dpr 1 is not reduced, and recorded in the plan and docs.
- S6 — Unchanged: public types and props of HomeTemplate, AmbientBackground, Isotipo3D and ScrollReveal; reduced-motion
  behaviour; hidden-tab and zero-target stops; mobile paths. Existing tests keep passing unmodified except where they
  asserted per-frame layout reads or allocations S2–S3 remove.
- S7 — Docs: an implementation note under `docs/components/home-template/v0.2/` recording S2–S5 and the S5 cap;
  `packages/effects/CHANGELOG.md` `## Unreleased` entry citing `(#585)`. Release: effects patch. After release, the
  egdev-website session reruns the same Lighthouse desktop preset and reports TBT, TTI and long tasks.
- S8 — Phase 2, owner choice, verbatim: "Fase 2: degradación por tiempo de frame (Recomendado)". Internal only: no public
  type, prop, export, token or dependency change. One new internal, non-exported module is named here:
  `packages/effects/src/home-template/frameBudget.ts` (the slow-run detector shared by both loops).
- S9 — Slow-run detection. Each HomeTemplate loop (isotipo and ambient) measures the interval between its own rAF
  callbacks. A frame is slow when its interval exceeds 50 ms. A slow run is 5 consecutive slow frames. The first frame
  after a start, a resume from a hidden tab, an offscreen pause (S4) or a zero-target stop is not measured. A fast frame
  resets the run.
- S10 — Step-down ladder, one step per slow run, in this order. Isotipo: (1) composite render target `samples` 4 → 0
  (renderer `antialias` is fixed at WebGL context creation and is not changed; amended in L9); (2) pixel ratio cap 1; (3) render every second frame (30 fps at 60 Hz) while the
  pose keeps advancing with real elapsed time. Ambient: (1) backing ratio cap 1; (2) draw every second frame with motion
  advancing by real elapsed time. After the last step no further change happens.
- S11 — Monotonic per mount. A step is never undone while the template stays mounted; a remount starts at full quality.
  Steps are independent per loop. A viewport resize keeps the current step.
- S12 — Unchanged on a normal machine: with every frame at or below 50 ms, no step is taken and output equals 0.2.15
  byte for byte under the existing tests and probes; reduced motion, hidden tab, zero target and offscreen pause behave
  as in 0.2.15. Docs: `docs/components/home-template/v0.2/performance-585.md` gains a phase 2 section (thresholds,
  ladder, rationale, evidence); `packages/effects/CHANGELOG.md` `## Unreleased` cites `(#585)`. Release: effects patch;
  the website reruns its Lighthouse presets and reports the bad-mode frequency and severity.

## Tasks

| ID | Specs | Task | Route | Status | Commit |
|---|---|---|---|---|---|
| T1 | S1 | Scope and measurement choice | owner | Done (L3) | this branch |
| T2 | S2–S7 | Test-first implementation and docs | worker + verifier | Done (L4–L5) | this branch |
| T3 | S7 | PR, owner merge, release, website measurement, decide phase 2 | inline | Done (L6–L7) | 97f9f81, 273c600 |
| T4 | S8–S12 | Phase 2: frame-time step-down, test-first, docs | worker + verifier | Done (L8–L9) | 91f7e4b |
| T5 | S12 | PR, owner merge, release, website measurement, close #585 | inline | Done (L10) | a7530a4 |

Risk: item 6 — performance and visual parity are weakly covered by unit tests; verification adds a browser probe.

## Log

- L1 — Owner request, verbatim: "vamos con los pendientes por orden".
- L2 — Read-only exploration (task mx0hzzz1-8-yb3o): the website mounts only `HomeTemplate`
  (`egdev-website/src/components/home-sections.tsx:1071-1083`). Isotipo loop `useHomeTemplate.ts:551-581` never idles:
  per-frame `getBoundingClientRect` and parent `getComputedStyle` walk (:621-630), sway in `fitKey` re-runs the 32-step
  fit (`isotipoScene.ts:477,511,516-529`), per-frame `JSON.stringify` (:513) and `Vector4` (:633-634), `antialias` plus a
  4× MSAA full-viewport target and two passes (:91,388,649-653). Ambient loop `particleStreaks.ts:257-384`: two
  full-canvas fills, a new radial gradient and color strings per frame, no throttle, backing store up to 2× dpr
  (`useHomeTemplate.ts:309-314`). No performance contract exists (`ambient-background/v0.2/approval.md:11`).
- L3 — Owner choices recorded in S1. Options 5 (MSAA and pixel-ratio cap), 6 (30 fps or converged-pose skip) and 7 (a
  public quality prop) are deferred to phase 2, pending the website measurement.
- L4 — T2 worker (mx0jkk41-9-hy1y). S5 cap: 1920 × 1080 = 2,073,600 device pixels; effective ratio
  `min(requested, 2, sqrt(cap / (w·h)))` (2560×1440 → 0.75, 3840×2160 → 0.5). Effects vitest 359 → 433; `pnpm test`
  4686, typecheck, lint and build exit 0. Probe (headless Chrome, SwiftShader, 1920×1080, 10 s idle), before → after:
  ambient long tasks 45/2545 ms → 2/109 ms and radial gradients 241 → 0; 3D below the fold rAF 123 → 0 and long tasks
  123 → 0; 3D in view layout reads 210/210 → 0/0 with main-thread time bound by software GL. Reduced-motion screenshots at
  six scroll positions byte-identical. Deviations for the owner: (a) the fit is taken on the un-swayed group, so under
  sway the camera is 0.23% closer (~1.2 px on a 540 px isotipo), against S3 "framing unchanged"; (b) CSS transition and
  animation tracking on anchor ancestors (7 listeners) beyond the S2 trigger list, because ScrollReveal moves boxes without
  scroll or resize events; (c) S4 pauses on the confinement mask (anchor plus padding), not the DOM box. Four existing
  assertions that pinned per-frame re-fit or re-measure were reshaped (S6). Verified line references are in
  `docs/components/home-template/v0.2/performance-585.md` §5.
- L5 — Independent verification (mx0lt4c4-a-gpc1): S2–S7 pass, no blockers; effects 433, `pnpm test` 4686, typecheck, lint
  and build exit 0; old tests on the new source fail exactly the 4 reshaped assertions; public `dist/index.d.ts`
  unchanged. Browser, before → after: layout reads 464–474 → 2 with the 3D in view; below the fold rAF 235 → 0;
  ambient gradients 601 → 0; backing stores 2560×1440 and 3840×2160 → 1920×1080. Reduced-motion screenshots 16/16
  identical. Deviations judged: (a) immaterial, (b) correct and leak-free, (c) the right predicate. Advisory fixed inline:
  motion was tracked per element, so a second transition on the same element was lost when the first ended. Now keyed by
  `propertyName` / `animationName`. RED 2 failing (the cleanup test passed on both), GREEN; effects 436/436.
- L6 — Released in `@egdev/effects` 0.2.15 (PR #592, release PR #594, main 273c600). Website Lighthouse 12 report (`next
  start`, medians, before 0.2.14 → after 0.2.15). Desktop, 8 runs: TBT 173 → 160 ms, TTI 1232 → 1137 ms, LCP 997 → 914
  ms, main-thread 2735 → 2797 ms, effects chunk 2399 → 2436 ms, 1 long task (~223 ms, init) both. Mobile, 3 runs: TBT
  213 → 171 ms, TTI 6610 → 5914 ms, LCP 5367 → 4665 ms, main-thread 1314 → 1158 ms, long tasks 5 (583 ms) → 4 (496 ms).
  Correction: the 3,490 ms TBT in #585 was a bimodal "bad mode", not the steady state. It still occurs after phase 1:
  1/8 full (TBT 689, effects 5.3 s, 20 back-to-back long tasks of 56–96 ms from ~2.2 s to ~4.7 s, category "Other",
  likely WebGL on headless software rendering) and 2/8 partial; before-runs 0/8 in this session. Phase 1 did not
  measurably change steady-state effects cost. Website suggestion: a frame-time budget aimed at runs of slow frames.
- L7 — Owner phase 2 choice recorded in S8. Branch `perf/effects-frame-budget-585`. Thresholds (50 ms, 5 frames), the
  ladder order and monotonic steps were set by the parent in S9–S11 to target the reported run of ~80 ms frames without
  oscillation.
- L8 — T4 worker (mx0vcw2k-e-8jhu): new internal `frameBudget.ts` (named in S8); effects 436 → 519 tests with no
  existing test modified; `pnpm test` 4773, typecheck, lint, build and artifact check exit 0; `dist/index.d.ts` identical.
  RED: hook 24/29, scene 12/19, ambient 18/21 failing; 56 detector/ladder mutations all killed. S12 pins identical to
  0.2.15 (isotipo `f83f71ff`, ambient `6e99d91`, standalone engine `1945ae3c`). Probe (SwiftShader, 1920×1080 at scale
  2): steps engage and the median frame interval falls from 117–183 ms to 33 ms; a fast synthetic clock never engages.
- L9 — Independent verification (mx0z8kpi-f-it1d): S8, S9, S11 and S12 pass; 15 parity dumps against main byte-identical
  (16.7 ms, exactly 50 ms, mixed and 4-slow-1-fast cadences, lifecycle, standalone engine); `dist/index.d.ts` identical;
  no busy loop, catch-up spike or leak; throttled-CPU stalls reproduce on main before either effect starts, so they are
  emulation, not the change. S10 failed only on its own wording: "no renderer antialias for new frames" is impossible in
  three r160 (context-creation setting). The parent wrote S10 (L7), so S10 step 1 is amended to the composite target's
  samples only, as implemented. Advisory not taken: a startup grace period (warm-up frames can count); the first frame
  is excluded as S9 states. Its regression probes were added, and §6.2 no longer claims the two loops never run at once.
- L10 — Released in effects 0.2.16 (PR #595, release PR #596, main a7530a4). Website report: upgrade, doctor 0/0/0,
  typecheck, lint, next build and vitest 1180 green. Lighthouse 12.8.2 desktop, interleaved A/B 0.2.15 vs 0.2.16:
  moderate load TBT 184 → 183 ms and effects 2400 → 2376 ms (no change); saturated host TBT 6544 → 1714 ms and long
  tasks 417 (28.3 s) → 118 (7.4 s), better in 10/12 pairs (sign test p≈0.04). Calm host bad mode 0/52 before and 0/23
  after: it correlates with host CPU contention, not the build. Visual: reduced-motion byte-identical, animated within
  noise. Owner grant, verbatim: "Cerrar (Recomendado)"; #585 commented and closed. The startup grace period is dropped.
