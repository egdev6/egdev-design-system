# ProgressBar v0.3 — implementation evidence

**Scope:** [#724](https://github.com/egdev6/egdev-design-system/issues/724), [ODD T1 / S1 and owner decision L2](../../../../odd/tasks/requests-724-725.md#log), [spec](spec.md), and [plan](implementation-plan.md). S2 and shared T3 integration are separate.

## Observed checks

| Check | Result |
| --- | --- |
| RED — `TMPDIR=/var/tmp pnpm test packages/ui/src/atoms/progress-bar/ProgressBar.test.tsx --no-cache --configLoader runner` | Exit 1; 16 failed, 27 passed. Valid hex left `--eg-progress-fill` empty; rejected values appeared as a native `color` attribute on the track instead of matching omitted markup. |
| GREEN / PRESERVE — same focused command | Exit 0; 43 passed. The four size/variant combinations keep track attributes and value geometry; the fill alone gains the normalized hex and static background utility. The `lg` brand gradient is absent with custom paint, its normal-mode bevel and radius remain, and removing or rejecting a color restores the preset markup without warnings. All 27 existing tests pass. |
| `pnpm typecheck` | Exit 0; root TypeScript and the CLI, tokens, MCP and UI workspace checks passed. |
| `pnpm lint` | Exit 0; Biome checked 1172 files, no fixes applied. |

The first post-implementation pass exposed a test-harness comparison between a full root and a shallow clone; the test now compares both roots without descendants, leaving the fill assertions separate. The final lint pass followed a formatting-only line wrap. The focused runner used `/var/tmp` for tool-managed temporary space with cache disabled; no worker scratch directory was created.

**Not evaluated:** actual CSS emission, computed appearance and contrast (including forced colors and reduced transparency), packed React 18/19 consumers without Tailwind, or extracted/live Storybook Controls. The DOM tests assert the system-color classes, not browser rendering. No-color forced-colors behavior was not changed. The `FillColors` story is an example, not visual approval.

## Exception text for integration

**`AGENTS.md` — insert beside the ColorSwatchGroup color exception:**

> - Limited color exception for ProgressBar: only the fill element may use the single static `bg-[color:var(--eg-progress-fill)]` utility, with `--eg-progress-fill` set inline only after validating an opaque six-digit hexadecimal sRGB color (`#rrggbb`, case-insensitive). No other inline appearance, CSS expression or dynamic utility interpolation is authorized, nor may this exception be applied to other parts or components.

**`skills/_shared/component-contract.md` — insert in `Estilos (egdev)` beside the scoped exceptions:**

> - **Limited color exception — ProgressBar fill only** ([#724](https://github.com/egdev6/egdev-design-system/issues/724), [owner decision L2](../../odd/tasks/requests-724-725.md#log)): only the fill element may use the single static `bg-[color:var(--eg-progress-fill)]` utility, with the **inline custom property** `--eg-progress-fill` set only after validating an opaque six-digit hexadecimal sRGB color (`#rrggbb`, case-insensitive). No other inline appearance, CSS expression or dynamic utility interpolation is authorized, nor may this exception be applied to other parts or components.

The checked-in shared contract does not currently have a ColorSwatchGroup bullet. Both drafts mirror the `AGENTS.md` swatch wording and the bounded swatch spec without changing either shared file.

## Registry handoff

The proposed convention is distinct from preset `variant` or `tone`. The implemented own prop is optional; the component approval does not approve the global convention. The revision is the whole-file hash of the reviewed `ProgressBarProps` source.

```json
{
  "id": "progress-fill-color",
  "name": "color",
  "meaning": "Overrides only the filled portion of a progress indicator with a validated opaque per-instance sRGB hex color.",
  "whenToUse": "Independent progress indicators need consumer-supplied identity colors while the component owns the track, geometry and semantics.",
  "avoid": "Semantic tone or preset variant selection, track paint, opacity, gradients or arbitrary CSS values.",
  "status": "proposed",
  "approval": null,
  "aliases": [],
  "exceptions": [],
  "usages": [
    {
      "component": "ProgressBar",
      "type": "string (optional; opaque six-digit hexadecimal sRGB)",
      "status": "existing",
      "source": {
        "path": "packages/ui/src/atoms/progress-bar/types.ts",
        "symbol": "ProgressBarProps.color",
        "revision": "sha256:144093ad5e22a95bbce278dcdbc66ce3f631fa013a9dfacf962e8012c7494e2e"
      }
    }
  ]
}
```

### Shared re-pins for T3

- `skills/_shared/prop-naming.json`: add the proposal and refresh all six existing `ProgressBarProps` usages (`primary-value`, `accessible-name`, `measurement-text-equivalent`, `preset-dimensions`, `visual-treatment`, `container-edge-placement`) from `sha256:4ba5e628565e5162a4aa1b1ecb4538210cf8c5c3f1d29119e42f07ef40a1e3e5` to the reviewed revision above. Regenerate `docs/prop-naming.md` with `pnpm props:docs`; keep historical approval receipts unchanged.
- `scripts/prop-naming.test.mjs`: append `progress-fill-color` to `postReceiptProposals` and append its reviewed usage (`packages/ui/src/atoms/progress-bar/types.ts#ProgressBarProps.color`) to `postReceiptUsages`. Registry count 213 → 214; excluding Indicator, 210 → 211. `scripts/design-system-artifact.test.mjs` also pins 213 → 214. These are T1 deltas.
- `packages/ui/src/lib/storybook-docgen.test.ts`: add `color: 'text'` and `color` last to the own-declaration matrix, `color` after `children` to the native-omit list, and `customColor: 'false'` to the private CVA defaults map; the public prop has no default. Assert the real extracted optional string and text tag. In `packages/ui/src/lib/storybook-controls.test.ts`, add `progressbar.color: 'text'`, update the own-row count 6 → 7 and cover the optional text widget without injected args or a default.
- `scripts/m3-audit-prepass.exceptions.json`: register `rule: inline-style`, file `packages/ui/src/atoms/progress-bar/useProgressBar.ts`, exact subject `'--eg-progress-fill': fillColor`, with scoped evidence `docs/components/progress-bar/v0.3/spec.md#6-appearance` and the L2 fill-only validation rationale. Do not exempt any other style.
- `scripts/catalog_data.py`: update the ProgressBar row, regenerate `docs/CATALOGO.md`, and rebuild `packages/system/design-system.json` and `packages/system/system.md` with the additive API and recipe classes. The public exports, recipe names, catalog level and Radix base do not change.
- Extend the existing ProgressBar CSS/SSR and packed-consumer assertions in `scripts/package-exports.test.mjs` and `scripts/package-consumption.test.mjs` for the opt-in rule and media paint without weakening the no-color assertions. Confirm the precompiled rule emits `background-color: var(--eg-progress-fill)` via the existing source in `packages/ui/src/styles/compiled.css`, and check the flat `lg` fill and forced-colors cascade in a browser.
