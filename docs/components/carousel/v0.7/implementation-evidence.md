# Carousel v0.7 — implementation evidence

## Scope and authority

[#731](https://github.com/egdev6/egdev-design-system/issues/731) and [ODD S1–S5, T1/T1b, L1–L4](../../../../odd/tasks/carousel-rail-731.md#log); see the [spec](spec.md) and [plan](implementation-plan.md). L2 holds the release. The v0.6 contract is unchanged for consumers that do not opt in.

| Row | Observed evidence |
| --- | --- |
| CR7-01 (S1) | Public renders add the mask and only its overrides to the rail scrollport in either register; with coverflow it moves to the shell above the 3D path. Production Tailwind 4.3.3 emits the existing Pulso token with a Grafito alpha fallback, the focus override, and both preference conditions. |
| CR7-02 (S2) | The scrollport receives the same standard and WebKit rules as full-width, still with native overflow/snap. Public keyboard, bounded controls, native settlement, accepted status/focus and progress tests pass. |
| CR7-03 (S3) | Comparing public DOM bytes, omitted and false match; removing just the intended classes from an opt-in render yields the baseline. The flags have no markup effect on omitted/default/full-width layouts and preserve full-width's scrollbar policy. |
| CR7-04 (S4) | The production CSS and Chromium apply the 3D placement, opacity and image brightness only to the non-current, unfocused posters. The track still centers the actual slide box, its existing frame is flat, and the optional mask does not flatten the projection. Pulso backing dimming is not stacked with coverflow. |
| CR7-05 (S5) | SSR starts both offsets at zero. Public tests observe actual-pitch normalization, physical LTR/RTL signs, both clamps, invalid geometry fallback, one scheduled read batch, resizing and cancellation. The slide owns only two new inline values; no transform, opacity, filter, color or dimension is set inline. |

## Foreground checks

- **T1 RED:** `pnpm exec vitest run packages/ui/src/molecules/carousel --maxWorkers=2 --no-cache --configLoader runner` exited 1: **4 failed, 123 passed**; the mask and placement/focus classes were absent.
- **T1 GREEN:** Same command exited 0: **127/127** across public DOM and production CSS tests.
- **T1b RED:** Same command exited 1: **6 failed, 130 passed**; no production perspective, no neutral server variables, no animation frame, and no combined 3D/mask placement.
- **T1b GREEN/PRESERVE:** Same command exited 0: **136/136** across two files. Intermediate failures exposed viewport attribute order on opt-out and CSS serialization of child combinators/grouped media. Keying the conditional shell and checking the actual enclosing media resolved them without weakening the behavior assertions.
- `pnpm exec vitest run packages/ui/src/lib/storybook-controls.test.ts -t Carousel --maxWorkers=2 --no-cache --configLoader runner`: exit 0, **4 passed, 307 skipped**. Existing Carousel parser/enhancer coverage was run without editing shared fixtures.
- `pnpm typecheck`: exit 0, root and recursive package checks passed. `pnpm lint`: exit 0, 1,172 files checked after fixing formatting in the two owned test files.

### Local Chromium projection smoke

An inline `node --input-type=module` test (exit 0, **1/1**) used Chrome for Testing **159.0.8154.6**, real TipCard markup, built UI CSS and native token CSS, and a local React fixture with synthetic artwork. No Tailwind compiler ran in the browser.

- **1050 × 800, DPR 1, both registers:** The viewport had `1400px` perspective with a `525px` horizontal origin, native scroll with a hidden bar, and an unmasked perspective element. Its outer shell computed the exact 12%/88% mask. The left poster had about −120 px depth, non-zero yaw, opacity .55 and image brightness .65. Disabling only perspective in the test changed its projected width by **8.12 px (Grafito)** and **6.96 px (Pulso)**, confirming projection with the mask present. All three posters remained pointer hit targets at their visual centers. The accepted middle poster stayed flat, fully opaque and framed, within 0.4 px of center.
- **390 × 844, DPR 1, Pulso:** Real Tab and End moved focus to the last poster, centered it, kept the focus shadow and cleared the mask. Progress reached 100. Emulated reduced motion and forced colors dropped perspective, transforms, opacity reduction and the image filter; forced colors retained a solid outline. Emulated reduced transparency removed the mask after blur.
- The two normal-state screenshots and isolated browser profile were created and removed in test teardown at `/var/tmp/carousel-731-chromium-MkgQES`. Firefox was not available on PATH. Matched expected-design visual conformity is **Not evaluated**; real artwork contrast, cross-browser coverage, packaged tarball consumption and live Storybook Controls are separate pending checks.

## Registry handoff (T2)

The canonical and generated registries had no matching semantics, names or aliases for these three flags. Insert these exact proposed entries after scoped naming review; the issue and the geometry exception do not approve naming conventions. Source is the inspected public `CarouselProps` declaration. No new alias or scoped naming exception:

```json
[
  {
    "id": "scroll-track-edge-fade",
    "name": "fadeEdges",
    "meaning": "Opt in to a decorative alpha fade at both horizontal edges of a native scrolling track.",
    "whenToUse": "A scrollable rail may soften the clipped edges while retaining an unfaded focus state.",
    "avoid": "Surface paint, a color overlay, visibility of the scrollbar, or hiding content from assistive technology.",
    "status": "proposed",
    "approval": null,
    "aliases": [],
    "exceptions": [],
    "usages": [
      {
        "component": "Carousel",
        "type": "boolean (optional; default false; rail only)",
        "status": "existing",
        "source": {
          "path": "packages/ui/src/molecules/carousel/types.ts",
          "symbol": "CarouselProps",
          "revision": "sha256:d62ef368b408de97b6772ced30e2a4eb28e158d68694cda3f236cfdee983347c"
        }
      }
    ]
  },
  {
    "id": "native-scrollbar-visibility",
    "name": "hideScrollbar",
    "meaning": "Visually hide a native scrollbar without removing the scroll container or its scrolling behavior.",
    "whenToUse": "A scrollable rail has persistent navigation controls and a visible position cue.",
    "avoid": "Disabling scrolling, replacing native input, hiding the controls or changing the accepted item.",
    "status": "proposed",
    "approval": null,
    "aliases": [],
    "exceptions": [],
    "usages": [
      {
        "component": "Carousel",
        "type": "boolean (optional; default false; rail only)",
        "status": "existing",
        "source": {
          "path": "packages/ui/src/molecules/carousel/types.ts",
          "symbol": "CarouselProps",
          "revision": "sha256:d62ef368b408de97b6772ced30e2a4eb28e158d68694cda3f236cfdee983347c"
        }
      }
    ]
  },
  {
    "id": "scroll-track-coverflow",
    "name": "coverflow",
    "meaning": "Opt into a rail's scroll-linked 3D presentation of neighboring items around its flat current item.",
    "whenToUse": "A native rail supports perspective styling independently of its current-item treatment.",
    "avoid": "Autoplay, a new navigation model, arbitrary angle or depth inputs, or transforms on the native snap boxes.",
    "status": "proposed",
    "approval": null,
    "aliases": [],
    "exceptions": [],
    "usages": [
      {
        "component": "Carousel",
        "type": "boolean (optional; default false; rail only)",
        "status": "existing",
        "source": {
          "path": "packages/ui/src/molecules/carousel/types.ts",
          "symbol": "CarouselProps",
          "revision": "sha256:d62ef368b408de97b6772ced30e2a4eb28e158d68694cda3f236cfdee983347c"
        }
      }
    ]
  }
]
```

Re-pin all **11** existing usages of `packages/ui/src/molecules/carousel/types.ts`, from `sha256:40c35b497aa4b910f3f6e8902fc86c72cdaefc638a1065833f5a8ab0c1a65292` to `sha256:d62ef368b408de97b6772ced30e2a4eb28e158d68694cda3f236cfdee983347c` after reviewing final source bytes:

- Both `CarouselProps` and `CarouselItem`: `primary-value`, `accessible-name`.
- `CarouselProps` only: `initial-uncontrolled-value`, `interactive-value-change`, `visual-treatment`, `collection-items`, `localized-messages`, `trailing-actions`, `carousel-track-layout`.

Keep the existing `carousel-track-layout` convention and approval hash: it still describes the same three layout values. Update the Carousel row in `scripts/catalog_data.py` (currently line 98) to reference v0.7, then regenerate catalog, registry documentation and system artifacts through the parent-owned scripts. Shared metadata suites can add explicit assertions for the three optional booleans. This unit did not write shared files, generate releases or change dependencies.

## Exception text for integration

The following is paste-ready wording for the parent; neither shared file is edited in T1/T1b.

### `AGENTS.md` bullet

- Limited Carousel rail coverflow exception ([#731](https://github.com/egdev6/egdev-design-system/issues/731), [owner decision L4](odd/tasks/carousel-rail-731.md#log)): only Carousel with `trackLayout="rail"` and opt-in `coverflow` may set the validated, unitless `--eg-rail-d` (−2.5 to 2.5) and `--eg-rail-ad` (0 to 1.6) inline on each slide. Static utilities read those values only for the [v0.7](docs/components/carousel/v0.7/spec.md#6-appearance) poster projection, opacity and image brightness. Preserve native snap, visible focus, and flat, opaque, unfiltered posters in reduced motion and forced colors. No interpolated classes, color values, other inline geometry or appearance, or extension to another component.

### `skills/_shared/component-contract.md` styles section

- **Limited geometry and compositing exception — Carousel rail coverflow only** ([#731](https://github.com/egdev6/egdev-design-system/issues/731), [owner decision L4](../../odd/tasks/carousel-rail-731.md#log)): with `trackLayout="rail"` and `coverflow` enabled, a slide may carry exactly two **inline custom properties**, both finite, unitless numbers. Measure signed distance from the visible viewport center in actual slide pitches (card width plus the applied gap); clamp `--eg-rail-d` to `[-2.5, 2.5]` and set `--eg-rail-ad` to `min(1.6, abs(d))`. Use zero for SSR or invalid geometry, batch untransformed slide reads before writing, and coalesce updates in one animation frame. The static [v0.7 CVA utilities](../../docs/components/carousel/v0.7/spec.md#6-appearance) own the 1400px centered perspective and consume only these numbers for the poster's translateZ/rotateY/scale, opacity, and descendant image brightness. Keep the optional mask outside the perspective path, keep accepted/focused posters flat and the existing focus indicator visible, and drop the projection, attenuation and filter in reduced motion and forced colors. This grants no permission for interpolated utilities, inline transforms or color/paint, other geometry or appearance values, an additional stylesheet, or another component.
