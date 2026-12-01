# Field v0.5 — implementation plan for scoped row typography

- **Status:** Approved 2026-12-01 (owner, in session: "si"). The 3.2px end-clearance note in the Switch spec table is informative; the utility classes are normative.
- **Contract authority:** [Approved Field v0.5 row scale amendment](row-scale-amendment.md), `contentSHA256: 2999d6d716f7dd38f5eeb0b32ec96d6a7e127b6925845f23d1d9b52f80952855`. Verified from the unique `## 1. Purpose and scope` line through EOF, including the final LF. The digest identifies the payload, not the approval.
- **Approval and recovery:** The amendment records the owner's 2026-12-01 approval ("si") of D1–D2, including the six exact token values and reuse of the [#411](https://github.com/egdev6/egdev-design-system/issues/411) scoping clause. Field's canonical issue is [#84](https://github.com/egdev6/egdev-design-system/issues/84); [#668](https://github.com/egdev6/egdev-design-system/issues/668) is the consumer request. Latest published amendment comment: Pending. Plan approval is separate.
- **Visual authority:** VIS-01 (scoped row-scale Switch row) remains Pending. The [v0.4 captures](../v0.4/implementation.md#captures) are historical implementation evidence, not expected-design references for v0.5. Visual conformity: **Not evaluated**.
- **Preparation baseline:** `feat/quorb-settings-controls` at `a2af93f2695714a9447e531aca2da03784fa0a2e`, with the two approved amendments uncommitted. No implementation, tests, generators, builds, browser checks or packed installs ran. All implementation checks are Pending.

## 1. Scope and gates

Reuse the existing Field molecule (`eg-field` → Label, optional FieldMessage, one slotted control). `choice-trailing` already puts text first and exposes bounded consumer typography; the current scale lacks the two approved sizes. A new Field variant or raw replacement control would duplicate API or discard native label/description/disabled wiring. Keep `layout` defaulting to `stacked`; Field owns relationships, Radix Label/Slot and the supplied Switch retain native naming and interaction, and Field adds no Material paint. All states, focus, wrapping rules, public markers and legacy/canvas consumers stay unchanged. There is no dependency change.

**Unit 1** — proposed commit `feat(field): add opt-in row typography tokens`. Estimate **200–305 authored changed lines**: tokens/JSDoc/story 40–65, focused/metadata/contract tests 75–110, packed fixture and browser probe 65–100, registry and changelogs 20–30. Count generated diffs separately. Keep the token definitions, checks and documentation with Field, not in a third unit. This unit uses the implicit default Switch and does not depend on [Unit 2: Switch v0.2](../../switch/v0.2/implementation-plan.md). Verify before the Switch unit extends shared fixtures and regenerates shared outputs. If the estimate is exceeded, seek a revised budget rather than dropping checks.

**Risk:** Item 3 — published `@egdev/tokens/theme.css` and native CSS are shared consumer contracts. The addition is opt-in and must not change any existing token value, scope or default Field rendering. Preserve the byte/digest and native parity guards, and require independent built-CSS and scoped consumer verification.

Stop for owner approval of this plan. The table proposes future edit surfaces; it does not authorize implementation, generated/build output, browser/server access, isolated packed installs, staging or publication.

## 2. Proposed future edit surfaces

| Step | Path | Bounded purpose |
| --- | --- | --- |
| 1 — RED / baseline | `packages/tokens/tests/token-contract.test.mjs` | Pin the six exact default-scope names/values in source and compiled CSS, once per token per default inventory. Move the static count 231 → 237 and source/native totals 314 → 320; keep 16 inline aliases, 67 root declarations, 68 alias references, Pulso scopes and the 168-value immutable fixture. In the origin/main byte guard, remove only the six exactly checked declaration lines in addition to the already-excluded Pulso blocks; retain both historical SHA-256 expectations. Do not copy new baseline hashes or broadly normalize the CSS. |
| 1 — RED / baseline | `packages/ui/src/molecules/field/Field.test.tsx` | Add the AC-03 public-render pin from the unmodified baseline: unscoped stacked and choice layouts, including the trailing Switch with a hint. Preserve existing tests and assert the typography/placement tokens, native relationships and no applied row-scale classes. |
| 1 — RED / baseline | `scripts/package-consumption.test.mjs` | Raise the packed native variable count to 320 and extend `partialTypography` with the two exact three-field steps (no tracking companion). Add `text-row-label` and `text-row-description` to the test-only `tailwindClasses` fixture and verify emitted size, leading and weight variable references. Add a scoped/unscoped Field pair outside `App` in the existing native Vite fixture and a bounded Chromium computed-style check using the NavList `withBuiltDocs` / `withPilotBrowser` pattern (§6). Keep the existing default Field fixtures. |
| 1 — RED / baseline | `scripts/design-system-artifact.test.mjs` | Assert the exact six default token rows and 320 total. In the default-facts digest assertion, remove only the six separately pinned rows and retain the existing digest of the 314 sorted rows. Keep `tokenScopes`, Field props and `classNameAllows` unchanged; no schema or generator additions. |
| 1 — RED / baseline | `packages/ui/src/lib/storybook-docgen.test.ts` | Extend the existing Field fixture with the scoped story and the bounded `FieldProps` JSDoc clause. Keep the real parser's nine own props, current defaults and native rows. Run `packages/ui/src/lib/storybook-controls.test.ts` unchanged for registered Controls and zero owned diagnostics. |
| 2 — GREEN | `packages/tokens/src/theme.css` → `packages/tokens/dist/tokens.css` | Add exactly §3's six declarations near the navigation steps in `@theme static`. `pnpm tokens` compiles `src/native.css` into the native artifact exported as `@egdev/tokens/tokens.css`; do not hand-edit or stage the dist file. The published `@egdev/tokens/theme.css` export is the authored source. |
| 2 — GREEN | `packages/ui/src/molecules/field/types.ts` | Amend the #411 `FieldProps` JSDoc to name the sanctioned row tokens for their respective text roots. Retain the `choice-trailing`-only boundary, cascade guidance, `@classNameAllows`, all existing prop declarations, defaults and CVA text. Do not edit `docs/components/field/v0.4/choice-trailing-amendment.md`. |
| 3 — example | `packages/ui/src/molecules/field/Field.stories.tsx` | Add `TrailingRowScale` with a default Switch, long label and hint, and constrained LTR and RTL hosts. Follow `TrailingScopedTypography` (the #411 precedent): a story-local decorator `<style>` defines a demo-only `settings-row` class on the Field, not global/production CSS. Preserve the existing `TrailingScopedTypography`, `TrailingSwitch` and `WithInput` examples and args. Use typed autodocs and English JSDoc; no manual `argTypes` or `play`. |
| 4 — projections | `skills/_shared/prop-naming.json` → `docs/prop-naming.md` | Refresh only the eight Field source revisions (§4). Regenerate with `pnpm props:docs`. The existing Field binding test in `scripts/prop-naming.test.mjs` already pins this inventory and freshness; leave it unchanged. |
| 4 — projections | `packages/system/design-system.json`, `packages/system/system.md`, `packages/mcp/README.md` | Regenerate via the existing artifact, system and MCP example commands. Publish the exact default tokens, not Pulso overrides or new component props. Review affected projections only; no MCP runtime/schema change. No catalog edit is needed: the existing Field row already describes this layout and no Field API changes. |
| 4 — documentation | `packages/ui/CHANGELOG.md`, `packages/tokens/CHANGELOG.md`, `packages/system/CHANGELOG.md` | English Unreleased entries citing `(#668)`: UI documents the scoped opt-in with unchanged defaults; tokens documents the two steps and their companions in both CSS exports; system documents the token inventory/reference addition. No version bump. |

The six existing roles remain: `packages/ui/src/molecules/field/types.ts` (JSDoc only), `packages/ui/src/molecules/field/useField.ts` (derivation, unchanged), `packages/ui/src/molecules/field/Field.tsx` (composition, unchanged), `packages/ui/src/molecules/field/Field.test.tsx`, `packages/ui/src/molecules/field/Field.stories.tsx`, and `packages/ui/src/molecules/field/index.ts` (exports, unchanged). `packages/ui/src/index.ts` and `packages/ui/src/styles/legacy/bundle.css` stay unchanged. **No stylesheet.** The story-local style models the consumer surface; it is not shipped with Field.

## 3. Proposed recipe and invariants

| Text root | Size | Line height | Weight |
| --- | --- | --- | --- |
| `.eg-label` | `--text-row-label: 15px` | `--text-row-label--line-height: 1.35` | `--text-row-label--font-weight: 500` |
| `.eg-field-message` | `--text-row-description: 13px` | `--text-row-description--line-height: 1.45` | `--text-row-description--font-weight: 400` |

- Use `.settings-row.eg-field .eg-label` and `.settings-row.eg-field .eg-field-message` in the example and the app-side fixture. Set only `font-size`, `line-height` and `font-weight` through the respective variables. Keep family/tracking and all colors unchanged. There is no new tracking token, scope/register, Field prop or density variant, and no selector for the control or any other part.
- The new `text-row-label` and `text-row-description` utilities are available to Tailwind consumers; neither is applied to Field's defaults. `text-label-default` and the existing label/message weights stay. Scope comes from the caller's root class; CSS layer and specificity, not `cn()` or JS class order, determine precedence. Do not add a stylesheet, `!important`, inline appearance or a scanner change.
- Longer copy can wrap under the existing v0.4 rules. The inline-end control remains on the label row without being resized by typography; no entire-row click, new focus stop, live region, or AT/contrast claim follows from the scope.

## 4. Prop-naming usage evidence

No own prop is new or changed. The [registry](../../../../skills/_shared/prop-naming.json) and its [generated view](../../../prop-naming.md) nevertheless track whole-file byte hashes. Re-review `FieldProps` after the JSDoc edit and use `sha256:<post-edit whole-file digest>` for all eight existing bindings from `packages/ui/src/molecules/field/types.ts`: `accessible-name`, `character-counter`, `field-error`, `field-guidance-tone`, `field-hint`, `label-layout`, `value-readout` and `visually-hidden-label`. Do not change their meanings, types, convention statuses, approvals, aliases, exceptions or historical receipts. `field-guidance-tone` remains proposed.

## 5. Test-first and verification matrix

1. **RED:** Write the token contract and projection expectations first. Build the unchanged tokens for the test and require failures on the missing six names/values and changed count, not on a missing `dist` file. Add the scoped fixture and docgen/story expectations before implementing them. Capture the AC-03 baseline from the existing public render before any recipe or token change; its pin should already pass. If running the browser probe in RED is authorized, use present scoped CSS referring to the absent variables and record the missing typography, not a harness failure.
2. **GREEN / PRESERVE:** Add only the six declarations and the JSDoc clause; rebuild tokens and rerun the focused checks. Add the story, finish the consumer evidence, then refresh naming and generated projections. Require existing tests and the permanent default pin to stay green. Do not generate baseline expectations from the candidate.

| ID | Planned evidence |
| --- | --- |
| AC-01 | Exact source/native values and counts, duplicate/alias/parity guards and packed native inventory; verify the two static Tailwind utilities in the Tailwind fixture without making them defaults. |
| AC-02 | Real browser on the locally built packed consumer with shipped CSS and no Tailwind compiler. Verify computed size, weight and line-height on both scoped roots; compare the unscoped sibling and check the Switch track and thumb are unchanged at the same state and direction. See §6. |
| AC-03 | Public-render pin for unscoped layouts and the existing default/trailing stories. Keep the label/description wiring, layout and typography tokens and compare unscoped computed typography/geometry with the pre-change baseline. |
| AC-04 | `TrailingRowScale` shows a named Switch with long text and RTL without changing the existing scoping example. Inspect wrap, logical placement and click/focus in Storybook; VIS-01 capture is a later gate. |
| AC-05 | **Post-release only:** under separate authorization and #668, check Quorb's `src/theme/theme.css:286–287` no longer has the two raw `font-size` rules and the installed release uses the scoped token declarations. Recheck AC-02 against that actual consumer; the local built consumer is not Quorb migration evidence. |

### Planned commands from the repository root

Run one at a time after the relevant authorization. Start with the focused Field and token checks; rerun the token build/test pair in RED and GREEN. `pnpm test:tokens` is the equivalent combined gate. Log exit codes, test counts and failures. Recheck JSON and Markdown after `pnpm build`, which regenerates the JSON. Review only intended generator diffs and retain the 768 KiB artifact budget.

```sh
pnpm exec vitest run packages/ui/src/molecules/field/Field.test.tsx --maxWorkers=2 --no-cache --configLoader runner
pnpm tokens
pnpm --filter @egdev/tokens run test
pnpm exec vitest run packages/ui/src/lib/storybook-docgen.test.ts packages/ui/src/lib/storybook-controls.test.ts packages/ui/src/lib/storybook-css.test.ts --maxWorkers=2 --no-cache --configLoader runner
pnpm typecheck
sha256sum packages/ui/src/molecules/field/types.ts
pnpm props:docs
pnpm props:check
pnpm test:props
pnpm artifact --write
pnpm system:docs
pnpm artifact --check
pnpm system:check
pnpm test:artifact
pnpm test:system
pnpm lint
pnpm test
pnpm build
pnpm artifact --check
pnpm system:check
pnpm test:package-exports
pnpm test:package-consumption
pnpm mcp:readme
node scripts/mcp-readme-examples.mjs --check
pnpm test:mcp
pnpm storybook-build
```

The packed harness installs into a fresh temp fixture/store for React 18.3.1 and 19.3.0. Authorize the install and any required network access explicitly; if only offline execution is authorized, use `EGDEV_CONSUMER_OFFLINE=1 pnpm test:package-consumption` and report missing inputs rather than falling back online. A skipped Chrome probe is not AC-02 evidence.

## 6. Browser and exclusions

Use the existing built native Vite page in `scripts/package-consumption.test.mjs` and the read-only browser helpers in `scripts/lib/pilot-browser.mjs`. It imports installed `@egdev/tokens/tokens.css` and `@egdev/ui/styles.css`; define the scoped rules in the consumer fixture only. In Grafito, wait for the fixture and fonts, then compare the same named rows at each direction and state. Expect 15px / 20.25px / 500 on the label and 13px / 18.85px / 400 on the message (size / resolved leading / weight, allowing for browser rounding). Compare the unscoped label/message with v0.4 and compare track/thumb typography, dimensions, inset/travel and paint across the scoped and unscoped rows; a row can become taller without resizing its control. Verify both controls keep the label and hint relationships. Keep the existing Pulso fixture checks intact.

On separately authorized local Storybook (`pnpm storybook`, `127.0.0.1:6006`), inspect `molecules-field--trailing-row-scale` beside `--trailing-switch` and `--with-input`. Check a narrow host with long and unbroken copy in both directions, no overlap, label activation and focus. Record viewport, DPR, browser/version, source, theme, actual fonts and preferences. Build/HTML smoke, jsdom and computed styles are not expected-design or AT evidence.

**Out of scope:** Quorb edits/migration, release/version changes, actual-consumer AC-05 and AC-02 recheck until post-release, VIS-01 capture/adoption, changes to any approved spec (including the v0.4 amendment), other token values, Field or Switch behavior/geometry, new public props, legacy/canvas styling, issue edits or publication.

**Stop here:** Ask the owner to approve or return this implementation plan. D1–D2 are resolved; do not execute from this proposal.
