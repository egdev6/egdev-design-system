# LiveBand v0.2 — LiveBandVod implementation plan

Status: Approved by the owner on 2026-11-30 (spec and implementation plan, odd/tasks/website-backlog-v2.md, L14).

- **Target:** [#620](https://github.com/egdev6/egdev-design-system/issues/620), [v0.2 draft spec](spec.md). `specContentSHA256: a1ed56e9ec2c5264609f776487d812e613a5dc5c471e512294787814db9d5255`; spec and plan approvals and VIS hashes pending. This is a conditional plan for the recommended managed-media option.
- **Plan identity:** `contentSHA256: 6842f16b996bd9d08f90a0c6688d8388b59e90f3c6ebcad046916fcf29581f48`. SHA-256 of UTF-8 from the exact `## 1. Authority and gates` heading through EOF, LF line endings and final LF.

## 1. Authority and gates

1. Recover the owner-approved cataloging, exact v0.2 spec, recipe/placement and visual evidence disposition. Resolve separate naming approval of `recording-thumbnail` / `recording-duration-text`, then request independent approval of this plan and exact paths. The v0.1 plan did not approve managed media or these props.
2. Implement only `LiveBandVod`. This issue does not depend on #617 or #618. Pin #608 and #612 revisions for the combined Pulso verification; independent baseline/standalone checks remain necessary.
3. **No stylesheet**, new tokens or dependencies. Stop before adding a second interactive node, altering other LiveBand parts, changing PhotoFrame or Icon, or using legacy media selectors to make this work. Record any unachievable ratio/collision/contrast gate. No capture, external write or code is authorized by this draft.

## 2. Intended future edit surfaces

| Surface | Change |
| --- | --- |
| `packages/ui/src/organisms/live-band/{types.ts,useLiveBand.ts,LiveBand.tsx}` | Optional managed inputs, typed per-part properties and local part CVAs, PhotoFrame/Icon and duration JSX within the native link only. `index.ts` and public barrel unchanged. |
| `packages/ui/src/organisms/live-band/{LiveBand.test.tsx,LiveBand.stories.tsx,LiveBandVod.stories.tsx}` | Behavior/preservation tests, existing organism composition plus standalone VOD Docs/Controls using the public part; the last file is a story entry only. |
| `packages/ui/src/lib/{storybook-docgen,storybook-controls,storybook-css}.test.ts` | Parser/actual story enhancer regressions and emitted CSS. No preview, adapter or config changes. |
| `scripts/{package-exports,package-consumption,design-system-artifact,prop-naming}.test.mjs` | Packed old/new consumer and type checks; confirm additive artifact facts and name revisions. |
| Parent integration | `skills/_shared/prop-naming.json`, approved naming receipt and generated view, `scripts/catalog_data.py` and generated catalog, generated `packages/system/{design-system.json,system.md}`, affected changelogs and v0.2 evidence. Authorize exact integration paths with plan approval; serialize writes. |

Untouched: PhotoFrame/Icon, all unrelated LiveBand parts and breakpoints, legacy CSS, tokens, manifests/export inventory, archive playback/data and website source.

## 3. Implementation and test-first sequence

1. **Prop-driven media (LV-01/02).** RED: exercise the public VOD anchor with valid thumbnail and duration, either alone, both absent, blank/invalid input, informative alt and decorative alt. Assert native visible name/order, unchanged `href` and attributes, no own prop leakage, no extra control or duplicate duration. GREEN: destructure the opt-in props before the existing `passive()` filtering and use that function unchanged for native attributes. Validate only the fields described in the spec; no network/URL parsing or invented data. Preserve previous children-only branch with no extra wrapper. Compose default PhotoFrame at `16 / 9` and an unlabelled filled play Icon; size the media plate and duration through solid `surfaceVariants` and local CVA. Supply trimmed plain text, never a live value.
2. **Media edges, reflow and failed image (LV-03/04).** RED: use emitted CSS and a constrained width/long-duration case to prove the new media has reserved geometry, that focus is not clipped and play and duration remain distinct/readable; test loaded and failed/busy/bright media. GREEN: isolate the thumbnail and place the play plate across its center (not an event target). For duration start with an intersecting grid row at the upper logical edge using existing token spacing; limit the overlap to leave clear room around play, let excess text grow into an adjoining flow row, and retain PhotoFrame's independent 16:9 reservation. Keep duration's DOM association to media before the body and use its plain post-body flow fallback when media is absent. If supported narrow/zoom geometry cannot keep both marks readable without fixed text/live measurement, return for approval of the always-in-flow duration option. Keep media clipping on the inner frame; root focus stays outside it. Use existing focus tokens and a managed system-color outline for forced colors; no global or legacy edits.
3. **PRESERVE.** Public DOM and keyboard tests keep one VOD activation, ordered sibling links and no nested focusables; verify the children-only paint/forwarding, Field/Streams breakpoints, rows and archive are unchanged. Test managed native keyboard/pointer activation in a local fixture, not against a real recording URL; the play glyph gets no independent click or focus behavior. CSS truth is the shipped build and real browser, not all-class snapshots.

## 4. Documentation and integration

Keep required `href` and children; document `durationText` with `@control text` and `thumbnail` with `@control false` and a reason pointing to `WithRecordingPreview` (structured source/alt is not one supported editable control). No `@default` for absence. The existing organism story keeps its Field meta and shows the new composition; use `Meta<typeof LiveBandVod>` in the dedicated VOD entry for `Default` (children-only), `WithRecordingPreview` and `LongDuration`. Use English autodocs and `@storybook/react-vite` with no manual `argTypes`, optional default arg injection or `play`. Verify zero diagnostics, real docgen/inference and the duration text widget in browser; keep the thumbnail API row visible.

Record naming entries only with recoverable approvals scoped to `convention:recording-thumbnail` and `convention:recording-duration-text`, with matching hashes. Record usages with fresh reviewed `LiveBandVodProps` whole-file hashes; re-review all current usages from the same `types.ts`. No in-place widening of SelectTile's thumb or Toast's duration. Regenerate docs/catalog/artifact using existing tooling; note managed composition on LiveBand's existing row, not a separate new component. Pack/check actual CSS for PhotoFrame/Surface, archive regressions and additive prop facts; no package entry or peer change.

## 5. Planned validation and owner review

Future commands only, focused first in the approved implementation worktree:

~~~sh
pnpm exec vitest run packages/ui/src/organisms/live-band/LiveBand.test.tsx --maxWorkers=2 --no-cache --configLoader runner
pnpm exec vitest run packages/ui/src/lib/storybook-docgen.test.ts packages/ui/src/lib/storybook-controls.test.ts packages/ui/src/lib/storybook-css.test.ts --maxWorkers=2 --no-cache --configLoader runner
~~~

Then, as authorized: `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm props:check` / `pnpm test:props`, `pnpm props:docs`, `PYTHONDONTWRITEBYTECODE=1 python3 scripts/build_catalog.py`, `pnpm artifact --write` and `pnpm system:docs`, then `pnpm artifact --check`, `pnpm system:check`, `pnpm test:artifact`, `pnpm build`, `pnpm test:package-exports`, `pnpm test:package-consumption` and `pnpm storybook-build`. Verify React 18.3.1 and 19.3.0 client/SSR and emitted CSS with native tokens/UI styles, no consumer Tailwind compiler. Packed fixture installation/cache and preview/capture need specific approval; no network fallback is implied.

In browser check wide and narrow/archive reflow around the existing Streams boundary, RTL placement, keyboard order and link activation, bright and failed imagery, 200% zoom and localized text. Compare actual ≥4.5:1 duration, ≥3:1 required indicators/play shape, box geometry, legacy cascade, focus and prefs on matched Grafito/Pulso documents with settled fonts. Follow the [capture guide](../../../design/README.md) for separately authorized evidence. Owner Storybook verification precedes the per-issue PR; none of these observations has run.

## 6. Size and risks

Estimate **390–530 authored changed lines**: 70–100 component, 130–180 behavior and CSS checks, 105–150 stories/metadata/packed fixtures, 85–100 integration/evidence; generated outputs excluded. Suggested slices: VOD behavior and styling; stories and CSS/consumer proof; shared integration and owner review.

Risks: existing children may duplicate host-authored media if a consumer opts in without updating its content; very long duration can collide with the plate unless layout reflows; anchor names can repeat alt/title if caller inputs are redundant; focus could be clipped or legacy paint could win. Verify the new branch and the unchanged consumer route separately. No rollback by removing legacy support.
