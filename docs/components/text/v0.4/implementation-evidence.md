# Text v0.4 — implementation evidence (#398)

The [approved spec](spec.md) and [implementation plan](implementation-plan.md) are recorded in `odd/tasks/website-backlog-v2.md` (T6, S4–S5, L7 and L9). This evidence covers implementation, not owner Storybook approval or expected-design adoption.

`Text` selects one ink pair for its eyebrow. `tone="flood"` uses `--color-fg-on-flood` for the label and the existing empty diamond on an opaque flood band. Omitted tone, malformed explicit variants and unsupported combinations do not select it. Heading, the display and body APIs, legacy CSS, tokens and dependencies are unchanged. The merged Docs/Controls row lists all available tones without a global default; the title-only `canvas` default remains in the description and in runtime behavior.

## Acceptance evidence

| ID | RED | GREEN / preservation | Still pending |
| --- | --- | --- | --- |
| TE-01 | Both public eyebrow calls retained secondary/neon classes; TypeScript rejected both positives. Real docgen and the installed Controls pipeline lacked `flood`. | Both opt-ins select and remove the expected classes on rerender. Invalid values, prop consumption and public union negatives pass. Docgen and installed Controls show three Text options, no global default and unchanged Heading choices. | Actual Storybook widgets. |
| TE-02 | Neither public host example acquired the flood ink; the production CSS scan found no flood diamond rule. | The rendered `SectionShell` uses its solid flood recipe over black and Grafito. Production CSS resolves the text and `::before` declarations and host background tokens; Text emits no own paint. The spec's 5.31:1 token calculation is a baseline, not a browser measurement. | Computed colors, actual background and contrast on both hosts and on the eventual website register. |
| TE-03 | Switching the public tone produced no ink delta. | Only two ink classes change; casing, type, gap and mark geometry utilities remain. The inverse Heading has its separate display recipe. | Loaded-font metrics, narrow/wide layout, zoom and eventual website scale. |
| TE-04 | Truncating native and Slot roots lacked the flood diamond class. | Native tags, Slot child ref, attributes, supported width merges, full copy and one empty pseudo-element recipe pass. A host-owned disclosure in the DOM fixture is the next tab stop and opens from the keyboard; the story supplies a separate native disclosure. | Browser clipping/mark placement, forced colors, accessibility tree and keyboard/touch on the story. |
| TE-05 | Preservation, not a new failing behavior. | All focused Heading tests pass without edits. A system-temp differential check matched 75 unaffected Text and Heading SSR cases against `52745b74f2f3` (normalized stdout, empty stderr, exit 0 on both sides). The artifact audit found no non-Text, typography or token delta. | Owner visual comparison of unaffected stories. |
| TE-06 | The pre-change build did not render the opt-in ink in package exports; production CSS lacked the new `::before` binding. | Production UI CSS was compiled in memory with the existing production entry and no story scan. Packed React 18/19 fixtures cover types, SSR, client and CSS, but the installed consumer runs did not reach these checks. | Fresh package export and packed consumer passes, Storybook build and owner verification. |

## Observed commands

| Command | Result |
| --- | --- |
| `pnpm exec vitest run packages/ui/src/primitives/text/Text.test.tsx packages/ui/src/primitives/text/Heading.test.tsx --maxWorkers=2 --no-cache --configLoader runner` | RED exit 1 (4 failed, 129 passed); final GREEN exit 0 (133 passed). |
| `pnpm typecheck` | RED exit 2 (four TS2322 errors for positive fixtures); final GREEN exit 0. |
| `pnpm exec vitest run packages/ui/src/lib/storybook-docgen.test.ts packages/ui/src/lib/storybook-controls.test.ts packages/ui/src/lib/storybook-css.test.ts --maxWorkers=2 --no-cache --configLoader runner` | RED exit 1 (4 failed, 565 passed); final GREEN exit 0 (569 passed). The CSS assertion checks the emitted flat pseudo-element selector and permits token fallbacks. |
| `pnpm props:docs`, `pnpm props:check`, `pnpm test:props` | Exit 0 each; 145 tests pass. Eleven Text/Heading evidence revisions changed; convention approvals and exception receipts did not. |
| `pnpm artifact --write`, `pnpm system:docs`, `pnpm artifact --check`, `pnpm system:check` | Exit 0 each; freshness rechecked after catalog generation. |
| `pnpm test:artifact`, `pnpm test:system` | Exit 0 each; 73 and 48 tests pass, respectively. |
| `PYTHONDONTWRITEBYTECODE=1 python3 scripts/build_catalog.py` | Exit 0; 127 catalog rows, with only the Text description changed. |
| `pnpm lint`, `pnpm test` | Final exit 0 each; 1,160 files linted, 4,811 tests pass in 168 files. |
| `pnpm build` | Not run: its token build empties the existing `dist` directory (`packages/tokens/vite.config.ts`, `emptyOutDir: true`), which this worker may not delete. |
| `pnpm test:package-exports` | RED exit 1 (1 failed, 159 passed) against the existing base build. Fresh-build GREEN was not run. |
| `EGDEV_CONSUMER_OFFLINE=1 pnpm test:package-consumption` | Exit 1 (2 failed before checks). With store/cache isolated in system temp, both React installs lacked offline metadata for `three@0.160.0` (`ERR_PNPM_NO_OFFLINE_META`). No React-version compatibility result. |
| `pnpm storybook-build` | Not run: it starts with the same token build and output cleanup. |

The owner Storybook gate remains pending. No VIS-01/02 reference hashes were adopted; visual conformity is **Not evaluated**. Do not replace the website's native-label mitigation based on these checks. The eventual website-scale eyebrow is separate from this ink treatment.
