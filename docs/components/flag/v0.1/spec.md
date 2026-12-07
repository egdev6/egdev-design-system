# Component contract — Flag

- **Version / status:** v0.1; working snapshot of the owner-authorized scope.
- **Approval / recovery:** [#740](https://github.com/egdev6/egdev-design-system/issues/740) and [ODD T1, S1–S2 and L2](../../../../odd/tasks/flag-740.md#log). The owner chose a new decorative atom with scoped fixed artwork and delegated the implementation details. The implementation plan ships with the change; no separate plan approval was requested. This is not an approval of the snapshot digest or of any visual capture.
- **Snapshot identity:** `version: v0.1`; `contentSHA256: df0a4b16cbd11045fd3562518aedb2415e08ed18bfb52118d8a53ec57bef40cf`; `visualHashes: Pending`; `approvalReference: #740 / ODD L2 (bounded scope)`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/740`; `latestPublishedComment: Pending`.
- **Hash definition:** SHA-256 of the UTF-8 payload from `## 1. Purpose and scope` through EOF, including its final LF.

## 1. Purpose and scope

Show one recognizable national flag without depending on an emoji font, initially in LanguageSwitcher. Do not equate countries with languages: the host chooses which artwork to pair with a language name. Flag does not own locale selection, navigation, copy or country-to-language mapping. See the [cataloging decision](cataloging-decision.md) for alternatives and public React evidence.

## 2. Anatomy and composition

| Part | Responsibility | Element | Content |
| --- | --- | --- | --- |
| Root | Fixed-width frame, decorative edge and accessibility boundary | `span.eg-flag` | Owned SVG only |
| Artwork | Draw the national pattern at the shared ratio | Inline `svg` | Owned paths; no title, external image, font or shared IDs |

No Radix primitive applies to this passive artwork. The root is a span so Chip's direct-SVG icon rule does not stretch the artwork to a square. Use `icon={<Flag code="es" />}` in a LanguageSwitcher item; the link, its name and its focus stay with LanguageSwitcher. `eg-flag` is the only public marker.

## 3. Public API

| Prop | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `code` | `FlagCode = 'es' \| 'gb'` | Yes | None | Spain or the United Kingdom, selected by lowercase country code. The set is closed in v0.1 and can grow through explicit additions of reviewed artwork. |

The [registry lookup](../../../../skills/_shared/component-contract.md#prop-naming-registry) found no matching country-flag concept, name or alias in the [source](../../../../skills/_shared/prop-naming.json) and [generated view](../../../prop-naming.md). Propose `flag-country-code` → `code: FlagCode` with `packages/ui/src/atoms/flag/types.ts#FlagProps` as source evidence. `icon-glyph-name` is specific to Icon. `accessible-name` and `preset-dimensions` exist, but this decorative, slot-sized use does not need `label` or `size`. Convention approval is separate.

`Flag`, `FlagProps` and `FlagCode` are named exports from `@egdev/ui`. No native prop forwarding, public ref, `asChild`, children, `className`, size or color override. Storybook documents a required select with the two code values and no default. No existing API is replaced.

## 4. Behavior

| Input | Result |
| --- | --- |
| `es` | Draw Spain: red, yellow, red in 1:2:1 bands. |
| `gb` | Draw the United Kingdom: a blue field, offset red and white diagonals and a central red cross edged with white. |
| Missing or unsupported input from untyped code | Render nothing rather than an incorrect flag. |

Changing `code` changes the artwork on the next render. No internal state, interactions, side effects, loading or events. The codes are exact; neither uppercased codes nor BCP 47 tags such as `en-GB` are aliases.

## 5. Accessibility

Always `aria-hidden="true"` on the root; SVG `focusable="false"`, no name, role, tab stop, keyboard behavior or announcements. Use it next to text or inside a named host. For `LanguageSwitcher hideLabel`, the visually hidden full language names still name the native links, and the host supplies focus, touch targets and current state. Do not use the decoration as the only accessible indication of locale or country.

## 6. Appearance

- **Size:** `w-3.5` matches the Chip icon slot's `size-3.5` width (3.5 steps of the spacing token: 11.2 CSS px in Grafito, 14 in Pulso). The 3:2 frame and `0 0 60 40` viewBox share the same ratio; the artwork fills the width without stretching. The frame does not shrink in flex layout.
- **Artwork:** hand-drawn SVG path data, not a copied asset. Spain omits the coat of arms because its detail is illegible at slot size. The Union Jack keeps the blue field and staggered diagonals under a white-edged red cross, drawn directly in the same 3:2 ratio instead of cropping a 2:1 image. These are small UI depictions, not ceremonial specifications.
- **Tokens / Material:** the flag is artwork, not a raised or recessed surface. A clipped corner at half `--radius-sm` preserves the ends of the stripes at small size; an external `--border-width` / `--color-border-hairline-strong` outline defines the edge without taking pixels from the artwork. No new Surface recipe, shadow or animation. The host owns interactive paint.
- **Forced colors:** keep the identifying pattern by opting only the SVG out of forced color adjustment. The frame stays subject to forced colors and switches its thin outline to `CanvasText`. This outline is decorative, not a focus indicator; it does not change the containing link.
- **Scope:** static CVA utilities in `types.ts`, composed with `cn()` in the hook. No inline styles, dynamic geometry or class interpolation. Only the spec-named, internal `flag-artwork.ts` holds the fixed national SVG fills and geometry; no JSX, exported recoloring API or additional token/dependency. See the [limited exception](../../../../skills/_shared/component-contract.md#estilos-egdev). **No stylesheet.** Six-file roles and package integration are in the [implementation plan](implementation-plan.md).

### Expected-design visual reference

| Visual ID | Scenario | Source / status |
| --- | --- | --- |
| VIS-01 | Both artworks in the flags-only LanguageSwitcher at native Chip size on Grafito and Pulso | [#740](https://github.com/egdev6/egdev-design-system/issues/740) describes the desired result but provides no approved comparable reference. |

Visual conformity: **Not evaluated**. See [implementation evidence](implementation-evidence.md) for observed checks, not approved reference images.

## 7. Acceptance criteria

| ID | Observable promise | Check |
| --- | --- | --- |
| FL-01 (S1–S2) | The public component draws distinct inline artwork with the stated patterns and a common ratio for both supported codes. Unsupported inputs draw nothing. | DOM behavior and type boundary; Spain and United Kingdom stories. |
| FL-02 (S1–S2) | Root marker and decorative semantics are stable. A flags-only LanguageSwitcher keeps the full accessible link names, current marker and native language attributes. | Public DOM and role/name tests; LanguageSwitcher FlagsOnly. |
| FL-03 (S1–S2) | Width matches Chip's icon slot; corners and outline use tokens, with no inline style. Forced colors preserve the inks and draw a system-color edge. | DOM and compiled production CSS assertions; optional Chromium inspection in both registers. |
| FL-04 (T1) | Public barrels, naming, controls, catalog and downstream reference artifacts agree with the new atom. | Export inventory, real docgen and installed Storybook Controls pipeline, registry, artifact, system and MCP checks. Packed consumer and live Controls remain with T2. |
