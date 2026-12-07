# Flag v0.1 implementation evidence

**Scope:** [#740](https://github.com/egdev6/egdev-design-system/issues/740), [ODD T1 and S1–S2](../../../../odd/tasks/flag-740.md), [contract](spec.md), and [plan](implementation-plan.md). The working-tree implementation adds the named `Flag`, `FlagProps`, and `FlagCode` exports. The only required input is `code: 'es' | 'gb'`; no new behavior or default is added to LanguageSwitcher or Chip.

## Observed acceptance checks

| Criterion | Observed result |
| --- | --- |
| FL-01 / S1–S2 | Both codes produce distinct inline SVG paths with a 3:2 viewBox. Spain's middle band is twice the height of each red band. The Union Jack retains the offset diagonals and white-edged red cross. Unsupported untyped codes, including language tags, produce no artwork. No assets, font, network requests or runtime recoloring are needed. |
| FL-02 / S1–S2 | The visible `eg-flag` frame is hidden from assistive technology; its SVG cannot receive focus. In a flags-only LanguageSwitcher, both full link names, `lang`/`hreflang`, the single current marker and native Tab order remain; there is no extra check glyph. The existing labelled switcher tests still pass. |
| FL-03 / S1–S2 | The Flag tests assert the emitted production CVA utilities, token width, radius and outline, forced-colors media conditions and no inline style. Chromium confirmed that the width matches the actual Chip slot in both registers, the SVG fills survive forced colors, and only the artwork opts out. |
| FL-04 / T1 | Real docgen and the installed Storybook extraction/enhancer/inference path report one required two-option select, no default and no diagnostics. The generated system artifact has 193 exports, 118 UI catalog rows and 218 convention entries, including the proposed `flag-country-code` usage. Package export inventories were updated; packed exports and live browser Controls are reserved for T2. |

Fixed colors live only in `flag-artwork.ts`; it is a spec-named data module, not a component stylesheet or public escape hatch. This follows Logo's separation of artwork from JSX; Logo's existing inks still come from tokens. The audit pre-pass reported the expected `extra-file` candidate for this named module, no color findings for Flag, and zero mismatches; no scanner waiver was added.

## Checks on 2026-12-07

The sole authorized Vitest command was plain `pnpm test`. After correcting the test's spacing-token alias, RED observed 9/9 Flag tests failing: eight on the absent public export and one on absent emitted `aspect-3/2` CSS; the other 5,050 tests passed. The first implementation run exposed that the named outline utility emitted a token fallback; the recipe now uses an explicit token reference. The test still requires that exact token reference and the local forced-colors condition. GREEN includes all nine Flag tests and the added docgen and Controls checks. Later count-only artifact and MCP failures were corrected by adding the one new enum and its two known values to the respective inventories.

| Exact command | Final observed result |
| --- | --- |
| `pnpm props:docs` | Exit 0; registry view regenerated. |
| `PYTHONDONTWRITEBYTECODE=1 python3 scripts/build_catalog.py` | Exit 0; 126 total rows, 118 UI. Ran before artifact generation. |
| `pnpm artifact --write` | Exit 0; generated `design-system.json`. |
| `pnpm system:docs` | Exit 0; generated `system.md`. |
| `pnpm mcp:readme` | Exit 0; generated README examples from the stdio server. |
| `pnpm lint` | Exit 0; no fixes applied. |
| `pnpm props:check` | Exit 0; registry valid and view fresh. |
| `pnpm test:props` | Exit 0; 157 passed. |
| `pnpm typecheck` | Exit 0; root and workspace types passed. |
| `pnpm test` | Exit 0; 174 files, 5,062 tests passed. |
| `pnpm test:artifact` | Exit 0; 124 passed. |
| `pnpm test:system` | Exit 0; 54 passed. |
| `pnpm system:check` | Exit 0; system Markdown is current. |
| `pnpm test:mcp` | Exit 0; 110 passed. |
| `pnpm audit:prepass` | Exit 0; 106 units, 171 public React exports/parts, 0 mismatches, 122 candidates. |

## Chromium observation (not expected-design approval)

Headless Chromium 159.0.8154.6 on Linux rendered the actual working-tree React 19.3.0 components from the UI entry, using a local CDP pipe, the emitted production UI CSS and native token CSS. No consumer Tailwind compiler or server was needed. The 320 × 128 CSS px viewport (DPR 1) used a bounded host on the register's own canvas color, one current link, no external fonts, reduced motion and a dark scheme; images crop the group and its background. This is observation of the working implementation, not packed-consumer, Windows/AT, or live Storybook evidence.

| Register | Measured flag and artwork box (CSS px) | Icon slot (CSS px) | Observed images (local handoff only) |
| --- | --- | --- | --- |
| Grafito | 11.1875 × 7.453125 | 11.1875 square | `grafito.png` · `grafito-forced-colors.png` |
| Pulso | 14 × 9.328125 | 14 square | `pulso.png` · `pulso-forced-colors.png` |

In the forced-colors runs the computed SVG fills stayed identical and the outline was solid 1 px in `CanvasText`. The frame and link kept `forced-color-adjust: auto`. Both flags were visible at native slot size in all four captures. No comparable approved reference was provided, so visual conformity is **Not evaluated**.
