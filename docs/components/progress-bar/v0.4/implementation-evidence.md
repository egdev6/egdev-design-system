# ProgressBar v0.4 — implementation evidence

**Scope:** [#724 Quorb follow-up](https://github.com/egdev6/egdev-design-system/issues/724#issuecomment-7455988024), [ODD T1 / S1, S3–S4](../../../../odd/tasks/series-color-724b.md#specs), [Quorb relay L1 / owner decision L2](../../../../odd/tasks/series-color-724b.md#log), [spec](spec.md) and [plan](implementation-plan.md). The component delta is implemented; shared T2 integration is separate.

## Observed checks

| Check | Command | Result |
| --- | --- | --- |
| RED | `pnpm exec vitest run --no-cache --configLoader runner packages/ui/src/molecules/gauge-group/GaugeGroup.test.tsx packages/ui/src/atoms/progress-bar/ProgressBar.test.tsx` | Exit 1: 7 failed, 121 passed. Both muted cases (sm edge and lg well) emitted `--eg-progress-fill: #12abef`. The other five failures were the new GaugeGroup cases. |
| GREEN / PRESERVE | Same focused command | Exit 0: 128 passed (44 ProgressBar, 84 GaugeGroup), including after formatting corrections. Valid color on a muted bar yields identical no-color muted markup. The same color applies when changing to default and is dropped when returning to muted. The v0.3 default color and invalid-input cases retain their fill, geometry, semantics and forced-colors class contracts. |
| Types | `pnpm typecheck` | Exit 0: root and four workspace typechecks passed. |
| Lint | `pnpm lint` | Final exit 0: 1172 files checked. Initial test formatting errors were corrected. |

`FillColors` shows default colored quota fills; `MutedWithColor` shows the unchanged muted fill. The checks are DOM-based. Emitted CSS, computed paint under media preferences, packed consumers and browser Controls were **Not evaluated**. No new visual capture or approval is claimed.

## Shared re-pins (T2)

- `AGENTS.md` and `skills/_shared/component-contract.md`: narrow the existing ProgressBar fill-only color exception to the `default` variant (including omission). The property, utility, validator and existing no-other-part boundary do not change.
- `skills/_shared/prop-naming.json`: re-pin all seven existing usages of `packages/ui/src/atoms/progress-bar/types.ts` from `sha256:144093ad5e22a95bbce278dcdbc66ce3f631fa013a9dfacf962e8012c7494e2e` to `sha256:58ddc8ef69133e64093a515181efdc9df1d0245626af16feaa693390061f80e1`. No usage type or approval changes. Keep `ProgressBarProps.color` under `progress-fill-color`; see the [shared convention recommendation](../../gauge-group/v0.4/implementation-evidence.md#registry-and-shared-re-pins-t2).
- `scripts/m3-audit-prepass.exceptions.json`: retain the exact `'--eg-progress-fill': fillColor` subject and update its scope citation to [v0.4 §6](spec.md#6-appearance), applying only to the default fill. No new custom property or stylesheet exception.
- `scripts/catalog_data.py`: re-pin ProgressBar to v0.4 and note muted precedence. `scripts/design-system-artifact.test.mjs`: update the older color-description assertion to pin default-only paint and muted precedence; extend the proposed convention's component/type coverage when recording GaugeGroup. Regenerate catalog and system artifacts with the GaugeGroup changes.
- `scripts/package-exports.test.mjs` and `scripts/package-consumption.test.mjs`: preserve the existing static CSS and default-color cases; add packed SSR/consumer parity between muted with and without a valid color. `packages/ui/src/lib/storybook-controls.test.ts`: keep the existing optional text control and no default args; cover the new example without adding a control or changing the variant choices.
