# Changelog — `@egdev/ui`

All notable changes to this package are documented here, newest first. Versions follow the
[0.x policy](../../docs/distribution/versioning.md) of this repository, and every version ships as
a local tarball from `pnpm release:pack`.

## Unreleased

### Changed

- Compact only structural whitespace in `@egdev/ui/styles.css`; the export and sampled computed
  values are unchanged. Sizes fall from 544,888 to 478,928 bytes raw, from 59,456 to 56,868 bytes
  with gzip-9, and from 44,837 to 43,790 bytes with Brotli-11. (#766)

## 0.31.1

### Fixed

- Improve the contrast of CalendarGrid's current weekday and Today label in Grafito without changing the lane tint. (#771)
- Improve the contrast of Timeline's command messages and highlighted brand categories in Grafito. (#771)
- Keep Field hints and character counts at full contrast for disabled controls. (#771)

## 0.31.0

### Upgrade notes

Upgrade with `egdev-ds upgrade` (or `egdev-ds upgrade --from gh:<tag>` once the GitHub Release is
published). Imports do not change: keep importing from the `@egdev/ui` root.

- **Check overlays visually.** Popover, Menu and other floating surfaces now use a 93% level-2
  fill in Grafito and Pulso (was 84% and 90%). Brand text inside overlays uses red-250 and Link
  hover uses red-200. Over light content, overlays are more opaque and pass AA.
- **Next.js App Router.** A Server Component page can now import `@egdev/ui` directly; existing
  client entries keep working unchanged.
- **Tarball contents.** The package no longer ships `src/**/*.css` sources or JavaScript
  sourcemaps; only apps reading those internal paths are affected.
- **`@egdev/system`** binaries declare Node 24.

### Added

- Use `AppIcon size="xs"` for a 20px frame with a 10px monogram fallback and tighter tracking
  for three graphemes. Existing presets and image behavior are unchanged. (#752)
- Set Table `verticalAlign="center"` to center body cells; override individual columns with their
  own `verticalAlign`. The table default stays `top`. (#776)
- Choose `size="sm"` for tighter Kbd padding or a compact ShortcutRecorder. Omitted size and
  explicit `md` retain the original appearance of both components. (#776)

### Changed

- Import components from the same `@egdev/ui` root. Separate ESM modules preserve client
  directives and let a Vite app bundle only the components it uses. The entry drops from
  538,805 to 13,762 bytes, and a Badge-only build drops from 201,022 to 33,305 bytes
  (React external). The #756 candidate before #758 grew combined JavaScript from 538,805 to
  642,140 bytes and shrank the tarball from 823,292 to 428,753 bytes. (#756)
- Ship the compiled stylesheet without unused CSS sources or JavaScript sourcemaps. The same
  candidate reduced total `dist/` size from 4,180,414 to 2,702,464 bytes. `pnpm release:pack`
  records tarball and build sizes in `release.json`. (#756)
- Keep `styles.css` unminified on purpose: Lightning CSS changed 39 of 7,126 sampled computed
  values. Follow-up: [#766](https://github.com/egdev6/egdev-design-system/issues/766). (#756)
- The packed token peer accepts compatible patch releases; use the tested tarball set together. (#756)

### Fixed

- Remove the gap above a Table when `hideLabel` is set without changing its accessible name. (#776)
- Keep keyboard focus visible on every TabBar link in forced colors. CommandPalette
  now outlines both its focused search field and its active command in forced colors,
  and ships its normal-mode focus underline and inverse active-command outline. (#758)
- Scope red-250 brand text and red-200 plain Link hover to the shared overlay recipe.
  Text and links on other surfaces retain their existing ink and hover behavior. (#728)

## 0.30.0

### Added

- Put a compact GaugeGroup inside `Pressable` with `decorative`: it renders only the diagram as
  hidden phrasing content, valid inside a button, while the action's label names it. The Pressable
  `CompactOrb` example no longer needs an SVG `foreignObject`. (#746)

## 0.29.0

### Added

- Make custom content interactive with `Pressable`, a bare native button with the design system
  focus ring. Give it an accessible label and set `radius` to `md` for rounded tiles or `full` for
  circular controls such as a compact GaugeGroup orb. Use `asChild` to compose with an existing
  keyboard-operable host. (#741)

## 0.28.0

### Added

- Show consistent flags for Spain (`es`) and the United Kingdom (`gb`) with the decorative
  `Flag` atom. Its inline SVG fits the `LanguageSwitcher` icon slot without relying on platform
  emoji fonts. (#740)

## 0.27.0

### Changed

- Scroll smoothly to the accepted slide using the Carousel rail's previous/next controls or
  Arrow/Home/End keys; opt-in coverflow follows the motion. Reduced-motion navigation, initial
  positioning, resize alignment and non-rail navigation stay instant. (#736)

### Fixed

- Fit longer Closing `show` titles in wide Pulso layouts with the same display-show size cap as
  Hero. Grafito and the `hero` title recipe are unchanged. (#737)

## 0.26.0

### Added

- Match series colors with `ProgressBar.color` for default fills and `GaugeGroupRing.color` for
  available normal reading arcs. Both accept only opaque six-digit sRGB hex (`#rrggbb`); missing
  or invalid colors keep preset paint. Muted bars and warning, critical or muted rings keep
  their state paint. Tracks, text cues and accessibility semantics stay unchanged. (#724)
- Identify TikTok and Discord in social controls with the `tiktok` and `discord` Icon glyphs. (#725)
- Show only the flags in LanguageSwitcher with `hideLabel`, preserving accessible language names
  and current-link paint. Visible names and the current check stay the default. (#729)
- Opt into a Carousel rail edge fade (`fadeEdges`), hidden native scrollbar (`hideScrollbar`),
  or scroll-linked 3D posters (`coverflow`) independently. Native scrolling and navigation stay
  unchanged; all three options default to `false`. (#731)
- Place an action like **Add account** at the end of a Tabs strip with the optional `actions`
  slot. Actions stay outside the tablist and scroller, and panels keep their full width. (#732)

### Changed

- Use red-250 brand ink for soft brand Badges and the NowCard status band in both registers,
  and for the ArticleFeature featured tag in Pulso. Tint, placement and solid fallbacks stay
  unchanged. (#726) (#727)

### Upgrade notes

- Add `tiktok` and `discord` entries to exhaustive `IconName` maps.
- Pair this UI release with `@egdev/tokens` 0.15.0 for the red-250 utility.
- Contrast for soft brand Badges on translucent overlays over light content is tracked in #728.

## 0.25.0

### Added

- Fit accent choices into tighter layouts with ColorSwatchGroup `size="sm"`, and avoid a
  duplicate visible value with `hideValue` while keeping the polite announcement. (#710)
- Leave more space for decorative content inside GaugeGroup with `density="compact"`, which
  narrows the ring gaps without changing the diagram diameter or stroke. (#710)

## 0.24.0

### Changed

- Sticky headers and raised controls now stack below fixed navigation in the same stacking
  context, while the focused skip row sits above it. TopBar and SectionNav use `z-fixed`, the
  Table sticky header uses `z-sticky`, and the focused WebTemplate skip row uses `z-skip-link`.
  PhotoFrame, TipCard, Panel and ButtonGroup use `z-raised` and still resolve to 10. Legacy CSS
  is unchanged. (#708)
- Floating UI follows the shared layers: the TopBar sheet overlay, CommandPalette, and
  viewport Dialog and AlertDialog use `z-modal`; Popover, Menu and Select use `z-popover`;
  the Toast viewport uses `z-toast`; Tooltip uses `z-tooltip`. Container-scoped modals keep
  host-owned stacking. (#708)
- `cn()` keeps the last conflicting utility when mixing named, numeric and arbitrary
  `z-index` utilities. (#708)

### Upgrade notes

- Ship UI CSS with `@egdev/tokens` 0.14.0 and update tests that assert exact class strings.
  The TopBar sheet and CommandPalette share the modal layer; DOM order decides when they are
  in the same stacking context.
- Drop app-owned `z-index` overrides on these floating overlays if they are no longer needed, or
  align them with the [named layers](../../docs/tokens-reference.md#stacking-layers).

## 0.23.1

### Fixed

- The keyboard focus indicator is now visible in forced colors (Windows High Contrast) in 23
  components. Their focus ring is drawn as a box-shadow, which forced colors suppresses, and the
  same recipes remove the outline, so a focused control showed nothing. Each now adds a
  system-color outline behind `forced-colors:`: the `--focus-width` line in `Highlight`, outside
  the box at `--focus-offset`, or inside it where the ring itself is inset (Select options, Menu
  items, underline Tabs and the fill Panel body), so a scrolling list cannot clip it. Affected:
  Button, IconButton, Checkbox, Dropzone, Input, Link, Logo, RadioGroup, SearchTrigger, Select,
  Slider, Switch, Textarea, Toggle, ListItem, Menu, Panel (the fill body), Popover (trigger and
  close action), SelectTile, Tabs, Toast, CalendarGrid and Prose (links and code blocks).
  Components that compose these recipes, such as the `CollapsibleTrigger` (Button), inherit the
  outline. Nothing changes outside forced colors: every added rule sits inside
  `@media (forced-colors: active)`. (#553)

### Upgrade notes

- The affected components now render the `forced-colors:` utilities in their `class` attribute,
  and `dropzoneVariants()`, the only exported recipe among them, returns them too. Update tests
  that assert an exact class string or snapshot the markup of these components. Props, exports
  and the `eg-*` root classes are unchanged.

## 0.23.0

### Fixed

- Pulso glass now applies in Firefox and other browsers without `prefers-reduced-transparency`.
  Every glass recipe was gated by a negated media query that is false there, so the opaque
  fallback always won. Glass now applies by default inside the existing
  `data-eg-pulso-glass="bounded"` and `backdrop-filter` support gates. Reduced transparency still
  restores the opaque fill without a filter, and forced colors still use system paint. Grafito,
  unbounded Pulso hosts and the no-filter fallback are unchanged. (#698)

### Changed

- Pulso outline `IconButton`, for example in `SocialLinks`, follows the reference social control:
  a flat white .03 fill inside bounded glass (near-black elsewhere), a white .07 line, no sheen
  and no shadow. Hover takes the red line and, inside bounded glass, a red tint. Press and focus
  feedback are unchanged, and so are the other treatments and registers. (#698)
- Pulso `PhotoFrame` overlay captions show a diamond marker instead of a square, and the
  neutral caption plate now applies in Firefox. (#698)
- Pulso `TopBar` navigation links are 15px at weight 600, like the reference, instead of 20px at
  weight 500. (#698)
- Pulso `LanguageSwitcher` shows the current language in the secondary style: a red .12 fill, a
  red .45 border and white text. (#698)
- Pulso `SectionNav` dock list rows show each section's Pixel and zone number, with the
  reference row finish: a 12px radius, `#CCC` ink (white on the current row) and untracked names.
  Rows are 41px tall for fine pointers; touch keeps the 56px minimum. (#698)

### Upgrade notes

- Install this tarball with `@egdev/tokens` 0.13.0 from the same release set. It reads four new
  Pulso tokens, and the packed Tokens peer is exact.
- Rebuild a consumer app from a clean build cache after upgrading, for example by deleting
  `.next`. An incremental Next build was seen reusing stale `@egdev/ui` CSS.
- Glass still needs the reviewed opt-in, `data-eg-pulso-glass="bounded"`. In browsers without
  `prefers-reduced-transparency`, such as Firefox, the glass surfaces that stayed opaque are now
  translucent over that backdrop, so check contrast there.
- `styles.css` is larger: about 49 kB (10%) uncompressed and about 1.7 kB (3%) gzipped, because
  each glass recipe now ships its reduced-transparency and forced-colors overrides as separate
  rules.
- The Pulso outline `IconButton` finish applies to every outline `IconButton` in a Pulso
  document, not only in `SocialLinks`. `ShortcutRecorder` and `AttachmentField` render outline
  icon buttons, so theirs take the flat finish too. Check them in Pulso pages.
- Pulso `SectionNav` dock rows are 41px on fine pointers and stay 56px on touch. Update layouts
  or tests that expect 56px rows on fine pointers.

### Not yet verified

- Conformity to the Pulso reference captures for the five parity items is not evaluated. The
  Firefox 159 comparison was a scratch browser run, not a committed test.
- Safari has not been checked for these changes.
- The 41px `SectionNav` dock rows for fine pointers were measured only in a scratch Chrome run,
  not in other browsers.

## 0.22.0

### Added

- Draw a panel with a left divider and an inward or outward chevron with the new `Icon` names
  `panel-left-close` and `panel-left-open`. Both are physical glyphs and never mirror in RTL.
  `IconName` grows from 52 to 54 names.

### Changed

- Reduce the visual jump when `Sidebar` collapses: the toggle moves from beside the product name
  to its own icon-only row at the bottom, always above the footer with spacing. It shows
  `panel-left-close` while expanded and `panel-left-open` while collapsed instead of `minus` and
  `plus`, keeps its tooltip and accessible name in both states, and now comes after the
  navigation in the tab order. A `Sidebar` without a `product` no longer renders a header.
- Collapse `Sidebar` by changing only its width: the product mark, navigation icons, count dots,
  toggle and footer items keep the inline-start position they have when expanded, so nothing
  re-centers or shifts sideways. The collapsed rail is `--space-16` plus the panel borders wide
  (53.2px under default tokens, down from 60.8px), and its footer items stack and start-align.
- Keep neighboring `NavList` hover fills apart: entries are one spacing step apart in both
  presentations, so a group that follows another entry starts one step lower.
- Keep entries in place when the rail collapses or expands: compact `NavList` rows take the
  expanded row's padding and height, with the count or warning dot closer to the icon, and
  compact dividers take the block size of the caption or trigger they replace. Entries below a
  closed disclosure or a row with a tag badge still move, because those differ between the two
  presentations.

### Upgrade notes

- Add `panel-left-close` and `panel-left-open` to exhaustive `IconName` switches and
  `Record<IconName, …>` maps, or TypeScript reports the missing names.
- Update tests and focus handling that treat the `Sidebar` toggle as an early tab stop. Tab now
  reaches the product link, then the navigation, then the toggle, then the footer controls.
  Shift+Tab reverses that order.
- Check expanded `Sidebar` layouts for small shifts. Under default tokens the header's inline
  padding is 3.2px smaller and the footer's is 4.2px smaller, so the product mark and the footer
  items start that much closer to the inline-start edge, and `NavList` entries are one spacing
  step further apart.
- Expect compact rail entries to be 32 × 30.2px chips under default tokens, down from 44.8px
  squares. Adjust any layout or test that assumed the old square.
- Keep the footer the same height in both states if the toggle must not move. A footer with
  several items stacks in the rail, so it is taller there and the toggle sits higher.
- Install this tarball with `@egdev/tokens` 0.12.0 from the same release set. The packed Tokens
  peer is exact.

### Not yet verified

- Rail pixel measurements (collapsed width, chip sizes, header and footer offsets, divider and
  entry spacing) come from the recipes under default tokens and have not been measured in a
  consumer browser.

Refs #676, #697.

## 0.21.0

### Removed

- Imports of `ModuleRail` now fail: `@egdev/ui` no longer exports it, `moduleRailVariants` or the
  `ModuleRailEntry`, `ModuleRailLink`, `ModuleRailMessages`, `ModuleRailProps` and
  `ModuleRailState` types. It was deprecated in 0.19.0. The collapsible `Sidebar` with `NavList`
  replaces it. Refs #676, #695.

### Upgrade notes

- Replace `ModuleRail` with `Sidebar` and `NavList` for an icon rail. Pass `defaultCollapsed` to
  start collapsed, or control it with `collapsed` and `onCollapsedChange`. The built-in toggle
  switches between the rail and the full navigation, and `NavList` turns compact on its own inside
  a collapsed `Sidebar`.
- Move separator-delimited `ModuleRail` entries into named `NavList` groups. In the rail, group
  names become divider lines and stay available to assistive technology.
- Copies of the legacy `bundle.css` are unaffected: its `ModuleRail` rules are unchanged.
- Install this tarball with `@egdev/tokens` 0.12.0 from the same release set. The packed Tokens
  peer is exact.

## 0.20.0

### Added

- Let users set or clear a keyboard shortcut with `ShortcutRecorder`. It shows the current
  binding as `Kbd` keycaps or “No shortcut”. Activating the record button shows “Press the keys…”;
  Escape or moving focus away cancels without changing the binding. Recording requires at least
  one modifier (Ctrl, Alt, Shift or Meta/Win/Super) plus a non-modifier key. Modifier-only or
  modifier-less input shows inline feedback without changing the saved binding. Pass `error` to
  show when a binding is unavailable. The labelled record button supports keyboard activation,
  and a live status region exposes state changes to assistive technology. (#686)

### Changed

- Place one `ShortcutRecorder` in a stacked `Field` to wire the label, hint or error, and optional
  `aside` to its record button. Field v0.8 documents the existing Slot integration without
  changing Field's runtime.

### Upgrade notes

- Install this tarball with `@egdev/tokens` 0.12.0 from the same release set. The packed Tokens
  peer is exact.
- Use `value` to control the binding or `defaultValue` to initialize an uncontrolled binding.
  `onValueChange` receives `{ modifiers, key } | null`: a normalized combination on capture or
  `null` on clear. Use `messages` to customize the built-in copy and key labels.
- Convert the normalized value to a Tauri or Electron accelerator in your app. OS- or
  browser-reserved chords may not reach the control.

### Not yet verified

- Screen-reader output has not been evaluated in a browser.

## 0.19.0

### Added

- Free horizontal space by collapsing `Sidebar` to an icon rail. Inside a collapsed `Sidebar`,
  `NavList` switches to compact navigation automatically: links and actions keep their accessible
  names and gain tooltips, `count` and `warning` show as dots with visually hidden text, and group
  captions become dividers while group names stay accessible. (#676)
- Show one to three independent readings in one `GaugeGroup`, reusing the same diagram in a
  compact widget and its Appearance preview. Numeric `size` sets the diameter in CSS pixels and
  scales ring insets and strokes. `hideList` hides the list visually without removing it from the
  accessibility tree. The readings are not an aggregate meter. (#677)
- Add rich secondary content such as links, buttons or code to `Field` with `aside`. It stays
  visible when an error appears and is included in the control's accessible description. (#682)

### Deprecated

- `ModuleRail` is deprecated. Use the collapsible `Sidebar` with `NavList` for icon-rail
  navigation. `ModuleRail` remains available until the next minor after Sidebar v0.4 ships. (#676)

### Upgrade notes

- Install this tarball with `@egdev/tokens` 0.12.0 from the same release set. The packed Tokens
  peer is exact.
- Use `collapsed` and `onCollapsedChange` to control and persist `Sidebar` state, or
  `defaultCollapsed` to set its uncontrolled initial state. Localize the built-in toggle with
  `messages.collapse` and `messages.expand`. The width transition respects `prefers-reduced-motion`.
- For narrow windows, supply a link-based `TabBar` to `AppShell`'s `bottomNavigation`. This is
  a composition, not a separate `NavList` mode.
- Keep the named `GaugeGroup` size presets or pass a finite positive numeric `size`. Enforce
  product-specific bounds (such as Quorb's 32–80 px widget range) in the app.
- Keep `Field`'s `hint` and `error` as strings. Interactive content in `aside` stays separately
  focusable after the control; never put the only route to an action there.

### Not yet verified

- Collapsed Sidebar behavior at consumer browser widths and with reduced motion has not been
  measured in Quorb.

## 0.18.0

### Changed

- Default-status editorial `ListItem` rows in Pulso use near-black glass on qualified
  backdrops. Linked rows show one subtle red hover rim, including in `BlogGrid`. (#688)
- Pulso `LanguageSwitcher` uses a subdued chip finish for the group and current option
  instead of a warm gradient.
- Pulso `ArticleFeature` uses a glass shell and a generated cover with a thin red bottom
  edge. Its featured tag uses a soft red tint on qualified generated covers.
- Pulso `TipCard` with `variant="overlay"` has a near-black frame, a subtle red rim, a poster
  shadow and a caption fade over the image. Its category badge stays solid neon with black text.

### Upgrade notes

- Install this tarball with `@egdev/tokens` 0.12.0 from the same release set. The packed
  Tokens peer is exact.
- Glass applies in Pulso only under `data-eg-pulso-glass="bounded"` on reviewed dark backdrops.
  Without opt-in or blur support, or with reduced transparency, the glass surfaces stay opaque.
  Forced colors use system paint. Other registers are unchanged.
- The TipCard caption fade is local to the image and does not require backdrop opt-in. The
  caption stays opaque when transparency is reduced or color mixing is unsupported.

### Not yet verified

- Contrast on real site backdrops has not been measured.

## 0.17.0

### Changed

- Pulso Glass brings the reference finish to Surface, the TopBar glass state, the SectionNav
  dock, Chip, SearchTrigger, Badge, BlogGrid rows, NowCard and ProjectCard. The treatment stays
  opaque without opt-in and keeps fallbacks for forced colors, reduced transparency and
  unsupported blur. (#667)
- Pulso primary `Button` is flat at rest and glows on enabled hover.
- The Pulso tips Carousel supports an edge-to-edge rail. It dims only the decorative backing of
  side cards, leaving artwork and any embedded text undimmed. (#665)
- The Pulso `SectionNav` dock follows the reference typography and sizing. `PhotoFrame` adds
  a caption diamond and a local matte for overlay text; framed photos settle on fine-pointer
  hover when motion is allowed.
- Pulso `CommunityCard` uses a single glass plane with copy limited to 44ch. `Closing` uses
  the reference grid gap, and `TerminalCard` defaults to a maximum width of 420px.

### Fixed

- The focused `WebTemplate` skip link now appears above the fixed `TopBar` in every register.

### Upgrade notes

- Set `data-eg-pulso-glass="bounded"` only on reviewed dark backdrops. Use the document root
  for fixed TopBar and dock surfaces only if those backdrops qualify throughout the page,
  including portalled content. Otherwise leave those surfaces on the opaque fallback.
- Pass `iconPosition="start"` on Closing's CTA buttons for leading icons.
- Mount the tips `Carousel` outside the content wrapper for a full-bleed rail. The Think
  section height remains site-owned.
- Give `PhotoFrame` a reserved `ratio` no wider than 2:1 when using `captionPlacement="overlay"`.
- The Pulso `WebTemplate` clearance and `LiveBandVod` media-wrapper notes already shipped in
  0.16.0 and still apply.

### Not yet verified

- Browser contrast on real Pulso backdrops, dock geometry at 519–521px, and wrapping with a
  third Closing CTA still need site measurements. Refs #666.

## 0.16.0

### Fixed

- In Pulso, `WebTemplate` no longer reserves top-bar clearance, so a first section that already
  accounts for a fixed TopBar is not pushed down twice.
- In Pulso, `LiveBandVod` frames only the thumbnail. The title and date sit 14px below it,
  outside the frame, and the whole recording remains one link.

### Upgrade notes

- The first section after a fixed TopBar must supply its own clearance in Pulso. For example,
  start with `<SectionShell height="viewport">`.
- `LiveBandVod` adds a media wrapper element in every register when it renders a thumbnail.
  Outside Pulso the wrapper is unpainted and adds no layout box. Check custom selectors that
  assume the previous markup.
- For a consumer Hero that matches Pulso's title size and accent glow, use `titleVariant='hero'`.

### Not yet verified

- Matched browser measurements for the first-section clearance and archive-card geometry, and
  loaded-font comparisons, are pending.

Refs #665, #666, #667.

## 0.15.0

### Added

- Added the `eg-field-readout` marker and extended token-backed typography scoping for Field labels, messages and readouts to any layout. Defaults are unchanged. (Refs #668)
- Added optional `sm`, `md` and `lg` Switch size presets and the `SwitchSize` type. The default `md` geometry is unchanged. (#669)
- Added a scoped row typography example for Field's `choice-trailing` layout. The text scale is opt-in; defaults are unchanged. (#668)
- Added `SectionPanel`, a neutral named section with a compact heading, optional eyebrow, and opt-in banded treatment. (#624)

- Icon adds `layout-grid`, `palette`, `keyboard` and `refresh-cw`. Update exhaustive `IconName` switches and
  `Record<IconName, …>` maps to cover the four new names. (Refs #605)

- NavList accepts native action buttons beside links at the top level and in both group types. Actions call
  `onSelect` and use host-owned `aria-current="true"`; link routing stays unchanged. Narrow widened
  `NavListEntry` and `NavListItem[]` entries before reading link-only fields such as `href`. (#605)

## 0.14.0

### Added

- `Text` eyebrows accept `tone="flood"` to use on-flood ink for both the label and its decorative diamond on an
  opaque flood band. The default eyebrow, display and body recipes, and `Heading` are unchanged. (#398)
- `CommunityCardMarkImage` renders a contained native image in the existing `CommunityCardMark` slot. Supply `src`,
  explicit `alt` and positive integer intrinsic `width` and `height`; invalid inputs render no image. Raw images,
  custom wordmarks and the fixed header band are unchanged. (#397)
- `SectionShell` accepts `height="content"` for a natural-height section with ordinary padding and no viewport floor
  or extra nav reserve. Existing calls keep the viewport layout, registers and wrapper behavior. (#621)
### Fixed

- A Button rendered `asChild` through Link keeps its start or end icon still on hover. Link's own arrow and
  standalone Link motion are unchanged. Icon sizing and hover ink are outside this fix. (Refs #607)
- `ArticleFeatureCover` accepts an optional decorative `coverMark` beside a nonblank generative word. It is hidden
  from assistive technology, ignored when media is supplied and does not change unmarked covers. (#619)
- `Countdown` accepts one caller-owned Button or Link in `actions`, beside its existing date and outside the quiet
  timer. Omit the slot or pass `null` to keep the original readout. (#622)
- `LiveBandVod` accepts optional `thumbnail` (`src` and `alt`) and localized `durationText`. The 16:9
  preview and decorative play glyph stay inside the existing native recording link; children-only usage is unchanged. (#620)
- `Carousel` can opt into `trackLayout="rail"` for centered, equal-width posters with visible neighbors where space
  permits. `current-emphasis` still highlights only the accepted slide, and remains inactive on `full-width`. (#617)
- `Carousel` accepts one named trailing `actions` element after the controls, even in an empty collection. Omit it,
  or pass `null` or `false`, to keep the original header. The action keeps its native activation and focus behavior.
  (#617)
- `TipCard variant="overlay"` places the category and full title over the lower edge of the 2:3 poster on an
  opaque Material backing. Long captions can grow below it; the default below-cover caption is unchanged. (#618)
- `DialogContent` accepts `onCloseAutoFocus` for a missing or hidden return target or a destination already focused
  after navigation. Omitting the callback or leaving the event unprevented preserves Radix focus restoration. (#390)
- TopBar can reuse its page links in an opt-in compact Dialog sheet at container widths of 900 px or less.
  The sheet opens on the first link and can host End after the destinations; the supplied mobile trigger
  still wins and existing defaults are unchanged. (#390)
- `LanguageSwitcher` renders a named pair of native locale links with language metadata, optional decorative artwork
  and a host-owned current check. Use it in `TopBarEnd` for wide and compact navigation. (#391)
- `NavListLink` accepts optional, independent `lang` and `hrefLang` metadata on standalone and grouped anchors.
  Existing navigation, current-page treatment and disclosure are unchanged. (#391)
- Use a solid overlay with no filter for Pulso when color mixing or backdrop blur is unavailable.
- Opt in on `<html data-eg-register="pulso">` and choose `Hero titleVariant="show"` for a fluid heading capped at 96px.
  Split copy aligns to the row start beside media above 860px. The existing `social` slot can host round
  `SocialLinks variant="outline" size="lg" inline`. The default app register is unchanged. (#613)
- Give a direct `Text` in `FooterMotto` a short measure in opted-in Pulso documents. Compose it with
  `Text variant="section"` for the website section step; app styling and Footer props are unchanged. (#611)

### Changed

- Pulso TopBar glass uses a 90% black fill and a decorative red bottom hairline, with a solid, unblurred fallback.
  The default row fits 1200 px of usable content inside the gutters. Full width, header height, compact navigation
  and unregistered app layouts are unchanged. (#616)

## 0.13.0

### Changed

- `Logo` size presets now render at the heights their documentation names, as close as the spacing scale allows:
  `sm` 28.8 px (`h-9`), `md` 32 px (`h-10`, default) and `lg` 35.2 px (`h-11`). They rendered at 22.4, 25.6 and
  28.8 px before, so every `Logo` is about 25% taller; check layouts that size around it. (#598)

## 0.12.2

### Changed

- `Logo` renders a lighter wordmark. Its path data is rewritten with relative commands and coordinates rounded to one
  decimal, so the wordmark markup drops from 103,314 to 36,913 bytes and `dist/index.js` from 488,962 to 422,561 bytes
  (131,184 to 105,286 gzipped). Every point stays within 0.05 viewBox units of the original, and the rendering is
  unchanged at 28 to 144 px height apart from antialiasing noise. The mark, the shape order, the inks, the viewBoxes
  and the public API are unchanged. (#586)

## 0.12.1

### Changed

- `Prose` documents how to write links: as bare `a` elements, which it styles at the body size, and never as `Link`,
  whose label step is smaller. Documentation only: no prop, default, recipe or export changes. (#580)

## 0.12.0

### Added

- `Grid` and `GridItem` lay out columns without consumer utilities. `Grid` draws 1, 2, 3, 4 or 12 equal columns with a
  token `gap` and an `alignItems` choice, and `collapseBelow` (860 or 1080) stacks it into one column at and below that
  viewport width, resetting each direct child's span. `GridItem` places an item with `span` (1 to 12) and `rowSpan`
  (1 to 4). Both accept `asChild` for semantic lists (`ul` and `li`), add no role, ref or stylesheet, and keep DOM
  order as reading order. The About and Community scene recipes use them, so their columns now stack at 860px instead
  of 768px. (#395)

## 0.11.0

### Added

- `NowCard` accepts `statusPresentation` (`'badge'` by default, or `'band'`) to present its status as a full-width band
  across the top of the card, as in the Pulso reference, instead of a content-width pill. In `band` the card paints a
  brand-tinted, uppercase band (display type, hairline border, light edge) and frames the label you supply, so pass the
  label words and, optionally, a decorative `Icon` instead of a `Badge`, which would paint a second pill inside it. Long
  labels wrap, the band follows the card's `size` and it has the brand tone only. The default presentation is
  unchanged and renders exactly as before. (#564)
- A link `Chip` whose native `aria-current` is `page` or `true` is painted as the current item, for example the active
  filter in a row of crawlable filters: the brand border, selected fill and brighter text of Pagination's current
  page, with the focus ring on top and a system-colour outline in forced colours. The attribute is the only state
  carrier: there is no new prop, no `data-state` and no built-in icon (pass `icon` for a check). Toggle and static
  chips, `chipVariants()` and `ChipGroup` are unchanged. (#576)
- `Hero`, `Closing`, `ChapterBreak` and `LabStage` accept `titleVariant` (`'hero'` by default, or `'show'`) to choose the
  recipe of the scene's own heading. `show` is the smaller Show-register step, about 9% below `hero` between roughly
  680px and 1,560px of viewport and capped at 105.6px instead of 112px, so a long title can fit a narrow copy column;
  its accent does not glow, because the glow belongs to the `hero` recipe. The prop never changes the heading rank
  (`level`), and omitting it renders exactly as before. It narrows the risk of a title breaking inside a word and does
  not remove it, so shorten the copy for wider viewports. (#560)
- Documented the gallery lightbox composition pattern (#575): the `Recipes/Gallery lightbox` story composes a list of
  `PhotoFrame` thumbnails, each with a `Button` beside it (never wrapping it, so the markup stays valid) that opens a
  full-size `Dialog` holding a `Carousel` of `PhotoFrame` `fit='contain'` images, starting at the clicked photo, with
  arrow, Home and End navigation, Escape to close and focus returned to the button. The app composes it, as decided
  under #509, so there is no new component, prop, token or export.
- `Embed` reserves the proportion of external content such as a video or an X post in a recessed frame and gives it a
  required accessible name (`label`). It renders a native `iframe` for an http(s) `src`, mounted only after hydration so
  the server never starts the request, or consumer `children` for embeds that a provider script fills, with a decorative
  loading state while the frame loads and a consumer `fallback` when there is no usable content. The component loads no
  script and decides nothing about consent, cookies or URL trust: mount it only after your own consent decision, choose
  `sandbox`, `allow` and `referrerPolicy` yourself, and pick a `ratio` that fits the content (default 16/9; taller
  output is clipped). It has no variant, ref or `asChild`. (#574)
- `Pagination` splits a long listing into pages with crawlable links: a named navigation landmark (required `label`)
  holding Previous and Next and numbered pages in a constant-width window of at most seven slots with ellipses, with
  the current page marked `aria-current="page"`. Every control is a native anchor whose URL the consumer builds with
  `getHref`, so each page works without JavaScript; at the first and last page the missing Previous or Next stays in
  the row as a dimmed placeholder that leaves the accessibility tree. The consumer owns the data slice, `pageCount`,
  `value` and the URLs, and handles client-side routing, focus and announcements through `onNavigate`. The text is
  English by default and localizable through `messages`. Pagination keeps no state, has no size, variant or tone axis
  and adds no stylesheet, ref or `asChild`. (#571)
- `DetailHeader` opens a detail page with its title block and metadata. It composes SectionHeader (optional eyebrow, a
  heading at `level`, default 1, and an optional lede) with an optional label/value facts list (`metadata`, where an
  entry may carry a `dateTime` for a native `time`), a named list of static tag pills (`tags`) and a named list of
  external links (`links`: absolute `https:` URLs that open in a new tab with a hidden notice, localizable through
  `newTabText`). The list names are English by default (`Tags`, `Links`) and localizable through `messages`. Blank or
  invalid entries are skipped with a development warning and an unreadable title renders nothing. Long fact values,
  link labels and tag labels wrap instead of overflowing, unbroken ones included; an unbroken title is the one limit,
  because Heading sets its own wrapping. It paints no surface: the host formats dates and text, places it inside `main`
  or `article` and supplies one page-level heading. (#572)
- `Breadcrumb` shows where the reader is on a detail page: a named navigation landmark (required `label`) holding an
  ordered trail of `items`, where every ancestor is a link (`href`, optional `onNavigate`) and the last entry is the
  current page, plain text marked `aria-current="page"`, with decorative chevrons between steps. The consumer supplies
  the entries ordered from the root to the current page and the wording and language of `label` and every entry
  label; invalid entries are omitted with a development warning. Long trails wrap instead of truncating, and
  Breadcrumb adds no routing, ref or `asChild`. (#570)
- `EmptyState` shows that a listing or a filter combination returned nothing: a native heading (`title`, rank 2 to 6,
  default 3), an optional plain-text `description`, an optional decorative `icon` and one recovery `actions` Button or
  Link, on the host backdrop with no card, border or shadow. It is passive: it renders no live region and never moves
  focus, so the host announces "no results" if it wants speech and places focus when the action removes the state.
  There is no built-in copy: consumers provide localized text. (#573)
- `Prose` gives bare semantic content (`h2` to `h4`, paragraphs, lists, links, quotes, code, images, figures, simple
  tables and rules) a readable reading column: a built-in 65ch measure, a 16px body step (`size='sm'` selects the
  compact step) and brand-coloured inline code by `tone` (any `code` outside a `pre`, one directly under the root
  included). It renders one `div`, never parses or sanitizes content and takes no HTML string, so the app converts and
  sanitizes its rich text, caps heading levels, provides `alt` text and wraps wide tables in a scroll region.
  Components that own a recipe (`PullQuote`, `Table`, `PhotoFrame`) are not supported inside it. (#569)
- Footer accepts an optional `wrap`: when true, one centered wrapper with the page content max-width and gutters
  encloses the motto, grid and legal row, so the footer content aligns with wrapped sections while the root
  hairlines and bottom padding stay full width. The default is `false`: the footer renders as before. (#561)
- Footer accepts an optional `register`: `'grafito'` paints the Grafito reading wash (`surface-0` at 50 percent, solid
  under reduced transparency) on the footer root, which stays a native `footer` at its natural height; `'none'` (the
  default) paints nothing and the host keeps the background. The group-edge fade stays host-owned (see the `HostFade`
  story). The `FooterRegister` type is exported. (#565)
- Link accepts `variant='quiet'`: neutral text with a brand-coloured underline, for navigation links inside cards and
  footer navigation. It keeps the default label size, the underline removal on hover, the arrow and the focus ring,
  so only the ink and underline colour differ, and it is not meant for inline prose, where the underline is the only
  cue. Omitting `variant`, `plain` and the deprecated `underlined` render as before. `FooterNavigation` adopts it
  through the Footer amendment, not through this entry. (#562)
- `FooterNavigationItem` accepts the optional `'aria-current': 'page'`, rendered on that entry's link so the footer
  exposes the current page like TopBar and NavList. The host marks at most one link across the Footer; Footer does
  not infer the current page and adds no visual cue, so sighted users get no indication from the Footer itself. (#559)
- ProjectCard accepts an optional `statusBadge` node, typically a Badge, rendered in a header row at the inline end,
  after the index and eyebrow and before the heading, for a short non-interactive status such as a warning
  "testing" Badge with an alert icon. Without it the card renders as before. Consumers provide short localized
  status text, keep the node non-interactive and own any announcement of status changes. A label wider than the
  card's content box overflows its row, and the card's legacy `overflow: hidden` clips whatever passes the card's
  padding edge, so keep the label short. (#558)
- Carousel supports opt-in `variant='current-emphasis'`: on the default track the current slide gets a brand border
  and glow while its neighbours keep their paint. Every slide then reserves a transparent border and the track gains
  padding for the glow, so slide geometry changes only when opted in; with `trackLayout='full-width'` it resolves to
  `default`. The default appearance is unchanged. (#557)
- `StepMeter` shows a coarse stepped level: a named image (`role="img"`, required `label`) that fills `value` of
  `steps` (default 4, from 1 to 10) steps from the inline start in token-backed brand paint, with a forced-colors
  fallback that keeps filled and empty steps distinct. It is not a measurement, input or live region: the consumer
  owns the level, the wording of `label` and any announcement when the level changes. (#556)
- A NowCard footer may hold one `StepMeter` beside its supporting detail or action; with a meter, keep at most one
  other footer child. NowCard renders no meter itself and gains no prop, and cards without a meter render as before.
  (#556)

### Changed

- `ProjectCardFooter` takes one to three supplied `Button` or `Link` actions instead of one, and its row wraps onto
  further lines in a narrow card. It adds no list semantics, tab stop or whole-card link, and nothing nests: each action
  keeps its own focus and the card still emits no event. The cap of three and unique accessible names within the card
  are yours to keep and are not enforced at runtime; add the project name when the same wording repeats across a
  listing. A single label wider than the card's content box is clipped by the card's legacy `overflow: hidden`, so keep
  labels short or use Button `labelWrap`. A one-action footer renders as before. (#577)
- In link mode `Chip` types `aria-current` as `'page' | 'true'` instead of the full native union, so `step`,
  `location`, `date`, `time`, `'false'` and booleans no longer compile on a link chip. Their runtime behaviour is
  unchanged: the attribute is still forwarded, but it is not painted. (#576)
- SectionNav shows each section's number with at least two digits (`01`, `09`, `10`, `100`) in the raised brand
  colour and its label in uppercase display type, in the disclosure and in every index row. The number is the item's
  position in `items`; the props, the label text and the `onNavigate` payload are unchanged, and each index link's
  accessible name now reads `02 Beta`. Consumer tests that pin an exact link name such as `1 About` must change to
  `01 About`. (#563)
- `FooterNavigation` renders its links with Link `quiet` (neutral text with an underline) instead of `plain`, so the
  link ink and underline colour change for every Footer consumer, with no opt-out prop; the type step and the
  44.8px target recipe are unchanged. It needs Link `quiet` from the same release. (#562)

## 0.10.0

### Added

- Sheets independently support `size='full'`, `titleOverflow='clamp'` and `actionsPlacement='header'`.
  Consumers provide a visible complete-title route usable by keyboard, pointer and touch, manageable actions,
  and clear hit targets and focus rings. In an insufficient host, clamp or header actions may make the overlay
  scroll and move top actions out of view; unchanged sheets keep their existing cap and footer. (#543)
- AlertDialog supports a ready portal `container` and derived or explicit `overlayScope`. Both
  AlertDialog and Dialog independently support a root `pending` lock for their owned dismissal controls.
  Consumers prevent the initiating close and duplicate starts synchronously, and provide progress,
  recovery and any accessible announcements; host-scoped paint remains document-modal. (#544)

## 0.9.0

### Added

- Icon includes the physical `arrow-left` glyph. Applications choose the appropriate direction in
  RTL; it does not mirror automatically. Audit exhaustive `IconName` switches and maps for the new
  member. (#537)

### Changed

- CollapsibleHeader actions use `gap-5` and the Trigger-to-actions row uses `gap-3`;
  PreviewFrame actions and the Sidebar footer also use `gap-5`. These visual spacing changes
  can widen or wrap content. Consumers must provide extra clearance for `sm` action neighbors
  and reserve target space from surrounding controls and clipping. (#550)

## 0.8.0

### Added

- Text supports opt-in single-line truncation with `truncate`. Full content remains in the DOM;
  consumers provide a bounded, shrinkable host and a visible route to the complete text. (#538)

### Fixed

- Standalone IconButton controls provide a centered 44.8px invisible target under default tokens,
  including `lg`, without changing their visible box. Hosts must reserve unobstructed, non-overlapping
  space with a one-token margin above adjacent target outsets. (#540)

### Changed

- IconButton press feedback no longer scales the visible control. Ghost and outline use a pressed
  surface tone and depth; focus remains on the visible box. This changes momentary feedback in consumers. (#540)
- SocialLinks uses at least `gap-5` for `md` and `gap-3` for `lg`; ListItemActions uses `gap-5`.
  These visible spacing changes can widen or wrap consumer layouts. `sm` neighbors need extra clearance. (#540)
- The invisible IconButton target extends past the visible box, so an IconButton flush against the edge of an
  `overflow: auto` or `overflow: hidden` container can create scrollbars or be clipped. Give it clearance or let the
  container overflow visibly. (#540)
- Carousel control spacing and AttachmentField thumbnail-strip spacing increase to `gap-3`;
  AttachmentField root spacing increases to `gap-4`. These visible layout changes protect adjacent targets. (#540)
- ButtonGroup suppresses extended IconButton targets in both variants to preserve compact layout.
  Tabs scroll buttons also suppress them; on touch-capable hybrids those controls can remain about 25.6px,
  while the list also supports dragging. (#540)

## 0.7.1

### Changed

- Published props types include `@classNameAllows` metadata for explicitly documented additional
  `className` CSS properties; runtime behavior and existing prose are unchanged. Refs #530

## 0.7.0

### Added

- AttachmentField accepts `resetKey?: string | number`. Its value at mount does nothing; each later
  change silently clears rejection messages and the hidden status text, without remounting, moving
  focus or changing the list. Bump it after a save, even when the list was already empty.

### Changed

- AttachmentField also empties its hidden status text when a parent externally resets or replaces
  the controlled `value`, so screen-reader users do not land on a stale announcement.

## 0.6.0

### Added

- PhotoFrame accepts `fit: 'cover' | 'contain'` and exports `PhotoFrameFit`. The default `cover`
  keeps existing output unchanged; `contain` shows the whole image inside the reserved frame.

### Fixed

- AttachmentField silently clears rejection messages when a parent externally resets or replaces
  its controlled `value`, without moving focus. An echo of the field's own request, or a filter back
  to the previous list, keeps the messages.

## 0.5.1

- No code changes. Repacked so the peer on `@egdev/tokens` is 0.6.1.

## 0.5.0

### Added

- **AttachmentField** molecule for image attachments: paste from a Textarea, drop or pick files,
  with type, size and count validation, removable thumbnails and screen-reader announcements.
  Works controlled or uncontrolled.
- Panel and Tabs accept `fill`: the component fills a definite-height host, keeps its chrome fixed
  and scrolls its content in a single native scroller with a stable gutter. A fill Tabs nested in
  a fill Panel does not add a second gutter.

### Changed

- **Behavior change:** Tabs no longer honors a consumer-supplied `data-fill` attribute; only the
  component sets it, from `fill`. Use the `fill` prop instead.

## 0.4.0

### Added

- Scrollable Tabs lists fade at edges with hidden content in supporting browsers. Fine-pointer scroll
  buttons page through overflowing lists, hide at the extremes, and remain inert under a hovering
  pointer until it leaves; touch devices do not show the buttons.

### Changed

- Focused tabs in overflowing underline lists now scroll away from the faded edges.
- **Compatibility:** scrollable Tabs lists have an internal scroll-area wrapper, so the tablist is
  no longer a direct child of `.eg-tabs`; selectors relying on that relationship must be updated.
- RTL Tabs require a Radix `DirectionProvider` ancestor; a bare `dir="rtl"` ancestor is not enough.

## 0.3.2

- No code changes. The tarball now ships this `CHANGELOG.md`, and `release:pack` records the release in `release.json` (commit, dirty flag, sha256), so `egdev-ds upgrade` can verify the set and show what changed.

## 0.3.1

### Changed

- **Link has a new default look**: it is underlined at rest in the link color, and hover removes
  the underline instead of changing the color; the arrow keeps its rightward motion. Underlining
  identifies links without relying on color alone. Apps that styled links around the previous
  borderless look should re-check them.

### Deprecated

- Link `variant="underlined"` now renders exactly like the default and is deprecated; it will be
  removed in a later major. Remove the prop when convenient.

## 0.3.0

### Added

- Tabs `variant="outline"`: a recessed well whose selected tab shows an accent border and the chip
  sheen over surface-1. It follows a runtime accent from `createAccentTheme` and supports
  `fullWidth` and `labelWrap` like the segmented variant.

### Changed

- Chip's pressed state follows the runtime accent: its border uses `--color-state-selected` and
  its sheen and glow recolor with `@egdev/tokens` 0.5.0. The default red rendering is unchanged.
- **ColorSwatchGroup has a new default look**, the circular accent picker used by Quorb and Nexo:
  38.4px circular swatches in a 44.8px target, visually hidden option labels (accessible names are
  kept), a hairline ring per swatch, a neutral surface gap plus `fg-default` ring for the selected
  swatch instead of the check mark, a distinct offset focus ring, and the custom color control as
  a spectrum circle with a plus badge in the same row. RadioGroup semantics, the custom color input
  and the `<output>` are unchanged. Apps that relied on the visible labels or the check should
  re-check their layouts.

### Fixed

- Dialog and AlertDialog headers align in every variant and both header layouts: the Dialog title's
  first line is centred on the dismiss icon, the description sits `--space-2` from the title, the
  description (inline) and status text share the title's last baseline, including multi-line
  titles, and the title and description no longer inherit browser heading and paragraph margins.
  This changes the **default AlertDialog** (stacked) rendering, where the description now sits
  closer to the title, and inline headers now keep a `--space-2` gap between the title and the
  status.

## 0.2.0

### Added

- `ColorSwatchGroup` molecule: preset swatches on Radix RadioGroup plus an optional native custom
  color input, controlled through `value` / `onValueChange`.
- `AppIcon` atom: square app identity with an image or initials.
- Dialog: `container` placement for portalled content, `compact` body padding, and
  `headerLayout` (`'inline'` default) to stack the title and description.
- AlertDialog: `headerLayout` (`'stacked'` default, its existing rendering; `'inline'` opt-in).
- Panel: opt-in `accentEdge="start"` decoration that follows a runtime accent and mirrors in RTL;
  compact Heading recipe for Panel band headers.
- Tabs `fullWidth` and `labelWrap`; Button `labelWrap`; Carousel full-width track; Field
  `choice-trailing` layout; PageHeader `leadingAction` and `lede`; SelectTile text-only variant;
  SectionHeader per-run `lang`; Text body recipes and `foreground` tones; Collapsible header
  actions, padding, presence and motion; Icon `download` and `external-link` glyphs.
- TopBar end slot, scroll glass and app-header finish; Sidebar and NavList adopt the Antena
  desktop navigation recipe.
- Declare the tested React peer range `^18.3.1 || ^19.3.0`.

### Changed

- Switch, Slider, RadioGroup, Tabs, Input and Link use the new semantic contrast roles from
  `@egdev/tokens` 0.4.0. Rendered colors are unchanged except the **segmented Tabs selected
  state**, which now has a red border and tint. Apps that restyled these defaults with scoped
  overrides should re-check them, preferably by overriding the role variables instead.
- Coarse-pointer (touch) targets now resolve to 44.8px instead of 35.2px for Field `choice` rows,
  Chip and ChipGroup, SearchTrigger (including compact width), Table sort and selection controls,
  and the Slider hit area. Fine-pointer sizes are unchanged; touch layouts may grow slightly.

### Fixed

- Carousel keeps its native listeners on the latest render and aligns slides with absolute,
  tolerant scrolling, so a controlled Carousel no longer jumps to the last slide in WebView2.
- The Switch thumb mirrors in right-to-left contexts.

## 0.1.0

- First versioned release of the component library: primitives, atoms, molecules, organisms and
  templates built on Radix UI, with the compiled `./styles.css` stylesheet.
