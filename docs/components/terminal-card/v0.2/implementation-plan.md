# TerminalCard v0.2 — implementation plan (#638)

Status: Approved by the owner on 2026-11-30 (spec and implementation plan, odd/tasks/website-backlog-v2.md, L17).

- **Contract authority:** [TerminalCard v0.2 draft](spec.md), `contentSHA256: 407e013a41577a5cbc9a24cedc00e13315a8319b07821045b6b8e792353a04be`, VIS-01/02 Pending. [ODD T9, S1–S5](../../../../odd/tasks/website-backlog-v2.md#specs). This is a feasibility draft for the recommended answers to TC-D1–D3, not an approved plan for an unapproved spec.
- **Plan identity:** `contentSHA256: 6d0c44db5564997c4f4351dbd251d5879c96dc16154fdf586d03ea667f308b15`. Hash the UTF-8 LF payload from the exact `## 1. Authority and gates` heading through EOF including the final LF; header metadata is excluded.

## 1. Authority and gates

1. Recover the cataloging decision and owner-approved spec bytes, exact digest, recipe decision and any adopted visual hashes. Resolve the host width and reference choices. Re-pin this plan if the decisions change its assumptions.
2. Start the work on a base with [#608](../../../proposals/website-iv/608-web-register.md) available in the token entries (#632, inspected at `dc2e2dc`); verify the About fixture in the selected integrated [#612](../../../proposals/website-v/612-web-type-scale.md) layout when that row is used. Do not copy token values from either branch. Their approvals do not approve the new rim or host composition.
3. Approve this plan, exact implementation surfaces, and checks separately before RED or code. Captures/preview access, offline packed installations, owner Storybook review and the issue-scoped PR are separate gates, in that order where applicable. No commit, release, GitHub mutation, or cross-repository edit is authorized here.

## 2. Intended future edit surfaces — not currently authorized

| Path | Responsibility |
| --- | --- |
| `packages/ui/src/molecules/terminal-card/types.ts` | Add one static Pulso-only color candidate to the root CVA; existing props, control tags and defaults unchanged |
| `packages/ui/src/molecules/terminal-card/TerminalCard.test.tsx`, `packages/ui/src/molecules/terminal-card/TerminalCard.stories.tsx` | Public recipe and preservation assertions; `PulsoAboutColumn` uses the real bar/list and a host column |
| `packages/ui/src/lib/storybook-docgen.test.ts`, `packages/ui/src/lib/storybook-css.test.ts`, `scripts/package-exports.test.mjs`, `scripts/package-consumption.test.mjs` | Preserve metadata and validate production CSS emission and public packed rendering. Extend existing fixture paths only where necessary |
| `skills/_shared/prop-naming.json`, `docs/prop-naming.md`, `packages/system/design-system.json`, `packages/system/system.md` | Parent-owned source-revision refresh and generation of affected evidence; review the diff, no manual generated edits |
| egdev-website About composition | Separate consumer follow-up, not a path this plan grants; verify the approved split and stacked column and use existing layout controls |

`useTerminalCard.ts` already calls `surfaceVariants` and merges the recipe with `cn()`. Retain it, `TerminalCard.tsx`, `index.ts` and the package barrel if the isolated candidate works as expected. **No stylesheet** or additional module. No changes to Surface, Grid, tokens, manifests or legacy CSS; no catalog recategorization. A shared manifest/catalog note, if requested later, is parent-owned and not needed to prove this delta.

## 3. Design of the change

Apply a literal CVA utility scoped to the document root selector and only to the raised root's border color. Keep Surface's base paint and band; use existing `--color-alpha-red-22`. Inspect generated CSS specificity and layer order, not JSX class order, including the legacy styles and paired #608 token imports. Do not change border width or add another shadow/hover. Render identical markup with or without Pulso. Set the card's usable measure through the existing About grid and outer layout permission; the base component must remain width-agnostic.

## 4. Test-first sequence

| Area | RED and GREEN | PRESERVE |
| --- | --- | --- |
| Pulso perimeter (TC2-01) | On the #608 base the same public card gets warm tones but computes the neutral perimeter. Add the scoped recipe assertion and computed border check first; add the candidate and demonstrate the color changes. Assert unrelated frame and bar paint/geometry together | Compare missing/unknown/nested-only register with v0.1; border size, own root/part markers and permitted layout merges remain |
| About layout (TC2-02) | No card width change: check correct host geometry when the approved composition is supplied. Run an actual consumer baseline/change test only for a later authorized width change; don't manufacture a failing card max-width test | Existing `Widths` and `LongValues`, including path and status values at a narrow width, remain non-truncating |
| Semantics and packaging (TC2-03/04) | Require emission of the scoped class from production `types.ts` sources, not just Storybook. Inspect supported import orders with the scoped tokens | Named group, blank-label suppression, omitted shell, ordered definitions, visible success text, tab order, hidden decorative caret and reduced-motion behavior; required/default metadata and exports unchanged |

## 5. Stories, derived outputs and planned checks

Use `Meta`/`StoryObj` and autodocs; no override to `Default` defaults, manual `argTypes` or `play`. Apply the register to an isolated preview document's root before first render, not to the card ancestry or shared Storybook manager. Document story scope if isolation requires separately approved fixture plumbing. Pause if a new maintained harness or CSS entry is needed. Refresh all five registry usages citing the changed `types.ts` bytes after source review, without changing convention receipts. Use only approved generators for changes reflected in the system artifact.

Run only after authorization, one command at a time from the repo root; none ran for these drafts:

```sh
pnpm exec vitest run packages/ui/src/molecules/terminal-card --maxWorkers=2 --no-cache --configLoader runner
pnpm exec vitest run packages/ui/src/lib/storybook-docgen.test.ts packages/ui/src/lib/storybook-css.test.ts --maxWorkers=2 --no-cache --configLoader runner
pnpm props:docs
pnpm props:check
pnpm test:props
pnpm typecheck
pnpm tokens
pnpm --filter @egdev/ui build
pnpm test:package-exports
EGDEV_CONSUMER_OFFLINE=1 pnpm test:package-consumption
pnpm artifact --write
pnpm system:docs
pnpm artifact --check
pnpm system:check
pnpm test:artifact
pnpm test:system
pnpm storybook-build
```

Run generation only on the approved affected surfaces. Verify packed React 18.3.1/19.3.0 SSR and client render with native token CSS plus built UI CSS (no consumer compiler), and the supported Tailwind import path. In authorized browser previews, compare default, Pulso, unknown and nested-only setup at the same host widths, measure the border and actual content widths, check legibility, forced colors and reduced motion. A comparable source revision, exact reference conditions and owner adoption are needed before claiming visual conformity; test output does not replace these.

## 6. Size, slices and stop

**Small: ~80–160 authored lines** after approval, excluding generated outputs and the separately owned website change. Test/recipe and story first, then metadata/packed integration and owner Storybook verification. No work-unit commit is prescribed.

Risks: the legacy stylesheet wins when the utility isn't emitted; a too-strong rim competes with the one Material signature; card-vs-column width can be mismeasured if the host gutter or border-box is ignored. Stop for unresolved TC-D1–D3, unavailable dependencies/fixtures, missing approved reference for visual sign-off, non-emitting or leaking scoped styles, contrast or reflow regressions, or any token/stylesheet/API/host-layout change beyond the approved bounds. Report evidence and a revised choice rather than patching unrelated code.
