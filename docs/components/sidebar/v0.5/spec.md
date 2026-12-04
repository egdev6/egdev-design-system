# Sidebar v0.5 — bottom toggle, Quorb panel glyphs and a start-anchored rail

- **Authority:** [S9 and owner decisions L5 to L8](../../../../odd/tasks/quorb-requests-676-677-682.md#log), the owner's follow-ups to the Quorb request [#676](https://github.com/egdev6/egdev-design-system/issues/676). L5, verbatim: "hay un ajuste que haría en sidebar. El colapsable cambiaría el icono por el que usa quorb y lo pondría abajo en vez de al lado del título. Siempre por encima del footer del sidebar con distancia. De esa manera no pegaría tanto salto visual al colapsar." Follow-up choice: "Solo ícono en los dos estados". L6, verbatim: "un ajuste, al colapsar mejor si los elementos están alineados ya a la izquierda no?". L7: RTL mirroring of the panel glyphs "no"; icon provenance "es nuestro". L8, verbatim: "yo le daría un pequeño margin entre items (quedan muy pegados). Los efectos de hover quedan muy juntos. Podríamos mantener el mismo espacio entre secciones al contraer? habría que aumentar el padding de la barra separatoria para que el resto de iconos no se muevan en vertical". Plans travel in the implementation commit and are reviewed in the PR ([L2](../../../../odd/tasks/quorb-requests-676-677-682.md#log)). This repository snapshot records the approved direction and delegated implementation choices, not a separately approved file digest or visual reference.
- **Amends:** [v0.4 collapsible panel](../v0.4/spec.md): the toggle's placement and glyphs, the header composition and the collapsed rail's geometry (width, paddings, alignment). Width states, API, `messages`, controlled and uncontrolled behavior, callbacks, ARIA wiring and the reduced-motion width transition are unchanged. Earlier amendments (v0.1 to v0.3) remain, except that the inline padding of the header and of the [v0.3 footer](../v0.3/footer-spacing-amendment.md) changes as section 6 states.
- **Companions:** [Icon v0.6](../../icon/v0.6/spec.md) (the two glyphs) and [NavList v0.6](../../nav-list/v0.6/spec.md) (compact rows, entry gap, divider blocks).
- **Snapshot identity:** `version: 0.5`; `contentSHA256: a597cf6bd1d99355ee5b52a6b667716ca044eeb5634b625d51a82bc7269e5236`; `visualHashes: Pending`; `approvalReference: odd/tasks/quorb-requests-676-677-682.md L5 to L8 (S9)`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/123`; `consumerRequest: #676 (owner follow-ups L5 to L8)`; `latestPublishedComment: Pending`.
- **Superseded digests:** `0cf0703fad6f4317a00ac4628b7574bf06c77fc8f59f43f9c0a41b9ef608a135` was the L5 revision (a toggle centered in a `w-19` rail, RTL and provenance open). It is superseded by this revision; a digest identifies a transcription, not approval.
- **Hash:** SHA-256 from the purpose heading through EOF, including the final LF.

## 1. Purpose and scope

Move the built-in collapse toggle out of the header into its own row at the bottom of the panel: always above the footer with spacing, and at the bottom edge when there is no footer. It is icon-only in both states and uses the Quorb panel glyphs (S9, L5). Make collapsing a pure narrowing: every part of the rail column keeps the inline-start position it has when expanded (L6), neighboring entries are one step apart in both widths, and no entry moves vertically (L8). No new component, prop, token, dependency, internal module or stylesheet.

## 2. Anatomy and composition

Keep the native unroled `div.eg-sidebar`, Surface panel, Radix ScrollArea body and optional pinned Surface footer. DOM and reading order:

| Order | Part | Responsibility |
| --- | --- | --- |
| 1 | Header (optional) | Product artwork and name, with the optional home link. Rendered only for a valid product; it holds no collapse control. |
| 2 | Body | Radix ScrollArea with the consumer's NavLists. |
| 3 | Toggle row (always present) | A `div` holding one Tooltip-wrapped, icon-only IconButton, outside the header and the scrolling body. |
| 4 | Footer (optional) | Pinned Surface utilities and metadata. |

## 3. Public API

No prop, default, export or supported `className` change. `sidebarVariants` stays the only recipe exported from `index.ts`; the internal `sidebarToggleVariants` is replaced by `sidebarToggleRowVariants`, and `sidebarContentVariants` gains a `header` boolean variant, none public. Public JSDoc on `SidebarProps`, `product` and `footer` now says where the parts sit and what the rail expects of consumer content.

**Prop naming:** no new own prop and no new convention. The [registry](../../../../skills/_shared/prop-naming.json) usages for `packages/ui/src/organisms/sidebar/types.ts` need a source re-pin only (parent-owned; see the [evidence](implementation-evidence.md#parent-owned-integration)).

## 4. Behavior

- **Toggle:** unchanged. Activation requests the next state once, uncontrolled use updates immediately, controlled use waits for `collapsed`, and the same button stays mounted and focused across states.
- **Glyphs:** `panel-left-close` while expanded, `panel-left-open` while collapsed ([Icon v0.6](../../icon/v0.6/spec.md)), replacing `minus` and `plus`. They are physical and never mirror in RTL (D6, decided by the owner in L7).
- **Header:** present only with a valid product, as v0.1 specifies. Without a header the body content restores the `pt-4` top padding the v0.1 recipe prescribed for that case.
- **Focus order (changed):** product home link, then the body's controls, then the toggle, then footer controls; Shift+Tab reverses it. In v0.4 the toggle followed the product link. Anything that assumed the toggle is an early tab stop needs updating. Visual and DOM order match.
- **Position stability (L6):** collapsing changes only the root width. The header, content, NavList rows, toggle row and footer have the same class recipe in both states; the only state-keyed variants restack the footer items vertically and start-align them. Nothing moves horizontally.
- **Vertical position (L8):** a rail divider takes the block size of the caption or trigger it replaces and compact rows take the expanded row height, so plain rows, current rows, static groups and open disclosures do not move. A closed disclosure (its rows appear in the rail) and a row with a tag badge (the badge sets its expanded height) cannot match, so entries below them move.

## 5. Accessibility

- The toggle's accessible name is the localized `messages.collapse` or `messages.expand` text rendered by IconButton as visually hidden content; there is no visible label in either state, and the glyph is decorative.
- The Tooltip is supplementary: it describes the toggle with the same text and never provides the name. Hover and keyboard focus open it, Escape closes it without moving focus.
- The same focusable button exposes `aria-expanded` (true at the wider width) and `aria-controls` referencing the scrolling body, which stays mounted. Native Tab, Enter and Space work with no custom key bindings.
- Reading order equals visual order (WCAG 2.4.3). The visible gap from the toggle to the footer's first row (12.8px, plus the footer hairline and its own padding) exceeds IconButton's lg/md clearance (`gap-4`, 12.8px), and the 6.4px above the toggle clears its 3.2px extended-target outset from the scrolling body, so the extended target overlaps neither.
- Compact NavList targets are now 32 × 30.2px chips one step apart instead of 44.8px squares, the size of expanded rows (WCAG 2.2 AA 2.5.8 holds; see [NavList v0.6](../../nav-list/v0.6/spec.md#5-accessibility)). The toggle and footer IconButtons keep their 44.8px extended targets.

## 6. Appearance

Static, token-backed recipes only; no inline appearance, no Material change (the toggle row is unpainted and inherits the panel). *s* is `--space-1`: 3.2px by default and 4px under the pulso register.

**One column, two widths (L6).** The column is the NavList chip: the 5-step icon (`--icon-size`) plus 2.5 steps of row padding on each side, 10 steps. It starts 3 steps from the inner edge of the root's 1px Surface border, and the rail leaves the same 3 steps after it.

| Quantity | Steps | Default | Pulso |
| --- | --- | --- | --- |
| Content and header padding (`px-3`), the column start | 3 | 9.6px | 12px |
| Row padding | 2.5 | 8px | 10px |
| Icon (`--icon-size`) | 5 | 16px | 20px |
| Chip, header content box, footer content box | 10 | 32px | 40px |
| Icon inset from the inner edge (3 + 2.5) | 5.5 | 17.6px | 22px |
| Rail inner width = 2 × 5.5 + 5, the `--space-16` token | 16 | 51.2px | 64px |
| Rail outer width = `--space-16` + 2 × `--border-width` | 16 + 2px | 53.2px | 66px |

Because the icon is 5 steps in both registers, the same 16 steps give equal insets in both. The icon column has 5.5 steps (17.6px) on each side of the glyph.

| Part | Recipe | Where it starts |
| --- | --- | --- |
| Root, collapsed | `data-[state=collapsed]:w-[calc(var(--space-16)_+_var(--border-width)*2)]` | 53.2px outer; the expanded `w-75` is unchanged |
| Header | `px-3` in both states (was `px-4`, with a centered, stacked rail variant) | mark box at 9.6px |
| Body content | `px-3` in both states (was `px-3`, with a `px-2` rail variant) | chips at 9.6px, glyphs at 17.6px |
| Toggle row | `flex shrink-0 px-2 pt-2 pb-4`; the large IconButton is 12 steps | button at 6.4px, centered glyph at 17.6px |
| Footer | `px-[calc(var(--space-3)_-_var(--border-width))]` in both states; the rail adds `flex-col items-start` | items at 9.6px |

The footer is a Surface with its own 1px border, so its padding gives that border back and its items start on the column. In the rail it restacks vertically (`gap-5` unchanged) and keeps its items at the inline start instead of centering them. The toggle button, a 32px (10-step) product mark and a 32px (md) footer control are all centered in the rail, and the glyphs of the toggle and of an md control share the icon column; other sizes start at the same edge and are not recentered. The large IconButton is 12 steps wide, so `px-2` on both sides fills the 16 steps and lands its glyph on the icon column.

**Vertical rhythm (L8).** Entries are one step apart (`gap-1`) in every list of both widths. Rail dividers and compact rows take the expanded blocks; the arithmetic, in default tokens, is in [NavList v0.6](../../nav-list/v0.6/spec.md#6-appearance): a later static group is 38px, a later disclosure 48px, the first group 24px and 34px, and a row is 30.2px.

**Decisions.**

- **D1, one rail column (L6).** Chosen over centering (the v0.5 L5 revision) and over end-aligning: the glyphs, the toggle and the footer controls share one inline position in both widths, so the width is the only thing that changes. The L5 revision's figure for the old NavList shift (4.8px) ignored the 1px borders; with them it was 3.8px.
- **D2, rail width.** 16 steps plus two borders, from the recipe's own numbers (the 5.5-step icon inset and the 5-step icon), not a leftover step. A test ties the width to the padding classes.
- **D3, toggle row spacing.** 6.4px above clears the extended target from the body; 12.8px below is the gap to the footer band, or to the panel edge without a footer. Unchanged from the L5 revision.
- **D4, Tooltip side.** The bubble prefers the physical right side, as NavList's rail tooltips do. Radix flips it when there is no room.
- **D5, header omission.** No header without a valid product (v0.1); the content restores `pt-4`.
- **D6, RTL glyphs (closed, owner L7).** The panel glyphs are physical and are not mirrored: under `dir="rtl"` the divider and chevron still depict a left panel. The rail itself uses logical or symmetric properties only (`px-*`, `items-start`, `end-*`), so every part anchors at the logical start edge.
- **D7, expanded changes the owner should know about.** The header's inline padding goes from 12.8px to the 9.6px column start (3.2px less). The footer's padding goes from 12.8px to 8.6px (3 steps minus its 1px border), so its items start 9.6px from the panel's inner edge instead of 13.8px (4.2px less). The toggle row is new, entries are one step apart (a group that follows an entry starts one step lower), and compact targets are 32 × 30.2px chips. Everything else in the expanded panel is unchanged.
- **D8, motion.** Only the root width transitions (`--duration-base`, `--ease-out`), disabled by `motion-reduce:transition-none`. No part adds motion, and with nothing re-aligned the content does not slide during the transition; labels and captions still appear and disappear with the state, as in v0.4.
- **D9, provenance (closed, owner L7).** The glyphs are the project's own; no third-party notice. See [Icon v0.6](../../icon/v0.6/spec.md).
- **D10, residual vertical movement.** Closed disclosures and tag rows (section 4), and the footer: with items that stack in the rail it is taller there, so the toggle rises by that difference; consumers who want no movement supply a footer of equal height in both states.
- **D11, pre-existing, unchanged.** A current NavList row has a transparent 1px border in both widths, so its content sits 1px further inline-end and it is 2px taller than other rows. Nothing shifts when collapsing.

These lengths are derived from the recipes and default tokens, not browser measurements. No approved comparable visual for the new layout; visual conformity is **Not evaluated**.

## 7. Acceptance

- **S9 placement:** the toggle follows the body and precedes the footer in DOM order, outside the header, in both states; the row is the last child when there is no footer; the header is omitted without a valid product and the content restores `pt-4`.
- **S9 glyphs and icon-only:** the S9 path strings per state; one decorative svg; the name is visually hidden in both states.
- **S9 preserved behavior:** localized names, Tooltip description, `aria-expanded`, `aria-controls`, keyboard activation, stable button identity and the width and reduced-motion recipe still hold.
- **S9 focus:** the tab sequence runs product, body, toggle, footer and back.
- **L6 anchoring:** the header, content, toggle row and footer have the same recipe in both states; the collapsed state restacks only the footer; header, content and footer share the 3-step column start, with the footer giving back its border; the rail width equals twice the icon inset plus the icon, so the icon column and the toggle have equal insets; expanded layouts are unchanged apart from the shared inset; the recipes use logical or symmetric properties and add no motion.
- **L8 rhythm:** see the [NavList v0.6 acceptance](../../nav-list/v0.6/spec.md#7-acceptance).
- See the [implementation plan](implementation-plan.md) and [observed evidence](implementation-evidence.md). Computed geometry, hover and focus rendering and assistive-technology output need browser follow-up; the tests check class recipes and their arithmetic, not pixels.
