# ArticleFeatureCover v0.3 — Implementation evidence (#619)

The v0.3 payload matched the approved snapshot hash. Website backlog v2 L7 approved the paired generative mark;
L9 approved the implementation plan and its naming convention. The separate [naming receipt](prop-naming-approval.json)
binds `decorative-cover-mark` to `coverMark` and records the scope. The nine existing ArticleFeature source revisions
were refreshed against the reviewed `types.ts`; the previous convention and badge-exception receipts are unchanged.

| Acceptance | Baseline | Candidate |
| --- | --- | --- |
| AF3-01 | Public render and built SSR lacked the mark. Chrome's packed layout check also failed because the mark was absent. | Hidden word then mark in the same 2:1 well, with the badge outside it. Native packed CSS at 199.625px/419.625px well widths showed the token gap, a clipping word, and no overlap or card overflow. |
| AF3-02 | Preservation cases passed: omitted, null or invalid mark and missing/blank word; media took precedence with the existing warnings. | The same tests passed against the candidate. No added attributes, wrappers or warnings when suppressed. Omitted/null covers and marked/unmarked media had equal packed geometry. |
| AF3-03 | Both public anchor branches retained name and keyboard activation without a mark, but failed the named Logo presence assertion. | Both preserve the name, native override, tab order and Enter activation. Chrome's AX tree excludes the Logo; the focus ring reached 4.61:1 against the token canvas. Marked and unmarked media have identical link names and separately named photo images in Chrome. |
| AF3-04 | The real docgen and Controls row and story were absent; packed TypeScript raised TS2353 for the new cover assignments in React 18.3.1 and 19.3.0. | Both packed versions accept omitted/null/element values and reject text, a card-level mark, and native cover attributes. Installed extraction/enhancement has no owned metadata diagnostics. The artifact publishes the optional cover-only prop, the marked recipes and the approved convention. |

The focused baseline run returned 1 (7 expected failures, 591 passed). The candidate returned 0 (599 passed,
including the emitted Storybook CSS check). Built package exports went from 159/160 to 160/160; the online packed
matrix went from 12/18 to 18/18. The candidate browser run used Chrome 148.0.7778.167 with the packed native
stylesheets served locally, without a consumer compiler. Testing Library includes the photo alternative in the
link name; the native Chrome comparison checks the unchanged link name plus the image's own exact name.

## Verification

Each command below returned 0 on the candidate. The package consumer command intentionally omits the offline
flag and installs into test-owned OS scratch stores.

| Command | Observed |
| --- | --- |
| `pnpm exec vitest run packages/ui/src/molecules/article-feature/ArticleFeature.test.tsx packages/ui/src/lib/storybook-docgen.test.ts packages/ui/src/lib/storybook-controls.test.ts packages/ui/src/lib/storybook-css.test.ts --maxWorkers=2 --no-cache --configLoader runner` | 599 passed |
| `pnpm props:docs` | Regenerated the reference |
| `pnpm props:check` | Registry and source revisions current |
| `pnpm test:props` | 146 passed |
| `PYTHONDONTWRITEBYTECODE=1 python3 scripts/build_catalog.py` | 127 rows; only the ArticleFeature usage note changed |
| `pnpm artifact --write` | Rebuilt the artifact (619,774 bytes; budget 768 KiB) |
| `pnpm system:docs` | Regenerated the system reference |
| `pnpm mcp:readme` | Refreshed the system reference response digest |
| `pnpm artifact --check` | Current before and after the workspace build |
| `pnpm system:check` | Reference current |
| `pnpm test:artifact` | 73 passed, including schema and size budget |
| `pnpm test:system` | 48 passed |
| `pnpm test:mcp` | 20 passed |
| `pnpm typecheck` | Root and workspace passed |
| `pnpm lint` | Biome passed |
| `pnpm test` | 4,798 passed |
| `pnpm build` | Built packages and scanned native UI CSS |
| `pnpm test:package-exports` | 160 passed |
| `pnpm test:package-consumption` | 18 passed; React 18.3.1 and 19.3.0 |
| `pnpm storybook-build` | Built the static site |

## Storybook and owner gate

The built Docs page has a `coverMark` row under `articleFeatureCover` with a blank default and no editor;
there is no corresponding card row. The native `level` select retains the extracted order 2, 3, 4, 5, 6.
`GenerativeCoverWithMark` rendered with no overlap, horizontal overflow or nested link at 390px and 1280px
viewport widths. The mark wrapper was hidden from assistive technology in each case.

Risk item 3 remains for independent review of both anchor branches, media precedence and the exact naming receipt.
Risk item 6 has browser geometry and keyboard evidence; owner verification against `GenerativeCover` and
`MediaCover` remains separate. VIS-01 reference selection and adoption are pending. Visual conformity is **Not evaluated**.
