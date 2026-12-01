# NavList v0.4 — implementation plan for action entries

- **Status:** Approved 2026-12-01 (owner, in session: "Sí, todo; `count` queda pendiente (Recomendado)"), together with the `entry-action-select` prop-naming convention. NavList `count` stays unregistered; a separate naming review is pending.
- **Contract authority:** [Approved action entries amendment](action-entries-amendment.md), `v0.4`, `contentSHA256: 7c693c4583e93ee231a5feef5587035304445f5725c594c3ee0b2c3109cea6db`. Recomputed from the unique `## 1. Purpose and scope` line through EOF, including the final LF; no CR bytes. The digest identifies the payload, not the approval.
- **Approval and recovery:** The amendment records the owner's 2026-12-01 approval and D1–D5. Canonical component issue [#92](https://github.com/egdev6/egdev-design-system/issues/92); latest amendment comment Pending. [#605](https://github.com/egdev6/egdev-design-system/issues/605) is the consumer request. Plan approval and the §4 registry decision need explicit scopes; neither was granted by spec approval.
- **Visual authority:** Preserve the [v0.3 desktop recipe](../v0.3/desktop-recipe-amendment.md) and [independent language metadata](../v0.3/language-metadata.md). v0.4 visual hashes are Pending. Expected-design conformity is **Not evaluated**; computed link/button parity is implementation evidence, not design approval.
- **Preparation baseline:** `3b333c0ec9adb52684cb0530c1df110b63d0d5bd`. Spec digest, public sources, registry and fixtures inspected read-only. No tests, generators, builds, browser or packed consumers ran. All implementation checks are Pending.

## 1. Scope and gates

Reuse the NavList molecule for same-view actions without a destination. **Unit 2** — proposed commit `feat(nav-list): support in-view action entries`, after [Unit 1: Icon v0.5](../../icon/v0.5/implementation-plan.md) is verified; `SectionActions` uses the widened `IconName`. Target one independently verified commit of roughly 400 changed lines or fewer, including generated diffs. If required work exceeds the estimate, report the diff and seek approval for a revised budget or split; do not omit checks.

**Risk:** Widening group children affects consumers that treat them as link-only; the native button reset can also override the current Surface if merged in the wrong order. Verify native behavior and computed paint, and call out the union widening.

Approval of this plan would not itself authorize source edits, generated/build outputs, browser/server access, isolated packed installs, PR capture or publication. Obtain the future execution surfaces and registry decision explicitly. Cite `(#605)` in NavList's changelog as the companion delivery; the consumer issue is resolved only when **both** amendments ship, not when either commit lands. No commit, release or issue action is authorized by this proposal.

## 2. Proposed future edit surfaces

