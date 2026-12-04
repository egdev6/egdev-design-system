# Sidebar v0.4 — collapsible navigation panel

- **Authority:** [Quorb request and maintainer review #676](https://github.com/egdev6/egdev-design-system/issues/676), [S1–S3 and owner decisions L2–L3](../../../../odd/tasks/quorb-requests-676-677-682.md#log). This repository snapshot records the approved direction and delegated implementation choices, not a separately approved file digest or visual reference.
- **Amends:** [v0.2 desktop recipe](../v0.2/desktop-recipe-amendment.md) and [v0.3 footer spacing](../v0.3/footer-spacing-amendment.md). Unmentioned promises remain.
- **Snapshot identity:** `version: 0.4`; `contentSHA256: 46c4a99da5e150f05665d80ac70b582f0a6a16c43e6cd43a8878c209018d5b4b`; `visualHashes: Pending`; `approvalReference: odd/tasks/quorb-requests-676-677-682.md L2–L3`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/123`; `latestPublishedComment: Pending`.
- **Hash:** SHA-256 from the purpose heading through EOF, including the final LF.

## 1. Purpose and scope

Reuse the exported Sidebar organism for both expanded navigation and an icon rail. Sidebar owns width state and its built-in toggle; [NavList v0.5](../../nav-list/v0.5/spec.md) owns links, actions and group presentation. A separate ModuleRail cannot provide the same action and count schema or preserve the same navigation composition. No new organism, automatic breakpoint, routing, or persistence is added.

## 2. Anatomy and composition

Keep the native unroled `div.eg-sidebar`, Surface panel, Radix ScrollArea body and optional pinned Surface footer. The header includes the optional consumer product identity and the always-present IconButton. The body provides private presentation context to its descendant NavLists. The toggle is a native button: a width switch leaves the body present, so a show/hide Collapsible or a pressed-state Toggle would not model it.

## 3. Public API

| Prop | Type | Rule |
| --- | --- | --- |
| `collapsed` | `boolean` (optional) | When supplied, controls the presentation, including explicit `false`. |
| `defaultCollapsed` | `boolean` (optional) | Read once in uncontrolled use; defaults to `false`. |
| `onCollapsedChange` | `(collapsed: boolean) => void` (optional) | Called once per user activation with the requested next state. No mount or prop-update notification. |
| `messages` | `SidebarMessages` (optional) | Optional `collapse` and `expand` strings. Missing or blank values fall back independently to **Collapse sidebar** and **Expand sidebar**. |

Keep compatible native attributes and events, existing slots and exports; add the named `SidebarMessages` type. No ref or asChild. Do not switch control mode while mounted. Consumers that want persistence own it and acknowledge toggle requests through `collapsed`.

**Prop naming:** [Registry](../../../../skills/_shared/prop-naming.json) and [generated view](../../../prop-naming.md). S8/L2 approves the new names `collapsed` (`collapsed-state`), `defaultCollapsed` (`initial-uncontrolled-collapsed`), `onCollapsedChange` (`collapsed-change`). These are distinct from the existing `open-state` family: both widths expose navigation. Reuse `localized-messages` for `messages` and keep `product-identity` and `panel-footer`. The parent records convention receipts and source re-pins separately.

## 4. Behavior

The uncontrolled toggle updates immediately; in controlled use the UI changes only when the owner updates `collapsed`. The same body stays mounted. In the rail, NavList turns group captions into ModuleRail-style divider lines, keeps the group names accessible, and exposes the grouped rows without disclosure controls. The expanded presentation restores each disclosure's prior state. Other slot content receives no automatic transformation.

**Narrow windows (S3):** Use [AppShell with Sidebar and a bottom TabBar](../../app-shell/navigation-composition.md). The bottom bar uses links, not action rows or horizontal overrides on NavList. The Shell owns its existing switch; Sidebar does not change it.

## 5. Accessibility

The IconButton has the appropriate localized action name even without its supplementary Tooltip. Native Tab, Enter and Space work without custom key bindings or focus manipulation. The same focusable button exposes `aria-expanded` (true at the wider width) and `aria-controls` referencing the unique scrolling body, which remains available at either width. The optional product home link remains named; the passive product name is visually hidden in the rail. The viewport adds no tab stop. A host/API-driven presentation switch that removes a focused child is the consumer's focus responsibility.

## 6. Appearance

Default expanded width is `w-75` (240px with default tokens). The rail uses the existing ModuleRail `w-19` spacing step; only width transitions, using `--duration-base` and `--ease-out`; `motion-reduce:transition-none` disables the width transition. Preserve existing Surface paint. Stack product artwork and the toggle in the narrower header, and stack direct pinned footer items without changing their order. Consumers should provide artwork and footer content that fit the rail. Compatible root layout classes still merge last; ordinary width utilities apply to the expanded width, and host sizing constraints must leave room for the rail.

No new token, dependency, internal module, or stylesheet. No approved comparable visual for the new state; visual conformity is **Not evaluated**.

## 7. Acceptance

- **S1:** Verify defaults, controlled acceptance/rejection, unchanged initial state on rerender, keyboard/focus, callback counts, ARIA, independent labels, state-specific width and reduced-motion selectors.
- **S2:** Verify one Sidebar+NavList composition switches both presentations without changing routing, including named divider groups and preserving disclosure state.
- **S3:** Show the ordinary link TabBar under AppShell's existing narrow-width switch. No template runtime or TabBar change.
- See the [implementation plan](implementation-plan.md) and [observed evidence](implementation-evidence.md).
