# CommunityCard v0.5 — implementation evidence

## Authority and scope

[S3 / T13; S4 / T14 and L18–L19](../../../../odd/tasks/pulso-parity.md#log), the [Wave 2 adoption](../../../proposals/website-vi/pulso-parity-wave-2.md#adoption-one-component-contract-at-a-time) and [T7 CommunityCard](../../../proposals/website-vi/t7-community-card.md), [spec](spec.md) and [implementation plan](implementation-plan.md). No public props, parts, markers, runtime modules or stylesheets added.

## Test-first evidence

Focused command: `pnpm exec vitest run packages/ui/src/molecules/now-card packages/ui/src/molecules/project-card packages/ui/src/molecules/terminal-card packages/ui/src/molecules/community-card packages/ui/src/primitives/surface --maxWorkers=2 --no-cache --configLoader runner`.

- **RED (exit 1):** the public root still had the v0.4 signature and neither the single-plane layout nor the scoped typography; the CSS lacked the new empty-header and title/paragraph rules (4 failures: 2 public, 2 CSS).
- **GREEN (exit 0):** 61/61 public tests and both CommunityCard production rule checks pass. The article alone selects resting glass; the header is structural with no independent paint or signature glow. Output binds the 760px wide threshold and space tokens, title leading, 400 prose weight and 44ch measure to the intended selectors; nested rich content and actions are not measure targets.
- **PRESERVE:** Grafito retains the raised band, divider, title step/responsive padding and original mark/slot behavior. The full title still names the article. Stories: `PulsoCommunity`, `PulsoCommunityNarrow` and unchanged Grafito composition in `GrafitoCommunity`.

The RED run had **12 failures and 216 passes**. The GREEN run and the post-format rerun both passed **228/228 across seven files**, including the **20 Surface tests** for the shared bounded, support, reduced-transparency and forced-color rules. `pnpm typecheck` exited 0; final `pnpm lint` exited 0 after correcting the initial formatting diagnostics.

## Parent integration and remaining proof

Update the existing [registry source](../../../../skills/_shared/prop-naming.json) usages of `packages/ui/src/molecules/community-card/types.ts`: stale `sha256:99a7b1d50b75ae6f3e2f98d9b8e10da1842a830cf1bfc5de18836af665366d1e` → reviewed `sha256:2f025ac4b757eb1e18b1c14a2adb4bcd10be1b616df07f898a904bdc7b4c4c8c`.

- `CommunityCard / CommunityCardProps` (3): `heading-title`, `heading-level`, `heading-eyebrow`.

- `scripts/catalog_data.py:96`: link v0.5, distinguish the Pulso one-plane layout from the fixed Grafito band, and retain the mark-image API description.
- `packages/ui/src/lib/storybook-css.test.ts:362–385` and `scripts/package-consumption.test.mjs:7184–7196`: replace the former band-bottom-only reset and signature style-query assumptions with the single shared glass plane, fully cleared band and scoped text/geometry. Retain emitted title-size and Grafito checks.
- `scripts/package-exports.test.mjs:9296–9507` (especially `:9393–9477`): replace the outdated tinted/fixed band, signature layer and title-leading assertions. At the same desktop condition assert `51.84px` / `46.656px`, the 44ch direct-prose measure, a 72px wide header minimum, the ≤760px narrow rules and matched real paint. Retain mark, pinned-action, keyboard, narrow/zoom and Grafito coverage. No story list change.
- Regenerate the registry view, catalog and system artifacts from their canonical sources, without changing any convention approval or historical receipt. This change did not edit shared files.

The in-memory build tests the production CSS entry, not computed browser styles. Packed React 18/19, actual scene bounds/contrast and matching captures were not run. Visual conformity: **Not evaluated**.
