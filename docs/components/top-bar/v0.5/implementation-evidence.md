# TopBar v0.5 — implementation evidence

Website backlog T8, S3–S5. The L14 approval covers the spec and implementation plan; the owner Storybook gate is separate.

## Acceptance checks

| ID | Before implementation | After implementation |
| --- | --- | --- |
| TB5-01 | Both restored-scroll initial backings reached `glass`, but neither emitted the black-fill utility. Preview CSS had no scoped alpha rule. | The public header selects glass over both initial backings. Built CSS has the guarded 90% canvas fill and a bottom-only brand edge. Solid level 2 and both filter resets are emitted for missing color or filter support and reduced transparency. The existing glass shadow and non-glass backing remain. |
| TB5-02 | The exposed row had only the padded `--content-max` cap; preview CSS lacked the expanded scoped rule. | The root-scoped cap parses as `calc(var(--content-max) + 2 * var(--gutter))`; it is on the border-box row only, with the original logical padding and height. Full width has no cap. At 1440 CSS px, token arithmetic gives 1136 → 1200 px in Pulso (edges 120 and 1320), and still 960 px in apps. These are not browser measurements. |
| TB5-03 | No RED expected: the integrated v0.4 behavior already passed in jsdom. | Existing TopBar and Dialog tests pass unchanged. The Pulso case and packed hydration use real Radix: first destination focus, one End, separate portal, and focus/lock cleanup crossing 900 CSS px using the fixture's container observer. |
| TB5-04 | Default output and explicit state selection already passed; the new paint wiring failed in TB5-01. | Default app landmarks and backing are pinned; emitted selectors reject absent, unknown and nested-only registers. Explicit state overrides scroll. Installed docgen and Controls inference, packaged types, SSR and hydration pass without a prop, export, stylesheet or import-order change. |

TopBar RED: exit 1, 3 failed / 33 passed. Preview/docgen/Controls RED: exit 1, 2 failed / 570 passed. The failures were missing Pulso utilities or selectors, not interaction regressions.

## Automated verification

All final checks below exited 0.

- `pnpm exec vitest run packages/ui/src/organisms/top-bar/TopBar.test.tsx --maxWorkers=2 --no-cache --configLoader runner`: 36 passed.
- `pnpm exec vitest run packages/ui/src/molecules/dialog/Dialog.test.tsx --maxWorkers=2 --no-cache --configLoader runner`: 53 passed.
- `pnpm exec vitest run packages/ui/src/lib/storybook-docgen.test.ts packages/ui/src/lib/storybook-controls.test.ts packages/ui/src/lib/storybook-css.test.ts --maxWorkers=2 --no-cache --configLoader runner`: 572 passed.
- `python3 scripts/build_catalog.py`: 127 rows; no reclassification. `pnpm props:docs`, `pnpm props:check`, `pnpm test:props`: refreshed ten usage revisions, 147 tests passed; the naming approvals did not change.
- `pnpm artifact --write`, `pnpm artifact --check`, `pnpm system:docs`, `pnpm system:check`, `pnpm mcp:readme`: outputs regenerated and drift checks passed.
- `pnpm test:artifact`: 75 passed. `pnpm test:system`: 50 passed. `pnpm test:mcp`: 21 passed.
- `pnpm typecheck`, `pnpm lint`, `pnpm build`, `pnpm storybook-build`: passed. Storybook built both Pulso examples; this is not browser verification.
- `pnpm test`: 4,815 passed in 169 files.
- `pnpm test:package-exports`: 160 passed. `pnpm test:package-consumption`: 14 passed across packed React 18.3.1 and 19.3.0, with online installation into temporary stores and both native and Tailwind CSS builds.

## Owner Storybook gate

**Visual conformity: Not evaluated.** No adopted expected-design reference or VIS-01–03 captures were available in this worktree. `PulsoScrollGlass`, `PulsoCompact` and the existing packed and DOM fixtures provide comparable scenarios, not real-reference evidence. No preview session or capture was run.

- Measure the usable row and unchanged header/query-container geometry, including the cap boundary, narrow and RTL layouts. Inspect the inclusive 900 CSS px boundary at real fractional container widths.
- Verify rendered contrast and focus against light and dark backdrops, actual unsupported/reduced-transparency paint, forced colors and reduced motion. Check the compact targets, portalled sheet and Docs Controls at the proposed viewport sizes and zoom levels.
- Run the #392 combined CSS path when available; this worktree verified the documented split native and Tailwind imports only. View transitions remain deferred.