| Path | Bounded purpose |
| --- | --- |
| `packages/ui/src/molecules/nav-list/types.ts` | Add `NavListAction` exactly as specified and `NavListItem = NavListLink \| NavListAction`; widen `NavListEntry` and both group kinds through `NavListGroupBase.items`. Add English JSDoc and controls on each own action declaration, without dummy defaults. Describe mixed entries in public `items` docs and keep the anchor-only language description. Add static action reset and both ARIA-current CVA selectors for text and marker. |
| `packages/ui/src/molecules/nav-list/useNavList.ts` | Add an action row model discriminated by `kind: 'action'`. Normalize both row kinds through shared existing count/tag/warning rules at the root and in groups. Derive a `current` boolean from the branch's allowed literal; compose current Surface through existing `cn()` order. Bind a button click to the action's callback only. Preserve original link entry/event identity, anchor attrs, disclosure props and generated caption IDs. |
| `packages/ui/src/molecules/nav-list/NavList.tsx` | Add `ActionRow` (`li > button[type="button"]`) and share the existing marker/Icon/label/Badge/count/warning JSX with `LinkRow`. Render the same discriminated row at every placement. Keep Radix Collapsible and native list/landmark structure; no new public marker or part. |
| `packages/ui/src/molecules/nav-list/NavList.test.tsx` | Add an action-only `describe`, including public type assertions, mapped to §5. Keep all existing NavList behavior cases and fixtures byte-for-byte. |
| `packages/ui/src/molecules/nav-list/NavList.stories.tsx` | Add autodocs `SectionActions`: a Quorb-like example using `bell`, `layout-grid`, `palette`, `keyboard` and `refresh-cw` for Alerts, Providers, Appearance, Shortcuts and Updates. A host render owns which button has `aria-current="true"` and reports activation with `action` from `storybook/actions`. Show a supplied count and a real destination link with no competing current marker. Update component JSDoc from link-only language; do not change existing story args, use manual `argTypes` or `play`, or reproduce Quorb chrome. |
| `packages/ui/src/molecules/nav-list/index.ts`, `packages/ui/src/index.ts` | Add the two type exports to the component barrel; the already-existing `export * from './molecules/nav-list'` exposes them from `@egdev/ui` without changing the root barrel. Verify public types and unchanged runtime exports; keep row models/recipes private. |
| `packages/ui/src/lib/nav-list-docgen.test.ts`, `packages/ui/src/lib/storybook-css.test.ts` | Check the added action property annotations (26 existing own signatures plus nine action signatures), the `SectionActions` story and real parser → registered Controls with zero diagnostics. Check preview CSS emission for the new selectors and reset, preserving page selectors. No preview config or production scanner changes are expected. |
| `scripts/package-exports.test.mjs`, `scripts/package-consumption.test.mjs` | Both enumerate NavList types today. Extend exact declaration expectations and the packed public-type fixture with `NavListAction` and `NavListItem`; keep existing fixtures. Add a mixed-entries SSR assertion to the existing export/CVA check and one packed client action check using the existing harness on React 18.3.1 and 19.3.0 with shipped CSS and no consumer Tailwind compiler. No package manifest or subpath change. |
| `skills/_shared/prop-naming.json`, `scripts/prop-naming.test.mjs` → `docs/prop-naming.md` | Make only the reviewed §4 usage and proposed-convention changes. Add exact post-receipt usage/ID handling where the frozen receipt comparison requires it and assert the two new usage bindings; do not rewrite historical receipts or weaken validation. Regenerate the reference. |
| `scripts/catalog_data.py` → `docs/catalog.json`, `docs/CATALOGO.md` | Record native actions beside anchors at all supported placements and the distinction between current literals. Preserve level, composition, disclosure ownership and v0.3 link-language note. Generate both catalog files. |
| `scripts/design-system-artifact.test.mjs`, `packages/system/design-system.json`, `packages/system/system.md`, `packages/mcp/README.md` | Assert the regenerated NavList `items` description distinguishes actions from links and retains the language metadata note; `onNavigate` and root requiredness stay unchanged. Verify the proposed registry projection and changed static recipe metadata as emitted, without forcing a new nested-type or schema representation. Regenerate JSON, the Markdown reference and MCP README examples/digests; no MCP runtime change. |
| `packages/ui/CHANGELOG.md`, `packages/system/CHANGELOG.md` | Add English Unreleased entries citing `(#605)`: UI describes action rows and the need to narrow widened `NavListEntry` / `NavListItem[]` before using link-only fields; system describes the action-entry documentation and existing anchor semantics. No version bump. |

The six meaningful component files remain as above. **No stylesheet.** `packages/ui/src/styles/compiled.css` already scans NavList and Surface `types.ts`; preserve the scanner and legacy canvas CSS. `packages/ui/src/molecules/menu/types.ts` is evidence only, not a future edit surface.

## 3. Proposed recipe and invariants

