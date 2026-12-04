# AppShell — wide and narrow navigation

Use a [collapsible Sidebar](../sidebar/v0.4/spec.md) with a NavList for `sideNavigation`. For `bottomNavigation`, supply a TabBar with native links to the corresponding destinations. Quorb uses links in the narrow layout even when the wide Sidebar uses in-view actions. Choose corresponding destinations and reflect the current location in each presentation.

```tsx
import { AppShell, NavList, Sidebar, TabBar } from '@egdev/ui';

const destinations = [
  { id: 'home', label: 'Home', href: '/', icon: 'compass', 'aria-current': 'page' },
  { id: 'settings', label: 'Settings', href: '/settings', icon: 'settings' }
] as const;

export function Workspace() {
  return (
    <AppShell
      sideNavigation={
        <Sidebar>
          <NavList label="Workspace" items={[...destinations]} />
        </Sidebar>
      }
      bottomNavigation={<TabBar label="Workspace" items={[...destinations]} />}
    >
      <h1>Workspace</h1>
    </AppShell>
  );
}
```

With both slots, AppShell shows the side region at or above its existing 56rem viewport threshold and the bottom region below it. A single supplied region stays visible at every width. Sidebar's collapse state is independent of that switch. Do not use a breakpoint prop or change NavList internals to make it horizontal. AppShell and TabBar behavior are unchanged.

See the **SidebarAndTabBar**, **CollapsedSidebarAndTabBar** and **NarrowViewport** stories ([#676](https://github.com/egdev6/egdev-design-system/issues/676), [S3](../../../odd/tasks/quorb-requests-676-677-682.md#specs)).
