# NavList v0.6 — implementation plan

**Scope:** [S9, L6 and L8](../../../../odd/tasks/quorb-requests-676-677-682.md#log) (task T7), consumer request [#676](https://github.com/egdev6/egdev-design-system/issues/676). Follow the owner decision to include plans in the implementation commit and review in the PR. [Contract](spec.md); the rail width and paddings that consume this geometry are in the [Sidebar v0.5 plan](../../sidebar/v0.5/implementation-plan.md). No token, dependency, remote mutation or independent visual approval.

| File / unit | Change |
| --- | --- |
| `types.ts` | `navListListVariants`: `gap-0` becomes `gap-1`. `navListCompactRowVariants`: only `gap-0` plus a `current` variant that sets `min-h` (the expanded row height, plus the current row's border). `navListCompactDotVariants`: `end-1 bottom-1`. `navListDividerVariants`: a `kind` variant (`group`, `collapsible-group`) with the caption's margins, `h` and `py`, `box-border` and `bg-clip-content`. Recipe comments record the arithmetic. Prop JSDoc is untouched. |
| `useNavList.ts` | Pass `{ current }` to the compact row recipe. Compute each group's divider class from its kind and expose it on the group model; drop the result-level `dividerClassName`. |
| `NavList.tsx` | `GroupDivider` reads the group's own divider class. No other JSX change. |
| `NavList.test.tsx` | Observe RED first. Fix the two focus-order cases that assumed the toggle was the first tab stop, update the pins on the old geometry (`size-14`, `w-8`, `gap-0`, the divider classes) and add public cases: inline geometry equal to the expanded row for links, actions and current rows, divider on the row column, dot position and its arithmetic, logical properties, the one-step gap with unclipped rings, divider and caption block sizes (evaluated from their class strings under default tokens, for a first static group, a later disclosure and a later static group), compact row height, and the unchanged expanded recipes. |
| `NavList.stories.tsx` | English descriptions only; no story is added or renamed because a shared docgen test pins the names. |
| `index.ts` | Unchanged. |

Keep six meaningful files. No stylesheet.

**Test-first sequence and commands.** Add the checks, run RED, implement, rerun the same commands GREEN. Rounds: L6 (horizontal), then L8 (gap and rhythm).

```sh
pnpm exec vitest run packages/ui/src/atoms/icon/Icon.test.tsx packages/ui/src/organisms/sidebar/Sidebar.test.tsx packages/ui/src/molecules/nav-list/NavList.test.tsx --maxWorkers=2 --no-cache --configLoader runner
pnpm typecheck
pnpm lint
```

**Parent-owned integration** (not edited here): the shared Storybook CSS pins on the old rail geometry, the packed Sidebar fixtures, registry re-pins for `packages/ui/src/molecules/nav-list/types.ts`, the catalog row and links, regenerated artifacts, changelogs, and the CSS and package-consumer gates. The [evidence](implementation-evidence.md#parent-owned-integration) has exact lines and hashes. Browser geometry, hover and focus rendering and assistive-technology checks are separate.
