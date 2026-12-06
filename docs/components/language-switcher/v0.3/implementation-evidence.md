# LanguageSwitcher v0.3 — implementation evidence

[#729](https://github.com/egdev6/egdev-design-system/issues/729) · [ODD T1, S1–S2 and L1–L3](../../../../odd/tasks/language-switcher-729.md#log) · [Specification](spec.md) · [Plan](implementation-plan.md)

## Observed behavior

Focused command: `pnpm test packages/ui/src/molecules/language-switcher packages/ui/src/lib/storybook-docgen.test.ts packages/ui/src/lib/storybook-controls.test.ts -t 'LanguageSwitcher|LS-AC07|LS3-04'`.

- **RED:** exit 1; 30 passed, 4 failed, 481 skipped. The new hidden-mode links still rendered visible names and the check and lacked the centered width floor. Docgen and Storybook had no `hideLabel` row. The existing current-link rules and labelled rendering passed.
- **GREEN:** exit 0; 34 passed across 4 files, 481 skipped. With `hideLabel={true}`, both anchors kept their accessible names, `lang`, explicit or derived `hreflang`, and the authored `aria-current`. The decorative artwork remained `aria-hidden`, labels used the emitted `sr-only` utility, and the check was absent. The production CSS emitted the `--space-14` minimum width and coarse-pointer minimum height. Installed Storybook extraction returned an optional boolean control with default `false` and no injected arg.
- **PRESERVE:** Omission and explicit `false` produced identical markup, including visible names and the decorative current check. Existing locale validation, native navigation, TopBar composition, and current-link paint tests passed.

**Current cue (S1 / L3):** Pulso retains the red .12 fill in eligible bounded hosts, with the original opaque fallback, and red .45 rim. Grafito already has Chip's `aria-current` active gradient, selected rim and stronger edge. The production stylesheet contains the forced-colors current outline. No new current paint was needed in either register. The `FlagsOnly` story demonstrates the opt-in in both registers.

## Integration

`visually-hidden-label` now records the reviewed `LanguageSwitcherProps.hideLabel` boolean usage. The other four observations of the same types file were refreshed to the same whole-file SHA-256. Usage observations are excluded from the convention hash; its approval, meaning, aliases and exceptions remain unchanged. The catalog points to v0.3. The generated system artifact changes only the LanguageSwitcher component and this naming usage; the system Markdown and MCP examples were refreshed. Existing packed fixtures do not pin an exhaustive switcher prop list.

| Command | Observed result |
| --- | --- |
| `pnpm props:docs` | Exit 0; regenerated the registry view. |
| `python3 scripts/build_catalog.py` | Exit 0; 125 catalog rows, 117 for UI. |
| `pnpm artifact --write` | Exit 0; refreshed the JSON artifact. |
| `pnpm system:docs` | Exit 0; refreshed the system reference. |
| `pnpm mcp:readme` | Exit 0; regenerated the MCP examples. |
| `pnpm lint` | Exit 0; 1,172 files checked. |
| `pnpm props:check` | Exit 0; registry valid and view current. |
| `pnpm test:props` | Exit 0; 157 passed. |
| `pnpm typecheck` | Exit 0; root TypeScript and CLI, tokens, MCP and UI checks passed. |
| `pnpm test` | Exit 0; 4,989 passed across 173 files. |
| `pnpm test:artifact` | Exit 1; 119 passed, 2 failed. The LanguageSwitcher artifact assertions passed; concurrent Carousel changes blocked the whole-artifact checks below. |
| `pnpm test:system` | Exit 0; 54 passed. |
| `pnpm system:check` | Exit 0; generated Markdown current for the artifact. |
| `pnpm test:mcp` | Exit 0; 110 passed. |
| `pnpm audit:prepass --unit LanguageSwitcher` | Exit 0; 1 unit, 0 mismatches, 1 candidate for the existing `LanguageSwitcher.css.test.tsx`, already used for production CSS checks in v0.2. |

`pnpm test:artifact` failed at `scripts/design-system-artifact.test.mjs:3230` (stale bytes) and `:3661` (whole-inventory docgen parity). The failure reports Carousel's `fadeEdges` and `hideScrollbar` inputs, introduced in concurrent changes in `packages/ui/src/molecules/carousel/types.ts:130` and `:136`. Those changes are not part of #729 and were not regenerated into the artifact. Rerun the whole-artifact checks after the parent isolates or integrates the Carousel work.

**Verdicts:** S1 and S2 are covered by the focused public DOM and production CSS checks. T1's full integration validation remains open because of the whole-artifact failures. No worker-created scratch directory was needed. Actual hit rectangles, visual conformity, live Storybook controls, and the full build and packed-consumer checks were **not evaluated** in this unit.
