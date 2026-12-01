# Icon v0.5 — implementation plan for section glyphs

- **Status:** Approved 2026-12-01 (owner, in session: "Sí, todo; `count` queda pendiente (Recomendado)"), together with the `entry-action-select` prop-naming convention. NavList `count` stays unregistered; a separate naming review is pending.
- **Contract authority:** [Approved section glyphs amendment](section-glyphs-amendment.md), `v0.5`, `contentSHA256: 5ecdfc28518382a255967cb36e599a16fc45cbb4195d20f71889cd711bf9bce8`. Recomputed from the unique `## 1. Purpose and scope` line through EOF, including the final LF; no CR bytes. The digest identifies the payload, not the approval.
- **Approval and recovery:** The amendment records the owner's 2026-12-01 approval, including D1 (four glyphs without a new design capture) and D2 (correct the Lucide count). Canonical component issue [#58](https://github.com/egdev6/egdev-design-system/issues/58); latest amendment comment Pending. [#605](https://github.com/egdev6/egdev-design-system/issues/605) is the consumer request, not the component issue. This plan needs separate approval.
- **Visual authority:** No new expected-design capture was approved or required by v0.5. The historical Icon board does not depict these four additions. Expected-design conformity is **Not evaluated**; SVG and computed-style checks below are implementation evidence, not design approval.
- **Preparation baseline:** `3b333c0ec9adb52684cb0530c1df110b63d0d5bd`. Spec digest, source, installed Lucide SVGs and license inspected read-only. No tests, generators, builds, browser or packed consumers ran. All implementation checks are Pending.

## 1. Scope and gates

Reuse the exported Icon atom. Widen `IconName` from 48 to 52: add only `layout-grid`, `palette`, `keyboard` and `refresh-cw`; preserve all prior descriptors and exports. The app supplies meaning. Preserve the passive `eg-icon` SVG, 24 × 24 viewBox, existing token-backed size and stroke, `filled={false}` by default, supported `className` merge and native passthrough. An omitted or empty label stays decorative and non-focusable; a non-empty label uses the existing Radix AccessibleIcon branch. No Material paint, stylesheet or new public prop. `icon-paths.ts` remains the only approved internal data module alongside the six component files below.

**Unit 1** — proposed commit `feat(icon): add section navigation glyphs`, before [Unit 2: NavList v0.4](../../nav-list/v0.4/implementation-plan.md), whose `SectionActions` story consumes these names. Target one independently verified commit of roughly 400 changed lines or fewer, including generated diffs. If that estimate is exceeded by required evidence or generated output, report the diff and seek approval for a revised budget or split; do not omit checks.

**Risk:** Additive union members can break exhaustive `IconName` switches/maps; a lossy copy can also drop SVG attributes such as the palette fill. Flag the type widening in the changelog and freeze the upstream SVG independently.

The table is a proposal for a later execution handoff, not permission to edit those paths now. Builds, generated output, browser/server access, isolated packed installs and any captures also need execution authorization. Neither unit alone resolves #605; mark it resolved only once both amendments ship.

## 2. Proposed file-by-file work