- A required `kind: 'action'` and `onSelect: (event: MouseEvent<HTMLButtonElement>) => void` distinguish buttons. Keep link `kind?: 'link'`, required `href`, independent optional `lang`/`hrefLang`, and link-only `onNavigate(item, event)`. No cross-branch `never` fields; the API narrows on the discriminant. Each action receives only its own native click event; `type="button"` prevents implicit form submission. No new keyboard, routing or focus-management engine.
- Only the consumer moves current state: `aria-current="true"` for an action, `"page"` for a link, omitted otherwise, at most one across the list. Do not repair multiple current entries or derive currentness on activation. Closed disclosures hide children and skip them in Tab order; a current child neither opens nor marks its group. Radix behavior and the root's layout-only `className` contract stay unchanged.
- Share row typography, token spacing, icon/label/metadata order and truncation. Current paint uses the v0.3 `surfaceVariants({ tone: 'surface-2', elevation: 0, padding: 'none', radius: 'md' })` recipe with transparent 1px border, sheen/light edge and no drop shadow. Add static `aria-[current=true]` foreground and `group-aria-[current=true]/nav-link` marker alongside the `page` selectors. Keep the 2px rounded logical-start marker decorative and pointer-inert, including in RTL.
- Give the action a static `w-full` and `text-start`, and the approved `border-0 bg-transparent` native button reset for rest; inherit font rather than browser button defaults and keep the shared row typography. Ensure the reset cannot erase current border geometry or paint (apply the rest-only reset on non-current buttons, or preserve verified merge precedence). Retain hover fill, row focus outline, reduced-motion behavior and the scoped compact 24 × 24 CSS px minimum. Verify both compiled/packed CSS without preflight assumptions and real computed styles. No new token, handwritten Material or inline appearance.
- Share metadata normalization rather than forking it: supplied finite non-negative integers (including `0`) display raw, invalid counts disappear, blank tag/warning text is omitted, only labels truncate, and the same readable metadata contributes to the accessible name. Leading and warning icons stay decorative.

## 4. Prop-naming convention proposal

The [registry](../../../../skills/_shared/prop-naming.json) and its [generated view](../../../prop-naming.md) are authoritative for lookup. Reuse `menu-entry-kind` (add `'action'` to the NavList usage), `accessible-name` for the action button label, `leading-icon` for its decorative `IconName`, `collection-items` for `NavListEntry[]` / `NavListItem[]`, and `navigation-intent` unchanged for anchors. Add scoped `NavListAction` label/icon usage observations; keep the existing landmark/link observations. Refresh all nine existing whole-file evidence revisions sourced from NavList `types.ts`, even where semantics do not change (`menu-entry-kind`, `accessible-name`, `leading-icon`, `collection-items`, `navigation-intent`, `open-state`, `initial-uncontrolled-open`, `open-change`, `surface-material-tone`). Review `id`, `tag`, `warning` and branch-specific `aria-current` as carried-over row fields, not new global names or aliases.

**Count lookup:** No existing entry covers NavList's `count` contract. The only name match is `indicator-count`, for an anchored decorative marker displaying positive safe integers and omitting zero. NavList's readable row/group metadata accepts finite non-negative integers (including zero), uses no safe-integer cutoff and has no overflow cap. No current NavList usage maps to `indicator-count`, and a second canonical `count` would collide in `validateRegistry`. Proposed disposition: retain v0.3 semantics for all rows, record the uncovered reuse here, and leave `count` unregistered in this unit. Ask the owner to accept that scoped disposition or defer the implementation until a separately reviewed naming amendment exists. Do not broaden Indicator, alias `counter`, add a registry exception or silently change the type/runtime rules.

### `entry-action-select` draft

This entry names a per-entry callback, not a routing hook or a selection-state API. The existing Menu usage is optional and receives Radix's `Event`; NavList's new usage is required and receives a React button `MouseEvent<HTMLButtonElement>`. They are observations of different types, not a shared callback signature or a Menu migration. The JSON below uses the registry keys as inspected in `menu-entry-kind` and `navigation-intent`. The pending NavList revision is a draft placeholder, not evidence; replace it with the post-edit whole-file hash after manually reviewing `NavListAction`. The Menu revision is the inspected working-tree hash; recheck it at implementation.

