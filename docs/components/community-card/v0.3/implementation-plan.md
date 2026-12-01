# CommunityCard v0.3 — implementation plan (#397)

Status: Approved by the owner on 2026-11-30 together with the new prop names it proposes (odd/tasks/website-backlog-v2.md, L9).

[CommunityCard v0.3 spec](spec.md) · payload SHA-256 `5198fdb09c2f08e88e66f5ce808651495c4436389673ccd60ec8a9f275e53b7e` (verified locally using the spec's hash rule) · [website backlog](../../../../odd/tasks/website-backlog-v2.md), T6a, S1–S5, L7. L7 approves the recommended CC-D1–D3 route: the narrow named image part, a consumer-owned black-backed square asset, and captures still pending. The digest identifies local bytes, not one quoted by the owner. No visual hash has been adopted. The canonical CommunityCard issue is #281; #397 is the delivery issue. This draft authorizes no implementation.

## 1. Order and gates

- Milestone III; no implementation dependency on #390/#391 or Text #398. Do not take #609's CommunityCard visual changes or #608/#612 register and scale changes. Approve this exact plan and edit surfaces before code; no affected tokens, third-party packages, recipes or legacy styles need approval for this route.
- The four image inputs are a narrow projection of native image attributes, not new prop naming concepts. Do not add `identity-image-source`, a `label` alias for `alt`, or a size convention. Preserve and refresh the existing `heading-title`, `heading-level` and `heading-eyebrow` use revisions when the shared `types.ts` bytes change. This is source freshness, not new owner convention approval or a change to historical receipts.
- The generic part does not depend on the Stack & Flow asset. For website adoption only, separately confirm the black-backed square artwork, its rights/source version and intrinsic dimensions. If it is not available, retain the existing text mark. Do not add a package logo, plate, tint, fallback loader or token. Respect the black website/Grafito app contexts without component-specific register changes.

## 2. Intended future edit surfaces

These paths describe the later implementation, not edits authorized by this draft. Integration and evidence are parent-owned.

| Repository-relative path | Responsibility |
| --- | --- |
| `packages/ui/src/molecules/community-card/types.ts` | Four required native-derived inputs and English annotations; static image-part recipe; preserve existing prop types, marker recipes and layout contracts. |
| `packages/ui/src/molecules/community-card/useCommunityCard.ts` | New part view validates values and returns only native image props and owned class composition. Leave existing partition and card/mark/action views intact. |
| `packages/ui/src/molecules/community-card/CommunityCard.tsx` | Render one native img or null for the part, without a wrapper or image fallback. No change to the existing card, mark or action JSX. |
| `packages/ui/src/molecules/community-card/CommunityCard.test.tsx` | Public import, markup, invalid input, semantics, focus, fit-class and preservation tests. |
| `packages/ui/src/molecules/community-card/CommunityCard.stories.tsx` | Introduce the image in its existing mark slot; add the new part to autodocs and retain raw image/wordmark examples. |
| `packages/ui/src/molecules/community-card/index.ts`, `packages/ui/src/index.ts` | Add only `CommunityCardMarkImage` and `CommunityCardMarkImageProps` to the existing exports. |
| `packages/ui/src/lib/storybook-docgen.test.ts`, `packages/ui/src/lib/storybook-controls.test.ts`, `packages/ui/src/lib/storybook-css.test.ts` | Real part metadata, installed Controls, updated value inventory and emitted fit declarations. |
| `scripts/package-exports.test.mjs`, `scripts/package-consumption.test.mjs` | Packed public types, runtime/SSR and CSS proof; retain old slots and examples. |
| `skills/_shared/prop-naming.json`, `scripts/prop-naming.test.mjs`, `docs/prop-naming.md` | Refresh only the affected existing usage revisions/pins; regenerate the reference. |
| `scripts/design-system-artifact.test.mjs`, `packages/system/design-system.json`, `packages/system/system.md` | Record the scoped part, required inputs and fit recipe in the artifact and its generated documentation. |
| `scripts/catalog_data.py`, `docs/CATALOGO.md`, `docs/catalog.json` | Amend the existing CommunityCard row; generate both catalog outputs. |
| `packages/ui/CHANGELOG.md`, `packages/system/CHANGELOG.md` | Unreleased additive part notes; do not claim the website asset swap. |
| `docs/components/community-card/v0.3/implementation-evidence.md` | Record results including the owner handoff; versioned captures and `capture.json` are separately authorized. |

## 3. Implementation sequence after RED

1. Declare `CommunityCardMarkImageProps` from the native img types, with required string `src` and `alt`, and numeric intrinsic `width` and `height`. No ref, `asChild`, `className`, `style`, children, handlers, focus, arbitrary ARIA or other passthrough. In the hook, require a non-blank source; permit exactly `alt=""` for decoration, reject missing/non-string or non-empty whitespace-only alt; require both dimensions to be positive safe integers. Do not coerce or substitute values. Pass only the authored four native attributes and the part's classes. An invalid image renders no element/request; it does not remove a consumer-composed mark, heading, copy or action.
2. Render the image alone inside `CommunityCardMark` as its passive child, with stable `eg-community-card__mark-image`. Do not hoist the image itself; only the original direct mark (including in fragments) participates in the existing partition. Use native loading and alt semantics: no failed-load fallback or interaction, and no derived image label from the card title. Preserve the article's heading-only name and the single supplied action in body flow.
3. Use static scoped contain/shrink utilities in `types.ts`, composed by `cn()` in the existing hook file. Size to the narrower available slot while consuming the existing `max-h-16` / `max-w-[calc(var(--space-24)*2)]` limits (153.6 × 51.2 CSS px under the default tokens), intrinsic ratio, and no crop/plate/inline styling. Preserve all material paint, the 76.8/83.2px band below/at 48rem, the local two-line eyebrow, title wrapping, and the pinned action. No change to raw-image sizing, wordmark obligations or existing layout merge precedence. **No stylesheet** or extra component module; production CVA scanning already covers the molecule.

## 4. Test-first acceptance

Use public component/type exports, roles/names and `userEvent` in `CommunityCard.test.tsx`; assert narrow marker/attribute invariants, not complete class strings. Record intended RED with exact exit code and test count; rerun the same tests for GREEN. Use CSS build and real browser evidence for geometry and native loading. Baseline cases are PRESERVE.

| ID | First test and intended RED | GREEN, browser or preservation evidence |
| --- | --- | --- |
| CCM-01 | Public valid import/type and DOM example for one native img immediately in the trailing mark, with/without eyebrow and with the outer mark inside a fragment. Assert exact src/alt/width/height, no wrapper, no hoisting of the image itself; reject missing fields, string dimensions, ref/children/className/style/ARIA/events and ensure untyped extras never forward. RED: no public part/type. | Retain existing article/mark/action behavior and slot contract; no new attributes other than the four inputs and marker/recipe. |
| CCM-02 | Valid baseline beside a table of missing/blank/non-string source, missing/non-string/whitespace-only alt, and each missing/non-numeric/fractional/zero/negative/non-finite/unsafe dimension. Assert no image for each invalid part and that enclosing mark/heading/copy/action persist. RED: the positive fixture cannot render the part. | Browser delay/fail a valid image, and compare absent, pending, loaded and failed states. Observe only the native request/alternative/error, no request for invalid inputs, retry or fallback, and no change to band and body/action placement caused by loading/failure. |
| CCM-03 | Named image with its authored alternative, then empty alt; assert no extra accessible image name for the decorative case, the same article/heading names, and only the supplied action in the tab sequence. RED: named img absent. | Real browser accessibility tree and keyboard check, including an unavailable named asset; no announcement, link or other focus target from the part. |
| CCM-04 | Assert the real public image receives the emitted contain/size rules and the existing band/eyebrow/action recipes stay put. RED: the part doesn't exist to receive the fit rules. | Real browser square, wide and tall images in paired cards with long eyebrow and body copy, narrow and wide hosts; at 390/767/768/1280 CSS px with a 16px browser initial font. Compare ratio, clipping/overlap, caps, fixed band heights, surfaces, wrapping and pinned action against the prior card using shipped CSS. |
| CCM-05 | PRESERVE: same raw image, custom named/decorative wordmark, and no-mark examples, including a fragment-wrapped mark. Assert DOM order, balanced heading/body/action, article semantics, user activation and supported root/part layout merges. These pass on the base. | Re-run existing suite unchanged except necessary additive coverage. No card recipe/legacy delta; compare normalized public markup of old paths with the base in system temp if legacy/shared rendering is touched. |
| CCM-06 | Require the actual part's four required extracted props, matching scalar controls and static rendered utility emission; packed export/type assertions. RED: missing part metadata/export. | AST + real docgen + registered enhancer and inference with zero diagnostics; inspect text inputs for src/alt and number inputs for dimensions. Verify React 18.3.1/19.3.0 packed client and SSR, styles with no consumer Tailwind, no new package artwork/dependency/stylesheet. |
| CCM-07 | Test the owner scenario structurally using a neutral square diagnostic source: named card, existing mark slot, new part with explicit empty alt, and unchanged action. RED: public part missing. | Owner Storybook check, then separately authorized consumer review with approved art replaces only the text mark (no raw image in the call site; no #609 styling). Do not mark actual consumer adoption complete while the asset or comparable VIS-01 is pending. |

## 5. Storybook and catalog

Keep `Molecules/CommunityCard`, real typed `Meta`/`StoryObj` from `@storybook/react-vite`, `autodocs` and existing `Default`, `WithImageMark`, `WithWordmarkMark`, `LongEyebrow` and `Widths`. Add `WithMarkImagePart` (named), `WithDecorativeMarkImagePart` (redundant image has `alt=""`), and `MarkImageFit` (contain at contrasting aspect ratios). Use existing or neutral diagnostic story inputs, not third-party artwork or an expected-design substitute. Explain the four required values and standalone unsupported props in English JSDoc; no dummy defaults, manual `argTypes`, story events or `play`.

Add image part metadata via existing subcomponent autodocs, with `@control text` on src/alt and `@control number` on width/height. Subcomponent Docs alone do not show the image part's live Controls. In separately authorized scratch Storybook verification, bind the real part as the CSF component and use the existing enhancer and a normal composition decorator when checking its widgets. Do not ship a seventh component file, a Controls adapter or a preview change. Start no scratch host or browser now.

In `scripts/catalog_data.py`, keep CommunityCard a passive molecule with no Radix base for its mark. Describe the v0.2 local eyebrow rather than the obsolete public Text composition, and add the native, contained image part alongside existing consumer images and wordmarks. No new catalog atom or bundled artwork. Regenerate `docs/CATALOGO.md` and `docs/catalog.json`; do not edit generated rows by hand.

## 6. Planned verification commands

None run for this draft. Once authorized, run the focused check first, then type/metadata checks for the RED/GREEN boundary, and the remaining commands from the root, one at a time. Use only the approved generated outputs and system-temp scratch.

```sh
pnpm exec vitest run packages/ui/src/molecules/community-card/CommunityCard.test.tsx --maxWorkers=2 --no-cache --configLoader runner
pnpm typecheck
pnpm exec vitest run packages/ui/src/lib/storybook-docgen.test.ts packages/ui/src/lib/storybook-controls.test.ts packages/ui/src/lib/storybook-css.test.ts --maxWorkers=2 --no-cache --configLoader runner
pnpm props:docs
pnpm props:check
pnpm test:props
pnpm artifact --write
pnpm system:docs
pnpm artifact --check
pnpm system:check
pnpm test:artifact
pnpm test:system
PYTHONDONTWRITEBYTECODE=1 python3 scripts/build_catalog.py
pnpm lint
pnpm test
pnpm build
pnpm test:package-exports
pnpm test:package-consumption
pnpm storybook-build
git diff --check
git status --short
```

Authorize packed install/cache separately; report builds, CSS declarations and per-version evidence without treating a skip as success. Recheck generated freshness after the build, and leave no scratch/cache paths in the change.

## 7. Risks, commit slices and owner verification

- **High-risk screening:** No intended change to an existing shared contract (item 3), legacy renderer, token/dependency or distribution policy. This is one additive part scoped to the card. Preserve the raw/wordmark slot and existing public type and barrel inventory; reassess if a fit fix needs a shared change. No asset/license decision is implied by a test fixture.
- **Fit and loading.** Native width/height encode intrinsic dimensions, not an owner-specified display size. Confirm ratio, clamp and body/action stability using production CSS and loaded fonts; if the part cannot fit without changing the approved band/wordmark obligations, stop and report the conflict. Consumer artwork approval and test asset evidence are distinct.
- **Generated and Docs coupling.** Hash reviewed types last; coordinate shared inventories with adjacent issues. Live browser Controls/assistive-technology checks cannot be replaced by JSDoc, `composeStory` or a synthetic screenshot.

| Proposed slice (future, within one #397 PR) | Contents | Authored changed lines |
| --- | --- | ---: |
| `feat(ui): add the CommunityCardMarkImage part` | Public part, baseline/new tests, named exports, examples and docgen/registry/artifact/catalog integration | ~270 |
| `test(ui): verify CommunityCard mark image packaging and fit` | Packed and CSS fixtures, changelogs and observed evidence | ~115 |

Estimate: **~385 authored changed lines**, plus generated outputs. Keep slices green and near or under 400 authored lines. No commit or release is authorized here.

**Owner verification after implementation, before the issue PR:** With separate permission for `pnpm storybook`, browser/AT and Playwright MCP, compare `WithMarkImagePart`, `WithDecorativeMarkImagePart`, `MarkImageFit`, raw/wordmark and `Widths`; check usable names/alt, targets, ratio and unchanged layout. Obtain a recoverable expected-design source and approved artwork/dimensions, agree state, viewport heights, DPR, browser/fonts/preferences and crop, then compare VIS-01/02 under equivalent conditions and record provenance and PNG SHA-256 per the [capture guide](../../../design/README.md). Keep visual conformity **Not evaluated** until comparable references are adopted; story observations are not expected-design evidence. Record the separate owner Storybook decision and consumer-adoption gate. No GitHub or website write is authorized by this plan.
