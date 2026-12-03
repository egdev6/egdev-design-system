# SectionNav v0.5 — implementation plan

**Authority:** [amendment](spec.md), [T7 dock](../../../proposals/website-vi/t7-section-nav.md), [Wave 2](../../../proposals/website-vi/pulso-parity-wave-2.md) and [L18–L19](../../../../odd/tasks/pulso-parity.md#log). Preserve [v0.4](../v0.4/implementation-plan.md) interaction decisions.

1. Add public tests for pill, actual portalled dialog, root-only glass guard, state, current names, typography and compact minimums. Keep existing ProgressBar, focus/disclosure/navigation and Grafito checks.
2. In `types.ts`, add static token-backed paint, typography and geometry to existing variants. Use the existing trigger's Radix open state for pill paint, without mirroring it. In `useSectionNav.ts` compose per part with `cn()`; apply the panel class to PopoverContent in `SectionNav.tsx` only. Do not broaden what consumers can override on shared Popover.
3. Reuse the isolated section-nav story realm for qualified dark and uncertified bright scenarios. No shared primitive, token, registry, legacy or barrel edit. No stylesheet.
4. Run focus gates; parent integrates shared stylesheet pins, source revisions and derived artifacts and reviews browser contrast, focus and geometry separately.
