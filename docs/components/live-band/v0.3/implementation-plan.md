# LiveBand v0.3 — Pulso archive frame implementation plan

- **Authority:** [v0.3 spec](spec.md), [#665, item 3](https://github.com/egdev6/egdev-design-system/issues/665), and the [S4/T6b L10 decision](../../../../odd/tasks/pulso-parity.md#log). Use static document-scoped utilities; preserve Grafito's resolved rendering, not the serialized class attributes.
- **Plan identity:** `contentSHA256: 27105f02f284b7d81685bbece69242cae266b964dcc008dc2b795f5e1ece8343`. SHA-256 of the UTF-8 payload from `## 1. Authority and gates` through EOF, with LF line endings and the final LF.

## 1. Authority and gates

Keep v0.1 and v0.2 immutable. No new public API or hook that reads the DOM register. No token, dependency, stylesheet, shared CSS test, artifact or release edit. The registry source-byte refresh is parent-owned and does not reopen the conventions or modify their approval records. Owner browser comparison is a separate gate.

## 2. Implementation surfaces

| Path | Responsibility |
| --- | --- |
| `packages/ui/src/organisms/live-band/types.ts` | Document-scoped root resets, thumbnail box and token spacing; unscoped recipes retained. |
| `packages/ui/src/organisms/live-band/useLiveBand.ts`, `LiveBand.tsx` | Compose Surface on the private thumbnail wrapper; keep media grid, duration placement and direct consumer children. |
| `packages/ui/src/organisms/live-band/LiveBand.test.tsx`, `LiveBand.css.test.ts` | Public anatomy and fallback checks, in-memory build of the production UI stylesheet, and Grafito preservation. |
| `packages/ui/src/organisms/live-band/LiveBandVod.stories.tsx` | Isolate the Pulso register in the preview document and show an unpadded title/date body. Keep existing default examples. |

## 3. Sequence and checks

1. **RED:** Assert the anchor resets and focus guard, Surface on media only, and the media-to-body gap in public rendering and compiled CSS. With no valid preview, pin the unframed anchor with unchanged child/duration order. The existing unscoped utility declarations and media layout must pass before changing the recipe.
2. **GREEN:** Keep the root's original Surface recipe in the markup but turn its enclosing paint off with higher-specificity rules only in Pulso. Compose the same raised Surface at the thumbnail, with a box only in Pulso and the existing red rim token. Leave media/grid and play geometry assigned to their prior elements. Put the fractional spacer after the existing media group.
3. **PRESERVE:** Check the original Surfaced Grafito anchor with managed and unstyled children; retain native navigation, link names, invalid-input handling and the media grid. CSS assertions use the production style entry, not a separate stylesheet compiled for the test. Check the focused directory first, then typecheck, lint and plain `pnpm test`. Record the parent-owned hash failure if encountered.

Visual review: compare default and Pulso at matched archive widths, with media loaded and missing, keyboard focus and the long duration fixture. Verify that only the media has paint, the body starts 14px below it with no inset, and Grafito framing and spacing remain as before. No capture, browser or packed-consumer result is implied by the plan.
