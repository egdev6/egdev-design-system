# NavList v0.5 — implementation plan

**Scope:** [#676](https://github.com/egdev6/egdev-design-system/issues/676), S2 and [L2–L3](../../../../odd/tasks/quorb-requests-676-677-682.md#log). Follow the owner decision to include plans in the implementation commit and review in the PR. [Contract](spec.md).

| File / unit | Change |
| --- | --- |
| `useNavList.ts` | Own the internal, default-false presentation context consumed by the hook and provided by Sidebar. Reuse existing metadata normalization/current logic; derive the hidden text and static CVA recipes. |
| `types.ts` | Document compact behavior on existing props and define compact geometry, dot, and neutral rule recipes using the existing tokens. |
| `NavList.tsx` | Reuse VisuallyHidden and the existing Tooltip with native anchor/button triggers. Render named groups with decorative lines in compact mode. Keep the Radix group instance alive and show its rows via Content's forceMount while compact. |
| `NavList.test.tsx` | Add public Sidebar+NavList cases for native row activation, names and hover/focus descriptions, compact dots, divider/label styling, and expanded disclosure retention. Capture RED before implementation. |
| `NavList.stories.tsx`, `index.ts` | Show compact composition with a collapsed Sidebar; leave the exported NavList types and recipes unchanged. Do not export the context. |

Keep the six files and existing public markers. No stylesheet. Run focused public tests before workspace typecheck/lint; leave shared metadata, CSS/package-consumer checks and generated artifacts to the parent. Browser appearance/AT verification is separate.
