# Field v0.6 — implementation plan

- **Status:** Approved 2026-12-01 (owner, in session: "si" to running the full cycle for the approved direction).
- **Spec:** [readout-scale-amendment.md](./readout-scale-amendment.md) (`contentSHA256` recorded there). AC-05 is a Quorb check after release.

## Unit (one commit)

1. **Marker (AC-01).** `packages/ui/src/molecules/field/types.ts`: add `eg-field-readout` to `fieldReadoutVariants` (first position, matching the `eg-field-message` pattern). Write the pin test first against current output (readout classes = marker + previous set; all other Field parts byte-identical), observe it RED for the marker, GREEN after.
2. **Clause (AC-03).** Same file, JSDoc: drop "In choice-trailing only"; name `eg-label`, `eg-field-message` and `eg-field-readout` as the scopable parts in any layout; keep the typography-only/token-backed/no-control-parts restriction and the v0.5 token families (readout uses the label family). Docgen fixtures unchanged (no API change) — assert via the existing docgen tests.
3. **Story (AC-04).** `Field.stories.tsx`: add a scoped row-scale Slider row with `readout` (story-local scoping CSS per the v0.5 `TrailingRowScale` pattern), LTR and RTL coverage.
4. **Packed check (AC-02).** `scripts/package-consumption.test.mjs`: extend the row-scale browser case with a stacked `readout` + Slider row — label and readout 15px/500, message 13px/400, Slider geometry untouched.
5. **Metadata.** CHANGELOG (ui, system) `Refs #668` scope extension; regenerate artifact/system/MCP docs if the marker surfaces there (check `pnpm artifact --check`).

Estimated 80–150 authored lines. **Risk: item 3** (shared Field readout rendering used by every Field consumer) — covered by the AC-01 pin and T6 independent verification.

## Verification

Focused field tests; `pnpm lint`; `pnpm typecheck`; `pnpm test`; docgen/Controls; `pnpm props:check`; `pnpm artifact --write` + `--check`; `pnpm system:docs` + `system:check`; `pnpm mcp:readme` + examples check + `test:mcp`; `pnpm build`; `pnpm test:package-exports`; `pnpm test:package-consumption` (online, AC-02); `pnpm storybook-build`.

## Out of scope

Quorb changes; the release; VIS capture approval; AC-05 (post-release).
