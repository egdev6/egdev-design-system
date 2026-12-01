# Countdown v0.4 — One footer action implementation plan (#622)

Status: Approved by the owner on 2026-11-30 together with the new prop names it proposes (odd/tasks/website-backlog-v2.md, L9).

**Authority:** [Countdown v0.4](spec.md), option A (single bounded `actions` slot), approved in [Website backlog v2, L7](../../../../odd/tasks/website-backlog-v2.md#log). Snapshot `cc4477d`, spec payload SHA-256 `f97cbb4a4c9f5030a1cfa6f15a2d6fd2d1d2ed49e51480a36f0dc4428f81c825`. Preserve the approved v0.2 clock and v0.3 mapping. VIS-01 hash pending. T6a/S4–S5, independent Milestone VI (S2). No tests, build, pack or visual checks have run for this draft.

## 1. Design and gates

- Add only `actions?: ReactElement | null` to `CountdownProps`. It accepts one host-owned named Button or Link. Consume it with the existing render derivation (`isValidElement`), not a subtree validator, and do not forward `actions` as a native attr. Omitted/null/out-of-type non-element takes the exact old path, including root timer, prop protection, order and classes. Do not add a default, multi-action region, semantic footer, second time input, new part API, interaction engine, scheduled mode or product copy.
- Opt-in: keep root ID, `className` placement, approved native attrs, stable `eg-countdown` marker and `data-state` on the neutral outer div. Use the same derived timer name, quiet `aria-live="off"` and deduplicated `aria-describedby` on the inner `div[role="timer"]`. Label, digit units and current status stay inside it. The sibling neutral row is action then the **same** single native `<time>` if valid, referenced from the timer via its existing ID. With an invalid deadline retain unavailable text and the action, but omit digits, time and its description ID. No new focus stops beyond the action, no announcements, no custom keyboard/focus or event handlers. Consumer owns focus/name, touch target and contrast. No Radix primitive needed for the passive timer.
- Keep the footer subtree stable for a supplied action across ticks, expiration and valid/invalid/deadline updates. The hook owns typed props, slot detection, ARIA and classes; JSX branches for the two shapes without changing clock sampling, strict-mode behavior, deadline validation, UTC formatting, `useId()` allocations, or `onExpire` latching. Keep exact default SSR/hydration behavior, including initializing before reading the clock. Size `md`/`sm` and tone `inherit`/`canvas` keep existing defaults and paint.
- Add static CVA to `types.ts` for footer layout. Use existing spacing tokens (reuse the date's top separation on the row in opt-in mode), per-part `cn()`, flex wrapping with logical start/end alignment and a shrinkable date that can wrap long text. Remove the date's own top margin only for the opt-in branch, not its type or ink. Keep action first in DOM/visual order, alone at inline start when time is absent, with no fixed width, inline geometry or new paint. No changes to `LiveBandField`, Button or Link.
- Reuse approved `trailing-actions` → `actions` without changing the convention, receipt, aliases or unrelated usages. Record the scoped `CountdownProps` usage as `ReactElement | null`, restricted to one action. Refresh all ten existing revisions pointing to final formatted `types.ts`. This is a reviewed usage, not a new naming decision. Add English JSDoc with `@control false` and `@controlReason` pointing to `WithFooterAction` (non-serializable element); absent has no fixed `@default`.

## 2. Intended future edit surfaces

| Exact paths | Work |
| --- | --- |
| `packages/ui/src/atoms/countdown/types.ts`, `packages/ui/src/atoms/countdown/useCountdown.ts`, `packages/ui/src/atoms/countdown/Countdown.tsx` | Prop and static opt-in row/date recipes; derive protected roots, timer props and footer without altering the clock or default tree. |
| `packages/ui/src/atoms/countdown/Countdown.test.tsx`, `packages/ui/src/atoms/countdown/Countdown.stories.tsx` | Public acceptance matrix and `WithFooterAction` on an existing flood-token host, with a long date at narrow width. Keep `Default`, `Expired`, `InvalidDeadline` and `WithExpiration` as preservation/comparison stories. |
| `packages/ui/src/lib/storybook-docgen.test.ts`, `packages/ui/src/lib/storybook-controls.test.ts`, `packages/ui/src/lib/storybook-css.test.ts` | Assert the new optional row (10 → 11 own props), no editor/injected arg, story inventory, unchanged native/required rows, no diagnostics, and preview utility emission. |
| `skills/_shared/prop-naming.json`, `scripts/prop-naming.test.mjs`, `docs/prop-naming.md` | Append one approved-convention usage, refresh hashes and protect historical receipt snapshots with an exact new usage pin; regenerate the view. No new convention approval artifact. |
| `scripts/package-exports.test.mjs`, `scripts/package-consumption.test.mjs`, `scripts/design-system-artifact.test.mjs` | Add positive/negative packed types, SSR and client cases, emitted layout checks and artifact assertions for the new prop/recipe/usage. |
| `scripts/catalog_data.py`, `docs/CATALOGO.md`, `docs/catalog.json` | Update Countdown's existing atom note for the optional single action beside the owned time; preserve passive timer and classification. Regenerate both outputs, no manual edits. |
| `packages/system/design-system.json`, `packages/system/system.md`, `packages/mcp/README.md` | Regenerate artifact, system reference and affected generated MCP examples; check scope and size. |
| `packages/ui/CHANGELOG.md`, `packages/system/CHANGELOG.md`, `docs/components/countdown/v0.4/implementation-evidence.md` (new) | Add optional composition/data `Unreleased` notes; record test, browser and owner evidence. No version bump here. |

Keep the six roles, including `packages/ui/src/atoms/countdown/index.ts`, and the `packages/ui/src/index.ts` exports. **No stylesheet** or extra internal module, no global/legacy CSS, consumer edits, registry migration, new tokens or dependencies. If the action needs broader coordination or changes to the atom classification, stop; this approval is only for the bounded slot.

## 3. Test-first acceptance

Use public Countdown, Button/Link and native DOM/names, not an internal scheduler mock or a full class-string snapshot. Use fake clock and controlled mount/hydration, preserving the existing SSR/client suite; use real browser/native packed CSS for focus, overflow and row geometry. Record intended baseline assertion failures and keep tests that assert unchanged behavior green.

| Spec acceptance | RED / preservation | GREEN |
| --- | --- | --- |
| CD4-01 | Compare base SSR/client default DOM with omitted/null/non-element inputs. Treat already passing no-slot assertions as preservation; a runtime `actions` prop leaking as an attribute is a failure, not a supported behavior. | Identical root timer, label/digits/time/status order, deadline formatting, size/tone and native-protection behavior without a rendered slot; no new wrappers, attrs, warnings or second date. Include invalid-deadline/no-slot and blank-date fallback. |
| CD4-02 | With the approved public element require a footer after the readout, action then the single time; base renders no action/row. Add packed geometry assertions before changing production. | The one owned `<time>` retains exact `dateTime`, supplied localization or blank-text UTC ISO fallback. Wide LTR host has action left and date right; narrow host wraps in action-then-date order, with no date clipping/overflow or fixed widths. Check normal and long date with the actual CSS. |
| CD4-03 | Require action presence, date/status description references and stable focus in fake-clock sequences; the action check fails on base. Preserve the existing expiration and deadline-change tests. | Assert same date ID across initializing, running and expired for a valid instance, deduped consumer/status/time refs, no stale date ID on invalid input, exact unavailable/expired text, and one `onExpire` per valid episode (none for invalid). Keep action mounted/focused through ticks and deadline/state changes, including valid→invalid→valid, and keep valid/invalid SSR and delayed hydration deterministic with no clock read on the server. |
| CD4-04 | Render public named Button and Link cases. Requiring a named, operable action outside the timer, with unchanged quiet timer semantics, fails on base for action presence. | One `role="timer"` with its visible label, `aria-live="off"` and resolved descriptions (excluding action); no extra ARIA on the outer layout or action. Assert kept outer ID/native attrs and protection on both branches, only one new Tab stop, and native Enter/appropriate Button activation. Check real focus ring and host contrast on flood. |
| CD4-05 | The optional typed slot and its real docgen/Controls row do not exist on base; retain all existing type/required/default/native/export pins. | Public clients accept omitted/null/one element and reject non-element values; docgen documents optional slot with no default and installed Controls show row/no live editor, zero diagnostics. Packed React 18.3.1/19.3.0 work with scanned static CSS and no consumer compiler; existing heading/label/timer surface and prop usage metadata remain intact. |

**GREEN order:** types/CVA, hook and JSX, then focused regression and SSR/hydration before stories. Compare no-slot SSR/client structures and emitted paint against base; preserve scheduler/validation/visibility/tone tests untouched except adding opt-in coverage. Add metadata, CSS/package fixtures and registry usage (hash the final type source); regenerate registry reference, catalog and artifacts. Stop if default DOM/ARIA or timing changes, if the new tree remounts a stable caller action, or if an existing token recipe cannot meet the opt-in row.

## 4. Verification and owner gate

Future commands only, after applicable plan and tool/pack/install/browser authorization. From repository root:

```text
pnpm exec vitest run packages/ui/src/atoms/countdown/Countdown.test.tsx packages/ui/src/lib/storybook-docgen.test.ts packages/ui/src/lib/storybook-controls.test.ts packages/ui/src/lib/storybook-css.test.ts --maxWorkers=2 --no-cache --configLoader runner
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

Run focused RED/GREEN first; the package tests take a built candidate. Recheck artifact freshness after build. In native fixtures use verified tokens/UI tarballs from one set, render SSR + hydrate, inspect actual style and identity on state changes, then test keyboard/contrast in a real browser. Use fake clock evidence for notifications, not wall-time screenshots. If the packed matrix is unavailable, record it as pending rather than claiming compatibility from types.

**Owner verification before the PR:** in `Atoms/Countdown` compare `WithFooterAction` with `Default`, `Expired`, `InvalidDeadline` and `WithExpiration`, inspect the actual Docs row without an editor, and repeat wide/narrow flood, quiet timer and focus checks in the installed fixture. Typed `Meta`/`StoryObj`, `autodocs` and required/example args only; no manual `argTypes` or `play`. For VIS-01 separately authorize source/revision, fixed clock, date copy, browser/version, viewport/DPR, theme/fonts/preferences and crop, then record observed hash and seek adoption if appropriate. Historical v0.3 captures is not approval of the new row; visual conformity is **Not evaluated**.

## 5. Risks, order and slices

- **High-risk item 3 — public timer semantics and compatibility:** the opt-in wrapper moves ARIA, not state or root ownership; regression can expose duplicate date, lose focus or change the default markup. **Item 6 — hydration/timing and browser layout:** deterministic clock tests plus packed/browser evidence; require independent verification of both risks before delivery. No release build machinery changes.
- No dependency on #607, #621, #392 or #608/#612. Optional composition with the archive/flood plans is not a prerequisite. Coordinate the shared registry, Storybook pins, catalog, package tests and generated system data with #619/#621; regenerate from integrated sources. T6b and separate pack/browser/visual permissions still apply; the existing convention needs no new approval.
- Planned commit slices: `feat(ui): compose one Countdown footer action` (~365 authored lines for production, focused behavior/story/metadata tests and usage); `test(distribution): verify the packed Countdown action row` (~170 for package/system checks, catalog, changelogs and evidence). **Estimate: ~535 authored lines**, generated output separate; no failing RED commit. No code, capture, release or Git action is authorized by this draft.
