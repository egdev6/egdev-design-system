# Component contract — TerminalCard v0.2

Status: Approved by the owner on 2026-11-30 (spec and implementation plan, odd/tasks/website-backlog-v2.md, L17).

- **Request / scope:** [#638](https://github.com/egdev6/egdev-design-system/issues/638), split from #609; [ODD T9, S1–S5](../../../../odd/tasks/website-backlog-v2.md#specs). Amends the [v0.1 contract](../v0.1/spec.md) as approved in [#277](https://github.com/egdev6/egdev-design-system/issues/277#issuecomment-6580404628). Existing approvals do not cover this delta. The [companion plan](implementation-plan.md) is a conditional draft.
- **Snapshot identity:** `version: v0.2`; `contentSHA256: 407e013a41577a5cbc9a24cedc00e13315a8319b07821045b6b8e792353a04be`; `visualHashes: VIS-01/02 → Pending`; `approvalReference: Pending`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/277`; `latestPublishedComment: Pending for v0.2`.
- **Hash definition:** SHA-256 of UTF-8 LF bytes from the exact `## 1. Purpose and scope` heading through EOF, including the final LF. Metadata above that heading is excluded.

## 1. Purpose and scope

A passive terminal-shaped key/value card for the About column. In the Pulso document, it should read as a warm raised card with a restrained red perimeter and align with the host's reading column. It remains a named definition group, not a command interface or a page layout primitive. No built-in column cap, adjustable grid inside the definition list, new glow, glass, interaction, or Grafito change.

**Cataloging draft — reuse the public molecule, with a register-scoped rim and host composition.** [`TerminalCard`, `TerminalCardBar` and `TerminalCardList`](../../../../packages/ui/src/molecules/terminal-card/index.ts) are re-exported by the [UI barrel](../../../../packages/ui/src/index.ts). The [hook](../../../../packages/ui/src/molecules/terminal-card/useTerminalCard.ts) composes raised level 1 and solid band level 2 via `surfaceVariants`; that already picks up the #608 red tonal ladder. Its [types and recipes](../../../../packages/ui/src/molecules/terminal-card/types.ts) allow root layout width but do not paint a red perimeter. `Widths` and `LongValues` document and exercise the existing layout. Keep the `@egdev/ui` molecule: bar and definition pairs form one coordinated unit. A static document-scoped treatment covers the missing rim without `variant`, `tone` or `register` props. The [About recipe](../../web-catalog/v0.1/scene-recipes.md#about-scene) already composes `SectionShell`, `Grid` and `GridItem` to own the column. A shared Surface variant, consumer appearance override, extraction or separate card would broaden the contract without solving a missing responsibility.

## 2. Anatomy and composition

| Part | Native element / role | Responsibility |
| --- | --- | --- |
| `eg-terminal-card` | Named `div` / `group` | Raised frame; bar followed by list as supplied |
| `eg-terminal-card__bar` | `div` | Decorative terminal `Icon`, consumer path and optional `eg-terminal-card__shell` |
| `eg-terminal-card__list` | `dl` | Ordered `eg-terminal-card__term` (`dt`) and `eg-terminal-card__value` (`dd`) pairs, optional decorative `eg-terminal-card__caret` |

No direct Radix base: all three parts are passive native content. Preserve existing markers and DOM. The host column is outside the card, not another exported part.

## 3. Public API

| Input | Type / default | Rule |
| --- | --- | --- |
| `label`, `children` | `string`, `ReactNode`; both required | Non-blank group name; supply bar then list |
| `TerminalCardBar.children`, `.shell` | `ReactNode` required; `string` optional | Path and optional non-blank shell label |
| `TerminalCardList.items` | `TerminalCardRow[]` required | Definition pairs; `tone` defaults to `default`, `caret` to `false` |
| Root and part `className` | Optional `string` | Existing layout only; root may fill or be constrained by the host column |

The full [v0.1 API](../v0.1/spec.md#3-public-api), forwarding and protected group semantics remain; no ref, `asChild`, controlled state, events, or new exports. Neither the website register nor host width is a React prop. React 18/19 compatibility is a planned packed check.

**Naming:** Checked the [registry source](../../../../skills/_shared/prop-naming.json), [generated view](../../../prop-naming.md) and [workflow](../../../../skills/_shared/component-contract.md#prop-naming-registry) by meaning, names and aliases. Retain `accessible-name` → `label`, `collection-items` → `items`, `shell-label` → `shell`, `terminal-caret` → `caret` and `surface-material-tone` → `TerminalCardRow.tone` (value ink only). `section-register` is not a document register or a card prop; the width remains layout, not a preset dimension. No new or changed own names, convention, alias, or exception needs approval. Reviewed `types.ts` at `sha256:8f38012a58012acd15571c9150980195448da25fcb21c6dc2da8ec3a6ce4b0d1`; refresh its usage evidence after any future edit, not its approval receipts.

## 4. Behavior

| Context / input | Observable result |
| --- | --- |
| `<html data-eg-register="pulso">` on the integrated #608 base | The same card and content inherit the tinted tones and receive the decorative red rim, on first paint |
| Absent or unknown root register; attribute on a descendant only | No new paint; v0.1 Grafito behavior |
| About split or stacked | The host supplies the approved column measure; the card can fill it and shrink with it. Long paths, terms and values wrap without card or page horizontal overflow; term/value order and two-column semantics stay intact |
| Blank label or shell, unknown row tone, caret opt-in | Keep v0.1 rejection/omission, default row ink, and optional caret; emit no new state, events or warnings |

## 5. Accessibility

`label` still names a non-focusable group; `dt`/`dd` and supplied text carry all meaning. The glyph and caret contribute no name or tab stop; the caret remains visible but static with reduced motion. The rim is not a focus ring, status cue or control boundary. Verify normal text contrast ≥4.5:1 for path, shell, terms and all value inks on actual Pulso fills, including beneath the sheen. Preserve readable content and native system colors in forced colors; no hue-dependent behavior.

## 6. Appearance

- **Register and Material:** follow [#608](../../../proposals/website-iv/608-web-register.md) (`feat/608-web-register` at `dc2e2dc`) and [Web and app registers](../../../DECISIONES.md#web-and-app-registers-30-november-2026). Use the existing `surface-1` frame (`--color-surface-1`) and `surface-2` bar (`--color-surface-2`). Preserve sheen, top light edge and the contact/ambient pair of elevation 1 on the frame; no added outer elevation on the bar. Keep the bar's lower hairline. Proposed TerminalCard-only exception: replace only the **outer** border color with existing `--color-alpha-red-22` in Pulso; keep width, radius and all shadow layers. This quiet edge is not a second signature glow. No `--color-surface-pulso-card` alpha fill, backdrop blur, hover lift or transparency fallback needed on the recommended solid route; reduced transparency stays solid.
- **Width:** keep the [v0.1 OQ-5](../v0.1/spec.md#blocking-decisions-for-the-owner) no-cap decision. Align with the usable About column, not the page-wide `--content-max` used by the host after [#612](../../../proposals/website-v/612-web-type-scale.md). Use the host track and existing root layout permission; no copied reference pixel cap, change to the internal `dl` columns, new spacing token or breakpoint. The actual column target is an owner/source decision, not a pixel measurement from this draft.
- **Implementation constraint:** static, document-root-scoped CVA in `types.ts`, with existing per-part `cn()` in `useTerminalCard.ts`; the accepted layout merge stays last for recognized width/margin/placement utilities, not paint. No inline appearance, dynamic geometry or legacy stylesheet migration. **No stylesheet.** `TerminalCard.tsx` keeps native JSX; `TerminalCard.test.tsx`, `TerminalCard.stories.tsx` and `index.ts` keep contract checks, examples and named exports. No new token or dependency; any added or changed token value is pending owner confirmation.

### Expected-design visual reference

| ID | Proposed scenario (component-zone crop) | Source / status |
| --- | --- | --- |
| VIS-01 | Pulso About: terminal frame and bar at rest next to the reference column, with a supplied shell and status row | #638 names `egdev-foundation/reference-web/pulso.html` and `pulso-source.html` in egdev-website. Source revision, crop and approval Pending |
| VIS-02 | Same props in stacked/narrow Pulso and Grafito, including long content and reduced-motion caret | New matched comparison Pending; v0.1 images are historical and not expected Pulso design |

Propose dark 1440×900 and 390×844 CSS px plus a narrow reflow check; record actual host and card content widths, browser/version, DPR, font readiness, motion/transparency preferences, crop, date/tool and PNG hashes under the [capture guide](../../../design/README.md). No source capture was authorized or adopted. Visual conformity **Not evaluated**.

## 7. Acceptance criteria

| ID | Observable promise | Planned proof | Observed |
| --- | --- | --- | --- |
| TC2-01 | Only Pulso has the tinted frame/band and red outer rim; inner hairline, light edge, two-layer elevation and geometry remain | Public recipe test and built/packed CSS computed styles across both registers, including unknown/nested-only cases; `PulsoAboutColumn`, VIS-01/02 | Pending |
| TC2-02 | The host column governs width in split and stacked layouts. Same card can use other widths, with no truncation/overflow in the long-content case | About fixture measurements of card/column rects and scroll width, `Widths` and `LongValues`; VIS-01/02 | Pending |
| TC2-03 | Existing group name, ordered definitions, optional shell, success text, passive markup, caret and supported layout merging remain; text contrast passes | Public render and tab assertions, browser contrast and reduced-motion checks; existing `StatusPairs`/`ReducedMotion` | Pending |
| TC2-04 | No new prop, marker, stylesheet, token or dependency; styles work with the public package without a consumer Tailwind compiler | Existing docgen and exports guards, production CSS emission and packed React 18/19 checks in native and Tailwind modes | Pending |

### Owner decisions before plan approval

| ID | Choices | Recommendation |
| --- | --- | --- |
| TC-D1 | Approve the solid scoped treatment and accent, or hold paint for an explicitly reviewed bounded `--color-surface-pulso-card` alpha recipe and backdrop comparison | Solid tint plus the existing decorative red rim; no appearance prop or glow |
| TC-D2 | Use the measured About track through the host composition, or retain an intentional narrower host cap if the reference requires one | Start from the approved grid track, confirm alignment on the identified preview and leave any cap in the host, never in TerminalCard |
| TC-D3 | Review the written contract with VIS pending, or defer visual-dependent decisions until a source revision and capture conditions are approved | Review the bounded contract now; authorize read-only comparison and adopt exact references before owner visual sign-off |

Cataloging and spec decisions remain pending. A later approval must identify this exact spec, digest and any adopted visual hashes. #638 is the request, not a new canonical component issue; no snapshot publication or implementation is authorized. Approve the resolved spec first, then review the plan separately.
