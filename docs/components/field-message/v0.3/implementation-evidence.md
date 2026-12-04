# FieldMessage v0.3 — implementation evidence

**Scope:** [#682](https://github.com/egdev6/egdev-design-system/issues/682) / [ODD T3, S7, L2](../../../../odd/tasks/quorb-requests-676-677-682.md#log). See the [spec](spec.md) and [plan](implementation-plan.md).

## Observed checks

- **RED:** `pnpm test packages/ui/src/atoms/field-message/FieldMessage.test.tsx packages/ui/src/molecules/field/Field.test.tsx` exited 1 with 6 failed and 73 passed. Two atom failures reproduced the old paragraph losing its nested code after HTML parsing and scalar empty nodes leaving empty paragraphs.
- **GREEN:** The same command exited 0, two files and 79 tests passed (17 FieldMessage, 62 Field). The identified description contains the code and link after HTML parsing, keeps the neutral recipe, adds no implicit glyph, live or focus attributes, omits scalar empty inputs and renders zero.
- **PRESERVE:** All four semantic tones still render text paragraphs; the existing glyph, native attributes and tone-change focus checks passed. `pnpm typecheck` exited 0, including public type assertions for default and explicit rich descriptions, four rejected rich semantic tones and existing dynamic tones with strings. `pnpm lint` exited 0 on the final run (1,126 files).

`RichDescription` shows code and a link. The test parses SSR markup with jsdom; it does not establish hydration or real-browser behavior. Real Storybook Controls, built CSS, packed React 18/19 use, screen-reader speech and visual conformity are **Not evaluated**.

## S8 integration handoff

- Repin all three `FieldMessageProps` usages in the canonical registry (`surface-material-tone`, `leading-icon`, `field-message-content`) from `sha256:e5c3ba8c39dbd45a5aa7e4701ddf65b82e9c85284b15bd0a8d09a211da6f93fe` to `sha256:6799c86b9ce4de8ed03752e308f768d8a31327c1391b4bda55bb50ba5d7662f1`, the reviewed bytes of `packages/ui/src/atoms/field-message/types.ts`.
- Update only the existing proposed `field-message-content` convention's content boundary and usage. Suggested meaning: “Consumer-authored content shown as one form-control annotation: ReactNode for description, plain text for semantic tones.” Usage: `ReactNode (description, including omitted tone); string (info, warning, success, error)`, required. Keep its status proposed and approval null; do not broaden it to general children or actions available only in the description.
- In `packages/ui/src/lib/storybook-docgen.test.ts`, repin FieldMessage children as required, without a default and with disabled Control plus a ReactNode reason. Account for repeated tags on the two union branches, five owned declarations (three unique props) and the additional `RichDescription` story. Retain the five-value tone and 52-glyph icon checks.
- Update the FieldMessage source catalog record in `scripts/catalog_data.py` to link v0.3 and distinguish description from semantic content. Regenerate the registry reference, catalog and public artifacts during owner integration. Shared files were not edited here.
