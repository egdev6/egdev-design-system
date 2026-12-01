# SectionNav v0.4 — Implementation plan

Status: Approved by the owner on 2026-11-30 (spec and implementation plan, odd/tasks/website-backlog-v2.md, L14).

- **Target:** [#615](https://github.com/egdev6/egdev-design-system/issues/615), [v0.4 spec](spec.md). `specContentSHA256: db851dc260ead825705c2213dda9e6328a08e5806e8c1e515a1a51c4adc4d6e1`; spec, named visuals and plan approvals are pending. This conditional draft covers the register-only, rim-without-halo option, not a contributor plan submitted for approval.
- **Plan identity:** `contentSHA256: faab2d1f748772d1d73ed590618b879649ad2b0094dc4c21e2f14e15397b1c7c`. SHA-256 of UTF-8 from the exact `## 1. Authority and gates` heading through EOF, LF line endings and final LF.

## 1. Authority and gates

1. Recover approval of cataloging and the exact v0.4 spec, including the presentation scope, disclosure naming and plain links, rim/signature and motion, and the visual evidence disposition. The v0.3 approval left these appearance choices out of scope. Do not infer approval of interaction changes from #615 or the register direction.
2. Pin approved integrated #608/#612 inputs: inspected `feat/608-web-register` at `dc2e2dcd4f02fb370f3bf1c09d32b6795ca36382` and `feat/612-web-type-scale` at `bb6fed71b008acf0ff27378e553f975ebfb3290a` (the latter includes the scoped palette). Verify exact `:root[data-eg-register="pulso"]` and body steps in source and built CSS, not merely branch names. The unregistered baseline must remain independently verifiable.
3. Obtain separate plan and exact-surface approval before code. No proposed new prop, token, dependency, stylesheet or shared-module change. If the owner needs per-instance variants, a halo while another signature is visible, changed index behaviors or non-token sizes, stop for a revised decision instead of implementing both paths. The #614 portrait is not a build prerequisite but its signature budget matters in the shared composition.

## 2. Intended future edit surfaces

| Surface | Change |
| --- | --- |
| `packages/ui/src/organisms/section-nav/{types.ts,useSectionNav.ts,SectionNav.tsx}` | Static scoped recipes and English prop guidance; derive wrap from the existing index; render the same navigation controls and portal, with decorative dock parts and the unmatched fallback. No change to `index.ts` or public barrel. |
| `packages/ui/src/organisms/section-nav/{SectionNav.test.tsx,SectionNav.stories.tsx}` | Behavior and preservation tests; isolated Pulso dock and v0.3 comparison scenarios plus localized/reduced cases. |
| `packages/ui/src/lib/{storybook-docgen,storybook-controls,storybook-css}.test.ts`, `scripts/{package-exports,package-consumption,design-system-artifact}.test.mjs` | Cover owned metadata changes, emitted contextual rules and actual packed markup/style/consumer behavior using existing fixtures, not a per-component adapter or preview configuration. |
| Parent integration, separately authorized | Refresh source evidence in `skills/_shared/prop-naming.json` and regenerate `docs/prop-naming.md` plus `packages/system/{design-system.json,system.md}`. Any approved catalog note goes through `scripts/catalog_data.py` and the generator; no new catalog row. Capture/evidence files require separate permission. |

Untouched: shared Popover, Surface, Icon, Pixel, ProgressBar, token files, dependencies, legacy CSS, app and website sources, and unrelated navigation. Website fixture labels and dock clearance are review inputs, not authority to edit a consumer.

## 3. Implementation and test-first sequence

1. **Direction and native interactions (SN4-02/03).** RED: use shipped CSS to reproduce the missing up cue and establish the new direction matrix for first/middle/last/one item in Pulso and Grafito. Keep native successor/first-item `href`, callback payload, the unmatched no-next case, current location, and exact link/dialog names as preservation assertions. GREEN: derive `wrapsToFirst` from the same matched index and length that compute `next`, never from IDs, URL or scroll. Apply static reorientation to the decorative existing glyph with no direction animation, preserving icon visibility in reduced motion; there is no public `arrow-up` glyph today. If a fixed glyph transform is not acceptable under the reduced-motion contract, stop for an approved static-up rendering option rather than change Icon. Keep Popover state and link handlers untouched.
2. **Scope, anatomy and size (SN4-01/03/04).** RED: same fixtures in separate HTML documents with Pulso, missing and unknown root values; check pre-hydration style, overlaid named dialog, visible `NN | NAME | arrow`, plain list, unmatched label and absence of regressions in the app view. GREEN: keep a single trigger and next link; condition visual parts through compile-time scoped CVA utilities, no `document`/matchMedia read or churning render branch. Hide the chevron and Pixels only in Pulso; retain the row number in the accessible name with a visually hidden span and literal separator space. Render the host's disclosure label for the unmatched visual fallback only. Scope list styles by the same document root since `PopoverContent` is portalled, not by `.eg-section-nav` ancestry. Choose the approved regular/compact recipes, allow wrapping and keep both control hit areas clear. Keep the progress clip local and focus outside its clipping; preserve the approved safe-area offsets.
3. **Material, naming and motion (SN4-04/05).** RED: compare computed pill/list type, decorative border, focus and `surface-2` fallback, including bright backdrops and blocked blur. Assert that the visible current name updates promptly while link/button focus stays put, and a progress-only rerender does not restart motion. GREEN: reuse existing Surface/Popover paints, layer only the scoped decorative border, and use the #612 steps and brand-raised number ink. For the brief name entry, prototype a static motion-safe utility using `@starting-style` on the visible name keyed to active identity; keep the trigger and next anchor mounted. Reuse the duration/easing/spacing tokens; no width measurement, duplicate text, timers or global listeners. Require built CSS/browser proof; unsupported/reduced motion is immediate, and if the intended motion cannot ship using approved static utilities, return for the immediate or separately approved CSS option.
4. **PRESERVE (SN4-06).** Keep the existing v0.3 tests and explicitly compare default portalled index/trigger behavior against the unchanged contract. Cover ordered `01`/`09`/`10`/`100` names and CSS-only casing; click/keyboard navigation including modified, auxiliary and prevented activation; controlled acknowledgement, Escape, outside dismissal, hide and existing focus handoff; empty/unmatched, progress and native `hidden`. Keep root `className` placement and forced hidden precedence. Any common utility change that would affect a sibling requires a differential check; this plan intentionally changes only local recipes and JSX.

## 4. Documentation and integration

Update English `disclosureLabel`/`nextLabel` guidance without new own props, native attrs or widget overrides. Keep existing metadata/defaults and prove real docgen and installed Control inference have zero owned diagnostics; Storybook uses the real `Meta<typeof SectionNav>`, autodocs and no `argTypes`/`play`. Keep default v0.3 Stories and add wide last/wrap, open plain index, unmatched/long localized compact, and reduced preferences examples. Register cases must use an isolated fixture/preview document with an initial `html` attribute also covering the popup portal; no globally changed preview or pretend nested register.

Refresh the eight current `SectionNavProps` source revisions after inspecting the actual declarations; keep convention and exception approvals/hashes intact and regenerate via `pnpm props:docs`. Update only intended artifact presentation/prop descriptions and test the unmodified export inventory. Do not edit generated files by hand. No new naming entry in this option; if per-instance mode is requested, review the draft `visual-treatment` usage before any code.

## 5. Planned validation and owner review

Future checks, focused first, in the approved implementation worktree:

```sh
pnpm exec vitest run packages/ui/src/organisms/section-nav/SectionNav.test.tsx --maxWorkers=2 --no-cache --configLoader runner
pnpm exec vitest run packages/ui/src/lib/storybook-docgen.test.ts packages/ui/src/lib/storybook-controls.test.ts packages/ui/src/lib/storybook-css.test.ts --maxWorkers=2 --no-cache --configLoader runner
```

Then as authorized: `pnpm props:check`, `pnpm test:props`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm artifact --write`, `pnpm system:docs`, `pnpm artifact --check`, `pnpm system:check`, `pnpm test:artifact`, `pnpm test:system`, `pnpm build`, `pnpm test:package-exports`, `pnpm test:package-consumption`, `pnpm storybook-build`. Check actual compiled register, responsive, preference and fallback rules. Packed React 18.3.1 and 19.3.0 SSR and client with native CSS and no Tailwind compiler must show the intended scope; also check static Tailwind consumer cascade. Fixture install and capture need authorization.

Use real browser checks for 519/520/521 CSS px and fractional neighbors, touch hit areas, safe areas, long localized labels, RTL, 200/400% zoom, bright backdrops, focus/dismissal and progress/name updates. Verify actual text/control/focus contrast and legacy coexistence, including the portalled open case. Compare authorized component-zone captures under the [capture guide](../../../design/README.md); until then visual conformity is **Not evaluated**. Owner Storybook review precedes the #615 PR. No implementation checks ran for this draft.

## 6. Size and risks

Estimate **380–540 authored changed lines**, excluding generated artifacts: 80–120 component, 135–175 behavior/browser/CSS checks, 95–140 stories and packed fixtures, 70–105 integration/evidence. Suggested slices: deterministic dock behavior and parity; token/CSS scoping and layout; integration and owner verification.

Risks: descendant selectors will miss the portal; unscoped styles can alter apps; hiding the chevron can impair discovery or produce a blank unmatched control; the label can conflict with touch target, progress clipping or focus after zoom. Preview and test both document roots and the actual installed stylesheet before adoption. A transition unsupported by the static compiler is not grounds to add an inline style or dependency; select the agreed immediate fallback or stop for a new plan decision.
