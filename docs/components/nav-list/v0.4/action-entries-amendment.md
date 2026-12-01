# NavList v0.4 — action entries amendment

- **Version / status:** v0.4 — Approved 2026-12-01 (owner, in session). Implementation plan requires separate approval.
- **Amends:** The approved NavList contract ([#92](https://github.com/egdev6/egdev-design-system/issues/92)) as amended by v0.3 ([desktop recipe](../v0.3/desktop-recipe-amendment.md), [language metadata](../v0.3/language-metadata.md)). Everything not stated here is unchanged.
- **Consumer request:** [#605](https://github.com/egdev6/egdev-design-system/issues/605) (Quorb Settings section navigation); public direction posted in [#605 comment](https://github.com/egdev6/egdev-design-system/issues/605#issuecomment-7305953413). Companion glyph amendment: [Icon v0.5](../../icon/v0.5/section-glyphs-amendment.md).
- **Approval / recovery:** Owner session 2026-12-01. Direction: "y adaptar la navegación de navList para el uso con a y como lo usa quorb?" then "si". Resolved decisions D1–D3 below were chosen through a structured question; the spec was approved with "si". This spec does not authorize implementation; a separate plan approval is required.
- **Snapshot identity:** `version: v0.4`; `contentSHA256: 7c693c4583e93ee231a5feef5587035304445f5725c594c3ee0b2c3109cea6db`; `visualHashes: Pending`; `canonicalIssue: #92`; `consumerRequest: #605`; `latestPublishedComment: Pending`.
- **Hash definition:** SHA-256 of the UTF-8 payload from the line-start `## 1. Purpose and scope` through EOF, with LF line endings and the final newline. Tracking metadata above that heading is excluded.

## 1. Purpose and scope

**Proposal.** NavList can also hold same-view section switchers: entries that change application state inside the current view and have no URL destination. Destinations stay links. NavList does not become a menu, tabs or a listbox.

**Cataloging / alternatives.** Variant of an existing component (CATALOGACION: reuse → **variant**). Rejected alternatives:

- Routing each section (`/settings/<section>`): unavailable in Quorb's Tauri webview without a client router; hash routing and `preventDefault` were ruled out in quorb#333 because they change behavior.
- Vertical `Tabs`: `Tabs` v0.4/v0.5 is horizontal only, and tabs would change keyboard (arrow roving) and announcements (`tablist`/`tabpanel`), which quorb#333 excludes.
- `ModuleRail`: icon-only compact module rail with link destinations and module state; different purpose and semantics.

**Evidence obtained (current behavior, not implementation of this amendment).**

- `NavListEntry = NavListLink | NavListStaticGroup | NavListCollapsibleGroup` (`packages/ui/src/molecules/nav-list/types.ts:162`); the link `kind?: 'link'` is optional (`:42`); the link current marker is `'aria-current'?: 'page'` only (`:67`); groups hold `items: NavListLink[]` (`:99`).
- The hook treats any non-group entry as a link (`useNavList.ts:111-113`) and keys the Surface current paint on `=== 'page'` (`:95-105`); `LinkRow` always renders `<a>` (`NavList.tsx:14-32`); row/marker classes key on `aria-[current=page]` (`types.ts:186,193`).
- `onNavigate` is typed `(item: NavListLink, event: MouseEvent<HTMLAnchorElement>)` (`types.ts:196`).
- NavList has no collapsed/rail mode; "collapsed" only refers to disclosure groups (`types.ts:111`).
- Quorb `SettingsNav` renders `<button type="button" aria-current="page">` rows with icon, label and count, plus a local collapsed mode (`src/settings/chrome.tsx`, egdev6/quorb).

**Non-goals.** Collapsed/rail mode (Quorb keeps it local); `disabled` actions (unavailable entries are omitted, per v0.3); arrow-key or roving navigation; menu, tab or listbox semantics; NavList-owned selection state.

## 2. Anatomy and composition

Adds `li > button[type="button"]` beside the existing `li > a`. The button reuses the link row's internal parts: decorative current marker, optional Icon, label and metadata (Badge tag, count, warning). No new public marker, part or export beyond the new types. No Radix primitive applies: a native button already provides focus, keyboard activation and role.

## 3. Public API

```ts
/** In-view action entry; renders a native button, never a destination. */
export type NavListAction = {
  kind: 'action';
  id: string;
  label: string;
  onSelect: (event: MouseEvent<HTMLButtonElement>) => void;
  icon?: IconName;
  'aria-current'?: 'true';
  count?: number;
  tag?: NavListTag;
  warning?: string;
};
export type NavListItem = NavListLink | NavListAction;
// NavListGroupBase.items: NavListItem[]
export type NavListEntry = NavListItem | NavListStaticGroup | NavListCollapsibleGroup;
```

| Surface | Rule |
| --- | --- |
| `kind: 'action'` | Required discriminant (D1). Links keep the optional `kind?: 'link'` default. No `href?: never` / `onSelect?: never` fields; the discriminant makes `href` XOR `onSelect`. |
| `onSelect` | Required, receives the button click event (D3). Never called for links. |
| `aria-current` | Only `'true'`, consumer-supplied; at most one current entry across the whole list (links with `'page'` included). |
| `icon`, `count`, `tag`, `warning`, `label`, `id` | Same meaning and rules as on `NavListLink`. |
| `lang`, `hrefLang` | Not available on actions (anchor-only). |
| Placement | Top level and inside static and collapsible groups (D2). |
| `onNavigate` | Signature unchanged; never fires for actions. |
| `NavListItem` | New exported type for group children. |

**Prop naming lookup.** Reused: `menu-entry-kind` (adds value `'action'`; refresh the NavList usage), `accessible-name` (`label`), `leading-icon` (`icon`), `navigation-intent` (unchanged). Proposed, pending separate convention approval: `entry-action-select` — name `onSelect`, meaning "per-entry activation callback for an action entry with no destination"; usages NavListAction (`MouseEvent<HTMLButtonElement>`) and Menu (`Event`, existing). To check during the plan: the existing registry entry for NavList `count` before refreshing usages.

**Compatibility.** Additive widening of `NavListEntry` and of group `items` (`NavListLink[]` → `NavListItem[]`). Minor under 0.x; consumers with exhaustive switches over `NavListEntry` or code reading group `items` as `NavListLink[]` must handle `'action'`. Call it out in release notes.

## 4. Behavior

- Clicking or activating an action calls `onSelect(event)` only; NavList keeps no state and the consumer moves `aria-current`.
- Actions inside a collapsed group behave like links (v0.3): hidden and not focusable while closed; a current action does not auto-open or mark its group.
- Count, tag, warning, blank-text omission and truncation behave exactly as on links.

## 5. Accessibility

- Native button: in Tab order, activated by Enter and Space; no arrow or roving model.
- Accessible name from the visible label plus metadata text, as on links; the icon stays decorative.
- A current action exposes `aria-current="true"`, never `"page"`, because no document navigation happens.
- Focus ring, the target-size exception and reduced-motion behavior are unchanged.

## 6. Appearance

- Same row recipe as links plus a button reset (`w-full border-0 bg-transparent text-start`, inherited font), following the collapsible trigger recipe precedent (`types.ts:216-218`).
- Current-state selectors cover `aria-[current=page]` and `aria-[current=true]` on the row and on the `group-aria` marker; the Surface current paint keys on "current" instead of `'page'`.
- No new tokens. No stylesheet. Visual hashes Pending.

## 7. Acceptance criteria

All Pending.

| ID | Promise → check |
| --- | --- |
| A1 | An action renders `<button type="button">` inside an `li` with no `href`; links stay `<a>`. Role-query tests at top level and in both group kinds. |
| A2 | `onSelect` receives the button click event; `onNavigate` is not called for actions and `onSelect` is not called for links. Spy test. |
| A3 | `aria-current="true"` gets the same Surface paint and marker as `"page"`, and clears on update. Class/DOM test plus browser computed styles. |
| A4 | Tab, Enter and Space use native button behavior; actions in a closed group are skipped and do not auto-open it. user-event test. |
| A5 | Accessible name includes the label and count/tag/warning text; the icon is decorative. `toHaveAccessibleName` test. |
| A6 | Types: `kind`/`href`/`onSelect` exclusivity, `aria-current` only `'true'`, no `lang`/`hrefLang` on actions. Type test, docgen and Controls. |
| A7 | Existing v0.3 tests stay green unchanged (new action fixtures live in new tests). A new `SectionActions` story covers the Quorb-like case. |
| A8 | Registry and catalog: refresh the `kind` usage, add `entry-action-select` (pending its approval), update the CATALOGO row and the system artifact. |

## Resolved decisions

- **D1:** `kind: 'action'` (owner: "kind: 'action' (Recomendado)").
- **D2:** Actions allowed at top level and inside groups (owner: "También dentro de grupos (Recomendado)").
- **D3:** `onSelect` required with `MouseEvent<HTMLButtonElement>` (owner: "Obligatorio, recibe el evento (Recomendado)"); the `entry-action-select` registry convention still needs its own approval.
- **D4:** `aria-current` limited to `'true'` (stated in the approved spec summary).
- **D5:** Collapsed/rail mode out of scope; Quorb keeps it local.
