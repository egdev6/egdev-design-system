# LanguageSwitcher v0.2 — implementation plan

**Authority:** [#688](https://github.com/egdev6/egdev-design-system/issues/688), [T1 / S5 and S6](../../../../odd/tasks/pulso-glass-688.md#specs), and the [v0.2 amendment](spec.md). The plan goes with the change per [L19](../../../../odd/tasks/pulso-parity.md#log).

1. Add public-pair and production CSS checks before changing paint. Pin the group/current fills, native current selector and bounded support/preferences gate.
2. Extend the existing group and Chip-link CVA in `types.ts` and keep the existing hook and JSX composition. Use only root-register and owned-part selectors; do not edit the shared Surface or Chip recipes. Keep the focus/current cues, geometry, navigation and labels.
3. Add an English `PulsoChipPaint` story via the existing register preview, comparing the certified and opaque paths. No stylesheet, new prop, token or dependency.
4. Run the focused checks, typecheck and lint. Report registry source hashes and shared story/packed-consumer re-pins to the parent.