```json
{
  "id": "entry-action-select",
  "name": "onSelect",
  "meaning": "per-entry activation callback for an action entry with no destination",
  "whenToUse": "Attach a callback to a data-driven action entry that performs a command or switches an in-view section without navigating.",
  "avoid": "Destination links (use onNavigate), value changes (use onValueChange), or component-owned selection state.",
  "status": "proposed",
  "approval": null,
  "aliases": [],
  "exceptions": [],
  "usages": [
    {
      "component": "NavListAction",
      "type": "(event: MouseEvent<HTMLButtonElement>) => void (required)",
      "status": "proposed",
      "source": {
        "path": "packages/ui/src/molecules/nav-list/types.ts",
        "symbol": "NavListAction",
        "revision": "sha256:<post-edit NavList types.ts digest>"
      }
    },
    {
      "component": "Menu",
      "type": "(event: Event) => void (optional)",
      "status": "existing",
      "source": {
        "path": "packages/ui/src/molecules/menu/types.ts",
        "symbol": "MenuActionItem",
        "revision": "sha256:cb8c2b9b492e09c5493e3c8354846284bdccc309b8d1afde2d8e9015b4e0f329"
      }
    }
  ]
}
```

Ask for an explicit decision on this wording and usage scope, separately identified from the plan in the same reply if desired. With authorization to record it, add the entry as `proposed` with `approval: null` for A8; record NavList's usage as `existing` only when observed in the reviewed implementation. Ratifying a global convention would additionally require a recoverable receipt with exact `convention:entry-action-select` scope and `conventionHash(entry)` for the ratified payload. Do not infer this from #605 or the component approval. Run `pnpm props:docs`, `pnpm props:check` and `pnpm test:props` after the authorized registry change; the checks prove structure/freshness, not semantic fit or consent.

## 5. Test-first and verification matrix

All evidence is Pending. Add the action behavior and type cases first. Observe that they fail because the action branch and types do not exist; keep the existing NavList assertions unchanged and retain their green behavior. After minimal implementation, rerun focused cases and typecheck, then the metadata, CSS and distribution gates. Do not use full class snapshots or Radix mocks.

| ID | Planned evidence |
| --- | --- |
| A1 | Public role queries at the top level and in static and opened collapsible groups: actions are `li > button[type="button"]` with no `href`; links stay native anchors with their original `href`. No invented roles. |
| A2 | With sibling link and action spies, primary click passes the real button event to its action handler once (inspect `currentTarget` inside the callback) without `onNavigate`. Link activation passes the original link/anchor event only; actions do not submit a host form. |
| A3 | Compare action `aria-current="true"` and link `"page"` in separate host states: same bounded Surface/marker classes, no current styling on omitted literal, and rerender clears it. Compare computed foreground, paint and marker in a real browser, not jsdom. |
| A4 | `userEvent` Tab/Shift+Tab, Enter and Space honor native order and activate the focused button once per activation. A current action in a closed group is absent/skipped and does not auto-open or mark the trigger. Keep existing Radix disclosure, focus and modified-link tests. |
| A5 | Assert an exact accessible name containing visible label and tag/count/warning text in link recipe order; verify decorative icons and label-only truncation. Include zero, invalid counter omission and blank optional metadata parity in action cases. |
| A6 | Compile package-root imports in workspace and packed consumer: valid mixed items in both group types; negatives for missing action kind or callback, action with `href`/`lang`/`hrefLang` or `"page"`, link with `onSelect` or `"true"`. Use discriminated literals, not a promise of exact-object types for pretyped variables. AST and real docgen/Controls keep the three root rows: required `label` text, required `items` documented but complex control off, optional `onNavigate` documented but control off. `onSelect` is a nested callback (`@control false` with `SectionActions` reason), not a new root control. |
| A7 | Run existing v0.3 cases unchanged (link routing/language, markers, metadata, Radix groups and merge invariants). Exercise `SectionActions` for all five glyphs and host-owned current state, including that clicking an unacknowledged action does not change `aria-current`. |
| A8 | Verify the proposed registry entry and refreshed usages/digests, generated catalog entry and system JSON/Markdown/MCP projections while preserving historical approvals and schema. |

