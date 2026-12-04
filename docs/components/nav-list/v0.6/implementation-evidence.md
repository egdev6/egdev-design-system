# NavList v0.6 — implementation evidence

**Scope:** [S9, L6 and L8](../../../../odd/tasks/quorb-requests-676-677-682.md#log) (task T7). See the [contract](spec.md), [plan](implementation-plan.md) and the [Sidebar v0.5 evidence](../../sidebar/v0.5/implementation-evidence.md), which shares the commands. This record is not an independent review or a visual approval.

## Verification

```sh
pnpm exec vitest run packages/ui/src/atoms/icon/Icon.test.tsx packages/ui/src/organisms/sidebar/Sidebar.test.tsx packages/ui/src/molecules/nav-list/NavList.test.tsx --maxWorkers=2 --no-cache --configLoader runner
pnpm typecheck
pnpm lint
```

| Round | RED | GREEN |
| --- | --- | --- |
| L6, start-anchored rail | Exit 1: 10 failed, 164 passed (174). Five NavList failures: two updated v0.5 expectations (the row padding replaced by `p-0`, and a divider that still had `w-8` and `mx-auto`) and three new cases (inline geometry, divider, dot). Five Sidebar failures are in the [Sidebar evidence](../../sidebar/v0.5/implementation-evidence.md#verification). | Exit 0: 174 passed. |
| L8, gap and rhythm | Exit 1: 6 failed, 172 passed (178). The one-step gap (an updated existing case and a new one), the divider block size, the compact row height, and two divider-class pins from L6. The new "expanded recipes unchanged" case passed in RED, as a guard should. | Exit 0: 178 passed. |

Final focused counts: Icon 98, Sidebar 26, NavList 54. `pnpm typecheck` and `pnpm lint` exited 0 on the final tree. Lint also reported nine naming and shadowing diagnostics in my first draft of the tests; they were renamed, not suppressed, and a typecheck error from indexing a string-keyed token table was fixed by typing the table.

The L6 RED run also found a bug in one of my own tests (its selector swept in the Sidebar's IconButton, whose `after:left-[…]` is a physical centering utility outside this recipe); the selector was scoped to the NavList and the case then passed as a guard, because no physical utility existed.

PRESERVE: the earlier NavList cases pass, including the Surface and current semantics, expanded captions and disclosure state, keyboard and Tooltip behavior in the rail, and the two focus-order cases from the first S9 round (the first Tab now reaches the first row), which were previously listed as parent-owned and are now edited here because NavList is in scope.

**How the block sizes are verified.** The L8 cases parse the arbitrary-value utilities from the rendered class strings and evaluate their `calc()` under default tokens with a small helper (`--space-1` 3.2px, `--text-nav-group` 14px and its line height 1, `--text-nav-row` 13.5px with line height 1.2, `--border-width` 1px, `--icon-size` 16px). A separate Python computation, not sharing that helper, gives the same numbers for default tokens and for the pulso register:

| | Default | Pulso |
| --- | --- | --- |
| Static caption block, later / first | 38 / 24px | 44 / 26.5px |
| Disclosure trigger block, later / first | 48 / 34px | 56.5 / 39px |
| Divider block, equal to the above | 38 / 24 and 48 / 34px | 44 / 26.5 and 56.5 / 39px |
| Painted band | 1px (py 6.5px static, 11.5px disclosure) | 1px (py 6.5px, 12.75px) |
| Expanded row, compact row | 30.2 and 30.2px (min-h 30.2px) | 37.5 and 37.5px (min-h 33.7px) |
| Gap, entry pitch | 3.2 and 33.4px | 4 and 41.5px |

Compiling the preview stylesheet in memory (scratch script, nothing written to the repository) emitted every new utility with correct operator spacing, for example `min-height: calc(var(--space-1) * 4.375 + var(--text-nav-row) * var(--text-label-default--line-height))` and `padding-block: calc((var(--text-nav-group) * var(--text-nav-group--line-height) - var(--border-width)) / 2)`.

Not evaluated: computed pixels in a browser, hover and focus rendering, screen-reader output, the packed consumer, and visual conformity. The tests check the class recipes and their arithmetic under default tokens.

## Parent-owned integration

Not edited here (outside this task's surfaces).

**Registry re-pin (S8).** `packages/ui/src/molecules/nav-list/types.ts` is pinned for 12 usages and the pin matched the base file, so the drift comes only from this change. Review `NavListProps`, `NavListAction`, `NavListLink`, `NavListEntry`, `NavListCollapsibleGroup` and `NavListTag`, then refresh the revisions and run the registry checks. No new convention, usage or exception is needed.

| Source | Old revision (SHA-256) | New revision (SHA-256) |
| --- | --- | --- |
| `packages/ui/src/molecules/nav-list/types.ts` | `c13d06ddb1daed8f07ce6f0e095de94be2395721e1969224164649e2da274581` | `844777c659e8fa30717f4ab1f4285808c513d6e1e50d1e1bb44ac3c4e2eb36e9` |

Affected records: `accessible-name` (`NavListProps`, `NavListAction`), `leading-icon` (`NavListLink`, `NavListAction`), `collection-items`, `navigation-intent`, `menu-entry-kind`, `entry-action-select`, `open-state`, `initial-uncontrolled-open`, `open-change` and `surface-material-tone`. Recompute the hash if the file is edited again.

**Shared tests that go red by design** (observed on the final tree, read-only):

- `packages/ui/src/lib/storybook-css.test.ts`, case `emits the Sidebar width transition and NavList rail geometry`. It stops at lines 777 to 779: replace `data-[state=collapsed]:w-19` with `data-[state=collapsed]:w-[calc(var(--space-16)_+_var(--border-width)*2)]` and its width pin with `calc(var(--space-16) + var(--border-width) * 2)`. Then line 794 (`.w-8`) and line 795 (`h-(--border-width)`) fail because nothing emits them any more: remove them. Lines 791 and 792 (`.size-14`) now pass only because ColorSwatchGroup still emits that utility; remove them too. Worth adding pins for `.gap-1`, `.bg-clip-content`, `.end-1`, `.bottom-1`, the compact row `min-height`, the divider `height` and `padding-block` rules and the Sidebar footer padding (see the Sidebar evidence). The `.gap-0` pin at line 751 still holds because the compact row keeps `gap-0`.
- `scripts/package-exports.test.mjs` lines 4734 and 4769 pin `w-19`; lines 4775 and 4783 (`.bg-border-hairline[aria-hidden="true"]`, `.size-2.bg-fg-secondary`) still hold. `scripts/package-consumption.test.mjs` line 8756 asserts `size-14` on the compact home link; replace it with the row padding class `px-[calc(var(--space-1)*2.5)]`. Run both after `pnpm build`; they were not run here.

**Catalog and artifacts.** `scripts/catalog_data.py`, NavList row (line 59): add a v0.6 note and link `components/nav-list/v0.6/spec.md`, keeping the existing v0.5 link (a test pins it), then `python3 scripts/build_catalog.py`. Regenerate `packages/system/design-system.json`, `packages/system/system.md` and the MCP README examples; the recipe token lists gain `--space-16`, `--border-width`, `--text-nav-group` and `--text-nav-row` references.

**Changelog (Unreleased).** NavList: compact rows keep the expanded row's padding and alignment (44.8px squares become 32px-wide chips); entries are one spacing step apart in both presentations; rail dividers take the caption's block size. Both are visible changes for consumers.
