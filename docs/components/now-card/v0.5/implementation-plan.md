# NowCard v0.5 — implementation plan (#639)

Status: Approved by the owner on 2026-11-30 (spec and implementation plan, odd/tasks/website-backlog-v2.md, L17).

- **Contract authority:** [NowCard v0.5 draft](spec.md), `contentSHA256: d985604138b43fb557abba7e0986613f6504f11dbb0642149b05e4c6423602b9`, VIS-01/02 Pending. [ODD T9, S1–S5](../../../../odd/tasks/website-backlog-v2.md#specs). Conditional feasibility draft; not an approved plan for an unapproved spec.
- **Plan identity:** `contentSHA256: ab77bbd60b9bb82cd438911c7400686467c429f07bf9ea8ea029c115588ea509`. Hash the UTF-8 LF payload from the exact `## 1. Authority and gates` heading through EOF including the final LF; header metadata is excluded.

## 1. Authority and gates

1. Recover the cataloging and exact approved v0.5 spec, including the limited v0.4 reopening, supported token route, resolved icon role and any adopted visual hashes. Re-pin the plan after decisions change any assumption.
2. Start from v0.4 / #564 and the integrated [#608](../../../proposals/website-iv/608-web-register.md) tonal and [#612](../../../proposals/website-v/612-web-type-scale.md) type contracts. Source pins for feasibility: `feat/608-web-register` at `dc2e2dc`, `feat/612-web-type-scale` at `bb6fed7`. Verify their shipped values, not branch-local copies or overrides.
3. Approve this plan and surfaces separately. Offline fixtures, read-only browser/preview/capture access, consumer changes, owner Storybook verification and the issue-scoped PR require their own authorization. Do not edit the website from this plan or execute terminal Git or GitHub actions.

## 2. Intended future edit surfaces — not currently authorized

| Path | Responsibility |
| --- | --- |
| `packages/ui/src/molecules/now-card/NowCard.stories.tsx`, `packages/ui/src/molecules/now-card/NowCard.test.tsx` | Document and verify the chosen `WithNextDate` composition. Keep all existing v0.4 status, density and footer cases; use English example copy |
| `packages/ui/src/lib/storybook-docgen.test.ts`, `packages/ui/src/lib/storybook-controls.test.ts`, `packages/ui/src/lib/storybook-css.test.ts` | Existing metadata and emitted-CSS guards; edit only a structural expectation if the approved story change requires it |
| `scripts/package-exports.test.mjs`, `scripts/package-consumption.test.mjs` | Extend existing packed fixtures for the public date composition and the integrated register/type matrix if not already covered by prerequisite checks; do not add a harness or sample package |
| egdev-website Streaming call site | Separate consumer follow-up, not a path granted here. Confirm destination and localization, compose the date, and remove the separate text link from markup |

Keep `types.ts`, `useNowCard.ts`, `NowCard.tsx`, `index.ts` and all public barrel exports unchanged. **No stylesheet**, registry usage refresh, new prop, artifact recipe change, catalog recategorization, token, dependency, legacy style, Surface, Badge, IconButton, NowStrip or StepMeter change on this route. Stop if evidence points to a production change; first confirm whether the prerequisites or host setup are wrong.

## 3. Design of the change

Use the existing Surface calls and heading CVA with the host's document-root register. `surface-1`/`surface-0` provide the warm body and solid footer; the same `md`/`sm` title utilities receive #612's scales. No JS probe, inline style or new CSS candidate. Update the composition example only: use a complete English next-date label, `<time dateTime>` and emphasis inside `NowCardDetail`. For an approved needed destination, use one labelled existing `IconButton asChild` anchor with a decorative glyph; omit a text link entirely. For the passive choice, place a decorative `Icon` alongside the text inside the detail and supply no action. The component never treats a status word as a discriminator.

## 4. Test-first sequence

| Area | Proof strategy | PRESERVE |
| --- | --- | --- |
| Warm frame and titles (NC5-01) | On the integrated prerequisite base the same component is expected to pass. No meaningful component RED for inherited tokens; verify computed font sizes, tonal bands, edge and elevation in both CSS modes. If the title outcome fails on the integrated base, return evidence and a scoped choice before touching the title recipe | Identical v0.4 Grafito DOM and computed paints at `md`/`sm`; absent, unknown and nested-only register do not opt in |
| Streaming (NC5-02) | Add public assertions for the selected date composition, native `time`, link name/destination and tab count (or no link if passive). Reuse passing API; do not manufacture a failure for the supported shape. A real localized host link-removal change gets RED/GREEN in the later authorized consumer follow-up | Existing `WithLink`, single-action, no-footer and `WithStepMeter` compositions remain available with their original tab/order semantics |
| Layout and contract (NC5-03/04) | Probe date wrapping and selected action focus and hit area in a narrow footer; compare mixed badge/band/absent cards in a real `NowStrip` at wide and stacked widths. Check actual production CSS and package consumption | Protected article naming, rank, two densities, status/presentation resolution, layout-only merges, StepMeter and lower-band alignment remain |

## 5. Stories, controls and planned checks

Use `Meta`/`StoryObj` and autodocs with existing controls; no `play`, manual `argTypes` or default arguments masking runtime defaults. Apply Pulso to the isolated preview document root at first paint; do not alter the shared Storybook manager or rely on a nested wrapper as the register. Use existing preview/fixture access after separate authorization. Report any required additional harness path before approval.

Future commands only, from the repository root, one at a time; none ran for these drafts:

```sh
pnpm exec vitest run packages/ui/src/molecules/now-card packages/ui/src/organisms/now-strip --maxWorkers=2 --no-cache --configLoader runner
pnpm exec vitest run packages/ui/src/lib/storybook-docgen.test.ts packages/ui/src/lib/storybook-controls.test.ts packages/ui/src/lib/storybook-css.test.ts --maxWorkers=2 --no-cache --configLoader runner
pnpm typecheck
pnpm tokens
pnpm --filter @egdev/ui build
pnpm test:package-exports
EGDEV_CONSUMER_OFFLINE=1 pnpm test:package-consumption
pnpm artifact --check
pnpm system:check
pnpm storybook-build
```

Use built, installed React 18.3.1/19.3.0 consumers for SSR/client and shipped native CSS without a consumer Tailwind compiler, and also the Tailwind entry. Verify both title steps, mixed strip/footer geometry, no added links or focus stops, readable footer and status ink, forced colors and reduced motion. Compare against agreed reference crops only after source, dimensions, fonts and preferences are recorded and the owner adopts the hashes. No capture, render or contrast result is claimed here.

## 6. Size, slices and stop

**Small: ~60–130 authored lines** of stories and checks on the recommended reuse route; no production implementation delta, excluding the separate consumer change. Prove the prerequisite styles and current behavior, document/pin the composition, then run packed and owner Storybook checks. No commit is prescribed.

Risks: larger inherited body/metadata steps can change wrap points and footer height; an icon anchor can clip its focus ring or hit target in the compact frame; a visible stream link may be a required destination. Stop if NC-D1–D3 are unresolved, integrated tokens do not deliver the title/paint outcome, the chosen icon loses required semantics, or a proposed fix needs new API, layout, token or CSS authority. Report missing comparable visual evidence separately.
