# Icon v0.6 — Quorb panel glyphs

- **Authority:** [S9 and owner decisions L5 and L7](../../../../odd/tasks/quorb-requests-676-677-682.md#log), the owner's follow-up to the Quorb request [#676](https://github.com/egdev6/egdev-design-system/issues/676): "El colapsable cambiaría el icono por el que usa quorb", with the follow-up choice "Solo ícono en los dos estados". L7 closed the two open decisions: RTL mirroring of the panel glyphs "no", and icon provenance "es nuestro". Plans travel in the implementation commit and are reviewed in the PR ([L2](../../../../odd/tasks/quorb-requests-676-677-682.md#log)). This repository snapshot records the approved direction and delegated implementation choices, not a separately approved file digest or visual reference.
- **Amends:** [v0.5 section glyphs](../v0.5/section-glyphs-amendment.md). Everything not stated here is unchanged.
- **Companion:** [Sidebar v0.5](../../sidebar/v0.5/spec.md), the only consumer of these two glyphs in this change.
- **Snapshot identity:** `version: 0.6`; `contentSHA256: f98cfdea3f0714981c48df712f35c73123b97ec320dc7cf1dbf09aa37dff80bd`; `visualHashes: Pending (no expected-design image; precedent v0.4 and v0.5)`; `approvalReference: odd/tasks/quorb-requests-676-677-682.md L5 (S9)`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/58`; `consumerRequest: #676 (owner follow-up L5)`; `latestPublishedComment: Pending`.
- **Superseded digests:** `7deae7031ffc1e8c81f4f8cb601cd8669dd4854c3e95d27c2f6283e0e3b1dc2d` was the L5 revision, which left RTL mirroring and provenance open. This L7 revision supersedes it; a digest identifies a transcription, not approval.
- **Hash:** SHA-256 from the purpose heading through EOF, including the final LF.

## 1. Purpose and scope

Add two glyphs to the closed Icon set, `panel-left-close` and `panel-left-open`: the panel icon Quorb uses for its sidebar toggle. A panel frame with a left divider carries a chevron that points toward the divider for "close" and away from it for "open". The application decides meaning and accessible names; Sidebar v0.5 uses them for its collapse toggle.

**Cataloging / alternatives.** Extend the existing Icon atom's glyph selection (reuse; no new component).

| Alternative | Decision |
| --- | --- |
| Lucide `panel-left-close` / `panel-left-open` (lucide-react 1.55.0, inspected) | Rejected. Lucide draws a rounded 18×18 `rect` (`rx="2"`), a divider `M9 3v18` and chevrons `m16 15-3-3 3-3` / `m14 9 3 3-3 3`; the owner asked for the icon Quorb uses, whose frame is a square-cornered 18×16 rectangle and whose chevrons differ. |
| Existing `minus` / `plus` (the v0.4 toggle glyphs) | Replaced for the Sidebar toggle by the owner's request; both names stay in the set. |
| Existing `menu` or `chevron-down` | Neither depicts a panel or a collapse direction. |

**Evidence obtained.** `IconName` has 52 names (`packages/ui/src/atoms/icon/types.ts`; `Icon.test.tsx` inventory). The two glyph strings are quoted by S9 and used verbatim: a shared frame-and-divider path `M3 4h18v16H3zM9 4v16`, then the chevron `m15 10-2 2 2 2` (close) or `m13 10 2 2-2 2` (open).

## 2. Anatomy and composition

Adds two descriptor entries to the existing passive Icon. Root, `eg-icon` marker and the AccessibleIcon composition for labelled instances are unchanged. Each glyph is two `path` children whose only attribute is `d`.

## 3. Public API

| Surface | Delta |
| --- | --- |
| `name: IconName` | Add exactly `'panel-left-close'` and `'panel-left-open'`: 52 → 54 names. Existing values and exports stay. |
| `size`, `filled`, `label`, native attributes, `className`, exports | Unchanged. |

**Prop naming lookup.** Reuses `icon-glyph-name` (`IconProps.name`); the parent refreshes its usage text ("closed 54-name") and the four `IconProps` source revisions. No new prop.

**Compatibility.** Additive widening of `IconName`. Minor under 0.x; exhaustive `Record<IconName, …>` maps in consumers must add the two names. Call it out in release notes.

## 4. Behavior

Unchanged: passive, decorative unless `label` is non-empty. The panel glyphs are physical, like `arrow-left` and `arrow-right` (v0.4): no runtime mirroring and no `transform`, in LTR or RTL. The application chooses the glyph for its own direction. **Decided, not open (owner L7):** the glyphs are not mirrored in RTL, so under `dir="rtl"` the divider and chevron still depict a left panel; Sidebar's toggle follows the same rule.

## 5. Accessibility

Unchanged: decorative by default; labelled instances use AccessibleIcon. Sidebar names its toggle through IconButton, so the glyphs stay decorative there.

## 6. Appearance

| Name | Paths (in order) |
| --- | --- |
| `panel-left-close` | `M3 4h18v16H3zM9 4v16`, `m15 10-2 2 2 2` |
| `panel-left-open` | `M3 4h18v16H3zM9 4v16`, `m13 10 2 2-2 2` |

- Stroke only: the root's `fill-none`, currentColor stroke, round caps and joins, 1.75 stroke width and 24 × 24 viewBox apply; no element-level paint.
- **Provenance (closed, owner L7: "es nuestro"):** owner-supplied (S9/L5) and confirmed as the project's own, not copied from Lucide or Foundation. `icon-paths.ts` records the two additions and the counts: 25 Foundation + 26 Lucide + 1 derived + 2 Quorb = 54. No `THIRD_PARTY_NOTICES.md` entry is needed because no upstream copy is claimed.
- No new token and no stylesheet. No approved comparable visual; visual conformity is **Not evaluated**.

## 7. Acceptance criteria

| ID | Promise → check |
| --- | --- |
| I1 | 54 unique names through the public type, the descriptor keys and the Gallery: `Icon.test.tsx` inventory. |
| I2 | Each glyph renders the S9 strings, in order, as `path` children with only `d`: public render tests. |
| I3 | Passive behavior across labels, presets and fills; a same-root swap changes only the chevron; no transform in LTR or RTL: public render tests. |
| I4 | `icon-paths.ts` header records the Quorb provenance and the 54 count (asserted by the data-module test). |
| I5 | Parent-owned: docgen and Controls inventories, registry usage and revisions, catalog row, artifact and MCP projections, package fixtures, changelogs. |

See the [implementation plan](implementation-plan.md) and [observed evidence](implementation-evidence.md).
