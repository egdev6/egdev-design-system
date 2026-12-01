# Component contract — LanguageSwitcher

- Version: 0.1
- Status: Approved by the owner on 2026-11-30 with the recommended options (odd/tasks/website-backlog-v2.md, L7). Implementation plan pending separate approval.
- **Approval / recovery:** Pending for the cataloging decision, this exact spec at `docs/components/language-switcher/v0.1/spec.md` and any adopted visuals. None authorizes an implementation plan or code.
- **Current situation / pending decisions:** [#391's scope revision](https://github.com/egdev6/egdev-design-system/issues/391#issuecomment-6996416459) is the baseline: a composed locale-link molecule in the existing `TopBarEnd`, with link language metadata. The original lack of an End slot is solved. The later [website flags note](https://github.com/egdev6/egdev-design-system/issues/391#issuecomment-7275346430) informs the visual proposal, not approval of a boolean Switch or of this API. Compact placement depends on #390; see §7.
- **Snapshot identity:** `version: 0.1`; `contentSHA256: a846c7f7afecb78a67fcba9763c063edc522ca496743fb9568ddb5c7f0a92264`; `visualHashes: VIS-01 → Pending, VIS-02 → Pending`; `approvalReference: Pending`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/391`; `latestPublishedComment: Pending for v0.1`. The scope-revision comment is input, not this snapshot.
- **Hash definition:** SHA-256 of the UTF-8 payload from `## 1. Purpose and scope` through EOF, including its final LF. Metadata above the heading is excluded. Exact-snapshot approval must identify the version, digest and any adopted visual hashes.

## 1. Purpose and scope

Expose a reusable way to navigate between two localized destinations. Inputs are the consumer's labels, language tags, URLs, current locale and optional artwork; no locale lists, domain copy, flag assets, country-to-language mappings or defaults. This is navigation, not an on/off preference, an in-place translation engine or a router. No URL generation, storage, locale detection, SEO `<link rel="alternate">` generation or document-language mutation. Add language attributes to `NavListLink` where that separate entry type is rendered; do not put locale choices in the primary navigation just to reuse NavList.

### Cataloging decision draft — pending owner approval

- **Proposed name / level / destination:** `LanguageSwitcher`, a composed **molecule** in `@egdev/ui`, proposed source `packages/ui/src/molecules/language-switcher/`. It coordinates a named set of peer links, consistent language metadata and one host-designated current locale. It is not a single boolean control and does not own a header region. The [web-consumer amendment](../../../CATALOGACION.md#web-consumer-amendment-approved-2026-11-02) permits a generic web building block without domain data for a single web consumer.
- **Radix base:** none for locale selection. Real anchors provide navigation and keyboard behavior; use link-mode `Chip`, native grouping, `Cluster` and `Surface`. `Cluster` uses the already declared `@radix-ui/react-slot` for the internal native list composition; no Radix switching/menu behavior or new package.

| Route checked | Evidence and conclusion |
| --- | --- |
| Reuse as-is | [Public barrel](../../../../packages/ui/src/index.ts) exports `TopBarEnd`, `Cluster`, `Link`, `Chip`, `Surface`, `Switch` and `NavList`, not `LanguageSwitcher`. The issue describes the website's existing Cluster + Link recipe. [Link](../../../../packages/ui/src/atoms/link/) already passes native `lang`, `hrefLang`, `aria-current` and supports `arrow={false}`; it still supplies only one link with its own text-link treatment, not the named set, active cue or flag layout. [Chip](../../../../packages/ui/src/atoms/chip/) `mode="link"` accepts native attributes, a decorative leading `icon` and current-link styling; reuse it for each item, not as the whole control. |
| Variant | [Switch](../../../../packages/ui/src/atoms/switch/) is a Radix on/off button with `checked`/`onCheckedChange`. Giving it alternate URLs changes semantics, not appearance. Tabs, form selection and menu patterns do not replace two directly navigable anchors. A new Link or Chip variant would not coordinate the set. |
| Compose (recommended) | [Cluster](../../../../packages/ui/src/primitives/stack/) lays out the two links and [Surface](../../../../packages/ui/src/primitives/surface/) supplies their shared well. Add a thin, data-driven public molecule instead of standardizing product routes, flags or the old utility-slot workaround. `TopBarEnd` is a placement, not part of the molecule. |
| Extract / new | No design-system React switcher to extract; no new interaction primitive is needed. No changes to existing Link, Chip, Switch or TopBar exports for the molecule itself. |

**Expected impact:** named `LanguageSwitcher`, `LanguageSwitcherProps` and `LanguageSwitcherItem` exports; one stable `eg-language-switcher` marker; dedicated tests and English autodocs/stories plus the bounded NavList language-attribute addition in §3. The only intended consumer migration is explicit adoption of the new molecule after release and verification. The [catalog](../../../CATALOGO.md) remains unchanged at draft time.

## 2. Anatomy and composition

| Part | Element / owner | Content |
| --- | --- | --- |
| Group | Surface-backed native `div` with `role="group"` and `aria-label` | One `eg-language-switcher` root. Name supplied by `label`; no extra nav landmark. |
| List and items | `Cluster asChild` onto one native `ul` with two `li` elements | Input order; wrap when necessary without DOM reordering. |
| Destination | `Chip mode="link"`, a native `a` | Real `href`, visible locale name tagged with `lang`, `hreflang` metadata and optional `aria-current="true"`. No forced new context. |
| Decoration | Chip's existing leading icon slot, and a separate decorative system check in the current label | Supplied noninteractive flag or other decorative icon. Keep the full visible name with or without artwork; never render a flag as the sole identifier. |

**Composition with TopBar:** put the molecule in `TopBarEnd`, never `TopBarUserMenu`. [TopBar v0.3](../../top-bar/v0.3/spec-amendment.md#2-anatomy-and-composition) already owns that slot. Under the [proposed #390 amendment](../../top-bar/v0.4/spec.md), recommend `mobileNavigation.endPlacement="sheet"`: same End inline when wide and once inside the open compact sheet after and outside its destination nav. Closed sheet → reach the options by opening the localized site menu; no second always-focusable or mounted copy. If the owner keeps End inline, verify one in-bar control beside the #390 trigger at compact and wide widths. The component itself does not query widths, detect TopBar, open/close the sheet, or move focus on placement change. Retain existing markers of composed pieces; no public part selectors, extra ref, children composition point or `asChild` on LanguageSwitcher.

## 3. Public API

| Prop / item field | Type | Required | Default or rule | Description |
| --- | --- | --- | --- | --- |
| `LanguageSwitcherProps.label` | `string` | Yes | Non-blank; no default | Localized accessible name of the group, e.g. “Language”. |
| `LanguageSwitcherProps.items` | `readonly [LanguageSwitcherItem, LanguageSwitcherItem]` | Yes | Two entries; no invented locale or initial value | Ordered pair of destinations. Host owns real links and the current marker. |
| `LanguageSwitcherItem.href` | `string` | Yes | No default | Trusted native URL to the correct localized destination; consumer owns alternate-page mapping. |
| `LanguageSwitcherItem.label` | `string` | Yes | Non-blank; no default | Full visible link name and accessible name. |
| `LanguageSwitcherItem.lang` | `string` | Yes | Well-formed BCP 47 tag | Language of the displayed label as authored, forwarded to its anchor for pronunciation. |
| `LanguageSwitcherItem.hrefLang` | `string` | No | When omitted, use this item's `lang` | Language of the linked resource, exposed as native `hreflang`. Supply explicitly when distinct from the label language. |
| `LanguageSwitcherItem.icon` | `ReactNode` | No | Absent means no artwork | Decorative leading flag or glyph. Supply a noninteractive node, not a link, button, or sole source of the name. |
| `LanguageSwitcherItem['aria-current']` | `'true'` | No | Mark at most one | Mark the locale in use, not TopBar's current page. No automatic match against a route or locale. |

**NavList companion delta.** `NavListLink` adds `Pick<ComponentPropsWithoutRef<'a'>, 'lang' | 'hrefLang'>`: both optional, no defaults. As written, each present field reaches **that entry's native anchor** (`lang` / `hreflang`), for standalone rows and rows in static and collapsible groups. Omitted values emit no new attribute; supplying one does not infer the other, move language metadata to the nav root or change existing root attributes. Existing `NavListLink['aria-current']`, callbacks with the original entry, row paint, groups, layout and exports are unchanged. Checked [`NavListLink` and the shared link model](../../../../packages/ui/src/molecules/nav-list/): `types.ts` lacks these data fields and `useNavList.ts` does not forward them. This is not a NavList density or locale-selection change.

**Prop conventions.** Consulted the [registry](../../../../skills/_shared/prop-naming.json), [generated view](../../../prop-naming.md) and [workflow](../../../../skills/_shared/component-contract.md#prop-naming-registry) by meaning, name and aliases. Reuse `accessible-name` → `label: string` (group and named link), `collection-items` → `items: readonly [LanguageSwitcherItem, LanguageSwitcherItem]`, `leading-icon` → `icon?: ReactNode` (decorative and leading only). `options` / `choice-options`, form/selection value conventions and the `active-row` ID do not describe current locale navigation; use native `aria-current`. `href`, `lang`, `hrefLang` and `aria-current` use native anchor spellings/semantics (including on the data types); the default for `hrefLang` is component-specific behavior, not a new naming convention. No new semantic IDs, aliases or exceptions proposed.

Reviewed baseline sources (not proposed-usage revisions): `packages/ui/src/atoms/chip/types.ts` / `ChipLinkProps`, `ChipCommonProps` / `sha256:2d1761c43c7b41321eef22652246e5d0e9bc463bc9f4a97e853556be22ebf790`; `packages/ui/src/atoms/link/types.ts` / `LinkProps` / `sha256:38f79b26ada7091484423cec50726c9094c1321c51938dedbe6bcd8524ffffc9`; `packages/ui/src/molecules/nav-list/types.ts` / `NavListProps`, `NavListLink` / `sha256:fe91e935beaa07a39f43cea29b4b1211bfe6c3196ed7c3dad6a0d263c5cd91b3`. Add reviewed usages with actual exported symbols and whole-file hashes only after authorized implementation; no registry edit or convention approval in this draft.

**Native props / state / compatibility:** in addition to the own props, allow native `ComponentPropsWithoutRef<'div'>` on the group except `children`, `role`, `aria-label`, `aria-labelledby`, `tabIndex`, `style`, `contentEditable` and `dangerouslySetInnerHTML`. Do not let passthrough replace the owned group semantics. `className` is root layout only. Item attributes are only the declared fields, not a bag of props. No refs, public `asChild`, form state, value/defaultValue, `onChange`, `onNavigate` or synthetic navigation event. The host updates the data to reflect the document/route; there is no uncontrolled selection. Preserve all existing exports and native NavList behavior; packed React 18.3.1/19.3.0 checks are pending.

## 4. Behavior

| Input / action | Expected result | Emitted event |
| --- | --- | --- |
| Valid named pair | Render two native links in supplied order. Use `hrefLang ?? lang` as each target tag; pass both language attributes without rewriting them. The supplied label is never translated or replaced by a flag. | None |
| Exactly one current marker; host updates it | Only the marked link gets `aria-current="true"` and a check cue. Rerender without locally changing route or focus. | None |
| No current marker or conflicting current markers | Render the valid destinations unmarked, not two current links or an inferred default. Multiple markers are a consumer error. | None |
| Missing/blank name, wrong item count, missing/blank required fields, supplied blank `hrefLang`, duplicate target tags or duplicate `href`s | Do not render an empty or ambiguous group. Compare target tags case-insensitively; keep authored values on valid anchors. No fallback locale and no broad tag/URL validation or network lookup. | None |
| Activate either link with click or Enter | Browser follows its URL normally, including the current link; no optimistic selection, JS redirect or focus reset. Preserve modifier, middle-click and context menu behavior. | Native anchor events only |
| Compact host sheet opens/closes | When configured for the sheet, End's reachability follows #390; locale choices do not add their own opener or focus trap. | None from this component |
| NavList entry with either or both language fields | Only those fields are added to that native anchor; original row selection, group disclosure and navigation continue. | Existing NavList events only |

Consumers provide non-blank strings, valid BCP 47 tags, distinct trusted URLs, labels short enough for the fixed header and exactly one current marker whenever the current locale is known. The molecule does not determine country, text direction, target availability, same-page translation or language negotiation. Omit it if only one valid destination exists. Untrusted URLs or interactive artwork are not an input contract.

## 5. Accessibility

- Use the named group, named native anchors and visible locale labels in both placements. `lang` describes the label's language; `hreflang` describes the destination. A check supplements color; the decorative flag and check do not contribute to spoken names. No `role="switch"`, `aria-checked`, `aria-selected`, menu roles or live announcements.
- Tab/Shift+Tab follow link order, Enter follows the focused anchor, and native context/link operations remain available. No custom Space/arrow handling. Initial focus, trapping, Escape and restore at compact widths come from #390's Dialog, not this molecule. For document navigation the app/browser owns destination focus and correct document `lang`.
- Keep non-clipped focus cues distinct from the current cue, including forced colors. On mobile both links have at least 44 × 44 CSS px usable targets; verify with loaded fonts and actual shipped CSS, including when flags are omitted or missing. Check zoom, wrapping, RTL, touch and language pronunciation with a real browser and assistive technology. No accessibility conformity is claimed.

## 6. Appearance

| Axis | Values / rule | Limits |
| --- | --- | --- |
| Treatment | One proposed paired-link treatment: a shared Material well with two Chip links, each labelled, current one visibly checked | Switch-like grouping, no sliding thumb or on/off visual state. No size or appearance prop. |
| Artwork | Optional leading decorative `icon` on each item; recommend consumer-supplied flags for the website | No DS artwork, flag lookup, flag-only affordance or color-only state. All labels remain visible. |
| Placement | Inline End in the wide bar; same group in sheet body when #390's End placement is selected | Layout difference belongs to TopBar, not a switcher variant. No viewport condition in the molecule. |

Compose the public Surface `well` with full token radius and `padding="none"`; use Cluster's token gap and a small token inset (`--space-1`) so touch targets and focus rings fit without clipping. Keep Chip's existing link/active/hover/focus and motion-safe recipes; no overriding its paint with `className`. Apply static token-backed CVA to owned layout and label/check parts, with the current cue from native `aria-current`, not mirrored state classes. Preserve Chip's coarse-pointer `--space-14` minimum height and reserve a label box using that size token as a usable width floor. Allow labels to wrap without truncation in the sheet; verify that the agreed short labels fit the fixed TopBar and stay within its clearance on coarse and fine pointers. No dynamic geometry, inline paint, new token or dependency. Root `className` supports outer placement (margin, alignment, flex/grid placement) composed through `cn()`, only for recognized layout conflicts; no part override or universal precedence. Follow the [register decision](../../../DECISIONES.md#web-and-app-registers-30-november-2026): use host semantic tokens and fonts, do not force app Grafito/×0.8 onto the website's black/full-scale register, and verify placement inside the portal's register scope.

**No stylesheet.** Six files if implemented: `types.ts` (public props/static CVA), `useLanguageSwitcher.ts` (valid pair and anchor/ARIA/class derivation), `LanguageSwitcher.tsx` (composition), `LanguageSwitcher.test.tsx` (behavior), `LanguageSwitcher.stories.tsx` (English examples/autodocs), `index.ts` (exports). No extra internal module. `label` uses a text control, structured `items` and artwork use `@control false` with a concrete composition-story reason; no invented default args or manual `argTypes`. The companion NavList delta uses the existing hook and shared LinkRow path, not a second renderer.

### Expected-design visual reference

| Visual ID | Real image / scenario | Source and version | Status |
| --- | --- | --- | --- |
| VIS-01 | Pending — two language links with flags and one current cue in wide `TopBarEnd` at 1280px | Expected-design preview/version pending | Proposed scenario; no approval |
| VIS-02 | Pending — same pair below the destination list in the open compact site sheet at 390px | Expected-design preview/version and approved #390 mobile placement pending | Proposed scenario; no approval |

Propose component-zone crops of both in the website dark register with stable fonts; agree height, DPR, browser/version, motion/transparency settings and the exact data/story state before capture. No real expected-design source was authorized for this draft. Per [capture guide](../../../design/README.md), agree on read-only source/hosting and Playwright MCP access, capture and inspect real component-zone PNGs, record date/tool/conditions/source version and SHA-256 in `capture.json` and this snapshot, and obtain scoped owner adoption. No placeholder images or visual proof inferred from the current website workaround. **Visual conformity: Not evaluated.**

## 7. Acceptance criteria

| ID | Observable promise | Planned check | Planned story / visual check | Observed evidence |
| --- | --- | --- | --- | --- |
| LS-AC01 | Public named pair with exact link order, visible/accessibly named labels, `href`, `lang`, and derived or explicit `hreflang` on each anchor. | `LanguageSwitcher.test.tsx` role/name and anchor attribute checks; example with English label text and a destination in another language. Real assistive-technology pronunciation check. | `Bilingual`, `DistinctLabelAndTargetLanguage`, VIS-01 | Pending |
| LS-AC02 | Host marker yields a single current link and visible check; rerender, zero/conflicting current, absent artwork and invalid/duplicate pair obey §4. | Public behavior and native attribute tests; computed visibility, contrast and forced colors; noninteractive/no artwork scenario. | `Bilingual`, `TextOnly`, VIS-01/02 | Pending |
| LS-AC03 | Click, modifiers, middle-click, context menu and Tab/Enter behave like ordinary links; no hidden buttons, selected toggle, storage or client routing. | DOM user-event and real-browser native navigation tests, keyboard focus order and accessibility tree. | `Bilingual`; native link operations not shown by a capture | Pending |
| LS-AC04 | Only one group is reachable in the wide bar or open compact sheet; no locale links in `TopBarUserMenu` or the primary nav. | #390 integration with actual shipped CSS, 899/900/901px container widths and compact sheet closed/open/dismiss. Verify single group, focus return and same href/language markup. | `InTopBar`, VIS-01/02 | Pending; #390 mobile contract |
| LS-AC05 | New NavList fields work on top-level and grouped links without defaults or changes to clicks, current state, disclosure or other rows. | `NavList.test.tsx` top-level, static-group and opened-collapsible cases; absent/one/both attrs; public type and navigation regressions. | NavList localized destinations; no new appearance reference needed | Pending |
| LS-AC06 | Well, current cue, wrapping and focus remain readable in both registers; touch targets ≥44px and no unsupported layout override. | Real browser with shipped CSS at 320/390px, long labels, RTL, coarse pointer, 200%/400% zoom, reduced motion and forced colors; check actual hit rectangles and focus outline. | `InTopBar`, `TextOnly`, VIS-01/02 | Pending |
| LS-AC07 | Additive exports and docs reflect real API; no new dependency or stylesheet, builds without consumer Tailwind. | Verify barrel/types, static CSS emission, packed React 18.3.1/19.3.0, real docgen/Controls and owner Storybook review. | `Bilingual` autodocs and `InTopBar` | Pending |

### Owner decisions and spec closure

- **LS-D1 — Catalog and API.** Recommend approving the `LanguageSwitcher` composed molecule and bilingual pair with native links, host-owned `aria-current="true"`, and the additive NavList language fields. Alternative: retain the existing product composition and defer a shared export; the NavList metadata would still need explicit approval. A literal boolean Switch or support for more than two locales would reopen cataloging/scope, not silently change the role or tier.
- **LS-D2 — Resolve the flags request.** Recommend the paired-link finish with visible locale names and optional decorative `icon` slots used for owner-supplied flags in the website. Alternative: keep text-only navigation for the site (explicitly superseding the flags note); neither choice permits country inference or replacing the labels. Agree expected artwork/finish and capture conditions before adopting the visuals.
- **LS-D3 — Mobile placement.** Recommend the shared #390 TB-D3 choice, End in the sheet when opted in. Alternative: keep End inline in the fixed compact header only if the supported labels and controls fit in the real shipped-CSS fixture. Do not approve a mobile guarantee before #390's contract resolves.
- **Closure:** approve cataloging first, then the exact spec/visual scope and any applicable naming usages; choose real visual references before adoption (recommended), or approve text only with visual conformity pending. Obtain a separate implementation plan approval and owner Storybook verification before a PR. No code, tokens, dependencies, registry, catalog, assets or GitHub writes are authorized by this draft.
