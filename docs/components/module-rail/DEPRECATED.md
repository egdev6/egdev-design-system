# ModuleRail is deprecated

Use [Sidebar v0.4](../sidebar/v0.4/spec.md) with [NavList v0.5](../nav-list/v0.5/spec.md). Set `defaultCollapsed` to start as an icon rail, or use `collapsed` and `onCollapsedChange` to own that state. Its built-in toggle switches between the rail and the full navigation. Move separator-delimited entries into named NavList groups: those names become divider lines in the rail, and remain available to assistive technology. For narrow layout, [compose AppShell with a link TabBar](../app-shell/navigation-composition.md).

ModuleRail still exports and behaves as before. Removal is a separate task for the minor release after Sidebar v0.4 ships. Notify Mando and Antena at removal; do not remove or migrate consumers now.

Authority: [#676](https://github.com/egdev6/egdev-design-system/issues/676), [S4](../../../odd/tasks/quorb-requests-676-677-682.md#specs). The parent will record the catalog and Unreleased changelog deprecations in shared integration.
