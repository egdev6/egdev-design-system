# Changelog

## Unreleased

### Added

- Publish catalog surface marks and generate web or app guides with `egdev-system-md --surface`.
  Omitting the option preserves the full guide. (#789)

### Fixed

- Split grouped catalog names in linear time, so long runs of spaces no longer stall guide rendering. (#789)

## 0.33.2

### Changed

- Record `@egdev/ui` with the whitespace-compacted stylesheet in the artifact identity. No
  contract changes. Refs #766.

## 0.33.1

### Changed

- Look up the shared 93% Pulso canvas overlay fill in the Pulso token scope. The default
  overlay token fact is unchanged. (#780)

## 0.33.0

### Added

- Look up the 10px micro typography recipe, AppIcon's `xs` preset and the shared
  `xs | sm | md | lg | xl` size convention in the generated reference. (#752)
- Discover Table body-cell alignment, the proposed `table-cell-vertical-alignment` convention,
  and the Kbd and ShortcutRecorder size presets in `design-system.json` and `system.md`. The
  Table caption guidance now describes the no-gap `hideLabel` behavior. (#776)

### Changed

- Look up the TabBar and CommandPalette focus utilities in `design-system.json`, including
  the forced-colors outlines and the CommandPalette focus underline. (#758)

## 0.32.0

### Changed

- Describe GaugeGroup `decorative`, the Pressable v0.2 orb composition and the widened `decorative`
  naming convention in `design-system.json` and `system.md`. (#746)

## 0.31.0

### Added

- Look up the `Pressable` primitive, its required accessible label, Slot composition and `md`/`full`
  `radius` presets in `design-system.json` and `system.md`. (#741)

## 0.30.0

### Added

- Look up the `Flag` atom and its required country `code` in `design-system.json` and
  `system.md`. (#740)

## 0.29.1

### Changed

- Find the Carousel rail's smooth control and keyboard navigation and reduced-motion fallback in
  the `trackLayout` reference. Prop names, types and defaults are unchanged. (#736)
- Look up the Pulso-only display-show cap for Closing `show` titles in `design-system.json` and
  `system.md`. Grafito and the `hero` recipe are unchanged. (#737)

## 0.29.0

### Added

- Look up ProgressBar fill color and GaugeGroup per-reading arc color in `design-system.json`
  and `system.md`, including the shared `color` convention, hex-only inputs and state paint
  precedence. (#724)
- Find the `tiktok` and `discord` Icon names in both references. (#725)
- Look up LanguageSwitcher's flags-only `hideLabel` option and its `false` default. (#729)
- Find the rail-only Carousel `fadeEdges`, `hideScrollbar` and `coverflow` options and their
  `false` defaults. (#731)
- Look up the trailing Tabs `actions` slot and how it composes with the tablist, scroll controls
  and full-width panels. (#732)

### Changed

- Find red-250, the updated Pulso raised brand role, and the Badge, NowCard and ArticleFeature
  brand-ink recipes in the token inventory and generated system reference. (#726) (#727)

### Fixed

- Follow `components[].composedOf` to public parts rendered through namespace imports, such as
  `<SlotPrimitive.Slot>`: Button, IconButton, Link, ArticleFeature and ArticleFeatureCover list
  `Slottable`, and Field lists `Slot`.

## 0.28.0

### Added

- Look up compact swatches, visually hidden value output, and compact rings in
  `design-system.json` and `system.md`. The artifact documents ColorSwatchGroup `size` and
  `hideValue` and GaugeGroup `density`, including defaults and supported enum values. (#710)

## 0.27.0

### Added

- Look up complete enum prop value lists, one-line component summaries, and prop-naming meanings
  in `design-system.json` and `system.md`. The catalog distinguishes compositions, absorbed rows,
  families and retired rows, with family exports, replacements, retirement record paths and legacy
  labels where applicable. The JSON also includes prop-naming aliases when non-empty. The fields
  are additive; `schemaVersion` stays `1.0.0`. (#709)

### Changed

- The artifact and reference include the named stacking layers and report `@egdev/tokens` 0.14.0
  and `@egdev/ui` 0.24.0.

## 0.26.1

### Changed

- Component entries in `design-system.json` list the forced-colors focus outline classes that
  `@egdev/ui` 0.23.1 adds to its components (see its changelog). The artifact now reports
  `@egdev/ui` 0.23.1. The artifact schema is unchanged. Refs #553.

### Upgrade notes

- If a local script of your app also prepends the `design/system.md` header, delete that step:
  since 0.15.0, `egdev-system-md --write` writes the header itself, so the file carries it twice
  and `egdev-system-md --check` fails. The README has the three steps
  ([Upgrading from a local `design/system.md` script](README.md#upgrading-from-a-local-designsystemmd-script)).

## 0.26.0

### Added

- Look up `--color-bg-pulso-icon-button`, `--text-pulso-nav-link`,
  `--text-pulso-nav-link--font-weight` and `--size-pulso-dock-row-min` in the Pulso scope of the
  artifact and generated reference.

### Changed

- Component entries and the generated reference describe Pulso glass that applies by default
  inside its bounded and support gates, with reduced transparency and forced colors as
  overrides. They also describe the flat Pulso outline `IconButton` and the Pulso finishes of
  `PhotoFrame`, `TopBar`, `LanguageSwitcher` and `SectionNav`. The artifact now reports
  `@egdev/tokens` 0.13.0 and `@egdev/ui` 0.23.0, and the `SectionNav` entry no longer lists
  `sectionNavRowNumberVariants`. The artifact schema is unchanged. Refs #698.

## 0.25.0

### Changed

- Look up the `Sidebar` bottom toggle row and start-anchored icon rail, `NavList` entry spacing
  and rail divider sizing, and the 54-name `Icon` set in `design-system.json` and the generated
  reference. The artifact now reports `@egdev/ui` 0.22.0, and in the `Sidebar` entry
  `sidebarToggleRowVariants` replaces `sidebarToggleVariants`. The artifact schema is unchanged.
  Refs #676, #697.

## 0.24.0

### Removed

- `design-system.json` and the generated reference no longer describe `ModuleRail` or
  `moduleRailVariants`: their component entries are gone, `AppShell` composes only `Sidebar` and
  `TabBar`, and the prop-naming conventions no longer cite them. The catalog still lists
  `ModuleRail`, marked as not exported. Look up `Sidebar` and compact `NavList` for icon-rail
  navigation. The artifact schema is unchanged. Refs #676, #695.

## 0.23.0

### Added

- Look up `ShortcutRecorder` and its value, error and message conventions in `design-system.json`
  and the generated reference.

### Changed

- The `Field` entry documents `ShortcutRecorder` as a supported child in stacked layout. The
  artifact schema is unchanged.

## 0.22.0

### Added

- Look up `Sidebar` collapse controls, numeric `GaugeGroup` sizing and `hideList`, and the
  `Field` `aside` slot in the artifact and generated reference, alongside their approved
  prop-naming conventions.

### Changed

- The component reference documents compact `NavList` navigation, the `AppShell` bottom
  navigation composition and rich `FieldMessage` descriptions. The artifact schema is unchanged.

## 0.21.0

### Added

- Look up `--shadow-pulso-tip-poster` in the Pulso scope of the artifact and generated reference.

### Changed

- Component entries and the generated reference describe the updated Pulso finishes for
  `ListItem`, `LanguageSwitcher`, `ArticleFeature` and `TipCard`. The artifact schema is unchanged.

## 0.20.0

### Removed

- `design-system.json` and the generated reference no longer describe AmbientBackground,
  HomeTemplate, HomeTemplateAnchor, Isotipo3D or ScrollReveal. Find their specs and examples in
  egdev-website, the only consumer of those effects. The artifact schema is unchanged. See the
  [extraction decision](../../docs/DECISIONES.md#egdeveffects-moves-to-egdev-website-3-december-2026).
  Refs #683, #684.

## 0.19.0

### Added

- Look up 29 Pulso-scoped tokens for glass, the carousel rail, the section dock and component
  layouts in the artifact and generated reference.

### Changed

- The reference reports the warm ambient base and updated Pulso component anatomy, including
  glass for TopBar and SectionNav and the full-bleed Carousel rail. The artifact schema is
  unchanged.

## 0.18.0

### Added

- Look up Pulso's scoped radius, spacing, icon size, gutter, navigation height and focus-color
  values alongside the Grafito defaults in the artifact and generated reference.

### Changed

- The reference reports revised Pulso typography values and the focus recipe's canvas and ring
  tokens. The desktop Hero media-query override is not included; use `@egdev/tokens` for the
  responsive CSS.
- The component reference documents the Pulso `WebTemplate` clearance rule and the updated
  `LiveBandVod` recording-card anatomy. The artifact schema is unchanged.

Refs #665, #666, #667.

## 0.17.0

### Added

- Published the Switch `size` prop, its track and thumb recipes, and the updated catalog and generated reference. (#669)
- Published the six default-scope row typography tokens in the artifact inventory and generated reference. (#668)
- Published `SectionPanel` with its catalog entry, native landmark contract, and prop metadata. (#624)

### Changed

- The row typography tokens also support scoped label, message and `eg-field-readout` styling in any Field layout. (Refs #668)
- The Icon reference now describes a 52-glyph set. Its required `name` prop remains an `enum` without a list of
  literal values. (Refs #605)

- The NavList reference documents action buttons alongside destination links, distinguishes their current-state
  literals, and preserves link-only navigation and language metadata. (#605)

## 0.16.0

### Added

- The artifact and reference document the eyebrow-only `Text tone="flood"` option and its shared label and diamond ink
  for an opaque flood band. Other Text recipes and Heading behavior are unchanged. (#398)
- The artifact and generated reference describe the `CommunityCardMarkImage` part, its four required inputs and its
  contained image recipe. (#397)
### Changed

- The artifact and reference document the `SectionShell` height prop and sizing recipes, including the viewport
  default and the approved `section-height` naming convention. (#621)
- Publish the optional `ArticleFeatureCover.coverMark` prop, its marked layout recipes and the approved
  `decorative-cover-mark` naming convention. (#619)
- The artifact and system reference document Countdown's optional `actions` slot, its layout utilities and its use of
  the existing `trailing-actions` convention. (#622)
- The artifact and reference publish the optional `LiveBandVod` preview props and their approved naming
  conventions. `LiveBand` remains the single catalog entry. (#620)
- The Carousel contract and recipes document the centered rail, its emphasis and focus states, and the optional
  trailing header action. The existing layouts and defaults remain published. (#617)
- TipCard publishes its optional opaque caption overlay, unchanged default treatment and reused `visual-treatment`
  convention. (#618)
- The artifact and reference document the optional `DialogContent.onCloseAutoFocus` callback and its scoped
  naming convention. Dialog defaults and the other modal APIs are unchanged. (#390)
- The artifact and reference include TopBar's opt-in compact navigation and record its Dialog, trigger
  and icon composition separately from the MobileMenu recipe. (#390)
- The artifact and reference include `LanguageSwitcher`, its named-pair and item conventions, and the optional
  native language metadata on `NavListLink`. (#391)
- Describe the optional Pulso token scope separately from the unchanged default token rows.
- Add the Pulso typography and usable content cap overrides to the artifact and Markdown reference (#612).

## 0.15.3

### Changed

- The artifact and reference carry the new `Logo` size classes of `@egdev/ui` (`h-9`, `h-10`, `h-11`); no prop, recipe
  or other entry changes. (#598)

## 0.15.2

### Fixed

- An anatomy utility without tokens now ends its `design/system.md` line at the arrow (`flex →`) instead of with a
  trailing space, so the reference has no trailing whitespace and apps no longer need to normalize it. The same text
  reaches the MCP `get_design_system_md` output. (#590)

## 0.15.1

### Changed

- The artifact and reference record `@egdev/effects` 0.2.16; no prop, recipe or other entry changes. (#585)

## 0.15.0

### Added

- `egdev-system-md --write` starts `design/system.md` with the DS051 header line and one empty line, so
  `egdev-ds doctor` checks the file and an app needs no local sync script. The line is
  `<!-- Generated from EGDEV design system <commit>; … -->`; the commit is the one in the vendored `@egdev/system`
  tarball name (`egdev-system-<version>-<commit>.tgz`) that `package.json` lists in `dependencies` or `devDependencies`,
  or the new `--commit <sha>` option (7 to 40 lowercase hex digits; any other value is a usage error).
  `renderSystemMd`, `packages/system/system.md`, `pnpm system:docs` and the MCP output are unchanged. (#588)

### Changed

- Without a vendored commit, `egdev-system-md --write` still writes the reference without a header and exits 0, and now
  prints a notice on stderr (`egdev-system-md: no vendored @egdev/system commit found; …`). `--check` compares the
  same content `--write` would write, so an app with a vendored tarball sees its `design/system.md` as stale until
  `--write` runs once more; its exit codes and messages are unchanged. (#588)
- The artifact and reference carry the lighter `Logo` wordmark data of `@egdev/ui` (relative commands, 1-decimal
  coordinates); no prop, recipe or other entry changes. (#586)

## 0.14.1

### Changed

- The source-derived artifact and reference carry the amended `children` description of `Prose`; no prop, recipe or
  other entry changes. (#580)

## 0.14.0

### Added

- The source-derived artifact and reference include `Grid` and `GridItem` (their props and static recipes), the four
  new naming concepts and their reused conventions, and the catalog rows; existing props and recipes are unchanged.
  (#395)

## 0.13.0

### Added

- The source-derived artifact and reference include `NowCard`'s `statusPresentation` prop (default `badge`), the
  amended `statusBadge` description, the status-band recipe lines and the `leading-status-presentation` naming concept
  (approved, with its receipt); other props and recipes are unchanged. (#564)
- The source-derived artifact and reference describe `ProjectCardFooter` as holding one to three supplied actions (the
  part and `children` descriptions) and list `flex-wrap` in its `projectCardFootVariants` recipe; no prop, recipe axis
  or export is added. (#577)
- The source-derived artifact and reference list the current-state utilities of `Chip`'s link recipe (`chipVariants`
  `mode=link`: the `aria-current` `page` and `true` paint, focus ring and forced-colours outline). The narrowed
  `aria-current` declaration is not a separate prop row, because docgen merges it into the native attribute that the
  artifact's own-prop filter omits; existing props and recipes are unchanged. (#576)
- The source-derived artifact and reference include the `titleVariant` prop of `Hero`, `Closing`, `ChapterBreak` and
  `LabStage` (default `hero`) and the `heading-title-variant` naming concept (approved, with its receipt); existing
  props and recipes are unchanged. (#560)
- The source-derived artifact and reference list the `GalleryLightbox` composition recipe in the catalog, composed from
  Dialog, Carousel and PhotoFrame and not exported; no prop, recipe or other entry changes. (#575)
- The source-derived artifact and reference include `Embed` (its six props and static recipes), the
  `unavailable-content-fallback` naming concept (approved, with its receipt) and Embed among the users of two reused
  conventions. (#574)
- The source-derived artifact and reference include `Pagination` (its six props and static recipes), the `page-count`
  and `page-href` naming concepts (approved, with their receipt) and Pagination among the users of four reused
  conventions. (#571)
- The source-derived artifact and reference include `DetailHeader` (its props, static recipes and `classNameAllows`
  width set), the `content-metadata`, `content-tags` and `external-links` naming concepts (approved, with their
  receipt) and DetailHeader among the users of six reused conventions. (#572)
- The source-derived artifact and reference include `Breadcrumb` (its `items`, `label` and `onNavigate` props, the
  `BreadcrumbItem` entry type and its static recipes) and its usages of the approved `accessible-name`,
  `collection-items` and `navigation-intent` conventions. (#570)
- The source-derived artifact and reference include `EmptyState` (its props, static recipes and `className`
  allowance) and its five reused naming conventions. (#573)
- The source-derived artifact and reference include `Prose` (its props and static descendant recipe), the
  `--container-prose` token and the two reused naming conventions. (#569)
- The source-derived artifact lists `classNameAllows` for `HomeTemplateAnchor` (the thirteen published width, height
  and aspect-ratio properties); no prop, recipe or other entry changes. (#566)
- The source-derived artifact and reference include SectionNav's number and label recipes and the `items` description
  of its zero-padded numbers; existing props are unchanged. (#563)
- The artifact and design reference include Footer's `wrap` and `register` props, its `register` recipe axis and
  `footerWrapVariants`, and the `section-register` and `section-content-wrap` conventions widened to Footer; existing
  props and recipes are unchanged. (#561, #565)
- The artifact and design reference include Link's `quiet` variant: the widened `variant` description, a `quiet`
  entry in the recipe anatomy and the ink listed per variant, so the shared `linkVariants` base no longer carries
  `text-link-default`; every other Link prop is unchanged. (#562)
- The source-derived artifact and reference include ProjectCard's `statusBadge` slot and its
  `leading-status-badge` usage. (#558)
- The artifact and design reference include Carousel's `variant` prop and its current-slide emphasis recipes;
  existing props and recipes are unchanged. (#557)
- The source-derived artifact and reference include `StepMeter` (its props and static recipes), the `step-count`
  naming concept (approved, with its receipt) and the refreshed NowCard footer description. (#556)

## 0.12.0

### Added

- The source-derived artifact and reference include Dialog sheet layout options and their proposed naming
  concepts; the centered defaults, reserved `className` properties and sibling APIs remain unchanged. (#543)
- Record AlertDialog's container and overlay scope, both modal roots' independent pending-action
  props, their approved naming conventions and current source evidence. (#544)

## 0.11.0

### Fixed

- Attribute shared CVA recipes to the individual components that use them instead of every export
  from the same types file. (#547)

## 0.10.0

### Added

- The artifact and design reference include Text's `truncate` prop and the approved
  `single-line-text-truncation` convention. (#538)

### Changed

- Refreshed IconButton target and press recipes, composition spacing, and the documented ButtonGroup
  and Tabs target exceptions from the current UI sources. (#540)

## 0.9.0

### Added

- The artifact exposes each component's explicitly permitted additional `className` CSS properties
  as optional `classNameAllows` metadata. Refs #530

## 0.8.0

### Added

- The artifact and design reference include AttachmentField's `resetKey` prop and the
  `transient-feedback-reset-key` convention.

## 0.7.0

### Added

- The artifact and design reference include PhotoFrame's `fit` prop and the `image-fit` convention.

## 0.6.1

- Regenerate the artifact and design reference for the `@egdev/tokens` 0.6.1, `@egdev/ui` 0.5.1 and
  `@egdev/effects` 0.2.5 package versions.

## 0.6.0

### Added

- The artifact and design reference include AttachmentField, the Panel and Tabs `fill` props, the
  `host-fill` convention and four AttachmentField conventions.

## 0.5.0

### Added

- The artifact and design reference include the `--mask-scroll-fade-inline` token and updated Tabs
  anatomy.

### Fixed

- Same-file class constants now resolve in the artifact: Link, Panel parts and Textarea gain visual
  facts, while spurious unresolved entries disappear from Field, Surface and Tabs.

## 0.4.2

- No code changes. The tarball now ships this `CHANGELOG.md`, and `release:pack` records the release in `release.json` (commit, dirty flag, sha256), so `egdev-ds upgrade` can verify the set and show what changed.
- Regenerate the artifact for the 0.5.1/0.3.2/0.2.2 package versions.

## 0.4.1

- Regenerate the artifact and design reference for `@egdev/ui` 0.3.1 (Link underlined at rest,
  underline removed on hover, deprecated `underlined` variant) and `@egdev/effects` 0.2.1.

## 0.4.0

- Regenerate the artifact and design reference for `@egdev/ui` 0.3.0 and `@egdev/tokens` 0.5.0:
  the Tabs `outline` variant, the ColorSwatchGroup picker look, the aligned Dialog and AlertDialog
  headers, the `--gradient-spectrum` token and the current package versions.
- The artifact test derives its naming types and token count from their sources, so it no longer
  needs hand-edited expectations when tokens or prop names change.

## 0.3.0

- Regenerate the artifact and design reference for `@egdev/ui` 0.2.0 and `@egdev/tokens` 0.4.0:
  new components and props (ColorSwatchGroup, AppIcon, Dialog and AlertDialog `headerLayout`,
  Panel `accentEdge` and the other 0.2.0 additions), the semantic contrast role tokens and the
  Antena navigation recipes.

## 0.2.0

- Compact the generated artifact without changing its JSON schema or consumers, and enforce a 768 KiB shipped JSON budget.
- Include source-rendered Logo mark and wordmark SVG assets with token inks in the artifact and design reference.
- Add reviewed card composition and Hero supplementary-content guidance with public-export drift validation.
- Add a static artboard token self-check with auditable traces and explicit gaps.
- Expose source-derived typography roles and token references in the artifact and generated design reference.
- Include source-derived template and section layout, CSS and custom-property facts in the artifact and design reference; mark dynamic class expressions unresolved.
- Lead the design reference with organisms-first composition and proposal guidance; expose source-derived component composition and catalog slots.
- Expose source-derived compound component parts and their documented children in the artifact and generated system reference.
- Add source-derived per-component visual anatomy and Surface usage to the artifact and generated reference.

## 0.1.0

- Introduce the versioned design-system data artifact.
