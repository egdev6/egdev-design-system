# ArticleFeatureCover v0.3 — Decorative mark implementation plan (#619)

Status: Approved by the owner on 2026-11-30 together with the new prop names it proposes (odd/tasks/website-backlog-v2.md, L9).

**Authority:** [ArticleFeature v0.3](spec.md), paired generative mark only, approved in [Website backlog v2, L7](../../../../odd/tasks/website-backlog-v2.md#log). Snapshot `cc4477d`, spec payload SHA-256 `6b495bdeb3ebe5f32c0b09a38f4be6af17c382837da43201de4d12cdbb4426f8`. Preserve the v0.1 well/badge and approved v0.2 description. VIS-01 hash pending. T6a/S4–S5; independent Milestone VI (S2). All checks listed here are future work.

## 1. Design and gates

- Extend only `ArticleFeatureCoverProps` with optional `coverMark?: ReactElement | null`. It is one consumer-supplied, purely decorative, unfocusable element, not a nested link, media replacement, badge or new part API. No constant `@default`; English JSDoc uses `@control false` and a concrete `@controlReason` naming `GenerativeCoverWithMark` (composed React element cannot be edited as a serializable argument).
- Keep the existing single whole-card link (native or `@radix-ui/react-slot`), `AspectRatio` reservation at 2:1, `PhotoFrame ratio="auto"` media precedence, Surface well, independent brand Badge, content-derived naming and `description`. In the cover hook reuse the existing media and nonblank-word derivation; only accept `isValidElement(coverMark)` when the existing result is generative with a word. Missing/null/non-element, missing/blank word and media render no mark wrapper; no tree validation or new warnings. Preserve the existing development media/word/ratio warnings exactly and don't forward `coverMark` to the DOM.
- In JSX place the existing hidden word then the optional mark in an internal `span[aria-hidden="true"]`. No icon or SVG API, no `.eg-article-feature__mark` legacy class, no marker or `data-state` change. The mark's image name never contributes to the whole-card name. Existing foreground, Material paint, focus, reduced motion, aspect, badge placement and allowed `className` merge are unchanged.
- In `types.ts` use static token-backed CVA for the marked layout only; use per-part `cn()` in the hook. Keep the word's existing type/ink; allow its allotted inline space to shrink and clip, reserve space for the mark at inline end, and use an existing spacing-token gap. The mark adds no independent paint or movement. No change to unmarked spacing, no hard-coded art dimensions or halo. Reuse an unlinked public `<Logo variant="mark" size="lg" />` in the example, not built-in artwork. If the authorized fitting case requires new sizing tokens/paint, stop rather than add them.
- **Separate registry gate before implementation:** the component decision in L7 does not approve the new convention. Obtain exact `convention:decorative-cover-mark` approval for the spec §3 meaning/name (no alias/exception) and save the scoped receipt. Append the scoped `ArticleFeatureCoverProps` usage only after reviewing the final declaration; regenerate the reference and refresh all nine existing `source.revision` hashes pointing to that `types.ts` (both card and cover). Hash final formatted source bytes, not Git revisions. Do not change `decorative-cover-word` or the existing `cover-badge` scoped exception. Do not widen scope or substitute another prop if the convention approval is missing.

## 2. Intended future edit surfaces

| Exact paths | Work |
| --- | --- |
| `packages/ui/src/molecules/article-feature/types.ts`, `packages/ui/src/molecules/article-feature/useArticleFeature.ts`, `packages/ui/src/molecules/article-feature/ArticleFeature.tsx` | Add the prop and marked-only static CVA; derive layout and presence in the cover hook, render only the single optional hidden wrapper. No barrel edit. |
| `packages/ui/src/molecules/article-feature/ArticleFeature.test.tsx`, `packages/ui/src/molecules/article-feature/ArticleFeature.stories.tsx` | Public tests below; add `GenerativeCoverWithMark`. Retain `Default`, `GenerativeCover`, `MediaCover`, `AsChildLink` and the width/reduced-motion comparisons. |
| `packages/ui/src/lib/storybook-docgen.test.ts`, `packages/ui/src/lib/storybook-controls.test.ts`, `packages/ui/src/lib/storybook-css.test.ts` | Pin expansion of the cover from four to five own props, the new story and controls, zero diagnostics, and static utility emission. Card-owned rows and public barrel pins stay unchanged. |
| `docs/components/article-feature/v0.3/prop-naming-approval.json` (new), `skills/_shared/prop-naming.json`, `scripts/prop-naming.test.mjs`, `docs/prop-naming.md` | After the separate registry approval, record the recoverable receipt and approved convention/usage; extend exact usage/history and receipt pins without editing earlier approvals. Regenerate the view. |
| `scripts/package-exports.test.mjs`, `scripts/package-consumption.test.mjs`, `scripts/design-system-artifact.test.mjs` | Add public marked examples, type negatives and CSS/SSR assertions. Pin the cover prop, static recipes and registry mapping in the artifact. |
| `scripts/catalog_data.py`, `docs/CATALOGO.md`, `docs/catalog.json` | Amend only the ArticleFeature usage note: mark next to a nonblank word in the generative well, never in media. Regenerate; no taxonomy or actual composition/dependency changes. |
| `packages/system/design-system.json`, `packages/system/system.md`, `packages/mcp/README.md` | Regenerate the artifact and system reference; refresh affected MCP examples with the existing generator. Check schema and size budget. |
| `packages/ui/CHANGELOG.md`, `packages/system/CHANGELOG.md`, `docs/components/article-feature/v0.3/implementation-evidence.md` (new) | Record the new optional composition and shipped data under `Unreleased`; record observed comparisons, RED/GREEN and owner evidence. No version bump or release. |

The existing six file roles include `packages/ui/src/molecules/article-feature/index.ts` (keep it and `packages/ui/src/index.ts` unchanged). **No stylesheet** or new internal module. No Logo/PhotoFrame/Badge source change, no registry migration elsewhere, no CSS bundle, token, dependency, font or register edit.

## 3. Test-first acceptance

Add behavior-level tests for the published card/cover before production edits. Observe the intended baseline failure, not a fixture/import/type setup error. Unchanged clauses in the spec are positive preservation tests, not artificial REDs. Use roles/names, DOM order, public markers, actual keyboard behavior and real CSS, not internal hook state or full class snapshots.

| Spec acceptance | RED / preservation | GREEN |
| --- | --- | --- |
| AF3-01 | Render the public generative cover with word, named decorative Logo and badge. The mark presence and word-before-mark assertions fail on base. Add packed-layout checks before implementation. | Word then mark inside the same existing well/2:1 reservation, independent Badge outside the well. In the packed browser compare narrow and wide covers: no overlap, no card overflow, and the word alone may clip; no layout delta without the mark. |
| AF3-02 | Preserve no-wrapper/no-warning cases for omitted, null, invalid non-element, and missing/blank word plus mark. Exercise valid `PhotoFrame ratio="auto"` and mis-ratio with both mark and word; these existing precedence/warning checks are preservation. | Media still fills the same reservation, and the exact existing word-ignored and bad-ratio development warnings (and no mark-specific warning) fire only as before. Word-only, empty and no-mark output, media naming and v0.2 description remain unchanged; invalid input neither adds markup nor leaks attributes. |
| AF3-03 | For both native and slotted cards, require the named Logo to exist in the DOM but be hidden from the accessible tree; presence fails on base. Establish the same exact accessible card name and native activation without the mark. | Mark's wrapper is `aria-hidden`, no Logo name contributes, and one anchor stays in tab order. Tab/Shift+Tab and Enter retain navigation; badge, heading, description, informative media text and native accessible-name overrides retain their behavior. Verify focus and host contrast in the real browser. |
| AF3-04 | Typed public usage and installed docgen/Controls row are missing on base. Use a separate packed type fixture for new assignments rather than suppressing source type failures; keep bare existing consumers passing. | Omitted/null/element accepted and non-element type negative; prop remains cover-only, not native and not a card row. Pin optional/no default, disabled editor but documented row, effective central enhancer and zero diagnostics. Verify candidate static CSS emitted and working without a consumer compiler in packed React 18.3.1 and 19.3.0. Check the reviewed convention and published artifact only once authorized. |

**GREEN order:** implement types/static CVA, cover hook then JSX; rerun focused behavior; add the story, extraction and packed CSS checks. Preserve existing media/warning, no-mark layout and Link navigation behavior in the same runs, including a before/after render of unmarked cases. Hash the final type source, update the registry and then regenerate catalog and artifacts. No failing RED commit.

## 4. Verification and owner gate

Future commands only, run from the repository root with applicable approval. Run the focused tests first on base and candidate (after adding the tests); build before asserting packaged CSS. Scratch browser fixtures use the same verified tarball set and no app compiler in native mode.

```text
pnpm exec vitest run packages/ui/src/molecules/article-feature/ArticleFeature.test.tsx packages/ui/src/lib/storybook-docgen.test.ts packages/ui/src/lib/storybook-controls.test.ts packages/ui/src/lib/storybook-css.test.ts --maxWorkers=2 --no-cache --configLoader runner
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

Confirm `pnpm artifact --check` again after the build. The packed sample uses `ArticleFeature`, `ArticleFeatureCover` and `Logo` from the public barrel; include both anchor branches and no-mark/media preservation. Confirm the emitted row and clipping utilities on the actual CSS, then measure geometry and accessibility in a served native fixture; missing cache, browser or comparison data stays pending.

**Owner verification before the PR:** review `Molecules/ArticleFeature` → `GenerativeCoverWithMark` at wide/narrow widths against `GenerativeCover` and `MediaCover`; use native keyboard focus on both branches. Keep typed `Meta`/`StoryObj`, `autodocs` and no `play` or manual `argTypes`. Use the existing Storybook `subcomponents` pattern for the cover so the cover Docs row is visible, with no live editor or injected `coverMark` on the card. Check the actual row/widgets in the browser, not just JSDoc. Agree VIS-01 source/revision, art scale/alignment, theme, browser/version, viewport/DPR, fonts, preferences and crop; only separately authorized capture and owner adoption can make exact hashes expected design. Historical v0.1 art/halo is not a reference for this delta. Visual conformity is **Not evaluated**.

## 5. Risks, order and slices

- **High-risk item 3 — public composition and shared registry:** preserve the whole-card name/activation and existing registry receipts. Parent arranges independent verification of unchanged anchors/media and the exact approved convention/receipt; a digest is not approval. **Item 6 — browser-only visual/interaction risk:** no-overlap/overflow and retained focus require emitted CSS and a browser, not a story screenshot alone.
- No functional prerequisite on #392, #607, #608/#612 or other VI work. Sequence shared `scripts/prop-naming.test.mjs`, registry, Storybook pins, catalog, packed tests and system outputs with #621/#622; regenerate against integrated inputs rather than merging generated files by hand. T6b plan approval, distinct registry approval, pack/browser setup and authorized visual reference remain separate gates.
- Planned commit slices: `feat(ui): add a decorative ArticleFeature cover mark` (~320 authored lines, production, tests, story, receipt and registry/pins); `test(distribution): verify the packed ArticleFeature mark` (~155, packed checks, artifact/catalog integration, changelogs and evidence). **Estimate: ~475 authored lines**, generated outputs separate. Keep registry and source revisions together and the artifact/README fresh in the delivered series. No code, capture, release or Git action is authorized by writing this draft.
