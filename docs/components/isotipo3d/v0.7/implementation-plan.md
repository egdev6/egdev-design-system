# Isotipo3D v0.7 — implementation plan (#642)

Status: Approved by the owner on 2026-11-30 (spec and implementation plan, odd/tasks/website-backlog-v2.md, L17).

- **Contract authority:** [Local v0.7 draft](spec.md), `contentSHA256: 46eb23f82c2b6a54387f8a734fd24f83ce59448d26be8b1a758f181e423515e8`; cataloging, recipe and VIS-01/02 approval pending. [ODD T9, S1–S5](../../../../odd/tasks/website-backlog-v2.md#specs). Conditional feasibility plan, not implementation-ready.
- **Plan identity:** `contentSHA256: 4919e6a83ba9c4a7063134a43f5aa36743456aacf40cd27e5dd010a6f660d55c`; SHA-256 of UTF-8 LF bytes from the `## 1. Authority and gates` line through EOF including final LF; header metadata excluded.

## 1. Authority and gates

1. Confirm #608's `feat/608-web-register` integration in the shipped token CSS: initial exact document scope, supported value and no token in the unsupported branch. Either native or Tailwind mode failing this prerequisite is a blocker; no local substitute.
2. Approve G1's scoped renderer/host paint exception, fallback policy and referenced visuals for the exact v0.7 spec first. Then re-pin and approve this plan. Coordinate, but do not require, #641; check both placement routes if both are available. Captures, website upgrade, owner Storybook approval and per-issue PR have separate gates.

## 2. Intended future edit surfaces — not currently authorized

| Path | Planned responsibility |
| --- | --- |
| `packages/effects/src/atoms/isotipo3d/isotipoScene.ts` | Private creation option to skip the existing sprite, default exactly legacy. Keep pose/fit/projection, shaders, ownership and quality behavior. |
| `packages/effects/src/home-template/types.ts`, `useHomeTemplate.ts` | Static canvas-only filter and preference utility rules; select the private renderer option from the initial host document's register as part of existing scene setup. |
| `packages/effects/src/atoms/isotipo3d/isotipoScene.loader.test.ts`, `isotipoScene.projection.test.ts`, `packages/effects/src/home-template/HomeTemplate.isotipo.test.tsx`, `HomeTemplate.stories.tsx` | Verify private engine resource and failure boundaries through existing fixture patterns, mounted public behavior, and a projected finish story. |
| `scripts/package-exports.test.mjs`, `scripts/package-consumption.test.mjs`, `packages/effects/README.md`, `packages/effects/CHANGELOG.md` | Confirm scanner/packed CSS and unchanged typing/exports; document register and fallback, and note the issue's bounded change. Parent owns integration paths. |

Do not edit the two public barrels, public Isotipo3D implementation or types, renderer mask recipe, director, #585 ladder, tokens, legacy CSS, registry or dependencies. Existing style input already scans HomeTemplate `types.ts`. **No stylesheet** or new internal module, canvas or filter wrapper.

## 3. Design of the change

- Use the existing alpha canvas and final projection. In the exact Pulso document, opt the factory out of building the halo texture/material/sprite, and guard updates and disposal for absence. Do not change any legacy renderer call site's argument or execution path except the approved opt-in. The host scope read is at scene setup only, not a per-frame style read; the selector must match it without a new public state marker or global write.
- Scan a static CVA utility emitting the register-scoped `filter: drop-shadow(var(--shadow-pulso-glow))` and equally scoped `filter: none` overrides for reduced transparency and forced colors. Explicitly verify cascade precedence and absence off-scope. With the token missing or the filter unsupported, the result must be no filter. Do not parse the tuple into WebGL colors, grow the mask or replace a missing token; check the same single filter and no shadow on the surrounding parts.
- Preserve SSR/fallback and zero-target opacity, restore whatever baseline renderer state previously needed cleanup, and keep #585 suspension/caching. Avoid a new GPU pass or always-on full viewport repaint if the browser trace shows the CSS filter cannot stay within the agreed presentation budget.

## 4. Test-first sequence

| Stage | Planned evidence |
| --- | --- |
| RED — ISO7-01/02 | Mount public HomeTemplate in isolated opted/unopted documents; catch a legacy sprite allocation in the selected projected route, and lack of the scoped emitted filter on the base. Check that the mark still draws when the sprite is absent, `getContext('2d')`-only sprite failure cannot disable that route, and no glow reaches the user fallback. Browser proof covers actual computed filters on/off and expected optical falloff. |
| GREEN | Repeat targeted scene/host and emitted-CSS checks against the approved branch. Verify missing-token, unsupported filter and preferences in comparable packed documents, with no errors, displacements or altered focus behavior. |
| PRESERVE — ISO7-03/04 | Use the public standalone and non-Pulso paths with the existing default input; compare paint/render data, role/gesture behavior, lost-context recovery and cleanup. Recheck #585 suites and reduced-motion/zero/offscreen/hidden paths. On the same GPU-backed browser, compare matched warm scroll traces with the approved filter on and disabled (keeping the sprite off in both diagnostic runs); report p95 presented-frame interval, stalls over 50 ms and long-task counts. New recurrent scroll stalls block delivery pending owner review. |

## 5. Stories, checks and delivery

Add a `ProjectedGlow` HomeTemplate story with neutral scenes; leave default and standalone stories/controls untouched. Run register comparisons in isolated preview documents, chosen at first paint, not by altering the shared Storybook manager. Capture after authorization in the exact reference conditions for VIS-01/02; record forced-colors and contrast checks separately from screenshots. Unavailable comparable visuals remain Not evaluated.

Future checks, not run for this draft:

```sh
pnpm test packages/effects/src/atoms/isotipo3d packages/effects/src/home-template
pnpm typecheck
pnpm tokens
pnpm --filter @egdev/effects build
pnpm test:package-exports
EGDEV_CONSUMER_OFFLINE=1 pnpm test:package-consumption
```

Check CSS from the installed scanner and packed native mode (no Tailwind compiler) as well as the Tailwind preview and supported React peer matrix. Verify no shape or export drift in `dist/index.d.ts`. Owner verifies the bounded finish in Storybook before the issue PR.

**Size:** Medium, roughly 150–240 changed handwritten lines including behavioral/preserved cases and stories; 1–2 engineering days after register integration and approvals. **Risk/stop:** alpha confinement seam, feature/cascade mismatch and full-viewport filter cost on wide/DPR-heavy viewports. Stop if eliminating them needs a new shader/pass, enlarged paint surface, token/dependency or public prop; return for a revised recipe and evidence route.
