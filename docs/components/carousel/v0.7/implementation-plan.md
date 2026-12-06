# Carousel v0.7 — implementation plan

- **Authority:** [spec](spec.md), [#731](https://github.com/egdev6/egdev-design-system/issues/731) and [S1–S5, L1–L4](../../../../odd/tasks/carousel-rail-731.md#log). Implement T1 before the owner-approved T1b extension; keep the release on hold.
- **Plan identity:** `contentSHA256: f4d80d15acc4da85d7b073067da7eff4465fc5e32ec8e47c0ac0b34bb3e8c771`. SHA-256 of UTF-8 bytes from `## 1. Boundaries` through EOF, with LF line endings and the final LF.

## 1. Boundaries

Keep the v0.6 rail geometry and accepted identity engine. Use the existing alpha-mask token and a register-independent fallback; hide the bar with the established full-width utilities. Add the approved projection on the opt-in rail only. Retain the slide as an untransformed snap/focus box with an inner visual surface and place the mask above the perspective scope when combined. Never introduce a timer-driven animation or inline appearance beyond the two unitless values. No stylesheet, tokens, dependencies, new public marker or shared-file writes.

## 2. Surfaces and sequence

| Step | File | Work |
| --- | --- | --- |
| T1 RED | `Carousel.test.tsx`, `Carousel.css.test.ts` | Compare omitted, false and each enabled flag; assert the scrollport, compiled mask and media/pseudo-element rules, and unchanged navigation. |
| T1 GREEN | `types.ts`, `useCarousel.ts`, `Carousel.stories.tsx` | Add rail-only booleans and static utilities; retain legacy layouts and show each register. |
| T1b RED | `Carousel.test.tsx`, `Carousel.css.test.ts` | Pin SSR zero values, visible-center/actual-pitch calculations, clamping, LTR/RTL, coalescing/cleanup, focus and production projection/fallback rules. |
| T1b GREEN | `types.ts`, `useCarousel.ts`, `Carousel.tsx`, `Carousel.stories.tsx` | Batch untransformed box reads before CSS writes; add a presentation shell and inner poster only for coverflow. Use static perspective, matrix inputs and overrides; retain the current frame and replace backing dimming. Demonstrate the middle TipCard in Pulso. |
| Preserve | Existing Carousel includes `index.ts` and the established atom composition | Run all Carousel tests, including non-rail, controlled identity, drag, focus and empty-state regressions. The barrel does not change. |

## 3. Verification and handoff

Run `pnpm exec vitest run packages/ui/src/molecules/carousel --maxWorkers=2 --no-cache --configLoader runner`, `pnpm typecheck` and `pnpm lint`. Check Carousel's existing metadata tests without changing shared fixtures. In authorized local Chromium use built UI and native token CSS without a browser-side Tailwind compiler. Verify real projection by observing a measured change with perspective disabled temporarily, not just inspecting `matrix3d`; check both registers, projected pointer targets, narrow keyboard focus and the preference fallbacks. Record results separately from visual approval, packed consumption and browser Controls evidence.

T2 owns convention review, source re-pins, the catalog and generated artifacts. Hand over exact exception text rather than editing the shared contract. T3 owns broader verification, review and delivery; L2 holds the release.
