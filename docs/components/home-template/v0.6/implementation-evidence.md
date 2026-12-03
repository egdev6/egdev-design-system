# HomeTemplate v0.6 — implementation evidence

- **Authority:** [ODD T9 / S4, L15–L16](../../../../odd/tasks/pulso-parity.md#log), [#670](https://github.com/egdev6/egdev-design-system/issues/670), [#645](https://github.com/egdev6/egdev-design-system/issues/645), [#610](https://github.com/egdev6/egdev-design-system/issues/610). [Spec](spec.md) and [plan](implementation-plan.md). L15 authorizes the retry-and-warn and slot-local radial outcomes, independent of glass.
- **Observed on:** `feat/website-finish`, base `a726b453` plus the working tree; Node 24.22.2, pnpm 10.34.6, Vitest 4.1.12. Other lanes had concurrent worktree changes. No commit, build, release, write to GitHub or changes to scripts/tokens by this writer.
- **Status:** Required source checks pass. Browser paint and the #645 budget are **Not evaluated**. The pre-amendment packed pins are listed below; those suites were not run.

## 1. Acceptance evidence

| ID | Verdict | Observed |
| --- | --- | --- |
| HT6-01 | Pass (source) | Both HomeTemplate reads and standalone AmbientBackground recover on either the next frame or window load, without recreating the engine. Tests reject a CSS variable, an eight-digit hex value and RGB syntax; valid short and long hex still work. An already-loaded document does not register a load retry. |
| HT6-02 | Pass (source) | Exhausted attempts warn once, including HomeTemplate in production; construction throws/rejections warn once with the cause. Fake-frame and listener assertions cover cleanup before retry and a stale frame delivered after unmount. Confirmed standalone StrictMode replay does not duplicate its warning. |
| HT6-03 | Pass (source); browser paint pending | The Pulso test observes no filter on either canvas and one radial light below the isotipo canvas. Its 200 × 200 box follows the exact test projection as it moves from x=100 to x=300. The focused case compiles the rendered utility candidates with Tailwind and sees a closest-side radial fill, a transparent fallback to the existing decorative token, root scope and both preference conditions. The reduced-motion static light blanks at zero target and after context loss. |
| HT6-04 | Not evaluated | No local probe matches the approved presented-frame trace. The website must re-trace; see §3. |

**Preservation:** Grafito, unknown/missing register and a nested Pulso register retain the original renderer arguments and fallback policy; the Grafito draw test gets no nonzero radial opacity. The SVG is unpainted/off-register and the four top-level layers, both engines, strict parsers, tokens and public API stay intact. The startup fix applies to all registers. This is not a packed/browser comparison of resolved pixels.

## 2. Test-first record

| Command | Observed result |
| --- | --- |
| `pnpm test packages/effects/src/home-template packages/effects/src/ambient-background packages/effects/src/atoms/isotipo3d` (RED) | Exit 1: 18 failed, 474 passed (492 total). Geometry retained the old canvas filter and no radial layer; startup performed one read with no retry frame/load hook and did not report construction failure. Standalone Canvas2D construction threw out of the effect. |
| Same focused command (GREEN / final) | Exit 0: 492/492, 17 files. Includes existing choreography, #585 frame-budget, standalone and cleanup cases. |
| `pnpm typecheck` | Exit 0 after correcting the test double and computed-style type. |
| `pnpm lint` | Exit 0, 1199 files on the final run. Earlier runs reported formatting in the new effects code (corrected) and concurrent changes in `scripts/design-system-artifact.test.mjs:3188` and `scripts/pilot-consumer.test.mjs:183` (corrected in the other lane). |
| `pnpm test` | Exit 0: 5113/5113, 174 files, plain command. |

## 3. Browser and #645 budget

The supplied `pulso.html` uses an unfiltered fixed drawing canvas (line 39), measured slots (line 46) and an additive radial sprite with transparent edges (lines 2025–2033). Use that as design direction, not as observed React/packed pixels. No VIS capture or visual hash was generated.

The [v0.5 gate](../v0.5/decision-memo.md) is a production site run with both effects enabled, foreground hardware-accelerated Chromium at 1920 × 1080 CSS px, DPR 1 and 60 Hz. Drive the same native wheel stream down and back up. Both legs must meet all four thresholds on at least four of five valid warm runs: p95 presented interval ≤25 ms, no interval >50 ms, at most one main-thread task ≥50 ms, and total blocking ≤25 ms. The historical #645 headless diagnostic used rAF-driven scrolling; disabling the filter improved the reported down-leg p95 from 83.2 to 33.3 ms, but neither proves the new build meets the gate.

The [v0.1 Storybook probe](../v0.1/observed/browser-probe.mjs) samples states after scroll jumps. The [packed atmosphere probe](../../../../scripts/lib/home-atmosphere-probe.mjs) tests pixels, contrast and focus, and the [#585 evidence](../v0.2/performance-585.md) concerns engine time. None measures presented scroll intervals in the approved scenario. **Re-trace on the site** and separately confirm the Firefox startup report and live glow/preferences.

## 4. Parent handoff

- **Package exports pin:** [`scripts/package-exports.test.mjs:13028–13036`](../../../../scripts/package-exports.test.mjs#L13028) still expects the removed emitted filter (first assertion: `Missing emitted Pulso drop-shadow`) and both filter-override rules. Replace those expectations with the emitted radial recipe and its scoped suppression.
- **Package consumption pin:** [`scripts/package-consumption.test.mjs:13964`](../../../../scripts/package-consumption.test.mjs#L13964) still expects a non-`none` computed filter for Pulso/reduced motion in the native and Tailwind fixture. The new canvas intentionally computes `none`; check the slot-local light separately and keep the no-glow SSR/fallback checks. These are stale assertions identified in source, not claimed packed-run failures.
- **Registry evidence:** Whole-file [`packages/effects/src/home-template/types.ts`](../../../../packages/effects/src/home-template/types.ts) SHA-256 is `53dddc84eb8ac2c50539499da4f2c729c02baf2fb1ffbaa621ce6018cde0ee68`. The registered `source.revision` entries for `choreography-zone-table`, `anchor-zone-binding`, `zone-change` and `isotipo-placement` still use `d9b532a6e2bd498860a389bdf97017a781fe81b01301b6ae19b5dec4f1f51c45`; refresh their evidence and the generated view, not the API or convention approvals.
