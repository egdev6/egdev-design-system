# Proposal: deduplicate artifact variant recipes (#714)

[Issue #714](https://github.com/egdev6/egdev-design-system/issues/714) follows [#709 D12](709-artifact-enrichment.md#owner-decisions). This is the docs-only proposal for [T1, S1–S2](../../../odd/tasks/artifact-dedupe-714.md#specs). The wire change and reader migration need owner approval before implementation.

## Where the bytes are

The checked-in [artifact](../../../packages/system/design-system.json) from `@egdev/system` **0.27.0** is **790,468 B** (771.94 KiB), schema `1.0.0`. SHA-256: `ea90ab7272cab11cc185058fb8346d1061063023cb060a93e10b8cab66a19331`. It has **61,500 B** of headroom under the 832 KiB per-file limit (851,968 B). The separate test requires the artifact to be **strictly below** 1 MiB (1,048,576 B). Both limits are tested in [the artifact suite](../../../scripts/design-system-artifact.test.mjs).

| Top-level key | Bytes (`"key":value`) |
| --- | ---: |
| `components` | 613,269 |
| `anatomyUtilities` | 53,154 |
| `propNaming` | 49,585 |
| `tokens` | 26,281 |
| `catalog` | 20,106 |
| `assets` | 15,454 |
| `tokenScopes` | 5,522 |
| `typographyRoles` | 2,427 |
| `compositionRecipes` | 2,034 |
| `types` | 1,895 |
| `materialRecipes` | 578 |
| `packages` | 96 |
| `name` | 28 |
| `schemaVersion` | 23 |
| Outer braces, separators and trailing LF | 16 |
| **Total** | **790,468** |

`components` is 77.6% of the file. Summing the serialized array **values** (without field names) across its rows: `variants` 221,198 B, `props` 176,897 B, `anatomy` 67,003 B, `surfaceUsage` 32,855 B, `parts` 23,838 B, `composedOf` 20,170 B and `layout` 16,352 B.

### Why recipes repeat

[`variants(file)`](../../../scripts/build-artifact.mjs) scans exported, named `cva(...)` declarations in the export's local `types.ts`. It collects ordered literal class strings from the base, variants and compound classes, and sorts the `{name, classes}` entries by recipe name. `usedRecipes(entry)` follows TypeScript symbols through local calls, aliases and helpers to attribute recipes to each public value. The builder filters the file's recipe list by those names, then serializes a separate copy for each export that uses a recipe. Attribution is per export, but recipe contents are not specialized per part or per call argument. This is distinct from `anatomy[].variants`, which contains axis/value maps with utility IDs; `props[].values` still comes from TypeScript, not CVA.

Across 192 public values (18 have no flat recipes), there are **571 recipe occurrences and 538 distinct `(source, name)` identities**. All emissions of a given identity have identical serialized `{name, classes}`; no identical full row crosses source files. **24 recipes** from **22 source files** appear under **55 public values**, for **33 redundant copies / 33,539 B** of duplicate row payload before separators and any reference overhead. Interning complete lists would find 9 repeated non-empty lists, with 17 redundant lists and 27,610 B of gross payload. Matching whole lists misses a recipe shared by exports that also have different recipes.

`listItemPartVariants` alone accounts for 22,712 B (68%) of redundant rows. [Eight parts and the title](../../../packages/ui/src/molecules/list-item/ListItem.tsx) reach the same recipe via [`useListItemPart` or `useListItemTitle`](../../../packages/ui/src/molecules/list-item/useListItem.ts); the `ListItem` root has its own recipe. [`Chip`](../../../packages/ui/src/atoms/chip/useChip.ts) uses `chipVariants`, and the [barrel](../../../packages/ui/src/atoms/chip/index.ts) also exports the recipe helper. [`PopoverClose` and `PopoverTrigger`](../../../packages/ui/src/molecules/popover/Popover.tsx) use the same local button hook. These are valid associations to retain, not stale or wrongly attributed entries.

| Repeated recipe | Exports carrying it | Extra row bytes |
| --- | --- | ---: |
| `listItemPartVariants` | `ListItemActions`, `ListItemBody`, `ListItemContent`, `ListItemFooter`, `ListItemLeading`, `ListItemMedia`, `ListItemMeta`, `ListItemTitle`, `ListItemTrailing` | 22,712 |
| `chipVariants` | `Chip`, `chipVariants` | 2,452 |
| `surfaceVariants` | `Surface`, `surfaceVariants` | 1,278 |
| `tooltipVariants` | `Tooltip`, `tooltipVariants` | 1,070 |
| `dropzoneVariants` | `Dropzone`, `dropzoneVariants` | 963 |
| `badgeVariants` | `Badge`, `badgeVariants` | 846 |
| `popoverButtonVariants` | `PopoverClose`, `PopoverTrigger` | 565 |
| `statusDotVariants` | `StatusDot`, `statusDotVariants` | 517 |
| `statVariants` | `Stat`, `statVariants` | 498 |
| `menuVariants` | `Menu`, `menuVariants` | 347 |
| `sidebarVariants` | `Sidebar`, `sidebarVariants` | 291 |
| `progressBarVariants` | `ProgressBar`, `progressBarVariants` | 278 |
| `accentVariants` | `Heading`, `Text` | 229 |
| `alertDialogDecisionVariants` | `AlertDialogAction`, `AlertDialogCancel`, `AlertDialogTrigger` | 222 |
| `topBarCompactVariants` | `TopBar`, `TopBarMobileTrigger`, `TopBarSearchCompact` | 210 |
| `sliderVariants` | `Slider`, `sliderVariants` | 193 |
| `tabBarVariants` | `TabBar`, `tabBarVariants` | 148 |
| `labelVariants` | `Label`, `labelVariants` | 144 |
| `footerHeadingVariants` | `FooterNavigation`, `footerHeadingVariants` | 129 |
| `calendarGridVariants` | `CalendarGrid`, `calendarGridVariants` | 113 |
| `tabsVariants` | `Tabs`, `tabsVariants` | 108 |
| `topBarFullVariants` | `TopBar`, `TopBarSearchFull` | 97 |
| `navListVariants` | `NavList`, `navListVariants` | 70 |
| `topBarEndVariants` | `TopBar`, `TopBarEnd` | 59 |

## Measured alternatives

A scratch Node prototype parsed the same artifact for each candidate, changed the representation and version, and measured the entire UTF-8 output of `JSON.stringify(candidate) + '\n'`. Every variant candidate decoded back to the exact original bytes, including entry order and class strings. Net savings below include the cost of the new keys, tables and references. No generated file was changed.

Runway divides 832 KiB headroom by the two historical rates [reported in #709](709-artifact-enrichment.md#budget-and-growth-ep): 141,465 B in 11 days (23 November to 4 December 2026, 12,860 B/day) and 19,804 B in the first six days (3,301 B/day). These are observed bursts, not a forecast; the savings are a one-time gain and growth is uneven.

| Representation | Whole file (B) | Net saved (B) | 832 KiB headroom (B) | Runway at burst / early rate (days) |
| --- | ---: | ---: | ---: | ---: |
| Current schema `1.0.0` | 790,468 | 0 | 61,500 | 4.8 / 18.6 |
| **A. All recipes in `variants`; `components[].variantRefs` are ordinals** | **759,651** | **30,817** | **92,317** | **7.2 / 28.0** |
| B. Only shared recipes in `variants`; `components[].variants` mixes ordinals and inline rows | 757,052 | 33,416 | 94,916 | 7.4 / 28.8 |
| C. Intern exact `classes[]` strings in `variantClasses`; inline recipes keep ordered string ordinals | 756,958 | 33,510 | 95,010 | 7.4 / 28.8 |

A uses 538 rows, ordered by source and recipe name; B applies the same order to the 24 shared rows only. C interns the 1,488 distinct literal strings from 2,151 string occurrences, in code-unit order. It retains 571 recipe rows and introduces a lookup for each class entry, including repeats within a recipe. A saves 2,599 B less than B and 2,693 B less than C, but gives every export one shape and one lookup per recipe. Neither raw readers nor validators have to handle mixed inline/reference rows or decode class strings. The table directly models the sharing already present in the source.

**Other repetition (not included in A–C):** Interning only the 25 identical, repeated non-empty `anatomy[].variants` maps (44 redundant copies, 3,636 B of payload) in an `anatomyAxisSets` table saved **3,485 B net** (786,983 B); empty and one-off maps stayed inline. This leaves `components[].variants` untouched and would migrate the two readers that actually use anatomy. Exact repeats also contribute **25,660 B** of gross `surfaceUsage` row payload (227 rows, 45 distinct), **7,482 B** of `anatomy` rows, **7,449 B** of `props` rows (including overlapping enum lists, 2,920 B), **7,053 B** of `composedOf`, **2,798 B** of `layout` and **591 B** of `parts`. These are duplicate payloads, not measured net savings, and overlapping counts must not be added. In particular `surfaceUsage` scans the directory for each export, so sharing its findings is worth a separate look once attribution and reader impact are agreed. Keep anatomy, prop values and all of these structures unchanged here.

**Budget recommendation:** Keep the 832 KiB per-file tripwire and the strict 1 MiB artifact check. A would fit under the old 768 KiB limit (786,432 B), but only by **26,781 B**, or about **2.1 / 8.1 days** at those rates. Keeping 832 KiB adds about 2.4 days at the burst rate relative to today's baseline, not a long-term solution. Re-measure against the release tree before landing the change.

## Proposed wire contract: A (`schemaVersion: "2.0.0"`)

The import path stays `@egdev/system/design-system.json`. Replace `components[].variants` with a required `variantRefs` array (empty if the public value has no flat recipes). Add a required top-level `variants` array of `{ "name": string, "classes": string[] }`. A reference is the zero-based integer ID of a recipe in that array. Remove inline recipes rather than writing both shapes. `components[].anatomy`, its nested `variants` fields, `props`, and all other data keep their existing meaning and shape. This breaks raw `1.0.0` readers regardless of whether a particular export has recipes.

Before (excerpt; only the shared `NavList` recipe is shown):

```json
{
  "schemaVersion": "1.0.0",
  "components": [
    {
      "name": "NavList",
      "variants": [{ "name": "navListVariants", "classes": ["eg-nav-list min-w-0 font-sans"] }]
    },
    {
      "name": "navListVariants",
      "variants": [{ "name": "navListVariants", "classes": ["eg-nav-list min-w-0 font-sans"] }]
    }
  ]
}
```

After (the only shown recipe has ID `0` in this excerpt):

```json
{
  "schemaVersion": "2.0.0",
  "variants": [{ "name": "navListVariants", "classes": ["eg-nav-list min-w-0 font-sans"] }],
  "components": [
    { "name": "NavList", "variantRefs": [0] },
    { "name": "navListVariants", "variantRefs": [0] }
  ]
}
```

- **Identity and ordering.** Intern by `(repository-relative, slash-normalized types.ts path, declaration name)`, not by name alone or matching class text. Keep different source recipes distinct even if their payloads match. Sort identities by source path then recipe name, using the builder's existing code-unit compare, before assigning ordinals. Keep the existing component sort and the resolved recipes in their existing name order. Do not split, sort, trim or deduplicate `classes[]`. Emit `variants` immediately before `components` and `variantRefs` in the old component field's position; keep the compact UTF-8 encoding and final LF. IDs are local to one artifact and can shift when a recipe is added or removed; do not cache IDs across artifacts.
- **Validity.** The writer keeps one row per used identity, rejects conflicting payloads for one identity, and must not emit orphan entries or change which source recipe is attributed to a public value. For `2.0.0`, verify table row types, required `variantRefs`, absence of the old inline field, and unique safe-integer refs in `[0, variants.length)` for each export. A row is owned by one source (the `source` of the exports citing it); the generator checks that provenance and that resolved recipe names are unique per component. A reader resolving refs must reject an invalid table or dangling ref rather than returning an empty or partial list. Schema dispatch is by the actual JSON `schemaVersion`, not by the package version or by guessing from absent keys.

## Reader migration (S2)

| Reader | What it reads now | Migration |
| --- | --- | --- |
| MCP [loader and metadata](../../../packages/mcp/src/artifact.ts), [startup](../../../packages/mcp/src/index.ts) | `loadArtifact` checks top-level shapes and optional sections; it does not dispatch on schema today. `versionBlock` exposes the wire version. | Accept exact `1.0.0` and `2.0.0`, including older `1.0.0` artifacts missing later additive fields. Distinguish the wire types and validate v2 before serving it, sharing the same checks for the file loader and the public in-memory `createServer` entry. Reject unsupported versions and use the existing path-prefixed, single-line startup failure (exit 1, no stdout). Metadata reports the actual wire version. |
| MCP [`get_component` and `list_components`](../../../packages/mcp/src/server.ts) | `get_component` returns the raw component; `list_components` projects catalog rows and never walks variant entries. | Use one expansion helper for `get_component`: v1 passes through; v2 resolves refs in order, returning the same `component.variants` array shape (`[]` where appropriate) and no `variantRefs`. Preserve all other fields and tool behavior. No list join; status, filters, totals and order remain unchanged. Other tool results can differ in their `designSystem.schemaVersion` metadata. |
| MCP [`find_capability` index](../../../packages/mcp/src/capability/build-index.ts) | `readAxes` reads **`component.anatomy[].variants`**, not `component.variants`. Published `props[].values` takes precedence for enum claims; anatomy provides non-prop axes and the legacy fallback used by search and claim checks. | Keep that model and all capability behavior. Update shared types or fixtures, not the index's value source; no new join for search, counts, register evidence or matching. |
| [`system.md` renderer](../../../packages/system/src/render-system-md.mjs) and MCP [`get_design_system_md`](../../../packages/mcp/src/tools/get-design-system-md.ts) | The renderer reads anatomy, layout, props and other unchanged facts, not flat variant rows. It prints the input version in `Schema: 1.0.0 (schemaVersion)` today. | Render both versions without expanding flat variants. Recommend **byte-identical bare Markdown** for equivalent inputs: keep that line as the legacy Markdown view marker for v2, and document that it does not declare the JSON wire version. MCP's outer metadata still reports `2.0.0`. The [consumer CLI's DS051 commit prefix](../../distribution/system-md.md) still changes on a new vendored commit, as before. |
| CLI [`doctor`](../../../packages/cli/src/doctor.mjs) and [`status`](../../../packages/cli/src/status.mjs) | DS046 finds the installed artifact but uses only `components[].name`, `.package` and `.classNameAllows`. DS051 reads only the separate Markdown commit prefix. `status` reads vendored specifiers and optional release metadata, not this artifact. | No CLI code or version change. Prove allowances and DS051 behavior still work after an upgrade. Neither `release.json` nor `egdev-ds.json` is this schema. The separate [`egdev-artboard-check`](../../../packages/system/src/check-artboard-cli.mjs) path that reads JSON uses only `tokens` and needs no migration. |

The scratch check rendered the checked-in artifact and A with the current renderer. The committed Markdown matched the v1 render (**548,977 B**, SHA-256 `3ba78233057f84482b395f68a3b9335a4d82d16871facc3b4622e2316c18313d`). Unadapted A differed only on the `Schema:` line. Rendering A with the legacy Markdown label reproduced every byte. This proves parity is feasible; it is not a test of a migrated renderer or MCP server. If the owner wants the line to keep reporting the raw wire version instead, that one-line change must be an explicit exception to Markdown byte parity.

**External apps:** Add a `1.0.0` → `2.0.0` migration section to the [artifact guide](../../distribution/design-system-artifact.md), and update the [System README](../../../packages/system/README.md) and renderer guide. Explain the unchanged import path, before/after shapes, strict refs, local ordinals and the Markdown header distinction. Raw consumers should inspect the JSON `schemaVersion`; for v1 read `component.variants`, for v2 validate and map `component.variantRefs` through `artifact.variants` in order, otherwise fail with an unsupported-schema error. Consumers not yet migrated should retain their last compatible `@egdev/system` 0.27.x tarball or stay on the corresponding release set until ready. No second JSON file or dual schema is needed. This repo audit does not establish which external apps read the raw JSON.

## Tests and release (after approval)

- **Artifact.** Update both `1.0.0` assertions and exact root/component key and order pins in [`scripts/design-system-artifact.test.mjs`](../../../scripts/design-system-artifact.test.mjs). Add a focused fixture with a shared recipe, a same-named recipe from a different source, and an export with no recipes. Assert sharing, distinct identities, canonical ordering, no dangling or duplicate refs or unreferenced rows, and exact old data after expansion. Preserve existing source-attribution and class tests via an independent test-side lookup; keep both size gates. `pnpm artifact --write`, `pnpm artifact --check` and `pnpm test:artifact`.
- **Markdown.** In [renderer tests](../../../packages/system/tests/render.test.mjs) and [repository reference tests](../../../scripts/system-md.test.mjs), compare equivalent v1 and v2 fixtures byte for byte and retain the reference golden. Cover the installed CLI's normal `--write`/`--check` behavior, including the independent commit prefix. Run `pnpm system:docs`, `pnpm system:check` and `pnpm test:system`; representation alone should not change `packages/system/system.md`.
- **MCP.** In [loader](../../../packages/mcp/tests/artifact.test.mjs), [stdio](../../../packages/mcp/tests/stdio.test.mjs) and capability tests, cover both wire versions, empty and shared recipes, bad table shapes and invalid/duplicate/dangling refs. Compare expanded `get_component`, catalog listing, search and enum/legacy-axis claims, and the Markdown payload across equivalent data, ignoring only the deliberately different schema identity. Pin the startup error exit code, stdout and stderr. Run `pnpm --filter @egdev/mcp run typecheck`, refresh examples with `pnpm mcp:readme`, verify them with `node scripts/mcp-readme-examples.mjs --check` and run `pnpm test:mcp`. The README's version sentence and full-response digests change even when tool data is unchanged apart from schema metadata.
- **Release.** Per [semver under 0.x](../../distribution/versioning.md#semver-under-0x), a breaking wire schema is a package **minor**, not an automatic `1.0.0`. Bump `@egdev/system` **0.27.0 → 0.28.0** and `@egdev/mcp` **0.6.0 → 0.7.0** (adds v2 support), set MCP's dependency to `workspace:0.28.0` so the packed dependency is exactly `0.28.0`, and update both changelogs. Keep `@egdev/cli` at **0.12.0** and UI/tokens unchanged. Use `pnpm test:cli` with a v2 allowance fixture in the [DS046 tests](../../../packages/cli/tests/ds046.test.mjs). Pack one coherent set with `pnpm release:pack`; run `pnpm test:package-release`, `pnpm test:mcp:packed` and `pnpm test:cli:consumer` to verify the exact dependency, offline tool responses and consumer upgrade. Do not roll out the new System artifact with the old MCP reader.

## Owner decisions

- **D1 — Wire format.** Use A: a zero-based `variants` table and required `components[].variantRefs` in schema `2.0.0`; leave other structures alone.
- **D2 — Reader compatibility.** Read `1.0.0` and `2.0.0`; keep MCP `get_component` variants expanded and report the actual JSON schema in MCP metadata.
- **D3 — Markdown parity.** Keep bare `system.md` byte-identical and document its unchanged schema line as a Markdown view marker.
- **D4 — Budget.** Keep the 832 KiB per-file test and the strict 1 MiB artifact check; do not restore 768 KiB now.
- **D5 — Release.** Ship `@egdev/system` 0.28.0 and `@egdev/mcp` 0.7.0 together with an exact System pin and migration notes; leave `@egdev/cli` at 0.12.0.
