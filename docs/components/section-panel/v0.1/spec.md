# SectionPanel v0.1 — component spec

- **Version / status:** v0.1 — Approved 2026-12-01 (owner, in session). Implementation plan requires separate approval.
- **Consumer request:** [#624](https://github.com/egdev6/egdev-design-system/issues/624) (Quorb Settings section headers without a status badge; quorb#333, quorb#343). Public direction posted in [#624 comment](https://github.com/egdev6/egdev-design-system/issues/624#issuecomment-7312922097).
- **Approval / recovery:** Owner session 2026-12-01. Direction: new neutral `SectionPanel` molecule approved with "si"; resolved decisions D1–D4 below were chosen through a structured question; the spec was approved with "si". This spec does not authorize implementation; a separate plan approval is required.
- **Snapshot identity:** `version: v0.1`; `contentSHA256: 2c8478796ed8ed5ebfcb1e030544aa98d867d91a9a4277c28464204d7906fb12`; `visualHashes: VIS-01 Pending (banded); VIS-02 Pending (default with eyebrow)`; `canonicalIssue: Pending (new component issue)`; `consumerRequest: #624`; `latestPublishedComment: Pending`.
- **Hash definition:** SHA-256 of the UTF-8 payload from the line-start `## 1. Purpose and scope` through EOF, with LF line endings and the final newline. Tracking metadata above that heading is excluded.

## 1. Purpose and scope

**Proposal.** A neutral, named content section for product settings-style pages: an optional eyebrow, a heading at a native rank and a free body for consumer-owned controls. It presents no status of any kind.

**Cataloging / alternatives (CATALOGACION: reutilizar → variante → componer → extraer → nuevo).**

- **ModuleCard** stays unchanged (owner decision on #624): its contract (#91) is a passive *module* summary; its status Badge always renders (`packages/ui/src/molecules/module-card/ModuleCard.tsx:33`), its root is `<article>` and it has no eyebrow slot. Suppressing the badge would still leave the wrong root semantics and a missing kicker.
- **Panel** is title-less by design (Panel v0.3), its root is a `div` that strips naming attributes (`usePanel.ts:62-73`), and its band geometry (`p-4`) differs from the ModuleCard band Quorb's markup matches (`py-3.5 px-6`).
- **Composition** (`<section aria-labelledby>` + Panel + compact Heading) works today but cannot deliver the committed API (title, eyebrow, level, variant) nor the ModuleCard-matching band geometry.
- **Extraction + new:** the banded head/body treatment is extracted into marker-free shared recipes, and a small new molecule composes them.

**Decision:** new molecule `SectionPanel` in `@egdev/ui` at `packages/ui/src/molecules/section-panel/`. No Radix primitive applies: it is a passive landmark with no keyboard, focus or ARIA behavior. The name has no collision in the barrel, `docs/` or `docs/CATALOGO.md`. Catalog row: `| **SectionPanel** | — | — | Surface, Heading, Text | nuevo |`.

**Non-goals (permanent for v0.1):** status, Badge, actions, footer, icon, collapsibility, `tone`/overlay (D4), `ref`, `asChild`, any interaction.

## 2. Anatomy and composition

| Part | Element | Marker |
| --- | --- | --- |
| Root | `<section aria-labelledby={headingId}>` on Surface paint | `eg-section-panel`, `data-variant` |
| Head (band when `banded`) | `div` | `eg-section-panel__head` |
| Eyebrow (only when non-blank) | `Text` eyebrow presentation (`<p>`) | — |
| Heading | `Heading level={n} id={headingId}` | — |
| Body | `div` | `eg-section-panel__body` |

DOM order inside the head: eyebrow, then heading. The consumer does not supply a titles wrapper (Quorb's `q-section__titles` is replaced by this anatomy). IDs come from `useId()`; ids are never used for styling.

## 3. Public API

```ts
export type SectionPanelVariant = 'default' | 'banded';
export type SectionPanelLevel = 1 | 2 | 3 | 4 | 5 | 6;
```

| Prop | Type | Default | Rule |
| --- | --- | --- | --- |
| `title` | `string` | required | Visible heading text and the section's accessible name. Blank: dev `console.warn('SectionPanel requires a non-empty title. Nothing was rendered.')` and render `null` (ModuleCard precedent, `useModuleCard.ts:76-80`). |
| `level` | `SectionPanelLevel` | `2` | Native heading rank only; invalid values fall back to 2. Typography is independent of `level`. |
| `eyebrow` | `string` | — | Blank or non-string is omitted. Not part of the accessible name. |
| `variant` | `SectionPanelVariant` | `'default'` (D1) | Invalid values become `default`. |
| `children` | `ReactNode` | required | Free body; consumers own the controls inside. |

- **Native props:** `Omit<ComponentPropsWithoutRef<'section'>, 'children' | 'title' | 'role' | 'tabIndex' | 'contentEditable' | 'dangerouslySetInnerHTML' | 'aria-label' | 'aria-labelledby' | 'aria-disabled' | 'aria-selected' | 'aria-pressed' | 'aria-live'>`; `ref` is also stripped at runtime (mirrors `module-card/types.ts:33-47`, `useModuleCard.ts:90-103`).
- **`className`:** outer layout only, merged last. Not blanket appearance-override permission.
- **Exports:** `SectionPanel`, `SectionPanelProps`, `SectionPanelVariant`, `SectionPanelLevel` from the component barrel and `packages/ui/src/index.ts`.

**Prop naming lookup.** All reused, no new convention: `title` → `heading-title`; `level` → `heading-level`; `eyebrow` → `heading-eyebrow` (PageHeader/Hero precedent; Quorb's `kicker` name is not adopted); `variant` → `visual-treatment`; `children` is native React children. Each gets a new `SectionPanel` usage row in the registry.

## 4. Behavior

Passive. No events, focus management, announcements or state. Content updates rerender only.

## 5. Accessibility

- Region landmark named by the visible heading through `aria-labelledby` (Quorb used `aria-label={title}`; the accessible name is identical).
- Heading rank follows `level`, independent of typography. Any uppercase treatment is CSS-only.
- The eyebrow is not part of the accessible name.
- Each instance derives unique ids from `useId()`.
- Body controls keep their own semantics; SectionPanel adds no tab stop.

## 6. Appearance

- **Root:** `surfaceVariants({ tone: 'surface-1', elevation: 1, padding: 'none', radius: 'xl' })` (ModuleCard precedent, `useModuleCard.ts:111-116`). No `tone` prop (D4).
- **Banded:** head paints `surfaceVariants({ tone: 'surface-2', elevation: 0, padding: 'none', radius: 'none' })` plus the shared band geometry (`border-x-0 border-t-0 border-b rounded-t-xl py-3.5 px-6`); body uses `gap-4 pt-5 px-6 pb-6` (from `module-card/types.ts:66-69,94-96`, `useModuleCard.ts:123-133`).
- **Default:** head and body sit unbanded inside `gap-4 p-5`.
- **Heading typography:** `Heading variant='compact'` in both variants (D3). Known consequence: a default-variant SectionPanel does not look identical to a default ModuleCard (which uses `cta-label`).
- **Shared recipe extraction (D2):** the banded head/body geometry moves, marker-free, into exported CVA recipes in `module-card/types.ts` (e.g. `bandHeadVariants` / `bandBodyVariants`), imported by `section-panel/types.ts` as a sibling import (precedent: `command-palette/CommandPalette.tsx:8`, `toast/Toast.tsx:18`, `alert-dialog/useAlertDialog.ts:11`). ModuleCard composes its marker + shared recipe + its ModuleCard-only overlay adjustment; its emitted class token sets and DOM stay identical. Internal only; no ModuleCard API change.
- **Tokens / CSS:** no new tokens. **No stylesheet.** Legacy `.eg-module-card--banded` rules (`styles/legacy/bundle.css:1763-1772`) are not reused or targeted.
- **Visual references:** VIS-01 (banded) and VIS-02 (default with eyebrow) Pending; conformity Not evaluated (no capture yet).

## 7. Acceptance criteria

All Pending.

| ID | Promise → check |
| --- | --- |
| AC-01 | Renders a `section` named by the heading: `getByRole('region', { name })`. `SectionPanel.test.tsx`. |
| AC-02 | `level` renders h1–h6; invalid becomes h2. Test. |
| AC-03 | Blank title renders `null` with exactly one dev warning. Test (console spy). |
| AC-04 | Eyebrow renders before the heading only when non-blank and is not part of the accessible name. Test. |
| AC-05 | Protected native props and `ref` are stripped; safe native props forward; `className` merges last. Test. |
| AC-06 | Banded paints the surface-2 head and band geometry; default has no band; invalid variant becomes default. Class-token test plus `Banded` / `Default` stories. |
| AC-07 | No badge, status, action or footer part; no tab stop. Test. |
| AC-08 | ModuleCard non-regression differential: every status × variant × tone combination yields the same class token sets and DOM before and after the recipe extraction; existing ModuleCard tests pass unchanged. Snapshot diff test + `ModuleCard.test.tsx`. |
| AC-09 | Exports `SectionPanel`, `SectionPanelProps`, `SectionPanelVariant`, `SectionPanelLevel`; docgen, Controls and package-exports tests cover them. |
| AC-10 | Quorb parity: a Settings section migrated off the legacy `eg-module-card` classes keeps its accessible name and structure. Consumer check (#624), after release. |

## Resolved decisions

- **D1:** default `variant` is `'default'` (owner: "'default' (Recomendado)"). Quorb passes `variant="banded"` explicitly.
- **D2:** shared banded recipes live marker-free in `module-card/types.ts`, imported by SectionPanel (owner: "En module-card/types.ts (Recomendado)").
- **D3:** heading composes `Heading variant='compact'` in both variants (owner: "Heading variant='compact' (Recomendado)").
- **D4:** no `tone` prop in v0.1; surface-1 only; overlay may come later as an amendment (owner: "No, solo surface-1 (Recomendado)").
