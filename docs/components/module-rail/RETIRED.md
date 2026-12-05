# ModuleRail — retired

**Status:** Removed from `@egdev/ui` on 2026-12-04 by owner decision (issue [#676](https://github.com/egdev6/egdev-design-system/issues/676), task T6, spec S4 and decision L4 in the [Quorb requests](../../../odd/tasks/quorb-requests-676-677-682.md#log)).

**Replacement:** `Sidebar`, `NavList`

ModuleRail was deprecated in `@egdev/ui` 0.19.0. The component, hook, types, stories, tests and barrel exports were removed; the [v0.1 implementation plan](v0.1/implementation-plan.md) remains as a historical record. The legacy rail CSS is unchanged.

## Alternative

Use the collapsible [Sidebar v0.4](../sidebar/v0.4/spec.md) with compact [NavList v0.5](../nav-list/v0.5/spec.md). Set `defaultCollapsed` to start as an icon rail, or control the state with `collapsed` and `onCollapsedChange`. The built-in Sidebar toggle switches between the rail and the full navigation.

Move separator-delimited entries into named NavList groups. Those names become divider lines in the rail and remain available to assistive technology. For narrow windows, [compose AppShell with a link TabBar](../app-shell/navigation-composition.md). Consumers own the migration.
