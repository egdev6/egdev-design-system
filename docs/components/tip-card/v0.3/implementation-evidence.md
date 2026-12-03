# TipCard v0.3 — Implementation evidence

[#688](https://github.com/egdev6/egdev-design-system/issues/688), [T2 / S3, S4, S6](../../../../odd/tasks/pulso-glass-688.md#specs), [spec](spec.md), [plan](implementation-plan.md). The [#688 log L2–L4](../../../../odd/tasks/pulso-glass-688.md#log) records the approved scope and the parent-provided [poster shadow token](../../../../packages/tokens/src/theme.css#L683). No additional token, dependency, public prop, DOM node or stylesheet was added.

## Observed verification

Focused command: `pnpm exec vitest run packages/ui/src/molecules/tip-card packages/ui/src/atoms/badge packages/ui/src/molecules/article-feature packages/ui/src/primitives/surface --maxWorkers=2 --no-cache --configLoader runner`.

| Acceptance | RED | GREEN / preservation |
| --- | --- | --- |
| TC3-01 | Overlay lacked the scoped near-black finish. | The public overlay root carries the approved fill, rim and shadow; the clipped stage carries no second rim or shadow. Compiled selectors require the Pulso document root. Existing Grafito frame and well classes and the unpainted default/unknown caption are intact. |
| TC3-02 | Overlay lacked the scrim/opaque fallback and scoped system paint. | The emitted fade and alpha share a color-mix and preference gate. The decorative fade ends at the caption edge, leaving all text over the full-strength backing. Near-black paints the fallback and Canvas/CanvasText the forced-color path, without the poster shadow. The DOM retains the failed image's 2:3 reservation, wrapping, heading-based name and passive rail composition. |
| TC3-03 | Preservation assertions did not require a separate RED. | The optional category still uses the solid-neon and black-ink classes. Badge, PhotoFrame, Carousel and ArticleFeature were not changed during this resumption. |

- RED exit 1: **3 failed, 120 passed** across 7 files. GREEN exit 0: **123/123** across 7 files. The first candidate exposed that Tailwind emits `inset-inline: var(--space-0)` rather than literal `0px`; the CSS assertion now checks the token reference.
- `pnpm typecheck`: exit 0, root and four workspace typechecks. `pnpm lint`: exit 0, 1126 files checked.
- `PulsoOverlay` is an English comparison of short and wrapping captions in an isolated story with register cleanup. `Overlay` and the existing default, rail and reflow examples retain their original scope.

With 85% black over a white pixel, sRGB source-over gives 38.25 per channel (0–255); ideal white ink contrasts at **15.08:1**. This calculation and the geometry of the emitted rules are not browser measurements. Packed/no-compiler, real bright and failed-media geometry, user preferences and visual comparisons remain unmeasured. Visual conformity: **Not evaluated**.

## Parent integration

- Re-review the five [registry](../../../../skills/_shared/prop-naming.json) usages of `packages/ui/src/molecules/tip-card/types.ts`, symbol `TipCardProps` (`visual-treatment`, `heading-title`, `heading-level`, `image-focal-point`, `cover-badge`). Stale `sha256:6b3950938c78e5f0f5aff35c8b2955931eb4e99f4e7d58ff3153d1eb2489212d` → `sha256:c1b448e0a67a8b7389f53b554ce0fc328dfc20f8d96a62501e9393662ac8ad69`. No naming convention, API declaration or exception changed. The previous ArticleFeature hashes remain as recorded in its [evidence](../../article-feature/v0.4/implementation-evidence.md).
- `packages/ui/src/lib/storybook-docgen.test.ts:2152`: add `PulsoOverlay` after `Overlay` in the exact inventory. Keep the existing enum, requiredness and default pins.
- `scripts/catalog_data.py:92`: link v0.3 and distinguish the Pulso scrim from Grafito's opaque caption. Refresh the generated registry reference, catalog and system artifacts and dependent MCP reference digest. Extend `scripts/design-system-artifact.test.mjs:262` for the scoped frame/caption and approved shadow token while retaining the opaque/default and no-old-scrim-token assertions.
- Extend `packages/ui/src/lib/storybook-css.test.ts:537` and the native CSS probe in `scripts/package-exports.test.mjs:9855` for the new scoped declarations; existing unscoped selectors remain valid.
- `scripts/package-exports.test.mjs:9914` (especially 10119–10123): the current browser matrix assumes every overlay caption is opaque and matches its stage. In supported Pulso normal mode, inspect the caption's `::before` image and the separate full-strength fill, sample composited contrast, and pin the one article rim/shadow. Retain the old Grafito assertions and include reduced transparency, unsupported mixing, forced colors, white and failed media, long-label overlap and rail focus. The existing SSR/CSR pins in `scripts/package-consumption.test.mjs:9031,10634` check base classes and DOM composition; those remain valid.