| Path | Planned responsibility |
| --- | --- |
| `packages/ui/src/atoms/icon/types.ts` | Add the four literals to `IconName`, update its provenance comment and the `IconProps.name` description to say 52 names. Keep `name` required with `@control select` and no default; other props, CVA and defaults stay unchanged. |
| `packages/ui/src/atoms/icon/icon-paths.ts` | Add four ordered descriptor arrays from §3 to the exhaustive record. Revise the header to 25 Foundation + 26 Lucide + 1 derived, identify the four v0.5 copies and preserve the `arrow-left` derivation and earlier source mappings. |
| `packages/ui/src/atoms/icon/useIcon.ts`, `packages/ui/src/atoms/icon/Icon.tsx`, `packages/ui/src/atoms/icon/index.ts`, `packages/ui/src/index.ts` | Preserve these roles and files unchanged. The hook passes child attribute records as data and JSX spreads them onto SVG elements; root paint restrictions do not strip a child's `fill`. No runtime Lucide import or data export. |
| `packages/ui/src/atoms/icon/Icon.test.tsx` | Extend the exact public union, descriptor and Gallery inventory from 48 to 52 and retain all prior cases. Add independently recorded upstream inline snapshots and parameterized public SVG/accessibility coverage (§4). |
| `packages/ui/src/atoms/icon/Icon.stories.tsx` | Update the English count to 52; the Gallery already iterates the descriptor record. Verify all four appear without changing `Default` args or existing stories' default behavior. |
| `packages/ui/src/lib/storybook-docgen.test.ts`, `packages/ui/src/lib/storybook-controls.test.ts` | Update exact 52-name fixtures for `Icon.name`, `FieldMessage.icon` and `EmptyState.icon`, including uniqueness, required/optional distinctions, unchanged defaults and zero owned diagnostics through the installed Controls pipeline. No edits to those consumer components or to Storybook configuration. |
| `THIRD_PARTY_NOTICES.md` | Replace the stale "17 glyphs" with 26 direct Lucide additions (22 existing plus the four named additions). Keep Foundation, Spinner and derived `arrow-left` attributions distinct and preserve the ISC/Feather MIT texts. Do not list `refresh-cw` as Feather-derived (§3). |
| `scripts/catalog_data.py` → `docs/catalog.json`, `docs/CATALOGO.md` | Change the Icon row from 48 to 52 (and 22 to 26 Lucide additions). Regenerate both catalog files; do not hand-edit them or change the component level. |
| `skills/_shared/prop-naming.json` → `docs/prop-naming.md` | Update `icon-glyph-name`'s Icon usage to the closed 52-name set. Review `IconProps` and refresh the whole-file SHA-256 for all four usages of Icon `types.ts`: `icon-glyph-name`, `preset-dimensions`, `accessible-name`, `filled-glyph`. Keep their IDs and approval payloads. Regenerate the reference. |
| `scripts/design-system-artifact.test.mjs`, `packages/system/design-system.json`, `packages/system/system.md`, `packages/mcp/README.md` | Extend the existing Icon artifact assertion for the new description; `name` stays required `enum`, no default or literal value list. Regenerate JSON, the Markdown reference and digest-bearing MCP README examples using existing scripts. Run the existing Icon stdio projection and Markdown byte checks; no MCP server, schema or generator change. |
| `scripts/package-exports.test.mjs`, `scripts/package-consumption.test.mjs` | Add `palette` to built SSR and the existing packed fixture. Assert four child `fill="currentColor"` circles on the default unfilled root; compile the public `IconName`, exercise SSR and a client glyph swap, and verify shipped styles without a consumer Tailwind compiler on React 18.3.1 and 19.3.0. Preserve existing fixtures. |
| `packages/ui/CHANGELOG.md`, `packages/system/CHANGELOG.md` | Propose English Unreleased entries: UI names the four glyphs and warns about exhaustive use of `IconName`; system records the expanded set size in the Icon reference, not a literal enumeration. Cite `(Refs #605)` in each. No version bump. |

## 3. Exact glyph source and provenance

`node_modules/lucide-react/package.json` identifies the installed release as **1.55.0 / ISC**. For each name, read `node_modules/lucide-react/dist/esm/icons/<name>.mjs` and transcribe `__iconData.node` in order, preserving tag names and SVG attribute values verbatim and dropping only the React reconciliation `key` field. Independently obtain the upstream markup for the snapshots from the sibling `<name>.mjs.map`: parse the JSON `sourcesContent[0]`, extract the `data:image/svg+xml;base64,` payload in `@preview`, decode it to UTF-8 and parse its direct SVG children in document order (for example with Python `json`, `base64` and `xml.etree.ElementTree`). Do not copy upstream root attributes or Quorb paths. No install or download is needed; `lucide-static` was not installed at the workspace root.

| Upstream source map | Decoded SVG SHA-256 | Expected child geometry |
| --- | --- | --- |
| `layout-grid.mjs.map` | `175a92c522d47a7c56a0cbe27dd88c9ab9ff76d818829339641cfc3738142918` | Four 7 × 7 rects, `rx="1"`. |
| `palette.mjs.map` | `7fd7dd946d2aa645afc7fbc4fdcdb2ed23297e42b9b66fd6843afb8539e9126e` | One path, then four `r=".5"` circles with `fill="currentColor"`. |
| `keyboard.mjs.map` | `83659ad90ee78ee78489cde66860bc553def20820abf094318e26d89c6eb57d6` | Eight paths, then a 20 × 16 rect with `rx="2"`. |
| `refresh-cw.mjs.map` | `fb27b032f298530c6e58fdebadeebff009293cb600a7d22acc4028dd931462b9` | Four paths. |

Read-only comparison confirmed that the ordered children in all four embedded SVGs match the installed modules after stripping `key`, including `width="7"` and `height="7"` on every grid rectangle. If the pinned preview bytes are unavailable or either source disagrees, stop for provenance review rather than guessing dimensions or silently substituting versions. The installed 1.55.0 `LICENSE` Feather-derived list contains **none** of these four names, including `refresh-cw`; retain the existing Feather notice without extending its list.

