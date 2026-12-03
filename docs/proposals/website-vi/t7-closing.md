# T7 — Closing: leading CTA icons and natural third-action wrap

**Draft amendment, not a new spec version** · [Approval batch](README.md) · [#665](https://github.com/egdev6/egdev-design-system/issues/665). `P` and `M` use the [batch evidence key](README.md#evidence).

## Existing contract and ownership

[Closing v0.1](../../components/closing/v0.1/spec.md) plus the [approved v0.2 titleVariant amendment](../../components/closing/v0.2/amendment.md) makes Closing a passive scene: the consumer supplies one to three named actions in order. CTA contents, Button/Link behavior and reordering or cloning children are non-goals and **remain so**. There is no approved trailing-icon or fixed single-row promise to reverse: v0.1 already shows leading Button icons and natural wrapping. Reopen only the Pulso copy-column geometry pinned in v0.2 for enough fidelity to the wrapped CTA row; do not reopen title choice, copy or media choreography. The exported [Closing JSX](../../../packages/ui/src/organisms/closing/Closing.tsx) renders children as supplied and [Closing CVA](../../../packages/ui/src/organisms/closing/types.ts) already has `flex flex-wrap gap-3`. Reuse it instead of creating a CTA component.

## Reference and changes

- **Icon before label:** All three source actions place their icon before the label in DOM order (P:1181–1184). Use the existing [Button](../../../packages/ui/src/atoms/button/types.ts) with `iconPosition="start"` and a decorative `icon`, including for a compatible `asChild` anchor. Preserve supplied order, names, targets and rel policy. This is a Pulso host composition change; do not flip the default Button icon side or CSS-reorder icon/text. The [registry](../../../skills/_shared/prop-naming.json) already maps `iconPosition` to `icon-placement`; no naming or new API decision.
- **Third action:** Keep whole controls wrapping on demand in place: the reference row is flex-wrap, `12px` gap and `32px` top margin (P:137,435); Button itself is inline flex with `10px` icon gap and `48px` minimum height (P:66,1181–1184). When the first two fit and the third does not, it moves intact to the next line, retaining DOM/Tab order. Do not force the third onto a second line at every viewport. Button's existing `labelWrap` (`control-label-wrap`) is only for text that itself needs to reflow, not for wrapping a third flex item.
- **Available measure:** Use the [Wave 1](pulso-parity-wave-1.md) usable width in the host (at 1440px the `1280px` wrapper less two `40px` gutters yields `1200px`, x=120; P:23,43). With media the reference grid is `1.25fr / 1fr` with `clamp(24px, 4vw, 64px)` gap (P:431) and stacks at ≤860px (P:437). At 1440px this gives a copy track of about `634.67px`, consistent with the heading's measured width `634.656px` (M:1671). Propose only a scoped gap adjustment in Closing's existing media-grid CVA above the stacking boundary, plus the host's correct non-double-gutter wrapper. Keep the existing narrow gap, media ordering, wrapping row and `titleVariant` unchanged by this decision. Wave 2 owns Button paint.

**New token — needs owner confirmation:** `--gap-pulso-closing-grid: clamp(24px, 4vw, 64px)` (P:431). No new props, part hooks, stylesheet or unrelated grid changes.

**Grafito / unavailable evidence.** No new app layout or icon defaults. The exact widths of the three CTA labels and the viewport where the real third CTA first wraps are **undeterminable** from P and M (M:1650–1693 covers the heading, not these controls). Reproduce with real fonts, native widths and the matched Pulso copy/media; do not pin a breakpoint from the heading measurement.

## Planned acceptance

- `Closing.test.tsx`/host composition: three independent named actions with decorative icon preceding text and no remount, cloning, extra action or destination. Exercise native/Slot keyboard and tab order, optional media and existing title variants. Button's default trailing-icon case remains unchanged.
- Built/packed browser at M:3 conditions, around the third-action wrap and around the sourced stacking boundary: measure column edge, gap, vertical positions and no clip/overflow. Verify flexible wrap when all three fit versus when action three alone moves, long localization, zoom and 44px touch targets. Compare unchanged Grafito and request a matched CTA-row crop. Visual conformity: **Not evaluated**.
