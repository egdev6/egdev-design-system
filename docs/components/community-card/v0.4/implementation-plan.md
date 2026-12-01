# CommunityCard v0.4 — implementation plan (#640)

Status: Approved by the owner on 2026-11-30 (spec and implementation plan, odd/tasks/website-backlog-v2.md, L17).

- **Contract authority:** [CommunityCard v0.4 draft](spec.md), `contentSHA256: 264fc78796db260ab6cdfab60339e480451564bfdc8f8d1b54061c7cb13d9130`, VIS-01/02 Pending. [ODD T9, S1–S5](../../../../odd/tasks/website-backlog-v2.md#specs). Conditional feasibility draft; not an approved plan for an unapproved spec.
- **Plan identity:** `contentSHA256: 95282cd7b495c729c055e917f2ee2afd2ffe362c0cccf12e4eade6e109b0d70b`. Hash the UTF-8 LF payload from the exact `## 1. Authority and gates` heading through EOF including the final LF; header metadata is excluded.

## 1. Authority and gates

1. Start after integrated [#397 v0.3](../v0.3/spec.md) (`0c56aaa` on the implementation branch), [#608](../../../proposals/website-iv/608-web-register.md) (`dc2e2dc`) and [#612](../../../proposals/website-v/612-web-type-scale.md) (`bb6fed7`). Reinspect actual exports, mark sources, styles, registry revisions and protected tests on that base; do not copy branch changes into this issue.
2. Record cataloging and exact v0.4 spec approval, including CC-D1's resolved signature scope, CC-D2's title fit/column and CC-D3's visual status; recover hashes and exact approved Material recipe. Re-pin this plan for the selected route. If a separate switch is needed, approve the `CommunityCard.variant` name/use and `default`/`featured` values under `visual-treatment` before code (no global convention amendment).
3. Approve the plan, exact implementation surfaces and checks separately. Preview/capture access, offline fixture installs, any consumer composition/asset change, owner Storybook visual verification and the issue-scoped PR are separate gates. This draft grants none of them and does not authorize token changes, commits or GitHub writes.

## 2. Intended future edit surfaces — not currently authorized

| Path | Responsibility |
| --- | --- |
| `packages/ui/src/molecules/community-card/types.ts` | Static root-scoped band/title recipes and guarded signature glow. On the explicit route only, add the inline `variant` union with English JSDoc, `@control select` and `@default default` |
| `packages/ui/src/molecules/community-card/useCommunityCard.ts` | Keep `surfaceVariants` and per-part `cn()`. On the explicit route only, normalize `variant` (`featured` or `default`) before forwarding and select the glow recipe; no root lookup or mark logic changes |
| `packages/ui/src/molecules/community-card/CommunityCard.test.tsx`, `packages/ui/src/molecules/community-card/CommunityCard.stories.tsx` | Keep existing defaults, action and #397 tests/stories; add isolated `PulsoCommunity` and same-content narrow/fallback probes |
| `packages/ui/src/lib/storybook-docgen.test.ts`, `packages/ui/src/lib/storybook-controls.test.ts`, `packages/ui/src/lib/storybook-css.test.ts`, `scripts/package-exports.test.mjs`, `scripts/package-consumption.test.mjs` | Prove relevant metadata, real utility emission, SSR/client and CSS behavior using current fixtures. Do not fork the #397 pins or introduce a harness |
| `skills/_shared/prop-naming.json`, `docs/prop-naming.md`, `packages/system/design-system.json`, `packages/system/system.md` | Parent-owned evidence refresh and approved generation for the bounded delta; no hand-edited outputs |
| egdev-website Community grid | Separate consumer follow-up, not a path granted here. Verify the approved column and select at most one signature if explicit. No art addition or swap under #640 |

Retain `CommunityCard.tsx`, `index.ts` and the UI barrel; preserve the #397 image exports and implementation in all cases. **No stylesheet** or additional internal module. No shared primitive, legacy CSS, token, manifest or layout primitive changes. No catalog recategorization; a generated catalog note requires separate parent approval.

## 3. Design of the change

Apply only static production CVA candidates under `:root[data-eg-register="pulso"]`, keeping existing `surface-1`/`surface-2` via Surface. Remove the bottom border of the band without changing its border-box height or mark slot; keep the outer hairline and tonal boundary. Use `text-heading-section` on the title there while retaining natural wrapping and the current foreground/family. Scope must win against the existing base utilities and legacy layer independent of JSX class order. Do not copy reference pixels or add a new breakpoint.

On the register-only route, enable the local frame glow under the root scope within the approved single-signature scene. On the explicit route keep quiet/default and CSS-scoped `featured` choices; do not forward `variant` or create a state marker. In both, compose the existing light edge and two-layer elevation with one `--shadow-pulso-glow`. Prove the fallback when the glow variable does not resolve: an invalid high-precedence `box-shadow` can erase the base shadow instead of reverting. Retain the base when unsupported or reduced-transparency/forced-colors conditions suppress decoration. No inline values, hand-written shadow tuple, token override, shared Surface change or replacement of focus. If a compliant static fallback cannot ship, stop for a spec/plan amendment.

## 4. Test-first sequence

| Area | RED and GREEN | PRESERVE |
| --- | --- | --- |
| Band and title (CC4-01/03) | On v0.3 + #608/#612 the inner divider still paints and the fluid section recipe remains. First assert no bottom line and the fixed title step in the integrated Pulso CSS/browser fixture, with actual text rects at the approved desktop measure. Then add scoped recipes and verify wide fit and narrow wrapping | Grafito divider and fluid step, band heights with/without mark, 48rem rules, long unbroken full text, missing/unknown/nested-only cases and recognized layout merges remain |
| Signature (CC4-02) | Assert the chosen root's glow is present with the existing light edge/elevation, exactly one signature in the approved fixture. For the explicit route cover accepted values, default/invalid fallback and no leaked native `variant` before adding the prop | Grafito, quiet peers, absent token, unsupported feature, reduced transparency and forced-colors retain the appropriate baseline; never use decoration as focus |
| Mark/action and package (CC4-04/05) | Add only necessary production CSS/metadata/packed pins for emitted root selectors and the selected API. Verify with real docgen and installed enhancer (no diagnostics) and browser Controls, including select order and constant default if explicit | Existing raw/custom/#397 marks, allowed image behavior, named article and full heading, action-only tab stop, pinning and public exports remain on React 18/19 |

Prove browser paints and geometry rather than full class snapshots or jsdom layout. A narrowing/zoom failure, unexpected eyebrow overlap on the #612 base, clipped halo or clipped focus/target is a stop, not approval to add dimensions/inline geometry or change mark fit.

## 5. Stories, derived outputs and planned checks

Use `Meta`/`StoryObj` and autodocs. No `play`, manual `argTypes` or default-arg substitution; provide the featured option only in the approved example. Set Pulso on an isolated preview document root at first paint, not on a shared manager or a descendant. Review actual `variant` widget, defaults and required props through the existing pipeline and preserve the #397 native image metadata. Review and refresh all registry source revisions referring to `types.ts`; on the explicit route append one scoped `visual-treatment` usage only. Regenerate only impacted outputs through existing generators; no approval-hash change for a usage.

Future commands only, from the repository root, one at a time and only if authorized; none ran for these drafts:

```sh
pnpm exec vitest run packages/ui/src/molecules/community-card --maxWorkers=2 --no-cache --configLoader runner
pnpm exec vitest run packages/ui/src/lib/storybook-docgen.test.ts packages/ui/src/lib/storybook-controls.test.ts packages/ui/src/lib/storybook-css.test.ts --maxWorkers=2 --no-cache --configLoader runner
pnpm props:docs
pnpm props:check
pnpm test:props
pnpm typecheck
pnpm tokens
pnpm --filter @egdev/ui build
pnpm test:package-exports
EGDEV_CONSUMER_OFFLINE=1 pnpm test:package-consumption
pnpm artifact --write
pnpm system:docs
pnpm artifact --check
pnpm system:check
pnpm test:artifact
pnpm test:system
pnpm storybook-build
```

Run generation only on approved surfaces. Compare real packed React 18.3.1/19.3.0 SSR/client with native CSS and no consumer Tailwind compiler, plus Tailwind mode. In authorized browser runs use the same wide/narrow props and loaded fonts; record actual content width, text rects, band height, scroll widths, computed shadows and contrast; exercise supported fallbacks, reflow and keyboard focus. Obtain separately authorized comparison crops and matching conditions under the [capture guide](../../../design/README.md) before owner visual sign-off; missing visuals stay Not evaluated, not passed by computed styles.

## 6. Size, slices and stop

**Medium: ~150–280 authored lines for register-only; ~200–340 if the explicit variant is needed**, excluding generated outputs and the separately owned website change. Separate recipe/contract tests, stories/browser checks, and parent-owned packaging/metadata integration; no commit is prescribed.

Risks: co-visible signatures, unsupported or absent glow invalidating all shadows, scope leakage/layer precedence, a viewport wider than the actual content column, and #397/#612 integration changing space available to the fixed band or title. Stop if CC-D1–D3 are unresolved, #397 or the packed token bases are unavailable, a single signature/one-line wide fit and accessible narrow reflow cannot coexist, exact picture verification is blocked, or verification needs new token, stylesheet, breakpoint, mark or API authority. Do not merge a tint-only subset as completion of #640 without a new owner decision.
