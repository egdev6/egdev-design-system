# LanguageSwitcher v0.2 — implementation plan

**Authority:** [#688](https://github.com/egdev6/egdev-design-system/issues/688), [T1 / S5 and S6](../../../../odd/tasks/pulso-glass-688.md#specs), and the [v0.2 amendment](spec.md). The plan goes with the change per [L19](../../../../odd/tasks/pulso-parity.md#log).

1. Add public-pair and production CSS checks before changing paint. Pin the group/current fills, native current selector and bounded support/preferences gate.
2. Extend the existing group and Chip-link CVA in `types.ts` and keep the existing hook and JSX composition. Use only root-register and owned-part selectors; do not edit the shared Surface or Chip recipes. Keep the focus/current cues, geometry, navigation and labels.
3. Add an English `PulsoChipPaint` story via the existing register preview, comparing the certified and opaque paths. No stylesheet, new prop, token or dependency.
4. Run the focused checks, typecheck and lint. Report registry source hashes and shared story/packed-consumer re-pins to the parent.

## Amendment plan (#698 S5)

**Authority:** [#698 / S5](../../../../odd/tasks/pulso-698.md#specs) and the [S5 amendment](spec.md#amendment-698-s5-4-december-2026). The plan goes with the change per [Pulso parity L19](../../../../odd/tasks/pulso-parity.md#log). Builds on the #698 S1 gate form; keep it positive.

1. Add production-CSS checks on the public pair before changing paint: the current link's fill and rim, the retained opaque and system values, the untouched group and other option, and the red rules selecting only the native current marker.
2. In `types.ts`, change the glass fill of the existing current-link chain from the chip tint to `bg-alpha-red-12`, add `border-border-brand` on the current selector, and add its `CanvasText` forced-colors twin on the same selector. Keep the opaque and system fills, the focus and current cues, and the shared hook and JSX composition. Use only token utilities and root-register selectors; do not edit the shared Surface or Chip recipes.
3. Update the English `PulsoChipPaint` story description and the component description; keep the story name. No stylesheet, new prop, token or dependency.
4. Run the focused checks, typecheck and lint. Report the registry source hash and the shared pins that assert the old chip tint to the parent.
