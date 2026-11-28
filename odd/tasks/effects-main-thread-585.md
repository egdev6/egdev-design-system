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

## Tasks

| ID | Specs | Task | Route | Status | Commit |
|---|---|---|---|---|---|
| T1 | S1 | Scope and measurement choice | owner | Done (L3) | this branch |
| T2 | S2–S7 | Test-first implementation and docs | worker + verifier | Done (L4–L5) | this branch |
| T3 | S7 | PR, owner merge, release, website measurement, decide phase 2 | inline | pending | pending |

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
