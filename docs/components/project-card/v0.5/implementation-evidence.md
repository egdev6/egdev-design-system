# ProjectCard v0.5 — implementation evidence

## Authority and scope

[S3 / T13 and L18–L19](../../../../odd/tasks/pulso-parity.md#log), the [Wave 2 adoption](../../../proposals/website-vi/pulso-parity-wave-2.md#adoption-one-component-contract-at-a-time), [spec](spec.md) and [implementation plan](implementation-plan.md). No public props, parts, markers, runtime modules or stylesheets added.

## Test-first evidence

Focused command: `pnpm exec vitest run packages/ui/src/molecules/now-card packages/ui/src/molecules/project-card packages/ui/src/molecules/terminal-card packages/ui/src/molecules/community-card packages/ui/src/primitives/surface --maxWorkers=2 --no-cache --configLoader runner`.

- **RED (exit 1):** the public standard/featured test lacked the Pulso outer recipe (1 failure).
- **GREEN (exit 0):** 74/74 public tests pass. Both variants receive identical Pulso rest/hover utilities. Scoped paint replaces the hot shadow; Grafito still carries its featured border/shadow. The inset and code wells and the single media scrim stay on their original nodes and do not receive glass classes. The Surface tests verify the emitted paint used by both variants.
- **PRESERVE:** no change to default or featured Grafito paint, index treatment, density, native article, status, supplied slots or focus. Story: `PulsoGlass` compares the two variants over a dark bounded host.

The RED run had **12 failures and 216 passes**. The GREEN run and the post-format rerun both passed **228/228 across seven files**, including the **20 Surface tests** for the shared bounded, support, reduced-transparency and forced-color rules. `pnpm typecheck` exited 0; final `pnpm lint` exited 0 after correcting the initial formatting diagnostics.

## Parent integration and remaining proof

Update the existing [registry source](../../../../skills/_shared/prop-naming.json) usages of `packages/ui/src/molecules/project-card/types.ts`: stale `sha256:2b6e2f106a7afefb5a5acd4dee76eb429c7d1366a800035e017b11f79a5f78e1` → reviewed `sha256:23b5f4b2ddf88af3e55a3baad1f0c5f0a7e37a6d94c77eea7814f85d41dfc30a`.

- `ProjectCard / ProjectCardProps` (7): `preset-dimensions`, `visual-treatment`, `heading-title`, `heading-level`, `heading-eyebrow`, `decorative-index`, `leading-status-badge`.
- `ProjectCardCode / ProjectCardCodeProps` (2): `accessible-name`, `collection-items`.
- `ProjectCardTags / ProjectCardTagsProps` (1): `collection-items`.

- `scripts/catalog_data.py:90`: link v0.5 and document identical Pulso frame paint across both variants.
- `packages/ui/src/lib/storybook-docgen.test.ts:2096`: include `PulsoGlass` in the exact story list.
- No obsolete ProjectCard packed paint assertion was identified in source. Extend the existing variant/size fixture in `scripts/package-consumption.test.mjs:8993` or the stylesheet probe in `scripts/package-exports.test.mjs:9008` with a bounded/unbounded comparison. Retain all Grafito, slot and well pins; verify real artwork contrast separately.
- Regenerate the registry view, catalog and system artifacts from their canonical sources, without changing any convention approval or historical receipt. This change did not edit shared files.

The in-memory build tests the production CSS entry, not computed browser styles. Packed React 18/19, actual scene bounds/contrast and matching captures were not run. Visual conformity: **Not evaluated**.
