# NavList v0.5 — icon-rail presentation

- **Authority:** [Quorb request and maintainer review #676](https://github.com/egdev6/egdev-design-system/issues/676), S2 and [owner decisions L2–L3](../../../../odd/tasks/quorb-requests-676-677-682.md#log). This repository snapshot records the approved direction and delegated implementation choices, not a separately approved file digest or visual reference.
- **Amends:** [v0.4 action entries](../v0.4/action-entries-amendment.md) and [v0.3 desktop recipe](../v0.3/desktop-recipe-amendment.md). The default/expanded presentation remains unchanged.
- **Snapshot identity:** `version: 0.5`; `contentSHA256: 40e27a6dd91f2ebece5fcb0f7706b6ac368ad2a635a7a607327de4df74f3ac14`; `visualHashes: Pending`; `approvalReference: odd/tasks/quorb-requests-676-677-682.md L2–L3`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/92`; `latestPublishedComment: Pending`.
- **Hash:** SHA-256 from the purpose heading through EOF, including the final LF.

## 1. Purpose and scope

Reuse the exported NavList molecule for the same ordered links and actions in the [Sidebar v0.4](../../sidebar/v0.4/spec.md) icon rail. A separate ModuleRail cannot render actions or entry counts; a separate responsive NavList mode is not needed. Keep the same navigation data, activation, currentness and roles.

## 2. Anatomy and composition

Keep `nav.eg-nav-list`, native lists, anchors and action buttons. In compact presentation, each row shows an icon, optionally a metadata dot, and the existing Tooltip atom using the native row as its trigger. Section lines follow ModuleRail: a decorative centered neutral rule, paired with a visually hidden caption that names the nested list. Radix Collapsible still owns each disclosure's expanded state; compact mode presents its contents without the trigger.

## 3. Public API

No new prop, export, ref or part override. The nearest Sidebar body supplies compact presentation via private React context. A standalone NavList remains expanded. Existing `label`, `icon`, `count`, `warning` and `tag` values apply to both row kinds; an omitted icon uses the decorative system compass in the rail. Provide distinct icons for distinct destinations/actions where possible.

**Prop naming:** [Registry](../../../../skills/_shared/prop-naming.json) and [view](../../../prop-naming.md). No usage of `compact-presentation` (labelled launcher prop); context is not a public naming convention. Keep the existing `accessible-name`, `leading-icon`, `menu-entry-kind`, `collection-items`, `navigation-intent`, `entry-action-select`, `open-state`, `initial-uncontrolled-open`, `open-change` and `surface-material-tone` mappings. Icon-only presentation is scoped to S2 and does not change the required label or permit general icon-only uses of `leading-icon`. NavList's v0.4 unregistered raw count semantics are unchanged.

## 4. Behavior

- Standalone or expanded: visible row labels, full metadata, visible group captions or disclosure triggers, and prior behavior.
- Rail: render links and actions in the same order, including all groups' rows. Compact mode does not request disclosure changes; on exit, controlled groups use the owner's state and uncontrolled groups retain theirs. Keep the same routing and current-page/current-section semantics.
- A valid count (including zero) or a non-blank warning displays one compact dot; if both coexist, show one warning-colored dot and preserve both text equivalents. Tags are readable but not painted in the rail. Invalid or blank metadata remains omitted.

## 5. Accessibility

The clipped VisuallyHidden text includes the label and supplied readable metadata (tag, count, warning). A Tooltip opened by hover or focus describes the row with the label; it does not provide the name. The divider is decorative and non-focusable; the nested list remains labelled by its visually hidden group name and any supplied readable group signal/count. Native Tab/Enter/Space and Radix Tooltip/Collapsible interactions apply without a new keyboard model.

## 6. Appearance

Compact targets are centered `size-14` squares with the existing focus and current-row Surface treatment, logical current marker and motion reduction. The dot uses token sizing, logical end placement and existing foreground/status color. Every compact group replaces its caption/trigger with the centered ModuleRail hairline treatment (the same `w-8`, `my-1.5`, neutral border-hairline color and single-pixel height via `--border-width`). No token changes, inline appearance, new stylesheet or internal file. No approved comparable visual for the rail; visual conformity is **Not evaluated**.

## 7. Acceptance

- **S2 rows:** Verify role/name, native keyboard activation and current semantics, focus/hover tooltip descriptions, fallback icon, dots/hidden text for both counts and warnings, and count boundary behavior.
- **S2 groups / L3:** Verify dividers in compact mode, caption text visually clipped, group name preserved, rows reachable, and intact expanded captions and disclosure state on exit.
- See the [implementation plan](implementation-plan.md) and [observed evidence](implementation-evidence.md).
