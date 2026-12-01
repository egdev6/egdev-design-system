# SectionShell v0.2 — Content height implementation plan (#621)

Status: Approved by the owner on 2026-11-30 together with the new prop names it proposes (odd/tasks/website-backlog-v2.md, L9).

**Authority:** [SectionShell v0.2](spec.md), content height with ordinary padding and no nav reserve, approved in [Website backlog v2, L7](../../../../odd/tasks/website-backlog-v2.md#log). Snapshot `cc4477d`, spec payload SHA-256 `a3dd1f1b6222f60434a64f902f6bf480b5558a6c17f4252a1ff77298b3faf080`; keep v0.1 as the default baseline. VIS-01 hash pending. T6a/S4–S5; independent Milestone VI (S2), no change to S3. There is no executed implementation evidence yet.

## 1. Design and gates

- Add only `height?: 'viewport' | 'content'` to `SectionShellProps`, with English JSDoc `@control select` and bare `@default viewport`. Consume it in the hook; explicitly map every value other than `content`, including omitted/out-of-union runtime input, to `viewport`. Never forward a `height` attribute or introduce a number/length, fixed height, state or own event.
- Move the existing viewport utilities to a static CVA height axis in `types.ts`: `viewport` retains `min-h-[var(--section-min-height)] pt-[calc(var(--nav-height)+var(--space-8))]`; `content` uses `min-h-0 pt-8`. The common `pb-8`, box sizing, flex/centering, isolation, register paint and wrapper recipes stay unchanged. Compose via existing `cn()` per part. The explicit reset wins over the retained `.eg-section` floor and padding in the components layer; there is no reason to change legacy CSS or rely on class-string order. No internal scrolling or nav offset automation.
- Keep the same native `section.eg-section` (passive, no Radix needed), optional `div.eg-section__wrap`, host naming/ID/`data-zone`, protected native inputs, placement-only merge and tab order. `register` stays independent (`pro` by default; same five values and reduced-transparency behavior), `wrap` still defaults to `true`. The host controls anchor position, focus clearance, group edges and effects. No effect or register-token work, including #608/#612.
- **Separate registry gate before implementation:** obtain scoped `convention:section-height` approval of the proposed name and semantics in spec §3. No alias or exception. Record the exact receipt and append one usage for `SectionShellProps` in `types.ts` after source review. Refresh the two SectionShell source hashes against final formatted bytes; no changes to Footer or the historical `section-register`/`section-content-wrap` approvals. If this convention is not approved, stop rather than silently reuse another entry or encode height in a placement override.

## 2. Intended future edit surfaces

| Exact paths | Work |
| --- | --- |
| `packages/ui/src/templates/section-shell/types.ts`, `packages/ui/src/templates/section-shell/useSectionShell.ts` | Inline enum and static axis; explicit normalization and existing layout merge. Leave `SectionShell.tsx` and the existing named exports alone. |
| `packages/ui/src/templates/section-shell/SectionShell.test.tsx`, `packages/ui/src/templates/section-shell/SectionShell.stories.tsx` | Public render tests and `ViewportThenContent`: default full-height `flood` band, then a host-named natural-height `pro` archive. Include short/long content with a real focusable descendant and host anchors; keep `Default`, `FiveRegisters`, `WithoutWrap`, `LongContent` and `HostFixedBar` as parity controls. |
| `packages/ui/src/lib/storybook-docgen.test.ts`, `packages/ui/src/lib/storybook-controls.test.ts`, `packages/ui/src/lib/storybook-css.test.ts` | Test extracted native/own metadata, central enhancer, four own props, ordered enum, documented default and no injected arg. Verify preview CSS emission separately. |
| `docs/components/section-shell/v0.2/prop-naming-approval.json` (new), `skills/_shared/prop-naming.json`, `scripts/prop-naming.test.mjs`, `docs/prop-naming.md` | Record the separate receipt and scoped usage/hashes after approval; pin the new convention separately from the v0.1 approval; regenerate the view. |
| `scripts/package-exports.test.mjs`, `scripts/package-consumption.test.mjs`, `scripts/design-system-artifact.test.mjs` | Assert published height types, SSR/native surface, actual CSS emission and artifact axis/usage. Add representative default and opt-in cases without removing parity fixtures. |
| `scripts/catalog_data.py`, `docs/CATALOGO.md`, `docs/catalog.json` | Update only the SectionShell usage note: default viewport, `content` removes the floor and nav reserve; same templates, wraps and registers. Regenerate both outputs. |
| `packages/system/design-system.json`, `packages/system/system.md`, `packages/mcp/README.md` | Regenerate and verify the data/reference and refresh MCP examples. |
| `packages/ui/CHANGELOG.md`, `packages/system/CHANGELOG.md`, `docs/components/section-shell/v0.2/implementation-evidence.md` (new) | Record the optional mode and artifact under `Unreleased` and actual test, browser and owner results separately. |

Keep the six roles (`types.ts`, `useSectionShell.ts`, `SectionShell.tsx`, test, story and `index.ts`). No stylesheet or extra module; `packages/ui/src/index.ts`, `packages/ui/src/styles/legacy/bundle.css`, tokens, packages/dependencies and public composition stay unchanged.

## 3. Test-first acceptance

Use the public SectionShell component, DOM names and visible behavior; tests are not source-CVA snapshots. Record the intended failure for each changed clause; preserved behavior gets a green baseline. Use a real no-compiler browser fixture from built/packed tokens and UI CSS with legacy enabled for geometry and focus.

| Spec acceptance | RED / preservation | GREEN |
| --- | --- | --- |
| SS2-01 | Baseline against the pre-implementation build: pin omitted height (DOM/computed style), long content, native attributes and first sibling. Add explicit/invalid height no-leak checks; treat any already passing default behavior as preservation. | Omitted, explicit `viewport` and invalid values give equal layout under the same conditions, including `--section-min-height`, nav plus section top padding, same marker/landmark and document flow, no `height` attr. Both heights of the test viewport keep the default minimum and let the section grow above it. The first sibling remains identical when the second opts in. |
| SS2-02 | Render short and long named sibling sections, with `height="content"` only on the second; assert computed min-height 0, padding/growth and no scroll container. On base, short content still reserves a viewport and nav padding. Emitted-CSS checks must include the explicit reset under utilities (pre-existing generic utilities alone are not sufficient evidence). | At narrow and wide widths, short content yields content plus resolved `--space-8` top/bottom, the same page gutter/measure, no remaining viewport floor, and no internal scroller with long content. Compare default `flood` then compact `pro`, with a real fixed bar and unchanged first-section dimensions. |
| SS2-03 | Preserve both wrap values and all five registers at baseline; add interaction/computed checks for the new content mode. Do not manufacture failures for unchanged naming and ordering. | Both heights preserve named native sections, host `id`/`data-zone` and descendant tab order; wrap/no-wrap semantics and all five paint recipes match baseline, including `grafito` with reduced transparency. Verify host scroll offsets/anchor navigation and focused controls stay visible below the supplied fixed bar. |
| SS2-04 | The packed type usage and real docgen row for `height` are absent on base. Preserve native/protected rows and export inventory. | Positive public types for both literals and omission, negative for arbitrary strings/numbers; supported native props unchanged. Installed extraction/enhancer shows optional select in `viewport`, `content` order, `viewport` in Docs default column, no fake initial arg and zero diagnostics. Match published metadata and packed React 18.3.1 and 19.3.0. |

**GREEN order:** implement the axis, normalize in the hook and pass the same focused tests; then story/metadata, emitted and packed CSS, registry and generated outputs. Preserve existing render tests plus a before/after default fixture with both wraps and all registers. Diff root and wrapper structure by public markers; only content height may alter computed vertical size/padding. If legacy wins in the compiled output, fix the static utility emission within scope, not by rewriting legacy selectors. If that cannot work, stop for a bounded amendment rather than adding a CSS override or token.

## 4. Verification and owner gate

Future commands only; approve execution, packaging/installs, local server/browser separately. From repository root:

```text
pnpm exec vitest run packages/ui/src/templates/section-shell/SectionShell.test.tsx packages/ui/src/lib/storybook-docgen.test.ts packages/ui/src/lib/storybook-controls.test.ts packages/ui/src/lib/storybook-css.test.ts --maxWorkers=2 --no-cache --configLoader runner
pnpm props:docs
pnpm props:check
pnpm test:props
PYTHONDONTWRITEBYTECODE=1 python3 scripts/build_catalog.py
pnpm artifact --write
pnpm system:docs
pnpm mcp:readme
pnpm artifact --check
pnpm system:check
pnpm test:artifact
pnpm test:system
pnpm test:mcp
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm test:package-exports
EGDEV_CONSUMER_OFFLINE=1 pnpm test:package-consumption
pnpm storybook-build
git diff --check
```

Use the focused tests for RED and GREEN; build before using package export checks for emitted CSS and repeat `pnpm artifact --check` after building. Pin the branch/version and pack provenance; check static viewport/content/gutter utilities on the emitted UI CSS without Tailwind in the consumer and confirm retained layer order. Record all unsupported cache/browser coverage as pending, not substituted by jsdom.

**Owner verification before the PR:** In `Templates/SectionShell` compare `ViewportThenContent` with `Default`, `WithoutWrap`, `FiveRegisters` and `HostFixedBar`; toggle `height` on the following section and verify the actual select and untouched first sibling. Stories use autodocs, typed `Meta`/`StoryObj`, required/example args only, no `play` or manual `argTypes`. Repeat the join/focus/anchor comparison in the packed fixture. VIS-01 requires agreeing on the Live source/revision, small/long contents, narrow/wide viewport and two heights, browser/version/DPR, loaded fonts, theme, motion/transparency and join crop; the historical shortened register board is not a comparator. Capture and exact hash adoption are separately authorized; visual conformity is **Not evaluated**.

## 5. Risks, order and slices

- **High-risk item 3 — public layout prop and shared registry receipts:** new opt-in must not shift any default consumer or rewrite prior approvals. **Item 6 — cascade/focus geometry:** min-height and padding must win over legacy in the shipped CSS; real focused/anchored descendants must clear the host bar. Parent arranges independent verification of these risks before delivery.
- No functional dependency on #392, #394, #608/#612 or other VI plans. Coordinate shared registry, catalog, controls and package/system evidence with #619 and #622; regenerate after integration rather than hand-merging. T6b plan, separate convention decision, and pack/browser/visual permissions remain distinct.
- Planned commit slices: `feat(ui): add the SectionShell content-height option` (~265 authored lines for component, focused cases, story/metadata and registry/receipt); `test(distribution): verify packed SectionShell sizing` (~145 for packed fixtures, artifact/catalog pins, changelogs and evidence). **Estimate: ~410 authored lines**, generated outputs separate. Keep source and registry hashes in the same slice; no failing RED commit, version bump, release or other Git action in this draft.
