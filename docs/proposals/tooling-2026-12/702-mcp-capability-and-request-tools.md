# #702 — MCP: capability lookup and consumer-request drafting

Status: Draft for owner approval, docs only ([`odd/tasks/tooling-702-705.md`](../../../odd/tasks/tooling-702-705.md) S1, T1). It authorizes no code, test, release or GitHub change. Implementation (T4) starts after the owner answers the [decisions](#owner-decisions).

[Issue #702](https://github.com/egdev6/egdev-design-system/issues/702), split from [#530](https://github.com/egdev6/egdev-design-system/issues/530) (layer 3, "MCP tooling") · contract it extends: the [#346 server spec](../../odd/distribution/346-egdev-mcp.md) and the [`@egdev/mcp` README](../../../packages/mcp/README.md). Evidence tags: **[E]** observed in repository files or code; **[P]** observed in a throwaway prototype of this design, run against the shipped `@egdev/system` 0.26.1 artifact and not committed.

## Proposal in short

- `@egdev/mcp` gains two read-only tools: **`find_capability`** ("is there a component, prop, variant or token for X?", answering with the DS option or an explicit `available: false`) and **`draft_consumer_request`** (the Consumer request issue text in the form's exact shape). The second never opens an issue.
- Both are offline and deterministic: no network, no model, no file access, bounded input and output, and the same JSON-in-text envelope and `designSystem` identity block as the five existing tools.
- Release impact: `@egdev/mcp` 0.4.30 → **0.5.0** (new capability, minor under 0.x). `@egdev/system`, `@egdev/cli`, `@egdev/ui` and `@egdev/tokens` stay as they are; no new dependency.
- The shipped artifact is a thinner search index than the issue assumes: components have no prose description, 79 of 171 enum props publish no value list (the 54 icon names among them), unexported catalog rows carry no reason or replacement, and `propNaming[]` has no meaning text. The design therefore reports what it could verify and answers `unverifiable` or `not_exported`, not "not found", wherever the data cannot support a negative.
- A prototype of the algorithm ran against the shipped artifact and satisfied every invariant proposed as a test below: 170 exports, 14 unexported catalog rows, 737 props, 304 enum values, 79 unpublished value sets and more than 600 free-text needs, with identical output on repeat calls and at most 4,575 bytes per response. It did not cover `register`.
- Correction to the issue text: the server already registers five tools, not three ([`server.ts:16-57`](../../../packages/mcp/src/server.ts)); `list_components` and `get_tokens` are the two the issue omits.

## Evidence

### The flow these tools serve [E]

[Consumer requests](../../distribution/consumer-requests.md#1-request-the-control-point) makes the Consumer request form the control point: "When a consumer change needs something the DS does not offer (a component, a variant, a prop, a token), open an issue …". The requester describes the need and never the solution: "The DS decides it with [CATALOGACION.md](../../CATALOGACION.md) (reuse → variant → compose → extract → new); often the answer is "it already exists, use X"." The form says the same twice: the second pre-flight box reads "I understand that the design system decides the solution using CATALOGACION.md" ([`consumer_request.yml:12`](../../../.github/ISSUE_TEMPLATE/consumer_request.yml)) and the `need` field says "Do not propose a component, API, or other solution" (line 24). The agent block that `egdev-ds init` writes already tells agents to query the MCP server and to open a Consumer request when the DS lacks something ([`init.mjs:69-81`](../../../packages/cli/src/init.mjs)). Nothing serves the step between those two instructions, and the request itself is hand-written. `find_capability` is the missing check; `draft_consumer_request` is the step after it.

### Constraints inherited from the server contract [E]

The [#346 spec](../../odd/distribution/346-egdev-mcp.md) fixed the server's shape. This proposal complies with it except where marked.

| Rule | Line | Position |
| --- | --- | --- |
| R3: every response carries the `designSystem` identity | 36 | Both tools include it, copied from the artifact. |
| R4: "Exactly five tools"; field names verbatim from the artifact | 37 | **Amend (D2).** Two tools are added. Every artifact fact is returned verbatim; ranking labels, caveats and guidance are query-side additions. |
| R5: unknown identifier gives `isError` with a fixed message; bad arguments give the SDK schema error unchanged | 38 | Same patterns. |
| R6: read-only, offline, source scan for network APIs | 39 | Same, plus a stricter structural check: the new modules import no `node:` module at all. |
| R9: assertions derived from the artifact, plus a negative fixture | 42 | Same. |
| "Thin reader … computes nothing about the design system"; R13: no scope creep | 32, 46 | **Amend (D2).** Read as "adds no design-system facts". The lookup ranks strings from the artifact; it never reads `docs/catalog.json`, `theme.css`, component sources or `MATERIAL.md`. |
| [`AGENTS.md`](../../../AGENTS.md): "Never infer availability from CSS, stories or the catalog alone; check the barrel." | project rule | Availability comes from `components[]`, the projection of the barrel ([`build-artifact.mjs:20`](../../../scripts/build-artifact.mjs)). A catalog row alone never yields `available: true`. |

### What the artifact can and cannot answer [E]

Measured on `@egdev/system` 0.26.1 ([`design-system.json`](../../../packages/system/design-system.json), built by [`build-artifact.mjs`](../../../scripts/build-artifact.mjs)).

| Data | What it holds | Consequence for the lookup |
| --- | --- | --- |
| `components[]` | 192 public value exports: 170 PascalCase (57 of them compound `parts` of another export), 20 `*Variants` CVA helpers, the hook `useToast` and the utility `cn`. No component-level description. | Names match well; free-text recall rests on names, parts and props. Export kind must be classified so a helper is never presented as a component. |
| Props | 737, each with a JSDoc `description`; 171 are `enum`. | Descriptions give a weak, bounded signal. |
| Enum values | `type: 'enum'` carries no value list. Values exist only as CVA anatomy axis values: 92 of 171 enum props have an axis of the same name (615 value entries, 166 distinct values); 79 have none. `Icon.name` is "the closed 54-name system icon set" and the 54 names are absent. | A variant claim can be confirmed or refuted only where values are published; elsewhere the honest answer is `unverifiable`. |
| `catalog[]` | 117 rows: name, level, radix, `composes` (free text), action, `available`. No note, status or replacement. 14 rows are `available: false`: 6 compositions (`level: recipe`), 3 absorbed rows (`ListItem row variant`, three rows with one name), 2 implemented under prefixed names (`Toast` → `ToastProvider`, `useToast`; `LiveBand` → `LiveBandField`, `LiveBandRow`, …) and 3 retired in the repository (`HoverCard`, `GaugeDock`, `ModuleRail`) but not marked as such. | `available: false` has four meanings, and one of them is a false negative of the artifact itself. The tool classifies each row and never reports a family as missing. |
| `compositionRecipes[]` | 4 recipes with guidance and component lists. | Searchable; answers "is there a documented composition?". |
| `tokens[]`, `tokenScopes[]` | 320 tokens (name, value, group) without prose; one scope (`pulso`, 93 overrides). | Name search only. Equal values do not mean equal meaning (`16px` is `--blur-glass`, `--icon-size`, `--space-5` and more), so there is no value-to-token lookup. |
| `propNaming[]` | 211 rows of `{id, name, status, components}`. The registry's `meaning`, `whenToUse` and `avoid` are not shipped and its `aliases` are empty (0 of 211). 19 rows list no component, 5 are `proposed`, and 67 of 623 registry usages do not resolve to an artifact prop. | Naming guidance only: it can annotate a prop match and can never create availability. |
| Size budget | `design-system.json` is 740,708 B; the test limit is 768 KiB, 786,432 B ([`design-system-artifact.test.mjs:3256`](../../../scripts/design-system-artifact.test.mjs)). | 45,724 B of headroom: the registry's `meaning` text alone (about 22 KB) would use half of it. Enrichment is a separate decision (D12). |

### What a prototype showed [P]

A first, naive version of the matcher failed in ways that shaped every rule below.

| Observed behavior | Rule it produced |
| --- | --- |
| A flat term ranking put `Button` first and highest for "Button + `variant` + `danger`", although `Button` has no `danger` variant (values: `primary`, `secondary`, `neutral`, `dark`). | Claim mode: a conjunction of checks in which the refuted hint decides the status. |
| Sorting by coverage first let description-only hits outrank name hits ("focus ring" listed a `children` prop first). | The confidence tier sorts before coverage. |
| "icon" returned `Indicator.variant=icon` above `Icon`. | Variant-value hits only for terms that no export or catalog name explains. |
| "user menu" returned `found` through `TopBarUserMenu`, a TopBar part, while the catalog's `UserMenu` is a documented composition. | Status follows the rank-1 match; parts rank below components. |
| The catalog marks `Toast` and `LiveBand` as not exported although both ship under prefixed names. | Family rule: exports named `<Name><Uppercase…>` or `use<Name>` count. |
| A plural-stripping stemmer turned `focus` into `focu` and `radius` into `radiu`. | Plural folding validated against the vocabulary, no stemming. |
| "modal dialog" filled the list with `AlertDialogAction`, `AlertDialogCancel` and other parts, and put `AlertDialog` before `Dialog` on alphabetical order. | Part suppression and a tie-break on unmatched identifier words. |
| Exported catalog rows duplicated their export match. | Exported rows only add `level` to the export match. |
| `16px` matched five tokens with different meanings (`--blur-glass`, `--icon-size`, `--space-5`, `--text-body-large`, `--text-body-muted`). | No value-to-token lookup (D5). |

## `find_capability`

### Input

| Field | Type | Limits | Meaning |
| --- | --- | --- | --- |
| `need` | string | 1–300 characters | What the interface must do, in plain words. Discovery. |
| `component` | string | 1–80 | Exact component name to check. Claim. |
| `prop` | string | 1–80 | Prop name on that component or its parts. Claim. |
| `variant` | string | 1–80 | Variant value of that prop. Claim. |
| `register` | string | 1–40 | Register that scopes token values and register-aware components. |

- At least one of `need`, `component`, `prop` or `variant` is required, otherwise the call returns `isError` with the text `find_capability needs at least one of need, component, prop or variant`. `register` alone is not a query.
- With any of `component`, `prop` or `variant` the call is a **claim** check. A `need` given with them adds discovery matches after the claim's.
- Hints are compared case-insensitively on normalized words, so `top-bar` equals `topBar`. No input is ever compiled into a regular expression.

### Matching strategy

All data comes from the `Artifact` object that `createServer(data)` already receives ([`server.ts:10`](../../../packages/mcp/src/server.ts)). The index is built lazily on the first call and cached per server instance. No file, network or clock is touched.

**Normalization.** Text is NFKD-normalized, stripped of combining marks and lowercased. Identifiers are split at camelCase, PascalCase and non-alphanumeric boundaries (`topBar` becomes `top bar`, `--color-focus-ring` becomes `color focus ring`); a word is `[a-z0-9]+`. `need` also drops a fixed English stop list (articles, prepositions, "need", "want", "component", "prop", "variant", "option" and similar) and keeps at most 12 distinct words, echoed as `query.terms`. A query word matches an identifier word when they are equal or differ only by a trailing `s`, `es` or `ies`/`y`, checked against the vocabulary instead of stemming.

**What is searched.**

| Field class | Source | Notes |
| --- | --- | --- |
| Export name | `components[].name`, classified `component`, `part` (listed in another export's `parts[]`), `hook` (`use*`), `recipe-helper` (`*Variants`) or `utility` | Non-components never exceed `partial`. |
| Catalog name | `catalog[]` rows with `available: false`, classified below | Exported rows only add `level` to the export match. |
| Composition recipe | `compositionRecipes[].id` | 4 today. |
| Prop name | `components[].props[].name` | `propNaming[]` annotates the match as `convention`. |
| Token name | `tokens[].name` | Full term coverage required; at most 5 per call. |
| Variant value | CVA anatomy axis values, `components[].anatomy[].variants` | Only with a `variant` hint, or for a term no name explains. |
| Prop description | `props[].description` | `weak` only, and only with at least two distinct term hits. |

Not searched in v1 (each reachable through an existing tool): `materialRecipes[]` (`get_material_recipe`), `typographyRoles[]`, `anatomyUtilities[]`, `types[]`, `assets[]`, `classNameAllows`, and the `catalog[].composes` and `radix` text, which are returned verbatim but never matched.

**Discovery (`need`).** Each indexed entry is tested word by word. Its *coverage* is matched terms divided by all terms; its *confidence* is a label, not a probability:

| Confidence | Rule |
| --- | --- |
| `exact` | The normalized need equals the entry's identifier (`progress bar` equals `ProgressBar`). |
| `strong` | Every term hits identifier words and none through a synonym. |
| `partial` | Some terms hit identifier words, or every term hits but at least one only through a synonym. Hooks, helpers and utilities are capped here. |
| `weak` | Description-only hits. |

Ranking is a fixed tuple: confidence tier, coverage (descending), field class (export name, catalog name, recipe, prop name, token name, variant value, description), kind (component, part, composition and catalog, prop, token, variant, hook, helper, utility), the number of identifier words no term matched (so `Dialog` precedes `AlertDialog`), then code-unit order of the names (never `localeCompare`). No numeric score is exposed.

Noise controls, each needed in the prototype:

1. A part is dropped when its parent also matched with at least the part's coverage.
2. Variant-value hits are kept only for terms that no export or catalog name already explains.
3. Tiers: `exact` plus `strong` at most 5, `partial` at most 3, `weak` only when nothing stronger exists and at most 3; tokens at most 5; 8 matches in total. `omitted` counts what was left out.
4. A catalog row for an exported component never produces a second match.

**Synonyms.** A table of at most 40 entries (`term`, `targets`, optional kinds) in `src/capability/synonyms.ts`. Initial candidates, each checked to resolve against the 0.26.1 vocabulary: modal → dialog, popup → popover, dropdown → select or menu, snackbar → toast, loader → spinner, accordion → collapsible, textbox → input, pager → pagination, navbar → top bar, error → danger (tokens). A unit test fails for any target that resolves to no export, catalog name, prop, variant value or token word. A synonym hit is named in `why` and never exceeds `partial`, so "modal dialog" returns `candidates` with `Dialog` first, not `found`. The table is the only knowledge the tool holds outside the artifact (D6).

**Catalog rows.** A row with `available: false` is classified, in this order:

| Class | Rule | Result |
| --- | --- | --- |
| `family` | At least one export is named `<Name><Uppercase…>` or `use<Name>` (`Toast` → `ToastProvider`, `useToast`). | `availability.state: 'family'` with the `exports`; counts as available. |
| `composition` | `level` is `recipe` or `action` is `componer` (6 rows today). | `state: 'composition'` with `composes` verbatim: compose, do not request. |
| `absorbed` | `action` is `absorber` (3 rows, one name, today). | `state: 'absorbed'` with `composes`, the absorbing component. |
| `not_exported` | None of the above (3 rows today, all retired in the repository). | `state: 'not_exported'`; the artifact does not say why. |

Rows with `available: true` are never classified, including `LanguageSwitcher`, whose action is also `componer`.

**Claim mode.** The hints are checked in order and each gets a `checks[]` entry:

1. `component` resolves against exports by normalized equality, then against catalog rows (classes above).
2. `prop` is looked up on that component and on its `parts`, so `Dialog` plus `size` finds `DialogContent.size` (`result: 'found'`, `detail: 'on DialogContent'`). Without a component it is searched across all exports (`found_elsewhere`).
3. `variant` is looked up among the values published for that prop: the anatomy axis of the same name, or `true` and `false` for boolean props. A missing value gives `not_found` with `detail: 'known values: …'` plus up to four other components whose axes do have the value, as `partial` matches. An enum with no published values gives `unverifiable`; a non-enum prop gives `not_applicable`.

The claim's status is the conjunction: every check `found`, `family` or `not_applicable` gives `found`; any `not_found` gives `not_found` even when the component exists; then `not_exported`, `composition` and `unverifiable` in that order.

**Register.** `register` changes no ranking. A token match overridden in the matching `tokenScopes[]` entry gains `registerValue`; a match whose component has a `register` anatomy axis gains `registerValues`; a register found in no `tokenScopes[].selector` (`data-eg-register="…"`) and in no `register` axis value yields the caveat `UNKNOWN_REGISTER` with the known list. Today: scope `pulso`; axis values `none` and `grafito` (Footer) and `pro`, `show`, `flood`, `deep` and `grafito` (SectionShell).

### Output

| Field | Meaning |
| --- | --- |
| `designSystem` | Version identity copied from the artifact (R3). |
| `query` | The normalized call: the five inputs (`null` when absent), `terms` (the words actually searched, at most 12) and `mode` (`discovery` or `claim`). |
| `available` | `true` only when `status` is `found`. |
| `status` | `found`, `composition`, `not_exported`, `candidates`, `unverifiable` or `not_found`. |
| `matches` | At most 8 ranked entries (below). |
| `unmatchedTerms` | Terms that hit nothing in any returned match. |
| `checks` | Claim mode only: one entry per hint with `result` (`found`, `found_elsewhere`, `family`, `composition`, `not_exported`, `not_found`, `unverifiable` or `not_applicable`) and an optional `detail`. |
| `caveats` | Fixed codes `UNMATCHED_TERMS`, `NO_SEARCHABLE_TERMS`, `SYNONYM_USED`, `ENUM_VALUES_UNPUBLISHED`, `UNKNOWN_REGISTER`, `NON_COMPONENT_EXPORT` and `DEPRECATED_MATCH`, each with a templated `message`. |
| `searched` | Counts of what was indexed, so the agent can judge coverage. |
| `omitted` | Ranked candidates not returned (caps or the weak-tier rule). |
| `guidance` | One fixed text per status. |

A match carries `rank`, `kind` (`component`, `part`, `hook`, `recipe-helper`, `utility`, `prop`, `variant`, `token`, `composition` or `catalog`), `component` (the export, catalog row or recipe id; absent for tokens), `prop`, `variant` (`{axis, value}`), `token` (`{name, group, value}`), `confidence`, `coverage` and `matchedTerms` (discovery only), `why` (at most 3 templated strings) and `availability`. Verbatim artifact facts appear where they exist: `source`, `level`, `excerpt` (first sentence of the prop description or recipe guidance, at most 120 characters), `valuesKnown`, `convention` (`{id, status}` from `propNaming[]`), `registerValue`, `registerValues` and `deprecated`. `availability.state` is `available` (with `package`), `family` (with `exports`), `composition` or `absorbed` (with `composes` verbatim from the catalog row, or `components` from a recipe) or `not_exported`.

Three real results from the prototype, `designSystem` identity included (`matches` are one per line for reading; the README examples will carry the exact text). A discovery that resolves through a family:

```json
{
  "designSystem": { "name": "egdev-design-system", "schemaVersion": "1.0.0", "packages": [{ "name": "@egdev/tokens", "version": "0.13.0" }, { "name": "@egdev/ui", "version": "0.23.1" }] },
  "query": { "need": "toast", "component": null, "prop": null, "variant": null, "register": null, "terms": ["toast"], "mode": "discovery" },
  "available": true,
  "status": "found",
  "matches": [
    { "rank": 1, "kind": "catalog", "component": "Toast", "confidence": "exact", "coverage": 1, "matchedTerms": ["toast"], "why": ["catalog row \"Toast\" (molecule) matches: toast"], "level": "molecule", "availability": { "state": "family", "exports": ["ToastProvider", "useToast"] } },
    { "rank": 2, "kind": "component", "component": "ToastProvider", "confidence": "strong", "coverage": 1, "matchedTerms": ["toast"], "why": ["export name \"ToastProvider\" matches: toast"], "availability": { "state": "available", "package": "@egdev/ui" }, "source": "packages/ui/src/molecules/toast/types.ts" },
    { "rank": 3, "kind": "hook", "component": "useToast", "confidence": "partial", "coverage": 1, "matchedTerms": ["toast"], "why": ["export name \"useToast\" matches: toast"], "availability": { "state": "available", "package": "@egdev/ui" }, "source": "packages/ui/src/molecules/toast/types.ts" }
  ],
  "unmatchedTerms": [],
  "caveats": [],
  "searched": { "exports": 192, "props": 737, "variantValues": 615, "catalogRows": 117, "recipes": 4, "tokens": 320 },
  "omitted": 1,
  "guidance": "Matches found in the installed artifact. Confirm with get_component before using one: a match shows that a name exists, not that it meets your need."
}
```

A claim in which the component exists but the variant does not:

```json
{
  "designSystem": { "name": "egdev-design-system", "schemaVersion": "1.0.0", "packages": [{ "name": "@egdev/tokens", "version": "0.13.0" }, { "name": "@egdev/ui", "version": "0.23.1" }] },
  "query": { "need": null, "component": "Button", "prop": "variant", "variant": "danger", "register": null, "terms": [], "mode": "claim" },
  "available": false,
  "status": "not_found",
  "matches": [
    { "rank": 1, "kind": "component", "component": "Button", "source": "packages/ui/src/atoms/button/types.ts", "level": "atom", "confidence": "exact", "why": ["component hint equals export name \"Button\""], "availability": { "state": "available", "package": "@egdev/ui" } },
    { "rank": 2, "kind": "prop", "component": "Button", "prop": "variant", "excerpt": "Material treatment", "valuesKnown": true, "confidence": "exact", "why": ["prop hint equals prop \"variant\" of \"Button\""], "availability": { "state": "available", "package": "@egdev/ui" } },
    { "rank": 3, "kind": "variant", "component": "Badge", "variant": { "axis": "tone", "value": "danger" }, "confidence": "partial", "why": ["value \"danger\" exists on axis \"tone\" of \"Badge\""], "availability": { "state": "available", "package": "@egdev/ui" } },
    { "rank": 4, "kind": "variant", "component": "Heading", "variant": { "axis": "foreground", "value": "danger" }, "confidence": "partial", "why": ["value \"danger\" exists on axis \"foreground\" of \"Heading\""], "availability": { "state": "available", "package": "@egdev/ui" } },
    { "rank": 5, "kind": "variant", "component": "Indicator", "variant": { "axis": "tone", "value": "danger" }, "confidence": "partial", "why": ["value \"danger\" exists on axis \"tone\" of \"Indicator\""], "availability": { "state": "available", "package": "@egdev/ui" } },
    { "rank": 6, "kind": "variant", "component": "Menu", "variant": { "axis": "tone", "value": "danger" }, "confidence": "partial", "why": ["value \"danger\" exists on axis \"tone\" of \"Menu\""], "availability": { "state": "available", "package": "@egdev/ui" } }
  ],
  "unmatchedTerms": [],
  "checks": [
    { "hint": "component", "value": "Button", "result": "found" },
    { "hint": "prop", "value": "variant", "result": "found" },
    { "hint": "variant", "value": "danger", "result": "not_found", "detail": "known values: primary, secondary, neutral, dark" }
  ],
  "caveats": [],
  "searched": { "exports": 192, "props": 737, "variantValues": 615, "catalogRows": 117, "recipes": 4, "tokens": 320 },
  "omitted": 0,
  "guidance": "The claim does not hold in the installed artifact (see checks); partial matches show where the missing piece exists elsewhere. If the need is real and no alternative covers it, consider a consumer request (draft_consumer_request) that describes the outcome, not a solution."
}
```

The explicit "not available" result, for a need with no vocabulary in common with the artifact:

```json
{
  "designSystem": { "name": "egdev-design-system", "schemaVersion": "1.0.0", "packages": [{ "name": "@egdev/tokens", "version": "0.13.0" }, { "name": "@egdev/ui", "version": "0.23.1" }] },
  "query": { "need": "quantum flux capacitor", "component": null, "prop": null, "variant": null, "register": null, "terms": ["quantum", "flux", "capacitor"], "mode": "discovery" },
  "available": false,
  "status": "not_found",
  "matches": [],
  "unmatchedTerms": ["quantum", "flux", "capacitor"],
  "caveats": [
    { "code": "UNMATCHED_TERMS", "message": "No name or value in the artifact matched: quantum, flux, capacitor." }
  ],
  "searched": { "exports": 192, "props": 737, "variantValues": 615, "catalogRows": 117, "recipes": 4, "tokens": 320 },
  "omitted": 0,
  "guidance": "Nothing in the installed artifact matched. This does not prove the need cannot be met by composing existing parts: check the composition guide in get_design_system_md, then consider a consumer request (draft_consumer_request) that describes the outcome, not a solution."
}
```

### Status and guidance

`status` describes the rank-1 match in discovery and the conjunction of checks in a claim.

| `status` | `available` | Meaning | `guidance` begins | Agent action |
| --- | --- | --- | --- | --- |
| `found` | `true` | Rank 1 is exact or strong and exported, or a family with exports. | "Matches found in the installed artifact. Confirm with get_component before using one…" | Use it after confirming with `get_component`. |
| `composition` | `false` | Rank 1 is a documented composition, not an export. | "The catalog documents this as a composition of existing components, not a standalone export. Compose them…" | Compose; no request. |
| `not_exported` | `false` | Rank 1 is a catalog row that is absorbed or not exported. | "The catalog lists this but @egdev/ui `<version>` does not export it: it may be retired, absorbed into another component or not built yet, and the artifact does not say which. Check its row in the catalog (https://github.com/egdev6/egdev-design-system/blob/main/docs/CATALOGO.md; `main` can be newer than the installed release) before deciding." | Read the row's note, follow any replacement, request only if nothing listed covers the need. |
| `candidates` | `false` | The best match is partial or weak. | "Only partial matches. Inspect the closest with get_component; if none covers the need, follow the CATALOGACION order (reuse, variant, compose, extract, new) before requesting." | Inspect, then the CATALOGACION order. |
| `unverifiable` | `false` | A claim hint can be neither confirmed nor refuted. | "The artifact does not publish enough data to confirm or refute this claim (see checks). Inspect the component source or docs, or ask the design-system maintainers…" | Check the source; assume nothing. |
| `not_found` | `false` | Nothing matched, or a claim was refuted. | "Nothing in the installed artifact matched. This does not prove the need cannot be met by composing existing parts…" or "The claim does not hold in the installed artifact (see checks)…" | Consider composition, then `draft_consumer_request`. |

### Avoiding false confidence

1. **`available: true` needs a rank-1 `exact` or `strong` match that is exported** (or a family with exports). Catalog rows alone, naming conventions, partial or synonym matches, descriptions, hooks, helpers and utilities never produce it.
2. **A claim is a conjunction.** "Button + `variant` + `danger`" is `not_found` although `Button` exists; the refuted hint is in `checks` and the guidance says the claim, not the component, failed.
3. **`unverifiable` is not `not_found`.** Where the artifact publishes no value list (79 of 171 enum props, `Icon.name` among them) a value check answers `unverifiable`; for a free-text need with unmatched terms, a caveat names the matched components' enum props whose value sets are unpublished.
4. **Every `not_found` says what it does not prove.** The guidance states that composition may still meet the need, names the composition guide, and only then `draft_consumer_request`.
5. **Unmatched terms are always listed.** Confidence is `strong` only when every term hits identifier words; one unmatched word keeps a match `partial`.
6. **Weak evidence is labeled and cut.** Description-only hits are `weak`, need two distinct term hits and appear only when nothing stronger exists. Synonym hits never exceed `partial`.
7. **Export kinds are explicit.** A hook, a `*Variants` helper or a utility is labeled and capped at `partial`, so "toast" cannot return `found` through `useToast` alone.
8. **Catalog `available: false` is classified, not trusted.** Families count as exported (no false "missing" for `Toast` or `LiveBand`); compositions say "compose"; absorbed and unexplained rows say `not_exported` and that the artifact does not say why.
9. **`propNaming[]` annotates and never asserts**: 19 of 211 rows list no component and 5 are `proposed`.
10. **The tool shows what it searched** (`query.terms`, `searched`) and the artifact identity, and it exposes no numeric score: a score invites thresholds, and a threshold is the false confidence the tool is meant to remove.
11. **A match is a pointer.** The description, the `guidance` and the README all say to confirm with `get_component`; `excerpt` is one sentence, not the contract.

### Determinism and limits

- No network, model, clock, randomness, environment variable, file or locale-dependent comparison. Ties are broken by code-unit order, so the result does not depend on the artifact's array order. The same artifact and arguments give byte-identical text, which is what lets README digests pin the examples.
- Bounded input: `need` at most 300 characters and 12 searched words, hints at most 80, `register` at most 40, all enforced by the input schema.
- Bounded output: 8 matches, 5 tokens, 3 `why` strings of at most 160 characters, `excerpt` at most 120, 7 caveat codes. The prototype's largest response over more than 600 needs was 4,575 bytes; the test bound is 16 KB.
- Cost: one linear scan over about 2,000 index entries per call; the index is built once per server instance.

### Errors

| Case | Result |
| --- | --- |
| None of `need`, `component`, `prop`, `variant` | `isError: true`, text `find_capability needs at least one of need, component, prop or variant`. |
| Wrong type or over-length input | The SDK's schema error, unchanged (R5): `isError: true`, text beginning `MCP error -32602: Input validation error: Invalid arguments for tool <name>`. Observed with SDK 1.32.2 on a throwaway server registering a tool of the same shape. |
| Need with no searchable word (only stop words or non-Latin text) | A normal result: `not_found` with the caveat `NO_SEARCHABLE_TERMS`. |

### Behavior on the real artifact [P]

| Input | `status` | Rank 1 | Caveats |
| --- | --- | --- | --- |
| `need: progress bar` | `found` | component `ProgressBar` (exact, available) | none |
| `need: toast` | `found` | catalog `Toast` (exact, family) | none |
| `need: focus ring` | `found` | token `--color-focus-ring` (strong, available) | none |
| `need: user menu` | `composition` | catalog `UserMenu` (exact, composition) | none |
| `need: hover card` | `not_exported` | catalog `HoverCard` (exact, not exported) | none |
| `need: modal dialog` | `candidates` | component `Dialog` (partial, available) | `SYNONYM_USED` |
| `need: icon download` | `candidates` | component `Icon` (partial, available) | `UNMATCHED_TERMS`, `ENUM_VALUES_UNPUBLISHED` |
| `need: page header slot` | `candidates` | component `PageHeader` (partial, available) | none |
| `need: error color` | `candidates` | token `--color-status-danger` (partial, available) | `SYNONYM_USED` |
| `need: stepper` | `not_found` | none | `UNMATCHED_TERMS` |
| `need: date picker` | `not_found` | none | `UNMATCHED_TERMS` |
| `component: Button, prop: variant, variant: danger` | `not_found` | component `Button` (exact, available) | none |
| `component: Button, prop: variant, variant: dark` | `found` | component `Button` (exact, available) | none |
| `component: Icon, prop: name, variant: download` | `unverifiable` | component `Icon` (exact, available) | none |
| `component: Dialog, prop: size` | `found` | component `Dialog` (exact, available), prop found on `DialogContent` | none |
| `component: ModuleRail` | `not_exported` | catalog `ModuleRail` (exact, not exported) | none |

"Stepper" and "date picker" are true negatives today and say so. "Icon download" is the honest partial: the `Icon` component exists, `download` is not a name the artifact holds, and the caveat explains that the 54 icon names are not published.

## `draft_consumer_request`

### The form is the source of truth

The tool mirrors [`consumer_request.yml`](../../../.github/ISSUE_TEMPLATE/consumer_request.yml) element by element. It does not read the file at run time (a consumer app has no copy); a test keeps the mirror honest (Drift control).

| Form element (`id`) | Label | Type | Required | Tool input or output |
| --- | --- | --- | --- | --- |
| `preflight` | Pre-flight checks | checkboxes | both boxes | `duplicateSearchDone`, `understandsDsDecides` |
| `consumer_app` | Consumer app | input | yes | `consumerApp` |
| `need` | Interface outcome | textarea | yes | `outcome` |
| `consumer_issue` | Consumer issue link | input | yes | `consumerIssue` |
| `mitigation` | Current mitigation | textarea | no | `mitigation` |
| markdown note | not a field | static text | n/a | `nextSteps` (verbatim sentences) |
| `labels: ["enhancement"]` | n/a | n/a | n/a | `labels` |
| no title field | n/a | n/a | n/a | `summary` input, `title` output |

The form requires the consumer issue link, so the consumer issue exists first: the tool enforces that order by requiring the field. Real titles follow `Consumer request: <outcome phrase>` (for example #556, "Consumer request: show a coarse activity level inside a Now card", per [`pulso-consumer-requests.md`](../../../odd/tasks/pulso-consumer-requests.md)); the tool does the same.

### Input

| Field | Type | Limits | Required | Meaning |
| --- | --- | --- | --- | --- |
| `consumerApp` | string | 1–100 | yes | Name of the consumer app. |
| `outcome` | string | 1–4,000 | yes | What the interface must do for the app, in plain words. |
| `consumerIssue` | string | 1–300 | yes | An https URL, or `owner/repo#number`, normalized to `https://github.com/owner/repo/issues/number`. |
| `mitigation` | string | up to 4,000 | no | Current mitigation, its code marker and allowlist entry. Empty renders `_No response_`. |
| `summary` | string | up to 80 | no | Title phrase, verb first. Derived from the first sentence of `outcome` when omitted (Markdown marks stripped, first letter lowercased unless it starts an acronym, cut at a word boundary). |
| `duplicateSearchDone` | boolean | n/a | no, default `false` | Ticks the first pre-flight box. |
| `understandsDsDecides` | boolean | n/a | no, default `false` | Ticks the second pre-flight box. |

Values are trimmed and CRLF becomes LF; internal newlines are kept.

### Output

| Field | Meaning |
| --- | --- |
| `designSystem` | Version identity (R3). It stays beside the body, not inside it. |
| `title` | `Consumer request: <summary>`, at most 98 characters. |
| `body` | The exact Markdown, below. |
| `labels` | The form's labels, `["enhancement"]`. |
| `formUrl` | `https://github.com/egdev6/egdev-design-system/issues/new?template=consumer_request.yml`, the URL already in the agent block and the flow doc. |
| `complete` | `true` when the form would accept the text as it stands: the three required inputs are present and both boxes are ticked. |
| `warnings` | Advisory findings, each `{code, message, field?, excerpt?}`. |
| `pendingPlaceholder` | `{slug, codeMarker, allowlistIssue}` for the mitigation step. |
| `nextSteps` | Six fixed sentences: show the draft and file only with approval; open `formUrl` and paste each section; the two sentences of the form's note, verbatim; use the placeholder until the issue exists; keep private or confidential details out of text posted in `egdev6/egdev-design-system`. |

The body, byte for byte for single-line values, ending with one newline (corrected in T4 step 0, below):

```markdown
### Pre-flight checks

- [x] I searched existing issues and found no duplicate.
- [x] I understand that the design system decides the solution using [CATALOGACION.md](https://github.com/egdev6/egdev-design-system/blob/main/docs/CATALOGACION.md).

### Consumer app

{consumerApp}

### Interface outcome

{outcome}

### Consumer issue link

{consumerIssue}

### Current mitigation

{mitigation, or _No response_}
```

An unticked box renders `- [ ]` with the same label. Headings and labels are the form's, copied from the YAML. **Confirmed in T4 step 0 (2026-12-04).** `gh issue view 556 --repo egdev6/egdev-design-system --json body --jq .body`, and the same for #557 to #559, show each element rendered as `### <label>`, a blank line and the value, and a body that ends with one newline after the last (textarea) value. They differ from the first draft in one respect: a ticked box is `- [x]` (lowercase), not `- [X]`. The unticked box `- [ ]` and `_No response_` for an empty optional field are confirmed on form-created issues of other repositories (pnpm/pnpm and vitejs/vite show both next to lowercase `- [x]`); none of the 62 form-shaped issues among the latest 100 issues of this repository has an empty optional field or an unticked box, so they show neither. Only the golden strings changed.

A complete draft, with a fictional app and issue so the example cannot be mistaken for a real request:

```json
{
  "designSystem": { "name": "egdev-design-system", "schemaVersion": "1.0.0", "packages": [{ "name": "@egdev/tokens", "version": "0.13.0" }, { "name": "@egdev/ui", "version": "0.23.1" }] },
  "title": "Consumer request: show numbered progress across three steps",
  "body": "### Pre-flight checks\n\n- [x] I searched existing issues and found no duplicate.\n- [x] I understand that the design system decides the solution using [CATALOGACION.md](https://github.com/egdev6/egdev-design-system/blob/main/docs/CATALOGACION.md).\n\n### Consumer app\n\nExample app\n\n### Interface outcome\n\nThe settings page shows numbered progress across three steps and exposes the current step to assistive technology.\n\n### Consumer issue link\n\nhttps://github.com/example-org/example-app/issues/12\n\n### Current mitigation\n\n_No response_\n",
  "labels": ["enhancement"],
  "formUrl": "https://github.com/egdev6/egdev-design-system/issues/new?template=consumer_request.yml",
  "complete": true,
  "warnings": [],
  "pendingPlaceholder": {
    "slug": "show-numbered-progress-across-three",
    "codeMarker": "// TODO(egdev-design-system#TBD-show-numbered-progress-across-three): Replace with the design-system solution once released.",
    "allowlistIssue": "<localRepo>#TBD-show-numbered-progress-across-three"
  },
  "nextSteps": [
    "Show this draft to the user and file it only with their approval; this tool does not open issues.",
    "Open https://github.com/egdev6/egdev-design-system/issues/new?template=consumer_request.yml and paste each section into the matching field; the form applies the enhancement label.",
    "Only the design-system-dependent part of the work waits at this request; the rest of the consumer PR can continue.",
    "Until the issue exists, mark affected code with pendingPlaceholder.codeMarker and an issue-backed allowlist entry; replace the placeholder with the real issue number before merging.",
    "This issue closes when the release that ships the change is published, not when the PR merges.",
    "The text is posted in egdev6/egdev-design-system: keep private or confidential details out."
  ]
}
```

**Pending placeholder.** The mitigation field's own description says a draft "may use `TODO(egdev-design-system#TBD-<slug>)` in code and `<localRepo>#TBD-*` in the allowlist". The slug is lowercase ASCII with apostrophes removed and other runs of non-alphanumerics turned into `-`, cut at the last `-` within 40 characters, falling back to `request`. It must match `[a-z0-9]+(?:-[a-z0-9]+)*`, the pattern the guard enforces ([`guard.mjs:296-298,326`](../../../packages/cli/src/guard.mjs)). `<localRepo>` stays literal because the server cannot see the consumer's `egdev-ds.json`; the field description in the README says to substitute it.

### Validation

Errors are `isError: true` with one plain-text line of the fixed form `Invalid consumer request: <problem>[; <problem>…]`, problems in form order:

| Problem text | When |
| --- | --- |
| `consumerApp is required`, `outcome is required`, `consumerIssue is required` | Empty or whitespace-only after trimming. Empty strings are already rejected by the input schema (`minLength: 1`) with the SDK's message; this covers whitespace. |
| `consumerIssue must be an https URL or owner/repo#number` | Neither shape. |
| `text fields must not contain control characters` | Any control character other than newline and tab. |

Warnings never block; the DS decides, and the person filing can overrule the tool:

| Code | Raised when |
| --- | --- |
| `PREFLIGHT_UNCONFIRMED` | A pre-flight input is not `true`; the box stays unchecked. One warning per box (`field` names it). |
| `SOLUTION_LANGUAGE` | `outcome` reads like a proposed solution: "add/create/build/implement/introduce/expose/provide a new prop/variant/component/token/API/slot/option", "should/must/needs to have/expose/accept/support/offer a … prop/variant/option", or "new/extra/additional prop/variant/component/token/API/slot". Case-insensitive, English. |
| `CODE_OR_API_SHAPE` | `outcome` contains a fenced code block, a JSX tag (`<Name `, `<Name/`, `<Name>`) or `prop="…"` or `prop={…}` syntax. |
| `OUTCOME_TOO_SHORT` | Fewer than 8 words. |
| `CONSUMER_ISSUE_NOT_GITHUB` | The link is not `https://github.com/<owner>/<repo>/(issues or pull)/<number>`. |
| `CONSUMER_ISSUE_IS_DS_REPO` | The link points at `egdev6/egdev-design-system`; the form asks for the consumer app's issue. |
| `MITIGATION_MARKER_MISSING` | `mitigation` is present but contains no `TODO(egdev-design-system#`. |
| `TITLE_DERIVED` | No `summary` was given. |
| `FORM_HEADING_IN_VALUE` | A value contains a line equal to one of the form's `###` headings, which can confuse tools that parse the issue. |

On a 15-sentence corpus the `SOLUTION_LANGUAGE` and `CODE_OR_API_SHAPE` patterns flagged all 8 prescriptive sentences ("Add a new prop `tone` to Button…", "Button should have a `danger` variant", "Implement `<Stepper steps={3} />`", …) and none of the 7 outcome sentences, including "Two adjacent IconButton targets are too close together" and "Users can add items to the cart; the component list stays visible" [P]. Naming an existing component for context is allowed, which is why the tool never warns on component names alone. The rules are heuristics, English-only, and tuned on that small corpus; the test plan keeps the corpus as a regression suite.

### Read-only by construction

- No network, no file, no process, no clock, no environment: the modules import no `node:` module, which a structural test asserts (the existing source scan only looks for `node:http`, `node:https`, `node:net`, `node:dgram` and `fetch(` in [`read-only.test.mjs:11`](../../../packages/mcp/tests/read-only.test.mjs)).
- It never searches GitHub, opens, edits or comments on an issue, or runs `gh`. The `duplicateSearchDone` input exists because the tool cannot do that search.
- Annotations `readOnlyHint: true`, `idempotentHint: true`, `openWorldHint: false` (the five existing tools carry only `readOnlyHint`, [`server.ts:15`](../../../packages/mcp/src/server.ts)).
- Filing is a human or user-approved agent action outside the tool: the description and `nextSteps` say to show the draft and file it only with the user's approval.

### Drift control

The form's labels, ids, types, required flags, checkbox labels, `labels` and note sentences live in one module (`src/request/form.ts`). A test parses the YAML with a small line parser (no YAML dependency) and asserts equality with that module, failing closed on an element type or key it does not know. A comment above `body:` in the YAML ("mirrored by `draft_consumer_request` in `@egdev/mcp`; keep in sync, a test checks it") makes the coupling visible to whoever edits the form. A second assertion checks that the placeholder slug pattern still appears verbatim in the guard's source and that generated slugs match it.

## Contracts as emitted

### Tool entries (`tools/list`)

Produced by a throwaway in-memory server on `@modelcontextprotocol/sdk` 1.32.2 and `zod` 4.6.7, registering the shapes below with `registerTool`; the SDK also adds an `execution` object, omitted here. A tool with no required field has no `required` key, as in the five existing tools. The five-tool README test compares exactly this kind of object ([`readme-examples.test.mjs:53`](../../../packages/mcp/tests/readme-examples.test.mjs)).

```json
[
  {
    "name": "find_capability",
    "description": "Check whether the installed EGDEV design system already offers a component, prop, variant value, composition or token for a need, before you write custom UI or ask for a design-system change. Offline and deterministic: it matches names, prop names and descriptions, variant values, catalog rows and token names in the installed artifact, with no network and no model. Pass a free-text `need` and/or exact hints (`component`, `prop`, `variant`, `register`). `available: true` means a strong match exists, not that it meets your need: confirm it with `get_component`. `available: false` means no strong match in the artifact; read `status`, `caveats` and `guidance`, which can point to a documented composition or to a consumer request.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "need": { "description": "What the interface must do, in plain words (for example 'progress bar' or 'status next to a card title'). Up to 300 characters.", "type": "string", "minLength": 1, "maxLength": 300 },
        "component": { "description": "Exact component name to check (for example 'Button'). Combine with `prop` and `variant` to test a specific claim.", "type": "string", "minLength": 1, "maxLength": 80 },
        "prop": { "description": "Prop name to check on that component or its parts (for example 'variant').", "type": "string", "minLength": 1, "maxLength": 80 },
        "variant": { "description": "Variant value to check for that prop (for example 'danger').", "type": "string", "minLength": 1, "maxLength": 80 },
        "register": { "description": "Visual register that scopes token values and register-aware components (for example 'pulso').", "type": "string", "minLength": 1, "maxLength": 40 }
      },
      "$schema": "http://json-schema.org/draft-07/schema#"
    },
    "annotations": { "readOnlyHint": true, "idempotentHint": true, "openWorldHint": false }
  },
  {
    "name": "draft_consumer_request",
    "description": "Draft a design-system Consumer request issue (title and Markdown body) in the exact shape of the repository's Consumer request form, so you can follow the consumer-request flow without leaving the session. Read-only: it never opens, edits or comments on an issue and sends nothing anywhere. Show the draft to the user and file it only with their approval. Describe the interface outcome, not a solution: the design system decides the solution. Run `find_capability` first and draft only when the need is not already covered. It cannot search GitHub: set `duplicateSearchDone` only after you searched open and closed issues in egdev6/egdev-design-system.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "consumerApp": { "type": "string", "minLength": 1, "maxLength": 100, "description": "Name of the consumer app (for example 'Nexo hub')." },
        "outcome": { "type": "string", "minLength": 1, "maxLength": 4000, "description": "What the interface must do for the app, in plain words. Do not name a component, prop, variant or other solution." },
        "consumerIssue": { "type": "string", "minLength": 1, "maxLength": 300, "description": "Issue in the consumer app's repository: an https URL or owner/repo#number." },
        "mitigation": { "description": "Optional. Current mitigation, its code marker and its allowlist entry; see `pendingPlaceholder` in the result.", "type": "string", "maxLength": 4000 },
        "summary": { "description": "Optional short phrase for the issue title, verb first (for example 'show a status next to a card title'). Derived from the outcome when omitted.", "type": "string", "maxLength": 80 },
        "duplicateSearchDone": { "description": "Set true only after searching existing issues in egdev6/egdev-design-system and finding no duplicate. Defaults to false: the box stays unchecked.", "type": "boolean" },
        "understandsDsDecides": { "description": "Set true to confirm that the design system decides the solution using CATALOGACION.md. Defaults to false: the box stays unchecked.", "type": "boolean" }
      },
      "required": ["consumerApp", "outcome", "consumerIssue"],
      "$schema": "http://json-schema.org/draft-07/schema#"
    },
    "annotations": { "readOnlyHint": true, "idempotentHint": true, "openWorldHint": false }
  }
]
```

The descriptions are 734 and 653 characters. The schema violations the SDK raises (empty string, over-length, wrong type) come back as `isError: true` with a multi-line text starting `MCP error -32602: Input validation error: Invalid arguments for tool <name>`, the SDK's own wording, which R5 keeps unchanged.

### Result schemas

Documentation, not emitted: like the five existing tools, both return JSON text in `content[0].text`, with no `outputSchema` or `structuredContent` (Alternatives considered). The input schemas above are pinned by tests; results are pinned by explicit assertions, as #346 Q8 chose, so no schema validator is added. These schemas are checked against the examples in this document with a throwaway `ajv` run, not by the repository.

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "title": "find_capability result (JSON parsed from content[0].text)",
  "type": "object",
  "additionalProperties": false,
  "required": ["designSystem", "query", "available", "status", "matches", "unmatchedTerms", "caveats", "searched", "omitted", "guidance"],
  "properties": {
    "designSystem": { "$ref": "#/definitions/designSystem" },
    "query": {
      "type": "object",
      "additionalProperties": false,
      "required": ["need", "component", "prop", "variant", "register", "terms", "mode"],
      "properties": {
        "need": { "type": ["string", "null"] },
        "component": { "type": ["string", "null"] },
        "prop": { "type": ["string", "null"] },
        "variant": { "type": ["string", "null"] },
        "register": { "type": ["string", "null"] },
        "terms": { "type": "array", "maxItems": 12, "items": { "type": "string" } },
        "mode": { "enum": ["discovery", "claim"] }
      }
    },
    "available": { "type": "boolean" },
    "status": { "enum": ["found", "composition", "not_exported", "candidates", "unverifiable", "not_found"] },
    "matches": { "type": "array", "maxItems": 8, "items": { "$ref": "#/definitions/match" } },
    "unmatchedTerms": { "type": "array", "items": { "type": "string" } },
    "checks": { "type": "array", "items": { "$ref": "#/definitions/check" } },
    "caveats": { "type": "array", "items": { "$ref": "#/definitions/caveat" } },
    "searched": {
      "type": "object",
      "additionalProperties": false,
      "required": ["exports", "props", "variantValues", "catalogRows", "recipes", "tokens"],
      "properties": {
        "exports": { "type": "integer", "minimum": 0 },
        "props": { "type": "integer", "minimum": 0 },
        "variantValues": { "type": "integer", "minimum": 0 },
        "catalogRows": { "type": "integer", "minimum": 0 },
        "recipes": { "type": "integer", "minimum": 0 },
        "tokens": { "type": "integer", "minimum": 0 }
      }
    },
    "omitted": { "type": "integer", "minimum": 0 },
    "guidance": { "type": "string" }
  },
  "definitions": {
    "designSystem": {
      "type": "object",
      "additionalProperties": false,
      "required": ["name", "schemaVersion", "packages"],
      "properties": {
        "name": { "type": "string" },
        "schemaVersion": { "type": "string" },
        "packages": { "type": "array", "items": { "type": "object", "additionalProperties": false, "required": ["name", "version"], "properties": { "name": { "type": "string" }, "version": { "type": "string" } } } }
      }
    },
    "match": {
      "type": "object",
      "additionalProperties": false,
      "required": ["rank", "kind", "confidence", "why", "availability"],
      "properties": {
        "rank": { "type": "integer", "minimum": 1, "maximum": 8 },
        "kind": { "enum": ["component", "part", "hook", "recipe-helper", "utility", "prop", "variant", "token", "composition", "catalog"] },
        "component": { "type": "string" },
        "prop": { "type": "string" },
        "variant": { "type": "object", "additionalProperties": false, "required": ["axis", "value"], "properties": { "axis": { "type": "string" }, "value": { "type": "string" } } },
        "token": { "type": "object", "additionalProperties": false, "required": ["name", "group", "value"], "properties": { "name": { "type": "string" }, "group": { "type": "string" }, "value": { "type": "string" } } },
        "level": { "type": "string" },
        "source": { "type": "string" },
        "excerpt": { "type": "string", "maxLength": 121 },
        "valuesKnown": { "type": "boolean" },
        "convention": { "type": "object", "additionalProperties": false, "required": ["id", "status"], "properties": { "id": { "type": "string" }, "status": { "type": "string" } } },
        "deprecated": { "type": "boolean" },
        "registerValue": { "type": "string" },
        "registerValues": { "type": "array", "items": { "type": "string" } },
        "confidence": { "enum": ["exact", "strong", "partial", "weak"] },
        "coverage": { "type": "number", "minimum": 0, "maximum": 1 },
        "matchedTerms": { "type": "array", "items": { "type": "string" } },
        "why": { "type": "array", "minItems": 1, "maxItems": 3, "items": { "type": "string", "maxLength": 160 } },
        "availability": {
          "oneOf": [
            { "type": "object", "additionalProperties": false, "required": ["state", "package"], "properties": { "state": { "const": "available" }, "package": { "enum": ["@egdev/ui", "@egdev/tokens"] } } },
            { "type": "object", "additionalProperties": false, "required": ["state", "exports"], "properties": { "state": { "const": "family" }, "exports": { "type": "array", "maxItems": 5, "items": { "type": "string" } } } },
            { "type": "object", "additionalProperties": false, "required": ["state"], "properties": { "state": { "enum": ["composition", "absorbed"] }, "composes": { "type": "array", "items": { "type": "string" } }, "components": { "type": "array", "items": { "type": "string" } } } },
            { "type": "object", "additionalProperties": false, "required": ["state"], "properties": { "state": { "const": "not_exported" } } }
          ]
        }
      }
    },
    "check": {
      "type": "object",
      "additionalProperties": false,
      "required": ["hint", "value", "result"],
      "properties": {
        "hint": { "enum": ["component", "prop", "variant"] },
        "value": { "type": "string" },
        "result": { "enum": ["found", "found_elsewhere", "family", "composition", "not_exported", "not_found", "unverifiable", "not_applicable"] },
        "detail": { "type": "string" }
      }
    },
    "caveat": {
      "type": "object",
      "additionalProperties": false,
      "required": ["code", "message"],
      "properties": {
        "code": { "enum": ["UNMATCHED_TERMS", "NO_SEARCHABLE_TERMS", "SYNONYM_USED", "ENUM_VALUES_UNPUBLISHED", "UNKNOWN_REGISTER", "NON_COMPONENT_EXPORT", "DEPRECATED_MATCH"] },
        "message": { "type": "string" }
      }
    }
  }
}
```

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "title": "draft_consumer_request result (JSON parsed from content[0].text)",
  "type": "object",
  "additionalProperties": false,
  "required": ["designSystem", "title", "body", "labels", "formUrl", "complete", "warnings", "pendingPlaceholder", "nextSteps"],
  "properties": {
    "designSystem": {
      "type": "object",
      "additionalProperties": false,
      "required": ["name", "schemaVersion", "packages"],
      "properties": {
        "name": { "type": "string" },
        "schemaVersion": { "type": "string" },
        "packages": { "type": "array", "items": { "type": "object", "additionalProperties": false, "required": ["name", "version"], "properties": { "name": { "type": "string" }, "version": { "type": "string" } } } }
      }
    },
    "title": { "type": "string", "pattern": "^Consumer request: .+", "maxLength": 98 },
    "body": { "type": "string" },
    "labels": { "type": "array", "items": { "type": "string" } },
    "formUrl": { "type": "string" },
    "complete": { "type": "boolean" },
    "warnings": {
      "type": "array",
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": ["code", "message"],
        "properties": {
          "code": { "enum": ["PREFLIGHT_UNCONFIRMED", "SOLUTION_LANGUAGE", "CODE_OR_API_SHAPE", "OUTCOME_TOO_SHORT", "CONSUMER_ISSUE_NOT_GITHUB", "CONSUMER_ISSUE_IS_DS_REPO", "MITIGATION_MARKER_MISSING", "TITLE_DERIVED", "FORM_HEADING_IN_VALUE"] },
          "message": { "type": "string" },
          "field": { "type": "string" },
          "excerpt": { "type": "string", "maxLength": 60 }
        }
      }
    },
    "pendingPlaceholder": {
      "type": "object",
      "additionalProperties": false,
      "required": ["slug", "codeMarker", "allowlistIssue"],
      "properties": {
        "slug": { "type": "string", "pattern": "^[a-z0-9]+(?:-[a-z0-9]+)*$", "maxLength": 40 },
        "codeMarker": { "type": "string" },
        "allowlistIssue": { "type": "string" }
      }
    },
    "nextSteps": { "type": "array", "items": { "type": "string" } }
  }
}
```

### Descriptions proposed for the five existing tools

They have none today, so an agent routing between seven tools sees only names and schemas ([`server.ts:16-57`](../../../packages/mcp/src/server.ts)). Text for D13, with `idempotentHint: true` and `openWorldHint: false` added to their annotations; `tools/list` changes, no result does.

| Tool | Description |
| --- | --- |
| `list_components` | "List the components in the design-system catalog with package, level and whether `@egdev/ui` exports them. Optional filters: `package`, `level`." |
| `get_component` | "Get one exported component: its props (types, defaults, descriptions), CVA variants, compound parts, anatomy and catalog entry. If you only have a need, not a name, call `find_capability` first." |
| `get_tokens` | "List design tokens (name, value, group) from `@egdev/tokens`, optionally filtered by `group` or name `prefix`. Values are the app defaults; the Pulso overrides are in `get_design_system_md`." |
| `get_material_recipe` | "Get the Material recipes (elevated surface, overlay, well) and the tokens each one uses. Omit `id` for all of them." |
| `get_design_system_md` | "Get the generated design-system reference as Markdown: composition guide, typography, colours, spacing, components and usage rules. Large; prefer the narrower tools." |

## Tests (T4, test first)

Each work unit starts with a RED run that fails for the stated reason (module not found, then the failing case). Commands are the repository's own; nothing here adds a runner or a dependency.

| Layer | File | What it proves |
| --- | --- | --- |
| Unit, capability | `packages/mcp/tests/find-capability.test.mjs` (new) | On a small fixture artifact built in the test: every confidence rule, the ranking tie-breaks, tiers and caps (`omitted`), part suppression, explained-term suppression, the synonym cap, synonym validity, `family`, `composition`, `absorbed` and `not_exported` classification, claim conjunction, `unverifiable` and `not_applicable`, `register` effects and `UNKNOWN_REGISTER`, normalization (diacritics, camelCase, plural folding that never produces `focu`), input errors, byte-identical repeat calls, and the R9 negative fixture (remove a component, or the family's export, and the answer flips). |
| Unit, artifact-derived | `packages/mcp/tests/capability-invariants.test.mjs` (new) | The invariants below over the real installed artifact, so tests follow each release instead of hard-coding it. |
| Unit, draft | `packages/mcp/tests/draft-consumer-request.test.mjs` (new) | Exact body goldens (all fields, minimal, unchecked boxes), CRLF normalization, shorthand to URL, slug rules, errors in form order, each warning with a positive and a negative corpus, `complete`, determinism, inputs never mutated. |
| Drift | `packages/mcp/tests/consumer-request-form.test.mjs` (new) | The form mirror equals [`consumer_request.yml`](../../../.github/ISSUE_TEMPLATE/consumer_request.yml) (ids, types, labels, `required`, checkbox labels, `labels`, note sentences); fails closed on an unknown element or key; the placeholder pattern still appears in [`guard.mjs`](../../../packages/cli/src/guard.mjs). |
| stdio | [`packages/mcp/tests/stdio.test.mjs`](../../../packages/mcp/tests/stdio.test.mjs) (edit) | Seven tools listed (the pinned list at line 13 grows); both emitted input schemas equal the JSON above; valid calls, missing-hint call and invalid-argument calls; the server keeps serving after errors. |
| Structural | [`packages/mcp/tests/read-only.test.mjs`](../../../packages/mcp/tests/read-only.test.mjs) (edit) | The existing network scan still passes; new: `src/capability/**`, `src/request/**` and the two tool modules import no `node:` module. |
| README | [`packages/mcp/tests/readme-examples.test.mjs`](../../../packages/mcp/tests/readme-examples.test.mjs) (edit) | Requests, responses and digests of the new examples (below). |
| Packed | [`scripts/mcp-packed.test.mjs`](../../../scripts/mcp-packed.test.mjs) (edit) | The offline packed install answers both tools with artifact-derived expectations, like the calls at lines 66-82. |

**Artifact-derived invariants** (all held in the prototype on 0.26.1; the counts are what each covered):

1. Every PascalCase export `N` gives `{component: N}` → `found`, with rank 1 equal to `N` (170).
2. Every catalog row with `available: false` gives `{component: name}` → `found` for a family, `composition` for a recipe, `not_exported` for absorbed and unexplained rows, with `available: true` only for families; and `{need: name}` ranks that row first as `exact` (14).
3. Every prop of every export gives `{component, prop}` → `found` (737).
4. Every published enum value gives `{component, prop, variant}` → `found` (304), and a made-up value gives `not_found` with the known values in `detail`.
5. Every enum prop without a published value set gives `unverifiable` for a value check (79).
6. Two identical calls return identical text (more than 600 needs, including stop-word-only, non-Latin and unknown inputs).
7. `available: true` implies rank 1 is `exact` or `strong` with state `available` or `family`, and never a hook, helper or utility.
8. At most 8 matches and a response of at most 16 KB (largest observed: 4,575 bytes).

**README example harness.** The five-tool test assumes things the new tools break; the changes, with the five existing examples left untouched and green as the PRESERVE check:

1. `expectedToolInputs` ([line 19](../../../packages/mcp/tests/readme-examples.test.mjs)) holds only field lists and `checkSchema` ([line 53](../../../packages/mcp/tests/readme-examples.test.mjs)) demands `{type: 'string'}` per field. It cannot express `description`, `minLength`, `maxLength` or a boolean, so the two new tools compare the emitted schema with the JSON above.
2. `expectedIds` ([line 26](../../../packages/mcp/tests/readme-examples.test.mjs)) is the tool names plus `get_component_unknown`; it becomes an explicit example-id to tool map (the marker regex already accepts `[a-z_]+`).
3. `checkRequest` ([line 68](../../../packages/mcp/tests/readme-examples.test.mjs)) requires each example to pass every declared field ("documented filter coverage", line 84) and compares `typeof` with the schema type. New rule: arguments are declared fields, required fields are present, and every field of a tool appears in at least one of its examples.
4. `golden` ([line 90](../../../packages/mcp/tests/readme-examples.test.mjs)) recomputes the expected result from the artifact; for the new tools it calls the compiled pure functions on the installed artifact. That checks documentation freshness; semantics are covered by the unit tests, so it is not an independent oracle.
5. `checkResponse` ([line 122](../../../packages/mcp/tests/readme-examples.test.mjs)) special-cases `get_component_unknown` for errors without a digest; it generalizes to "an example without a digest is a plain-text `isError` example".
6. The self-tests that tamper with an example to prove detection get the same treatment for one new example.

**README examples and digests.** New marked blocks, with stable inputs: `find_capability` (`{ "need": "progress bar" }`), `find_capability_claim` (`Button`, `variant`, `danger`), `find_capability_not_found` (the fictional "quantum flux capacitor"), one `register` example chosen by T4 from a token that `tokenScopes[]` overrides, `draft_consumer_request` (fictional app and issue) and `draft_consumer_request_invalid` (plain-text error, no digest, like `get_component_unknown`). `pnpm mcp:readme` regenerates every digest-bearing example through the real server ([`mcp-readme-examples.mjs`](../../../scripts/mcp-readme-examples.mjs) needs no change) and `pnpm test:mcp` fails on a stale one, so a release cannot ship drifted examples.

**Verification commands (T4, exact):**

- `pnpm --filter @egdev/mcp run typecheck`
- `pnpm test:mcp`
- `pnpm mcp:readme`, then `node scripts/mcp-readme-examples.mjs --check`
- `pnpm release:pack`, then `pnpm test:mcp:packed`
- `pnpm lint`
- `pnpm test:artifact` and `pnpm test:system` (the artifact stays untouched)

## Versioning and release

| Package | Change | Version |
| --- | --- | --- |
| `@egdev/mcp` | Two tools, plus metadata for the five existing ones if D13 | 0.4.30 → **0.5.0**: a new backwards-compatible capability is a minor under [semver for 0.x](../../distribution/versioning.md#semver-under-0x) |
| `@egdev/system` | None: artifact, `system.md` and `renderSystemMd` untouched | 0.26.1 |
| `@egdev/cli` | None in #702 (D14) | 0.10.0 |
| `@egdev/ui`, `@egdev/tokens` | None | 0.23.1, 0.13.0 |

- Follow the [bump procedure](../../distribution/versioning.md): edit the manifest, add `## 0.5.0` at the top of the changelog with `(#702)` on each entry (so `release.json` records the issue under `@egdev/mcp`), refresh the README with `pnpm mcp:readme` (its version sentence reads `@egdev/mcp 0.5.0` and `@egdev/system 0.26.1`), run `pnpm test:mcp` and `pnpm release:pack`, and commit them together.
- Unchanged packages keep their versions and tarball names; `@egdev/mcp` keeps `@egdev/system` at `workspace:0.26.1`. No new dependency: the SDK (1.32.2) and zod (4.6.7) are already in the manifest, and the repository rule on dependencies is not engaged.
- Consumers receive the tools with `egdev-ds upgrade`. `.mcp.json` (`node_modules/@egdev/mcp/dist/index.js`) and doctor DS050 are unchanged, and agents see the tools in `tools/list` with no consumer edit.
- The CHANGELOG entry, proposed:

  ```markdown
  ## 0.5.0

  ### Added

  - `find_capability` searches the installed artifact for a component, prop, variant, composition or token that fits a need, or checks an exact claim such as `Button` with `variant` `danger`, and returns an explicit `available: false` with guidance when nothing matches. (#702)
  - `draft_consumer_request` returns the title and Markdown body of a Consumer request issue in the form's exact shape, with warnings for solution-prescribing text. It never opens an issue. (#702)
  ```

- If D12 is approved later, it is a separate `@egdev/system` minor (and a look at the 768 KiB budget), followed by an `@egdev/mcp` patch for the refreshed README digests. The matcher reads each source behind a small accessor, so enriching the artifact does not change either tool's contract.

## Documentation to change (T4)

| Path | Change |
| --- | --- |
| [`packages/mcp/README.md`](../../../packages/mcp/README.md) | The tool list sentence names seven tools; new "Find a capability" and "Draft a consumer request" sections with marked examples; a short "What the lookup can and cannot tell you" in consumer terms (no component prose, unpublished enum values, unexported rows unexplained). The `pnpm test:mcp:packed` sentence ("calls every tool") stays true. |
| [`packages/mcp/CHANGELOG.md`](../../../packages/mcp/CHANGELOG.md) | The `## 0.5.0` section above. |
| [`docs/distribution/consumer-requests.md`](../../distribution/consumer-requests.md) | One paragraph under step 1, below. |
| [`docs/odd/distribution/346-egdev-mcp.md`](../../odd/distribution/346-egdev-mcp.md) | Amendment notes at R4 and at the thin-reader sentence, in its existing "(amended by owner approval …)" form, after D2. |
| [`.github/ISSUE_TEMPLATE/consumer_request.yml`](../../../.github/ISSUE_TEMPLATE/consumer_request.yml) | One YAML comment above `body:`; no behavior change. |
| `odd/tasks/tooling-702-705.md` | The owner approval in the log (parent). |
| Not changed | `AGENTS.md`; the agent block `init` scaffolds (D14); the root README; `docs/MCP.md` (Storybook); `docs/ARQUITECTURA.md`; `packages/cli/**`; `packages/system/**`. |

Proposed paragraph for step 1 of the consumer requests flow:

> Agents that have the `@egdev/mcp` server can check first and draft the issue without leaving the session: `find_capability` reports whether the installed DS already offers a component, prop, variant or token for the need (or a documented composition), and `draft_consumer_request` returns the issue title and body in the form's exact shape. Both are read-only. The agent shows the draft to the user and files it only with their approval.

Proposed first sentence of the README: "The server exposes `list_components`, `get_component`, `get_tokens`, `get_material_recipe`, `get_design_system_md`, `find_capability` and `draft_consumer_request`."

## Implementation sketch (T4, not part of this approval)

Four work units, in order, each test first and inside its allowed surface:

| Unit | Creates or edits |
| --- | --- |
| WU1 capability core | New: `packages/mcp/src/capability/{types,normalize,build-index,search,claim,synonyms}.ts`, `packages/mcp/src/tools/find-capability.ts`. Edit: `packages/mcp/src/artifact.ts` (optional `compositionRecipes`, narrowed component fields through type guards, `type` not `interface`, no `any`). Tests: `find-capability.test.mjs`, `capability-invariants.test.mjs`. |
| WU2 draft core | New: `packages/mcp/src/request/{form,checks}.ts`, `packages/mcp/src/tools/draft-consumer-request.ts`. Edit: the YAML comment. Tests: `draft-consumer-request.test.mjs`, `consumer-request-form.test.mjs`. |
| WU3 wiring | Edit: `packages/mcp/src/server.ts` (two `registerTool` calls reusing `result`, `unknown` and `annotations`, plus D13 metadata), `stdio.test.mjs`, `read-only.test.mjs`, `scripts/mcp-packed.test.mjs`. |
| WU4 docs and examples | Edit: `readme-examples.test.mjs`, `packages/mcp/README.md`, `packages/mcp/CHANGELOG.md`, `docs/distribution/consumer-requests.md`, `docs/odd/distribution/346-egdev-mcp.md`. |

The parent owns the manifest bump, `pnpm mcp:readme`, `pnpm release:pack`, the PR and closing #702 after the release.

## Alternatives considered

| Alternative | Why not |
| --- | --- |
| A `query` argument on `list_components` or `get_component` | Mixes listing with ranking and changes outputs the README digests pin. |
| One combined tool that looks up, then drafts | The lookup is safe to call freely; the draft precedes an outward action. They deserve separate descriptions and separate approval profiles. |
| An MCP prompt or resource for the form | Agents call tools; prompts need client UI and resources take no parameters. |
| `outputSchema` and `structuredContent` | The five existing tools return JSON text; two conventions in one server would split every client's handling. |
| Embedding or LLM ranking | Not offline or deterministic; digests and golden tests become impossible. |
| The matcher in `@egdev/system` | Gives a CLI a shared function later but forces a system release now (D3). |
| A prefilled form URL | Unverified encoding rules, URL length limits and consumer text in browser history; the plain URL is already documented (D10). |

## Risks

- **Recall.** With no component prose, a need phrased without any DS vocabulary ("a control to pick a date") returns `not_found` although composition may cover it. Mitigation: `not_found` never claims impossibility and points to the composition guide and the CATALOGACION order; one-line summaries are the follow-up (D12).
- **Over-trust.** Agents may read `found` as "fits". The description, `guidance`, the one-sentence `excerpt` and the README all say otherwise; the tool cannot enforce it.
- **Skipped lookup.** Nothing forces `find_capability` before `draft_consumer_request`. The order lives in the descriptions, and optionally in the agent block (D14).
- **Synonym table.** At most 40 hand-written entries, kept honest by the validity test and the `partial` cap; the registry's `aliases` field (empty today) would be the better home later.
- **Heuristic warnings.** English-only, tuned on a small corpus. They warn and never block, so a false positive costs one ignored warning and a false negative costs a maintainer's triage. Outcomes written in Spanish are not covered.
- **Body shape.** The Markdown mirrors GitHub's rendering of issue forms, which is known but not captured in the repository; T4 step 0 compared it with real issues and corrected two details (see Output).
- **Harness churn.** The README test pins the five existing examples and assumes string inputs; the edits are listed, and the five existing examples must stay green and unchanged.
- **Catalog vocabulary.** The classification reads `level: recipe` and the Spanish action values `componer` and `absorber`; a vocabulary change would reclassify rows silently. Invariant 2 catches it for today's rows.
- **Retired components stay opaque.** `not_exported` cannot name the replacement (`HoverCard` → Popover) until the artifact carries it (D12); a consumer has no `docs/CATALOGO.md`, so the guidance gives the URL, which can be newer than the installed release.
- **Prototype limits.** It did not cover `register`, the synonym validity test or the draft heuristics beyond a small corpus. Its numbers are evidence for the design, not a contract; T4's tests pin the real behavior.

## Owner decisions

- **D1 — Tool names?** Recommended: `find_capability` and `draft_consumer_request`. Verb and noun in snake case like the five existing tools; the second name is the issue's own. Rejected for the first: `search_design_system` (vague), `check_capability` (suggests a boolean), `find_component` (too narrow).
- **D2 — Amend the #346 contract?** Recommended: yes. Record in `docs/odd/distribution/346-egdev-mcp.md` that R4 ("exactly five tools") now lists seven and that "thin reader" and R13 mean "adds no design-system facts", so deterministic search and templated drafting over the artifact are in scope.
- **D3 — Where does the matcher live?** Recommended: in `@egdev/mcp`, with `@egdev/system` unchanged. Extract it next to `renderSystemMd` only when a second consumer, such as a CLI command, needs it.
- **D4 — Matching scope in v1?** Recommended: exports (components, parts, hooks, helpers), props (names and descriptions), CVA variant values, catalog rows including unexported ones, composition recipes and token names. Out: `propNaming[]` as a match source (annotation only), material recipes, typography roles, `anatomyUtilities`, `types`, `assets` and `classNameAllows`.
- **D5 — Search tokens too?** Recommended: yes, by name with full term coverage and at most 5 per call. No value-to-token lookup: equal values differ in meaning, and property-aware mapping belongs to [#703](703-doctor-hand-written-values.md).
- **D6 — A synonym table?** Recommended: yes, at most 40 hand-written entries in `@egdev/mcp`, every target validated against the artifact by a test and synonym hits capped at `partial`. Alternative: wait for registry aliases (0 of 211 today).
- **D7 — Output bounds?** Recommended: fixed caps (8 matches, 5 tokens, 3 `why` strings) and no `limit` input, which keeps ordering stable and the schema small.
- **D8 — The `register` hint?** Recommended: keep it minimal in v1: scoped token values, `register` axis values and an `UNKNOWN_REGISTER` caveat, with no effect on ranking.
- **D9 — Pre-flight boxes?** Recommended: `duplicateSearchDone` and `understandsDsDecides` default to `false`, leave the boxes unchecked and raise a warning. The tool never ticks a box itself: it cannot search GitHub, and the attestation belongs to the agent or the user.
- **D10 — Body fidelity and links?** Recommended: the body is strictly the form's shape, with no appended lookup result or version section; lookup evidence and the `designSystem` identity ride beside it. Return the plain `issues/new?template=consumer_request.yml` URL, with no query-string prefill.
- **D11 — Return a pending placeholder?** Recommended: yes, a deterministic `TBD-<slug>` code marker and allowlist issue, with the slug pattern drift-tested against the guard.
- **D12 — Enrich the artifact?** Recommended: not in #702. Open a separate `@egdev/system` issue for enum value lists, one-line component summaries, catalog status, replacement, legacy name and spec path, and registry aliases. v1 degrades to `unverifiable` and `not_exported`. Budget today: 45,724 B of headroom under the 768 KiB test.
- **D13 — Describe the five existing tools?** Recommended: yes, in the same release and as a separate commit: the one-line descriptions above plus `idempotentHint` and `openWorldHint: false`. `tools/list` changes; no result does.
- **D14 — Mention the tools in the agent block?** Recommended: not as a CLI change of its own. `init` never rewrites an existing block and a change needs a CLI minor bump; if the [#703 proposal's](703-doctor-hand-written-values.md) agent-block edit for new scaffolds is approved, fold one bullet naming the two tools into that same change; otherwise rely on the tool descriptions.

## T4 implementation notes (2026-12-04)

Recorded when the code was written, so the approved text and the code can be compared. Nothing below changes a decision, a tool name, an input or an output field.

**Step 0 result.** Two corrections to the draft body, both in [Output](#output): a ticked box is `- [x]`, and the body ends with one newline. Every golden, the README example and the tests use the corrected shape.

**Where the approved text left a detail open, and what T4 chose.**

| Topic | Choice |
| --- | --- |
| Exactness | `exact` when the need's words, before the stop list is applied, or its searched terms equal the identifier's words (so `ListItem row variant` is exact for the need "ListItem row variant" although `variant` is a stop word). |
| Weak tier threshold | A description-only hit needs `min(2, terms)` distinct term hits: two for a need of two or more words, one for a single-word need. It reproduces the published `omitted: 1` for "toast" (the `ToastProvider.children` description). |
| Synonym matching | A query word reaches an entry's synonyms by equality or plural folding; every target phrase must hit the identifier; `kinds` limits an entry to some match kinds (`error` reaches tokens only); a hit on a word that another term already matched still counts, which is why "modal dialog" is `partial` for `Dialog`. |
| Claim without a `prop` hint | `variant` is looked up on every axis of the component and its parts (`found`, else `unverifiable` when a prop of that component is an enum with no published values, else `not_found`); with no component it is searched on every axis (`found_elsewhere` or `not_found`). |
| Claim statuses | `found_elsewhere` gives `candidates`; a hint that cannot be looked up because the component is not an export (composition, absorbed, not exported, not found) gives `unverifiable` for `prop` and `variant`, and the component's own result decides the status. `not_applicable` passes the conjunction, as approved. A family is looked up through its exports, and a prop found on one is reported `on ToastProvider`. |
| `NON_COMPONENT_EXPORT` | Raised when the rank-1 match, or the `component` hint, is a hook, helper or utility; a hook further down the list (`useToast` after the `Toast` family) raises nothing. |
| Other matches in a claim | Same-value variants on other components and props found without a component are `partial` matches; at most four of each. |
| `excerpt` | The first sentence without its closing period, as in the published claim example. |
| `convention` | Present on a prop match whenever `propNaming[]` has a row for that name that lists the component; the published claim example omitted it for `Button.variant`, which the artifact does cover (`visual-treatment`, approved). |
| Derived title | Verb-first is advice, not enforced: the first sentence of the outcome, Markdown marks stripped, first letter lowercased unless the first word has two or more capitals (an acronym or an identifier such as `IconButton`), cut at a word boundary within 80 characters; `interface outcome` when nothing is left. |
| Slug | NFKD, combining marks stripped, so `café` gives `cafe`; apostrophes of both kinds removed; cut at the last `-` within 40 characters (kept whole when the 41st character is a `-`), hard cut when there is none. |
| `nextSteps` order | As in the published complete draft: approval, `formUrl`, the first note sentence, the placeholder, the second note sentence, confidentiality. |
| Messages | Caveat, warning and check `detail` texts are templated strings chosen in T4; the codes, fields and statuses are the approved ones. |

**Surfaces the parent still owns** (outside the T4 writer's edit surfaces): the YAML comment above `body:` in `.github/ISSUE_TEMPLATE/consumer_request.yml`, the paragraph under step 1 of `docs/distribution/consumer-requests.md`, the packed-install cases of `scripts/mcp-packed.test.mjs`, `packages/mcp/CHANGELOG.md` and the manifest bump.
