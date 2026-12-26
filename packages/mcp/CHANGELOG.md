# Changelog

## Unreleased

### Added

- Scope `get_design_system_md` and `find_capability` to web or app plus common components.
  Capability search continues to support the independent `register` option. (#789)

## 0.6.9

### Changed

- Pin the updated `@egdev/system` artifact; tools and schemas are unchanged. Refs #766.

## 0.6.8

### Changed

- Discover the shared Pulso canvas overlay fill through the updated system artifact.
  The tools and schemas are unchanged. (#780)

## 0.6.7

### Changed

- Look up the micro typography tokens, AppIcon's `xs` preset and the widened size convention
  through the updated system artifact. Tools and schemas are unchanged. (#752)
- Look up Table's no-gap caption behavior and body-cell alignment, plus the compact Kbd and
  ShortcutRecorder presets, in the system artifact. Tools and schemas are unchanged. (#776)

## 0.6.6

### Changed

- Look up GaugeGroup `decorative` and the widened `decorative` naming convention in the pinned
  `@egdev/system` 0.32.0 artifact. The README examples match; tools and schemas are unchanged.
  Refs #746.

## 0.6.5

### Changed

- Look up `Pressable` and its `md` and `full` radius presets in the pinned `@egdev/system`
  0.31.0 artifact. The README examples match; tools and schemas are unchanged. Refs #741.

## 0.6.4

### Changed

- Look up the `Flag` atom and its required country `code` in the pinned `@egdev/system`
  0.30.0 artifact. The README examples match; tools and schemas are unchanged. Refs #740.

## 0.6.3

### Changed

- Look up smooth Carousel rail navigation and the Pulso Closing `show` title cap in the pinned
  `@egdev/system` 0.29.1 artifact. The README examples match; tools and schemas are unchanged.
  Refs #736, #737.

## 0.6.2

### Changed

- Look up new series color options, social glyphs, flags-only language links, Carousel rail
  options, Tabs actions and red-250 brand ink with the pinned `@egdev/system` 0.29.0 artifact.
  The README examples and search totals match; tools and schemas are unchanged. Refs #724, #725,
  #726, #727, #729, #731, #732.

## 0.6.1

### Changed

- Look up the expanded ColorSwatchGroup and GaugeGroup APIs with the pinned `@egdev/system`
  0.28.0 artifact. The README examples and search totals match; tools and schemas are unchanged.
  Refs #710.

## 0.6.0

### Changed

- `find_capability` checks published enum values and explains why catalog entries are not
  exported, with replacement exports and record links for retired entries. Legacy labels point
  to successors rather than exports. Lookup results include component excerpts and prop-naming
  meanings, and `list_components` reports published catalog statuses. These details come from
  `@egdev/system` 0.27.0. Refs #709.

### Fixed

- `find_capability` now returns `found` instead of `not_found` for `Text.variant=eyebrow`.
  `Gauge.size=banana` and other value claims on non-enum unions with a named type now return
  `unverifiable` instead of `found`. Refs #709.

## 0.5.0

### Added

- `find_capability` searches the installed artifact, with no network and no model, for a component, prop,
  variant value, composition or token that fits a need, or checks an exact claim such as `Button` with
  `variant` `danger`. When nothing matches it returns an explicit `available: false` with guidance. (#702)
- `draft_consumer_request` returns the title and Markdown body of a Consumer request issue in the form's
  exact shape, with warnings for text that prescribes a solution. It never opens or edits an issue. (#702)

### Changed

- The five existing tools (`list_components`, `get_component`, `get_tokens`, `get_material_recipe` and
  `get_design_system_md`) now describe themselves in `tools/list`, and all seven tools are annotated
  read-only, idempotent and closed-world (`readOnlyHint`, `idempotentHint`, `openWorldHint: false`).
  Results and input schemas are unchanged. Refs #702.

## 0.4.30

- `get_component` now returns the forced-colors focus outline classes that `@egdev/ui` adds to its
  components, backed by `@egdev/system` 0.26.1. Every response's `designSystem` identity, and the
  `get_design_system_md` reference, report `@egdev/ui` 0.23.1. No tool or schema change.
  Refs #553.

## 0.4.29

- `get_design_system_md` now lists four new Pulso tokens. It and `get_component` describe Pulso
  glass that applies by default, the flat Pulso outline `IconButton` and the updated Pulso
  `PhotoFrame`, `TopBar`, `LanguageSwitcher` and `SectionNav` finishes from `@egdev/system`
  0.26.0, and every response's `designSystem` identity reports `@egdev/tokens` 0.13.0 and
  `@egdev/ui` 0.23.0. No tool or schema change. Refs #698.

## 0.4.28

- `get_component` and `get_design_system_md` now describe the `Sidebar` bottom toggle row and
  start-anchored icon rail, spaced `NavList` entries and the 54-name `Icon` set from
  `@egdev/system` 0.25.0, and every response's `designSystem` identity reports `@egdev/ui`
  0.22.0. No tool or schema change. Refs #676, #697.

## 0.4.27

- `get_component` no longer returns `ModuleRail`, and `list_components` reports it as unavailable,
  following `@egdev/system` 0.24.0. Look up `Sidebar` and compact `NavList` for icon-rail
  navigation. No tool or schema change. Refs #676, #695.

## 0.4.26

- Look up `ShortcutRecorder` and its `Field` integration with component queries and
  `get_design_system_md`, now backed by `@egdev/system` 0.23.0. No tool or schema change.

## 0.4.25

- `get_design_system_md` and component queries now describe collapsible `Sidebar` navigation,
  numeric `GaugeGroup` sizing and rich `Field` descriptions from `@egdev/system` 0.22.0.
  No tool or schema change.

## 0.4.24

- `get_design_system_md` serves the updated Pulso component reference and poster shadow
  token from `@egdev/system` 0.21.0. Component queries use the same artifact. No tool or
  schema change.

## 0.4.23

- `get_design_system_md` and component queries use `@egdev/system` 0.20.0 and no longer include
  the effects components moved to egdev-website. See the
  [extraction decision](../../docs/DECISIONES.md#egdeveffects-moves-to-egdev-website-3-december-2026).
  No tool or schema change. Refs #683, #684.

## 0.4.22

- `get_design_system_md` serves the updated Pulso reference from `@egdev/system` 0.19.0. Token
  and component queries use the same artifact, and README examples and response digests match.
  No tool or schema change.

## 0.4.21

- `get_design_system_md` serves the Pulso token and component updates from `@egdev/system`
  0.18.0. The README examples and response digests match that artifact. No tool or schema change.
  Refs #665, #666, #667.

## 0.4.20

- Refresh the pinned `@egdev/system` artifact to 0.17.0: NavList action entries, SectionPanel,
  Switch size presets, the four section glyphs and the row type scale appear in the reference.
  No tool or schema change. Refs #605, #624, #668, #669.

## 0.4.19

- The component and reference tools expose the optional `LiveBandVod` preview props from the refreshed
  system artifact. No tool or schema change. (#620)
- Expose the Pulso scope in `get_design_system_md`; `get_tokens` still queries default rows.

## 0.4.18

- No code changes. Depend on `@egdev/system` 0.15.3 so every tool serves the current artifact.

## 0.4.17

- `get_design_system_md` returns the reference without trailing whitespace on anatomy lines; depend on
  `@egdev/system` 0.15.2. (#590)

## 0.4.16

- No code changes. Depend on `@egdev/system` 0.15.1 so every tool serves the current artifact.

## 0.4.15

- No code changes. Depend on `@egdev/system` 0.15.0 so every tool serves the current artifact.

## 0.4.14

- No code changes. Depend on `@egdev/system` 0.14.1 so every tool serves the current artifact.

## 0.4.13

- No code changes. Depend on `@egdev/system` 0.14.0 so every tool serves the current artifact.

## 0.4.12

- No code changes. Depend on `@egdev/system` 0.13.0 so every tool serves the current artifact.

## 0.4.11

- No code changes. Depend on `@egdev/system` 0.12.0 so every tool serves the current artifact.

## 0.4.10

- No code changes. Depend on `@egdev/system` 0.11.0 so every tool serves the current artifact.

## 0.4.9

- No code changes. Depend on `@egdev/system` 0.10.0 so every tool serves the current artifact.

## 0.4.8

- No code changes. Depend on `@egdev/system` 0.9.0 so every tool serves the current artifact.

## 0.4.7

- No code changes. Depend on `@egdev/system` 0.8.0 so every tool serves the current artifact.

## 0.4.6

- No code changes. Depend on `@egdev/system` 0.7.0 so every tool serves the current artifact.

## 0.4.5

- No code changes. Depend on `@egdev/system` 0.6.1 so every tool serves the current artifact.

## 0.4.4

- No code changes. Depend on `@egdev/system` 0.6.0 so every tool serves the artifact with
  AttachmentField and the `fill` props.

## 0.4.3

- No code changes. Depend on `@egdev/system` 0.5.0 so every tool serves the updated artifact.

## 0.4.2

- Depend on `@egdev/system` 0.4.2. The tarball now ships this `CHANGELOG.md`.

## 0.4.1

- Depend on `@egdev/system` 0.4.1: every tool serves the artifact for `@egdev/ui` 0.3.1.

## 0.4.0

- Depend on `@egdev/system` 0.4.0: every tool serves the artifact for `@egdev/ui` 0.3.0 and
  `@egdev/tokens` 0.5.0.

## 0.3.0

- Depend on `@egdev/system` 0.3.0: every tool serves the artifact for `@egdev/ui` 0.2.0 and
  `@egdev/tokens` 0.4.0.
- Document schema-checked usage examples for every tool.

## 0.2.0

- Depend on `@egdev/system` 0.2.0: every tool, including `get_design_system_md`, now serves the richer artifact (compound parts, visual and layout anatomy, typography roles, composition guide and recipes, Logo assets).

## 0.1.0

- Add an offline stdio MCP server for the versioned design system artifact.