## 4. Acceptance-to-evidence map and test-first sequence

All checks below are Pending. Add the checks first and run the focused Icon and metadata commands in RED: failures must be missing glyphs/inventory, not dependency or setup errors. Then add the union/data and update the story; rerun those same checks in GREEN and run actual TypeScript compilation. Preserve prior types, names, renders, defaults and fixtures; no full class-string snapshots.

| ID | Planned evidence |
| --- | --- |
| I1 | Exact 48 prior names plus the four new names, 52 unique keys, public union equality, unknown-name rejection and Gallery inclusion. Real docgen and composed Controls each expose 52 exact options for the affected rows; inspect actual browser widgets separately. |
| I2 | Inline snapshot of each `iconPaths[name]` against the ordered SVG child tuples recorded independently from §3 before implementation. Preserve element order and every attribute value; never seed the expected values by updating snapshots from the implementation. |
| I3 | Render the new descriptors publicly. Check decorative/empty-label and labelled behavior, unchanged `sm`/`md`/`lg` and `filled` behavior and a rerender to/from an existing glyph. Assert palette child fills in DOM and computed browser styles (§6). |
| I4 | Review notices, provenance counts and generated catalog. Regenerate and check the registry and system artifacts; prove `name` remains `enum` and MCP reads the regenerated projection. Do not infer literal values from JSON or Markdown. |
| I5 | Built-package SSR and packed type/SSR/client checks for `palette` with shipped CSS. Verify both React versions, with the no-new-design-capture decision unchanged. |

## 5. Planned commands

Run in the repository root, one at a time after authorization; record exit codes, test counts and failures. The same first two commands are used in RED and GREEN. Do not treat skipped or unavailable checks as passes.

```sh
pnpm exec vitest run packages/ui/src/atoms/icon/Icon.test.tsx --maxWorkers=2 --no-cache --configLoader runner
pnpm exec vitest run packages/ui/src/lib/storybook-docgen.test.ts packages/ui/src/lib/storybook-controls.test.ts --maxWorkers=2 --no-cache --configLoader runner
pnpm typecheck
pnpm exec vitest run packages/ui/src/atoms/field-message/FieldMessage.test.tsx packages/ui/src/atoms/empty-state/EmptyState.test.tsx --maxWorkers=2 --no-cache --configLoader runner
sha256sum packages/ui/src/atoms/icon/types.ts
PYTHONDONTWRITEBYTECODE=1 python3 scripts/build_catalog.py
pnpm props:docs
pnpm props:check
pnpm test:props
pnpm artifact --write
pnpm system:docs
pnpm artifact --check
pnpm system:check
pnpm test:artifact
pnpm test:system
pnpm lint
pnpm test
pnpm build
pnpm test:package-exports
pnpm test:package-consumption
pnpm artifact --check
pnpm system:check
pnpm mcp:readme
node scripts/mcp-readme-examples.mjs --check
pnpm test:mcp
pnpm storybook-build
```

Use the freshly inspected post-edit source hash before regenerating registry docs. Build before the two package gates; inspect compiled static Icon CVA, size and fill utilities as well as no-compiler packed CSS. Build regenerates the JSON, so check both JSON and Markdown again before refreshing MCP examples. Review all generated diffs and retain the artifact size limit. Obtain authorization for isolated temp fixtures and verify offline cache availability before the packed gate; no online fallback or workspace dependency changes are implied.

## 6. Browser, risks and exclusions

On authorized local Storybook (`pnpm storybook`, `127.0.0.1:6006`), inspect `atoms-icon--gallery` at 1280 × 900 CSS px, DPR 1, default dark theme, 100% zoom. Record browser/version, working-tree source and actual theme, fonts and preferences. At `palette`'s default `filled={false}`, confirm root computed `fill: none`, four visible dots with each child's `fill` matching its computed `color`, and unchanged outline stroke. Also check the grid has four visible squares and select the new names in the real Controls. Check Icon, FieldMessage and EmptyState widgets; a docgen or iframe HTML pass is not browser evidence. Any separately requested implementation-PR capture goes in the canonical v0.5 folder with its own file/browser authorization and is not an expected-design image.

**Out of scope:** Existing glyph geometry or semantics changes, consumer migrations, new dependencies or tokens, stylesheet or Radix changes, registry policy changes, artifact schema expansion, release/version changes, expected-design adoption, issue edits or publication. Stop for owner approval of this plan and future execution surfaces; do not implement, stage or publish from this proposal.
