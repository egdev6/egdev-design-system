# Changelog — `@egdev/effects`

All notable changes to this package are documented here, newest first. Versions follow the
[0.x policy](../../docs/distribution/versioning.md) of this repository, and every version ships as
a local tarball from `pnpm release:pack`.

## Unreleased

### Deprecated

- `@egdev/effects` 0.5.x is the last release. The package moves into egdev-website, its only
  consumer, and will be removed from this repository after the site stops depending on it (see
  [DECISIONES](../../docs/DECISIONES.md)). No new features will ship here; do not adopt it in new
  products.

## 0.5.0

### Changed

- Pulso lights the isotipo from behind with a soft radial glow sized to its slot instead of
  filtering the full-viewport canvas. (#610)

### Fixed

- `HomeTemplate` retries unreadable ambient and isotipo color tokens on the next animation
  frame and on window `load` if the page is still loading. If tokens never resolve, it warns
  once per failed layer and keeps the fallback. Engine construction failures also warn. (#670)

### Upgrade notes

- Install this tarball with `@egdev/tokens` 0.11.0 and `@egdev/ui` 0.17.0 from the same release
  set. The packed Tokens peer and UI dependency are exact.

### Not yet verified

- Re-trace the frame budget on the site. Refs #645.
- Confirm ambient startup on the site in Firefox.

## 0.4.0

- Install this tarball with `@egdev/tokens` 0.10.0 and `@egdev/ui` 0.16.0 from the same release
  set. The packed Tokens peer and UI dependency are exact. No Effects component API changes.

## 0.3.0

- Add opt-in `HomeTemplate` `isotipoPlacement="fixed"` to keep the 3D mark in its media slot and animate its pose
  independently of scroll. Reduced motion uses a static pose; the default `travel` behavior is unchanged. (#641)
- Add `@egdev/effects/combined.css` for apps that use UI and effects together. It compiles their
  utilities in one pass so the TopBar container queries are not overridden by a second base
  utility. Load tokens separately; the split exports remain available. Refs #392.
- In the Pulso website register, `HomeTemplate` uses the scoped soft glow on its projected mark instead of
  the halo sprite. The mark is bare when glow is unavailable or suppressed. Fallbacks, standalone
  `Isotipo3D`, and the default register are unchanged. (#642)

## 0.2.17

- No code changes. Peer ranges follow `@egdev/ui` 0.13.0 so the effects tarball matches the current release set.

## 0.2.16

- `HomeTemplate` lowers its own cost when its frames run slow. Phase 2 of #585 is internal: no prop, export, token or
  visual change on a machine whose frames stay at or below 50 ms, and a page that composes `HomeTemplate` needs no
  change. (#585)
  - Each loop, the isotipo and the ambient layer, measures the interval between its own animation frames. A frame is
    slow above 50 ms, five slow frames in a row are a slow run, and each slow run takes one step of the loop's ladder.
    The first frame after a start, a hidden tab, an offscreen pause or a zero-target stop is not measured.
  - Isotipo ladder: (1) the 3D render target loses its 4× multisampling, (2) the pixel ratio is capped at 1, (3) the
    scene renders every second frame while its animation time keeps real pace. The renderer's own `antialias` is a
    WebGL context attribute fixed when the context is created, so step 1 lowers only the samples of the render target.
  - Ambient ladder: (1) the canvas backing ratio is capped at 1 and the particles keep their positions, (2) the layer
    draws every second frame while its motion keeps real pace. Step 1 changes nothing for a viewport already at ratio 1,
    such as 1920 × 1080 at ratio 1.
  - A step is never undone while the template stays mounted, a remount starts at full quality, the two loops step
    independently, and a viewport resize keeps the step. `AmbientBackground` and `Isotipo3D` used on their own are
    unchanged.

## 0.2.15

- The effects keep the main thread free on large viewports. Phase 1 of #585 is internal: no prop, export or visual
  changes, and a page that composes `HomeTemplate`, `AmbientBackground` or `Isotipo3D` needs no change. (#585)
  - `HomeTemplate` measures each 3D anchor (its box and whether a sticky ancestor holds it) when something may have
    moved it, which is a scroll, a resize, an anchor resize, a measurement or the end of a CSS transition or animation
    above it, instead of on every frame of the isotipo loop.
  - The isotipo scene runs its camera fit only when its geometric inputs change. The idle sway no longer invalidates
    it, and a frame builds no key string and allocates no viewport or scissor vector. The camera is fitted on the group
    without its sway (at most 0.02 rad), so the camera distance can differ from before by up to 0.23 % at the sway
    peaks; at rest and under reduced motion it is identical.
  - The isotipo loop stops scheduling frames while its 3D layer cannot draw a pixel inside the viewport, such as an
    anchor far below the fold in a zone that owns the layer, and resumes on the next scroll, resize or measurement.
  - The ambient canvas backing store is capped at 1920 × 1080 device pixels: a larger viewport lowers the effective
    device pixel ratio, the canvas keeps its CSS size, and a viewport at or below the cap, such as 1920 × 1080 at ratio
    1, is unchanged. The background glow gradient is created once per resize instead of once per frame. This applies
    to `AmbientBackground` too.
- Peer ranges follow `@egdev/ui` 0.12.2 so the effects tarball matches the current release set.

## 0.2.14

- No code changes. Peer ranges follow `@egdev/ui` 0.12.1 so the effects tarball matches the current
  release set.

## 0.2.13

- No code changes. Peer ranges follow `@egdev/ui` 0.12.0 so the effects tarball matches the current
  release set.

## 0.2.12

- No code changes. Peer ranges follow `@egdev/ui` 0.11.0 so the effects tarball matches the current
  release set.
- `HomeTemplateAnchor` publishes its `className` geometry contract with `@classNameAllows`: width, height, their
  minimum and maximum constraints, the logical sizes and `aspect-ratio`, so a consumer can size the measured box to
  its media slot and `egdev-ds doctor` (`@egdev/cli` 0.5.0) honors it. Documentation and published metadata only:
  no runtime change. (#566)

## 0.2.11

- No code changes. Peer ranges follow `@egdev/ui` 0.10.0 so the effects tarball matches the current
  release set.

## 0.2.10

- No code changes. Peer ranges follow `@egdev/ui` 0.9.0 so the effects tarball matches the current
  release set.

## 0.2.9

- No code changes. Peer ranges follow `@egdev/ui` 0.8.0 so the effects tarball matches the current
  release set.

## 0.2.8

- No code changes. Peer ranges follow `@egdev/ui` 0.7.1 so the effects tarball matches the current
  release set.

## 0.2.7

- No code changes. Peer ranges follow `@egdev/ui` 0.7.0 so the effects tarball matches the current
  release set.

## 0.2.6

- No code changes. Peer ranges follow `@egdev/ui` 0.6.0 so the effects tarball matches the current
  release set.

## 0.2.5

- No code changes. Repacked so the peer on `@egdev/tokens` is 0.6.1 and the effects tarball matches the
  current release set.

## 0.2.4

- No code changes. Peer ranges follow `@egdev/ui` 0.5.0 so the effects tarball matches the current
  release set.

## 0.2.3

- No code changes. Repacked with `@egdev/ui` 0.4.0 and `@egdev/tokens` 0.6.0 so the effects
  tarball matches the current release set.

## 0.2.2

- No code changes. The tarball now ships this `CHANGELOG.md`, and `release:pack` records the release in `release.json` (commit, dirty flag, sha256), so `egdev-ds upgrade` can verify the set and show what changed.

## 0.2.1

- No code changes. Repacked with `@egdev/ui` 0.3.1 as its peer dependency, so the effects tarball
  matches the current ui and tokens releases.

## 0.2.0

- Declare the tested React peer range `^18.3.1 || ^19.3.0`.

## 0.1.0

- First versioned release: `AmbientBackground`, `Isotipo3D`, `ScrollReveal` and the `HomeTemplate`
  family, with the compiled `./styles.css` stylesheet.
- `three` is an exact `0.160.0` peer.
