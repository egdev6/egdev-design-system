# ArticleFeature v0.4 — Implementation evidence

[#688](https://github.com/egdev6/egdev-design-system/issues/688), [T2 / S2, S4, S6](../../../../odd/tasks/pulso-glass-688.md#specs), [spec](spec.md), [plan](implementation-plan.md).

## Observed verification

Focused command: `pnpm exec vitest run packages/ui/src/molecules/article-feature packages/ui/src/molecules/tip-card packages/ui/src/atoms/badge packages/ui/src/primitives/surface --maxWorkers=2 --no-cache --configLoader runner`.

- **RED (exit 1):** 7 failed, 110 passed across 6 files. Both public anchors lacked the scoped shell classes; the generated plate lacked the rim and the media tag its solid backing. Scanned CSS lacked the scoped focus width, exact cover gradient and red-200 tag ink.
- **GREEN (exit 0):** 117/117 across 6 files. The public renders use the existing bounded Surface recipe, tokenized cover gradient and local tag. The in-memory production CSS build proves the token declarations, root scope and relevant support/preference gates. The shared Surface CSS tests cover the glass and opaque/system paths.
- **PRESERVE:** Same unscoped Grafito anchor, focus, well and brand-solid Badge classes; the new CSS selectors require the Pulso document root. Media still reserves 16:8 and does not receive the generated gradient. Its tag keeps a solid backing. Other Badges and the TipCard overlay category still use the solid brand recipe; no Badge, shared token or Surface files changed.
- `pnpm typecheck`: exit 0, root and four workspace typechecks. `pnpm lint`: exit 0, 1125 files checked. Interim diagnostics were a CSS test's zero-length serialization, its optional regex capture, formatter wrapping and concurrent ListItem formatting. No change was made to ListItem.

The English `PulsoGlass` story compares dark bounded and uncertified hosts. The CSS check does not measure browser paint, contrast or geometry. Packed consumers without Tailwind and comparable captures were not run here. Visual conformity: **Not evaluated**. No new tokens proposed for ArticleFeature or its tag.

## Parent integration

- Re-review the existing [registry source](../../../../skills/_shared/prop-naming.json) usages of `packages/ui/src/molecules/article-feature/types.ts`: stale `sha256:6c5cef864a104a74bc42032c928ef8d5e5773c0ad7d402d9f6dbdd1dcbeaea3d` → `sha256:58b450a643139bfb5a938a7149be2afead33d9a448364ac52fbfb883fe75b9c2`. API symbols and convention approvals are unchanged.
  - ArticleFeature / `ArticleFeatureProps` (7): `slot-composition`, `heading-title`, `heading-level`, `heading-eyebrow`, `content-description`, `card-link-action-label`, `content-detail`.
  - ArticleFeatureCover / `ArticleFeatureCoverProps` (3): `cover-badge`, `decorative-cover-word`, `decorative-cover-mark`.
- `packages/ui/src/lib/storybook-docgen.test.ts:7112`: add `PulsoGlass` after `Default` in the exact story list. Keep the existing prop and default assertions.
- `scripts/design-system-artifact.test.mjs:1028`: re-pin the exact `articleFeaturePlateVariants` array for the additional scoped paint utilities; retain the marked layout and naming checks.
- `scripts/catalog_data.py:93`: link v0.4 while keeping the existing Grafito/cover-mark contract. Regenerate the registry view, catalog and system artifacts from their canonical sources; refresh the MCP response reference if the artifact digest changes.
- Extend the native CSS probe in `scripts/package-exports.test.mjs:9807` with the scoped paint, leaving the old class and no-stylesheet invariants intact. For the packed browser follow-up, compare native/slotted, bounded/unbounded, unsupported/reduced-transparency and forced-color paths, a bright media cover and a Grafito/descendant-register control. Verify keyboard focus and tag contrast against shipped CSS before making a visual claim.
