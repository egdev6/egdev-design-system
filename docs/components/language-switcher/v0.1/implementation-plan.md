# LanguageSwitcher v0.1 — implementation plan (#391)

Status: Approved by the owner on 2026-11-30 together with the new prop names it proposes (odd/tasks/website-backlog-v2.md, L9).

[LanguageSwitcher v0.1 spec](spec.md) · payload SHA-256 `a846c7f7afecb78a67fcba9763c063edc522ca496743fb9568ddb5c7f0a92264` (verified locally using the spec's hash rule) · [website backlog](../../../../odd/tasks/website-backlog-v2.md), T6a, S1–S5, L7. L7 approves the recommended LS-D1–D3 text: a composed bilingual molecule with real links, optional consumer artwork, sheet-bound End in #390, and an additive NavList metadata delta. The digest identifies local bytes, not a digest quoted by the owner. VIS-01/02 have no adopted hashes. No implementation or verification is authorized by this draft.

## 1. Order and prerequisites

- Milestone II: implement after [#390 / TopBar v0.4](../../top-bar/v0.4/spec.md), using its public `mobileNavigation.endPlacement: 'sheet'` option. The molecule itself has no header dependency, and #390 does not import it. Use the shipped header contract for the `InTopBar` integration; when UI/effects are loaded together, use the CSS setup verified under #392, not an import-order workaround. Pending dual-package/register evidence is not a reason to modify the switcher or TopBar in this issue.
- Approve this exact plan and its future edit surfaces before implementation. Reuse approved `accessible-name` for the two `label` declarations, `collection-items` for the readonly pair, and `leading-icon` for the optional decorative `icon`. Reuse native spellings and semantics for `href`, `lang`, `hrefLang` and `aria-current`. No new naming convention, exception or token/dependency decision. Register reviewed new usages only after authorization and implementation; use actual source symbols and final whole-file SHA-256. Refresh existing usages tied to the edited NavList `types.ts` without changing their contracts.
- **No stylesheet.** Keep existing compiled CSS sources, legacy recipes, installed Radix packages, app Grafito/×0.8 and website black/full-scale surroundings. No product flags, country inference, conditional locale behavior, consumer migration or NavList density change. Owner-supplied flags and comparable visual references are separate adoption inputs, not prerequisites to a working text-only molecule.

## 2. Intended future edit surfaces

These paths describe the later implementation, not edits authorized by this draft. Integration and evidence are parent-owned.

| Repository-relative path | Responsibility |
| --- | --- |
| `packages/ui/src/molecules/language-switcher/types.ts` | Public props and item types, native semantic exclusions, English metadata, static CVA for the owned layout/label/check parts. |
| `packages/ui/src/molecules/language-switcher/useLanguageSwitcher.ts` | Validate the pair, derive native anchor metadata and current cue, protect native group passthrough, compose supported classes via `cn()`. No local selection state. |
| `packages/ui/src/molecules/language-switcher/LanguageSwitcher.tsx` | Native named group, list, and Chip anchors; JSX only. |
| `packages/ui/src/molecules/language-switcher/LanguageSwitcher.test.tsx` | Public markup, validation, keyboard/native semantics, and #390 composition regression. |
| `packages/ui/src/molecules/language-switcher/LanguageSwitcher.stories.tsx` | English autodocs and public standalone and TopBar examples. |
| `packages/ui/src/molecules/language-switcher/index.ts`, `packages/ui/src/index.ts` | Add named `LanguageSwitcher`, `LanguageSwitcherProps` and `LanguageSwitcherItem` exports under molecules; no helper exports. |
| `packages/ui/src/molecules/nav-list/types.ts`, `packages/ui/src/molecules/nav-list/useNavList.ts` | Add the two optional native anchor data fields and pass them through the existing shared link model. No `NavList.tsx`, CVA or barrel change. |
| `packages/ui/src/molecules/nav-list/NavList.test.tsx`, `packages/ui/src/molecules/nav-list/NavList.stories.tsx` | Test every row host and existing navigation/disclosure; add one localized destinations example. |
| `packages/ui/src/lib/nav-list-docgen.test.ts`, `packages/ui/src/lib/storybook-docgen.test.ts`, `packages/ui/src/lib/storybook-controls.test.ts`, `packages/ui/src/lib/storybook-css.test.ts` | Pin the new public component and NavList native metadata; add AST, actual docgen/Controls, and emitted production utility checks. |
| `scripts/package-exports.test.mjs`, `scripts/package-consumption.test.mjs` | Expand public inventory, packed types, SSR/client and native CSS checks for the molecule and NavList attribute delta. |
| `skills/_shared/prop-naming.json`, `scripts/prop-naming.test.mjs`, `docs/prop-naming.md` | Append the approved usage mappings and refresh source revisions and current pins; generate the reference. |
| `scripts/design-system-artifact.test.mjs`, `packages/system/design-system.json`, `packages/system/system.md` | Assert and regenerate the new molecule, usage metadata and NavList delta available in the artifact. |
| `scripts/catalog_data.py`, `docs/CATALOGO.md`, `docs/catalog.json` | Add the LanguageSwitcher molecule and amend the existing NavList row; generate both catalog outputs. |
| `packages/ui/CHANGELOG.md`, `packages/system/CHANGELOG.md` | Unreleased additive entries; no version or distribution changes. |
| `docs/components/language-switcher/v0.1/implementation-evidence.md` | Record RED/GREEN, browser/AT, packed consumers and review decisions; captures and `capture.json` in this version folder need separate authorization. |

## 3. Implementation sequence after RED

1. Extend `NavListLink` with `Pick<ComponentPropsWithoutRef<'a'>, 'lang' | 'hrefLang'>`, described as independent native metadata with no defaults. Map only these fields into the existing `anchorProps` used by `LinkRow` for ungrouped and grouped entries. Keep the original row in `onNavigate`, untouched Radix Collapsible roles/state, native href and current marker. Do not add a second renderer or metadata on the nav root.
2. Define the required group `label` and readonly two-entry `items`. Validate missing/blank name, wrong count, required `href`/label/`lang`, supplied blank `hrefLang`, duplicate hrefs and case-insensitive duplicate effective target tags. Invalid input renders no group. On a valid pair retain authored strings and order, derive each `hrefLang` with `hrefLang ?? lang`, and show `aria-current="true"` and a decorative check only for an exactly-one host marker. Do not normalize output, guess a current locale, add broad tag/URL validation, or infer art/locale availability.
3. Compose a Surface-backed `div` with protected `role="group"` and localized name, `Cluster asChild` onto a wrapping native `ul`, and two `li` with `Chip mode="link"`. Use permitted native div passthrough; do not accept or spread `children`, `role`, `aria-label`, `aria-labelledby`, `tabIndex`, `style`, `contentEditable` or `dangerouslySetInnerHTML`. No ref, public `asChild`, item prop bag, new context behavior, keyboard model, change/navigation handler or storage. Chip's leading artwork and the system check are decorative; retain both visible locale names. Root `eg-language-switcher` is stable; `className` stays outer margin/alignment/flex/grid placement only.
4. Use Surface `well`, full token radius and `padding="none"`, Cluster token gap and `--space-1` inset. Preserve Chip link paint/focus/coarse-pointer height, add the `--space-14` usable width floor and wrapping to the owned label/layout, and drive the check cue through native current state. No overriding Chip's paint or changing its defaults. In TopBar compose only under `TopBarEnd`: one in wide bar, none reachable when compact/closed, one after and outside the destination nav when compact/open. Leave focus and native link behavior to the browser and the existing #390 Dialog.

## 4. Test-first acceptance

Use public component and type exports, roles and names, `userEvent` and targeted native attributes or layout invariants only. Do not mock Radix or count emitted classes as browser layout proof. Capture intended RED commands/exit codes/counts, then the same GREEN checks. Run unchanged-behavior assertions as PRESERVE.

| ID | First test and intended RED | GREEN, browser or preservation evidence |
| --- | --- | --- |
| LS-AC01 | Render from the public export; require one named group/list and exactly two named anchors with the original order, visible copy, `href`, `lang` and explicit or derived `hreflang`; verify authored case survives. RED: export/links are absent. | Real browser and assistive technology: distinguish label pronunciation from the linked resource's language. Use an English-language label with a different target tag, without changing document `lang`. |
| LS-AC02 | Rerender through one, zero and two current markers; assert a single current link with hidden-from-AT check, no forced focus move, visible full names with/without decorative artwork, and correct fallback. Table-test each malformed/duplicate pair in §3, including duplicates that arise from derived tags or differ only in tag case. RED: no valid pair renders to exercise the conditional cue. | Valid markup survives without art and with missing image content; invalid data renders nothing; contrast and visible check (not color alone) measured in the browser, including forced colors. No defaults or locale inference. |
| LS-AC03 | Public `userEvent` test for Tab/Shift+Tab, Enter and click to same-document anchors; assert native event behavior, no extra controls/tab stops, no switch/selection ARIA, no synthetic state, route or storage. RED: no native anchors. | Real local browser fixture follows either link including current; modifier, middle-click and context menu remain native. Check accessibility tree and that locale state stays host-owned. |
| LS-AC04 | Compose `TopBarEnd` with #390 public config; when opened require the group outside the named nav after links, no `TopBarUserMenu` placement and matching href/language markup. RED: required group missing. | Actual shipped CSS at measured container widths 899, 900 and 901px with a different viewport width; check one mounted/reachable group, compact closed/open/dismiss, focus restore and no duplicate tab stops. Use the established #390 breakpoints and portal register path. |
| LS-AC05 | Table-test standalone, static group and opened collapsible row anchors, each with neither, `lang` only, `hrefLang` only, and both. RED: supplied attributes are absent on the link. | With and without metadata, callbacks receive the original entry and existing cancellable event once; current page, disclosure, omitted attrs, root `lang`, unrelated rows and recipes persist. Compare normalized public SSR markup and disclosure/click behavior with the base for entries without metadata, in system temp. |
| LS-AC06 | Run emitted CSS and public layout cases for root placement merge, token well inset and label width/wrap; assert protected props cannot replace the group name/role or inject focus/appearance. RED: owned group/recipe absent. | Measure actual ≥44 × 44 CSS-px hit rectangles at 320/390px on coarse pointer with and without artwork, fine-pointer wide-bar fit and clearance, RTL and long-label wrapping, visible focus distinct from current in forced colors, reduced motion and 200%/400% zoom. Check both register surroundings and the sheet portal scope, not story-only paint. |
| LS-AC07 | Public entry-point/type cases for required readonly pair and required fields, native passthrough restrictions and absent ref/`asChild`; require real Docs/Controls rows and CSS from static production CVA. RED: public molecule absent. | Zero owned metadata diagnostics and correct Controls; native emitted CSS and typed/client/SSR fixtures in React 18.3.1 and 19.3.0 without a consumer Tailwind compiler, alongside existing NavList consumers. |

## 5. Stories, registry and catalog

`Molecules/LanguageSwitcher` uses typed `Meta`/`StoryObj` from `@storybook/react-vite` and `autodocs`. `Bilingual` supplies only the required args and a host-marked current option; `DistinctLabelAndTargetLanguage` explains actual spoken vs target language; `TextOnly` proves labels and current cue do not depend on art; `InTopBar` uses the same pair in wide End and the open compact sheet. Illustrative art can be a noninteractive existing system glyph; no product flag is added. Add `LocalizedDestinations` to NavList stories for independent language fields in ungrouped and grouped rows, keeping existing examples. Use English JSDoc, no manual `argTypes`, `play` or fabricated locale events. Verify real docgen and installed Controls plus the browser: `label` text, `items`/artwork use `@control false` and concrete `@controlReason` annotations pointing to examples, exposed scalar data documented, no default args for optional fields or fixed metadata for the derived target language.

Add a molecule row for `@egdev/ui`: native link behavior (no Radix selection/navigation primitive), with Chip, Cluster (internal Slot), Surface and a decorative Icon check. Record v0.1's language attributes, host-owned current indication and #390 placement; amend the existing NavList row only for optional native metadata. Preserve `TopBar`, `MobileMenu`, Chip and existing catalog rows. Generate `docs/CATALOGO.md` and `docs/catalog.json` from `scripts/catalog_data.py`.

## 6. Planned verification commands

None run for this draft. Only after authorization, run in the foreground, one at a time from the root, starting with the focused check for the slice in progress; type/metadata RED may precede the corresponding runtime change. Regenerate only the named outputs after source changes.

```sh
pnpm exec vitest run packages/ui/src/molecules/nav-list/NavList.test.tsx --maxWorkers=2 --no-cache --configLoader runner
pnpm exec vitest run packages/ui/src/molecules/language-switcher/LanguageSwitcher.test.tsx packages/ui/src/organisms/top-bar/TopBar.test.tsx --maxWorkers=2 --no-cache --configLoader runner
pnpm typecheck
pnpm exec vitest run packages/ui/src/lib/nav-list-docgen.test.ts packages/ui/src/lib/storybook-docgen.test.ts packages/ui/src/lib/storybook-controls.test.ts packages/ui/src/lib/storybook-css.test.ts --maxWorkers=2 --no-cache --configLoader runner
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
pnpm test:package-consumption
pnpm storybook-build
git diff --check
git status --short
```

Run the packed harness only with separate install/cache authorization. Record both React versions, built CSS declarations and no-Tailwind client and SSR results; note any unavailable matrix rather than counting a skip. Use system-temp scratch for consumer/differential fixtures. Confirm no generated cache or unexpected tracked change.

## 7. Risks, commit slices and owner verification

- **Risk item 3 — shared NavList entry contract.** Keep the additive fields in their own slice; independent verification checks every row host and unchanged default attributes, current styling, callbacks and Radix disclosure. Neither Chip, TopBar nor NavList paint changes are approved. No other high-risk token/dependency, legacy, release or distribution changes are planned.
- **Focus, wrapping and hot targets.** Chip defaults to an inline pill; verify long labels wrap in the owned part, focus rings do not clip, and the active check is still distinct from keyboard focus in forced colors. Do not change Chip's appearance to make the integration pass. A portal register mismatch or inability to fit agreed labels/targets with the approved composition is a verification finding, not authorization to repair shared recipes.
- **Shared outputs and owner content.** Coordinate registry/hash, generated files and package harness pins with adjacent issues. Website flags and localization/route data remain consumer-owned; missing assets do not justify package defaults or invented flags.

| Proposed slice (future, within one #391 PR) | Contents | Authored changed lines |
| --- | --- | ---: |
| `feat(ui): forward native language metadata through NavList` | Fields, shared mapping, public/metadata preservation, localized example and affected published docs | ~135 |
| `feat(ui): compose the LanguageSwitcher molecule` | Six roles, named exports, public validation/interaction tests and metadata/registry/artifact/catalog integration | ~350 |
| `test(ui): verify LanguageSwitcher in TopBar and packed consumers` | TopBar story and integration, CSS/packed fixtures, changelogs and evidence | ~160 |

Estimate: **~645 authored changed lines**, plus generated files. Keep each slice green and near or under 400 authored lines; regenerate shared outputs, rather than hand-merging them. No failing RED commit or terminal Git action is authorized here.

**Owner verification after implementation, before the issue PR:** After separate authorization for `pnpm storybook` and browser/AT access, walk `Bilingual`, `TextOnly`, `DistinctLabelAndTargetLanguage`, `InTopBar`, and NavList `LocalizedDestinations`. Show real link destinations/language markup, current cue, native keyboard behavior, compact focus return, and actual Controls. Before comparing VIS-01 (1280px wide End) and VIS-02 (390px open sheet), confirm the owner-supplied artwork and source/version, exact args, viewport height, DPR, fonts/preferences, and crop. Follow the [capture guide](../../../design/README.md) for separately authorized Playwright captures and scoped adoption of visual hashes. Observed captures do not replace design references; visual conformity is **Not evaluated**. Record the owner's Storybook decision separately from plan approval; no GitHub or consumer write follows automatically.