**Planned commands from the repository root:** one at a time after the relevant authorization, with exit codes/test totals recorded. The NavList behavior command and typecheck are used in RED and GREEN; run the metadata and CSS checks after implementation. Build before the two package gates and review actual emitted CVA selectors and compiled styles, not just class names or DOM results.

```sh
pnpm exec vitest run packages/ui/src/molecules/nav-list/NavList.test.tsx --maxWorkers=2 --no-cache --configLoader runner
pnpm typecheck
pnpm exec vitest run packages/ui/src/lib/nav-list-docgen.test.ts packages/ui/src/lib/storybook-docgen.test.ts packages/ui/src/lib/storybook-controls.test.ts packages/ui/src/lib/storybook-css.test.ts --maxWorkers=2 --no-cache --configLoader runner
pnpm exec vitest run packages/ui/src/templates/app-shell/AppShell.test.tsx --maxWorkers=2 --no-cache --configLoader runner
sha256sum packages/ui/src/molecules/nav-list/types.ts packages/ui/src/molecules/menu/types.ts
PYTHONDONTWRITEBYTECODE=1 python3 scripts/build_catalog.py
pnpm props:docs
pnpm props:check
pnpm test:props
pnpm artifact --write
pnpm system:docs
pnpm artifact --check
pnpm system:check
pnpm test:artifact
pnpm test:system
pnpm lint
pnpm test
pnpm build
pnpm test:package-exports
pnpm test:package-consumption
pnpm artifact --check
pnpm system:check
pnpm mcp:readme
node scripts/mcp-readme-examples.mjs --check
pnpm test:mcp
pnpm storybook-build
```

The packed harness installs into isolated temp fixtures; authorize it and verify cache availability before running it, with no silent online fallback. Build regenerates system JSON; check JSON and Markdown freshness again before refreshing MCP examples. Inspect only intended generator diffs and retain the artifact size limit. If shared CSS behavior regresses, compare original link/Sidebar-host output with this change in an approved scratch check; do not rewrite unrelated recipes.

## 6. Browser, risks and exclusions

Use authorized local Storybook (`pnpm storybook`, `127.0.0.1:6006`), `molecules-navlist--section-actions`, `CurrentPage` and disclosure stories. Proposed baseline: 1280 × 900 CSS px, DPR 1, dark token theme and 100% zoom. Record browser/version, working-tree source, actual fonts, theme and preferences. Compare current and cleared button/link paint, computed typography, focus separate from current, hover, logical marker in LTR/RTL, 24 × 24 CSS px targets in a narrow host, label overflow, 200%/400% zoom and reduced-motion behavior; check Tab, Enter/Space and collapsed children in the real browser. Inspect actual Controls for documented rows, absent defaults and disabled complex controls. HTML smoke and docgen do not prove these, AT behavior or visual approval. Any implementation capture requires separate authorization under the canonical v0.4 folder and cannot fill Pending expected-design hashes.

**Out of scope:** Rail/collapsed sidebar presentation, disabled actions, arrow/roving navigation, menu/tab/listbox semantics, auto-current or app-owned routing changes, Menu implementation/API changes, Quorb/AppShell/Sidebar or other consumer migrations, new stylesheet/tokens/dependencies, registry changes beyond §4, artifact schema expansion, release/version changes, expected-design adoption, issue edits or publication.

**Stop here:** Ask the owner to approve or return the implementation plan, explicitly accept or revise the proposed convention, and accept the scoped `count` disposition or defer for separate naming review. Do not implement from this proposal.
