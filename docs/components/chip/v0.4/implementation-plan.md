# Chip v0.4 — implementation plan

**Authority:** [amendment](spec.md), [Wave 2](../../../proposals/website-vi/pulso-parity-wave-2.md), [L18–L19](../../../../odd/tasks/pulso-parity.md#log). Retain [v0.3](../v0.3/implementation-plan.md) state/links.

1. Add public-mode and production stylesheet checks to `Chip.test.tsx` before paint changes. Use the existing ProjectCardTags marker and the existing NotesBoardSide position within NotesBoard, not generic list/Chip selectors.
2. In `types.ts`, declare static scoped CVA. Compose only in the static branch of `useChip.ts`; never attach the new paint to the shared ChipGroup recipe, toggle or link. No stylesheet, extra module or marker.
3. In `Chip.stories.tsx`, show both approved static compositions in an isolated Pulso story with a certified dark backing.
4. Run focus gates; parent refreshes registry source revisions, then checks packed visuals and contrast separately.
