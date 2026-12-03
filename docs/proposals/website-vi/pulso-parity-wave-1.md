# Pulso parity — Wave 1 geometry and focus

**Approved by the owner · 2 December 2026** (implemented in `ced634ff` and `433b5ef5`). The [register decision](../../DECISIONES.md#2-december-2026-amendment) sets the target. Approve this addendum and the [#612 type amendment](../website-v/612-web-type-scale.md#7-pulso-parity-amendment) before T2 (`odd/tasks/pulso-parity.md`, S2). This is a token proposal, not approval of the later Material or component recipes.

**Evidence.** P = read-only `pulso.html` CSS (lines below; the style block matches `pulso-source.html`). M = `values.md`, measured in Chromium 1243 at 1440×900 CSS px, DPR 2, DS `3b333c0` and site `4d18cfe` (M:1–3). T = current [`packages/tokens/src/theme.css`](../../../packages/tokens/src/theme.css). P gives authored values and responsive rules; M corroborates equivalent rendered parts, not the token cascade. Ignore the fallback font names, zero-width border style differences, the #666 different-element radius row and the #613 social-label width comparison. Do not treat Grafito-contaminated surfaces as Pulso evidence.

## A. Geometry

Redefine only the listed existing properties in `:root[data-eg-register="pulso"]`, the shipped [#608 root scope](../website-iv/608-web-register.md#2-ownership-and-register-selection). T:612–645 currently overrides none of these properties; the current values below are inherited from the defaults. Reuse the `--spacing-*` aliases and fractional utility step in T:577–609. Do not introduce a second scale, change `font-size` on the root, change app defaults, or put geometry behind a paint capability guard. An existing token matches a **reference step**, not necessarily every component that reads the step today.

| Existing token | Current resolved in Pulso | `pulso.html` target | Evidence |
| --- | --- | --- | --- |
| `--radius-sm` | `3.2px` | `4px` | T:361; P:86,105 `.tag`, `.search kbd`; M:77,976. |
| `--radius-md` | `9.6px` | `12px` | T:363; P:66,73,102,106 `.btn`, `.search`, `.icon-btn`; M:661,711,955. |
| `--radius-lg` | `12.8px` | `16px` | T:365; P:277,302 `.log a`, `.post`; M:553 for the Blog row. |
| `--radius-xl` | `17.6px` | `22px` | T:367; P:80,159,290 `.glass`, `.photo`, focused feature; M:16,127,276,361,472 for matching card frames. |
| `--space-1` | `3.2px` | `4px` | T:448,579; P:95 `.nav-links` gap; base step for the fractional utilities below. |
| `--space-2` | `6.4px` | `8px` | T:450; P:96 TopBar link block padding, P:677 social-row gap. |
| `--space-3` | `9.6px` | `12px` | T:452; P:66 CTA block padding, P:102 search start padding; M:671,965. |
| `--space-4` | `12.8px` | `16px` | T:454; P:173 Terminal bar inline padding; M:306. |
| `--space-5` | `16px` | `20px` | T:456; P:92 `.nav-in` gap, P:197 `.now-grid` gap. |
| `--space-6` | `19.2px` | `24px` | T:458; P:417 narrow `.dc-card` padding, P:560 desktop `.proj` inline padding; M:137 for the latter. |
| `--space-7` | `22.4px` | `28px` | T:460; P:296 feature body padding (not feature root), P:367 archive grid gap. |
| `--space-8` | `25.6px` | `32px` | T:462; P:407 `.dc-card` desktop padding; M:371 (outer card, not a component part mapping). |
| `--space-10` | `32px` | `40px` | T:464; P:102,106 search height and square TopBar icon control; M:967 for the search. |
| `--space-12` | `38.4px` | `48px` | T:466; P:66 `.btn` minimum height; M:673,723 observed `48px` height. This is the DS `md` minimum, not the measured DS anchor's height. |
| `--space-14` | `44.8px` | `56px` | T:468; P:366 archive top padding (scale step, **not** a reference Button or dock height). |
| `--space-16` | `51.2px` | `64px` | T:470; P:351,431 `.band-grid` and `.outro-grid` gap caps, not fixed gaps. |
| `--space-20` | `64px` | `80px` | T:472; P:153 `.sec` padding floor, P:167 `.about-grid` gap cap. |
| `--space-24` | `76.8px` | `96px` | T:474; P:351 Live band padding cap, P:482 reduced-motion Lab padding. |
| `--icon-size` | `16px` | `20px` | T:489; P:62,676 base icon and round social glyph size. Small/search glyphs can use other sizes (P:83,104). |
| `--gutter` | `clamp(12.8px, 3.2vw, 32px)` (`32px` at M viewport) | `clamp(16px, 4vw, 40px)` (`40px` there) | T:509; P:23 `.wrap`/`.nav-in` gutter (P:43,92). |
| `--nav-height` | `54.4px` row | `68px` row | T:511; P:90,92 `.nav-in` plus separate `1px` header border. M:1034 compares outer headers (`55.3906px` vs `69px`), not token values. |

**What those values can and cannot fix.** The following are acceptance checks and handoffs, not authorization to change recipes in T2:

| Reference part | Consequence of the token proposal |
| --- | --- |
| Primary/secondary CTA (P:66,73; M:661–673,711–723,1705) | [Button `md`](../../../packages/ui/src/atoms/button/types.ts) reads `min-h-12`, `py-3`, `px-5.5` and `gap-2.5`: expect `48px` minimum, `12px 22px` padding and `10px` gap, the last two horizontal/inline steps computed as `5.5 × 4px` and `2.5 × 4px`. Expect `12px` rest radius. The sampled DS anchors were `44.7969px` high; confirm their actual size recipe and check that focus keeps the radius. Do not force all Button sizes into the reference `md` box. |
| TopBar icon, search and hint (P:102–115; M:955–988) | [IconButton `md`](../../../packages/ui/src/atoms/icon-button/types.ts) becomes `40px` square and [SearchTrigger](../../../packages/ui/src/atoms/search-trigger/types.ts) gets a `40px` minimum height on fine pointers; keep the larger coarse-pointer minimum. [Kbd](../../../packages/ui/src/atoms/kbd/types.ts) becomes `4px` radius with `2px 6px` padding. Search start padding becomes `12px`, but `min-w-48` yields `192px` (`48 × 4px`), not the `190px` desktop target. `pe-2`/`gap-3` yield `8px`/`12px`, not the reference end padding/gap of `10px`/`10px`. Those exact search deltas need a component follow-up, not a distorted shared spacing step. |
| Card padding and shapes (P:82,86,173,262,296,302,407,417,556,560,641) | Verify both utility and native readers. For example, Chip/tag `py-1.5 px-2.5` supplies the `6px 10px` reference padding; Terminal bar `px-4` supplies `16px` inline, but `py-2.5` yields `10px`, not `12px`. Project/Now/Blog/Discord part padding, the `6px` tip-badge radius and the `20px` dock-panel radius need part-level adoption. The reference does not establish a `24px` rounding step for `--radius-2xl` (current `19.2px`, T:369); leave it and `--radius-full` (`9999px`, T:371; P:82) alone. |
| Round Hero socials and section dock (P:622,655,674,678–679; M:1384,1623–1624) | The measured social box was `38.3906px` square; `size-12` becomes `48px`, not the reference `46px` box (which is narrower under the cited media rules). The dock's `52px` desktop height is not a shared Button scale step. Verify target separation and clipping with the new size utilities; leave exact layouts to Wave 3. |
| TopBar and usable row (P:23,43,90–92; T:643) | Keep the existing `--content-max: 1200px` as a **usable** width, not as the padded cap. At 1440px the reference `1280px` cap minus two `40px` gutters is `1200px`, centered at x=120–1320. Measure TopBar's row, aligned sections and the actual header border separately; do not mask the known double offset by changing a token to compensate. Keep the offset defect and final alignment in Wave 3. |

### New token, needs owner confirmation

None proposed for T2. A value that lacks a shared semantic mapping is not evidence for a new token. Reuse an existing step or fractional utility in the separately approved recipe where it fits; leave the unidentified `--radius-2xl` target and unmatched component dimensions out of this token delta.

## D. Focus ring

Use the existing `--shadow-focus` and override `--color-focus-ring` to `var(--color-primitive-white)` **only** on the Pulso root. Keep the current `--focus-offset` and `--focus-width` (`2px` each, T:485,487), and the Pulso gap color `--color-bg-canvas` (black, T:19,613,620). The required computed pair is `0 0 0 2px #000000, 0 0 0 4px #FFFFFF` (P:18,34,73,673; M:1706). The second spread is **4px from the control edge**, so the painted white band is **2px wide** outside the black separator. Setting `--focus-width: 4px` would make the outer spread `6px` and would not match the reference. Keep Grafito's neon ring and existing inverse-white role (T:95,113,381). Do not combine the Pulso fixture with a runtime accent override.

This applies the shared outer-ring recipe where it is already consumed. Existing outline readers of `--color-focus-ring` inherit white but keep their geometry. Do not replace native/forced-colors fallbacks, use a decorative glow as focus, or convert specialized focus indicators to shadows. In particular P:257 and P:638 use an inset outline or shadow for clipped rail/dock controls. Check the real cascade when hovered or pressed as well as when idle. M:1705 compares the correct CTA but reports `3.2px` on the DS focused anchor vs `12px` on the reference; if the cascade still changes the radius, route that defect to Wave 3 instead of changing the shared small radius to fit it.

### Non-text contrast calculation

[WCAG 2.2 §1.4.11](https://www.w3.org/TR/WCAG22/#non-text-contrast) requires **at least 3:1** against the adjacent paint. For an [sRGB channel](https://www.w3.org/TR/WCAG22/#dfn-relative-luminance) `c` divided by 255, linearize to `c / 12.92` when `c ≤ 0.04045`, else `((c + 0.055) / 1.055)^2.4`. Relative luminance is `L = 0.2126 R + 0.7152 G + 0.0722 B` using the linear channels. Compute transparent fills first in sRGB as `α × foreground + (1 − α) × backdrop`, then linearize. For white (`L = 1`), contrast is `1.05 / (Ladjacent + 0.05)`; the adjacent paint must have `L ≤ 0.30`.

Example: the black offset or canvas has `L = 0`, so `1.05 / 0.05 = 21.00:1`. For primary red `#FF0036`, red linearizes to `1`, green to `0`, blue to `((54/255 + 0.055) / 1.055)^2.4 ≈ 0.036889`; `L ≈ 0.215263`, so `1.05 / (0.215263 + 0.05) ≈ 3.96:1`. The black separator against that red is `(0.215263 + 0.05) / 0.05 ≈ 5.31:1`. Use unrounded values in checks.

| Adjacent paint (source) | Luminance | White contrast |
| --- | ---: | ---: |
| Black separator and canvas (P:6,18; T:19,613) | 0.000000 | 21.00:1 |
| Reference near-black and raised surfaces `#0A0A0A` / `#1A1A1A` (P:6) | 0.003035 / 0.010330 | 19.80:1 / 17.40:1 |
| Reference `--glass` over black / primary red (P:6,9,80; white at 8% gives RGB `20.4,20.4,20.4` / `255,20.4,70.08`) | 0.007194 / 0.222177 | 18.36:1 / 3.86:1 |
| Pulso solid well `#13070A` (T:615) | 0.003123 | 19.77:1 |
| Pulso levels 1 / 2 / 3 at the brightest point of the 4.5% sheen (T:546,616–618) | 0.011902 / 0.017106 / 0.024705 | 16.96:1 / 15.65:1 / 14.06:1 |
| #608 92% card fill with 4.5% sheen / 90% overlay, each over white (T:546,616–617,649–650) | 0.027561 / 0.029127 | 13.54:1 / 13.27:1 |
| Reference scrolled TopBar fill over white (`#0A0A0A` at 55%, P:91; RGB `120.25,120.25,120.25`) | 0.188663 | 4.40:1 |
| Reference primary/flood `#FF0036` / primary hover `#FF335E` (P:9,67–68,350) | 0.215263 / 0.244358 | 3.96:1 / 3.57:1 |
| Brightest current primary Button stops at rest `#FF2D57` / hover `#FF4A6E` (T:550,556; M:674,698) | 0.238249 / 0.272834 | 3.64:1 / 3.25:1 |

These are calculations, not rendered focus measurements. The white band meets the threshold on the listed dark and red paints, including white against the black separator on the inner edge. The separator does **not** prove the outer edge against every backdrop: the same P:6 glass over white still resolves to white (`1.00:1`, fails). A transparent header, image, highlight, glow or effect frame needs an actual adjacent-paint check; do not sign off a failing combination or substitute the color of the element's own background for the outer backdrop. The reference `.55` scrolled TopBar paint (P:91) and any new glass/compositing recipes need their own Wave 2 proof.

## Out of scope (Wave 2/3)

- **Wave 2 (S3):** Material glass, red rim, glow/hover glow, flat primary fill at rest, component adoption of the glass recipe (including scrolled TopBar and dock), and final composited contrast proof for those recipes.
- **Wave 3 (S4):** the WebTemplate/SectionShell double offset and Live archive padding defects first; then Hero position/glow/follow row, tips rail bleed and dimming, SectionNav dock, PhotoFrame caption/tilt, Discord band, Closing icon order, TerminalCard width, exact row alignment, and the per-part typography/geometry mappings not expressible by the token delta.

## Follow-ups

- **2026-12-03 — Shipped ahead of Wave 2 (T10):** Pulso inherits the existing `--color-ambient-bg` (`#060103`) without grain. The Pulso canvas stays black, and Grafito is unchanged.
- **2026-12-03 — Deferred (T3b):** System/MCP cannot publish the desktop `--text-title-hero` override without extending the artifact schema. Proposal: add optional `tokenScopes[].mediaOverrides` groups shaped as `{ query, overrides: [{ name, value }] }` and render the media query alongside each group. Keep existing `overrides` unchanged so `(min-width: 961px)` does not appear unconditional.

## T2 verification plan

These are planned checks, not T1 results. Use the existing source and native CSS exports; regenerate artifacts via their existing build, not manual patches. Record RED before changing tokens and GREEN after. Compare against the exact approved amendment, not the superseded scoped expectations; leave all default assertions intact.

| Evidence | T2 check |
| --- | --- |
| Every geometry row, plus the retained Radii/Layout values | Extend [`token-contract.test.mjs`](../../../packages/tokens/tests/token-contract.test.mjs) to assert the exact scoped inventory and effective source/native values in both paint-support branches. Check that the real Tailwind compiler and built native CSS resolve integer and fractional sizes to the same tokens. Pin the unchanged app scale in [`scale-reduction.test.mjs`](../../../packages/tokens/tests/scale-reduction.test.mjs). |
| Resolved controls and layout | Extend the [packed pilot browser fixtures](../../../scripts/pilot-consumer.test.mjs) in native and Tailwind modes. Read computed radius, min-size, padding and gap on Button, IconButton, SearchTrigger and Kbd, and radius/padding on the matching card parts. Measure the rendered TopBar row and header separately; inspect narrow layouts, coarse-pointer targets and scroll offsets. Review Foundations/Layout and the Button/IconButton `Sizes`, TopBar, ProjectCard and TerminalCard stories with the existing register switch. File measured part mismatches separately; do not mark them green by asserting only the token. |
| Pulso type | Update [`pulso-typography.test.mjs`](../../../packages/tokens/tests/pulso-typography.test.mjs) for the approved declarations and media rules. Compare computed text with loaded fonts at the M viewport and on both sides of each applicable reference breakpoint, including short and tall viewports for `svh`. Use Foundations/Typography, Hero, SectionHeader, CommunityCard and PullQuote stories to distinguish the token specimen from the actual consuming recipe. Keep the type amendment's retained and deferred values visible in the report. |
| Focus and contrast | Reproduce the ratios from effective declarations with [`semantic-contrast-roles.test.mjs`](../../../packages/tokens/tests/semantic-contrast-roles.test.mjs) and its existing helper. Tab through CTA, nav/search, available card actions and a body-portalled control; assert the two computed shadow layers on shared-recipe readers, verify ring/offset against actual inner and outer paint, test simultaneous hover/press, overflow and stacking, and check visible keyboard focus with forced colors and reduced transparency. Preserve existing inset/outline cases. Review the Button and TopBar stories and a representative overlay on black, elevated surfaces and red. |
| No app or export drift | Repeat fixtures without the attribute and with empty, unknown and descendant-only values, including an app accent and portal. Compare existing sizes, paint and focus. Verify app-default entries stay unchanged in the system/MCP artifacts and only the Pulso inventory changes. Owner Storybook review of both registers and independent T3 evidence follow separately. |
