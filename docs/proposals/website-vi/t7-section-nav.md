# T7 — SectionNav: Pulso dock typography and progress

**Draft amendment, not a new spec version** · [Approval batch](README.md) · [#615](https://github.com/egdev6/egdev-design-system/issues/615). `P` and `M` use the [batch evidence key](README.md#evidence).

## Current contract and reversal

[SectionNav v0.4](../../components/section-nav/v0.4/spec.md) was approved in [L14](../../../odd/tasks/website-backlog-v2.md#log). It already has a register-only dock with a separator, responsive token-based minimums and 20/16 type, a plain portalled index, and a decorative progress clip. Its explicit non-goals include copying reference dimensions or using an exact 18px step. Reopen that size/type choice and its overlay paint, not disclosure or page-navigation behavior. The [types](../../../packages/ui/src/organisms/section-nav/types.ts) and [rendered parts](../../../packages/ui/src/organisms/section-nav/SectionNav.tsx) confirm the exported organism's separate Popover trigger and native next link, label/number, portal and existing small `ProgressBar`. Use those parts; do not extract, duplicate or implement a second navigator.

## Target and proposal

| Part | Reference and scoped class change |
| --- | --- |
| Dock pill | Use the [Wave 2 pill/list glass recipes](pulso-parity-wave-2.md#named-recipe--pulso-glass) and their fallback, not the generic Popover or Surface overlay paint. Use `52px` regular / `46px` compact at ≤520px as minimum block sizes rather than fixed heights (P:622,655; M:1384). Derive them from Wave 1 spacing (`--space-12 + --space-1` and `--space-12 − --space-1/2`). Replace the taller v0.4 Pulso child minimums with the available pill interior after the rim; preserve ≥44px targets and let the pill grow for reflow. Keep safe-area positioning independent of paint, and widen the reference's compact `42px` next target (P:655). |
| Number, separator and current label | Use `--font-display` (Barlow Condensed, P:20,61,624); numbers tabular, zero-padded, neon, 800 weight, `18px`, `.06em` tracking (P:61,625; M:1391,1399–1402). Use `1 × 18px` red `.45` separator (P:626), white uppercase name at 800, `19px/22px`, `.08em` tracking (P:624,628; M:1419–1423). At ≤520px both sizes are `16px` (P:655). Use the existing ink roles, border width, 16px type, 800 weight and meta tracking where equal; scope new role values to the dock. Do not copy the fixed-height clipped text mask; long names wrap with readable focus and order. |
| Index panel | Panel is a separate portalled surface, `20px` radius, `230px` reference minimum and `8px` inside padding (P:641; M:1445–1450,1457–1458). Scope width to room inside safe areas so it can shrink; use the body family, `15px`/600 link label (P:21,647; M:1517–1519), exact case of the supplied text and existing current-location cue. Red `.12` active row is decorative, not a replacement for the existing underline. Preserve v0.4's plain link list, not the reference's delayed hover-open or row decoration engine (P:643–654). |
| Progress | Full inline width on the pill's bottom edge, square-ended `2px` track, white `.08` track with solid neon fill, left-origin linear fraction in the reference (P:639–640,801,1261). Reuse `ProgressBar size="sm" edge` and its token-backed edge/brand paint; under Pulso `--spacing/2` already yields 2px. Clip only this decorative layer, never the focused trigger/link. It remains hidden from AT; keep the host-supplied value, clamp through ProgressBar and preserve the existing no-motion path. Do not introduce document scroll calculations into SectionNav. |

Use static scoped CVA and per-part `cn()` with the current Popover state, no new public prop, class hook or stylesheet. `activeId` stays `active-section-id` in the [registry](../../../skills/_shared/prop-naming.json); `value`, disclosure API, links, focus/escape/restoration, wrapping next/up cue and fallback names keep their current contracts. The new font sizes are local; don't retune global metadata.

| Proposed scoped token | Exact value | Gate |
| --- | --- | --- |
| `--text-pulso-dock-number` | `18px` (P:625; M:1399) | needs owner confirmation |
| `--text-pulso-dock-number--letter-spacing` | `.06em` (P:625; M:1402) | needs owner confirmation |
| `--text-pulso-dock-name` | `19px` (P:628; M:1419) | needs owner confirmation |
| `--text-pulso-dock-name--line-height` | `22px` (P:628; M:1421) | needs owner confirmation |
| `--radius-pulso-dock-list` | `20px` (P:641; M:1447) | needs owner confirmation |
| `--size-pulso-dock-list-min` | `230px` (P:641; M:1458) | needs owner confirmation |

**Grafito and unavailable evidence.** The app retains its existing pill, labels, list, overlay, separator policy and progress styling; do not change shared ProgressBar defaults. The old DS dock label and portalled list selected in M were not found (M:1407–1436,1440–1470). Updated DS comparison, dynamic label width and real backdrop compliance for both pill and portal are **undeterminable** until remeasured; the latter controls use of transparency.

## Planned acceptance

- `SectionNav.test.tsx`: maintain controlled/uncontrolled disclosure requests, current/native destinations including wrap, unmatched/empty, decorative progress and accessible separate controls. Run existing Popover keyboard/dismiss/focus and portalling regressions; no hover-open.
- Browser, built and packed: compare type/ink/case/tracking, separator, pill/portal paint, and progress at empty/middle/full states without clipped focus or reduced touch targets. Probe 519/520/521 CSS px, narrow viewport, zoom, long localized labels, RTL, preference and unbounded-backdrop fallbacks. Compare unchanged Grafito/unknown register and request closed/open component-zone captures. Visual conformity: **Not evaluated**.
