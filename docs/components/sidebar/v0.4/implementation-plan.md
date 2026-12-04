# Sidebar v0.4 — implementation plan

**Scope:** [#676](https://github.com/egdev6/egdev-design-system/issues/676), S1–S3, [L2–L3](../../../../odd/tasks/quorb-requests-676-677-682.md#log). Follow the owner's plan-in-commit / review-in-PR decision. [Contract](spec.md); no token, dependency, remote mutation or independent visual approval.

| File / unit | Change |
| --- | --- |
| `types.ts`, `index.ts` | Add the controlled/uncontrolled props and English control metadata; export SidebarMessages. Add static token-backed width, motion, and rail layout classes without changing Surface paint. |
| `useSidebar.ts`, `Sidebar.tsx` | Own width state and transition selector. Keep the mounted ScrollArea, send compact context to its content, and wire one always-mounted IconButton to request the next state. Preserve product and footer semantics. |
| `Sidebar.test.tsx` | Test via the public component: controlled and uncontrolled transitions, Enter/Space and stable focus, messages and ARIA, CSS selector contract, preserved panel composition. Observe failures first. |
| `Sidebar.stories.tsx` | Show expanded, initially collapsed and externally controlled use. Include NavList groups with dividers in the rail, and link to narrow composition. |

Keep six meaningful files. No stylesheet. First run the affected component tests, then the authorized workspace typecheck/lint. CSS/media behavior needs emitted-style and browser follow-up; jsdom checks the recipe, not computed motion or pixels. Registry, shared documentation tests, package consumers and generated artifacts are parent-owned.
