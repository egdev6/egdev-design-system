# SectionNav v0.5 — implementation plan

**Authority:** [amendment](spec.md), [T7 dock](../../../proposals/website-vi/t7-section-nav.md), [Wave 2](../../../proposals/website-vi/pulso-parity-wave-2.md) and [L18–L19](../../../../odd/tasks/pulso-parity.md#log). Preserve [v0.4](../v0.4/implementation-plan.md) interaction decisions.

1. Add public tests for pill, actual portalled dialog, root-only glass guard, state, current names, typography and compact minimums. Keep existing ProgressBar, focus/disclosure/navigation and Grafito checks.
2. In `types.ts`, add static token-backed paint, typography and geometry to existing variants. Use the existing trigger's Radix open state for pill paint, without mirroring it. In `useSectionNav.ts` compose per part with `cn()`; apply the panel class to PopoverContent in `SectionNav.tsx` only. Do not broaden what consumers can override on shared Popover.
3. Reuse the isolated section-nav story realm for qualified dark and uncertified bright scenarios. No shared primitive, token, registry, legacy or barrel edit. No stylesheet.
4. Run focus gates; parent integrates shared stylesheet pins, source revisions and derived artifacts and reviews browser contrast, focus and geometry separately.

## Amendment plan (#698 S6)

**Authority:** [#698 / S6](../../../../odd/tasks/pulso-698.md#specs) and the [S6 amendment](spec.md#amendment-698-s6-4-december-2026). The plan goes with the change per [Pulso parity L19](../../../../odd/tasks/pulso-parity.md#log). Builds on the #698 S1 gate form; keep it positive.

1. Add public row tests and production-CSS checks before changing styles: the Pixel and number are not hidden, the row radius, inset and ink are emitted on the Pulso scope only, the current row keeps white ink with a later system twin, the row name loses the tracking, and the exact unscoped Grafito classes of the row, number, name and Pixel are pinned.
2. In `types.ts`, add the scoped radius, inset and ink utilities to the row recipe, add the name tracking, and delete the Pulso-only visually-hidden recipe of the number. Keep the Grafito-detail recipe for the disclosure chevron only. In `SectionNav.tsx` stop reusing it on the Pixel, and in `useSectionNav.ts` compose the number from its base recipe. Do not touch the disclosure, Popover, focus, navigation or progress logic.
3. Row height (owner decision L4; the Pulso-scoped token `--size-pulso-dock-row-min: 41px` is added by the parent): add the static `pointer-fine` minimum and a Pulso-scoped `box-border` to the row recipe, and keep `min-h-14` for touch. Write the class assertion and the production-CSS assertion for the `@media (pointer: fine)` rule first (RED), then the utilities (GREEN); the packed browser check measures the rendered 56px row.
4. Update the English `PulsoOpen` story description (name unchanged). No stylesheet, new prop, token or dependency.
5. Run the focused checks, typecheck and lint. Report the registry source hash and the shared pins that assert the hidden Pixel and number to the parent.
