# #761: Cross-cutting API policies

Part of the DS improvements roadmap (#762). Plans go in the commit.

## Specs

- S1 (owner, L2): record exactly these rules: (1) "ref de React 19 en todos (recomendado)" — React 19 `ref` as a prop on the root element for new components; existing ones migrate only when touched. (2) "Unión discriminada, por nivel (recomendado)" — always `asChild?: false | true` discriminated; primitives and interactive atoms offer it, organisms and templates do not. (3) "Escala común sm|md|lg|xl (recomendado)" — shared `SizeScale`, each component picks a contiguous subset, ascending order. (4) "tone=color, variant=estructura, status=dato (recomendado)" — prop roles recorded in the prop-naming registry and `messages?: Partial<XMessages>` everywhere; new violations flagged in review.
- S2 (repo rules): AGENTS.md; English artifacts; registry changes carry an approval receipt (use `pnpm props:receipt` for amended approved conventions); no automatic migration of existing component APIs.

## Tasks

- T1 — S1–S2 contract, registry and docs — worker — done (test:props 177, test:artifact 128 after the 219-convention count fix, generate:check, props:check, lint)
  - Recorded the [cross-cutting API policies](../../skills/_shared/component-contract.md#cross-cutting-api-policies) and its AGENTS.md pointer. The registry has one new `root-element-ref` convention and six amendments, each with a scoped receipt quoting L2. Existing usages, exceptions and component APIs are unchanged; `SizeScale` is documented only.
  - `pnpm test:props` (RED): exit 1, seven missing-policy failures. After recording the decisions and preserving the frozen receipt projection, `pnpm test:props` passed with 177/177 tests.
  - Scoped regeneration passed: `pnpm props:docs`, `pnpm artifact --write`, `pnpm system:docs`, and `pnpm mcp:readme`. `pnpm generate:check`, `pnpm props:check`, and `pnpm lint` passed. The contract does not declare a hash.
  - Pending: `pnpm test:artifact` exited 1 (127/128 passed). `scripts/design-system-artifact.test.mjs:1075` still expects 218 conventions; the approved ref convention brings the total to 219. Updating that assertion needs separate edit-surface authorization and a passing rerun.

## Log

- L1: Owner 2026-12-09: "armalo y empieza. abre hasta 3 subagentes que paralelicen trabajo hasts terminar. la de diseño dejala prndiente psra el final" — roadmap #762.
- L2: Owner 2026-12-09 answered the #761 questionnaire: refs "ref de React 19 en todos (recomendado)"; asChild "Unión discriminada, por nivel (recomendado)"; sizes "Escala común sm|md|lg|xl (recomendado)"; roles "tone=color, variant=estructura, status=dato (recomendado)". Recorded on #761.
