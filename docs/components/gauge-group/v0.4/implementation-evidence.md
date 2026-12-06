# GaugeGroup v0.4 — implementation evidence

**Scope:** [#724 Quorb follow-up](https://github.com/egdev6/egdev-design-system/issues/724#issuecomment-7455988024), [ODD T1 / S1–S2 and S4](../../../../odd/tasks/series-color-724b.md#specs), and [Quorb relay L1 / owner decision L2](../../../../odd/tasks/series-color-724b.md#log). See the [spec](spec.md), [plan](implementation-plan.md) and [ProgressBar precedence evidence](../../progress-bar/v0.4/implementation-evidence.md). T2 integration and T3 verification are separate.

## Observed checks

| Check | Command | Result |
| --- | --- | --- |
| RED | `pnpm exec vitest run --no-cache --configLoader runner packages/ui/src/molecules/gauge-group/GaugeGroup.test.tsx packages/ui/src/atoms/progress-bar/ProgressBar.test.tsx` | Exit 1: 7 failed, 121 passed. Both compact diagram cases found no arc with the series property, and all three condition transitions started without the expected normal color. Both muted ProgressBar cases still set custom fill color. |
| GREEN / PRESERVE | Same focused command | Exit 0: 128 passed (84 GaugeGroup, 44 ProgressBar), including after formatting corrections. Named meters, cues and list markup stayed intact. Only the two chosen normal arcs received their colors at preset and numeric sizes; peer arcs and geometry were preserved. Losing eligibility, removing color or supplying rejected values restored the original markup. |
| Types | `pnpm typecheck` | Exit 0: root and four workspace typechecks passed. |
| Lint | `pnpm lint` | Final exit 0: 1172 files checked, no fixes applied. The first run failed on formatting in the two component tests; both were corrected within T1. |

The tests check DOM attributes and Tailwind class declarations, not computed paint. The list has no series swatch; its visible text and per-reading semantics were preserved rather than adding one. The arc is an HTML element painted by the existing conic-gradient and mask; the new static utility supplies just the filled stroke's color input rather than changing the recipe or using SVG `stroke`. No scratch directory or worktree cache was created by this worker.

**Not evaluated:** emitted CSS, computed paint and contrast, comparable visuals, actual assistive-technology output, packed React consumers without Tailwind, and installed/browser Storybook Controls. `SeriesColorOrb` is an example, not visual approval.

## Exception text for integration

**`AGENTS.md` — insert beside the ProgressBar color exception:**

```markdown
- Limited color exception for GaugeGroup ([#724 Quorb follow-up](https://github.com/egdev6/egdev-design-system/issues/724#issuecomment-7455988024), [owner decision L2](odd/tasks/series-color-724b.md#log)): only the arc element of an available normal reading may use the single static `[--eg-gauge-fill:var(--eg-gauge-ring-color)]` utility, with `--eg-gauge-ring-color` set inline only after validating an opaque six-digit hexadecimal sRGB color (`#rrggbb`, case-insensitive). Warning, critical and muted keep their existing paint. No other inline appearance, CSS expression or dynamic utility interpolation is authorized, nor may this exception be applied to the track, list, another part or another component.
```

**`skills/_shared/component-contract.md` — insert in `Estilos (egdev)` beside the ProgressBar color exception:**

```markdown
- **Limited color exception — GaugeGroup arc only** ([#724 Quorb follow-up](https://github.com/egdev6/egdev-design-system/issues/724#issuecomment-7455988024), [owner decision L2](../../odd/tasks/series-color-724b.md#log)): only the arc element of an available normal reading (including an omitted state) may use the single static `[--eg-gauge-fill:var(--eg-gauge-ring-color)]` utility, with the **inline custom property** `--eg-gauge-ring-color` set only after validating an opaque six-digit hexadecimal sRGB color (`#rrggbb`, case-insensitive). The existing arc recipe consumes the value solely as filled-stroke paint; warning, critical and muted retain their token paint. No other inline appearance, CSS expression, dynamic utility interpolation, stylesheet role or use by other parts or components is authorized.
```

## Registry and shared re-pins (T2)

**Recommend extending `progress-fill-color`, not creating a second `color` convention.** The input has the same purpose, grammar and no-effect cases for an independent bar or reading; the element and state selector remain component-specific. Retain the ID, name `color`, `proposed` status and null approval, without aliases or exceptions. Suggested entry text:

- **Meaning:** Overrides only the filled portion of a progress bar or independent measurement arc with a validated opaque six-digit sRGB hex series color.
- **When to use:** Consumers need to distinguish series without taking over track paint, geometry, condition treatment or semantics.
- **Avoid:** Overriding non-normal condition paint, selecting a preset or semantic tone, changing the track, opacity or gradient, or passing arbitrary CSS syntax.

Append the reviewed usage:

```json
{
  "component": "GaugeGroupRing",
  "type": "string (optional; opaque six-digit hexadecimal sRGB)",
  "status": "existing",
  "source": {
    "path": "packages/ui/src/molecules/gauge-group/types.ts",
    "symbol": "GaugeGroupRing.color",
    "revision": "sha256:dd88d4f7321743bcdc6f7406c0211ccb53fbfc0ced01fa492c33c20afc3d44de"
  }
}
```

- `skills/_shared/prop-naming.json`: re-pin all 12 existing usages of GaugeGroup's `types.ts` from `sha256:6265b44bedc401d3e3611e62ef09e72d5c054b569de6b005d75e63aba0aa3ec2` to the reviewed hash above (six for `GaugeGroupProps`, six for `GaugeGroupRing`); existing usage types do not change. Add the usage to the post-receipt coverage in `scripts/prop-naming.test.mjs`, without increasing convention count. Regenerate `docs/prop-naming.md` and preserve historical receipts. Also refresh the [ProgressBar source pins](../../progress-bar/v0.4/implementation-evidence.md#shared-re-pins-t2).
- `scripts/m3-audit-prepass.exceptions.json`: add an `inline-style` exception for `packages/ui/src/molecules/gauge-group/useGaugeGroup.ts` and exact subject `'--eg-gauge-ring-color': ringColor`, citing [v0.4 §6](spec.md#6-appearance) and L2's arc-only validation. Do not extend the numeric geometry exception or exempt any other style.
- `packages/ui/src/lib/storybook-docgen.test.ts`: add `SeriesColorOrb` after `CompactOrb` in the exact story list and pin the nested color metadata; do not turn it into a top-level prop or enable a control for the tuple. `packages/ui/src/lib/storybook-css.test.ts` and `scripts/package-exports.test.mjs`: confirm the static utility emits `--eg-gauge-fill: var(--eg-gauge-ring-color)`, alongside the existing arc recipe. The production glob already scans the molecule's `types.ts`; no source-list or CSS role change is needed.
- `scripts/package-exports.test.mjs` and `scripts/package-consumption.test.mjs`: cover the public optional ring member, tinted and condition-state arcs and unchanged uncolored peers in SSR/packed consumers. Verify the computed arc paint against the existing track and mask in a browser.
- `scripts/catalog_data.py` and `scripts/design-system-artifact.test.mjs`: re-pin the GaugeGroup spec path to v0.4 and update the optional nested prop, private recipe and shared convention assertions. Keep the existing top-level GaugeGroup prop rows. Regenerate `docs/CATALOGO.md`, `docs/catalog.json`, `packages/system/design-system.json` and `packages/system/system.md` after the shared edits.

There is no shared validator today. GaugeGroup matches the local ProgressBar and ColorSwatchGroup predicates without coupling components. A shared pure predicate could avoid three copies if a later change authorizes it; the callers would still own lowercasing, precedence and fallback. It is not needed for this integration.
