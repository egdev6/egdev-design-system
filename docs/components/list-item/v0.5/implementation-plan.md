# ListItem v0.5 — implementation plan

**Authority:** [#688](https://github.com/egdev6/egdev-design-system/issues/688), [T1 / S1 and S6](../../../../odd/tasks/pulso-glass-688.md#specs), and the [v0.5 amendment](spec.md). The plan goes with the change per [L19](../../../../odd/tasks/pulso-parity.md#log).

1. Add public ListItem and production CSS checks in the component folder before changing paint. Exercise the exact Pulso root/backdrop gates and system colors; keep linked/passive and unrelated variants distinct.
2. Add static CVA to `types.ts` for the editorial root and compose through `useListItem.ts`. Preserve the Surface structure, Slot, part classes and state attributes. The existing root marker gives the owner selector precedence over the earlier BlogGridRow paint without affecting other registers.
3. Add an English `EditorialPulsoGlass` fixture to `ListItem.stories.tsx` that compares a certified and uncertified scope using the existing register preview. No stylesheet, public API, token, dependency or shared file changes.
4. Run the focused component/production CSS checks, typecheck and lint; record results separately from packed/browser evidence and parent re-pins.
