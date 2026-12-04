# GaugeGroup v0.2 — implementation plan

**Scope and authority:** [#677](https://github.com/egdev6/egdev-design-system/issues/677), [T2, S5–S6](../../../../odd/tasks/quorb-requests-676-677-682.md#specs), [L2](../../../../odd/tasks/quorb-requests-676-677-682.md#log) and the [v0.2 spec](spec.md). This plan is recorded with the implementation per L2 for PR review, not a separate technical-approval receipt.

**Plan identity:** `contentSHA256: sha256:8c6666b366ff3aac07bdd25943883ae73b3927078f00933fa0a7af770cdd8908`, UTF-8 bytes from `## 1. Bounded work` through EOF, including final LF.

## 1. Bounded work

1. Add the separate GaugeGroup numeric-diameter exception to `AGENTS.md` and `skills/_shared/component-contract.md` first (S6). Do not alter the Gauge wording or extend the Material exception.
2. Pin public behavior in `GaugeGroup.test.tsx` before production edits: one reading, invalid tuples/size, hidden ordered list and cue association, finite/invalid diameters and proportional geometry. Retain the two-/three-reading, preset, unavailable and passive-contract regressions.
3. Extend the tuple and props and add static diameter, slot, center and list variants in `types.ts`. In `useGaugeGroup.ts` mirror Gauge's finite-positive numeric predicate and `md` fallback without altering Gauge or converting unknown Group presets into valid ones. Derive position text, frame custom property and classes in the hook; pass them to the existing JSX. Keep list semantics with list styling removed.
4. Keep the existing slot/center stylesheet and shared Gauge arc engine unchanged. Add English `SingleRing`, `NumericSizes` and `DiagramOnly` stories for the new contract, leaving `Default` required-only. Use a boolean control for `hideList` and the established mixed-union no-control convention for `size`.

## 2. Verification and handoff

| Check | Command or evidence |
| --- | --- |
| RED → GREEN | `pnpm exec vitest run --no-cache --configLoader runner packages/ui/src/molecules/gauge-group/GaugeGroup.test.tsx` |
| Existing emitted CSS regression | `pnpm exec vitest run --no-cache --configLoader runner packages/ui/src/lib/storybook-css.test.ts -t 'compiles GaugeGroup slot and shared-center geometry'` (in-memory Storybook preview build) |
| Types and lint | `pnpm typecheck`, then `pnpm lint` |
| Geometry and controls | Parent adds shared emitted CSS/consumer and docgen/Controls coverage for the new variants and props. |
| Visual and assistive technology | Parent checks the 32 px three-ring diagram, larger fractional diameter and preset Grafito, accessibility tree and actual widgets; no new expected visuals are adopted by this plan. |

Leave the shared registry, assertions, offering catalog and generated artifacts to T4/S8. Preserve all v0.1 and Gauge evidence, installed dependencies, tokens, other components and Quorb code. No commit, release, remote issue change or browser server is part of this writer's work.
