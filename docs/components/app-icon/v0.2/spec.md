# AppIcon v0.2 — extra-small frame

- **Version / status:** v0.2 — Draft snapshot recording the implemented [#752 owner-approved scope](../../../../odd/tasks/quorb-752.md#log). This document's digest and visuals have not been separately approved.
- **Amends:** [AppIcon v0.1](../v0.1/spec.md); everything not stated here is unchanged. The [v0.1 captures](../v0.1/implementation.md#captures) remain historical.
- **Authority:** [#752 owner decision](https://github.com/egdev6/egdev-design-system/issues/752), recorded as L2; L3 separately widens the preset scale. See the [bounded implementation plan and evidence](implementation.md).
- **Snapshot identity:** `version: v0.2`; `contentSHA256: f9566e56a6a3ced897aa6d21a77979894dbda9f16068b80941ec1e493a196668`; `visualHashes: VIS-01 Pending`; `approvalReference: Pending`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/410`; `latestPublishedComment: Pending`.
<!-- contentSHA256-scope: ## 1. Purpose and scope -->

## 1. Purpose and scope

Quorb needs a compact provider logo where a two- or three-letter monogram replaces unavailable artwork. Extend the existing AppIcon atom with a preset rather than adding a component, asking consumers to style internals, or publishing an 8px type step. AppIcon stays a passive application identity in `@egdev/ui`; Quorb adoption is outside this change.

## 2. Anatomy and composition

The existing Surface-composed Radix Avatar root remains a square with the `eg-app-icon` marker. Radix's contained image and decorative fallback keep their existing hosts. No new part selector, layer, Material treatment, ref, or `asChild`.

## 3. Public API

| Prop | Delta |
| --- | --- |
| `size` | `AppIconSize = 'xs' \| 'sm' \| 'md' \| 'lg'`. Optional select, still defaults to `md`. |
| `monogram` | Still a required string rendered exactly as supplied. Provide one or two grapheme clusters, or three at `xs`. No rewriting, truncation or case conversion. |

The [registry](../../../../skills/_shared/prop-naming.json) and its [generated view](../../../prop-naming.md) are authoritative for naming. The [#752 naming receipt](../../../decisions/prop-naming-size-scale-752-approval.json) amends `preset-dimensions` / `size`; AppIcon uses a contiguous ascending subset of the shared [size scale](../../../../skills/_shared/component-contract.md#cross-cutting-api-policies) with no naming exception. Reuse `brand-monogram` / `monogram` for compact app initials; the third grapheme is AppIcon-specific, not a global amendment. `identity-image-source` / `src` and `accessible-name` / `label` are unchanged. The reviewed usage source is `packages/ui/src/atoms/app-icon/types.ts#AppIconProps`; the registry pins its bytes.

## 4. Behavior

Only the fallback typography and frame size differ at `xs`. Radix shows the monogram while the image is absent, loading or broken and replaces it with the same contained decorative image on load. The caller chooses suitable initials; the component counts graphemes for tracking only. Runtimes without `Intl.Segmenter` count code points for that styling decision.

## 5. Accessibility

Fallback letters stay hidden from assistive technology even if the outer icon is named. A nonblank `label` still names the image role; otherwise equivalent nearby text or a named parent control supplies meaning. Do not use the micro recipe for labels, body copy or other meaningful text. The 20px square is not a touch target.

## 6. Appearance

| Preset | Grafito frame | Pulso frame | Monogram |
| --- | ---: | ---: | --- |
| `xs` | 20px (`size-6.25`, 6.25 × 3.2px) | 20px (root-scoped `size-5`, `--space-5`) | `text-micro` |
| `sm` | 25.6px | 32px | `text-label-default` |
| `md` | 32px | 40px | `text-body-default` |
| `lg` | 38.4px | 48px | `text-body-default` |

`--text-micro` and its companions publish 10px, 1.2 line height, 600 weight and −0.08em tracking. The 10px is the final #752 value (equivalent to 12.5px × 0.8 under [#218](../../../foundation/scale-reduction-proposal.md)), not a base to rescale again. There is no Pulso revaluation or 8px step. One- and two-grapheme monograms at `xs` use the existing zero-tracking companion of `text-label-default`; the tighter micro tracking applies to three. The family, centered layout and foreground ink are unchanged.

No new geometry token, inline appearance or stylesheet. The six files retain their v0.1 roles. The Surface paint, `object-contain object-center` image and root layout-only `className` contract are unchanged.

**VIS-01:** `Atoms/AppIcon → ExtraSmall` shows three initials; `Sizes` compares the two-letter example across presets. There is no approved comparable expected-design reference or new capture. Visual conformity: **Not evaluated**.

## 7. Acceptance criteria

| ID | Promise | Check |
| --- | --- | --- |
| AC-01 | Both CSS exports publish one 10px recipe and the Tailwind utility uses its companions. | Token contract and compiled CSS tests. |
| AC-02 | The public `xs` icon has a 20px frame and 10px fallback with tighter tracking for three graphemes, without rewriting the monogram. | Public AppIcon tests and Chromium measurement using the built styles and native tokens. |
| AC-03 | Image behavior, naming, regular presets and the `md` default stay unchanged. | Public AppIcon and installed Controls tests; `Sizes` and `ExtraSmall` stories. |
| AC-04 | The size scale, owner receipt and reviewed AppIcon usage are consistent in the registry and generated reference. | Prop naming, artifact and generation gates. |

See [implementation evidence](implementation.md) for observed checks and their limits.
