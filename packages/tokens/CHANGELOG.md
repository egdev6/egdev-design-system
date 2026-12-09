# Changelog — `@egdev/tokens`

All notable changes to this package are documented here, newest first. Versions follow the
[0.x policy](../../docs/distribution/versioning.md) of this repository, and every version ships as
a local tarball from `pnpm release:pack`.

## Unreleased

### Fixed

- Match shared Pulso overlays to the page with a 93% black canvas fill and a solid canvas
  token fallback. Grafito keeps the 93% level-2 fill. (#780)

## 0.16.0

### Added

- Use `--text-micro` (10px) and its line-height, weight and tracking companions for decorative
  monograms only. Tailwind exposes the same recipe as `text-micro`. (#752)
- Read package metadata through `@egdev/tokens/package.json`. (#756)

### Changed

- Mark CSS imports as side effects so bundlers retain them even when JavaScript imports are
  unused. Compiled output is unchanged: 20,154 bytes of CSS and 6,123 bytes of accent JavaScript.
  The original #756 measurement put the tarball at 28,575 bytes before and 28,703 after. (#756)

### Fixed

- Use 93% of level 2 for floating surfaces in Grafito and Pulso, with a solid level-2
  fallback when color mixing is unavailable. This improves contrast over light content. (#728)

## 0.15.0

### Added

- Use `--color-primitive-red-250` (`#FF7A93`) in native CSS or via Tailwind color utilities
  such as `text-primitive-red-250`. (#726)

### Changed

- Pulso raised brand text and default links use red-250. Grafito's raised brand role and
  the danger palette are unchanged. (#726)

## 0.14.0

### Added

- Use the same nine named stacking layers in every register, from `--z-index-base` to
  `--z-index-tooltip`, in native CSS or through Tailwind `z-<layer>` utilities. Integers from
  0 to 9 and negative integers remain available for local stacking. (#708)

## 0.13.0

### Added

- Use four new Pulso-scoped tokens to match the Pulso reference: `--color-bg-pulso-icon-button`
  (the white .03 fill of the outline icon button), `--text-pulso-nav-link` (15px) and
  `--text-pulso-nav-link--font-weight` (600) for `TopBar` navigation links, and
  `--size-pulso-dock-row-min` (41px, the minimum block size of an open dock list row on fine
  pointers). All four are scoped to Pulso; default token values are unchanged. (#698)

## 0.12.0

### Added

- Use `--shadow-pulso-tip-poster` for elevation without glow on Pulso overlay tip posters.
  The token is scoped to Pulso; default token values are unchanged. (#688)

## 0.11.0

### Added

- Use 29 new Pulso-scoped tokens for glass, the carousel rail, the section dock, photo captions,
  community cards, Closing layout and TerminalCard width. Grafito token values are unchanged.

### Changed

- Pulso's ambient layer now uses the warm `#060103` base instead of black, without adding
  grain. (#610)

## 0.10.0

### Changed

- Pulso uses the reference radii, spacing steps, icon size, gutters and navigation height instead
  of the previous ×0.8 scale. Its typography scale also follows the reference. Recheck layouts
  that compensated for the smaller geometry.
- Pulso now shows a white focus ring with a black gap. Grafito's default geometry, typography and
  focus colors are unchanged.

### Fixed

- A runtime accent that sets `--color-focus-ring` now repaints every `shadow-focus` user in its
  scope, including IconButton, SearchTrigger and inputs, not just styles that read
  `var(--shadow-focus)` directly. Review that override if you expect Pulso's white focus ring.

Refs #665, #666, #667.

## 0.9.0

- Added `--text-row-label` and `--text-row-description` with line-height and font-weight companions in both CSS exports. (#668)

## 0.8.0

- Add the opt-in Pulso document register to both CSS exports. Grafito remains the default.
- Restore the website type steps and provide a 1200px usable content cap in Pulso only (#612).
- Add the Pulso-only `--container-footer-motto` (`18ch`) for the Footer motto, measured in the text's own font. (#611)

## 0.7.0

- Add `--container-prose` (`65ch`), a reading measure for long-form text, relative to the font metrics of the element
  that uses it. `@egdev/ui` `Prose` reads it as `max-w-prose`. Refs #569.

## 0.6.1

- The theme `:root` now declares `color-scheme: dark`, so native scrollbars, form controls and other browser UI render dark. An app `:root` `color-scheme` rule with equal specificity wins if it loads later.

## 0.6.0

- Add `--mask-scroll-fade-inline` for scrollable content that fades at its inline edges.

## 0.5.1

- No code changes. The tarball now ships this `CHANGELOG.md`, and `release:pack` records the release in `release.json` (commit, dirty flag, sha256), so `egdev-ds upgrade` can verify the set and show what changed.

## 0.5.0

- `createAccentTheme(accent)` now also maps `--gradient-chip-active`, `--shadow-glow-base` and
  `--shadow-glow-active`, so selected chips, tabs and state glows recolor with a custom accent. The
  default red map reproduces the existing `theme.css` values; nothing changes without a custom
  accent.
- Add `--gradient-spectrum`, a decorative hue-wheel gradient used by the ColorSwatchGroup custom
  color control. It is not meant for text or state backgrounds.

## 0.4.0

- Add 14 shared semantic contrast roles (`--color-app-page`, `--color-app-card`,
  `--color-app-card-header`, `--color-app-inset`, `--color-control-well`,
  `--color-control-boundary`, `--color-state-selected`, `--color-on-selected`,
  `--color-state-selected-surface`, `--color-link-default`, `--color-link-hover`,
  `--gradient-state-selected`, `--shadow-state-selected`, `--shadow-state-indicator`). Each one
  aliases an existing token; no existing name or value changes.
- Add the `@egdev/tokens/accent` export with `createAccentTheme(accent)`: a dependency-free helper
  that returns an immutable, scoped CSS-variable map for a runtime accent. Custom accents are
  lightened to meet contrast; `null`, invalid input or a reset return the default red map.
- Add navigation typography recipes used by Sidebar and NavList.

## 0.3.0

- Remove the `tokens.json` export. The public CSS exports are unchanged: `./tokens.css` (compiled
  native artifact), `./theme.css` (manual `@theme` source) and `./native.css`.
