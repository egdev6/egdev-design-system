# #708 — Stacking layer scale: `z-index` tokens and a DS053 `z-index` class

Status: Draft for owner approval, docs only ([`odd/tasks/followups-708-711.md`](../../../odd/tasks/followups-708-711.md) S2, T2). It authorizes no token, code, test, release or GitHub change. A new token family needs the owner's confirmation (`AGENTS.md`, token rules); implementation (T5) starts after the owner answers the [decisions](#owner-decisions).

[Issue #708](https://github.com/egdev6/egdev-design-system/issues/708), follow-up of [#703](703-doctor-hand-written-values.md) decision D3 (owner approval "Aprobar, sin z-index por ahora", [`odd/tasks/tooling-702-705.md`](../../../odd/tasks/tooling-702-705.md) L3) · contracts it extends: DS053 in the [CLI manual §8](../../distribution/egdev-ds-cli.md#8-doctor-checks), the token rules of [`AGENTS.md`](../../../AGENTS.md) and [Material](../../MATERIAL.md). Evidence tags: **[E]** observed in a cited file, in the built `packages/ui/dist/styles.css` of `@egdev/ui` 0.23.1 or in a read-only search of an app; **[I]** proposal or inference, not reproduced in a browser.

## Proposal in short

- **Nine layers** in `@egdev/tokens`: `base` 0, `raised` 10, `sticky` 100, `fixed` 200, `skip-link` 300, `modal` 400, `popover` 500, `toast` 600, `tooltip` 700. One declaration per layer in `@theme static`, named `--z-index-<layer>` after Tailwind's own `z` namespace, yields the custom property and the `z-<layer>` utility. No short `--z-*` alias. Layers are ordinal and register-independent: no `:root[data-eg-register=…]` block touches them and the ×0.8 scale does not apply.
- **The local band is not a layer.** `0` to `9` and any negative integer are stacking inside a context a component or app owns. Layers start at 10, so every layer paints above every local value in the root stacking context.
- **Stage 1** moves the nine components that already resolve a z-index onto the scale in one change: TopBar, SectionNav, the WebTemplate skip row, the Table sticky header, CommandPalette and four `z-10` lifts. The order among named layers does not change. Absolute values do (10 becomes 200), and ties with the fixed chrome now resolve in the chrome's favor.
- **Stage 2**, a separate decision, gives the seven floating components a layer. They resolve `auto` today and each has a recorded decision not to set a z-index ("consumer owns stacking" or "no z-index utility"), so Stage 2 reverses a contract and needs one amendment per component.
- **DS053 gains a `z-index` class.** A positive integer literal of 10 or more outside `var()` warns; `auto`, `0` to `9`, negatives and anything inside `var()` pass. The expected fleet result is **0 findings**: the fleet's values run from `-1` to `6`, and a threshold of 2 would flag two local values.
- Release, parent-owned: `@egdev/tokens`, `@egdev/ui`, `@egdev/system` and `@egdev/cli` take a minor bump, `@egdev/mcp` a patch. The names and values above are new tokens and wait for the owner's confirmation.

## Evidence

### There is no stacking token, and Tailwind reads `--z-index-*` [E]

- `packages/tokens/src/theme.css` has no `z-index`, `--z-` or `--layer`. The grep `grep -rnE "z-\[|z-[0-9]+|z-index|zIndex" packages/ui/src packages/tokens/src` returns 49 matches and none is under `packages/tokens`.
- Tailwind 4.3.3 defines the utility as `z` with `themeKeys: ["--z-index"]`, bare positive integers, negative values and `auto` (`tailwindcss@4.3.3` `dist/lib.js`, read, not compiled). A theme variable `--z-index-modal` therefore produces `z-modal` as `z-index: var(--z-index-modal)`. The namespace cannot be reset to forbid bare integers, so `z-50` stays valid in apps.
- `tailwind-merge` 3.7.0 knows the `z` group as integers, `auto` and arbitrary values only (`dist/bundle-mjs.mjs:981`). `cn()` already extends it with the token typography sizes and a drift guard against `theme.css` (`packages/ui/src/lib/cn.ts`, `cn.test.ts`). A custom layer name is an unknown class: it never conflicts with `z-50` until `cn()` registers it.

### Every stacking value the DS ships [E]

The grep above returns 49 matches: 19 in `legacy/bundle.css`, 13 in ten production `types.ts` files (11 class declarations, one `@classNameAllows z-index` JSDoc line and one comment), 5 in stories and 12 in tests. One more production value does not match that pattern: the `z-auto` reset at `atoms/photo-frame/types.ts:174`. The built `packages/ui/dist/styles.css` has 27 `z-index` declarations: the 19 legacy ones and 8 utility rules (`z-10`, `z-auto`, `before:z-10`, `focus-within:z-20`, `*:focus-visible:z-10`, two `before:-z-10` and the TopBar sheet's `:has( > …)` rule at 50).

- **The resolved app-level values are 10, 20, 50 and 80.** TopBar and SectionNav resolve 10, the focused skip row 20 and the TopBar sheet's overlay 50. The **80 is in no `types.ts`**: `paletteOverlay` (`molecules/command-palette/types.ts:63`) only emits the `eg-palette` marker, and the legacy rule `.eg-palette { position: fixed; inset: 0; z-index: 80 }` in `@layer components` is its only source (`dist/styles.css:2202-2205`).
- **Most legacy values under React markers are already neutralized.** `.eg-topbar` (10) equals its utility. `.eg-section-nav` (9) loses to `z-10` because `@layer utilities` is last. `.eg-photo__cap` (2) loses to `z-auto` and `z-10`. `.eg-photo::after` (1) and `.eg-closing::before` (-1) are disabled by `content-none`. Thirteen legacy declarations belong to classes no exported component emits: `.eg-user-menu__list` (20), `.eg-lab__*`, `.eg-live-band__*`, `.eg-ambient__*`, `.eg-home__*`, `.eg-section--show` and `--grafito` `::before`, and `.eg-article-feature__cover > .eg-tag`.
- **Seven exported floating components declare no z-index.** Dialog and AlertDialog (viewport overlay, `fixed`), Popover, Menu, Select, Toast (viewport, `fixed`) and Tooltip render through Radix portals into `document.body` and resolve `auto` (`@radix-ui/react-portal` 1.2.0 mounts into `globalThis.document.body`). Radix Popper copies the content element's computed `z-index` onto its fixed wrapper (`@radix-ui/react-popper` 1.4.0, `contentZIndex`), so a layer class belongs on the content element.
- **The TopBar patched its own sheet.** `topBarSheetVariants` (`organisms/top-bar/types.ts:179`) lifts the Dialog overlay, the sheet's direct parent, to 50 with `[:has(>_&)]:z-50`. The [TopBar v0.4 record](../../components/top-bar/v0.4/implementation-evidence.md) says the class targets "its direct portal parent without using Dialog markers as styling selectors or changing shared Dialog CSS".
- **The TopBar's `className` may set stacking** (`@classNameAllows z-index`, `top-bar/types.ts:34`), and `TopBar.test.tsx:1191-1196` pins that a caller's `z-50` lands on the root.
- **[I] The same gap applies to every other viewport Dialog on a page with the TopBar.** A positive z-index paints after every `auto` positioned element in the same stacking context, whatever the DOM order. The TopBar (`fixed`, 10) then paints over a plain Dialog overlay (`fixed`, `auto`), and over Popover, Menu, Select, Tooltip and Toast where they overlap. The default Toast placement (`bottom-end`) shares a corner with the SectionNav dock (`fixed`, 10). The browser gate in the [tests](#tests-t5-test-first) checks it.
- **[I] DS-internal `z-10` lifts tie with the fixed chrome.** TopBar and SectionNav resolve 10, and so do the Table sticky header, the Panel accent edge (`before:z-10`; the Panel root is `relative` without a z-index, so it adds no stacking context) and the ButtonGroup focus lift. A tie is settled by DOM order, and the later element paints on top.

### What the apps do today [E]

Read-only search of `src` in each app on 2026-12-05: CSS `z-index`, Tailwind `z-*` utilities and `zIndex` in TS and JS, with build output and dependencies excluded. All four apps configure `sourceDirectory: src` and `themeDirectory: src/theme/` (`egdev-ds.json`).

| App | CSS `z-index` declarations | Values | Tailwind `z-*` or `zIndex` in TS | Floating DS components in JSX |
| --- | --- | --- | --- | --- |
| Nexo `apps/hub` | 4, all outside `src/theme/` | `1`, `1`, `2`, `-1` | 0 | Dialog 2, AlertDialog 2 |
| Quorb | 7, six of them in `src/theme/theme.css` | `3`, `2`, `1`, `2`, `5`, `6`, `-1` | 0 | Select 3 |
| Recado | 0 | none | 0 | Dialog 3, AlertDialog 3, Select 8 |
| egdev-website | 0 | none | 4 in production (`z-0`, `z-[1]`, `z-0`, `z-[2]`) and 8 in tests | Dialog 2, CommandPalette 1, TopBar 1, SectionNav 1 |

- No value of 10 or more exists in any app, and no app uses `style={{ zIndex }}`. In the scanned sources no app raises a DS surface with a z-index.
- Two uses differ in kind from local stacking. Quorb's `.q-drawer-scrim` (`fixed`, 5) and `.q-drawer` (`fixed`, 6) are an app-level modal drawer written as local numbers. The website's `z-0`, `z-[1]` and `z-[2]` (`src/effects/home-template/types.ts`) are its scene: fixed ambient, vignette and isotipo backdrops under a `relative` content layer, all below the TopBar.
- Quorb renders `<Select>` in its settings screens (`settings/language.tsx`, `settings/providers/accounts.tsx`). Whether one opens inside the drawer was not established, so the drawer is not cited as a reproduced bug.
- The website is the one app that combines TopBar, SectionNav, CommandPalette and Dialog, so it is the app Stage 2 is for.

### Recorded decisions that limit the scale [E]

| Component | Recorded statement | Source |
| --- | --- | --- |
| Dialog | "No z-index token: consumer owns stacking above positioned stacks; nested dialogs and subtree-scoped themes are out of scope." | [`dialog/v0.1/implementation-plan.md:53`](../../components/dialog/v0.1/implementation-plan.md) |
| AlertDialog | v0.1: "No z-index token or stacking guarantee; consumer owns stacking, and nested dialogs are out of scope." v0.2 recommended a same-host guarantee and listed "(B) design a broader overlay-layer policy and separately approve its inputs/tokens"; it says to stop for a scoped decision rather than "add a token or silently change all Dialog defaults" | [`alert-dialog/v0.1/implementation-plan.md:53`](../../components/alert-dialog/v0.1/implementation-plan.md), [`v0.2/container-and-pending-amendment.md:82,149`](../../components/alert-dialog/v0.2/container-and-pending-amendment.md) |
| Popover | D13: "No new stacking claim." | [`popover/v0.1/implementation.md:41`](../../components/popover/v0.1/implementation.md) |
| Toast | D12, D13: "No z-index utility, stylesheet or inline appearance." The v0.2 proposal repeats "no z-index utilities" | [`toast/v0.1/implementation.md:23`](../../components/toast/v0.1/implementation.md), [`v0.2/api-visual-proposal.md:115`](../../components/toast/v0.2/api-visual-proposal.md) |
| Tooltip | D12: "No z-index utility; the Radix portal appends to `document.body`." Pinned by `Tooltip.test.tsx:263` | [`tooltip/v0.1/implementation.md:24`](../../components/tooltip/v0.1/implementation.md) |
| Menu | D15 to D19: "no z-index utility" | [`menu/v0.1/implementation.md:30`](../../components/menu/v0.1/implementation.md) |
| Select | "No z-index or popup animation is introduced." | [`select/v0.1/implementation.md:37`](../../components/select/v0.1/implementation.md) |
| CommandPalette | "No new z-index utility: existing legacy `.eg-palette` z-index 80 remains while legacy CSS is loaded." This is the one Stage 1 component whose recorded decision Stage 1 reverses | [`command-palette/v0.1/implementation-plan.md:61`](../../components/command-palette/v0.1/implementation-plan.md) |
| Portal | "No focus, positioning, presence or z-index policy; Radix-specific components keep their own portals." | [`CATALOGO.md`](../../CATALOGO.md) (Portal row) |
| AppShell | D17: no containment, transform, filter, isolation or explicit z-index; the skip row is "never a z-index layer" | [`app-shell/v0.1/implementation-plan.md:114-115`](../../components/app-shell/v0.1/implementation-plan.md), [`v0.2/contract-recovery.md:37`](../../components/app-shell/v0.2/contract-recovery.md) |

Four components do own stacking by contract: TopBar (`className` may set it, [`top-bar/v0.2/spec.md:39`](../../components/top-bar/v0.2/spec.md)), the WebTemplate skip row ([`web-template/v0.4/spec.md:81`](../../components/web-template/v0.4/spec.md), WCAG 2.4.11), SectionNav ("explicitly own fixed placement, stacking", [`section-nav/v0.1/implementation-plan.md:71`](../../components/section-nav/v0.1/implementation-plan.md)) and ButtonGroup (D4, focus-visible `relative` and z-index 10, [`button-group/v0.1/implementation.md:18`](../../components/button-group/v0.1/implementation.md)). The component contract also says Tailwind defaults need an explicitly justified fallback ([contract, Estilos](../../../skills/_shared/component-contract.md#estilos-egdev)); today the DS writes bare `z-10`, `z-20` and `z-50`.

## The layer family

| Layer | Value | Utility | Role | DS users |
| --- | --- | --- | --- | --- |
| `--z-index-base` | 0 | `z-base` | The baseline: in-flow content, and the explicit reset of a lifted state such as `md:z-base` | none required |
| `--z-index-raised` | 10 | `z-raised` | Local lift above in-flow siblings: a focus ring over a neighbor, a caption over media, an accent edge | Stage 1: PhotoFrame, TipCard, Panel, ButtonGroup |
| `--z-index-sticky` | 100 | `z-sticky` | In-flow content pinned inside a scroll container: a sticky table header, a side rail | Stage 1: Table |
| `--z-index-fixed` | 200 | `z-fixed` | Fixed page chrome: a header, a dock, a rail or a bottom bar | Stage 1: TopBar, SectionNav |
| `--z-index-skip-link` | 300 | `z-skip-link` | A focused skip link, above the fixed chrome it must not be hidden by | Stage 1: WebTemplate skip row |
| `--z-index-modal` | 400 | `z-modal` | A modal surface with its scrim: dialogs, sheets, the command palette, an app drawer | Stage 1: TopBar sheet, CommandPalette. Stage 2: Dialog, AlertDialog |
| `--z-index-popover` | 500 | `z-popover` | An anchored floating surface. Above `modal` because Radix portals open it from inside one | Stage 2: Popover, Menu, Select |
| `--z-index-toast` | 600 | `z-toast` | Notifications: above anchored surfaces and modals, so a result is never hidden | Stage 2: Toast |
| `--z-index-tooltip` | 700 | `z-tooltip` | Transient hints: the highest layer | Stage 2: Tooltip |

The issue's example list (base, raised, sticky, overlay, modal, toast, tooltip) keeps five names. `overlay` is replaced by `modal` and `popover`: the DS already uses "overlay" for a Material paint recipe (`Surface tone='overlay'`, `--color-surface-overlay`, `--blur-overlay`) that TopBar glass, the Dialog sheet, Popover, Menu, Select and Tooltip all share, so one stacking layer with that name would span three roles ([Material](../../MATERIAL.md): paint follows the surface recipe, the layer follows the role). `fixed` and `skip-link` are added because the DS has components in those roles today. `fixed` and `sticky` mirror the CSS positions, so an author picks by the element's `position`.

### Rules of the scale

1. **Ordinal, unitless.** Only the order matters. The values are integers: not `px`, not tied to `--space-*` and not scaled by the ×0.8 global factor (#218).
2. **Gaps.** Layers above `raised` are 100 apart, which leaves 99 values for a future layer (a drawer, a banner, a spotlight). Adding one is a token addition with owner confirmation and never renumbers an existing layer.
3. **The local band.** `0` to `9` and negative integers are not layers. Layers start at 10, so each one paints above every local value in the root stacking context. Inside a context a component owns the local values never escape; the DS already uses `isolate` for that in Closing, SectionShell, the segmented Tabs triggers, the PreviewFrame canvas and the Pulso Carousel.
4. **Ties.** Equal layers stack in DOM order. Nested modals rely on it: a later AlertDialog paints above an open sheet in the same layer. One step inside a layer is `calc(var(--z-index-modal) + 1)`, up to 9.
5. **One stacking context.** A layer orders elements only inside the same stacking context. A positioned element with a z-index (the TopBar is one), a `transform`, a `filter`, `contain: paint` or `will-change: transform` traps its descendants. Body portals and `fixed` elements outside such ancestors share the root context.
6. **Register independence.** Stacking is structure, not paint. The Pulso block (`:root[data-eg-register="pulso"]`) overrides colors, type, space, radius and sizes; it never overrides a layer, and no `@media` or `@supports` block does either. A test enforces it.

### Declaration and exposure

The nine variables go in the existing `@theme static` block of `packages/tokens/src/theme.css`, with the file's `/* --name — description */` convention. No new `@theme` block, no `:root` entry and no `@theme inline static` alias:

```css
  /* --z-index-base — Stacking baseline: in-flow content and the explicit reset of a lifted state. */
  --z-index-base: 0;
  /* --z-index-raised — Local lift above in-flow siblings. The lowest layer: local values 1 to 9 and negatives stay below it. */
  --z-index-raised: 10;
  /* --z-index-sticky — Content pinned inside a scroll container: sticky table headers and side rails. */
  --z-index-sticky: 100;
  /* --z-index-fixed — Fixed page chrome: TopBar, SectionNav dock, an app's own header, rail or bottom bar. */
  --z-index-fixed: 200;
  /* --z-index-skip-link — A focused skip link, above the fixed chrome (WCAG 2.4.11). */
  --z-index-skip-link: 300;
  /* --z-index-modal — Modal surfaces and their scrim. Equal values stack in DOM order. */
  --z-index-modal: 400;
  /* --z-index-popover — Anchored floating surfaces. Above modal because they open from inside one. */
  --z-index-popover: 500;
  /* --z-index-toast — Notifications, above anchored surfaces and modals. */
  --z-index-toast: 600;
  /* --z-index-tooltip — Transient hints, the highest layer. */
  --z-index-tooltip: 700;
```

- **Custom property: `--z-index-<layer>` only.** This follows how every other Tailwind-namespace family is declared (`--radius-*`, `--shadow-*`, `--blur-*`, `--ease-*`, `--container-*`). The `--space-*` plus `--spacing-*` pair exists because `--space-*` predates the Tailwind binding. A short `--z-*` name cannot produce a utility, so it would be a second name per layer, 18 declarations instead of 9, and a drift risk.
- **Tailwind: yes.** The same declaration is the theme key, so `z-modal` compiles to `z-index: var(--z-index-modal)` ([E] source read; the first RED test compiles it). `static` makes the property always present for native CSS and for `var(--z-index-modal)` in app CSS. `--z-index-*: initial` is not used: bare integers keep working.
- **`cn()` registers the names.** The same pattern as the typography sizes, with a drift guard against `theme.css`:

```ts
const tokenStackingLayers = ['base', 'raised', 'sticky', 'fixed', 'skip-link', 'modal', 'popover', 'toast', 'tooltip'];
// extendTailwindMerge({ extend: { classGroups: { 'font-size': [{ text: tokenTypographySizes }], z: [{ z: tokenStackingLayers }] } } })
```

  Without it, `className="z-50"` on the TopBar would sit beside `z-fixed` and the cascade would decide, which breaks the documented `@classNameAllows z-index` contract. The arbitrary form `z-[var(--z-index-fixed)]` merges without registration, but gives no stable class name for a later class-string check.
- `-z-raised` compiles to `calc(var(--z-index-raised) * -1)`, which equals the DS's current `-z-10`. It is available and not required: the negative local `-z-10` uses stay as they are.

## Mapping of every current usage

### Stage 1: usages that already resolve a z-index (must move together)

| Component and source | Resolved today | Proposed layer | Resolved after | Behavior change risk |
| --- | --- | --- | --- | --- |
| TopBar root, `organisms/top-bar/types.ts:93` (legacy `.eg-topbar` is also 10) | 10, `fixed` | `fixed` (`z-fixed`) | 200 | Low. The order among named layers is unchanged. Ties with the `z-10` lifts and the sticky Table header now go to the TopBar. A hand-written app value from 11 to 199 meant to sit above it would sit below: none in the fleet |
| TopBar compact sheet overlay, `top-bar/types.ts:179` (`[:has(>_&)]:z-50`, lifts the Dialog overlay) | 50 | `modal` (`[:has(>_&)]:z-modal`) | 400 | None. Still above `fixed`. The rule is redundant once Stage 2 lands |
| SectionNav root, `organisms/section-nav/types.ts:88` (legacy `.eg-section-nav` 9, overridden) | 10, `fixed` | `fixed` | 200 | Low, as the TopBar. It stays tied with the TopBar, as today; the top edge and the bottom-right corner rarely overlap |
| WebTemplate skip row, `templates/web-template/types.ts:37` (`focus-within:z-20`) | 20 while focused | `skip-link` (`focus-within:z-skip-link`) | 300 | None. Above `fixed` and below `modal`, as today |
| Table sticky header, `molecules/table/types.ts:165` | 10, `sticky` | `sticky` (`z-sticky`) | 100 | Low. Today it ties with the TopBar and, later in the DOM, can paint over it [I]; after, it stays below. It moves above the `raised` lifts |
| CommandPalette overlay: legacy `.eg-palette` through `paletteOverlay`, no utility in `types.ts` | 80 | `modal` (add `z-modal` to `paletteOverlay`) | 400 | Low, but it must ship in the same change as the TopBar move: left at 80 it would fall below 200 and the TopBar would paint over the palette. It reverses the v0.1 plan's "No new z-index utility", so it needs the Stage 1 amendment. It ties with the sheet, and the later portal wins |
| PhotoFrame overlay caption, `atoms/photo-frame/types.ts:182` (the `z-auto` reset at `:174` stays) | 10 | `raised` | 10 | None for the value. The fixed chrome now paints above it |
| TipCard overlay caption, `molecules/tip-card/types.ts:129` | 10 | `raised` | 10 | As PhotoFrame |
| Panel accent edge, `molecules/panel/types.ts:123` (`before:z-10`) | 10 | `raised` | 10 | As PhotoFrame. Today the thin edge ties with the TopBar in the root context [I] |
| ButtonGroup attached focus lift, `molecules/button-group/types.ts:44` (`*:focus-visible:z-10`) | 10 | `raised` | 10 | As PhotoFrame. A keyboard-focused button scrolled under the TopBar now stays under it; the host's `scroll-padding-top` is the remedy, as for any fixed header ([R6](#risks)) |

### Stage 2: floating components (decision D8; they resolve `auto` today)

| Component and source | Resolved today | Proposed layer | Resolved after | Behavior change risk |
| --- | --- | --- | --- | --- |
| Dialog and AlertDialog viewport overlay, `dialogOverlayLayout` `scope: viewport` (`molecules/dialog/types.ts:143-146`; AlertDialog shares it through `dialogOverlayVariants`) | `auto`, `fixed` | `modal` | 400 | Medium-low. The overlay and scrim now cover app chrome up to 399, including the DS TopBar and SectionNav, which paint above it today [I]. Host-scoped (`container`, `absolute`) overlays keep `auto`: the host owns their order. Nested dialogs tie and stack by DOM order |
| Popover content, `popoverContentVariants` (`molecules/popover/types.ts:124`), including the SectionNav list | `auto` | `popover` | 500 | Low. A popover opened from inside a modal paints above it |
| Menu, `menuVariants` (`molecules/menu/types.ts:238`), submenus included | `auto` | `popover` | 500 | Low |
| Select content, `selectContentVariants` (`atoms/select/types.ts:87`) | `auto` | `popover` | 500 | Low |
| Toast viewport, `toastViewportVariants` (`molecules/toast/types.ts:206`) | `auto`, `fixed` | `toast` | 600 | Low. Now above the dock and the TopBar |
| Tooltip, `tooltipVariants` (`atoms/tooltip/types.ts:41`) | `auto` | `tooltip` | 700 | Low. `Tooltip.test.tsx:263`, which pins "no `z-`", changes |
| Portal primitive | none | none | none | The Portal stays policy-free; the layer comes from the content it hosts |

For the Popper-based four the layer class goes on the content element; Radix copies its computed `z-index` onto the fixed wrapper.

### Unchanged

| Source | Value | Why |
| --- | --- | --- |
| Tabs segmented indicator `before:-z-10` (`molecules/tabs/types.ts:228`), Carousel Pulso rail dim `before:-z-10` (`molecules/carousel/types.ts:231`) | -10 | Negative, inside `isolate` contexts: the local band |
| Stories: `Footer.stories.tsx:260` and `SectionShell.stories.tsx:115,134,143` (`-z-10`), `SectionShell.stories.tsx:171` (a host navigation `sticky top-0 z-10`) | stories only | Not shipped. The host-navigation fixture may read `z-sticky` for consistency |
| AppShell side and bottom sticky wrappers and its skip row | `auto` | D17: AppShell adds no explicit z-index |
| NotesBoard sticky side, Sidebar, Surface and every other component | none | No z-index declared |
| Legacy `legacy/bundle.css`, 19 declarations | 19 values | `AGENTS.md`: preserve legacy styles until parity and an approved migration. Six sit under markers React still emits: four are neutralized or overridden by utilities, `.eg-topbar` equals its utility and `.eg-palette` is the one live value, which Stage 1 overrides with a utility. Thirteen sit under classes no exported component emits |

**Which components must change.** Stage 1: nine components (TopBar, SectionNav, WebTemplate, Table, CommandPalette, PhotoFrame, TipCard, Panel, ButtonGroup) and `cn()`. Stage 2: seven (Dialog, AlertDialog, Popover, Menu, Select, Toast, Tooltip).

**Does resolved stacking stay identical?** Not in Stage 1, by design, and the differences are enumerable. Absolute values change: 10 becomes 200 for the TopBar and SectionNav, 20 becomes 300, 50 and 80 both become 400, the Table header 10 becomes 100. The four `z-10` lifts keep 10. The order among named layers is preserved: `fixed` below `skip-link` below `modal`. The only order changes are the ties with the fixed chrome, which now resolve in the chrome's favor, and the sheet and palette now tie. Keeping today's absolute values is not possible without keeping those ties and the 50 versus 80 split (see [Alternatives](#alternatives-considered)). Stage 2 changes stacking on purpose: `auto` becomes a positive layer.

## App guidance

1. **Pick the layer by role.** In CSS use `z-index: var(--z-index-modal)`; in a Tailwind app use `z-modal`. An app header, rail or bottom bar is `fixed`, a pinned in-flow header `sticky`, a drawer or side sheet with its scrim `modal`, an app menu or popup `popover`, an app notice `toast`, a hint `tooltip`.
2. **Local stacking stays small.** Inside a context you own (`isolation: isolate`, or `position: relative; z-index: 0`) use `1` to `9` or a negative value. Nexo's `quick-actions` (`1`, `2`) and the website's scene (`0`, `1`, `2`) are local and need no change.
3. **A step inside a layer** is `calc(var(--z-index-modal) + 1)`, up to 9. Equal layers stack by DOM order, so a scrim and its panel in the same layer need no offset.
4. **A layer the DS lacks.** Name it in `themeDirectory`, or in `@theme` for Tailwind v4, as `--z-index-app-<name>` between two DS layers, and use `var(--z-index-app-<name>)` elsewhere. DS053 does not read either place. When more than one app needs the layer, request it through the [consumer request flow](../../distribution/consumer-requests.md): a new DS layer is a token addition.
5. **Keep DS surfaces in the root stacking context.** Do not wrap the TopBar, the SectionNav or a portal target in an element with `transform`, `filter`, `perspective`, `contain: paint` or `will-change: transform`: it traps their z-index and turns `fixed` into relative. This is the limit AppShell already imposes on its own root.
6. **Third-party widgets** (maps, chat) are placed against the tokens with `calc()`, not at 1000 or more, so DS modals and toasts keep their order.
7. **Fleet.** Quorb's `.q-drawer-scrim` and `.q-drawer` (`fixed`, 5 and 6, in `src/theme/theme.css`) are an app modal drawer and the natural first adopter of `var(--z-index-modal)`. It is voluntary: DS053 does not flag values under 10. Nexo, Recado and the website have nothing to migrate. Bare Tailwind `z-50` stays valid but is a hand-written layer; DS053 does not read class strings.

## DS053 `z-index` class

[#703](703-doctor-hand-written-values.md) deferred `z-index` because no token family existed, and set aside the local-stacking threshold "to be decided then". This proposal decides it. The class is a minor addition to DS053; the engine, severity path and allowlist of #703 are unchanged.

### What warns, what passes

| Class | Property | Counts as hand-written | Resolve with |
| --- | --- | --- | --- |
| layer | `z-index` | A positive integer literal of 10 or more outside `var()`, strings and `url()`, including inside `calc()` | `var(--z-index-<layer>)` |

| Declaration or context | Result |
| --- | --- |
| `z-index: 10`, `50`, `100`, `9999`, `+20` | finding, z-index of that literal |
| `z-index: calc(var(--z-index-modal) + 100)` | finding for `100` |
| `z-index: 0`, `1`, `2`, `9` | none: the local band |
| `z-index: -1`, `-10`, `-9999` | none: a negative value places content behind its context |
| `z-index: auto`, `inherit`, `initial`, `unset`, `revert`, `revert-layer` | none |
| `z-index: var(--z-index-modal)`, `var(--z-index-modal, 400)`, `var(--hub-layer)` | none: everything inside `var()`, fallbacks included |
| `z-index: calc(var(--z-index-modal) + 1)`, `calc(var(--z-index-raised) * 2)` | none: offsets under 10 |
| `--layer: 50`, `--z: 999` | none: custom properties are checked for colors only (#703 D8) |
| `z-index` inside `@theme`, `@font-face`, `@property`, `@counter-style`, `@font-feature-values`, `@page`, `@media print`, in `src/theme/`, in `exclude` or outside `sourceDirectory` | none: the exemptions of the other classes |
| the same declaration in `@media`, `@layer`, `@supports`, a nested rule or a `@keyframes` step | finding |
| an unparseable CSS file | DS041 error only |

**Why 10.** The first layer, `raised`, is 10: from there up a literal is picking a layer, and the token is the answer. Below it the local band cannot beat any layer. A threshold of 2, the analogue of the `±1px` hairline, would flag local values that are correct.

### Finding, allowlist and severity

```text
DS053 warning src/styles/app.css:12: z-index: 50 uses hand-written z-index 50: use --z-index-* tokens or add an allowlist entry with an issue.
```

The kind is `z-index`, listed after radius, and the family is `--z-index-*`; `--json` needs no new field. An exception is an allowlist entry on the CSS file with the whitespace-normalized declaration as its `pattern`, tied to an issue; one entry covers one occurrence:

```ts
{
  file: 'src/styles/app.css',
  pattern: 'z-index: 50',
  issue: 'egdev6/egdev-design-system#NNN',
  reason: 'Awaiting a banner layer between fixed and skip-link.'
}
```

DS053 stays a warning that never changes an exit code; a later `--fail-on-hand-written` follows the #703 severity path. Scope stays CSS declarations. Tailwind class strings and JSX `style` objects are out, as for every DS053 class, and wait for the #703 `style` fast-follow.

### Expected fleet findings [E]

By reading each declaration of the table above, not by a prototype run. T5 reruns the real implementation on the four apps as its acceptance check.

| App | Declarations DS053 reads (outside `src/theme/`) | Findings at 10 or more | Findings if the threshold were 2 |
| --- | --- | --- | --- |
| Nexo `apps/hub` | 4 (`1`, `1`, `2`, `-1`) | 0 | 1 (`z-index: 2`, `quick-actions.css`) |
| Quorb | 1 (`3`, `src/styles.css`); six more are in the exempt `src/theme/` | 0 | 1 |
| Recado | 0 | 0 | 0 |
| egdev-website | 0 CSS; four Tailwind values in TS are not read | 0 | 0 |
| **Total** | | **0** | **2, both local stacking** |

The rule is quiet on today's code and earns its value on the next code an agent writes. No burn-down is needed before any later severity change.

### Implementation sketch (T5, not part of this approval)

- `packages/cli/src/value-guard.mjs`: add `['layer', 'z-index', '--z-index-*']` after radius in `KINDS`, `layer` to the `Kind` typedef and to the `found` record in `literalsOf`, and a branch `name === 'z-index'` that returns the positive integer literals of 10 or more in the `var()`-masked value. `isExempt`, `createValueGuard` and the allowlist plumbing are untouched. Update the header comment.
- The agent block `init` scaffolds: `- Do not hand-write colors, font sizes or weights, spacing or radii (DS053).` gains "z-index layers". New scaffolds only, and `agents-init.test.mjs` pins the text, so land it after T1 ([#711](https://github.com/egdev6/egdev-design-system/issues/711)), which is editing the same block.

## Documentation to change

Everything below is written in English. Files T1 is editing today (`packages/cli/src/init.mjs`, the CLI README and manual, `packages/cli/CHANGELOG.md`) are changed after T1 merges, to avoid a collision.

| File | Change |
| --- | --- |
| `packages/tokens/src/theme.css` | The nine tokens of the declaration above, once the owner confirms names and values |
| `docs/tokens-reference.md` | A "Stacking layers" section: the table, the local band and the use rules. It links to `theme.css` as the single source |
| `docs/MATERIAL.md` | One paragraph under "En el código": the Material overlay recipe does not choose a layer; the scrim belongs to the `modal` layer |
| `docs/ARQUITECTURA.md` | One sentence in "Fuente y distribución de tokens": stacking layers are declared in `@theme static` like `--radius-*` and `--shadow-*`, with no alias |
| `AGENTS.md`, `skills/_shared/component-contract.md` (Estilos) | The token rule names stacking: z-index comes from a layer or from the local band (`0` to `9`, negatives); floating components follow their layer. These are rules files and need the owner's approval |
| `docs/components/<component>/` | Stage 1: one amendment note each for TopBar, SectionNav, WebTemplate, Table and CommandPalette, stating relative order and no new promise; the CommandPalette note also replaces "legacy `.eg-palette` z-index 80 remains". Stage 2: one amendment each for Dialog, AlertDialog, Popover, Menu, Select, Toast and Tooltip, replacing "consumer owns stacking" and "no z-index utility" |
| `docs/DECISIONES.md` | The approved decision, under "Aprobado" |
| `packages/system/src/render-system-md.mjs` | A `['Stacking layers', ['--z-index-']]` group, otherwise the tokens land in "Other tokens"; regenerate `packages/system/system.md` and `design-system.json` |
| `docs/distribution/egdev-ds-cli.md` §8, `packages/cli/README.md`, `docs/distribution/consumer-requests.md` ("Not allowed"), `docs/distribution/install.md` | The DS053 row and paragraph gain the `z-index` class; `z-index` leaves the "not inspected" lists; the consumer-requests bullet names z-index layers |
| `packages/*/CHANGELOG.md` | One `## Unreleased` entry per changed package; the ui entry carries an "Upgrade notes" paragraph on the changed class strings |
| [`703-doctor-hand-written-values.md`](703-doctor-hand-written-values.md) | When the class ships, one line in its implementation record pointing here; the document is otherwise a closed record |

## Tests (T5, test first)

Each package gets its RED run before its change. Browser evidence is separate from the unit tests and is not claimed by this proposal.

### Tokens

- New `packages/tokens/tests/z-layers.test.mjs`:
  - The nine `--z-index-*` declarations exist in `@theme static` with exactly these names and values, in this order; consecutive layers from `sticky` up differ by 100 and `raised` is 10.
  - No `--z-index-*` or `z-index` declaration appears in any other block, `@media` or `@supports`, which is register independence.
  - The three `@theme` headers are unchanged: no new block.
  - The real Tailwind `compile` (the approach of the "native aliases and the real Tailwind compiler" test in `token-contract.test.mjs`) turns `z-base` to `z-tooltip` into `z-index: var(--z-index-<layer>)` and still compiles `z-10` and `z-50`.
  - The compiled `dist/tokens.css` exposes the nine properties with the same values.
- Pinned counts that move by nine, each with the comment line the file already writes for approved additions: `token-contract.test.mjs:68-73` (237 to 246 utility variables, 320 to 329 default declarations; inline aliases stay 16, root declarations 67, alias count 69), `:176-182` (compiled artifact 320 to 329), `pulso-typography.test.mjs:56`, `scripts/design-system-artifact.test.mjs:3395` (`artifact.tokens.length`) and `scripts/package-consumption.test.mjs:13683-13684` (packed native artifact).
- PRESERVE: every other tokens test passes unchanged, including the 168-original-values parity test.

### UI

- `cn.test.ts`, RED first: the registered layer names equal the `--z-index-*` names of `theme.css` (drift guard, like `tokenTypographySizes`); `cn('z-fixed', 'z-modal')` keeps `z-modal`; a caller's `z-50` replaces a layer, and a layer replaces `z-10`. PRESERVE: the existing numeric, typography and variant merges.
- Class contracts, one assertion per migrated usage, with the emitted rule from the built CSS where the file already checks it:
  - TopBar root `z-fixed`; `TopBar.test.tsx:1191-1196` still passes unchanged, because the caller's `z-50` lands on the root, and a new assertion checks that `z-fixed` is dropped there.
  - The sheet carries `[:has(>_&)]:z-modal`; `storybook-css.test.ts:1151-1156` (TB-AC06) asserts `z-index: var(--z-index-modal)` instead of `50`.
  - SectionNav `z-fixed`; WebTemplate `focus-within:z-skip-link` (`WebTemplate.test.tsx:60`); Table sticky `z-sticky`; `paletteOverlay` carries `z-modal`.
  - PhotoFrame, TipCard, Panel and ButtonGroup `z-raised` (`Panel.test.tsx:28`, `ButtonGroup.test.tsx:131,137`, `button-group-styles.test.ts:33,43`).
  - Tabs and Carousel keep `-z-10` (`Tabs.test.tsx:335` unchanged).
- Order contract, from the built `styles.css` and the token values: `sticky` below `fixed` below `skip-link` below `modal`; the sheet and the palette resolve the same value; the four lifts resolve `raised`; no production `types.ts` keeps `z-10`, `z-20` or `z-50` (only the negative local `-z-10`); `legacy/bundle.css` is byte-identical.
- Stage 2, if approved: Dialog and AlertDialog viewport overlay `z-modal` and the container overlay without it; Popover, Menu and Select `z-popover`; Toast viewport `z-toast`; Tooltip `z-tooltip`, replacing the "no `z-`" pin at `Tooltip.test.tsx:263`; the Popper wrapper's inline `z-index` equals its content's; an AlertDialog opened from a sheet in the same host still paints above it.
- PRESERVE and differential: all other `@egdev/ui` tests pass unchanged except the class-string pins named above. A throwaway script, with the base commit in a `mktemp -d` copy and never committed, renders every shipped component that resolves a z-index on the base and on the change and records the computed `z-index` and the paint order of each pair. The only differences allowed are the ones in the [mapping tables](#mapping-of-every-current-usage).

### Browser gate

Real Chromium, the packed consumer and the shipped CSS, in the Grafito and Pulso registers, as the AlertDialog v0.2 evidence did. Computed `z-index` and `elementFromPoint` at the overlap of each pair.

| Scenario | After Stage 1 | After Stage 2 |
| --- | --- | --- |
| A Panel accent edge or sticky Table header scrolled under the TopBar | TopBar on top | same |
| A focused skip row over the TopBar | skip row on top | same |
| The TopBar sheet and the CommandPalette over the TopBar and the SectionNav | sheet and palette on top | same |
| A viewport Dialog over the TopBar and the SectionNav | unchanged: the chrome on top, which documents the gap | Dialog on top |
| A Select, Menu or Popover opened inside a Dialog | popup on top, as today by DOM order | popup on top by layer |
| A Toast at the default placement over the SectionNav dock | unchanged: dock on top | Toast on top |
| An AlertDialog opened from a sheet in the same host | AlertDialog on top | same |
| A Tooltip over a Toast action | not applicable | Tooltip on top |

### Artifact, reference and MCP

- `pnpm artifact` and `pnpm system:docs` regenerate. `scripts/design-system-artifact.test.mjs` expects 329 tokens and the nine new entries. The 768 KiB budget test stays green: `design-system.json` is 740,708 bytes of 786,432 today, and nine tokens cost about 0.8 KB at the current average of 80 bytes per entry, plus the layer class names in component entries. It shares the 45,724 bytes of headroom with [#709](https://github.com/egdev6/egdev-design-system/issues/709).
- `scripts/system-md.test.mjs` pins the generated reference, including the new group.
- `pnpm mcp:readme`, then `pnpm test:mcp`: the README digests and the `designSystem` identity move with the artifact.

### CLI

- `packages/cli/tests/ds053.test.mjs`, RED first: the case "S2 properties without a token family are never findings" (`:205`) lists `z-index: 50` and `z-index: 9999`. They leave it and move into the matrix above, which is the RED run. The matrix also covers the allowlist: one entry silences one occurrence, and an entry for a fixed declaration is a DS042 stale error.
- PRESERVE: the other DS053 classes, `guard.test.mjs`, DS040 to DS049 and `doctor.test.mjs` pass unchanged. A differential script runs every sibling check on the ds040 to ds049 CSS and TSX corpus against the base commit and the change; stdout, stderr and exit code match once DS053 `z-index` lines are removed.

Proposed acceptance criteria (the CLI manual numbers its criteria from the next free AC, AC38 today, which T1 may move):

| AC | Criterion | Test |
| --- | --- | --- |
| ZL-01 | The nine tokens exist in `@theme static` with the exact names, values and order; counts 246, 16, 67 and 329 | `z-layers.test.mjs`, `token-contract.test.mjs` |
| ZL-02 | No register, `@media` or `@supports` block overrides a layer; layers compile to `z-<layer>` utilities | `z-layers.test.mjs` |
| ZL-03 | `cn()` registers the layer names (drift guard) and resolves caller conflicts last; numeric merges are unchanged | `cn.test.ts` |
| ZL-04 | Stage 1: the nine components emit the layer utilities, no production `types.ts` keeps `z-10`, `z-20` or `z-50`, and the order contract holds | component tests, order contract |
| ZL-05 | The browser gate table holds for both registers | real Chromium |
| ZL-06 | Stage 2, if approved: the seven floating components carry their layer; container-scoped overlays do not | component tests, browser gate |
| ZL-07 | The artifact, `system.md` and the MCP README are regenerated and the size budget holds | artifact, system and MCP tests |
| ZL-08 | DS053 matrix: warns on the literals of 10 or more, silent on every exemption; allowlist mechanics; PRESERVE | `ds053.test.mjs`, differential |

## Release impact

| Package | Now | Next | Why |
| --- | --- | --- | --- |
| `@egdev/tokens` | 0.13.0 | **0.14.0** minor | Nine new tokens; default values unchanged. Precedent: 0.12.0 and 0.13.0 ("Added") |
| `@egdev/ui` | 0.23.1 | **0.24.0** minor | The computed `z-index` of five components changes (TopBar, SectionNav, the WebTemplate skip row, Table, CommandPalette), four more change class names only, and `cn()`, a public export, accepts the layer names. Stage 2 lands in the same minor if approved together, or in the next. A patch is defensible only under the alternative that keeps today's values, which cannot keep the ties or the 50 versus 80 split. Upgrade notes: tests that assert exact class strings change |
| `@egdev/system` | 0.26.1 | **0.27.0** minor | The artifact and the generated reference list nine tokens and the new class names. Precedent: 0.26.0 |
| `@egdev/mcp` | 0.5.0 | **0.5.1** patch | README digests and the `designSystem` identity only; no tool or schema change. Precedent: 0.4.30. The parent decides whether it folds into an unreleased 0.5.0 |
| `@egdev/cli` | 0.11.0 | **0.12.0** minor | A doctor check change is a minor bump under 0.x ([versioning](../../distribution/versioning.md#semver-under-0x)). It may share the version with #711 if both ship together |

`@egdev/ui` 0.24.0 reads `--z-index-*` from `@egdev/tokens` 0.14.0. The release set is installed as one set and `egdev-ds upgrade` requires every `@egdev/*` peer to name the version of the same release, as for every earlier token-consuming release. Proposed order of work: tokens and their tests; Stage 1 in `@egdev/ui` with `cn()`; regenerate system and MCP; the CLI class; Stage 2 per component with its amendment. The parent owns the commits and the release.

## Alternatives considered

1. **Keep today's numbers** (10, 20, 50, 80). It would keep absolute values but also the ties (the sticky Table header with the TopBar, the lifts with the chrome), collapse 50 and 80 into one modal value anyway, leave no gap between 10 and 20 and collide with the Tailwind defaults apps already write. Rejected.
2. **Short `--z-*` names with inline aliases.** One more name per layer, 9 root plus 9 inline declarations (counts 237, 25, 76, 338), and a departure from `--radius-*` and `--shadow-*`. Viable if the owner prefers the short name; not recommended.
3. **Tokens without utilities** (`:root` only, `z-[var(--z-index-modal)]` in components). It avoids the `cn()` registration, but gives no stable class name and costs the same declarations. Not recommended.
4. **A DS053 threshold of 2.** Two false positives in the fleet today, both local stacking. Rejected.
5. **Native top layer** (`<dialog>`, the Popover API) instead of z-index for portals. It would make layers moot for those surfaces but replaces Radix behavior, which the architecture says is never reimplemented. Out of scope.
6. **A class-string check for `z-<n>` now.** Out of scope for every DS053 class; revisit with the #703 `style` fast-follow.

## Risks

- **R1. The tokens must travel with the UI.** If `@egdev/ui` 0.24.0 runs against tokens 0.13.0, `var(--z-index-fixed)` is undefined and the TopBar silently resolves `auto`. The release set pins the pair; the packed-consumer test asserts the computed value (200).
- **R2. Partial migration inverts order.** The palette resolves 80 through legacy CSS. If the TopBar moves to 200 and the palette does not, the TopBar paints over it. Stage 1 is one change and the order contract test guards it.
- **R3. Ties and DOM order.** `fixed` ties between the TopBar and the SectionNav, and `modal` between the sheet and the palette, exactly as today. Nested modals depend on it, so the browser gate covers the AlertDialog-from-a-sheet case.
- **R4. Stage 2 reverses recorded decisions.** Seven components record "consumer owns stacking" or "no z-index". Each needs an approved amendment before it changes, and the Popper wrapper copy must be verified in the browser. Container-scoped Dialog overlays are excluded so a host-bound dialog never covers app chrome outside its host.
- **R5. Stacking contexts trap layers.** A transformed, filtered or `contain: paint` ancestor makes a layer local. The app guidance names the limit; the DS cannot enforce it.
- **R6. Tie-breaking removes an accidental effect.** A focus-lifted ButtonGroup button scrolled under the TopBar paints over it today by tie [I]. After Stage 1 it stays under it. Hosts own clearance (TopBar v0.1 spec, OQ-5): `scroll-padding-top` at least `--nav-height`. The TopBar's own focus is unaffected.
- **R7. `cn()` registration protects `cn()` users only.** An app with its own `tailwind-merge` keeps both `z-modal` and `z-50` on an element and the cascade decides. The guidance is one z utility per element.
- **R8. The threshold is a convention.** `z-index: 9` passes and `10` warns. Class strings and inline `style` are unscanned, so the check cannot see `z-50` or `style={{ zIndex: 999 }}`.
- **R9. Artifact budget.** About 0.8 KB of the 45,724 bytes of headroom, shared with #709.
- **R10. Collision with T1.** #711 edits the agent block, the CLI README and the manual, and `agents-init.test.mjs` pins the block. The CLI part of this proposal waits for it.
- **R11. Third-party widgets** with z-index 1000 or more outrank every DS layer. That is the app's to place, and the guidance says how.
- **R12. The legacy bundle keeps 19 raw values.** DS053 does not apply to the DS itself, and `AGENTS.md` forbids silent legacy migration; a later cleanup needs its own approval.
- **R13. No browser evidence yet.** Every [I] above rests on CSS painting rules and source reading. The Tailwind theme key was read in source, not compiled; the first RED test compiles it.

## Owner decisions

- **D1 — Ship a stacking-layer token family in `@egdev/tokens` (new tokens, confirmation required by `AGENTS.md`)?** Recommended: yes.
- **D2 — Names, order and values?** Recommended: `base` 0, `raised` 10, `sticky` 100, `fixed` 200, `skip-link` 300, `modal` 400, `popover` 500, `toast` 600, `tooltip` 700. The issue's `overlay` becomes `modal` plus `popover` because the DS already uses "overlay" for a Material paint recipe; `fixed` and `skip-link` are added for components that exist today. Alternative: keep today's 10, 20, 50 and 80 (see Alternatives).
- **D3 — Exposure?** Recommended: one declaration per layer in `@theme static` named `--z-index-<layer>`, giving both the custom property and the `z-<layer>` utility. No short `--z-*` alias.
- **D4 — Register independence?** Recommended: ordinal and register-independent. No `:root[data-eg-register=…]`, `@media` or `@supports` block overrides a layer, the ×0.8 scale does not apply, and a test enforces it.
- **D5 — The local band?** Recommended: `0` to `9` and any negative integer are local stacking inside a context the component or app owns, outside the scale. Layers start at 10.
- **D6 — `cn()` and `tailwind-merge`?** Recommended: register the layer names in the `z` group with a drift guard against `theme.css`, as for the typography sizes.
- **D7 — Stage 1, the migration of every usage that already resolves a z-index?** Recommended: yes, in one change: TopBar root and sheet, SectionNav, the WebTemplate skip row, the Table sticky header, CommandPalette (its recorded "legacy 80 remains" is amended) and the four `z-10` lifts. The order among named layers is preserved, the legacy bundle is not edited and `-z-10` stays.
- **D8 — Stage 2, floating components adopt layers (Dialog and AlertDialog viewport overlays `modal`; Popover, Menu, Select `popover`; Toast `toast`; Tooltip `tooltip`), replacing the recorded "consumer owns stacking" decisions?** Recommended: yes, as a separate change after Stage 1 with one spec amendment per component. Container-scoped Dialog overlays keep `auto`.
- **D9 — DS053 `z-index` rule?** Recommended: warn on a positive integer literal of 10 or more outside `var()` (also inside `calc()`); pass `auto`, wide keywords, `0` to `9`, negatives, anything in `var()` with its fallback, and custom properties; same exemptions and allowlist as the other classes. Expected fleet findings: 0.
- **D10 — Severity and scope?** Recommended: a warning that never changes an exit code, on CSS declarations only. Tailwind class strings and JSX `style` stay out until the #703 `style` fast-follow, and the doctor does not gate the class on the installed tokens.
- **D11 — App-owned extra layers?** Recommended: allowed in `themeDirectory` or `@theme`, named `--z-index-app-<name>`; a layer more than one app needs goes through the consumer request flow.
- **D12 — Rules text?** Recommended: update `AGENTS.md` and `skills/_shared/component-contract.md` so stacking comes from a layer or the local band, and name z-index layers in the agent block for new scaffolds only, after T1 (#711) merges.
- **D13 — Release?** Recommended: `@egdev/tokens` 0.13.0 to 0.14.0, `@egdev/ui` 0.23.1 to 0.24.0, `@egdev/system` 0.26.1 to 0.27.0, `@egdev/cli` 0.11.0 to 0.12.0 (may share with #711) and `@egdev/mcp` 0.5.0 to 0.5.1 (README digests only), in the order tokens, ui, system and mcp, cli.
