# NavList v0.6 — start-anchored rail and vertical rhythm

- **Authority:** [S9 and owner decisions L6 and L8](../../../../odd/tasks/quorb-requests-676-677-682.md#log), follow-ups to the Quorb request [#676](https://github.com/egdev6/egdev-design-system/issues/676). Verbatim L6: "un ajuste, al colapsar mejor si los elementos están alineados ya a la izquierda no?" Verbatim L8: "yo le daría un pequeño margin entre items (quedan muy pegados). Los efectos de hover quedan muy juntos. Podríamos mantener el mismo espacio entre secciones al contraer? habría que aumentar el padding de la barra separatoria para que el resto de iconos no se muevan en vertical". Plans travel in the implementation commit and are reviewed in the PR ([L2](../../../../odd/tasks/quorb-requests-676-677-682.md#log)). This repository snapshot records the approved direction and delegated implementation choices, not a separately approved file digest or visual reference.
- **Amends:** [v0.5 icon-rail presentation](../v0.5/spec.md), sections 2 and 6 (the compact geometry), and, for both presentations, the "no space between rows" recipe of [Sidebar v0.2 S9](../../sidebar/v0.2/desktop-recipe-amendment.md). Roles, names, Tooltip, dots and hidden text, keyboard, disclosure behavior and the private Sidebar presentation channel are unchanged.
- **Companion:** [Sidebar v0.5](../../sidebar/v0.5/spec.md).
- **Snapshot identity:** `version: 0.6`; `contentSHA256: 32c8d47188f32b7916bffd3d5310de25718cb4fa7d6808b4f2fe6ca5651e52e1`; `visualHashes: Pending`; `approvalReference: odd/tasks/quorb-requests-676-677-682.md L6 and L8 (S9)`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/92`; `latestPublishedComment: Pending`.
- **Hash:** SHA-256 from the purpose heading through EOF, including the final LF.

## 1. Purpose and scope

Make collapsing a pure narrowing. In the Sidebar rail each entry keeps the inline-start position it has in the expanded list (L6). Every entry is separated from the next by one spacing step in both presentations, so neighboring hover fills never touch (L8a). Each rail divider occupies the block size of the group caption or trigger it replaces, and each compact row has the height of its expanded row, so no entry moves vertically (L8b). No new prop, export, ref, token, dependency, internal module or stylesheet.

## 2. Anatomy and composition

Unchanged: `nav.eg-nav-list`, native lists, anchors and action buttons, the Tooltip on compact rows, the visually hidden names, the dots, and the divider element with its hidden caption. Changes by part:

| Part | v0.5 | v0.6 |
| --- | --- | --- |
| Compact row | `mx-auto size-14 min-w-0 justify-center gap-0 p-0`: a 44.8px square with the icon centered | The expanded row's own padding, width and alignment, plus `gap-0` and a minimum height: a 10-step chip (32px) whose icon sits where the expanded icon does |
| Compact dot | `end-2 bottom-2` | `end-1 bottom-1` |
| Divider | `mx-auto my-1.5 h-(--border-width) w-8`: 25.6px, centered | The caption's margins and height, with padding centering a one-hairline band: it spans the chip column and has the caption's block size |
| Every list | `gap-0` | `gap-1` |

## 3. Public API

No prop, default, export, marker or supported `className` change, and no change to the published prop descriptions. `useNavList` keeps its behavior; the divider recipe is now chosen per group kind inside it. **Prop naming:** no new own prop and no new convention. The [registry](../../../../skills/_shared/prop-naming.json) usages for `packages/ui/src/molecules/nav-list/types.ts` need a source re-pin only (parent-owned; see the [evidence](implementation-evidence.md#parent-owned-integration)).

## 4. Behavior

- **Horizontal.** A compact row is the expanded row with its label and metadata taken out of flow. Its padding is unchanged, so the glyph is 2.5 spacing steps from the row's start in both presentations; inside a Sidebar's content (3 steps of padding) that is 5.5 steps from the panel's inner edge in both widths. The count and warning dot stays at the logical end-bottom corner of the icon.
- **Gap.** Consecutive entries of the outer list and of every nested list are one spacing step apart in both presentations. There is no gap before the first or after the last entry. Caption and trigger margins are unchanged, so a group that follows another entry now starts one step lower than before.
- **Vertical.** A plain row, a current row, a static group and an open disclosure occupy the same block in both presentations, so entries below them do not move. Two cases cannot match and are properties of the content, not of the recipe: a closed disclosure shows no rows when expanded but all of them in the rail, and a row with a tag badge is taller when expanded (the badge sets the row height) while the rail does not paint the badge. Entries below those move by the difference.

## 5. Accessibility

- Names, descriptions, Tooltip behavior, roles, native keyboard and Radix disclosure behavior are unchanged.
- Focus rings stay unclipped: row rings are drawn inside the row (a negative outline offset), the disclosure trigger's ring uses the group margins, and no recipe adds overflow or an outward pull.
- **Target size (changed, owner decision to be aware of).** Compact targets were centered 44.8px squares and are now 32 × 30.2px chips (under default tokens) one step apart, the same size as expanded rows. WCAG 2.2 AA target size (2.5.8, 24px) still holds. The shared 44px guidance is not met by these rows; the [Sidebar v0.2 scoped exception](../../sidebar/v0.2/desktop-recipe-amendment.md) for NavList rows already applies to rows composed in the Sidebar and now covers the rail.

## 6. Appearance

Static, token-backed utilities only; no Material change. *s* is `--space-1`: 3.2px by default and 4px under the pulso register.

**Compact geometry.**

| Quantity | Steps | Default | Pulso |
| --- | --- | --- | --- |
| Row padding (`px-[2.5 s]`) | 2.5 | 8px | 10px |
| Icon (`--icon-size`) | 5 | 16px | 20px |
| Chip width = icon + 2 × row padding | 10 | 32px | 40px |
| Glyph inset inside a Sidebar (3-step content padding + row padding) | 5.5 | 17.6px | 22px |
| Dot: size 2, offset 1 from the chip's end, overlapping the icon box by 0.5 at most | 7 to 9 of 10 | 22.4 to 28.8px | 28 to 36px |

**Vertical blocks.** Caption text is 14px with line height 1 (`--text-nav-group`); the margins are 5.625 s above (1.25 s for the first group) and 1.875 s below; the disclosure trigger adds 1.5625 s of padding above and below its text.

| Group | Expanded block | Rail divider block | Divider height and padding | Painted band |
| --- | --- | --- | --- | --- |
| Static, later | 18 + 14 + 6 = 38px | 18 + 14 + 6 = 38px | h 14px, py 6.5px | 1px |
| Static, first | 4 + 14 + 6 = 24px | 4 + 14 + 6 = 24px | h 14px, py 6.5px | 1px |
| Disclosure, later | 18 + 24 + 6 = 48px | 18 + 24 + 6 = 48px | h 24px, py 11.5px | 1px |
| Disclosure, first | 4 + 24 + 6 = 34px | 4 + 24 + 6 = 34px | h 24px, py 11.5px | 1px |

Values are for default tokens. The divider reuses the caption's margin utilities (including the first-group margin) and the same height expressions, so the blocks stay equal under the pulso register (44, 26.5, 56.5 and 39px) too. The divider is `box-border` with `background-clip: content-box`, so equal padding above and below leaves a hairline-thick band (`--border-width`) centered in the caption's height.

**Rows.** Expanded row height = 2 × 2.1875 s + the taller of the label line box (13.5px × 1.2 = 16.2px) and the icon: 30.2px by default (37.5px under pulso, where the 20px icon is taller). A compact row's natural height is 2 × 2.1875 s + the icon, which is 0.2px shorter by default, so it also takes the expanded height as a minimum (`min-h`). A current row has a transparent 1px border in both presentations; its minimum adds 2 × `--border-width` so it matches too. The entry pitch is the row height plus the gap: 33.4px by default.

**Pre-existing, unchanged.** A current row's 1px border puts its content 1px further inline-end and makes it 2px taller than other rows in both presentations. Nothing shifts when collapsing, so this version leaves it; a border compensation would change expanded layouts.

No approved comparable visual for the rail; visual conformity is **Not evaluated**.

## 7. Acceptance

- **L6 horizontal:** each compact row has the same inline geometry classes as its expanded row (link, action and current rows); no centering margin, `justify-center` or square size; the dot uses logical end and bottom offsets inside the chip; the recipes use no physical left or right utilities.
- **L8a gap:** every list in both presentations carries `gap-1` and no overflow or negative margin; row rings keep the inside outline offset.
- **L8b rhythm:** for a first static group, a later disclosure and a later static group, the divider's margins equal the caption's, its height equals the caption's text height (plus the trigger padding), its painted band is `--border-width` thick, and the blocks are equal; compact rows reach the expanded row height for plain and current rows, links and actions.
- **Expanded unchanged:** caption, trigger and row recipes keep their classes and rows have no `min-h`; only the list gap differs.
- See the [implementation plan](implementation-plan.md) and [observed evidence](implementation-evidence.md). Computed geometry, hover and focus rendering and assistive-technology output need browser follow-up; the tests evaluate the recipes under default tokens, not pixels.
