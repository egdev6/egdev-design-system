# Icon v0.6 — implementation evidence

**Scope:** [S9, L5](../../../../odd/tasks/quorb-requests-676-677-682.md#log) (task T7). See the [contract](spec.md) (payload SHA-256 `f98cfdea3f0714981c48df712f35c73123b97ec320dc7cf1dbf09aa37dff80bd`, recomputed from the unique `## 1. Purpose and scope` line through EOF, no CR bytes), the [plan](implementation-plan.md) and the [Sidebar v0.5 evidence](../../sidebar/v0.5/implementation-evidence.md), which holds the shared commands and the full parent-owned list. This record is not an independent review or a new expected-design approval.

## Verification

- **RED:** `pnpm exec vitest run packages/ui/src/atoms/icon/Icon.test.tsx packages/ui/src/organisms/sidebar/Sidebar.test.tsx --maxWorkers=2 --no-cache --configLoader runner` exited 1: 19 failed, 97 passed. Ten failures were Icon's: the descriptor lookup threw `TypeError: Cannot read properties of undefined (reading 'map')` for the two new names; the public inventory and Gallery expected 54 names and found 52; the data module did not mention Quorb; and the S9-string, same-root swap, passive-behavior and no-transform cases could not find the glyphs. They failed for the missing glyphs, not for dependency or setup errors.
- **RED (types):** `pnpm typecheck` exited 2 with 11 errors, all `IconName` rejecting `panel-left-close` and `panel-left-open`.
- **GREEN:** the same focused run exited 0: 118 passed (Icon 98, Sidebar 20). `pnpm typecheck` and `pnpm lint` exited 0.
- **PRESERVE:** Icon's 89 earlier cases still pass. Three were edited because the closed set grew (the inventory moved from 52 to 54 names with the public type equality, the Gallery count, and the data-module provenance check); every other earlier case, including both physical arrows in LTR and RTL, root identity across swaps, presets, fill, accessibility and the file contract, is unchanged. The nine added cases: the two S9-string renders, the same-root swap that changes only the chevron, the two LTR/RTL no-transform renders, the two passive-behavior renders, and the two per-name 24×24 renders that `Object.keys(iconPaths)` now generates.

The glyph strings are asserted against the literals quoted by S9, not generated from the implementation: `M3 4h18v16H3zM9 4v16` with `m15 10-2 2 2 2` for `panel-left-close`, and with `m13 10 2 2-2 2` for `panel-left-open`. Lucide 1.55.0's own `panel-left-close` and `panel-left-open` were read from `node_modules` only to confirm they differ (a rounded 18×18 `rect`, `M9 3v18`, and chevrons `m16 15-3-3 3-3` and `m14 9 3 3-3 3`); nothing was copied from them.

## Not evaluated

Appearance of the glyphs at 16px, expected-design conformity (none approved), actual Storybook Controls widgets, and SSR and packed-consumer behavior. No new capture was made.

## Decisions closed by the owner (L7)

- **RTL:** the panel glyphs are not mirrored and stay physical ("no"). This is the behavior the tests already pin (no `transform` in LTR or RTL), so no code changed.
- **Provenance:** the glyphs are the project's own ("es nuestro"); no `THIRD_PARTY_NOTICES.md` entry. The `icon-paths.ts` header records it. No notice file was touched.

## Parent-owned integration

Not edited here (outside this task's surfaces). The Sidebar evidence lists the exact lines, registry hashes and follow-ups; for Icon:

- `packages/ui/src/lib/storybook-docgen.test.ts` and `storybook-controls.test.ts`: the 52-name `expectedIconNames` lists, the length and uniqueness checks for `Icon.name`, `FieldMessage.icon` and `EmptyState.icon`, and the `IconProps.name` description (`closed 54-name system icon set.`). Observed red: four tests, all "expected length 52 but got 54".
- `scripts/design-system-artifact.test.mjs` (the same description), regenerated `packages/system/design-system.json` and `system.md` (the `name` description; it stays a required `enum` with no literal value list), and the MCP README examples.
- `skills/_shared/prop-naming.json`: refresh the four `IconProps` usages (`icon-glyph-name`, `preset-dimensions`, `accessible-name`, `filled-glyph`) from `sha256:72bf619c26353559206b39752e15a899a0779a4e7f93f59efd04429ba7066541` to `sha256:bda6a6b595a47decc2a87449610be4590d1427fc6b74be23a945b13a28088881` after reviewing `IconProps`, and the `icon-glyph-name` usage text to 54 names; then regenerate `docs/prop-naming.md` and run the registry checks.
- `scripts/catalog_data.py` (Icon row, line 21) and the generated catalog files; the Unreleased changelog entries (exhaustive `IconName` maps must add the two names); package SSR and consumer fixtures if they should cover a panel glyph.
