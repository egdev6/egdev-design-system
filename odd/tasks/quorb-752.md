# #752: AppIcon xs and a 10px micro text token

Quorb consumer request (egdev6/quorb#386). Read `gh issue view 752 --comments` before work. Plans go in the commit.

## Specs

- S1 (#752): "Quorb's provider logo monogram (`.logo__mono`) renders at fixed 10px (2-letter) and 8px (3-letter) ... Need: a published smaller text token (10px and 8px, or a documented smaller step) so the exceptions can be removed."
- S2 (owner, L2): "AppIcon xs + un token de 10px (recomendado)": Quorb adopts AppIcon; add AppIcon size `xs` (20px frame) and a single `--text-micro` token of 10px (with the usual line-height/weight/letter-spacing companions following the existing --text-* pattern) used only by decorative monograms; no 8px step — three-letter monograms render at 10px with tighter tracking. The token addition in packages/tokens/src/theme.css is owner-approved.
- S3 (owner, L3): widen the #761 size policy to `xs | sm | md | lg | xl` (same rule: contiguous ascending subset) in skills/_shared/component-contract.md and the `preset-dimensions` registry convention (amend with `pnpm props:receipt`, quoting L3); AppIcon becomes `xs | sm | md | lg` with no exception.
- S4 (repo rules): AGENTS.md; prop-naming registry; new AppIcon spec version; English artifacts.

## Tasks

- T1 — S1–S4 token, AppIcon xs, tests, docs — worker — complete

### T1 evidence

- [AppIcon v0.2 delta](../../docs/components/app-icon/v0.2/spec.md) and [implementation plan and evidence](../../docs/components/app-icon/v0.2/implementation.md). `--text-micro` ships at 10px in both registers, equivalent to 12.5px × 0.8 under #218, with no further rescale or 8px step. AppIcon uses existing spacing tokens for the 20px square.
- **RED:** 2 of 106 token tests failed for the missing recipe and utility, 7 of 5,152 Vitest tests failed for the missing frame and size metadata, and 1 of 178 naming tests failed for the old scale. All three passed after implementation.
- **L3:** `pnpm props:receipt` generated the [amendment receipt](../../docs/decisions/prop-naming-size-scale-752-approval.json) with the exact owner choice and predecessor pin. `pnpm props:rebase packages/ui/src/atoms/app-icon/types.ts` refreshed the four AppIcon usage revisions.
- **Built CSS:** The AppIcon browser fixture passed in Chrome 148.0.7778.167 without a consumer Tailwind compiler. It measured 20×20px frames and 10px fallback type in Grafito and Pulso; three letters used −0.8px tracking vs 0px for two. Radix image containment and the prior presets passed the public regression tests.

| Gate | Final result |
| --- | --- |
| `pnpm tokens` | Exit 0; native token CSS rebuilt. |
| `pnpm generate` | Exit 0; catalog, naming, system and MCP projections regenerated. |
| `pnpm generate:check` | Exit 0; generated artifacts current after build. |
| `pnpm props:check` | Exit 0; registry and view agree. |
| `pnpm test:props` | Exit 0; 178 passed. |
| `pnpm --filter @egdev/tokens run test` | Exit 0; 106 passed. |
| `pnpm lint` | Exit 0; 1,226 files checked. |
| `pnpm typecheck` | Exit 0; root and workspace checks passed. |
| `pnpm test` | Exit 0; 5,152 passed in 180 files. |
| `pnpm test:artifact` | Exit 0; 128 passed. |
| `pnpm build` | Exit 0; system, token, MCP and UI outputs built. |
| `node --test --test-skip-pattern='^SectionShell packed CSS' scripts/package-exports.test.mjs` | Exit 0; 190 passed and 4 optional cases skipped, with the requested SectionShell exclusion. |
| `pnpm test:storybook` | Exit 0; 1,124 passed in 112 files. |

Visual and assistive-technology review, Quorb adoption and the separate installed React-version matrix were not part of this verification.

## Log

- L1: Owner 2026-12-09: "tenemos 2 peticiones de quorb. Deberíamos mergear todo esto, terminar con lo de quorb y sacaar la release."
- L2: Owner 2026-12-09 chose for #752: "AppIcon xs + un token de 10px (recomendado)". Recorded on #752.
- L3: Owner 2026-12-09 resolved the conflict with the #761 size scale: "Ampliar la escala a xs|sm|md|lg|xl (recomendado)".
