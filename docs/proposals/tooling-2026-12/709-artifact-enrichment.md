# #709 — Artifact enrichment: value lists, summaries, catalog status and naming meanings

Status: Draft for owner approval, docs only ([`odd/tasks/followups-708-711.md`](../../../odd/tasks/followups-708-711.md) S3, T3). It authorizes no code, test, release, token or GitHub change. Implementation (T5) starts after the owner answers the [decisions](#owner-decisions) (T4).

[Issue #709](https://github.com/egdev6/egdev-design-system/issues/709), follow-up to [#702](702-mcp-capability-and-request-tools.md) (decision D12, owner-approved 4 December 2026) · contracts it touches: the [artifact guide](../../distribution/design-system-artifact.md), the [#382 size budget](../../odd/agent-fidelity/382-artifact-size.md) and the [`@egdev/mcp` README](../../../packages/mcp/README.md). Evidence tags: **[E]** observed in repository files or code; **[P]** observed in a throwaway prototype run against the shipped `@egdev/system` 0.26.1 artifact, in a scratch directory outside the repository, with nothing committed ([how the numbers were produced](#how-the-prototype-numbers-were-produced)).

## Proposal in short

- `design-system.json` gains four groups of **additive, optional** fields and no new top-level key. `schemaVersion` stays `1.0.0`, as it did for every earlier additive field.
  - `components[].props[].values`: the value list of **all 171 enum props**. The builder already receives each list from `react-docgen-typescript` and discards it. The proposal keeps it, sorted, and fails the build instead of publishing a partial list.
  - `components[].summary`: the first sentence of the export's JSDoc, for the 168 PascalCase exports that have one.
  - `catalog[]`: `status` on the 14 rows with `available: false` (`family`, `composition`, `absorbed`, `retired`), with `exports`, `replacement` and `specPath` where they apply, and `legacyName` on the 21 rows whose pre-catalog name differs from their name.
  - `propNaming[]`: `meaning` (211 rows) and `aliases`, written only when non-empty (0 rows today).
- Measured cost [P]: **+49,069 B**, from 740,708 B to 789,777 B, which is 3,345 B **over** the 768 KiB test limit. `propNaming[].meaning` alone is 24,814 B; without it everything fits with 21,469 B to spare.
- Recommendation: ship all four, raise the per-file limit to **832 KiB** (62,191 B of headroom; the 1 MiB test stays) and open a separate structural issue. The file grew 141,465 B between 23 November and 4 December, so the raise buys time and does not solve growth.
- `find_capability` [P]: of 817 value checks over the 171 enum props, 507 are `unverifiable` today and 6 are **wrong refutations** (`Text` with `variant` `eyebrow`, `section`, `show`, `hero`, `display` or `inverse` answers `not_found`). All 817 become `found`. By design, a retired component also names its replacement and its record, and the six identifier-shaped legacy names (`PostCard`, `StageFrame` and four more) resolve to their successors.
- `system.md` grows by 41,876 B (+8.3%). Releases: `@egdev/system` 0.26.1 → **0.27.0** and `@egdev/mcp` 0.5.0 → **0.6.0**; `@egdev/ui`, `@egdev/tokens` and `@egdev/cli` do not change.
- Two findings outside the issue's text: the value list the MCP uses today (CVA axes) is wrong, not only incomplete, for `Text.variant`; and three props typed as a number or a preset (`Gauge.size`, `GaugeGroup.size`, `PhotoFrame.ratio`) get `found` for any value, `banana` included ([P], D15).

## Evidence

### Why 79 enum props have no value list [E][P]

`type` is the only thing the artifact keeps of a prop's type. [`build-artifact.mjs:952`](../../../scripts/build-artifact.mjs) copies `prop.type.name`, so every enum prop reads `type: 'enum'`. The parser is configured with `shouldExtractLiteralValuesFromEnum: true` (line 85), which is why docgen holds each union's literals in `prop.type.value`, and the props map throws them away.

The only value lists that reach the artifact are **CVA anatomy axes**, the variant keys of a recipe. The #702 reader matches a prop to the axis of the same name ([`build-index.ts:130-146`](../../../packages/mcp/src/capability/build-index.ts)), which works for 92 of the 171 enum props. For the other 79, a scan of each component's `types.ts` [P] finds four causes:

| Cause | Props |
| --- | --- |
| Not a recipe axis at all: `Heading.level` picks the native tag and is "independent of its visual recipe" (its JSDoc), `Icon.name` picks artwork, `Tooltip.side` is a placement that Radix flips | 68 |
| A recipe axis written as an identifier the anatomy extractor does not resolve: `gap`, `justifyContent` and `alignItems` of `Stack` and `Cluster` (`gap: gapClasses`, [`stack/types.ts:48-59`](../../../packages/ui/src/primitives/stack/types.ts)) | 6 |
| A recipe axis written as an object followed by `satisfies Record<…>`, which `visualAnatomy` does not unwrap (it needs a plain object literal): `Heading.tone`, `Text.tone`, `PullQuote.tone` and `PullQuote.variant` | 4 |
| An inline axis in a recipe the builder does not attribute to the export: `Panel.variant` | 1 |

The extractor follows an identifier only for four hard-coded Text and Heading maps ([`build-artifact.mjs:171`](../../../scripts/build-artifact.mjs)). A prop's accepted values live in its TypeScript type, not in the style recipe, and the recipe route is fragile even where an axis exists.

A scratch replica of the builder's props pipeline (737 props and 171 enum rows, the artifact's own counts) shows what docgen holds [P]:

| Enum props | Count | docgen has a literal list | String lists | Numeric lists |
| --- | --- | --- | --- | --- |
| With an axis of the same name | 92 | 92 | 86 | 6 |
| Without one | 79 | 79 | 57 | 22 |
| Total | 171 | **171** | 143 | 28 |

The lists hold 817 values: 507 in the 79 props and 310 in the 92. The 54 `IconName` values appear in four props (`Icon.name`, `Indicator.badgeIcon`, `FieldMessage.icon`, `EmptyState.icon`), and the 171 lists have 103 distinct contents. Two more observations decide the design:

1. **The CVA list can be wrong, not only missing.** For 91 of the 92 axis-backed props the axis equals docgen's list as a set. For `Text.variant` the axis lists `body`, `body-large` and `lede`, while the prop type admits nine values, including its own default `eyebrow` ([`text/types.ts:11-14`](../../../packages/ui/src/primitives/text/types.ts)). The axis comes from `textBodyVariants` only: `textVariants` declares `variant: textVariantClasses` ([line 49](../../../packages/ui/src/primitives/text/types.ts)), an identifier outside the extractor's list of four. `find_capability` refutes every value outside the axis today. For all 92 props the axis is a subset of the type's list, which makes "axis ⊆ values" a usable drift test.
2. **docgen's order is not source order.** `HeadingLevel` is declared `1 | 2 | 3 | 4 | 5 | 6` ([`text/types.ts:23`](../../../packages/ui/src/primitives/text/types.ts)) and docgen returns `2, 3, 4, 5, 6, 1`. `IconName` is declared starting `'github' | 'youtube'` ([`icon/types.ts:8`](../../../packages/ui/src/atoms/icon/types.ts)) and docgen starts with `menu`, `search`, `github`. TypeScript orders union members by internal type id, so an unrelated edit can reorder a list and make `--check` report a stale file. The proposal sorts.

### What a one-line summary can come from [E][P]

`components[]` has no component-level text: the pinned key set is `name, package, source, props, variants, parts, anatomy, layout, surfaceUsage, composedOf` ([`design-system-artifact.test.mjs:3487-3490`](../../../scripts/design-system-artifact.test.mjs)). Three candidate sources:

| Source | Coverage | Verdict |
| --- | --- | --- |
| First sentence of the export's JSDoc | 167 of 170 PascalCase exports on the value symbol, 140 on the `<Name>Props` alias, 168 on either; only `Slot` and `Slottable` (Radix re-exports) have neither. Across the 168 documented PascalCase exports the first sentence has a median of 77 characters, a 90th percentile of 100 and a maximum of 186 (`ArticleFeature`); none is over 200 and two are over 160. | **Use.** The builder already reads the same text for `parts[].description` ([`build-artifact.mjs:484`](../../../scripts/build-artifact.mjs)). |
| `docs/components/**/spec.md` | All 122 spec files have a `## 1. Purpose and scope` section, but only 55 of the 114 single-name catalog rows (names that are not an `A / B` pair) have any `spec.md`, the section is multi-paragraph (257 to 5,277 characters in the five files sampled) and a component has several versions, some of them amendments. | Reject: half the coverage and the wrong grain. |
| Catalog `notas` | All 117 rows, but every one opens with a status phrase (`Implemented …`, `Working-tree …`, `web catalog v0.1 …`, `Retired …`) followed by issue links and progress notes. | Reject: parsing prose. |

The first-sentence rule (collapse whitespace, cut after the first `.`, `!` or `?` followed by a space or the end) was run over the 187 documented exports [P]: no cut at an abbreviation such as `e.g.`, no unbalanced backtick or parenthesis, every result ends with sentence punctuation and no two exports share a summary. 22 documents have more than one sentence, so the summary is a strict prefix. The three shortest PascalCase results are `Decision action.` (`AlertDialogAction`), `Explicit close action.` (`DialogClose`) and `Compact search launcher.` (`TopBarSearchCompact`): terse, but enough for a pointer.

### Catalog status is prose and convention today [E]

`catalog[]` rows have seven fields (pinned at [`design-system-artifact.test.mjs:3484`](../../../scripts/design-system-artifact.test.mjs)). The builder derives them from [`docs/catalog.json`](../../catalog.json) ([`build-artifact.mjs:1159-1172`](../../../scripts/build-artifact.mjs)), which [`scripts/build_catalog.py`](../../../scripts/build_catalog.py) generates from [`scripts/catalog_data.py`](../../../scripts/catalog_data.py). It drops `actual` (the pre-catalog name), `nivelActual` and `notas`. `available` is true only when every name in the row is a public export, so it is false for 14 rows, and the 14 have four different causes:

| Cause | Rows | How the repository records it today |
| --- | --- | --- |
| Documented composition | 6: `CommunityGrid`, `GalleryLightbox`, `MobileMenu`, `ProjectsGrid`, `TipsSlider`, `UserMenu` | `level: recipe` and `action: componer` |
| Absorbed | 3 rows that share the name `ListItem row variant` (legacy names `NoteItem`, `ArticleItem`, `StreamItem`) | `action: absorber` and `composes: ['ListItem']` |
| Family under prefixed names | 2: `Toast` (`ToastProvider`, `useToast`) and `LiveBand` (six exports) | Nothing: the name is a prefix of exports |
| Retired | 3: `HoverCard`, `GaugeDock` (legacy `GaugeStrip`), `ModuleRail` | Prose in `notas` ("Retired from @egdev/ui by owner decision …", pinned by a regex for `ModuleRail` at [`design-system-artifact.test.mjs:1111`](../../../scripts/design-system-artifact.test.mjs)) and a `docs/components/<kebab-name>/RETIRED.md` record |

Three more facts shape the design:

- **Legacy names.** 21 of the 117 rows have an `actual` that is neither `—` nor the row's name. Six are identifier-shaped (`PostCard` → `ListItem`, `StageFrame` → `PreviewFrame`, `GaugeStrip` → `GaugeDock` and the three absorbed names). The other 15 are Foundation-era labels such as `Field (input)`, `` `.eg-check` `` or `Title + Eyebrow`. `find_capability` answers `not_found` for all six identifier-shaped names today [P].
- **Replacement is prose.** The three records ([`hover-card`](../../components/hover-card/RETIRED.md), [`gauge-dock`](../../components/gauge-dock/RETIRED.md), [`module-rail`](../../components/module-rail/RETIRED.md)) share a title (`# <Name> — retired`), a `**Status:**` line and an `## Alternatives` section whose names sit inside sentences and links. Nothing ties a record to a catalog row except the folder name.
- **There is no uniform spec path.** `docs/components/<kebab-name>/` exists for 104 of the 114 single-name rows, but only 55 have any `vN.M/spec.md` (48 have one in their latest version folder). The others keep their contract in `implementation.md`, an amendment or an issue, and `notas` cite approval documents with several path forms (`components/…`, `docs/components/…`, issue links). A path can be derived only where a record has a fixed name, and that name is `RETIRED.md`.

### Naming registry [E]

`propNaming[]` ships `{id, name, status, components}`. Its source, [`skills/_shared/prop-naming.json`](../../../skills/_shared/prop-naming.json), holds 211 entries with `meaning` (22,069 B in all; median 100 B, 90th percentile 149 B, maximum 423 B), `whenToUse` (22,720 B), `avoid` (23,809 B) and `aliases`, which is empty in all 211. Two rules of the registry's own generator matter ([`scripts/prop-naming.mjs:101-110`](../../../scripts/prop-naming.mjs), [`docs/prop-naming.md`](../../prop-naming.md)): aliases are "search references, not accepted extra API props", and the content hash that approvals cover is computed over `{id, name, meaning, whenToUse, avoid, status, aliases, exceptions}`. **Adding an alias changes the convention's hash and needs a fresh scoped approval.** Publishing `aliases` is therefore plumbing; filling the table in is a registry workflow with its own approvals.

### Budget and growth [E][P]

The limit is [`design-system-artifact.test.mjs:3256`](../../../scripts/design-system-artifact.test.mjs): every JSON that `@egdev/system` ships stays within 768 KiB (786,432 B). Line [`3277`](../../../scripts/design-system-artifact.test.mjs) separately keeps the artifact under 1 MiB (1,048,576 B). The 768 KiB figure is an early-warning tripwire: [#382 D3](../../odd/agent-fidelity/382-artifact-size.md) chose it "before the checker limit", and the repository does not name the tool that enforces the 1 MiB check limit (T11 of [`odd/tasks/agent-fidelity.md`](../../../odd/tasks/agent-fidelity.md) calls it "the 1 MiB check limit"). The [artifact guide](../../distribution/design-system-artifact.md) sets the policy for reaching it: "revisit the representation rather than removing data". #382 also considered and set aside splitting sections into files with a manifest ("Revisit if the budget is reached").

Headroom today is 786,432 − 740,708 = **45,724 B**. The size of the file at release commits (compact JSON read from git objects) shows how fast it is being used [P]:

| Date | Commit | Bytes |
| --- | --- | --- |
| 2026-11-23 | `dc5900dd` | 599,243 |
| 2026-11-29 | `b054917b` | 619,047 |
| 2026-12-01 | `a115bbac` | 664,808 |
| 2026-12-03 | `f82137d7` | 703,970 |
| 2026-12-04 | `86d7fcfb` | 740,708 |

The file grew 141,465 B between 23 November and 4 December, and 19,804 B in the first 6 days of that span. Those are bursts of component work, not a forecast, but at either pace today's headroom lasts days to weeks, with or without this proposal.

Where the bytes are: `components` 590,142 B (80%), `anatomyUtilities` 53,135, `tokens` 25,753, `propNaming` 24,758, `catalog` 18,783 and `assets` 15,445; every other top-level field is under 6 KB. Inside `components`: `variants` 223,369, `props` 170,608, `anatomy` 69,076, `surfaceUsage` 35,927, `parts` 25,566, `composedOf` 22,858 and `layout` 18,272.

### How the prototype numbers were produced

Everything marked [P] ran read-only against the shipped files, in a scratch directory outside the repository.

- **Sizes.** The shipped `design-system.json` was parsed, each enrichment was added in memory and the result was measured with the builder's own serialization (`${JSON.stringify(artifact)}\n`, [`build-artifact.mjs:1210`](../../../scripts/build-artifact.mjs)). The four deltas add up exactly to the combined one.
- **Value lists.** A replica of the builder's props pipeline (program, virtual props file, docgen with the builder's options) reproduced the artifact's 737 props and 171 enum rows before its `type.value` lists were read.
- **Summaries.** `getDocumentationComment` on the value symbol and on the `<Name>Props` alias of each of the 192 exports.
- **`find_capability`.** The compiled code in `packages/mcp/dist`, run on the shipped artifact ("today") and on an in-memory copy where each enum prop's list was injected as a synthetic anatomy axis, the only value source that reader consumes ("after"). That emulates the reader; it is not the T5 code.
- **`system.md`.** A patched scratch copy of `renderSystemMd`, which first reproduced the committed `system.md` byte for byte and left an unenriched artifact byte-identical.

## Schema change

Every field below is optional for readers, written only when it has a value (no `null`, no empty array) and changes no existing field. There is no new top-level key, so the pinned top-level key set does not move. Emission order is the builder's choice; the tests compare sorted key sets.

| Field | Type | Present when | Rule |
| --- | --- | --- | --- |
| `components[].props[].values` | array of strings or numbers | `type` is `enum` (all 171) | The literal members of the prop's union: unique, numbers ascending, then strings by code unit. Entries keep their JSON type (`Heading.level` is `[1, 2, 3, 4, 5, 6]`) while `default` keeps its existing string form (`"2"`). It lists every literal the prop accepts in any branch of a discriminated props union, and does not say which combinations are valid. A non-literal member fails the build. |
| `components[].summary` | string | The export has JSDoc (168 PascalCase exports) | First sentence of the JSDoc on the exported value, else on `<Name>Props`; whitespace collapsed; at most 200 characters, or the build fails. Hooks and `*Variants` helpers get none. |
| `catalog[].status` | `family`, `composition`, `absorbed` or `retired` | `available` is false (14 rows) | Derived (see [Extraction](#extraction-one-source-of-truth-per-field)). An unavailable row that fits none fails the build. |
| `catalog[].exports` | string array | `status` is `family` | Public exports named `<Name><Uppercase…>` or `use<Name>`, sorted. |
| `catalog[].replacement` | string array | `status` is `retired` | Exported names that replace the component, in the record's order of preference; each must be a public export. |
| `catalog[].specPath` | string | `status` is `retired` | Repository-relative path of the retirement record, which must exist. |
| `catalog[].legacyName` | string | `actual` in `docs/catalog.json` is neither `—` nor the row's name (21 rows) | The catalog's pre-catalog name, verbatim. A search key, not an export. It is what tells the three `ListItem row variant` rows apart. |
| `propNaming[].meaning` | string | Always (211 rows) | The registry's `meaning`, verbatim. |
| `propNaming[].aliases` | string array | The registry lists any | Sorted. Search references, never props. Empty today. |

Unchanged: `available` keeps its meaning ("every name in the row is an export"), so it stays false for the two families, which `status` tells apart. `composes` stays raw text, comma lists included.

A prop with a string list, and one with a numeric list (descriptions shortened):

```json
{"name":"side","type":"enum","required":false,"default":"top","description":"Preferred side of the trigger; Radix flips to the opposite side when there is no room.","deprecated":false,"values":["bottom","left","right","top"]}
{"name":"level","type":"enum","required":false,"default":"2","description":"…","deprecated":false,"values":[1,2,3,4,5,6]}
```

`Text.variant` after the change: `"values":["body","body-large","display","eyebrow","hero","inverse","lede","section","show"]`. A component keeps every existing field and gains one, for example `Icon`: `"summary":"One inline glyph from the closed system set; decorative unless a label names it."`.

Catalog rows, one per status plus the legacy-name cases (the `replacement` lists are drafts, see [Extraction](#extraction-one-source-of-truth-per-field)):

```json
{"name":"HoverCard","level":"molecule","package":"@egdev/ui","radix":"HoverCard","composes":["Surface overlay; internal Radix Portal"],"action":"nuevo","available":false,"status":"retired","replacement":["Popover"],"specPath":"docs/components/hover-card/RETIRED.md"}
{"name":"Toast","level":"molecule","package":"@egdev/ui","radix":"Toast","composes":["Notice recipe, Portal, Icon, IconButton, Spinner; Button md action"],"action":"nuevo","available":false,"status":"family","exports":["ToastProvider","useToast"]}
{"name":"ListItem row variant","level":"molecule","package":"@egdev/ui","radix":"Slot","composes":["ListItem"],"action":"absorber","available":false,"legacyName":"StreamItem","status":"absorbed"}
{"name":"UserMenu","level":"recipe","package":"@egdev/ui","radix":"DropdownMenu","composes":["Avatar, Menu"],"action":"componer","available":false,"status":"composition"}
{"name":"ListItem","level":"molecule","package":"@egdev/ui","radix":"Slot","composes":["Surface recipe; consumer Badge, Button, IconButton, Icon, Link"],"action":"renombrar","available":true,"legacyName":"PostCard"}
```

A naming row: `{"id":"page-top-bar-slot","name":"topBar","status":"approved","components":["WebTemplate"],"meaning":"Consumer-supplied page header region."}`.

### `schemaVersion`

Recommended: stay at `1.0.0`. The [artifact guide](../../distribution/design-system-artifact.md) says an additive field keeps `1.0.0`, "matching prior additive fields", and the value has been `'1.0.0'` since the artifact's first commit (`de5b1041`, 5 November 2026) through `assets`, `typographyRoles`, `parts`, `composedOf`, `anatomy`, `surfaceUsage`, `layout`, `tokenScopes` and `classNameAllows`. The version "describes the shape" for breaking changes (O3 of [#345](../../odd/distribution/345-data-artifact.md)). The cost is that a reader cannot tell an enriched artifact by its version. Readers feature-detect, and the MCP falls back to CVA axes and to today's derived classification when a field is absent, so a mixed release set degrades to today's answers.

The alternative, `1.1.0`, gives a shared signal at the price of two pins ([`design-system-artifact.test.mjs:860` and `:3370`](../../../scripts/design-system-artifact.test.mjs)), the [capability fixture](../../../packages/mcp/tests/capability-fixture.mjs) (line 159), the `Schema:` line of `system.md` and the `designSystem` block of the ten README examples, for a signal nothing in the repository reads.

## Extraction: one source of truth per field

| Field | Source of truth | Deterministic rule | Fails the build when |
| --- | --- | --- | --- |
| `values` | The prop's TypeScript type in `packages/ui/src/**/types.ts` | `prop.type.value` from the parser the builder already runs ([`build-artifact.mjs:80-87`](../../../scripts/build-artifact.mjs)), parsed as JSON literals, de-duplicated and sorted. No CVA axis is read. | An `enum` prop has an empty list or a member that is not a string or number literal. |
| `summary` | JSDoc of the exported value, else of `<Name>Props` | `symbol.getDocumentationComment(checker)`, whitespace collapsed, cut after the first sentence terminator. | The sentence is over 200 characters. A missing JSDoc omits the field; a test pins the two exceptions (D4). |
| `status` | The catalog row and the file system | In order: `retired` when `docs/components/<kebab-name>/RETIRED.md` exists; `family` when an export is named `<Name><Uppercase…>` or `use<Name>` (the rule [`build-index.ts:160`](../../../packages/mcp/src/capability/build-index.ts) applies at query time); `composition` when `level` is `recipe`; `absorbed` when `action` is `absorber`. | An unavailable row fits none (the next planned but unbuilt row must be classified on purpose), or an available row has a `RETIRED.md`. |
| `exports` | `components[]` | The `family` rule, sorted. | Never. |
| `replacement` | One line of the record: ``**Replacement:** `Popover` `` | Names in backticks separated by commas, each checked against the public exports with the error [`compositionRecipes()`](../../../scripts/build-artifact.mjs) already raises (`Non-exported component:`, line 1144). | The record has no such line or a name is not exported. |
| `specPath` | The record's path | `docs/components/<kebab-name>/RETIRED.md`. | The file does not exist, which is also the premise of the `retired` rule. |
| `legacyName` | `actual` in `docs/catalog.json` | Copied when it is neither `—` nor equal to `name`. | Never. |
| `meaning`, `aliases` | `skills/_shared/prop-naming.json`, through the `registry` the builder already reads ([`build-artifact.mjs:979`](../../../scripts/build-artifact.mjs)) | `meaning` verbatim; `aliases` sorted, only when non-empty. | Never: the registry validator already requires `meaning`. |

`replacement` is the only new authored data, one line in each of three records. Drafts taken from the records' own "Alternatives" sections, for the owner to confirm:

| Record | Proposed line |
| --- | --- |
| `docs/components/hover-card/RETIRED.md` | ``**Replacement:** `Popover` `` |
| `docs/components/gauge-dock/RETIRED.md` | ``**Replacement:** `GaugeGroup`, `MeterRow` `` |
| `docs/components/module-rail/RETIRED.md` | ``**Replacement:** `Sidebar`, `NavList` `` |

The records also name `Tooltip` (static hints), `Button` and `IconButton` (separate actions) and `AppShell` with `TabBar` (narrow windows). That is composition guidance and stays in the record, reached through `specPath`. The format of the line is documented in the artifact guide, which is where the artifact's inputs are described.

Prototype logic for the value lists, to show the rule is small (not part of this approval):

```js
// scripts/build-artifact.mjs, beside the props map (line 952)
function enumValues(owner, prop) {
  const members = (prop.type.value ?? []).map(({ value }) => value);
  const values = members.map((text) =>
    /^"(?:[^"\\]|\\.)*"$/.test(text) ? JSON.parse(text) : /^-?\d+(?:\.\d+)?$/.test(text) ? Number(text) : undefined
  );
  if (values.length === 0 || values.includes(undefined)) {
    throw new Error(`Enum prop ${owner}.${prop.name} has a non-literal member: ${members.join(' | ')}`);
  }
  return [...new Set(values)].sort((a, b) =>
    typeof a === typeof b ? (typeof a === 'number' ? a - b : compare(a, b)) : typeof a === 'number' ? -1 : 1
  );
}
```

## Size and budget [P]

Each enrichment applied alone to the shipped file (headroom is 45,724 B):

| Enrichment | Added bytes | Share of the headroom |
| --- | --- | --- |
| `values`, inline, 171 props | 8,017 | 17.5% |
| `summary`, 168 PascalCase exports | 14,925 | 32.6% |
| Catalog `status`, `exports`, `replacement`, `specPath`, `legacyName` | 1,313 | 2.9% |
| `propNaming[].meaning`, 211 rows | 24,814 | 54.3% |
| **All four (S1)** | **49,069** | **107.3%** |

Other measurements that shaped the choices:

- Writing `aliases: []` on all 211 rows costs 2,743 B for no information, hence "only when non-empty".
- Adding `whenToUse` and `avoid` to `meaning` costs 52,015 B more (76,829 B in all), hence "never".
- Interning the value lists into a top-level table with an index per prop (103 distinct lists) saves 2,148 B (5,869 B against 8,017 B). The four copies of the 54-name icon list cost 548 B each.
- Summaries for non-part exports only (111 entries) cost 10,485 B, 4,440 B less, but a part would then lack its own sentence.
- Keeping only the first sentence of each `meaning` saves 437 B: nearly every meaning is one sentence already.

| Scenario | Added | Artifact | Headroom at 768 KiB | Headroom at 832 KiB |
| --- | --- | --- | --- | --- |
| **S1** all four, inline lists, PascalCase summaries | 49,069 B | 789,777 B (771.3 KiB) | −3,345 B | 62,191 B |
| S2 S1 without `meaning` | 24,255 B | 764,963 B | 21,469 B | 87,005 B |
| S3 S1 with interned lists and non-part summaries | 42,481 B | 783,189 B | 3,243 B | 68,779 B |

S1 leaves 258,799 B under the 1 MiB test. If it exceeds the budget, the options are:

| Option | Effect | Cost | Verdict |
| --- | --- | --- | --- |
| A. Raise the per-file test limit to 832 KiB (768 + 64) | S1 fits with 62,191 B. | Revises #382 D3, a tripwire set at 768 KiB, which is 75% of the 1 MiB check limit. At the observed pace the new headroom lasts about 5 to 19 days. | **Recommended**, together with E. |
| B. Defer `meaning` | S2 fits at 768 KiB with 21,469 B. | The naming meanings the issue asks for wait, and the usage rules in `system.md` stay opaque. | Fallback if the owner keeps 768 KiB. |
| C. Lossless levers (interned lists, non-part summaries) | S3 fits with 3,243 B. | A join for readers and a second home for part summaries; the margin is gone after one component. | Keep as a documented lever, not the answer. |
| D. Split into a second shipped JSON | Each file gets its own 768 KiB. | Breaks the single-file contract and import path the guide protects; the MCP, the renderer, `exports` and the packed tests all change. | Not now. |
| E. Dedupe `components[].variants` | 33,519 B of byte-identical entries repeated across components, or 33,772 B by interning class strings. | Changes an existing field: breaking, `schemaVersion` 2.0.0, MCP and renderer updates. | **Separate issue**, decided before the next limit. |

Reasons for A: the 768 KiB figure is a tripwire and not a measured constraint; the enrichment is owner-requested and measured; the 1 MiB test stays; and the tripwire has just done its job. The honest reading of the growth table is that headroom is a policy dial, and the lasting fix is E. A raise without E only moves the next alarm, which is why D12 asks for both.

## `system.md` [P]

`system.md` has no size budget (the test covers JSON), but `get_design_system_md` returns the whole file and its description already says "Large; prefer the narrower tools". The renderer ([`render-system-md.mjs`](../../../packages/system/src/render-system-md.mjs)) changes at five lines: 201 and 235 (component lines), 219 (props), 241 (not exported) and 247 (usage rules). Added bytes, baseline 506,271 B:

| Rendering | Added bytes |
| --- | --- |
| `values` after the type: `  - side: enum (bottom, left, right, top); Preferred side …` | 5,484 |
| `summary` after the component line: `- Icon (components[] · …): One inline glyph from the closed system set; …` | 13,075 |
| Status on each "Not exported" row: `- HoverCard — retired; use Popover; record docs/components/hover-card/RETIRED.md (catalog[] · …)` | 826 |
| `meaning` at the end of each usage rule: `- page-top-bar-slot: topBar; approved; WebTemplate; Consumer-supplied page header region. (propNaming[] · …)` | 22,491 |
| **All four** | **41,876 (+8.3%)** |

The "Not exported" rows read `— absorbed into ListItem; legacy name NoteItem`, `— family; exported as ToastProvider, useToast` and `— composition; compose Avatar, Menu` for the other statuses. Every existing line keeps its prefix, so an unenriched artifact renders byte for byte as today. Consumers receive the larger file through `egdev-ds upgrade` and `egdev-system-md --write`. The first cut, if the size matters, is the `meaning` rendering (−22,491 B), which does not touch the artifact.

## `find_capability` consumption [P]

The reader needs no new tool and no new input. It reads the new fields where it now infers or gives up.

### Which answers change

An exhaustive run over the 171 enum props, today's compiled code against the simulated artifact:

| Check | Today | After |
| --- | --- | --- |
| Each of the 817 listed values as a claim (`component`, `prop`, `variant`) | 304 `found`, **507 `unverifiable`**, **6 `not_found`** (`Text.variant`: `display`, `eyebrow`, `hero`, `inverse`, `section`, `show`) | 817 `found` |
| One made-up value per prop | 92 `not_found`, **79 `unverifiable`** | 171 `not_found`, each listing the known values |

Single queries (the first five ran on the simulation, the last three are the design):

| Claim or need | Today | After |
| --- | --- | --- |
| `Icon` / `name` / `download` (the #702 headline example) | `unverifiable` | `found` |
| `Text` / `variant` / `eyebrow` | `not_found`, "known values: body, body-large, lede" (wrong: it is the default) | `found` |
| `Heading` / `level` / `7` | `unverifiable` | `not_found`, known values 1, 2, 3, 4, 5, 6 |
| need `wordmark` | `candidates`: `CommunityCardMark`, `Logo` | `found`: `Logo` with `variant=wordmark` |
| need `editorial divided list` | `candidates`: `ListItem`, `NavList`, `LiveBandList` | `candidates` led by `ListItem` with `variant=editorial-divided` |
| `HoverCard` | `not_exported`; guidance says "the artifact does not say why" | `not_exported` with availability `retired`: use `Popover`, record `docs/components/hover-card/RETIRED.md` |
| `StreamItem`, `NoteItem`, `ArticleItem` | `not_found` | The `ListItem row variant` row, absorbed into `ListItem` |
| `PostCard`, `StageFrame`, `GaugeStrip` | `not_found` | `candidates`: `ListItem`, `PreviewFrame`, and the retired `GaugeDock` with its replacement |

What stays `unverifiable`: a `prop` or `variant` hint on a name that is not an export (a composition, an absorbed or retired row), which has nothing to look on. A claim on a non-enum, non-boolean prop stays `not_applicable`. `ENUM_VALUES_UNPUBLISHED` ([`answer.ts:137`](../../../packages/mcp/src/capability/answer.ts)) can no longer fire for the shipped artifact and stays for older ones. Publishing every value grows the variant-value index from 615 entries to about 1,100 in the simulation, so T5 re-checks the 16 KB response bound and the noise caps.

### Where the code changes (T5)

1. [`build-index.ts:130-146`](../../../packages/mcp/src/capability/build-index.ts) `readProps`: take `values` from the prop's `values` (stringified), fall back to the same-name axis, then to `undefined`. The two `unverifiable` branches for an enum without values in [`claim.ts`](../../../packages/mcp/src/capability/claim.ts) (lines 240-243 and 273-276, plus `unpublishedList`) then fire only for older artifacts and fixtures.
2. The variant-value index is built from the props' values plus the anatomy axes that are not props (`register`), so discovery finds `Logo` with `variant=wordmark`.
3. `classifyCatalogRow` (line 168) and `familyExports` (line 160) read `status` and `exports` and keep today's derivation as the fallback. The dedupe by name (`seenNames`, lines 235-240) must index `legacyName` first, or the three absorbed rows collapse into one.
4. [`matches.ts`](../../../packages/mcp/src/capability/matches.ts) `catalogAvailability` and the `Availability` type ([`types.ts:25-29`](../../../packages/mcp/src/capability/types.ts)) gain a `retired` state with `replacement` and a record URL built like `CATALOG_URL`. The `not_exported` guidance ([`answer.ts:26`](../../../packages/mcp/src/capability/answer.ts)) stops saying "the artifact does not say which" when the state is known. The six answer statuses do not change.
5. Legacy names resolve through the same exact-key lookup as catalog names and never produce `found`: the answer is `candidates` naming the successor, or `not_exported` with the absorbing component.
6. `summary` becomes the `excerpt` of component matches and a `weak`-tier field beside prop descriptions in [`search.ts`](../../../packages/mcp/src/capability/search.ts), under the existing rule of two distinct term hits and only when nothing stronger exists. It is never a source of `found`.
7. `convention` gains `meaning`. #702 D4 stands: `propNaming[]` annotates and never creates availability; an alias is one more name key, capped at `partial`.
8. `list_components` rows gain `status` when present (14 rows), which also fixes `Toast` and `LiveBand` reading `available: false` there.

## Tests (T5, test first)

Each work unit starts with a RED run that fails for the stated reason. Commands are the repository's own; nothing here adds a runner or a dependency.

| Layer | File | What it proves | RED |
| --- | --- | --- | --- |
| Builder, values | [`scripts/design-system-artifact.test.mjs`](../../../scripts/design-system-artifact.test.mjs) (edit) | Every enum prop has a non-empty, unique, sorted `values` with literal JSON types and no other prop has one. An independent oracle: the test builds its own `ts.createProgram`, as `public output tracks exports…` already does, and compares each list with the literal members the checker reads from the declared prop type. Axis ⊆ values for the 92 axis-backed props. Spot pins: `Heading.level` is 1 to 6, `Text.variant` contains `eyebrow`, `Icon.name` has 54 names including `download`. Fixtures: a union gaining a non-literal member makes the builder exit non-zero with `has a non-literal member`; a union gaining a literal changes `values` and `--check` reports stale. | `values` is undefined |
| Builder, summary | same | Every PascalCase export except `Slot` and `Slottable` has a one-line `summary` of at most 200 characters equal to the first sentence the test recomputes from `getDocumentationComment`; hooks and helpers have none. A fixture with a 201-character first sentence fails the build. | `summary` is undefined |
| Builder, catalog | same | `status` is present exactly on the 14 unavailable rows and equals an independent recomputation; `exports` equals the prefix rule over `components[]`; `replacement` names are exports; `specPath` exists; `legacyName` equals `actual` for the 21 rows and is absent elsewhere. Fixtures: an unclassified unavailable row, a record without the `**Replacement:**` line and a replacement that is not an export each fail the build with a named error. | `status` is undefined |
| Builder, naming | same | `meaning` equals the registry for all 211 ids; `aliases` is present exactly when non-empty and sorted (fixture registry with aliases). | `meaning` is undefined |
| Schema pins | same (edit) | The pins at lines 3484, 3487-3490, 3493 and 3515 accept the new optional fields, using the conditional form already used for `classNameAllows` (line 3499). `schemaVersion` pins (lines 860, 3370) are untouched. The 768 KiB test (line 3256) takes the new limit if D11 is approved. | Pins reject the new keys |
| Renderer | [`packages/system/tests/render.test.mjs`](../../../packages/system/tests/render.test.mjs), [`scripts/system-md.test.mjs`](../../../scripts/system-md.test.mjs) (edit) | The four renderings appear for an artifact with the fields, and an artifact without them renders byte for byte as today (PRESERVE). `pnpm system:check`. | New lines absent |
| MCP unit | [`packages/mcp/tests/find-capability.test.mjs`](../../../packages/mcp/tests/find-capability.test.mjs), [`capability-fixture.mjs`](../../../packages/mcp/tests/capability-fixture.mjs) (edit) | `values` win over axes; axes are the fallback when `values` is absent; `status` and `exports` win over derivation, which stays the fallback; `retired` availability and guidance with replacement and record; legacy names never give `found` and the three absorbed rows stay distinct; `summary` excerpt and weak tier; `convention.meaning`; answers for a fixture without the new fields are unchanged (PRESERVE). | Old answers |
| MCP invariants | [`packages/mcp/tests/capability-invariants.test.mjs`](../../../packages/mcp/tests/capability-invariants.test.mjs) (edit) | Invariant 4 reads `values` instead of the axis helper: every one of the 817 values gives `found` and a made-up value gives `not_found` with the known values. Invariant 5 (line 125) asserts there is **no** enum prop without values, and moves its `unverifiable` check onto a fixture that lacks them. New: every retired row's `replacement` resolves to an export. | The new invariant 5 fails on today's artifact |
| README | [`packages/mcp/tests/readme-examples.test.mjs`](../../../packages/mcp/tests/readme-examples.test.mjs) | `pnpm mcp:readme` regenerates the digests. The `Button` claim example lists `known values` in sorted order (`dark, neutral, primary, secondary`), so its text changes. | Stale digests |
| Packed | [`scripts/mcp-packed.test.mjs`](../../../scripts/mcp-packed.test.mjs) (edit) | The offline packed install answers an `Icon` value claim and a retired-component lookup with artifact-derived expectations. | Old answers |
| CLI | `pnpm test:cli` (PRESERVE) | `doctor` reads only `components[].name`, `package` and `classNameAllows` ([`doctor.mjs:82`](../../../packages/cli/src/doctor.mjs)) and ignores the new fields. | none expected |

The fixture helper `artifactWithFiles` ([`design-system-artifact.test.mjs:34-53`](../../../scripts/design-system-artifact.test.mjs)) patches `readFileSync` and `writeFileSync` only. The builder should therefore read a record with `readFileSync` inside a `try`, or the helper should also patch `existsSync`; otherwise a fixture cannot add a `RETIRED.md`.

**Verification commands (T5, exact):**

- `pnpm artifact --write`, then `pnpm artifact --check`
- `pnpm system:docs`, then `pnpm system:check`
- `pnpm test:artifact` and `pnpm test:system`
- `pnpm props:check`
- `pnpm --filter @egdev/mcp run typecheck`
- `pnpm test:mcp`
- `pnpm mcp:readme`, then `node scripts/mcp-readme-examples.mjs --check`
- `pnpm release:pack`, then `pnpm test:mcp:packed`
- `pnpm test:cli`
- `pnpm lint`

## Versioning and release

| Package | Change | Version |
| --- | --- | --- |
| `@egdev/system` | Artifact fields, renderer lines and the regenerated `system.md`: a new backwards-compatible capability, a minor under [semver for 0.x](../../distribution/versioning.md#semver-under-0x) | 0.26.1 → **0.27.0** |
| `@egdev/mcp` | `find_capability` answers more questions and changes some of them; `list_components` rows gain `status`. A new capability, a minor. Depends on `@egdev/system` at `workspace:0.27.0` | 0.5.0 → **0.6.0** |
| `@egdev/cli` | None: `doctor` ignores the new fields | unchanged by #709 (0.11.0 today) |
| `@egdev/ui`, `@egdev/tokens` | None: no JSDoc, token or export edit is needed | unchanged by #709 (0.23.1 and 0.13.0 today) |

- Follow the [bump procedure](../../distribution/versioning.md): edit each manifest, add the changelog section at the top with `(#709)` where the entry resolves the issue, regenerate the artifact, `system.md` and the MCP README (`pnpm artifact --write`, `pnpm system:docs`, `pnpm mcp:readme`), run `pnpm test:mcp` and `pnpm release:pack`, and commit them together.
- #708 also regenerates the artifact (the token family sketched in its spec, about seven rows, adds well under 1 KB). If both land in one release they share `@egdev/system` 0.27.0; re-measure the headroom when T5 starts, because every other change moves the baseline.
- Proposed changelog entries:

  ```markdown
  ## 0.27.0

  ### Added

  - `design-system.json` publishes the value list of every enum prop (`props[].values`), a one-line `summary` for each component export, the status of catalog rows that are not exported (`status`, `exports`, `replacement`, `specPath`), the `legacyName` of renamed rows and the `meaning` of each prop-naming convention (`propNaming[].meaning`, plus `aliases` when a convention has any). The schema stays `1.0.0`: every new field is additive and optional. (#709)

  ### Changed

  - `system.md` lists enum values after the prop type, a summary under each component, the status of each not-exported row and the meaning of each usage rule. It grows by about 8%. (#709)
  ```

  ```markdown
  ## 0.6.0

  ### Changed

  - `find_capability` answers value checks from the published value lists, so checks that returned `unverifiable` now return `found` or `not_found` and `Text` with `variant` `eyebrow` is no longer refuted. It names the replacement and the record of a retired component, resolves legacy names such as `PostCard` and `StageFrame` to their successors and reads the catalog status from the artifact. `list_components` rows carry `status` when a catalog row is not exported. Refs #709.
  ```

### Documentation to change (T5)

- [`docs/distribution/design-system-artifact.md`](../../distribution/design-system-artifact.md): one paragraph per new field group, the `**Replacement:**` line format and, if D11 is approved, the budget sentence.
- [`packages/mcp/README.md`](../../../packages/mcp/README.md): the first three bullets of "What the lookup can and cannot tell you" (lines 407-409) describe exactly the limits this change removes. Rewrite them, and let `pnpm mcp:readme` refresh the examples.
- [`packages/system/README.md`](../../../packages/system/README.md) and both package changelogs.
- [`skills/_shared/component-contract.md`](../../../skills/_shared/component-contract.md): one sentence saying the first sentence of a public component's JSDoc is published as its `summary` (at most 200 characters). Line 43 already requires English JSDoc with accepted values on props.
- The three `RETIRED.md` records: the `**Replacement:**` line.

## Work units (T5)

Each starts with its RED test. U1 to U4 touch the same generated file, so they run in order on one branch.

| Unit | Scope | Edit surfaces |
| --- | --- | --- |
| U1 | `values`, plus the fixture-helper change | `scripts/build-artifact.mjs`, `scripts/design-system-artifact.test.mjs`, regenerated `packages/system/design-system.json` |
| U2 | `summary` | same, plus `skills/_shared/component-contract.md` |
| U3 | Catalog status, replacement, spec path and legacy name | same, plus the three `RETIRED.md` records and the artifact guide |
| U4 | `meaning` and `aliases` | same |
| U5 | Renderer and `system.md` | `packages/system/src/render-system-md.mjs`, `packages/system/tests/render.test.mjs`, `scripts/system-md.test.mjs`, regenerated `packages/system/system.md` |
| U6 | `find_capability` and `list_components` | `packages/mcp/src/**`, `packages/mcp/tests/**`, `scripts/mcp-packed.test.mjs`, `packages/mcp/README.md` |
| U7 | Budget constant, versions, changelogs, README digests | the test constant, both manifests, both changelogs, `packages/system/README.md` |

## Alternatives considered

| Alternative | Why not |
| --- | --- |
| Keep CVA axes as the value source and fill the gaps | An axis is a style recipe, not the prop's API: 68 of the 79 props have none, the extractor drops 11 that exist, and `Text.variant` shows a published axis can be wrong. |
| Read values with the TypeScript checker instead of docgen | Same result, and docgen is already in the pipeline. The checker is the test's independent oracle. |
| Interned `enumSets` table | Saves 2,148 B and adds a top-level key and a join for every reader. Kept as a lever (option C). |
| Summaries from the catalog `notas` | Status prose, not description (all 117 rows open with a status phrase). |
| Summaries from specs | Only 55 of 114 rows have a `spec.md`, and the Purpose sections are long. |
| A new `@summary` JSDoc tag | Needs a JSDoc edit on each of the 170 PascalCase exports of `@egdev/ui` to say what 168 first sentences already say. Adoptable later. |
| A curated summaries sidecar JSON | A second source of truth that drifts from the code it describes. |
| `status` on every catalog row | 2.3 KB to say "exported" 103 times; `available: true` already says it. |
| `retired` from a regex on `notas`, as one test does today | Parsing prose in production extraction; the file system fact (`RETIRED.md`) is exact. |
| `replacement` as a field in `scripts/catalog_data.py` | Works, but touches the Python generator, `docs/catalog.json` and `CATALOGO.md` for three rows. Listed as D6's alternative. |
| `spec.md` paths for every available component | Only 55 of 114 rows have one, so absence would be ambiguous, and a consumer has no `docs/` folder to open. |
| `meaning`, `whenToUse` and `avoid` together | +76,829 B for the three fields. With the other three enrichments (S1 plus 52,015 B) the file would sit 10,176 B under 832 KiB. |
| A second shipped JSON for the registry text | Option D. |
| A `retired` value in the tool's answer `status` | Changes a contract the README and tests pin; an availability state carries the same information. |

Out of scope: `whenToUse` and `avoid`, the literal members of the three `number or preset` props, summaries for hooks and helpers, the `variants` dedupe (D12), and any change to `catalog[].available`, tool names, input schemas or the six answer statuses.

## Risks

- **Thin headroom after the raise.** 62,191 B at the pace in the growth table is days to weeks. The structural issue (option E) is the mitigation; re-measure when T5 starts.
- **`system.md` +8.3%.** Agents pay for it through `get_design_system_md`. The `meaning` rendering can be cut alone, and a section filter would be a separate MCP change.
- **New authored data in two places.** Three `**Replacement:**` lines now, aliases later. The builder validates both against the exports, so a stale value fails the build instead of shipping.
- **Summary quality.** First sentences were written for contributors. The tests check form (one line, length, coverage), not usefulness, so the MCP uses summaries as weak evidence only.
- **`values` is the union across branches.** `Text.variant` is a discriminated union (`TextVisualProps`, [`text/types.ts:123`](../../../packages/ui/src/primitives/text/types.ts)): `foreground` is valid only with the body values and `tone` is `never` with `inverse`. `found` means the value exists for the prop in some branch, not that its combination with other props is valid; the prop descriptions keep those rules.
- **Sorted order differs from source order.** Messages such as `known values: …` change order (`dark, neutral, primary, secondary` for `Button.variant`), so README examples and digests change. That is deliberate: source order is not stable.
- **docgen shape.** `prop.type.value` is a library detail. The build-time check (non-empty literal list) and the checker-based oracle test catch a silent change after an upgrade.
- **`legacyName` strings are not identifiers.** 15 of the 21 are Foundation labels (`Field (input)`, `` `.eg-check` ``), so the MCP must match them exactly and normalize like catalog names.
- **Name overlap.** `status` means a different thing in `catalog[]` (why a row is not exported), in `propNaming[]` (approval) and in the tool's answer (`found`, `composition`, …). The guide and the README must say which. A rename such as `unavailableReason` is the owner's call (D5).
- **Schema stays `1.0.0`.** Readers feature-detect. No consumer-side validator rejects unknown fields: `loadArtifact` checks the top-level keys and two optional arrays, and the CLI reads three component fields.
- **The three `number or preset` props.** `Gauge.size`, `GaugeGroup.size` and `PhotoFrame.ratio` are not enums, so no list is published and the tool says `not_applicable`, which passes the claim. `Gauge` / `size` / `banana` is `found` today [P]. D15 proposes an MCP-only fix.
- **Prototype limits.** It measured bytes exactly, but emulated the MCP reader with injected axes and the renderer with a patched copy. The legacy-name and retired-record answers are design, not observed. T5's tests pin the real numbers.

## Owner decisions

- **D1 — Scope?** Recommended: all four enrichments in one `@egdev/system` minor, built as separate work units (value lists, summaries, catalog status, naming meaning), because each answers a different `unverifiable` or `not_exported` case of #702 and their size deltas are independent.
- **D2 — Where do enum value lists come from, and in what order?** Recommended: the TypeScript union of each prop, read from the parser output the builder already has, published as `props[].values`, sorted (numbers ascending, then strings by code unit) and complete or the build fails. CVA axes stop being a value source; the MCP keeps them as a fallback for older artifacts.
- **D3 — Inline arrays or an interned table?** Recommended: inline (8,017 B, no new top-level key, no join for readers). Interning saves 2,148 B and stays a documented budget lever.
- **D4 — Where do summaries come from, and for which exports?** Recommended: the first sentence of the export's JSDoc (value symbol, else `<Name>Props`), PascalCase exports only (168 entries, 14,925 B), at most 200 characters or the build fails. No new JSDoc tag, no edit to `@egdev/ui`; `Slot` and `Slottable` stay without one.
- **D5 — Catalog status: vocabulary, scope and field name?** Recommended: `status` on `available: false` rows only, with `family`, `composition`, `absorbed` and `retired`, derived by the builder (prefix rule, `level: recipe`, `action: absorber`, `RETIRED.md` present) and a build error for an unavailable row that fits none. `available` is unchanged.
- **D6 — Where do `replacement` and `specPath` come from?** Recommended: a `**Replacement:**` line in each `RETIRED.md` (three files, drafts above), validated against the public exports; `specPath` is that record; retired rows only. Alternative: a structured field in `scripts/catalog_data.py`.
- **D7 — Legacy names?** Recommended: ship the catalog's `actual` as `legacyName` for the 21 rows where it differs from the name, used as an exact lookup key that never yields `available: true`.
- **D8 — Which registry fields?** Recommended: `meaning` (24,814 B) and `aliases` only when non-empty (0 B today); never `whenToUse` and `avoid` (+52,015 B).
- **D9 — Author aliases now?** Recommended: no. Aliases are part of a convention's content hash, so each needs a fresh scoped approval. Ship the field and leave the table empty.
- **D10 — `schemaVersion`?** Recommended: stay `1.0.0`, as for every earlier additive field. Readers feature-detect, and the MCP falls back to axes and derived classification when a field is absent.
- **D11 — Budget?** Recommended: raise the per-file test limit from 768 KiB to 832 KiB in the same change (S1 is 789,777 B, 62,191 B under it) and keep the 1 MiB test. Fallback if the owner keeps 768 KiB: defer `meaning` (S2, 21,469 B of headroom).
- **D12 — Structural follow-up?** Recommended: open a separate issue now to dedupe `components[].variants` (about 33.5 KB of repeated entries; breaking, `schemaVersion` 2.0.0), to be decided before the next limit is reached. It is not part of #709.
- **D13 — `system.md`?** Recommended: render all four (+41,876 B, +8.3%) in the one-line shapes measured here and nothing from `whenToUse` or `avoid`. The first cut, if size matters, is the `meaning` rendering (−22,491 B).
- **D14 — `find_capability` changes?** Recommended: read `values` first with axes as fallback; read `status` and `exports` from the artifact with today's derivation as fallback; add the `retired` availability with replacement and record URL; resolve legacy names without ever returning `found`; use `summary` as excerpt and weak evidence; add `meaning` to `convention`; add `status` to `list_components` rows; keep the six answer statuses and the tool input schemas unchanged.
- **D15 — The three props typed as a number or a preset?** Recommended: not an artifact change. As an MCP-only fix in the same release, answer `unverifiable` instead of `not_applicable` for a non-enum prop whose type is a union with a named alias (today `Gauge` / `size` / `banana` is `found`).
- **D16 — Releases?** Recommended: `@egdev/system` 0.26.1 → 0.27.0 (`(#709)` on its entry) and `@egdev/mcp` 0.5.0 → 0.6.0 (`Refs #709`), with `workspace:0.27.0`; `@egdev/ui`, `@egdev/tokens` and `@egdev/cli` unchanged. #709 closes when the set is released.
