# TopBar v0.4 — implementation plan (#390)

Status: Approved by the owner on 2026-11-30 together with the new prop names (odd/tasks/website-backlog-v2.md, L9); initial-focus placement amended by L10.

[TopBar v0.4 spec](spec.md) · amended payload SHA-256 `240cfc9261326fa5513fcd8abd4d6b9644494414d7155e241a51fdb56e0257a3` (verified locally by the spec's hash rule) · [website backlog](../../../../odd/tasks/website-backlog-v2.md), T6a, S1–S5, L7. L7 approves the recommended TB-D1–D3 text: opt-in built-in Dialog sheet, the narrow `DialogContent` focus hook, and opt-in compact End placement. The original payload is recoverable from `1993675:docs/components/top-bar/v0.4/spec.md` and hashes to `5c33ea9440b641851c596f2732e1759391b6593017309d56a9fb678e3378c0eb` under the stated rule; the earlier draft recorded `21b04ca4d8b74502cd1a4ff14806ffd0983b647ccf5dfc7a7030da8aec91765e`, which does not match those bytes. The hashes identify local payloads, not digests quoted by the owner. No VIS-01–03 hashes have been adopted. The canonical TopBar issue is #292; #390 is the delivery issue. This plan is not implementation, test, browser, or publication authorization.

## 1. Order and gates

- Milestone II: retain the [#491 roadmap](https://github.com/egdev6/egdev-design-system/issues/491) order. Within #390, land the Dialog lifecycle slice first; #391 consumes TopBar after #390, not vice versa. The TopBar core can be verified without #391. #392 is a distributed-CSS **verification dependency**, not permission to fix package cascade or reorder consumer imports here.
- Obtain approval of this exact plan and its future edit surfaces before code. Obtain **separate naming approval** for `convention:top-bar-mobile-navigation` (`mobileNavigation?: TopBarMobileNavigation`), `convention:top-bar-end-mobile-placement` (`endPlacement?: 'bar' | 'sheet'`) and the bounded amendment to `convention:close-auto-focus`. L9 provides that separate naming approval. The committed TB-D2 prerequisite adds the equivalent DialogContent lifecycle for a hidden/missing trigger or an already focused navigation destination, not a blanket exception to focus return. Reuse `accessible-name`, `heading-title` and `dismiss-label` for the localized config fields; retain existing TopBar mappings. Do not modify the historical Popover approval or add an alias/duplicate convention. Recover scoped owner references and convention hashes for the new/changed entries; after the API is final, review actual symbols and refresh all usage revisions anchored to touched type files with whole-file SHA-256. Update current receipt projections without overwriting frozen receipts.
- **No stylesheet.** Static CVA and per-part `cn()`; reuse the existing production source entries. Preserve v0.3 Surface backing, root/part markers and placement/stacking-only `className`, the legacy bundle, installed Radix dependencies, tokens and native props. Use the app Grafito/×0.8 and website black/full-scale surroundings without a component register prop or token override. Do not add a MobileMenu export, NavList touch variant, route/locale detection, or a consumer migration.

## 2. Intended future edit surfaces

These paths describe the later implementation, not edits authorized by this draft. Integration, approval and evidence files are parent-owned.

| Repository-relative path | Responsibility |
| --- | --- |
| `packages/ui/src/molecules/dialog/types.ts` | Declare and document only `DialogContentProps.onCloseAutoFocus?: (event: Event) => void`. No Dialog root, Trigger, Close or sibling modal API change. |
| `packages/ui/src/molecules/dialog/useDialog.ts` | Consume the callback outside native `rest`; keep existing pending and variant behavior. |
| `packages/ui/src/molecules/dialog/Dialog.tsx` | Pass the explicit callback to the existing Radix Content lifecycle, not to Surface, a DOM attribute or custom dismissal logic. |
| `packages/ui/src/molecules/dialog/Dialog.test.tsx` | Public lifecycle and no-callback compatibility tests (slice 1). Dialog's existing `index.ts` remains unchanged. |
| `packages/ui/src/molecules/dialog/Dialog.stories.tsx` | Document the bounded Content hook and its focus ownership; retain the existing Dialog stories and part autodocs. |
| `packages/ui/src/organisms/top-bar/types.ts` | Optional config and exported config type, English metadata, static compact/End/sheet layout and link recipes. |
| `packages/ui/src/organisms/top-bar/useTopBar.ts` | Derive availability, slot placement, width/open/focus transitions and shared destination click payloads; isolate the built-in path from legacy. |
| `packages/ui/src/organisms/top-bar/TopBar.tsx` | Keep existing six slots and banner/query-container/row; compose one built-in trigger and portalled Dialog sheet. |
| `packages/ui/src/organisms/top-bar/TopBar.test.tsx` | Public DOM, keyboard, navigation, responsive state and hydration regressions. |
| `packages/ui/src/organisms/top-bar/TopBar.stories.tsx` | Add examples for built-in, compact End and long content. Preserve consumer-owned `MobileDialog`. |
| `packages/ui/src/organisms/top-bar/index.ts`, `packages/ui/src/index.ts` | Export `TopBarMobileNavigation` as a type; existing runtime exports and part types stay intact. |
| `packages/ui/src/lib/dialog-docgen.test.ts`, `packages/ui/src/lib/storybook-docgen.test.ts`, `packages/ui/src/lib/storybook-controls.test.ts` | Update only affected AST/extraction inventories and installed Controls assertions for the Dialog and TopBar deltas. |
| `packages/ui/src/lib/storybook-css.test.ts` | Check production emission of the inclusive container rules, new row size/current/focus and End placement rules; check preview behavior is not supplying a missing production selector. |
| `scripts/package-exports.test.mjs`, `scripts/package-consumption.test.mjs` | Public export/type/SSR cases, slotted IconButton trigger client focus, and shipped CSS emission/consumer checks. |
| `skills/_shared/prop-naming.json`, `scripts/prop-naming.test.mjs`, `docs/prop-naming.md` | Authorized scoped conventions/usages and tests, including the existing Popover case; generate the reference. |
| `docs/components/top-bar/v0.4/prop-naming-approval.json` | Future scoped naming receipt only after owner confirmation; never synthesize consent from L7. |
| `scripts/design-system-artifact.test.mjs`, `packages/system/design-system.json`, `packages/system/system.md` | Pin the additive DialogContent/TopBar API and recipe attribution; regenerate the published data and Markdown. |
| `scripts/catalog_data.py`, `docs/CATALOGO.md`, `docs/catalog.json` | Update Dialog and TopBar rows; distinguish built-in navigation from the unchanged MobileMenu composition recipe. Generate both catalog outputs; no manual edits. |
| `packages/ui/CHANGELOG.md`, `packages/system/CHANGELOG.md` | Unreleased notes for the additive APIs and unchanged defaults. No version bump or release. |
| `docs/components/top-bar/v0.4/implementation-evidence.md` | Record observed checks by acceptance ID, limits, dependencies and owner verification. Expected-design assets and `capture.json` in this version folder require separate authorization. |

## 3. Implementation sequence after RED

1. **Dialog prerequisite.** Add the typed opt-in Content callback end to end. When omitted or when the handler does not prevent default, let Radix perform its existing restore. No callback on open or on a blocked dismissal; leave pending, containers, scrim, focus trap, portal and styles alone. Add a Dialog example for a disappearing return target; no general recommendation to suppress Escape/outside restoration.
2. **TopBar lifecycle.** Reuse the existing slot partitioner and original ordered items. Valid config requires all three non-blank localized strings, non-empty items, and no `TopBarMobileTrigger`. The legacy trigger wins, ignoring even `endPlacement`, with a development warning for the conflict. No fallback strings, forwarded config or open event. Scope the new Dialog provider to the built-in launcher and sheet only; putting it around the row could capture a consumer's existing `DialogTrigger`. Keep the default branch's parts, order and context.
3. **Responsive layout.** Let the existing query container and static CVA govern the first paint and tab visibility (≤900 CSS px, inclusive). Start closed on server and first client render without reading width. Observe the same container's fractional content-box width after mount; do not use `window.innerWidth`, integer measurements or viewport media queries. Close and clear the modal through Radix on widening or loss of availability; keep current focus/close data available through the Radix cleanup rather than dropping the portal logic mid-transition. A compact round trip stays closed. `bar` keeps End in the bar. The `sheet` path renders at most one End; CSS guards the initial in-bar placement at compact widths until the width is known. Then keep it inline wide, absent when compact/closed, and after and outside the named nav when compact/open. A move may remount; don't clone, inspect or intercept End contents.
4. **Links and focus.** Compose `DialogTrigger asChild` over one lg ghost IconButton with decorative menu glyph. Use the existing capped inline-end Dialog sheet, names, scrim and body scrolling. Under L10, TopBar places focus once on the first destination during opening in `useTopBar.ts` / `TopBar.tsx` because Radix skips anchors in its default mount autofocus. Radix still owns trapping and dismissal; do not change Dialog's API. Use native full-width wrapping `nav > ul > li > a` rows from the same original list: `text-body-large`, `--space-14` minimum block size, token pads/gaps, separate focus and `aria-current="page"` underline. Notify through the original click handler with the same item/event. Request close only for a nonprevented unmodified primary click (Enter delivers it); don't prevent native navigation. Modifiers keep the existing delivered-click notification, with no synthetic aux/context notifications or dismissal. Track focus ownership across resize/deactivation before the old target disappears. Let Radix restore ordinary compact dismissal; intercept its Content close autofocus only to avoid a missing/hidden trigger or preserve already established navigation focus. On widening, go to the visible current desktop destination or first link; use the reachable continuation if one survives, else the row with programmatic focus only. On narrowing from desktop nav or the disappearing sheet-bound End, focus the compact trigger. Do not steal external focus or add a trap, key model, or timer retries.

## 4. Test-first acceptance

Use the exported components and types, roles/names, `userEvent`, and only targeted class/attribute invariants. Do not mock Radix or infer layout from jsdom. Capture intended failures before implementation, including exact commands, exit codes and test counts; rerun the same checks to GREEN. Keep baseline-only assertions as PRESERVE rather than manufacturing a RED.

| ID | First test and intended RED | GREEN, browser or preservation evidence |
| --- | --- | --- |
| TB-D2 prerequisite | First use the typed callback in a public `DialogContent` fixture (RED in `pnpm typecheck` before the prop exists; real Content docgen has no row). Add a callback-count/native `Event`/default and prevented-restore fixture. Untyped pass-through may already invoke the Radix event, so don't claim a pre-change runtime failure from that case. | Assert one callback on actual close, normal named-trigger restore without prevention, and a visible fallback retaining focus when the callback prevents default. No new DOM prop. **PRESERVE:** omit the callback for existing centered/hosted/sheet paths; assert initial focus/trap, Escape, scrim, close button, pending guards, focus restoration and background release. Differential-check public behavior against the base in scratch, including the untouched Popover path if registry scope changes. Independent verification before the TopBar slice. |
| TB-AC01 | Start with a successful configured launch beside the negative matrix: missing/blank label, title or dismissLabel, empty items, config omitted, and legacy trigger plus valid config with sheet placement. RED: no built-in launcher in the valid fixture and no conflict guard. | Invalid/empty/omitted config adds no trigger, sheet or leaked attribute; inline End and ordering survive. Legacy wins with its development warning; exercise the real external Dialog context, old callbacks and `MobileDialog` without the opt-in (PRESERVE). |
| TB-AC02 | Public SSR render and `hydrateRoot` in `TopBar.test.tsx`: valid config produces closed markup including a CSS-gated trigger, no open portal and no hydration error; drive observed-container changes to close an open sheet. RED: launcher absent. | Actual consumer browser: use a viewport different from the measured container, 899/899.5/900/900.5/901 CSS px. Check paint, tab and accessibility trees before/after hydration, outside interaction and scroll release on widening, and no reopen on return. Record documented split CSS behavior in native and Tailwind modes; repeat in the #392 combined setup before claiming dual-package verification. |
| TB-AC03 | Public fixtures open the named sheet, compare ordered URLs/labels and zero/one current link, then rerender items/current. Exercise ordinary click and Enter with/without a callback, prevention, each modifier, auxiliary click and context menu; inspect exact item identity and event/call count. RED: no sheet links. | Unprevented eligible activation closes and follows the native link in a real browser; prevention leaves it open; modified/aux/context operations keep native behavior and do not close. Desktop native click behavior remains unchanged. |
| TB-AC04 | Public modal test for localized trigger, dialog title, dismiss name, first destination, forward/reverse Tab cycle, Escape, explicit close and scrim. State-transition tests with controlled container observations and availability changes fail first at opening. | Real browser/AT: visible trigger restore, current/first desktop link on widening (also when the closed trigger had focus), narrow continuation from desktop nav/End, row fallback when no suitable target survives, no hidden-focus/scroll-lock/scrim residue, and no stealing focus outside or already set by native navigation. Repeat with repeated resize and lost eligibility while open. |
| TB-AC05 | Toggle `endPlacement` and eligibility; count one End wide or compact/open, none in the settled compact/closed opted-in state. Assert order after the sheet nav, native tab reachability and no nesting/cloning; RED: End is still in the row when it should move. | Preserve default and invalid/conflicting-config in-bar End. Use neutral End content here; #391 later repeats with real LanguageSwitcher in the same placements, not a #390 implementation gate. |
| TB-AC06 | In emitted-CSS/public browser fixtures assert sheet rows get the token floor and the attribute-driven current underline separate from focus (RED: no built-in sheet/row styles to apply). | With shipped CSS at 320/390px and short heights, measure usable ≥44 × 44 CSS px and hit-test full targets including IconButton outsets beside search/account and Dialog dismiss. Verify long label wrapping/scroll, RTL inline-end, 200%/400% zoom, focus/current contrast in both registers and forced colors, reduced motion and solid reduced-transparency overlay. |
| TB-AC07 | Public type fixtures require the three strings, reject an unsupported placement, and pin the additive config export; real docs must expose `mobileNavigation` without injecting args. RED: type/metadata missing. | PRESERVE v0.3 scroll/glass/solid/width precedence and markers, including explicit host state while the sheet is open. Check compiled CVA, no package/root data leaks and packed React 18.3.1/19.3.0 clients/SSR without consumer Tailwind. |

## 5. Storybook and catalog

Keep `Organisms/TopBar` and `Molecules/Dialog` typed with `Meta`/`StoryObj` from `@storybook/react-vite`, autodocs and English meta/story JSDoc. Add `BuiltInMobileNavigation` (shared data, current cue, localized labels), `MobileNavigationWithEnd` (bar vs opted-in sheet, End after links), `LongMobileNavigation` (wrapping and scroll); keep `Default`, `ScrollGlass`, `FullWidth`, `ComposedControls` and `MobileDialog` as comparison cases. Dialog adds `CloseAutoFocusFallback` only for the documented missing-target route. Use `storybook/actions` where demonstrating existing events; no manual `argTypes`, `play`, or local restyling. `mobileNavigation` and the Dialog callback disable their widget with concrete `@controlReason`; show text/select metadata for config strings/placement where extracted. Retain the outer property docs without invented defaults or args. Prove AST coverage, real docgen, registered extraction/enhancement/inference with zero owned diagnostics, then actual browser Docs/Controls.

In `scripts/catalog_data.py` retain TopBar as an organism (native destination links; Radix Dialog for the opt-in), note v0.3 compatibility and the optional End placement, and note the Content-only hook on the Dialog molecule row. Keep MobileMenu as the separate recipe, not a new component. Regenerate `docs/CATALOGO.md` and `docs/catalog.json` from source.

## 6. Planned verification commands

None run for this draft. After authorization, run in order, one at a time from the repository root. Run the first command on slice 1 for RED/GREEN, then both on the TopBar delta; use the metadata/type checks for type or Docs RED. Run artifact/catalog writers only after their exact paths are approved. Repeat affected checks for each slice, keeping generated outputs fresh.

```sh
pnpm exec vitest run packages/ui/src/molecules/dialog/Dialog.test.tsx --maxWorkers=2 --no-cache --configLoader runner
pnpm exec vitest run packages/ui/src/organisms/top-bar/TopBar.test.tsx --maxWorkers=2 --no-cache --configLoader runner
pnpm typecheck
pnpm exec vitest run packages/ui/src/lib/dialog-docgen.test.ts packages/ui/src/lib/storybook-docgen.test.ts packages/ui/src/lib/storybook-controls.test.ts packages/ui/src/lib/storybook-css.test.ts --maxWorkers=2 --no-cache --configLoader runner
pnpm props:docs
pnpm props:check
pnpm test:props
pnpm artifact --write
pnpm system:docs
pnpm artifact --check
pnpm system:check
pnpm test:artifact
pnpm test:system
PYTHONDONTWRITEBYTECODE=1 python3 scripts/build_catalog.py
pnpm lint
pnpm test
pnpm build
pnpm test:package-exports
EGDEV_CONSUMER_OFFLINE=1 pnpm test:package-consumption
pnpm storybook-build
git diff --check
git status --short
```

Run the packed harness only with separate install/cache authorization; record results for both React versions using built tokens and UI CSS with no consumer Tailwind. Do not treat a skip as success. For #392, confirm the legacy split tokens/UI/effects order and record any known failure; use the approved combined entry (applicable tokens then `@egdev/effects/combined.css`, neither split stylesheet alongside it) in the later dual-package check, including the reported Next.js production path. No reverse-order workaround as proof. Tests and differential fixtures belong in system temp; no caches or scratch in the change.

## 7. Risks, commit slices and owner verification

- **High risk, item 3 — shared Dialog contract.** The Content focus lifecycle is used across products. Keep its change in a separate first commit with existing behavior preserved and an independent verifier; native review and delivery remain parent-owned. No token, dependency, legacy, release or distribution changes are in scope.
- **Resize and portal.** Width, DOM visibility and Radix teardown can disagree during resize or navigation. Measure actual focus/lock ordering, SSR and fixed-header clearance. Verify the portal resolves the host register's tokens/fonts; if a below-body scope fails, record the #608/host verification dependency instead of locally patching paint. #392 still gates the real distributed cascade. Stop on a need to broaden the callback, use a local focus engine, change approved touch geometry outside this plan, or edit a shared stylesheet.
- **Shared integration files.** Serialize registry, catalog and artifact regeneration with other issues and recompute reviewed source hashes after rebasing. Never publish generated evidence or a change from this plan alone.

| Proposed slice (future, within one #390 PR) | Contents | Authored changed lines |
| --- | --- | ---: |
| `feat(ui): expose DialogContent close autofocus` | Narrow callback, preservation and public type/metadata tests, Dialog story, scoped naming and generated documentation for this prerequisite only | ~185 |
| `feat(ui): add opt-in TopBar compact navigation` | TopBar config, markup, navigation/resize/focus/End, focused public tests, `BuiltInMobileNavigation` and its barrel/registry/metadata/artifact updates | ~380 |
| `test(ui): verify TopBar mobile navigation in consumers` | Ship/preview CSS and package fixtures, remaining stories, TopBar catalog/changelogs and evidence | ~190 |

Estimate: **~755 authored changed lines**, plus generated catalog/registry/system output. Keep slices near or under 400 authored lines, splitting tests/fixtures at a green boundary if needed; never commit a failing RED. No commit, PR, merge or release is authorized here.

**Owner verification after implementation, before the issue PR:** Obtain separate permission to start `pnpm storybook`, use browser/AT tooling and capture with Playwright MCP. Walk `BuiltInMobileNavigation`, `MobileNavigationWithEnd`, `MobileDialog`, `Default` and the Dialog fallback; demonstrate compact/900/wide, native or prevented navigation, focus/dismissal, team-supplied End and actual Controls. Compare VIS-01 (390px closed), VIS-02 (390px open) and VIS-03 (1280px wide) only against adopted, comparable expected designs. Follow the [capture guide](../../../design/README.md): agree source/version, props/state, height, DPR, browser/fonts/preferences, capture the component zones, record PNG hashes and limits and seek scoped owner adoption. Observed implementation is not expected design. Visual conformity: **Not evaluated**. Record the owner's Storybook decision separately from plan approval; any GitHub write needs its own authorization.
