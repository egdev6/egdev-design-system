# Proposal: artifact growth and what the size limits protect (#717)

**Recommendation:** Keep one blocking check: the compact `design-system.json` must stay strictly below 1 MiB. Replace the 832 KiB per-file gate with size reporting on changes to the artifact. Keep schema `1.0.0` and measure agent-facing output separately. This proposal covers S1–S2; neither the policy nor the generator changes until the owner decides.

## Growth by release and section

The [checked-in artifact](../../../packages/system/design-system.json) at `cfe7cbf6` (`@egdev/system` 0.28.0, 5 December 2026) is **792,350 B** (773.8 KiB), up **193,107 B (+32.2%)** from the 23 November snapshot. The issue's **790,468 B** was 0.27.0, not this release. The generator ships `JSON.stringify(artifact)` plus a single LF; it does not embed timestamps or host paths.

To reproduce, parse `git show <rev>:packages/system/design-system.json` and measure each value with `Buffer.byteLength(JSON.stringify(value))`. Root syntax includes the top-level names, punctuation and final LF. The first column is normalized to compact form for comparison; all later totals match the shipped bytes. A dash means the key was absent.

| Top-level key | Nov 5 introduction `de5b1041` | Nov 23 0.11.0 `dc5900dd` | Nov 29 0.15.3 `b054917b` | Dec 1 0.17.0 `a115bbac` | Dec 4 0.26.1 `86d7fcfb` | Dec 5 0.27.0 `1525b1ab` | Dec 5 0.28.0 `cfe7cbf6` |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `name` | 21 | 21 | 21 | 21 | 21 | 21 | 21 |
| `assets` | — | 49,733 | 15,445 | 15,445 | 15,445 | 15,445 | 15,445 |
| `schemaVersion` | 7 | 7 | 7 | 7 | 7 | 7 | 7 |
| `packages` | 127 | 128 | 129 | 128 | 85 | 85 | 85 |
| `catalog` | 16,789 | 17,441 | 18,785 | 19,225 | 18,783 | 20,096 | 20,096 |
| `components` | 391,251 | 446,998 | 492,998 | 530,495 | 590,142 | 613,256 | 614,680 |
| `anatomyUtilities` | — | 31,680 | 36,289 | 39,906 | 53,135 | 53,135 | 53,135 |
| `typographyRoles` | — | 2,409 | 2,409 | 2,409 | 2,409 | 2,409 | 2,409 |
| `compositionRecipes` | — | 2,013 | 2,013 | 2,013 | 2,013 | 2,013 | 2,013 |
| `types` | 1,331 | 1,457 | 1,561 | 1,887 | 1,887 | 1,887 | 1,887 |
| `tokens` | 23,396 | 25,240 | 25,300 | 25,722 | 25,753 | 26,272 | 26,272 |
| `tokenScopes` | — | — | — | 2,198 | 5,508 | 5,508 | 5,508 |
| `materialRecipes` | 560 | 560 | 560 | 560 | 560 | 560 | 560 |
| `propNaming` | 19,157 | 21,369 | 23,343 | 24,590 | 24,758 | 49,572 | 50,030 |
| Root syntax | 116 | 187 | 187 | 202 | 202 | 202 | 202 |
| **Total (compact)** | **452,755** | **599,243** | **619,047** | **664,808** | **740,708** | **790,468** | **792,350** |
| Export rows | 181 | 186 | 195 | 198 | 192 | 192 | 192 |

