# #776: Table hideLabel gap, vertical alignment, ShortcutRecorder size

Quorb consumer request (egdev6/quorb#390). Read `gh issue view 776 --comments` before work. Plans go in the commit.

## Specs

- S1 (#776): "No visible gap with `hideLabel`. ... Expected: the caption stays available to assistive tech, with no visual space at all."
- S2 (#776): "Vertically centered row content. ... Expected: a supported way to center cell content vertically, for the whole table or per column, without consumer CSS over `.eg-table*` internals."
- S3 (#776 comment): "a supported `size` on `ShortcutRecorder` (at least `sm`) that scales its record/clear controls and keycaps consistently with `Button`/`IconButton` `sm`, without consumer CSS over its internals."
- S4 (repo rules): AGENTS.md, component-contract.md including the #761 Cross-cutting API policies (size presets: contiguous ascending subset of sm|md|lg|xl); prop-naming registry lookup for new props (reuse existing conventions; new props need registry entries per the shared workflow); new component spec versions for Table and ShortcutRecorder; English artifacts.

## Tasks

- T1 — S1–S4 Table and ShortcutRecorder, including the Kbd prerequisite authorized in Option A — done. Merged in #778; the `verticalAlign` convention was approved in #781.

### T1 evidence

- **S1:** The named native caption itself uses the shipped `sr-only` utility. Chrome 148.0.7778.167 measured zero space above the hidden-caption table's header and retained both captions and both table names in its accessibility tree. The visible caption still occupies space.
- **S2:** Public tests and shipped CSS verify the top default, center alignment across body cells, and column precedence. Headers and the empty message keep their existing treatment.
- **S3:** ShortcutRecorder `sm` uses the small Button, IconButton, and Kbd presets. Omitted or explicit `md` retains the previous large controls and medium keycaps. Kbd `sm` reduces padding without shrinking text or changing spoken labels.
- **S4:** The [Table](../../docs/components/table/v0.2/spec.md), [ShortcutRecorder](../../docs/components/shortcut-recorder/v0.2/spec.md), and [Kbd](../../docs/components/kbd/v0.2/spec.md) deltas link their plans. The new stories are `HiddenLabelNoGap`, `CenteredRows`, and `Small` for each compact component. The catalog, prop reference, system artifact, and MCP examples were regenerated. The two size usages reuse `preset-dimensions`; `table-cell-vertical-alignment` / `verticalAlign` is `proposed` with `approval: null`, pending separate owner approval. No receipt was created.

**RED:** `pnpm test` exited 1 before implementation: five new failures for the caption class, table and column alignment, the recorder's small control, and Kbd compact padding; 5,148 passed. **GREEN / preserve:** the final run passed all 5,153 tests, including the original sizes, visible caption, top alignment, and unchanged interaction contracts.

| Verification | Observed result |
| --- | --- |
| `pnpm props:rebase packages/ui/src/molecules/table/types.ts packages/ui/src/molecules/shortcut-recorder/types.ts packages/ui/src/atoms/kbd/types.ts` | Exit 0; 22 prior usages re-pinned. |
| `pnpm generate` | Exit 0; all artifacts generated. |
| `pnpm generate:check` | Exit 0; artifacts current. |
| `pnpm props:check` | Exit 0; registry and view current. |
| `pnpm test:props` | Exit 0; 178 passed. |
| `pnpm lint` | Exit 0. |
| `pnpm typecheck` | Exit 0. |
| `pnpm test` | Exit 0; 5,153 passed in 180 files. |
| `pnpm test:artifact` | Exit 0; 129 passed. |
| `pnpm build` | Exit 0; declarations, native tokens, and UI CSS built. |
| `node --test --test-skip-pattern='^SectionShell packed CSS' scripts/package-exports.test.mjs` | Exit 0; 190 passed and 4 suite skips in addition to the requested SectionShell exclusion. The new Chrome layout and accessibility check ran. |
| `pnpm test:storybook` | Exit 0; 1,127 passed in 112 files. |

Manual screen-reader and expected-design comparisons were not evaluated. No commit was made.

## Log

- L1: Owner 2026-12-09: "tenemos 2 peticiones de quorb. Deberíamos mergear todo esto, terminar con lo de quorb y sacaar la release."
