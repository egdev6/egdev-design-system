# TopBar v0.5 — implementation plan (#616)

Status: Approved by the owner on 2026-11-30 (spec and implementation plan, odd/tasks/website-backlog-v2.md, L14).

## 1. Authority and dependency order

[TopBar v0.5 draft](spec.md) · [v0.4 plan precedent](../v0.4/implementation-plan.md) · [ODD T7, S1–S5](../../../../odd/tasks/website-backlog-v2.md#specs).

Use **#390 v0.4 from `feat/390-topbar-mobile-nav`**, not the v0.3 source on the drafting branch. Verify the implementation base carries the Dialog close lifecycle, first-destination focus and v0.4 registry/exports, plus #608 and #612 from their approved lines. Keep #392 as distributed CSS verification, not permission to fix package cascade or reorder imports. Resolve the bounded black glass and decorative red edge at the spec gate; if a lighter or width-only option is chosen, revise this plan before approval. Recover exact spec content, owner decision and visual references before requesting separate plan and edit-surface approval. No implementation, browser session, review approval or publication action is authorized by this draft.

## 2. Intended future edit surfaces and sequence

| Surface | Responsibility after approval |
| --- | --- |
| `packages/ui/src/organisms/top-bar/types.ts` | Extend `topBarRowVariants.contentWidth.content` with a static Pulso-root max width equal to token cap plus both gutters. In `topBarVariants`, gate the black overlay and bottom-only brand edge by both root register and `data-state="glass"`; provide the approved solid/filter fallbacks. Document the usable width for the existing `contentWidth` field; keep all control types/defaults. |
| `packages/ui/src/organisms/top-bar/useTopBar.ts`, `TopBar.tsx`, `index.ts` | Keep the existing hook-derived `cn()` on the row and header, scroll and mobile behavior, JSX and named exports (including `TopBarMobileNavigation`). No change expected. Do not add new state, runtime register detection or a resize listener. |
| `packages/ui/src/organisms/top-bar/TopBar.test.tsx`, `TopBar.stories.tsx` | Pin public states and width/compact preservation. Add `PulsoScrollGlass` and `PulsoCompact` examples with a stable backdrop, existing controls and v0.4 built-in sheet; document `content`/`full` and forced state in stories, not new props. |
| `packages/ui/src/lib/storybook-css.test.ts`, `scripts/package-exports.test.mjs`, `scripts/package-consumption.test.mjs` | Prove scoped classes are emitted in normal builds and exercise existing SSR/client and CSS fixtures on the integrated base. Use the existing `types.ts` production scan. Add browser cases through already authorized fixture tooling only; stop if a new maintained harness surface is needed. |
| `skills/_shared/prop-naming.json`, generated `docs/prop-naming.md`; relevant `packages/system/design-system.json` / `system.md`; `packages/ui/CHANGELOG.md` | Refresh byte revisions of existing usages anchored to the edited source without altering convention approvals or #390 receipts. Refresh only affected derived outputs and document the Pulso behavior in the current release section. |

Keep six meaningful files and existing legacy markers; **No stylesheet** or extra internal module. No tokens/dependencies, catalog reclassification, Dialog branch change, consumer migration or transition-name API. The width change must be on the *row*, leaving the outer container and its inclusive 900 CSS px switch as delivered. Keep original `w-full`, logical gutters and `--nav-height`; the root stays full bleed. Prefer a static `calc` of the approved width and existing gutters over another wrapper, constant or runtime arithmetic.

Use the bounded TopBar Material recipe only on resolved glass. Preserve Surface solid initial backing and the existing light edge and two-layer shadow. Use the #608 black canvas token through the approved opacity utility and the existing decorative brand border token; do not retune `--color-surface-overlay`, use `opacity` on the whole header, or apply the accent in the sheet. Design fallback as solid `--color-surface-2`, with no standard or prefixed backdrop filter unless the required support is present and transparency is allowed. Demonstrate cascade precedence over the initial/legacy backing and shared glass regardless of class order. Stop if the specified fallback or exact scope is not expressible and shipped with static utilities; no patch to legacy/global CSS or dependencies.

## 3. Test-first sequence

| Slice | RED → GREEN | Preservation and evidence |
| --- | --- | --- |
| Usable row (TB5-02) | On the #390+#612 baseline with the Pulso root, prove the actual inner content span is 1136 rather than the expected 1200 CSS px at 1440 available CSS px. Add the scoped row cap and measure content edges, not just CSS `max-width`. | Compare `full`, app `content` (960 usable under the same conditions), a narrower fixture and around where the cap begins to bind. Assert logical gutters in RTL and unchanged root/row height and query-container width. |
| Glass state and fallbacks (TB5-01/04) | Prove the baseline scoped glass has the shared tinted fill and neutral border rather than the new black/brand recipe. Add the bounded static recipe and rerun built-CSS and real browser checks. | Test both initial backings, explicit values beating scroll, return to top, mount at restored scroll, and absent/unknown/nested-only register. For `glass` exercise supported backdrop filter, disabled transparency and no-support branches; verify fallbacks, shadow, contrasting focus and unchanged solid/transparent behavior. |
| v0.4 interaction preservation (TB5-03) | No new navigation behavior expected to fail before the styling change. Preserve approved #390 tests and add integrated checks where the header paint/width could affect real visibility or focus. | 899, 900, 901 and adjacent fractional widths, with viewport distinct from the observed container. Verify compact and legacy trigger precedence, first destination (not later current link), modal trap, Escape/dismiss/scrim/resize restoration, scroll lock cleanup, End-once behavior, native activation and cancellation. Check actual hit regions with adjacent controls and portalled sheet paint. |

Record the observed failure and subsequent pass for the new layout/paint checks before broader gates. Use role/name assertions and public `data-state` rather than full class snapshots. Preservation runs include #390's Dialog tests unchanged. A DOM assertion cannot prove geometry, focus visibility or backdrop contrast.

## 4. Storybook, browser and capture procedure

Typed Storybook autodocs; no manual `argTypes`, `play`, fake defaults, register prop or app-local style bypass. Use the actual root attribute in an isolated preview document for Pulso stories, without leaking into existing stories/Controls. In packed fixtures set it before hydration and use supported native and Tailwind imports. Verify the actual docgen/enhancer and Controls for unchanged defaults and options, including `initialBackground` and `contentWidth` selects and the structured `mobileNavigation` field with disabled control and reason.

After separate preview and Playwright authorization, exercise matching wide and narrow VIS-01–03 conditions. Measure content box edges and root/row height, use rendered light and dark scroll backdrops, and check actual text, icon, current-page cue and focus contrast. Prove opaque/no-filter backing in reduced transparency; use a supported way to verify the no-filter/no-color-support fallback, or report the missing behavioral evidence. Check transparent/solid/restored-scroll states, forced colors, reduced motion, mobile sheet focus order/resize, 320 CSS px and 200%/400% zoom, and both CSS distribution paths including #392's supported combined path where applicable. Do not lower the contrast requirement or rely on the arithmetic in the draft. Capture only authorized component crops; record exact source, browser/version, DPR, font readiness, scroll/backdrop, theme, preferences and SHA-256. **Visual conformity: Not evaluated** until an approved comparison exists.

## 5. Planned verification (not run)

```sh
pnpm exec vitest run packages/ui/src/organisms/top-bar/TopBar.test.tsx --maxWorkers=2 --no-cache --configLoader runner
pnpm exec vitest run packages/ui/src/molecules/dialog/Dialog.test.tsx --maxWorkers=2 --no-cache --configLoader runner
pnpm typecheck
pnpm lint
pnpm props:docs
pnpm props:check
pnpm test:props
pnpm build
pnpm exec vitest run packages/ui/src/lib/storybook-docgen.test.ts packages/ui/src/lib/storybook-controls.test.ts packages/ui/src/lib/storybook-css.test.ts --maxWorkers=2 --no-cache --configLoader runner
pnpm artifact --check
pnpm system:check
pnpm test:package-exports
EGDEV_CONSUMER_OFFLINE=1 pnpm test:package-consumption
```

Run focused checks first and only authorized broader gates. If the derived outputs change, use authorized `pnpm artifact --write`, `pnpm system:docs`, `pnpm test:artifact` and `pnpm test:system` and recheck drift after build. Prove static CVA scanning and packed React 18.3.1/19.3.0 SSR/client in a native CSS consumer with no Tailwind compiler, plus the supported Tailwind path. Packed installation and preview/browser access require separate permission. Report blocked evidence and exact results; no tests or browser results are asserted here.

## 6. Size, risk and stop

**Estimate: 350–510 authored changed lines** (static paint/row/JSDoc 35–60, tests/stories 135–190, emitted/packed fixtures, source revisions, release note and evidence 180–260), plus derived outputs. Highest risks are token opacity and fallback precedence over the former glass backing, contrast on mixed backdrops, and accidentally moving the responsive measurement point. Preserve #390 focus/portal behavior on the integrated base. Do not ship a lighter treatment with inadequate proof, redesign nearby Footer/SectionShell alignment, or add transition integration to clear the request.

Suggested future slices: usable width and preservation tests; scoped paint and fallbacks; story and packed/browser evidence. Stop at the [spec decisions](spec.md#owner-decisions), then separately approve this plan and later obtain owner Storybook verification before any issue-specific PR. This draft authorizes no git or GitHub write.
