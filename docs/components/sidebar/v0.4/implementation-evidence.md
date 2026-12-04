# Sidebar v0.4 — implementation evidence

**Scope:** [#676](https://github.com/egdev6/egdev-design-system/issues/676), [S1–S4, L2–L3](../../../../odd/tasks/quorb-requests-676-677-682.md#specs). See the [contract](spec.md), [plan](implementation-plan.md) and [NavList evidence](../../nav-list/v0.5/implementation-evidence.md).

## Verification

- **RED:** The focused run exited 1: 5 failed, 70 passed. Sidebar's three new cases could not find the built-in toggle (default, initially collapsed and localized controlled states). NavList's two new cases found the old row presentation and no divider.
- **GREEN and preservation:** The same focused run exited 0: 75 passed, 4 files. Sidebar's 12 cases include Tab/Enter/Space with stable toggle focus and body, ARIA, no form submission, controlled acceptance and rejection, uncontrolled initialization, localized names and reduced-motion utility presence. NavList's 46 cases cover both presentations. AppShell and ModuleRail regression tests passed without runtime changes to either.

```sh
pnpm exec vitest run packages/ui/src/molecules/nav-list/NavList.test.tsx packages/ui/src/organisms/sidebar/Sidebar.test.tsx packages/ui/src/organisms/module-rail/ModuleRail.test.tsx packages/ui/src/templates/app-shell/AppShell.test.tsx --maxWorkers=2 --no-cache --configLoader runner
pnpm exec vitest run packages/ui/src/lib/nav-list-docgen.test.ts packages/ui/src/lib/sidebar-docgen.test.ts packages/ui/src/lib/app-shell-docgen.test.ts packages/ui/src/lib/storybook-css.test.ts --testNamePattern 'NavList|Sidebar|AppShell' --maxWorkers=2 --no-cache --configLoader runner
pnpm typecheck
pnpm lint
```

The filtered docgen and preview CSS checks exited 0 (19 passed, 115 outside the filter). Typecheck and the final lint exited 0. DOM assertions cover the width and reduced-motion recipe, not computed viewport widths or media-query behavior. New production CSS selector, browser motion/geometry, actual story widgets, AT and packed React-consumer evidence remain for integration. Visual conformity: **Not evaluated**.

## Registry integration

S8/L2 approves the three prop names. The bounded semantic entries below are for the parent to record with their exact scoped convention receipts; no global receipt or registry files were written here. Each entry has no aliases or exceptions, and an `existing` usage for component `Sidebar` from `packages/ui/src/organisms/sidebar/types.ts` at `sha256:c5754dee7327d63b1d994c45ef7967bb468c58d370edc2a728c1769ac35375f5`.

| ID / name | Meaning | When to use | Avoid | Usage type / source symbol |
| --- | --- | --- | --- | --- |
| `collapsed-state` / `collapsed` | Controlled boolean state of a panel that switches between full presentation and an icon rail while keeping navigation available. | A consumer owns the current width presentation, optionally persisting it. | Visibility of disclosed or floating content (use open), viewport thresholds, selection or pressed state. | `boolean (optional; controlled)` / `SidebarProps.collapsed` |
| `initial-uncontrolled-collapsed` / `defaultCollapsed` | Initial boolean rail state of an uncontrolled collapsible panel, read once. | Set the initial width presentation where the component owns state. | Controlled updates (use collapsed), responsiveness or initial visibility (use defaultOpen). | `boolean (optional; default false)` / `SidebarProps.defaultCollapsed` |
| `collapsed-change` / `onCollapsedChange` | Notification requesting the next boolean rail state after toggle activation. | A panel requests a width-presentation change that a consumer may acknowledge or persist. | Notifications of initial or incoming prop values, visibility changes (use onOpenChange), or route changes. | `(collapsed: boolean) => void (optional)` / `SidebarProps.onCollapsedChange` |

Append to existing `localized-messages`: `Sidebar`, `SidebarMessages (optional collapse and expand labels)`, status `existing`, source `SidebarProps.messages` at the Sidebar path/revision above. No NavList `compact` entry. Existing usage revisions to re-pin:

| Source | Old revision (SHA-256) | New revision (SHA-256) | Affected records |
| --- | --- | --- | --- |
| `packages/ui/src/organisms/sidebar/types.ts#SidebarProps` | `80a3f250f00ba2e2b6cd250e2892d05412ceed441c9f4111fbc4a3959042dbf0` | `c5754dee7327d63b1d994c45ef7967bb468c58d370edc2a728c1769ac35375f5` | `product-identity`, `panel-footer` |
| `packages/ui/src/templates/app-shell/types.ts#AppShellProps` | `a38077de08175a76725986fd36f873de673304cb800d1134b90b18d80251aed4` | `9049476b86ce6c4d5c73920f61d767defe814a9a2d2280eccff02f6846e3ad02` | `side-navigation` (describe collapsible Sidebar instead of ModuleRail), `bottom-navigation`, `localized-messages` |

The 12 NavList re-pins are listed in its [evidence](../../nav-list/v0.5/implementation-evidence.md). ModuleRail types did not change.

## Parent-owned integration

- Update [the packed Sidebar fixture](../../../../scripts/package-consumption.test.mjs#L3834) whose negative collapse type expectation is now obsolete, and [the export list](../../../../scripts/package-exports.test.mjs#L11274) for the new `SidebarMessages` type. Pin width transition, both layout states and the divider/Tooltip composition in CSS/packed consumer verification.
- Refresh the catalog source, generated catalog/artifacts and naming reference. Record the [ModuleRail deprecation](../../module-rail/DEPRECATED.md) in the catalog and Unreleased changelog (S4). Removal and consumer notice are separate, not done here.
