# Sidebar v0.5 — implementation evidence

**Scope:** [S9, L5 to L8](../../../../odd/tasks/quorb-requests-676-677-682.md#log) (task T7), consumer request [#676](https://github.com/egdev6/egdev-design-system/issues/676). See the [contract](spec.md), [plan](implementation-plan.md), the [Icon v0.6 evidence](../../icon/v0.6/implementation-evidence.md) and the [NavList v0.6 evidence](../../nav-list/v0.6/implementation-evidence.md), which share the commands below. This record is not an independent review or a visual approval.

## Verification

```sh
pnpm exec vitest run packages/ui/src/atoms/icon/Icon.test.tsx packages/ui/src/organisms/sidebar/Sidebar.test.tsx packages/ui/src/molecules/nav-list/NavList.test.tsx --maxWorkers=2 --no-cache --configLoader runner
pnpm typecheck
pnpm lint
```

| Round | RED | GREEN |
| --- | --- | --- |
| L5, bottom toggle and glyphs | Exit 1: 19 failed, 97 passed (116; Icon and Sidebar only). Nine Sidebar failures: the toggle still sat in the header, the first Tab still reached it, no toggle row, `minus` and `plus` glyphs, an always-rendered header. The Tooltip and localized-name case passed in RED, as a preserved behavior should. `pnpm typecheck` exited 2 with 11 errors, all from `IconName` rejecting the new names. | Exit 0: 118 passed. |
| L6, start-anchored rail | Exit 1: 10 failed, 164 passed (174; three files). Five Sidebar failures: the `w-19` pin in the reduced-motion case, collapsed-state variants re-padding and re-centering the header, content and footer, the header and footer paddings off the column start, the rail width not tied to the padding classes, and the expanded header still carrying `px-4`. Five NavList failures are in the [NavList evidence](../../nav-list/v0.6/implementation-evidence.md#verification). | Exit 0: 174 passed. |
| L8, gap and rhythm | Exit 1: 6 failed, 172 passed (178), all in NavList. No Sidebar recipe changed in this round. | Exit 0: 178 passed. |

Final focused counts: Icon 98, Sidebar 26, NavList 54. `pnpm typecheck` and `pnpm lint` exited 0 on the final tree (baselines before the work were also 0; lint checks 1,126 files). Sidebar's first-round cases that S9 changes (the first Tab reaches the body before the toggle; the root has a toggle row between body and footer) and the L6 `w-19` pin were updated, and the round-1 case that pinned the toggle's superseded `px-3.5` inset was replaced by the L6 block. The other earlier cases are unchanged and pass.

DOM assertions check the class recipes, the order and attributes, and their arithmetic under default tokens (the L6 rail width and column are parsed from the rendered classes and compared; the L8 block sizes are evaluated). They do not measure computed pixels, hover rendering or screen-reader output. Visual conformity: **Not evaluated**.

**Emitted CSS.** Compiling the preview stylesheet in memory (a scratch script, nothing written to the repository) emitted the new Sidebar utilities with correct operator spacing: `width: calc(var(--space-16) + var(--border-width) * 2)` for the collapsed width, `padding-inline: calc(var(--space-3) - var(--border-width))` for the footer, and the footer's `items-start` and `flex-col` group variants. `compiled.css` already scans `organisms/sidebar/types.ts` and `molecules/nav-list/types.ts`, and `--space-16`, `--space-3`, `--border-width` and `--icon-size` have the expected default and pulso values (51.2 and 64px, 9.6 and 12px, 1px, 16 and 20px).

## Alignment decision

All rail parts start on one column, 3 spacing steps from the inner edge of the root border, and only the root width changes; see [section 6 of the contract](spec.md#6-appearance) for the arithmetic. The rail is `--space-16` plus the two borders (53.2px by default), so the 5.5-step icon inset is equal on both sides. The L5 revision (a toggle centered in `w-19`) is superseded, and its 4.8px figure for the old NavList shift ignored the borders (it was 3.8px).

Residual movement: closed disclosures and tag rows (vertical), and a multi-item footer (the toggle rises by the footer's height difference). Pre-existing: a current NavList row's 1px border (D11).

## Observed shared-suite impact

Read-only runs of shared tests on the final tree (nothing under `packages/ui/src/lib/**` or `scripts/**` was edited). Same options as above.

| Batch | Result |
| --- | --- |
| `sidebar-docgen`, `nav-list-docgen`, `app-shell-docgen`, `AppShell`, `FieldMessage`, `EmptyState` | Exit 0: 81 passed, 6 files. Sidebar and NavList docgen (story names, controls) and AppShell pass unchanged. |
| `storybook-docgen`, `storybook-controls`, `storybook-css` | Exit 1: 5 failed, 608 passed. Four are the 52-name Icon inventories. One is the Storybook CSS case that pins the old rail geometry (below). `packages/tokens/dist/tokens.css` existed in this worktree, so the CSS suite ran. |

## Parent-owned integration

**Shared tests that go red by design.**

- `packages/ui/src/lib/storybook-css.test.ts`, case `emits the Sidebar width transition and NavList rail geometry`, lines 776 to 797: line 777 to 779 (`data-[state=collapsed]:w-19`) fails now; once it is replaced by `data-[state=collapsed]:w-[calc(var(--space-16)_+_var(--border-width)*2)]` and the width pin `calc(var(--space-16) + var(--border-width) * 2)`, line 794 (`.w-8`) and line 795 (`h-(--border-width)`) fail too because nothing emits them; lines 791 and 792 (`.size-14`) pass only because ColorSwatchGroup emits it. Details and suggested new pins are in the [NavList evidence](../../nav-list/v0.6/implementation-evidence.md#parent-owned-integration).
- `scripts/package-exports.test.mjs` lines 4734 and 4769 (`w-19`); `scripts/package-consumption.test.mjs` line 8756 (`size-14` on the compact home link). Not run here (they need `pnpm build`).
- The Icon inventories (52 to 54), listed in the [Icon evidence](../../icon/v0.6/implementation-evidence.md#parent-owned-integration): `storybook-docgen.test.ts` (`expectedIconNames` line 18, checks at lines 2253 to 2254, 2331 to 2332 and 4827 to 4828, the description at line 4830), `storybook-controls.test.ts` (`expectedIconNames` line 153, checks at lines 2017 to 2018) and `scripts/design-system-artifact.test.mjs` line 122.

**Registry source re-pins (S8).** The pins matched their base files, so the drift comes only from this work. Review `SidebarProps`, `NavListProps` and its sibling symbols, and `IconProps`, then refresh the whole-file revisions in `skills/_shared/prop-naming.json`, run `pnpm props:docs`, `pnpm props:check` and `pnpm test:props`. No new convention, usage or exception is needed.

| Source | Old revision (SHA-256) | New revision (SHA-256) | Affected records |
| --- | --- | --- | --- |
| `packages/ui/src/organisms/sidebar/types.ts` | `c5754dee7327d63b1d994c45ef7967bb468c58d370edc2a728c1769ac35375f5` | `48f11c03c5a5d440044c29fb3e5ba4a28671399d8a5cfd7e3885e19b78790bec` | `Sidebar` usages of `localized-messages`, `panel-footer`, `product-identity`, `collapsed-state`, `initial-uncontrolled-collapsed`, `collapsed-change` (six) |
| `packages/ui/src/molecules/nav-list/types.ts` | `c13d06ddb1daed8f07ce6f0e095de94be2395721e1969224164649e2da274581` | `844777c659e8fa30717f4ab1f4285808c513d6e1e50d1e1bb44ac3c4e2eb36e9` | The 12 NavList usages listed in the [NavList evidence](../../nav-list/v0.6/implementation-evidence.md#parent-owned-integration) |
| `packages/ui/src/atoms/icon/types.ts` | `72bf619c26353559206b39752e15a899a0779a4e7f93f59efd04429ba7066541` | `bda6a6b595a47decc2a87449610be4590d1427fc6b74be23a945b13a28088881` | `Icon` usages of `icon-glyph-name`, `preset-dimensions`, `accessible-name`, `filled-glyph` (four); also the `icon-glyph-name` usage text `IconName (closed 52-name glyph set)` (`prop-naming.json` line 3406) becomes 54 |

The hashes are of the files as left by this work; recompute if any is edited again.

**Catalog, artifacts, notices, changelogs.**

- `scripts/catalog_data.py`, then `python3 scripts/build_catalog.py`: the Icon row (line 21) says "closed 52-name set (25 Foundation, 26 Lucide additions and arrow-left…)" and becomes 54 with the two project glyphs and a v0.6 link; the Sidebar row (line 105) gains a v0.5 note and link (bottom toggle, panel glyphs, start-anchored rail, focus order) and keeps its v0.4 link; the NavList row (line 59) gains the v0.6 note and link and keeps its v0.5 link (`scripts/design-system-artifact.test.mjs` pins the v0.4 Sidebar and v0.5 NavList links).
- Regenerate `packages/system/design-system.json`, `packages/system/system.md` (the Icon `name` description at line 2313; the Sidebar and NavList recipe token lists) and the digest-bearing MCP README examples with the existing scripts.
- `THIRD_PARTY_NOTICES.md`: no entry, by owner decision L7.
- `packages/ui/CHANGELOG.md` Unreleased: Icon adds two names (exhaustive `IconName` maps must add them). Sidebar: the toggle moves to a bottom row with new glyphs, the tab order changes, no header without a product, the rail is `--space-16` plus borders and keeps every part at its expanded inline position (header and footer padding are 3.2px and 4.2px less when expanded). NavList: compact rows are 32px-wide chips (not 44.8px squares), entries are one step apart in both presentations, and rail dividers take the caption's block size. `packages/system/CHANGELOG.md`: regenerated artifact.

**Gates not run here.** `pnpm tokens` was not needed (the Storybook that is running had built it), `pnpm build`, `pnpm test:package-exports` and `pnpm test:package-consumption`.

**Follow-up needing a browser.** Computed geometry and the equal-inset result, hover and focus rendering, Tooltip placement, and assistive-technology output.
