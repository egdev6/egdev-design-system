# HomeTemplate v0.3 — implementation plan (#641)

Status: Approved by the owner on 2026-11-30 (spec and implementation plan, odd/tasks/website-backlog-v2.md, L17).

- **Contract authority:** [Local v0.3 draft](spec.md), `contentSHA256: 8ae3ed6bc820c109f343f58c9dcfc84f017110503864c4ef6487f9c31b754ada`; cataloging, spec and VIS-01/02 approval pending. [ODD T9, S1–S5](../../../../odd/tasks/website-backlog-v2.md#specs). Conditional feasibility plan, not implementation-ready.
- **Plan identity:** `contentSHA256: a4b2a7847a0f8e5f885b6cfd8b5f18821e80b684abc6105bd406906bbd7b13ba`; SHA-256 of UTF-8 LF bytes from the `## 1. Authority and gates` line through EOF including final LF; header metadata excluded.

## 1. Authority and gates

1. Confirm the slot-relative interpretation, midpoint/pose rules, naming and opt-in compatibility boundary in the [spec](spec.md). Recover the exact approved snapshot, the prior effective travel contract and adopted visual hashes, then re-pin and approve this plan separately. #641 is independent of #642–#644 and adds no register selection or dependency.
2. Start on a base retaining [#585](../../../../odd/tasks/effects-main-thread-585.md) lifecycle and budgets and the v0.2 anchor layout API. Authorize preview/browser capture, website adoption and any later per-issue PR separately. No production implementation or capture is authorized by this draft.

## 2. Intended future edit surfaces — not currently authorized

| Path | Planned responsibility |
| --- | --- |
| `packages/effects/src/home-template/types.ts`, `useHomeTemplate.ts`, `homeTravel.ts` | Add one inline prop union, normalize it before native forwarding, choose the fixed endpoint and projection using existing measured geometry. Preserve the travel branch and the shared paint/stop/cleanup path. |
| `packages/effects/src/home-template/HomeTemplate.isotipo.test.tsx`, `HomeTemplate.lifecycle.test.tsx`, `HomeTemplate.frameBudget.test.tsx`, `HomeTemplate.stories.tsx` (same folder) | Public-interface regressions, mode switching, unchanged suspension/quality behavior and a `FixedAnchors` story. Existing `homeTravel.test.ts` stays as travel preservation coverage. |
| `packages/ui/src/lib/storybook-docgen.test.ts`, `packages/ui/src/lib/storybook-controls.test.ts`, `scripts/package-consumption.test.mjs`, `scripts/package-exports.test.mjs` | Parent-owned public Controls and packaged type/SSR checks. |
| `skills/_shared/prop-naming.json`, generated `docs/prop-naming.md` and `scripts/prop-naming.test.mjs` | Only after convention approval: verified usage and re-reviewed whole-file evidence for affected existing entries. Regenerate; do not hand-edit the reference. |
| `packages/effects/README.md`, `packages/effects/CHANGELOG.md` | Document opt-in, default, slot semantics and release note. Review deltas in generated catalog/system data; refresh through existing generators only if needed and separately authorized. |

Keep `HomeTemplate.tsx`, `HomeTemplateAnchor.tsx`, both barrels, both shared engines, `homeDirector.ts`, `frameBudget.ts`, className metadata, tokens and manifests unchanged. **No stylesheet** or new internal module. Consumer opt-in is a separate follow-up, not a path granted here.

## 3. Design of the change

- Normalize only the proposed `fixed` value to the new route; omission and everything else take the existing `computeTravel` path. Reuse the director's resolved endpoints, mobile gate and band fraction. Choose one eligible endpoint before reading its anchor; for two 3D sides use the existing midpoint ordering. Missing/invalid geometry on that side is not permission to fall across to another slot.
- Keep fixed projection math in `homeTravel.ts`: reuse validation, the existing projection pad/feather recipe and `projectionVisible`; no hero offset, coordinate interpolation or dynamic CSS. Derive a stable base from the renderer's existing static scene-pose rule, then let its existing elapsed-time intro/idle run. Under reduced motion dispatch the selected scene through the existing static render route with no animated pose override.
- Reuse the current registration, invalidation and paint-readiness machinery. Clear stale frames/fallback readiness on a change of slot, mode or valid generation; gate paint completion by its current selection and visible projection. Do not add a loop, force layout every frame, reset the per-mount adaptive quality ladder or add scroll/viewport listeners. Preserve the existing scroll/resize and measured CSS-motion notifications.
- Place English JSDoc on the public field: `@control select`, bare `@default travel`; explain slot-relative position and no DOM forwarding. Do not fabricate metadata, a new barrel type or a manual Controls override.

## 4. Test-first sequence

| Stage | Planned evidence |
| --- | --- |
| RED — HT3-01/02 | Render public HomeTemplate/Anchor with two distinct boxes and a controlled clock/WebGL fixture. At two scroll offsets compare projection relative to the chosen box and pose for the same scene. Test before/at/after midpoint in both directions, one eligible endpoint, fallback markers and callback sequence. The existing travel implementation must fail the fixed expectations. |
| RED — HT3-03/04 | Check a missing/invalid or unpainted selected anchor, mobile gate, reduced-motion toggle, offscreen reentry and prop switch. Assert no stale output or unrelated fallback hide, expected layer targets and no spurious identity callbacks. Bind clocks and assert terminal output, not merely a helper return. |
| GREEN | Implement the bounded projection route; rerun the focused suites and the failing browser witnesses. Use actual WebGL/CSS for position and optical claims; jsdom does not prove either. |
| PRESERVE — HT3-05 | Omitted, explicit travel and invalid runtime setting must match existing interpolation, hero parallax, two-anchor readiness and callbacks at the same timestamps. Compare the standalone 3D and ambient fixtures and conventional packed consumers unchanged. Recheck #585 offscreen, hidden, zero and reduced-motion behavior and no new layout reads in a stable frame loop. |

## 5. Stories, checks and delivery

Add `FixedAnchors` beside unchanged `TwoAnchorTravel`. Use existing story args for required/examples only; no `play` or manual `argTypes`. Verify extracted enum/default, zero owned metadata diagnostics, installed Controls enhancer and actual select widget. Run permitted tests on the approved base first, then RED/GREEN with exact counts; these are **future** checks only:

```sh
pnpm test packages/effects/src/home-template
pnpm test packages/ui/src/lib/storybook-docgen.test.ts packages/ui/src/lib/storybook-controls.test.ts
pnpm props:check
pnpm test:props
pnpm typecheck
pnpm tokens
pnpm --filter @egdev/effects build
pnpm test:package-exports
EGDEV_CONSUMER_OFFLINE=1 pnpm test:package-consumption
```

Check CSS emission from the existing static build and the packed React 18/19 consumer without a Tailwind compiler. After separate browser approval, capture VIS-01/02 at equivalent conditions, compare slot-relative behavior and confirm no handoff overlap or input/focus changes. Save observed evidence and deviations rather than substituting screenshots for deterministic tests.

**Size:** Medium, roughly 220–350 changed handwritten lines including tests/stories, excluding generated evidence; 1–2 engineering days after approvals. **Risk/stop:** wrong “fixed” coordinate frame, two-anchor ownership/fallback races, sticky/mobile remeasurement, or #585 regressions. Stop if fixed-to-slot cannot meet the agreed reference without adding viewport pinning, a second WebGL context, a new layout mechanism or a scope change. Owner verifies the approved result in Storybook before the issue PR.