Growth is uneven. The introduction was **613,828 B** as shipped with whitespace. On 5 November the enriched file was already **1,010,644 B** before the format-only change in `d9b6834f` cut it to **709,216 B** with identical parsed values. On 23 November the count stayed at 186 between `3a038fa9` (**773,884 B**) and `1c9c0623` (**596,582 B**); attributing shared recipes to the exports that use them (#547) cut the `components` payload by **177,302 B**. In the later window, #593 reduced `assets` by **34,288 B** and #684 removed five effects exports. By contrast, the 23 November to 4 December increase of **141,465 B** (about **12.9 kB/day**) was driven largely by changes to existing exports. Neither the bursts nor these one-time drops are a forecast.

### What accounts for the 193,107 B increase?

Match component rows by `(package, name)`. Charge a whole added or removed row with its array separator; on matched rows, compare members separately. Strip the four #709 enrichments from both endpoints before measuring the other buckets, then charge their actual key, value and comma bytes in their own row. This avoids counting, for example, an enum value list again as prop growth.

| 23 November → 5 December | Delta (B) | What scales |
| --- | ---: | --- |
| A — 13 new export rows / seven removed | +42,739 / −13,152 | Per public export, including parts and recipes; not all are catalog components. |
| A — Props on existing exports, excluding enum value lists | +15,049 | 35 added prop rows (+10,788 B) and edits to 37 retained rows (+4,261 B); no removed prop rows on matched exports. |
| A — Other changes to existing exports | +100,052 | Flat `variants` alone +76,819 B; `anatomy` +8,199 B; parts, composition, layout and surface facts +15,034 B. Editing a component need not add an export or prop to grow the file. |
| B — #709 additive fields | +49,369 | 168 summaries (+14,925 B); 173 enum value lists (+8,069 B); catalog status and related keys (+1,313 B); 213 naming meanings (+25,062 B, no emitted aliases yet). These grow with documented exports, enum props, classified catalog rows and registry entries respectively. |
| Shared/source sections outside `components` | +33,381 | `anatomyUtilities` +21,455 B for new distinct classes; `tokenScopes` +5,523 B including its root key; `tokens` +1,032 B; other catalog, type and naming data +5,371 B. |
| Artwork and release-set membership | −34,333 | Smaller encoded Logo assets (−34,288 B) and the removed effects package row (−45 B). |
| C — Version string widths | +2 | One extra byte each for the surviving UI and tokens versions comparing the endpoints. This is not a per-release accrual. |
| **Total** | **+193,107** | |

The 19 `chore(release)` commits touching this file after `dc5900dd` changed only `packages` compared with their parents: 17 had no byte delta, one was +1 B and one −1 B. Release labels are not a proxy for content growth. In particular, the **+49,760 B** from `86d7fcfb` to `3cb5d9e3` is **+49,069 B** of shipped [#709 enrichment](709-artifact-enrichment.md) and **+691 B** of [#708](708-z-index-layer-scale.md) layer tokens and recipe/anatomy changes; #711 changes the agent instructions, not the artifact. The next **+1,882 B** was #710's changes to existing components (+1,424 B) and the naming registry (+458 B), with no new export.

### Per-export distribution and projection

A row's size is `Buffer.byteLength(JSON.stringify(row))`, excluding the comma. The 192 rows sum to **614,487 B** before array framing, or **77.6%** of the whole artifact including framing. Mean **3,200 B**; min / P25 / P50 / P75 / P90 / P95 / max (nearest rank) **167 / 1,173 / 2,494 / 3,897 / 6,254 / 8,105 / 26,380 B**. There are **43 / 43 / 60 / 37 / 7 / 2** rows in the `<1 / 1–<2 / 2–<4 / 4–<8 / 8–<16 / ≥16 KiB` bins. The ten largest account for **126,516 B**, 20.6% of row bytes.

| Rank | Export | Row (B) | `props` value (B) | `variants` value (B) |
| ---: | --- | ---: | ---: | ---: |
| 1 | SectionNav | 26,380 | 1,907 | 14,258 |
| 2 | ListItem | 17,518 | 1,838 | 11,291 |
| 3 | Button | 14,020 | 2,058 | 10,903 |
| 4 | TopBar | 13,879 | 1,778 | 6,749 |
| 5 | Carousel | 9,738 | 2,610 | 4,596 |
| 6 | Tabs | 9,604 | 2,247 | 4,774 |
| 7 | IconButton | 9,490 | 2,325 | 6,426 |
| 8 | PhotoFrame | 9,399 | 2,881 | 4,809 |
| 9 | Chip | 8,383 | 2,193 | 5,619 |
| 10 | DialogContent | 8,105 | 3,299 | 2,602 |

Observed feature commits against their parents (all-in artifact bytes, including associated catalog, naming, utility and existing-row changes): LanguageSwitcher `19a049e3` **+2,813 B**, CommunityCardMarkImage `cfa156f3` **+2,788 B**, ShortcutRecorder `c9558804` **+2,975 B**, AttachmentField `4b4d938a` **+4,833 B**, Grid with GridItem `adc60a14` **+4,850 B**. The 13 added rows in the ledger average **3,288 B/export** before #709 and do not include changes outside the row. Use **3–5 KiB per ordinary addition** for planning, not as a quota: compound exports, large recipes and new tokens can cost more; a style-only change can also be large. With no other edits, the remaining space fits roughly **11–19** such additions at 832 KiB or **50–83** below 1 MiB.

## Redundancy and reader compatibility

The estimates are independent projections against the current object, not a proposal to delete data. The [builder](../../../scripts/build-artifact.mjs) already omits unavailable optional data such as `summary`, `classNameAllows`, empty naming `aliases`, and `tokenScopes` when there are no declarations. There is no second unminified JSON copy. Required-field presence is part of the current artifact contract, and `get_component` returns the row as published.

| Candidate | Measured byte effect | Non-breaking for readers? |
| --- | --- | --- |
| Less indentation / whitespace | One-space pretty: 1,006,881 B; two spaces: 1,166,875 B. Compact already saves 214,531 B / 374,525 B respectively. Only the final LF (1 B) remains. | Formatting-only is parse-compatible, but dropping the LF changes deterministic bytes for no material gain. Keep compact + LF. |
| Omit empty required lists | 8,465 B across empty component lists including `layout` (2,232 B), `surfaceUsage` (2,142 B), and `parts` (1,925 B); separately, 392 B for empty `catalog[].composes`. | No. `[]` is not a missing key; required-keys tests and direct readers of arrays rely on these fields even where one renderer defaults them. |
| Omit explicit prop defaults | 30,462 B: `required: false` 9,367 B, `default: null` 7,035 B, `deprecated: false` 14,060 B. There are no empty prop descriptions in this snapshot. | No. Missing values are observable to JSON/MCP readers; `false` and `null` are published facts. |
| Remove repeated literal strings within one flat CVA recipe | 842 B across 41 `variants` rows if only the first occurrence of each identical string is kept per `classes` array. The generator visits literal occurrences from base, variant and compound branches. | Field shape would stay the same, but sequence/multiplicity changes in the public row; not proven compatible. Do not remove occurrences for this saving. |
| Intern identical recipes across different exports | [#714](714-artifact-variants-dedupe.md) measured **30,817 B** once on 0.27.0, net of ordinal references. | No. Replaces published arrays with references. The owner closed that approach; keep the valid per-export facts. |
| Recompress inline Logo data at gzip level 9 | **196 B** saved (792,154 B total) vs. the generator's default gzip level. Both decoded SVGs and the rendered Markdown were byte-identical in memory. | Yes for readers that decode the documented gzip/base64 form; encoded bytes and artifact hashes would change. Not worth a change for this saving. |

## What the two gates actually protect

The [tests](../../../scripts/design-system-artifact.test.mjs#L3277-L3308) inspect **raw on-disk bytes**, not parsed memory, download bytes, response bytes or context tokens:

- **832 KiB inclusive (851,968 B), +59,618 B headroom:** checks each shipped JSON separately: `package.json` (470 B), JSON entries in `files`, and JSON under its listed directories (currently `src/composition-recipes.json`, 2,227 B, plus `design-system.json` listed explicitly in `files`). It is not a combined package cap. [#382](../../odd/agent-fidelity/382-artifact-size.md#decisions) introduced 768 KiB as an early warning “before the checker limit”; #709 raised it to 832 KiB to fit enrichment. Neither the old budget record nor the traced readers identifies a runtime boundary at either number.
- **Strictly below 1 MiB (1,048,576 B), +256,225 B of allowable growth:** checks only `design-system.json`. The same test separately proves that the shared utility table has unique `className`s and that Button's base anatomy uses integer indexes. The byte ceiling was introduced with source anatomy as a guard against growth; the structural assertions guard the interning itself. Neither checks the ceiling of a consumer environment.

### MCP startup and responses

[MCP startup](../../../packages/mcp/src/index.ts) resolves the installed JSON, [reads and parses the whole file synchronously](../../../packages/mcp/src/artifact.ts), validates the outer shape, and retains the object in [the server](../../../packages/mcp/src/server.ts). There is no streaming parse, byte rejection or per-query file read. The [capability index](../../../packages/mcp/src/tools/find-capability.ts) is built and kept on the first search, not on server start.

Measured the actual `loadArtifact` function on Linux/x64, Node 24.22.2. Five fresh processes per case; after the first timed load, each ran eight warmups and 40 timed loads. Timings are medians across the processes of their first sample / warm median / warm P95. The disk row includes `readFileSync(..., 'utf8')` on the local, not deliberately cold filesystem. Other rows feed already-resident text through the loader's read callback. The 2× cases duplicate each top-level array's rows (384 export rows): valid parse stress, not a publishable catalog. Retained memory is the median post-GC `heapUsed` delta with one object live, input accounted for in the pre-load baseline in the callback cases; it excludes peak memory, SDK startup, stdio and the lazy index.

| Loader input | Raw (B) | First (ms) | Warm median (ms) | Warm P95 (ms) | Retained JS heap (MiB) |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1× compact, read from disk | 792,350 | 7.96 | 5.99 | 9.09 | 1.39 |
| 1× compact, resident text | 792,350 | 5.60 | 3.66 | 10.20 | 1.39 |
| 1× two-space pretty, resident text | 1,166,875 | 4.90 | 3.49 | 6.41 | 1.39 |
| 2× compact, resident text | 1,584,458 | 15.87 | 6.60 | 12.35 | 2.71 |
| 2× two-space pretty, resident text | 2,333,415 | 20.44 | 7.49 | 20.47 | 2.71 |

Doubling the rows roughly doubles the retained parsed heap; pretty whitespace adds disk bytes but did not change retained heap for the same object. Treat the timings as local estimates, not evidence that pretty input parses faster or that a supported host cannot have a tighter latency budget. The above-cap synthetic inputs still load; 1 MiB is a project backstop, not an MCP protocol or loader limit.

The server does not normally send the whole artifact. `find_capability` bounds search results ([up to eight matches with clipped excerpts and reasons](../../../packages/mcp/src/capability/types.ts#L99-L112)); `draft_consumer_request` has bounded input fields. `get_component` sends one complete row plus catalog metadata; `list_components`, `get_tokens` and `get_material_recipe` can return all rows in their respective projections. There is no general response byte cap, and `get_design_system_md` explicitly returns the whole rendered reference. Example `content[0].text` byte sizes (server JSON serialization, before the outer transport envelope): **9,613 B** unfiltered catalog, **14,347 B** Button, **26,765 B** SectionNav, **26,462 B** unfiltered default tokens, **555,011 B** full Markdown response (including metadata and JSON escapes). A JSON file limit does not give a meaningful bound on any particular tool response or agent's context.

### Installed packages, CLI and agent context

- **Tarball and installed disk.** The [System package](../../../packages/system/package.json) ships the JSON and Markdown, plus the renderer, tools and package metadata. The JSON alone is **143,048 B** with gzip level 9 (two-space JSON: **156,015 B**); `system.md` is **100,483 B** compressed on its own. Modeling the 11 package files as an in-memory tar gzip (fixed metadata, level 9; not a `pnpm pack` measurement) gives **262,391 B** now, **275,811 B** with two-space JSON, or **382,747 B** with synthetic 2× compact JSON and unchanged Markdown. Unpacked payload is **1,400,106 B** now. A raw JSON cap keeps that member in check; it does not cap a vendored tarball or release set. Track those compressed bytes directly if distribution becomes the problem.
- **Consumer CLI.** The [distribution flow](../../distribution/egdev-ds-cli.md) copies selected tarballs into the consumer's vendor directory; installed `@egdev/system` therefore contains the JSON, but `egdev-ds init` and `upgrade` do not copy it into app source or inject it into `AGENTS.md`. [`doctor` DS046](../../../packages/cli/src/doctor.mjs#L65-L106) does resolve and parse the full installed artifact when checking class allowances, then retains only the package/export-to-`classNameAllows` map; absent or invalid input falls back to the base contract. DS051 compares the separate `design/system.md` commit header (it reads the file as text). `status` uses vendored specifiers and release metadata, not this JSON. The separate [`egdev-artboard-check`](../../../packages/system/src/check-artboard-cli.mjs) parses the JSON only on its default token path; an explicit Markdown system input takes the other path.
- **What agents are told to read.** The [init `AGENTS.md` block](../../../packages/cli/src/init.mjs#L74-L94) is **1,447 B**, independent of artifact size. It points first to the configured MCP server (`find_capability` for discovery, then a targeted lookup) and to vendored stdio or the project's `design/system.md` as fallbacks. It contains neither document. A direct raw JSON reader gets a **792,350 B one-line** file; selective JSON queries are useful, but a full read turns private loader cost into context cost. The repository documents raw JSON access for machine-readable facts such as `classNameAllows`, not as the default agent workflow. This describes the shipped guidance and code, not telemetry about external agents or consumers.
- **Human-readable reference.** [`egdev-system-md --write`](../../distribution/system-md.md) separately reads the installed JSON, renders it and writes `design/system.md`, optionally adding the DS051 header. The bare [reference](../../../packages/system/system.md) at this release is **550,101 B / 4,260 lines** (23 November: **494,556 B**; 4 December: **506,271 B**). The Components section is **447,556 B**, including inline SVG assets (37,667 B of SVG markup). The [renderer](../../../packages/system/src/render-system-md.mjs) expands shared anatomy and inflates Logo assets. It does not use the flat `variants` arrays: emptying only those arrays in a scratch object preserved every Markdown byte. A smaller JSON representation need not shorten the reference. If context is the goal, measure selected sections or tool responses in the client's tokenizer, not raw JSON or gzip bytes; refer agents to a section or a narrower call instead of loading the whole manual routinely.

## Options and recommendation

| Policy | What it buys | What it misses or costs |
| --- | --- | --- |
| Keep the 832 KiB gate and raise it as needed | Early warning across all shipped JSON, before the 1 MiB backstop. | Makes approved content growth fail at an unmeasured threshold; repeating the raise restores runway, not a consumer guarantee. |
| Keep only the strict 1 MiB artifact check | One transparent backstop against runaway generator output; no change to readers. | No blocking cap on the two small shipped JSON siblings or a future sibling. Does not directly protect package download size or context. |
| Hard per-section budgets | Can identify which field exceeds a maintained allocation. | Bakes in today's mix, has no reader SLA behind it, and can penalize useful enrichment or shift bytes into a different key. Use section deltas as diagnostics instead. |
| Hard bytes-per-component budget | A simple signal for an unusually large export. | Shared utilities, named parts, renderable assets and release-wide fields don't scale uniformly; e.g. SectionNav is 10.6× the median. Compare like-for-like row deltas, not an export quota. |
| Cap `system.md` instead | Measures the right document for a full Markdown read. | Does not protect raw loaders; a Markdown-byte ceiling is not a client token budget. Hard caps without a confirmed client constraint may remove useful reference material. |
| **Combine one raw JSON gate with advisory measurements** | **Keep the runaway-output backstop; report which change caused the growth and measure the output each reader actually consumes.** | Requires reviewing meaningful deltas, not just watching a second binary pass/fail check. |

Choose the combination. Report top-level and per-export changes, shipped JSON sizes, the compressed System tarball and `system.md` when they change; highlight any unexpectedly large tool responses. Do not keep a fixed second blocking threshold or alter the availability of the full reference. If the artifact approaches 1 MiB, remeasure startup and peak memory on the slowest supported consumer, and identify any actual checker limit before deciding whether to raise the cap or change representation. After approval, update the [artifact guide](../../distribution/design-system-artifact.md) and size tests in T3; retain source-drift, schema, utility-uniqueness and integer-index assertions regardless of the budget decision.

## Owner decisions

- **D1 — Blocking limit:** Keep the strict 1 MiB check on `design-system.json`; retire the 832 KiB per-file failure.
- **D2 — Growth reporting:** Review advisory per-key, per-export, shipped JSON, compressed tarball and `system.md` byte deltas on artifact-changing PRs.
- **D3 — JSON representation:** Keep compact schema `1.0.0` and its values; do not strip defaults, deduplicate recipe occurrences or retune gzip for a 196 B saving.
- **D4 — Agent context:** Prefer scoped lookup and keep the full reference on demand; defer a hard `system.md` or response cap until a reader budget is measured.
