# NavList v0.5 — implementation evidence

**Scope:** [#676](https://github.com/egdev6/egdev-design-system/issues/676), S2 including [L3](../../../../odd/tasks/quorb-requests-676-677-682.md#log). See the [contract](spec.md), [plan](implementation-plan.md) and [exact validation commands](../../sidebar/v0.4/implementation-evidence.md#verification).

| Phase | Observed public-interface result |
| --- | --- |
| RED | Two new failures: the compact link did not expose the expected name with its raw count/tag, and the initially collapsed composition did not render a divider by the still-named static group. The 44 existing NavList cases passed. |
| GREEN | All 46 NavList cases passed. The new cases exercise native link/keyboard and action/keyboard activation, hidden names and metadata (including both action counts, zero and invalid/blank input), Tooltip hover/focus descriptions and Escape, group names/dividers, and disclosure state and callback preservation on return to expanded mode. |
| PRESERVE | The existing NavList v0.3/v0.4 tests passed, including Surface/current semantics, visible captions and signed-off expanded disclosure behavior. A standalone NavList in the compact test stayed expanded. |

NavList takes its presentation from private Sidebar context only. No `compact` prop or usage is added to the naming registry. The exact existing usage re-pin for `packages/ui/src/molecules/nav-list/types.ts` is:

- Old: `sha256:27a98e806a1375c856eaca501f733a597e3643cb58a1e34eb85f1ab999ade92b`
- New: `sha256:c13d06ddb1daed8f07ce6f0e095de94be2395721e1969224164649e2da274581`

| Reviewed source symbol | Convention usage to re-pin |
| --- | --- |
| `NavListProps` | `accessible-name`, `collection-items`, `navigation-intent` |
| `NavListAction` | `accessible-name`, `leading-icon`, `entry-action-select` |
| `NavListLink` | `leading-icon` |
| `NavListEntry` | `menu-entry-kind` |
| `NavListCollapsibleGroup` | `open-state`, `initial-uncontrolled-open`, `open-change` |
| `NavListTag` | `surface-material-tone` |

The DOM checks distinguish clipped text from absent or ARIA-hidden text. They do not measure actual pixels, screen-reader output, packaged styles or browser target size. Visual conformity: **Not evaluated**.
