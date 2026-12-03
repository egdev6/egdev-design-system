# T7 — CommunityCard: Discord cards on one surface

**Draft amendment, not a new spec version** · [Approval batch](README.md) · [#665](https://github.com/egdev6/egdev-design-system/issues/665) / [#609](https://github.com/egdev6/egdev-design-system/issues/609). `P` and `M` use the [batch evidence key](README.md#evidence).

## Confirmed component and approved reversal

The Discord section is the **CommunityCard** composition, not a separate DiscordCard or PhotoFrame: the [approved Community scene](../../components/web-catalog/v0.1/scene-recipes.md#community-scene) uses two public `CommunityCard`s with a mark and supplied action, matching the two `.dc-card` articles (P:1158–1169) and the evidence's `#discord article` heading/header/body mapping (M:350–354,376,398,418). The [public JSX](../../../packages/ui/src/molecules/community-card/CommunityCard.tsx) and [paint hook](../../../packages/ui/src/molecules/community-card/useCommunityCard.ts) confirm the native named article, top band, mark, body and action. The site source was not inspected; the package owner and approved composition are established by those parts and the recorded comparison.

[CommunityCard v0.4](../../components/community-card/v0.4/spec.md), approved in [L17](../../../odd/tasks/website-backlog-v2.md#log), kept a fixed raised tonal band with no divider in Pulso, an agreed heading step and one signature glow; no new header layout. Reopen the tonal-band and single-signature treatment plus title/measure **only for Pulso**. This stays the exported molecule. No condition prop, asset, mark resize/fit rewrite, new grid or card-wide activation.

## Target and proposed class delta

| Part | Reference and recommendation |
| --- | --- |
| Single painted card | Both cards are `.glass.card` with a transparent top row; no independent higher band or interior line (P:407–411,1158–1165; M:359–364,382–395). Compose one [Wave 2 resting glass surface](pulso-parity-wave-2.md#named-recipe--pulso-glass) and its single opaque fallback. Retain the band marker as the **structural** header, but remove its independent fill, sheen, border and shadow in Pulso. No additional signature layer or article hover (M:444–449). |
| Layout | Eyebrow/mark top row across the card, `16px` gap, `72px` minimum rather than a fixed band; card uses `16px` vertical gaps and `32px` outer padding wide. In the ≤760px single-column **host** reference, padding is `24px` and top row has no 72px minimum (P:406–408,417; M:371–372). Use Wave 1 spacing and keep the grid/columns in the host. Keep action pushed to the bottom under stretch (P:411). |
| Title | Display family, uppercase, `800`, `clamp(36px, 3.6vw, 56px)`, line-height `.9` (P:20,409). At 1440px the target is `51.84px` / `46.656px` (M:410–412). Reuse Wave 1 `--text-heading-section` for the size, scope the line-height to this title, and allow wrap on long/localized copy and at zoom instead of forcing a single line. |
| Copy | Barlow body `16px`/400 with `1.55` line-height and measure `44ch`, secondary ink; measured `397.75px` width and `24.8px` line-height at M:3 conditions (P:8,21,410; M:422,430–434). Constrain the standard prose paragraph in the existing body part with scoped CVA; do not constrain the title, mark, arbitrary rich children or pinned action to the paragraph width. |

Keep `title`, `level`, `eyebrow`, native slots, supported class merge and stable `eg-community-card` parts. No new own prop or change to `visual-treatment` in the [registry](../../../skills/_shared/prop-naming.json). Mark image dimensions/alt and the named action are preserved; no stylesheets or consumer appearance overrides.

| Proposed scoped token | Exact value | Gate |
| --- | --- | --- |
| `--leading-pulso-community-title` | `.9` (P:409; M:410–412) | needs owner confirmation |
| `--leading-pulso-community-copy` | `1.55` (M:430–432, `24.8px / 16px`) | needs owner confirmation |
| `--measure-pulso-community-copy` | `44ch` (P:410) | needs owner confirmation |

**Grafito / unavailable evidence.** App and unknown register retain the existing higher header band, divider, title, copy sizing and mark layout. The post-cleanup site's computed widths/paint and whether every longer localized title fits the agreed wide measure are **undeterminable** from the one measured composition.

## Planned acceptance

- `CommunityCard.test.tsx`: preserve named article and heading rank, optional eyebrow, raw/native/custom mark handling and one supplied named action. Assert same DOM/order and no new article focusability.
- Built/packed browser: compare co-visible cards in Pulso (one paint plane per card, no extra hover) and unchanged Grafito. Measure 44ch paragraph and fluid title with loaded fonts; action alignment, mark fit, narrow/long-text and zoom reflow, touch target and forced-colors/opaque fallbacks. Request representative pair and long-title crops. Visual conformity: **Not evaluated**.
