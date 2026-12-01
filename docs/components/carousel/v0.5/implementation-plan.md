# Carousel v0.5 — implementation plan

Status: Approved by the owner on 2026-11-30 (spec and implementation plan, odd/tasks/website-backlog-v2.md, L14).

- **Target:** [#617](https://github.com/egdev6/egdev-design-system/issues/617), [v0.5 draft spec](spec.md). `specContentSHA256: 1fb9f358607425ffb16901cc191666e46e59ef5ced296f5daaa0ceff08c00ac5`; spec and plan approvals and VIS hashes pending. This plan assumes the recommended choices; alternatives require plan revision, not implementation discretion.
- **Plan identity:** `contentSHA256: 387f723a69a1019554fc6d75c06e450d14982db74186df135a44e16354435258`. SHA-256 of UTF-8 from the exact `## 1. Authority and gates` heading through EOF, LF line endings and final LF.

## 1. Authority and gates

1. Recover cataloging, the approved spec payload and any approved VIS hashes; confirm the rail geometry and single action slot against CR-01–06. Get independent approval of the naming scope and this exact plan. The existing [v0.4 approval](../v0.4/approval.md) does not authorize rail geometry.
2. Use the shipped #557 behavior as baseline. Do not change TipCard; use its default poster in #617 and review the combined route only after [#618](../../tip-card/v0.2/spec.md). Record the exact #608 register and #612 type/width revisions for combined website verification; they do not require new Carousel props or edits.
3. **No stylesheet**, new token or dependency. Stop if static utilities cannot deliver balanced edge ranges, focus and scroll behavior, if the new action would require changing the slide interaction model, or if a token/legacy change becomes necessary. Report the failed case; do not add a hidden layout/focus engine. No capture, external write or code is authorized by this draft.

## 2. Intended future edit surfaces

| Surface | Change |
| --- | --- |
| `packages/ui/src/molecules/carousel/{types.ts,useCarousel.ts,Carousel.tsx}` | Inline rail value and action prop; token track, slide and optional header slot recipes; narrow focus ownership; render a conditional trailing sibling that does not move the controls. `index.ts` and public barrel unchanged. |
| `packages/ui/src/molecules/carousel/{Carousel.test.tsx,Carousel.stories.tsx}` | Focused behavior tests and distinct poster rail, independent-action and controlled/narrow scenarios. Keep existing layout and #557 regression cases. |
| `packages/ui/src/lib/{carousel-docgen,storybook-docgen,storybook-controls,storybook-css}.test.ts` | Verify actual parser/enhancer and production-like CSS, only affected inventories/pins; no Storybook config change. |
| `scripts/{package-exports,package-consumption,design-system-artifact,prop-naming}.test.mjs` | Packed SSR/client/type/CSS proofs, prop defaults and recipe publication, update affected usage assertions. |
| Parent integration | `skills/_shared/prop-naming.json` and regenerated `docs/prop-naming.md`, scoped naming receipt if approved, `scripts/catalog_data.py` and generated catalog, regenerated `packages/system/{design-system.json,system.md}`, affected changelogs and v0.5 evidence. Exact integration scope to be confirmed with plan approval; shared outputs have one writer. |

Untouched: tokens, legacy CSS, PhotoFrame, TipCard, Link/Button, package manifest/export inventory and website application.

## 3. Implementation and test-first sequence

1. **Track (CR-01/02/03).** RED: assert the new option reaches the root/track contract without forwarding an own prop, and the browser geometry target is absent on baseline; compare the two old layouts against baseline including scrollbar, gap and box dimensions. GREEN: keep native flex scroll/snap. A starting static geometry for rail inner width W: slide basis is the smaller of `4 × --space-20` and `W − min(W/2, --space-24)`; use `--space-7` between real slides. Reserve symmetric `(W − basis)/2` end space with logical CSS bookends, not extra snap targets; account for any flex gap so it isn't charged twice. Derive both from the same render-time CSS geometry, not JS measurements or inline vars. Empty track has no bookend content; a sole item fits centered. Check actual end scroll range (including engines that differ on flex end padding), rather than relying on `scroll-padding` alone. Use CVA compounds so legacy `basis-full` and padding do not accidentally compete. Keep the existing absolute `scrollTo`, 0.5 CSS px drift guard and settle/resize logic; never replace alignment with a relative nudge.
2. **Frame (CR-01/03/05).** RED: exercise the rail combination and the derived current marker across accept/reject, mouse drag, native settle and key navigation; include same current wrapper sizes and actual cascade proof that can fail when focus loses. GREEN: resolve the effective variant for `rail` and `default` only; reuse R1's static `aria-current` selectors and focus-first compound. Reserve block-axis room with spacing tokens. Keep the distinct forced-colors rail focus outline without suppressing system adjustments; preserve current counter/outline and old layouts. Browser-check hard clipping and contrast where glow/focus overlap. Adjust token-backed geometry only inside the approved rail promises.
3. **Action (CR-04).** RED: render link and button examples, test absence (including `null`/`false`), empty and disabled boundaries, native activation only, and the prior focus target after removal of the selected item with an action present. Verify adding/removing the slot does not remount the controls, and a disabled/removed action does not cause Carousel focus repair. GREEN: consume `actions` before native spread; render the supplied element once after the controls in the wrapping header. The existing generic `button:not(:disabled)` lookup and disabled-button/remembered-focus checks in `useCarousel.ts` must be limited to Carousel-owned nodes (e.g. a private controls-container ref plus existing slide refs); keep repair for a disappearing current slide or disabled previous/next control. No keyboard interception outside the existing slide scope or changes to the child's handlers.
4. **PRESERVE.** Keep default and full-width geometry and emphasis fallback, counter/progress and localizable messages, bounded keyboard/focus/disabled repair, read-only slides, native forwarding and no unsolicited requests. Test switching layouts while focused and during a controlled rejection, and compare emitted and computed CSS off the opt-in. Separate real layout checks from jsdom behavior tests; no full-class snapshots or fake hook state.

## 4. Documentation and integration

Use English JSDoc: `trackLayout` and `variant` select controls, bare `@default default`, `actions` uses `@control false` with a concrete React element reason pointing to `RailWithAction`. Keep Default args free of optional defaults; real `Meta<typeof Carousel>`, autodocs, no manual `argTypes` or `play`. Story actions for the existing value event use `storybook/actions`. Review installed extraction/enhancer/native inference with zero diagnostics, then verified select choices and the documented disabled action control in the browser.

After source review refresh all registry source revisions for this `types.ts`; extend the existing track-layout usage and approved wording/receipt if selected, record `trailing-actions` usage, and keep `visual-treatment` mapping with its expanded combination. Regenerate generated views/artifacts from source and refresh the Carousel catalog note, not a new TipsSlider export. Serialize shared registry/catalog/artifact work with the other website issues.

## 5. Planned validation and owner review

Future commands only, focused first in the approved implementation worktree:

~~~sh
pnpm exec vitest run packages/ui/src/molecules/carousel/Carousel.test.tsx --maxWorkers=2 --no-cache --configLoader runner
pnpm exec vitest run packages/ui/src/lib/carousel-docgen.test.ts packages/ui/src/lib/storybook-controls.test.ts packages/ui/src/lib/storybook-css.test.ts --maxWorkers=2 --no-cache --configLoader runner
~~~

Then, after separate authorization: `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm props:check` / `pnpm test:props`, `pnpm props:docs`, `PYTHONDONTWRITEBYTECODE=1 python3 scripts/build_catalog.py`, `pnpm artifact --write` and `pnpm system:docs`, then `pnpm artifact --check`, `pnpm system:check`, `pnpm test:artifact`, `pnpm build`, `pnpm test:package-exports`, `pnpm test:package-consumption`, `pnpm storybook-build`. Packed consumption requires approved fixture/cache access; check React 18.3.1 and 19.3.0 using shipped native UI/tokens CSS with no consumer Tailwind compiler, not SSR types alone.

Browser: measure accepted slide center and endpoint range in wide and narrow hosts and at fractional scale; verify 960/320 track cases, horizontal scrolling, drag/settlement, no page overflow, all layouts, RTL/reflow/200% zoom, compact header wrapping and touch targets. Check Chromium (include WebView2 where available), Firefox and WebKit scroll/focus, reduced motion and forced colors. Use matched Grafito and Pulso documents; the host applies `data-eg-register="pulso"` on the document root, never on the component. Record observed styles/behavior and separately authorized VIS captures under the [visual guide](../../../design/README.md). No browser proof observed yet; owner Storybook verification precedes a separately authorized, per-issue PR.

## 6. Size and risks

Estimate **600–800 authored changed lines**: 100–150 component changes, 240–310 behavior/CSS/browser cases, 160–210 stories and docgen/packed fixtures, 100–130 integration/evidence; generated outputs excluded. Suggested slices: rail geometry/identity; header/focus and docs; parent integration and owner evidence, keeping the delivered public API/artifacts coherent.

Risks: wrong CSS end scroll range or RTL snap causes false selection requests; a neighboring glow or forced colors can mask focus; generic focus repair could target a consumer action; a narrow localized action can overlap the 44 px target areas; registry and artifact updates can conflict with #618 and other issues. Stop at any failed contract gate rather than changing older layouts, hand-editing generated files or extending stylesheet authority.
