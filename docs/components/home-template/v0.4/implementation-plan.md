# HomeTemplate v0.4 — implementation plan (#644)

Status: Approved by the owner on 2026-11-30 (spec and implementation plan, odd/tasks/website-backlog-v2.md, L17).

- **Contract authority:** [Local v0.4 composition draft](spec.md), `contentSHA256: 50db5420254b73fb369469210bc4cad6a1f85a98ce0e7166832a2a58e1377850`; cataloging, recipe and VIS-01/02 approval pending. [ODD T9, S1–S5](../../../../odd/tasks/website-backlog-v2.md#specs). Conditional feasibility plan, not implementation-ready.
- **Plan identity:** `contentSHA256: bc00c8c0ea0191b7533fdda6f0426a9482bbb214683adbd3ebc526a1cce3b1a9`; SHA-256 of UTF-8 LF bytes from the `## 1. Authority and gates` line through EOF including final LF; header metadata excluded.

## 1. Authority and gates

1. Use a base with the shipped #608 document register and ambient canvas mapping. Verify actual black backdrop, transparent reading section, existing vignette and visible `read` streaks before proposing anything extra. Inspect the reported About composition only with read access agreed by the owner; do not infer an engine bug from the issue.
2. Recover the exact approved v0.4 spec, chosen route and any approved VIS hashes; re-pin this plan for separate approval. If reuse already satisfies the outcome, use the smaller route. If the proposed static accent fails and remedy needs a new role/values, return for owner confirmation before any token or CSS scope change. Grain is excluded on every route.
3. Preview/capture, site changes, owner Storybook verification and per-issue PR have independent gates. This draft grants none.

## 2. Intended future edit surfaces — not currently authorized

| Path | Planned responsibility |
| --- | --- |
| `packages/effects/src/home-template/HomeTemplate.stories.tsx` | Example: `ReadingAtmosphere`, with neutral content, a single local decorative SVG and neighboring sections to show scope. Use existing SectionShell and effect profiles. |
| `packages/effects/README.md` | Publish the approved composition/opt-in and fallback guidance, not a new export. |
| Website host and chosen reading section | Separately authorized adoption: validate initial #608 scope and current vignette/streaks; add art only to the designated section if required. Keep product data and section id in the host. |

No production TS/CSS or Canvas/WebGL changes expected for DS; no token, dependency, generated artifact, stylesheet, registry, package barrel or new observer. No additive styling on an `eg-*` selector. Existing test paths are verification inputs, not assumed edit authority.

## 3. Design of the change

- Confirm that the reported gap is in the actual rendering, not absent register styles, nontransparent old Grafito reading fill, an inactive ambient zone or an unbuilt package. Reuse the existing vignette; use the standard director settings and keep the ambient profile as already defined. If fixing the gap instead needs a runtime change, name the exact failing witness and get separate scope.
- For the static accent, compose one decorative SVG as a local layer under content with only its own viewport clipped. Use existing `SectionShell` stacking/ordinary host placement, a static token-backed hairline stroke scoped to the exact document root and the approved reduced-transparency/forced-colors fallbacks. Bind no animation or enter/exit event. Use native SVG geometry on the consumer's art, not inline style or computed placement of any DS part. No new interaction or focusable nodes.
- Use static token utilities where the example/host CSS is compiled. Show in the packed native preview that the vignette comes from published effects CSS with no compiler in the consumer; for the optional host art, supply the already-compiled fixture/host stylesheet separately and label it as host-owned. Do not assert the DS package exports the SVG or its local styling.

## 4. Test-first sequence

- **No DS behavior RED expected:** the shipped vignette and engine already supply their invariant; verify via existing public tests and a packed register baseline. Do not fabricate a missing-vignette failure or edit the particle engine. For the authorized host art route, first observe the About-local line visibility witness fail on the same host without art; then compare the static composition at controlled scroll, viewport and backdrop (HT4-01/02).
- **PRESERVE:** compare Grafito/missing/unknown/nested scope, reduced transparency, forced colors, no JS, reduced motion and unavailable 2D/WebGL. Confirm one vignette, no new frame work or listeners, no grain, unchanged heights/handoff and untouched section focus/click/tab order. In-view/out-of-view comparisons and contrast use real computed paint, not jsdom class strings.
- If the no-art baseline passes the requested perceptual outcome and owner accepts it, there is no meaningful art RED; deliver the reuse recipe and baseline evidence instead.

## 5. Stories, checks and delivery

Use Storybook autodocs, `Meta`/`StoryObj` and existing API/Controls; no `play`, manual `argTypes` or shared preview-root overrides. Use isolated preview documents and check the same source revision, scrolling position and preferences for VIS-01/02. Contrast, hit testing and no extra frame work require separate evidence. Future commands only:

```sh
pnpm test packages/effects/src/home-template packages/effects/src/ambient-background
pnpm typecheck
pnpm tokens
pnpm --filter @egdev/effects build
pnpm test:package-exports
EGDEV_CONSUMER_OFFLINE=1 pnpm test:package-consumption
```

Check actual packed cascade and CSS emission; compare no-compiler and Tailwind-consumer modes using the same scope. Record functional and browser evidence separately, with the owner Storybook gate before the issue PR.

**Size:** Small, about 60–110 changed handwritten example/doc lines, 0.5–1 engineering day after scope/visual choice, plus small separately authorized host composition. Reuse-only is smaller. **Risk/stop:** hard-to-see streaks vs competing signal, weak content contrast, site-only backdrop/cascade error or clipping of foreground. Stop if fixing that requires a new token, shared art component, second canvas, a wider layout change or animated behavior.
