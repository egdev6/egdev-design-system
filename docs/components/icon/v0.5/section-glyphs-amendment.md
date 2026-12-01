# Icon v0.5 — section glyphs amendment

- **Version / status:** v0.5 — Approved 2026-12-01 (owner, in session). Implementation plan requires separate approval.
- **Amends:** The approved Icon contract ([#58](https://github.com/egdev6/egdev-design-system/issues/58)) as amended by [v0.4](../v0.4/arrow-left-amendment.md). Everything not stated here is unchanged.
- **Consumer request:** [#605](https://github.com/egdev6/egdev-design-system/issues/605) (Quorb Settings section glyphs). Companion amendment: [NavList v0.4](../../nav-list/v0.4/action-entries-amendment.md).
- **Approval / recovery:** Owner session 2026-12-01. Direction: "si, los iconos o buscamos un equivalente existente o los incorporamos al set"; D1 chosen through a structured question ("Sí, los 4 sin captura nueva (Recomendado)"); spec approved with "si". This spec does not authorize implementation; a separate plan approval is required.
- **Snapshot identity:** `version: v0.5`; `contentSHA256: 5ecdfc28518382a255967cb36e599a16fc45cbb4195d20f71889cd711bf9bce8`; `visualHashes: VIS approved without a new capture (precedent: v0.4)`; `canonicalIssue: #58`; `consumerRequest: #605`; `latestPublishedComment: Pending`.
- **Hash definition:** SHA-256 of the UTF-8 payload from the line-start `## 1. Purpose and scope` through EOF, with LF line endings and the final newline. Tracking metadata above that heading is excluded.

## 1. Purpose and scope

**Proposal.** Add four glyphs to the closed Icon set so in-app section navigation can use system icons: `layout-grid`, `palette`, `keyboard` and `refresh-cw`. The application decides meaning and accessible names.

**Cataloging / alternatives.** Extend the existing Icon atom's glyph selection. Quorb's five Settings sections were mapped against the current set:

| Quorb section | Existing equivalent | Decision |
| --- | --- | --- |
| alerts | `bell` (`packages/ui/src/atoms/icon/icon-paths.ts:127`) | Reuse |
| providers | None (`grip` is vertical dots) | Add `layout-grid` |
| look | None | Add `palette` |
| shortcuts | None (Kbd is text, not a glyph) | Add `keyboard` |
| updates | None (`shuffle` and `download` mean something else) | Add `refresh-cw` |

**Evidence obtained.** `IconName` has 48 names (`packages/ui/src/atoms/icon/types.ts:4-53`; `Icon.test.tsx:98-101`; `scripts/catalog_data.py:21`). The `icon-paths.ts` header documents Lucide provenance (lucide-react 1.55.0). `THIRD_PARTY_NOTICES.md:57` says "17 glyphs" while the `icon-paths.ts:7` header says 22 Lucide additions; this drift predates the amendment and is corrected with it (D2). Quorb's own paths are not verbatim Lucide (e.g. its grid has square corners) and are not copied.

## 2. Anatomy and composition

Adds four descriptor entries to the existing passive Icon. Root, `eg-icon` marker and the AccessibleIcon composition for labelled instances are unchanged.

## 3. Public API

| Surface | Delta |
| --- | --- |
| `name: IconName` | Add exactly `'layout-grid'`, `'palette'`, `'keyboard'` and `'refresh-cw'`: 48 → 52 names. Existing values and exports stay. |
| `size`, `filled`, `label`, native attributes, `className`, exports | Unchanged. |

**Prop naming lookup.** Reuses `icon-glyph-name` (`IconProps.name`); refresh its usage counts. No new prop.

**Compatibility.** Additive widening of `IconName`. Minor under 0.x; exhaustive `Record<IconName, …>` maps in consumers must add the four names. Call it out in release notes.

## 4. Behavior

Unchanged: passive, decorative unless `label` is non-empty.

## 5. Accessibility

Unchanged: decorative by default; labelled instances use AccessibleIcon.

## 6. Appearance

- Glyph data copied verbatim from Lucide 1.55.0 (ISC), same-named: `layout-grid` (four 7×7 rects, `rx=1`), `palette` (one path plus four `r=.5` circles with `fill="currentColor"`), `keyboard` (eight paths plus a 20×16 rect, `rx=2`), `refresh-cw` (four paths).
- The plan must confirm that `palette`'s element-level `fill` passes through the glyph attribute record and is not hidden by the root's `fill-none` (browser check).
- Provenance: `icon-paths.ts` header records the four v0.5 additions and updated counts (25 Foundation + 26 Lucide + 1 derived = 52); `THIRD_PARTY_NOTICES.md` lists them and fixes the count; confirm whether `refresh-cw` belongs in the Feather-derived list.
- No new tokens. No stylesheet.

## 7. Acceptance criteria

All Pending.

| ID | Promise → check |
| --- | --- |
| I1 | 52 unique names: update `Icon.test.tsx` counts, docgen/Controls counts and the Gallery. |
| I2 | Each new glyph matches the upstream Lucide 1.55.0 markup: snapshot of `iconPaths[name]` against recorded upstream elements. |
| I3 | Decorative/labelled behavior, `filled` and size unchanged: existing render tests extended to the new names; `palette` dots visible in a browser check. |
| I4 | Notices and header provenance updated; `catalog_data.py` says 52; CATALOGO, the registry Icon usages and the system artifact regenerated; `name` stays an `enum`. |
| I5 | SSR and packed-consumer fixtures include one new glyph. VIS approved without a new capture. |

## Resolved decisions

- **D1:** Add the four Lucide glyphs; approve visuals without a new capture (owner: "Sí, los 4 sin captura nueva (Recomendado)").
- **D2:** Fix the `THIRD_PARTY_NOTICES.md` Lucide glyph count in the same change.
