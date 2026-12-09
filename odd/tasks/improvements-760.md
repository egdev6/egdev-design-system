# #760: Extract shared internal helpers

Part of the DS improvements roadmap (#762). Specs reference the issue as filed; read it with `gh issue view 760` before work. Plans go in the commit.

## Specs

- S1 (#760): implement the issue's Proposal and meet its Acceptance as filed in https://github.com/egdev6/egdev-design-system/issues/760.
- S2 (repo rules): follow AGENTS.md (English artifacts, tokens only, no new dependencies or token values without owner confirmation, Conventional Commits). Keep behavior for existing consumers unless the issue says otherwise.
- S3: behavior-preserving refactor; internal non-exported helpers only (packages/ui/src/lib). Public API, DOM output and class strings must stay identical (existing tests stay green unchanged). Collapsing the three color exceptions in AGENTS.md into one rule is a docs change limited to that wording; approvals stay per component. Card shell/band recipes and raw-button → Pressable changes must keep markup/classes identical or be left out with a reason. Re-pin prop-naming registry revisions with `pnpm props:rebase <path…>` for every changed types.ts.

## Tasks

- T1 — S1–S3 implementation, tests and docs — worker — implemented and verified
  - Text: 55 predicate uses and 26 value-returning uses across 29 modules. Accepted strings keep their original whitespace. Actual trimming, rich text-run validation, and unguarded string operations with different runtime behavior stayed local.
  - Color: three validators now share opaque hex validation and normalization. The original component, part and state limits still apply; the consolidated AGENTS.md rule does not extend approval. Native-prop resets in six hooks keep the same keys set to `undefined`; rules that omit keys still omit them.
  - Focus: 29 exact #553 sequences across 24 files (25 outside and four inset). All expand to the original bytes in the original order; the production stylesheet scans the shared source. Shared constants are separate class-list entries so static anatomy still sees the neighboring literals. Different recipes, such as Carousel's `CanvasText` outline and Pagination's outline without an offset, stayed local. Approved exception: Logo keeps its original inline classes because `scripts/build-artifact.mjs` loads only the explicit Logo source graph.
  - Surface: eight shells and four bands reuse the same Surface arguments in the same class merge order. Direct Surface calls remain visible to the artifact generator. The distinct ModuleCard overlay and footer paints and NowCard footer paint stayed local. The Table sort header and NavList action remain native buttons: Pressable would add its own classes and explicit accessible name.
  - Evidence: the five new suites were RED before the helper modules existed; the card recipe checks also observed two assertion failures before the named recipes were supplied. All 54 helper tests and all 5,144 full-suite tests (180 files) passed with existing tests unchanged. All 11 touched client modules retained their directives in source and emitted JavaScript. Regenerated artifacts retain all component entries and documented props; static class and Surface metadata now reflects shared source references.
  - Verification: `pnpm props:rebase` refreshed 150 pins across the final 24 `types.ts` edits; `pnpm props:rebase packages/ui/src/atoms/logo/types.ts` returned its three pins to their original revisions. `pnpm generate`, `pnpm generate:check`, `pnpm build`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm props:check` all exited 0.
  - Artifact parity: the generator resolves only named imports of top-level static literals from the UI `lib` directory. Focus rows again publish concrete classes and token references; Surface usages publish concrete options when every field is static. ModuleCard lists both shell and header paints, while its conditional footer remains a source expression. Ordered variant classes match `origin/main`; the Markdown diff adds 124 concrete focus rows and replaces six conditional ModuleCard rows with twelve concrete alternatives.
  - Artifact regression checks: the focused tests went from four failures to four passes. `pnpm generate`, `pnpm generate:check`, `pnpm test:artifact` (128), `pnpm test:system` (54), `pnpm test:mcp` (110), `pnpm lint`, `pnpm typecheck`, and `pnpm test` (5,144) all exited 0 after the fix.
  - `packages/ui/CHANGELOG.md` is unchanged: its entries describe consumer-visible changes, not internal-only refactors.

## Log

- L1: Owner 2026-12-09: "armalo y empieza. abre hasta 3 subagentes que paralelicen trabajo hasts terminar. la de diseño dejala prndiente psra el final" — after approving the audit issues ("Crear issues agrupadas (recomendado)"). Roadmap: #762.
