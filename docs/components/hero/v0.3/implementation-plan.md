# Hero v0.3 — implementation plan (#613)

Status: Approved by the owner on 2026-11-30 (spec and implementation plan, odd/tasks/website-backlog-v2.md, L14).

## 1. Authority and order

[Hero v0.3 draft](spec.md) · [v0.2 plan precedent](../v0.2/implementation-plan.md) · [ODD T7, S1–S5](../../../../odd/tasks/website-backlog-v2.md#specs).

This is a conditional plan for the recommended `show` cap, split-copy alignment and unchanged social composition. Recover the approved spec payload, visuals and scoped approval before seeking separate plan and future edit-surface approval. Use delivered Hero v0.2 and include #608/#612 (`feat/612-web-type-scale` includes #608). If the owner requires the `hero` glow at the smaller step or a page-level position change, return for the specific contract decision and redraft; do not implement an alternative on this plan. No tokens, dependencies, code, browser or publication action is authorized here.

## 2. Intended future edit surfaces and sequence

| Surface | Responsibility after approval |
| --- | --- |
| `packages/ui/src/organisms/hero/types.ts` | Add statically scannable, root-qualified CVA utilities to the existing heading and copy recipes, limited respectively to `show` and the media-present split layout. Document the Pulso cap on the existing `titleVariant` field; keep its union, `@default hero` and `@control select`. |
| `packages/ui/src/organisms/hero/useHero.ts` | Reuse the existing normalization of `titleVariant`, `hasMedia` derivation and part `cn()` composition; select the static internal recipes there, not in JSX. No new DOM attribute, root lookup, browser state or media measurement. |
| `packages/ui/src/organisms/hero/Hero.tsx`, `index.ts` | Preserve the same JSX, heading node and named exports. No public part API or added wrapper is expected. |
| `packages/ui/src/organisms/hero/Hero.test.tsx`, `Hero.stories.tsx` | Add public behavior/preservation tests and a `PulsoScene` story with `titleVariant="show"`, decorative media, normal CTAs and a consumer-supplied SocialLinks composition. Use neutral English example text and six illustrative destinations, not product accounts. Document the separate root opt-in and wide/narrow outcomes. |
| `packages/ui/src/lib/storybook-css.test.ts`, `scripts/package-exports.test.mjs`, `scripts/package-consumption.test.mjs` | Assert static emission and scope; extend existing packaged SSR/client and CSS fixtures, not test-only utility source lists. Test actual Heading and SocialLinks composition with native and Tailwind styles. |
| `skills/_shared/prop-naming.json`, generated `docs/prop-naming.md`; relevant `packages/system/design-system.json` / `system.md`; `packages/ui/CHANGELOG.md` | Refresh only existing usage evidence for the edited file, and any affected derived metadata/CVA; release note explains site opt-in and `show` choice. No new conventions, marker, public prop, variant value or type export. |

Keep the six meaningful files and existing production scan entries. **No stylesheet**, newly exported recipe or extra internal module. Internally target the single direct Heading root from the existing wrapper with a static `font-size` rule reading both tokens. Do not reassign `--text-title-show` using a self-reference, compose the primitive's internal CVA or pass an unsupported consumer `className` override to Heading. The selector must win over the normal size utility without changing line height, weight, tracking or accent selection. For copy, apply logical self-alignment only with media and above the existing 860px split boundary. Do not apply it to the grid or media. Use the 961px density change as a preservation boundary, not another new override.

Reuse `SocialLinks variant="outline" size="lg" inline` within the existing `social` slot. Existing layout, target-spacing floor and decorative Icon/AccessibleIcon/Slot handling apply. Do not edit SocialLinks, IconButton, Heading, SectionShell, sibling scenes, effects, legacy styles, or a consumer repo. If owner reference testing shows a need to move the host frame, stop and route a distinct follow-up.

## 3. Test-first sequence

| Slice | RED → GREEN | Preservation and evidence |
| --- | --- | --- |
| Heading (HE3-01/04) | On the #612 base assert the scoped style and computed size for public `Hero titleVariant="show"`; at the wide fixture the base resolves to full show instead of the 96px cap. Add the scoped CVA rule and verify the size from built CSS. | Assert role, accessible name including accent, rank, `id`, invalid-to-hero fallback, no leaked prop and same heading node on rerender. Preserve both existing variants' glow behavior. Pin the newly allowed conditional wrapper utility without weakening the old assertions on unowned parts or using full class snapshots. |
| Earlier copy start (HE3-02/04) | Hold host, content, media and title size constant. On the centered baseline with taller media, measure the copy offset within the row; observe that it is not block-start. Apply the local copy alignment and compare again. | Preserve the media box, track widths and host frame, narrow/stacked DOM/visual order and media-less behavior. Test short heights and when copy is taller; no negative offsets or clipped content. |
| Round social row (HE3-03) | Reuse: no expected failure in SocialLinks or IconButton, and no production change in either component. | Verify one named list, six independent native destinations in supplied order, caption distinct from name, empty/absent input behavior, wrapping, no lost focus, and unchanged CTA order/semantics with real components. Check computed round shape, gap and actual targets in a packed browser, not a class snapshot. |

Use test names/roles and actual fixture outcomes as evidence. It is not sufficient to compare token values or JSDOM class lists. Preserve app visuals with absent/unknown root opt-in and nested-only attributes, and compare sibling scene sizing in Pulso against the #612 baseline. New static classes may be present in markup but must have no effect outside scope.

## 4. Stories, metadata and browser review

Keep `Organisms/Hero` typed Storybook autodocs and default stories unchanged. Use the existing host around `PulsoScene` in an isolated iframe document using the real attribute on `html`; no register state leaks into app stories or Autodocs, and no new prop, adapter, manual `argTypes` or `play`. Prove existing required `title`/`level`, variant options/default, and the disabled `social` controller with the installed parser, enhancer and real Controls. Use first-paint root opt-in in packed fixtures.

After separately authorized preview and Playwright access, confirm approved copy, title/accent split, media and host at matched 1440×900 and 390×844 CSS px with fonts loaded. Measure computed font and line boxes, relative eyebrow/copy start (not absolute screen Y), nav clearance and the media/section boxes. Repeat at 320 CSS px, around 860 and 961 (including boundary neighbors), wider desktop, short height and 200%/400% zoom. Check real social/link hit areas and focus under actual backdrop, forced colors and reduced motion. Record revision, crop, viewport, font, browser/version, DPR and preference conditions. If the web composition does not reach the earlier-start outcome without host changes, do not label the request resolved. Save real captures with conditions and hashes only after separate authorization and owner adoption; **visual conformity: Not evaluated**.

## 5. Planned verification (not run)

```sh
pnpm exec vitest run packages/ui/src/organisms/hero/Hero.test.tsx --maxWorkers=2 --no-cache --configLoader runner
pnpm exec vitest run packages/ui/src/organisms/closing packages/ui/src/organisms/chapter-break packages/ui/src/organisms/lab-stage packages/ui/src/molecules/social-links --maxWorkers=2 --no-cache --configLoader runner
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

Run focused checks before broader authorized checks. If derived output is affected, regenerate with `pnpm artifact --write` and `pnpm system:docs` and run `pnpm test:artifact` / `pnpm test:system`; rerun drift checks after any build. Verify static CVA in the built CSS and real packed React 18.3.1/19.3.0 SSR/client use with native CSS without a Tailwind compiler and with supported Tailwind imports. Packed fixture installations and Storybook/browser use require permission; report unavailable evidence rather than substituting an unapproved runner or capture. No code or check result is claimed by this plan.

## 6. Size, risk and stop

**Estimate: 280–430 authored changed lines** (Hero code/JSDoc 30–55, tests/stories 100–155, emitted/packed checks, source revisions, notes and evidence 150–220), plus derived outputs. Risks: cap specificity or legacy cascade, real headline fit on the split track, host centering limiting earlier start, and hit-area clearance near the CTA row. Capture these independently of preference for exact source pixels. If static scoping is not sufficient, stop instead of adding inline styling, a global stylesheet or a separate social component.

Suggested future slices: local Hero rules and focused RED/GREEN evidence; then stories, packed evidence and registry refresh. After approvals, implementation and owner Storybook verification, one issue-specific PR may be prepared only under separate authorization. Stop here for the [spec decisions](spec.md#owner-decisions).
