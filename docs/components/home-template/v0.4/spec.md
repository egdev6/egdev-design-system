# HomeTemplate v0.4 — atmosphere composition spec (#644)

Status: Approved by the owner on 2026-11-30 (spec and implementation plan, odd/tasks/website-backlog-v2.md, L17).

- **Authority:** [ODD T9, S1–S5](../../../../odd/tasks/website-backlog-v2.md#specs), [web and app registers](../../../DECISIONES.md#web-and-app-registers-30-november-2026), [#608](../../../proposals/website-iv/608-web-register.md), and the [HomeTemplate v0.1 vignette approval](../v0.1/owner-approval.md). This is separate from the v0.3 placement draft (#641).
- **Snapshot identity:** `version: 0.4`; `contentSHA256: 50db5420254b73fb369469210bc4cad6a1f85a98ce0e7166832a2a58e1377850`; `visualHashes: Pending`; `approvalReference: Pending`; `canonicalIssue: Pending` (consumer request #644); `latestPublishedComment: Pending`.
- **Hash:** SHA-256 of UTF-8 bytes from the exact `## 1. Purpose and scope` heading line through EOF, including final LF; header metadata excluded.

## 1. Purpose and scope

Give the Pulso home an edge-darkening vignette and a readable, restrained diagonal red light accent in its About section ([#644](https://github.com/egdev6/egdev-design-system/issues/644)). The center of the page remains quiet; the local lines read as light behind content, not a striped backdrop, border, divider or information cue. **No grain or gradient mesh:** the [discarded decision](../../../DECISIONES.md#descartado) is reaffirmed in T9 L14/L15. Card/portrait glow, global palette, scroll motion, particle density and the isotipo are not part of this proposal.

**Cataloging draft — reuse the HomeTemplate atmosphere and compose a local section accent.** The [effects barrel](../../../../packages/effects/src/index.ts) exports HomeTemplate and AmbientBackground. [HomeTemplate already renders a static vignette](../../../../packages/effects/src/home-template/HomeTemplate.tsx); [its recipe](../../../../packages/effects/src/home-template/types.ts) reads the approved `--gradient-vignette`. Reuse it rather than add another veil. The shared [particle engine](../../../../packages/effects/src/ambient-background/particleStreaks.ts) already draws streaks and diamonds, including in `read`; “only floating diamonds” is a consumer observation, not an engine invariant. First check whether the shipped register, transparent reading frame and current ambient are in fact visible. A new preset or `lineDirection` on standalone AmbientBackground cannot reliably paint an About-local accent: its canvas fills its host including the background, and adding another canvas would duplicate rendering. Recommend **one static, section-local decorative SVG** composed in the website, with a generic example for HomeTemplate (template, `@egdev/effects`). No extract/new component, no change to the standalone effect or the `@egdev/ui` boundary.

## 2. Anatomy and composition

| Part | Native element / role | Responsibility |
| --- | --- | --- |
| Ambient layer | Existing fixed decorative canvas | Unchanged profile, color, animation and lifecycle. |
| Page vignette | Existing separate fixed HomeTemplate `div` | Darken edges with the existing token, including when animation is inert. Remains below page content. |
| Reading scene | Host-owned semantic section (existing SectionShell `register="pro"` is suitable) | Transparent frame; keeps existing heading, layout, anchors and foreground readable. The host chooses which zone carries the local accent, not HomeTemplate via its id. |
| Diagonal accent | One optional native `svg` with thin diagonal lines; no interactive elements | Stationary relative to the selected section, clipped within the decorative layer (not by clipping the content). Above the ambient backdrop and below the foreground, without adding scroll extent or painting neighboring sections. |

No Radix primitive for passive paint. Preserve existing HomeTemplate and section root markers; no new `eg-*` class, data marker or part selector. Nothing selects a DOM element by a Pulso id.

## 3. Public API

**No new React props, events, refs, exports, className permissions or registry proposals.** Reuse the initial root `data-eg-register="pulso"` setting from #608. The website composes the optional art in its own chosen reading zone; other roots or a descendant-only register do not opt in. The DS example uses existing `zoneTable` and `profile: 'read'` for the ambient reading scene, not for enabling or positioning art; `SectionShell.register="pro"` is a local frame, not register selection.

Against the [registry source](../../../../skills/_shared/prop-naming.json) and [generated view](../../../prop-naming.md), existing `choreography-zone-table` → `zoneTable` and `effect-profile` → `profile` are unchanged. A component-wide `variant` or new `atmosphere` field would be unnecessary and is not proposed. Native/controlled semantics stay as before.

## 4. Behavior

| Condition | Result | Events |
| --- | --- | --- |
| Pulso root, supported paint and host-supplied accent | Existing vignette plus visibly separate muted red diagonals in the designated section only. The accent travels only with normal section layout; no observer, active-zone toggle, animation or new canvas. | None added. |
| No host accent, outside that section, missing token/support, unmatched root, forced colors or reduced transparency | No added lines; fall back to the existing backdrop/content and keep the original vignette policy. No synthetic paint, alternate token or new motion. | None added. |
| Reduced motion, no JS, invalid band, no Canvas2D or no WebGL | With styles present, the optional new decoration is static and needs neither rendering engine nor hydration. Content stays visible; original HomeTemplate fail-open behavior still applies and [A1](../v0.1/bounded-amendment.md) retains the vignette. | Existing identity policy only. |

## 5. Accessibility

The SVG is empty of semantic content, `aria-hidden="true"`, nonfocusable and pointer-transparent. It carries no labels or controls; no keyboard/focus management, announcements, or gesture handling is added. Foreground links, headings, focus rings and targets remain above it and in the original order. Check actual stacked paint for at least 4.5:1 normal text (3:1 qualifying large text) and 3:1 required UI boundaries/indicators against adjacent paint. No clipping of outline or interactive content. Keep still under reduced motion and omit the extra accent when transparency is reduced or forced colors are active.

## 6. Appearance

- **Proposed bounded atmosphere recipe:** reuse `--gradient-vignette`, the #608 black `--color-bg-canvas` and transparent reading treatment. For the host art, use a small number of thin, static SVG diagonals with the existing decorative `--color-alpha-red-22` stroke and token hairline width `--border-width`; do not use that color for a required boundary. Keep geometry scene-local and behind content; geometry of the approved story can differ from Pulso. Use a single static scoped recipe, no literal colors or spacing, inline appearance, raster texture, blend/blur, animated stroke, second vignette or card glow. The accent must not compete with the visible signature (including any separately approved portrait finish).
- **No new token.** If the existing roles cannot produce legible, quiet light lines, stop. A new gradient/ink role and its exact values would be **pending owner confirmation**, not an implied edit to #608 or permission to write a one-off gradient.
- **No stylesheet** for either effect component. Preserve HomeTemplate's `types.ts` (CVA), `useHomeTemplate.ts` (logic and `cn()`), `HomeTemplate.tsx` (JSX), `HomeTemplate.test.tsx` (behavior), `HomeTemplate.stories.tsx` (proposed example), `index.ts` (exports), and existing private modules/anchor roles. AmbientBackground and its private particle engine do not change. No dynamic geometry mechanism or className precedence expansion; style the consumer's own SVG, not DS internals.

### Expected-design visual reference

| ID | Proposed scenario (real capture pending) | Criterion |
| --- | --- | --- |
| VIS-01 | Wide reading scene and its previous/next boundaries in the Pulso register; visible vignette and local diagonal accent, content and focus above. | HT4-01/02 |
| VIS-02 | Narrow reading scene with matching and nonmatching register, reduced motion/transparency and forced-colors cases. | HT4-02/03 |

Agree the expected reference/source revision first; the issue-cited Pulso comparison is provenance to confirm, not an approved image. Future captures: Chromium version recorded, 1440×900 and 390×844 CSS px, DPR 1, dark palette, fonts loaded, fixed matching scroll samples and noted motion/transparency/contrast settings; crop actual section and adjacent margins. The earlier adopted HomeTemplate vignette reference covers the old backdrop only, not the new accent. No new capture, visual hash or approval; visual conformity **Not evaluated**.

## 7. Acceptance criteria

| ID | Observable promise | Planned proof | Observed |
| --- | --- | --- | --- |
| HT4-01 | Verified #608 black canvas and existing vignette are visible without a second veil or grain; existing ambient profiles/handoff and default stacking remain intact. | Inspect packed Pulso and Grafito computed paint/layer order and current `read` profile; VIS-01. | Pending |
| HT4-02 | Visible thin diagonals remain only in the approved reading section, behind unobscured content and focus; no layout shift, extra animation/canvas or particle preset change. | Compare opted with/without art at matching scroll/viewport; confirm contrast, focus, scroll extent and neighboring sections; VIS-01/02. | Pending |
| HT4-03 | No extra lines off-register or when paint/preference disallows them; paths remain static with reduced motion and fail open with no JS/failed canvas. | Packed browser fallback matrix plus existing lifecycle tests and keyboard/pointer smoke; VIS-02. | Pending |

### Owner decisions

1. **Approve the section-local static recipe with the existing vignette (recommended)** if the baseline shows actual gaps even with #608 applied. If existing ambient streaks and the transparent frame already meet the target, prefer reuse-only with no added art. A global or animated line effect is a separate choreography scope; do not infer it or reopen grain.
2. **Confirm placement and reference**: About only in the website, with generic DS examples; approve the decorative token reuse, contrast/quiet hierarchy and capture route. If existing paint is insufficient, defer and approve a specific follow-up recipe/token first.
3. Approve this exact spec and the [implementation plan](implementation-plan.md) separately, including any adopted reference hashes. Consumer adoption requires separate authorization.
