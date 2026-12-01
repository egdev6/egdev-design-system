# Text v0.4 — implementation plan (#398)

Status: Approved by the owner on 2026-11-30 together with the new prop names it proposes (odd/tasks/website-backlog-v2.md, L9).

[Text v0.4 spec](spec.md) · payload SHA-256 `13579c5e5ecbba897780237b5229d4aef24ce2e26e98dc2a39be3566e4e2a28f` (verified locally using the spec's hash rule) · [website backlog](../../../../odd/tasks/website-backlog-v2.md), T6a, S1–S5, L7. L7 approves the recommended TE-D1–D4 text: explicit eyebrow-only `tone="flood"`, the existing diamond shape recolored black, standalone ink delivery and captures pending. The digest identifies local bytes, not one quoted by the owner. No VIS-01/02 hash has been adopted. The canonical Text issue is #108; #398 is the delivery issue. No implementation is authorized by this draft.

## 1. Order and gates

- Milestone III; independent of #397 and of code for #608 (register) or #612 (type scale). Deliver the ink change on today's opaque flood band. Verify both product contexts, keeping black/full-scale website intent and Grafito/×0.8 apps separate. Evidence of today's 11.2px eyebrow is not full-scale website evidence. #612 explicitly does not override the eyebrow; confirm any later website-specific eyebrow token selection/value separately before using it. Keep the website's current native-label mitigation until shipped, owner-verified adoption is separately authorized.
- Approve this exact plan and its future edit surfaces before code. Reuse `surface-material-tone` for the new branch of the existing `Text.tone` usage; retain `visual-treatment`, `slot-composition`, `single-line-text-truncation` and the body-only Text `foreground` exception. No new convention, alias, mark prop or exception. Record the branch-specific use and refresh reviewed whole-file source hashes for all Text and Heading usages anchored to the same final `types.ts`, without changing previously approved receipts or widening Heading's contract.
- **No stylesheet**, new dependencies, new token or token value edit. Preserve the empty diamond pseudo-element, passive Text/Slot semantics, incumbent `className` layout/width-only precedence and existing legacy output. This is not a glyph, type scale, register, LiveBand, SectionShell, Heading or CommunityCard amendment.

## 2. Intended future edit surfaces

These paths describe the later implementation, not edits authorized by this draft. Integration and evidence are parent-owned.

| Repository-relative path | Responsibility |
| --- | --- |
| `packages/ui/src/primitives/text/types.ts` | Permit literal `flood` only on the eyebrow `TextVisualProps` branch; document it and declare mutually exclusive static eyebrow ink recipes. Leave `TextTone`, body props, Heading declarations and title/accent recipes unchanged. |
| `packages/ui/src/primitives/text/useText.ts` | Resolve the explicit opt-in before/alongside variant fallback, preserve native prop handling and compose the selected recipe with `cn()`. |
| `packages/ui/src/primitives/text/Text.test.tsx` | Add public type/runtime tests for input branches, native/Slot/truncation, fallback and preservation. Run unchanged `packages/ui/src/primitives/text/Heading.test.tsx`. |
| `packages/ui/src/primitives/text/Text.stories.tsx` | Add valid flood and bounded truncation examples, explain tone applicability and preserve default and existing composition examples. |
| `packages/ui/src/lib/storybook-docgen.test.ts`, `packages/ui/src/lib/storybook-controls.test.ts`, `packages/ui/src/lib/storybook-css.test.ts` | Pin branch-specific JSDoc, real Text/Heading metadata, installed Controls and production utility declarations. |
| `scripts/package-exports.test.mjs`, `scripts/package-consumption.test.mjs` | Add packed positive/negative type, native/Slot, SSR/client and non-Tailwind CSS cases; inventories stay unchanged. |
| `skills/_shared/prop-naming.json`, `scripts/prop-naming.test.mjs`, `docs/prop-naming.md` | Update the approved Text usage and current source pins; generate the reference. No convention or historical approval mutation. |
| `scripts/design-system-artifact.test.mjs`, `packages/system/design-system.json`, `packages/system/system.md` | Check and regenerate the Text props/recipe and source documentation without changing Heading's semantics. |
| `scripts/catalog_data.py`, `docs/CATALOGO.md`, `docs/catalog.json` | Update only the Text description on the existing Text / Heading row; generate both outputs. |
| `packages/ui/CHANGELOG.md`, `packages/system/CHANGELOG.md` | Unreleased additive note with correct host requirement and no claim about full website parity. |
| `docs/components/text/v0.4/implementation-evidence.md` | Record exact verification by acceptance row; versioned captures and `capture.json` require separate authorization. |

`packages/ui/src/primitives/text/Text.tsx`, `packages/ui/src/primitives/text/Heading.tsx`, `packages/ui/src/primitives/text/index.ts` and `packages/ui/src/index.ts` keep their existing JSX/exports. No new helper module, mark element, public selector or class override; the production CSS scan already covers `types.ts`.

## 3. Implementation sequence after RED

1. Add `tone?: 'flood'` to `variant?: 'eyebrow'` only. Keep the title `TextTone = 'canvas' | 'raised'` API and existing inverse ink. On Text, `foreground` remains body-only (including `on-flood`), and neither `accent` nor `accentBreak` is enabled on eyebrows. No new `TextVariant` value, new type export or public fixed default for the eyebrow's optional tone.
2. In the hook, activate flood only if the requested variant is omitted/`undefined` or literally `eyebrow` and the received tone is literally `flood`. A malformed explicit variant may still normalize to the default eyebrow, but must never acquire flood ink. Untyped unacceptable combinations preserve earlier recipes, do not activate the feature, and never leak tone/appearance props onto the paragraph or compatible Slot child. No ambient host inference or CSS override.
3. Select one static CVA ink pair on the eyebrow only: default `text-fg-secondary` + `before:bg-fg-brand-default`, opt-in `text-fg-on-flood` + `before:bg-fg-on-flood`. The pair replaces, not stacks with, the old color utilities. Keep `font-display`, `uppercase`, `text-label-eyebrow`, existing diamond size/gap and the v0.3 truncate classes/compound. Do not change title/body/Heading colors, or paint a background, glow, shadow, or animation. The consumer provides an opaque flood host (e.g. `SectionShell register="flood"`) and any real status semantics/full-text route.

## 4. Test-first acceptance

Use public types/components, Testing Library and `userEvent` where passivity or full-text access is relevant. Assert scoped classes and semantic attributes, not full class snapshots. Record intended RED commands, exit codes and counts before implementation; rerun the same checks for GREEN and preserve base behavior independently.

| ID | First test and intended RED | GREEN, browser or preservation evidence |
| --- | --- | --- |
| TE-01 | Test literal flood on explicit and omitted eyebrow, see both on-flood utilities and no tone attr, rerender to omitted/unsupported tones. Add typed positives and negative cases: canvas/raised eyebrow, flood title/body/Heading, and foreground/accent/accentBreak on eyebrow. Untyped tests include malformed explicit variant with flood plus unsupported combinations on each branch. RED: positive types reject `flood`; runtime keeps secondary/neon. | Only supported opt-in changes ink. Preserve other branches, including existing inverse recipe. Real docgen/Controls and valid combination stories show applicability without creating a fake default. |
| TE-02 | Public browser story with `SectionShell register="flood"`; assert effective root/pseudo ink, opaque host color and no Text paint. RED: current text/mark fail the 4.5:1 / 3:1 thresholds under current tokens. | In shipped CSS, use computed text and `::before` color and sample the actual background over website black and Grafito. Compare to the inverse Heading role, not its metrics. The spec's 5.31:1 static calculation is a baseline expectation, not a run. Repeat against the actual approved website register when available; never claim support over unrelated dark, translucent or gradient surfaces. |
| TE-03 | Render the same label with and without flood; check that only the ink selection changes while the existing typography/diamond utilities and content remain. RED: no selected ink change. | With loaded fonts (including Barlow Condensed), compare casing, font metrics, weight, tracking, geometry and gap before/after tone at narrow/wide sizes and zoom. Contrast its eyebrow scale with `Heading variant="inverse"`; track any future website eyebrow scale separately. |
| TE-04 | Test paragraph and compatible Slot with authored native attributes, complete text, child ref, supported layout merge and `truncate` toggle. Require the flood mark recipe without additional wrappers, roles, focus or live output. RED: flood mark rule doesn't reach the eligible roots. | Browser confirms one empty decorative `::before`, retained truncation geometry, full text/accessibility tree and a visible keyboard/touch route to the full label in a bounded/shrinkable v0.3 host. Forced colors keep meaning without forcing colors or making the decorative mark essential. |
| TE-05 | PRESERVE: omitted tone (including under flood) stays secondary + neon; prior display/accent/hero/raised/inverse and body/foreground/strong style contracts and Heading unchanged. Keep existing v0.2/v0.3 matrices; old cases need no fabricated RED. | Compare normalized public markup/styles against the base in system temp for affected default and other Text branches and Heading; run the focused Heading suite. Confirm no card-local eyebrow, register, scale or legacy CSS delta. |
| TE-06 | Assert the rendered opt-in binds to compiled `text-fg-on-flood` and `before:bg-fg-on-flood` declarations and packed types allow only valid combinations. RED: no opt-in binding/positive type even if a utility already exists elsewhere in CSS. | Production/static scan and actual packed React 18.3.1/19.3.0 SSR and client with no consumer Tailwind; verify actual Storybook Controls and owner approval before any consumer migration. |

## 5. Storybook and catalog

Keep `Primitives/Text`, real `Meta`/`StoryObj` from `@storybook/react-vite`, `autodocs` and English meta/story JSDoc. Add `FloodEyebrow` (actual SectionShell on opaque flood beside a separate inverse Heading) and `TruncatedFloodEyebrow` (bounded passive label with visible full-text route). Keep `Default`, `Eyebrow`, `BodyRecipes`, `Inverse`, `AsChild` and truncation examples; no changes to Heading stories. Don't restyle the label in a story. Pin `@control select` on each own `tone` declaration and verify the real finite choices and no owned diagnostics through AST, docgen, registered enhancer and browser. Flat Controls may show the combined options; explain branch validity in prose/examples, don't inject args or advertise a global default for the eyebrow. Never mask extraction with manual `argTypes`, per-story adapters or `play`.

Update the Text description in `scripts/catalog_data.py` on the existing Text / Heading primitive row to note #398's explicit eyebrow-only, on-flood label and diamond. Keep the existing Slot/Heading and display/body contracts; regenerate `docs/CATALOGO.md` and `docs/catalog.json` instead of editing generated outputs by hand.

## 6. Planned verification commands

None run for this draft. After authorization, run the focused tests first, then type/metadata checks for intended RED/GREEN, and the remaining commands one at a time from the root. Only the listed artifacts may be regenerated; check their freshness after build.

```sh
pnpm exec vitest run packages/ui/src/primitives/text/Text.test.tsx packages/ui/src/primitives/text/Heading.test.tsx --maxWorkers=2 --no-cache --configLoader runner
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

Authorize the packed install/cache separately; distinguish actual per-version checks from blocked/skipped consumer runs. Keep browser, contrast and capture evidence separate and use only system-temp scratch.

## 7. Risks, commit slices and owner verification

- **Risk item 3 — shared typography contract.** New behavior is confined to the eyebrow branch, but `TextProps` is shared across consumers and its declaration file is shared with Heading. Independently verify the public union, unaffected default/title/body/Heading cases and unchanged `TextTone`/foreground exception. Do not touch common Heading/accent recipes or the token/catalog architecture to make an example pass.
- **Contrast and product scale.** On-flood black on an opaque flood band is not ink for black/Grafito/tinted surroundings; don't claim contrast from a declared token or fake a website scale override. Stop if emitted styles stack both ink recipes, a host changes the band paint, or meeting an acceptance row needs a glyph, token, dependency or recipe change.
- **Metadata and generated outputs.** A merged Controls row can obscure branch semantics, and one type-file edit invalidates the referenced Text/Heading usage hashes. Pin both real recipes, retain historical receipts and re-hash/re-generate final bytes after rebases.

| Proposed slice (future, within one #398 PR) | Contents | Authored changed lines |
| --- | --- | ---: |
| `feat(ui): add opt-in flood ink to Text eyebrows` | Branch API, CVA/hook, public behavior and type tests, examples, docgen/registry/artifact/catalog updates | ~225 |
| `test(ui): verify flood eyebrow CSS and packed consumers` | Build/pack fixtures, unchanged variants and host evidence, changelogs and handoff | ~100 |

Estimate: **~325 authored changed lines**, plus generated outputs. Keep slices green and near or under 400 authored lines; do not commit a RED or take delivery actions from this draft.

**Owner verification after implementation, before the issue PR:** Obtain separate permission for `pnpm storybook`, browser/AT and Playwright MCP. Walk `FloodEyebrow`, `TruncatedFloodEyebrow` and the unaffected default/body/inverse examples; show measured contrast, one black diamond, operative full-text route, unchanged type geometry and actual Controls. For VIS-01/02 agree expected-design source/version, states, black and Grafito hosts, 390/1280px width, height, DPR, browser/fonts/preferences and crop. Record PNG provenance/hashes under the [capture guide](../../../design/README.md); a matching owner-approved design reference is required for visual conformity. Keep visual conformity **Not evaluated**, and report full website-scale evidence separately. Record the separate owner Storybook decision; no GitHub or website write follows automatically.
