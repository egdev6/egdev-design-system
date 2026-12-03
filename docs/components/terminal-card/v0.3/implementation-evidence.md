# TerminalCard v0.3 — implementation evidence

## Authority and scope

[S3 / T13; S4 / T14 and L18–L19](../../../../odd/tasks/pulso-parity.md#log), the [Wave 2 adoption](../../../proposals/website-vi/pulso-parity-wave-2.md#adoption-one-component-contract-at-a-time) and [T7 TerminalCard](../../../proposals/website-vi/t7-terminal-card.md), [spec](spec.md) and [implementation plan](implementation-plan.md). No public props, parts, markers, runtime modules or stylesheets added.

## Test-first evidence

Focused command: `pnpm exec vitest run packages/ui/src/molecules/now-card packages/ui/src/molecules/project-card packages/ui/src/molecules/terminal-card packages/ui/src/molecules/community-card packages/ui/src/primitives/surface --maxWorkers=2 --no-cache --configLoader runner`.

- **RED (exit 1):** public paint and width assertions failed; the production CSS had neither a scoped width default nor the transparent bar (4 failures: 2 public, 2 CSS).
- **GREEN (exit 0):** 14/14 public tests and both TerminalCard production rule checks pass. The emitted width is `min(100%, var(--container-pulso-terminal))` on an entirely zero-specificity selector; ordinary host layout utilities continue to merge and take precedence over it in the utility layer. The bar has no fill, sheen or edge shadow and keeps only its bottom line under Pulso.
- **PRESERVE:** unchanged Grafito frame, raised bar, uncapped host width, order of definitions, shell, wrap classes and decorative reduced-motion caret. Story: `PulsoAboutColumn` shows default and host-sized cards. Actual border-box measurement at 420px, narrower host and wider override remains a browser check.

The RED run had **12 failures and 216 passes**. The GREEN run and the post-format rerun both passed **228/228 across seven files**, including the **20 Surface tests** for the shared bounded, support, reduced-transparency and forced-color rules. `pnpm typecheck` exited 0; final `pnpm lint` exited 0 after correcting the initial formatting diagnostics.

## Parent integration and remaining proof

Update the existing [registry source](../../../../skills/_shared/prop-naming.json) usages of `packages/ui/src/molecules/terminal-card/types.ts`: stale `sha256:272636033bfd749938ee312ba4b4087cb8f5c5b553397df524c480d783ef375d` → reviewed `sha256:09eb59b671f61cdb22a544325f85919a57279c9c699e9b94eeb5328e65332ff1`.

- `TerminalCard / TerminalCardProps`: `accessible-name`.
- `TerminalCardList / TerminalCardListProps`: `collection-items`.
- `TerminalCardBar / TerminalCardBarProps`: `shell-label`.
- `TerminalCardRow / TerminalCardRow` (2): `surface-material-tone`, `terminal-caret`.

- `scripts/catalog_data.py:84`: link v0.3 with the Pulso-only measure and transparent bar; describe the retained Grafito header.
- `scripts/package-exports.test.mjs:8658`: keep the no-new-marker-rule guard, but allow scoped scanned utilities that use `.eg-terminal-card` only as an ancestor. Its browser probe at `:8742–8872` still expects tonal Pulso paint and uncapped width in both registers; re-pin the Pulso range, bar/fallback and host override, retaining Grafito and long-value/contrast checks.
- `packages/ui/src/lib/storybook-css.test.ts:776` and `scripts/package-consumption.test.mjs:6177`: the rim-only declaration still exists. Keep that pin and add the width and bar/fallback rules. No story-inventory re-pin: `PulsoAboutColumn` keeps its name.
- Where the site's About card should use the 420px default, ensure its host does not explicitly override width.
- Regenerate the registry view, catalog and system artifacts from their canonical sources, without changing any convention approval or historical receipt. This change did not edit shared files.

The in-memory build tests the production CSS entry, not computed browser styles. Packed React 18/19, actual scene bounds/contrast and matching captures were not run. Visual conformity: **Not evaluated**.
