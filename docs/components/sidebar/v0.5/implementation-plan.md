# Sidebar v0.5 — implementation plan

**Scope:** [S9, L5 to L8](../../../../odd/tasks/quorb-requests-676-677-682.md#log) (task T7), consumer request [#676](https://github.com/egdev6/egdev-design-system/issues/676). Follow the owner decision to include plans in the implementation commit and review in the PR. [Contract](spec.md). The glyphs come from [Icon v0.6](../../icon/v0.6/implementation-plan.md) and the rail's compact rows, gap and dividers from [NavList v0.6](../../nav-list/v0.6/implementation-plan.md); both land first. No token, dependency, remote mutation or independent visual approval.

| File / unit | Change |
| --- | --- |
| `types.ts` | Replace the internal `sidebarToggleVariants` with `sidebarToggleRowVariants` (`flex shrink-0 px-2 pt-2 pb-4`). Collapsed width `w-19` becomes `w-[calc(var(--space-16)_+_var(--border-width)*2)]`. Header `px-3` with no collapsed variants; content `px-3` with no `px-2` rail variant, plus a `header` boolean variant that adds `pt-4` without a header; footer `px-[calc(var(--space-3)_-_var(--border-width))]` whose only collapsed variants are `flex-col` and `items-start`. Recipe comments record the arithmetic. Public JSDoc on `SidebarProps`, `product` and `footer` says where the parts sit and what the rail expects of consumer content. No prop change. |
| `useSidebar.ts` | Select `panel-left-close` (expanded) or `panel-left-open` (collapsed). Drop the toggle's own class, add `toggleRowClass`, and pass `header: validProduct !== undefined` to the content recipe. Name, ARIA wiring, callbacks and state logic are untouched. |
| `Sidebar.tsx` | Render the header only for a valid product and without the toggle. After the ScrollArea body, render the toggle row with the Tooltip (preferring the right side) around the large IconButton, then the optional footer. Unchanged in the L6 and L8 rounds. |
| `Sidebar.test.tsx` | Observe RED first, per round. Update the existing cases whose contract changes (the first Tab reaches the body before the toggle; the root has a toggle row between body and footer; the collapsed width class). Public cases for DOM order in both states, bottom placement without a footer, header omission and `pt-4`, the token-spaced row, glyphs per state with a visually hidden name, Tooltip and localized names, tab order forwards and backwards, and (L6) the same recipe in both states, only the footer restacking in the rail, the shared column start, the rail width tied to the padding classes, expanded recipes unchanged apart from the inset, logical properties and no added motion. |
| `Sidebar.stories.tsx` | Update the English descriptions of the meta and the existing stories (placement, glyphs, focus order, anchoring, vertical position, header omission, RTL). Do not add, rename or remove a story: a shared docgen test pins the export names. |
| `index.ts` | Unchanged. |

Keep six meaningful files. No stylesheet.

**Test-first sequence and commands.** Add the checks, run RED, implement, rerun the same commands GREEN, once per owner round (L5, L6, L8).

```sh
pnpm exec vitest run packages/ui/src/atoms/icon/Icon.test.tsx packages/ui/src/organisms/sidebar/Sidebar.test.tsx packages/ui/src/molecules/nav-list/NavList.test.tsx --maxWorkers=2 --no-cache --configLoader runner
pnpm typecheck
pnpm lint
```

**Parent-owned integration** (not edited here): the Icon inventories listed in the [Icon plan](../../icon/v0.6/implementation-plan.md), the shared Storybook CSS and packed Sidebar pins on `w-19` and `size-14`, registry re-pins for the Sidebar and NavList `types.ts`, the catalog source rows and links, regenerated artifacts, changelogs, and the CSS and package-consumer gates (which need `pnpm tokens` first). Browser geometry, hover and focus rendering and assistive-technology checks are separate. The [evidence](implementation-evidence.md#parent-owned-integration) has the exact lines and hashes.
