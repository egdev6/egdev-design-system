# GaugeGroup v0.3 — implementation plan

**Scope and authority:** [#710 item 3](https://github.com/egdev6/egdev-design-system/issues/710#issuecomment-7435956182), [ODD T2 / S3](../../../../odd/tasks/quorb-710.md#specs), [L2](../../../../odd/tasks/quorb-710.md#log) and the [v0.3 spec](spec.md). This bounded plan accompanies the implementation per L2; it is not a separate approval receipt.

**Plan identity:** `contentSHA256: sha256:f37088f3a947b86718dcef3f2f88b7a1e6cc03f95d5efb3402816e27a93e7682`, UTF-8 bytes from `## 1. Bounded work` through EOF, including the final LF.

## 1. Bounded work

1. Test through the public GaugeGroup export before changing implementation: default/omitted parity, compact insets for all three counts at preset and numeric diameters, and the independent hidden-list contract. Retain the existing v0.2 tests.
2. In `types.ts`, add the closed optional `density` union with a select control and the bare `default` tag. Add final compact compound variants for slots 1 and 2 (zero-based) and centers with 2 and 3 readings. Per-part `cn()` keeps only the last declaration for the same inset property. Reuse the outer slot and single-ring center declarations, which already express zero inset and one stroke.
3. In `useGaugeGroup.ts`, consume `density` with a `default` fallback and pass it to the slot/center CVAs. Leave the existing preset variants, numeric validation and frame property, independent list variant, and arc logic intact. `GaugeGroup.tsx`, `index.ts`, and the geometry-only `gauge-group.css` keep their existing JSX, export and layout roles unchanged.
4. In `GaugeGroup.stories.tsx`, add `CompactOrb`, a 32 px orb with three readings, a visually hidden list and a consumer-style decorative logo. Preserve the required-only `Default` args and the existing diagram-only example. Do not add manual controls, tokens, stylesheets or dependencies.

## 2. Verification and handoff

| Check | Command or evidence |
| --- | --- |
| RED → GREEN and preserve | `pnpm exec vitest run --no-cache --configLoader runner packages/ui/src/molecules/gauge-group/GaugeGroup.test.tsx` |
| Existing CSS regression | `pnpm exec vitest run --no-cache --configLoader runner packages/ui/src/lib/storybook-css.test.ts -t 'compiles GaugeGroup slot and shared-center geometry'` (in-memory preview build; requires previously built token CSS). |
| Types and lint | `pnpm typecheck`, then `pnpm lint`. |
| Geometry evidence | Derive the numeric clear-center ratio and distinguish it from the preserved token sizes. |
| Parent integration (T3) | Registry convention and usage re-pins, emitted compact CSS, docgen and installed Controls assertions, packed consumer checks, catalog and generated artifacts. |
| Remaining visual / AT evidence | Inspect a 32 px compact orb against a comparable approved reference, and check its actual Controls and assistive-technology output. No new reference is adopted here. |

Edits are limited to the GaugeGroup implementation and its versioned documentation. No shared, generated or historical files are edited, and no commit or remote action is performed by this worker.
