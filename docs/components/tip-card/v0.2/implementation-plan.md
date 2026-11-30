# TipCard v0.2 — implementation plan

Status: Approved by the owner on 2026-11-30 (spec and implementation plan, odd/tasks/website-backlog-v2.md, L14).

- **Target:** [#618](https://github.com/egdev6/egdev-design-system/issues/618), [v0.2 draft spec](spec.md). `specContentSHA256: e5c31422a4d98e7b14866f123e9c59c2159b1831b7a2a519719c4bb83c334c3f`; spec and plan approvals and VIS hashes pending. Assumes the recommended one-scrim option, not approval to use it.
- **Approved implementation amendment (L14):** “Aprobar, sin token nuevo en #618” selects the opaque `--color-surface-0` caption backing for all users, with system colors in forced-colors mode. This supersedes the body’s conditional scrim/token path: do not add a token, edit token source/tests, or use a translucent scrim. The other plan gates stand.
- **Plan identity:** `contentSHA256: ae890f9787cf18e3ae5adfd67839976bd91ce27897e5cd918da35d738e9027ba`. SHA-256 of UTF-8 from the exact `## 1. Authority and gates` heading through EOF, LF line endings and final LF.

## 1. Authority and gates

1. Resolve cataloging, exact spec, `visual-treatment` adoption and the proposed Material recipe. `--color-bg-media-caption-scrim` and its candidate value are **pending owner confirmation** as a separate token decision. The ProjectCard receipt does not approve either for TipCard. Get separate approval of this plan and its exact future surfaces; the opaque option requires a revised plan.
2. Sequence #618 after [#617](../../carousel/v0.5/spec.md) for the combined rail; verify the standalone overlay first and the accepted rail integration after #617. Pin the actual #608 Pulso and #612 type revisions for the comparative browser run. Nothing here changes either root or the Carousel contract.
3. **No stylesheet** and no new dependency. Stop if static CSS cannot meet overlap/reflow, media contrast or token delivery without modifying PhotoFrame, Badge, legacy CSS or introducing another recipe. No capture, external write or code is authorized by this draft.

## 2. Intended future edit surfaces

| Surface | Change |
| --- | --- |
| `packages/ui/src/molecules/tip-card/{types.ts,useTipCard.ts,TipCard.tsx}` | Inline variant and CVA branching; keep the default output. Raise article as before; overlay-only media well and a single caption layer; no duplicated caption content. `index.ts` and public barrel unchanged. |
| `packages/ui/src/molecules/tip-card/{TipCard.test.tsx,TipCard.stories.tsx}` | Focused passive/overlay and preservation cases; overlay, long label and #617 composition coverage, no workaround styling in stories. |
| `packages/tokens/src/theme.css`, `packages/tokens/tests/token-contract.test.mjs` | Only after explicit confirmation: add the semantic scrim token in the source, verify native and Tailwind outputs and contract/contrast facts. Update its token reference as needed. Never hand-edit generated `tokens.css`; do not change existing token values/registers. |
| `packages/ui/src/lib/{storybook-docgen,storybook-controls,storybook-css}.test.ts`, `scripts/{package-exports,package-consumption,design-system-artifact,prop-naming}.test.mjs` | Verify extracted/installed control, emitted styles, packed old and new SSR/client, and token/prop artifact and naming pins. |
| Parent integration | `skills/_shared/prop-naming.json` and generated `docs/prop-naming.md`, `scripts/catalog_data.py` and generated catalog, generated `packages/system/{design-system.json,system.md}`, affected changelogs and v0.2 evidence. Approve exact integration scope with the plan; share one integration writer with #617 and other issues. |

No changes to PhotoFrame, Badge, Carousel, ProjectCard, legacy styles, token build entries, manifests, public export inventory or website code are expected.

## 3. Implementation and test-first sequence

1. **Presentation and semantics (TC-01/02/04).** RED: with the new variant expect just one PhotoFrame and heading, same names and meaningful alternative, badge/blank cases, and a single caption in the overlay media stage. Confirm default/unknown layouts, invalid title, relationships, passivity and outer placement still hold. GREEN: resolve `overlay` in `useTipCard`, consume it before native spread, keep one JSX recipe for the badge/title, and use the new grouping only in overlay. Preserve `eg-tip-card` and `eg-tip-card__cap`. Keep per-part `cn()` and original `PhotoFrame ratio={2 / 3}`; no direct manipulation of its internal image.
2. **Recipe and reflow (TC-02/03).** RED: on production CSS prove the new variant is distinguishable, text is backed once, and controls/preferences cannot put title ink on an unprotected bright area. Include long words, narrow host and failed-image reservations. GREEN: inside the unchanged raised article, compose a radius-clipped isolated media well; use static intersecting grid tracks so the PhotoFrame and the inline wrapping caption share a bounded lower row. Start with an existing overlap step (`--space-16`) that leaves an uncovered image area at supported widths: top track determined by the 2:3 media, shared track overlaps, text exceeding it claims a normal-flow bottom track. Below the image the well is still present. Verify the chosen track sizing keeps the photo ratio and padding in actual CSS. No measured overflow logic, absolute clamping of text or duplicate heading. Paint the caption once from the confirmed token with opaque `surface-0` fallback; reduced transparency and forced colors use the agreed solid result. Test on full white/black, a busy fixture and broken media, with foreground, on-badge ink and backing resolved. Do not stack the legacy background image with the new backing.
3. **PRESERVE.** Default cover/below-caption, crop, named article and no action remain unchanged; legacy TipCard, PhotoFrame and other cards retain their paint. Record behavior/CSS evidence separately: jsdom cannot prove which caption bounds intersect media or the actual composited contrast. Assert stable markers and specific merge/cascade invariants, not full class strings.

## 4. Documentation and integration

Use English JSDoc for the new `variant` (`@control select`, bare `@default default`); no optional default args injected into `Default`. Autodocs on the real component, type metadata via `@storybook/react-vite`, no manual `argTypes`, `play` or adapter. Planned `Overlay`, `OverlayLongLabel` and an overlay-in-#617 rail example; browser verifies the actual select/widget and the tested layout. Assert zero diagnostics in the installed metadata pipeline.

Append a `visual-treatment` registry usage and review/rehash **all** usages citing TipCard `types.ts`. The existing `cover-badge` exception is not reissued; no semantic receipt or approval status changes. Regenerate docs, catalog and system artifact from source and assert the shipped recipe/type/token facts, not just the presence of utilities in a story's CSS. New token documentation and count/parity pins must reflect the single new role, not widen modal or #608 paints.

## 5. Planned validation and owner review

Future commands only, focused first in the approved implementation worktree:

~~~sh
pnpm exec vitest run packages/ui/src/molecules/tip-card/TipCard.test.tsx --maxWorkers=2 --no-cache --configLoader runner
pnpm exec vitest run packages/ui/src/lib/storybook-docgen.test.ts packages/ui/src/lib/storybook-controls.test.ts packages/ui/src/lib/storybook-css.test.ts --maxWorkers=2 --no-cache --configLoader runner
~~~

Then, as authorized: `pnpm test:tokens`, `pnpm typecheck`, `pnpm lint`, `pnpm test` (include PhotoFrame/Badge regression and #617), `pnpm props:check` / `pnpm test:props`, `pnpm props:docs`, `PYTHONDONTWRITEBYTECODE=1 python3 scripts/build_catalog.py`, `pnpm artifact --write` and `pnpm system:docs`, then `pnpm artifact --check`, `pnpm system:check`, `pnpm test:artifact`, `pnpm build`, `pnpm test:package-exports`, `pnpm test:package-consumption` and `pnpm storybook-build`. Packed consumption requires approved fixture/cache access; verify React 18.3.1 and 19.3.0 client and SSR with shipped CSS and no consumer Tailwind compiler, plus Tailwind entry parity for the confirmed token. Tests that only find CSS selectors do not prove actual cascade.

Browser: record image and caption bounds, cover aspect/crop, wrap, clipping, contrast ≥4.5:1 in ordinary text, solid fallback, reduced motion/transparency and forced-color legibility in Pulso and Grafito at normal and narrow/200% zoom. Use the real #617 rail to check the current frame and scrollport keep text/focus readable at #612 sizes. Compare legacy, default and variant with the shipped CSS; no CSS patch in the consumer. [Visual reference/capture](../../../design/README.md) requires separate authority; capture the component zone and compare an approved baseline, not current implementation assumed as a design source. Observations and owner Storybook verification are pending; obtain them before per-issue PR delivery.

## 6. Size and risks

Estimate **430–570 authored changed lines**: 65–90 component/confirmed token source, 170–230 behavior/contrast/CSS tests, 115–155 stories, metadata and packed fixtures, 80–95 integration/evidence; generated files excluded. Suggested slices: overlay and confirmed token with RED/GREEN; rail/packed proofs, integration and owner review.

Risks: too-light or duplicated scrim, legacy absolute caption and transform leaks, lost ratio or clipped long text at web type scale, and divergence of native/compiled tokens. Stop if any required geometry, contrast or dependency assumption fails; do not drop the test case or reuse #608 card alpha for arbitrary imagery.
