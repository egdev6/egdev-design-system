# GaugeGroup v0.5 — implementation plan

**Scope and authority:** [#746](https://github.com/egdev6/egdev-design-system/issues/746), [ODD T1–T4 / S1–S3](../../../../odd/tasks/gaugegroup-decorative-746.md#specs), [L1–L3](../../../../odd/tasks/gaugegroup-decorative-746.md#log) and the [v0.5 spec](spec.md). This bounded plan accompanies the implementation; it is not a separate approval receipt.

**Plan identity:** `contentSHA256: sha256:afcb8d898952d1be0f3c2d6637f64cc4545fd3e703f91404801698425bc05b8c`, SHA-256 of UTF-8 bytes from `## 1. Bounded work` through EOF, including the final LF.

## 1. Bounded work

1. Test through the public GaugeGroup export before changing implementation: phrasing-only, hidden decorative render; geometry parity with the default frame; ignored `hideList` and unchanged validation; composition inside Pressable; rerender back to the default render; optional boolean type.
2. In `types.ts`, add optional `decorative` with English metadata and `@control boolean`. No new CVA recipe.
3. In `useGaugeGroup.ts`, drop the group role, name and root descriptions and set `aria-hidden="true"` when decorative. In `GaugeGroup.tsx`, share the diagram children between both renders; the decorative render uses `span` root and frame and omits the list.
4. Keep exports, stylesheet, tokens and dependencies unchanged. Amend the `decorative-separation` registry convention (L3) and re-pin GaugeGroup sources. Replace the SVG `foreignObject` workaround in the Pressable `CompactOrb` story with `decorative` under [Pressable v0.2](../../pressable/v0.2/spec.md).

## 2. Verification and handoff

| Check | Command or evidence |
| --- | --- |
| RED → GREEN / preserve | `pnpm exec vitest run --no-cache --configLoader runner packages/ui/src/molecules/gauge-group/GaugeGroup.test.tsx packages/ui/src/primitives/pressable/Pressable.test.tsx` |
| Types and lint | `pnpm typecheck`, then `pnpm lint`. |
| Registry | `pnpm props:docs`, `pnpm props:check`, `pnpm test:props`. |
| Integration | Catalog, artifact, `system.md` and MCP README regeneration; storybook docgen/controls, artifact and package tests; full `pnpm test`. |
