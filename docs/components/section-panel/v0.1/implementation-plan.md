# SectionPanel v0.1 — implementation plan

- **Status:** Approved 2026-12-01 (owner, in session: "si"). One work unit (500–630 authored lines) accepted; Risk: item 3 (shared ModuleCard internals) covered by the token-set pin and independent verification.
- **Contract authority:** [Approved SectionPanel v0.1 spec](spec.md), `contentSHA256: 2c8478796ed8ed5ebfcb1e030544aa98d867d91a9a4277c28464204d7906fb12`. Verified from the unique `## 1. Purpose and scope` line through EOF, including the final LF. The digest identifies the payload, not the approval.
- **Approval and recovery:** The spec records the owner's 2026-12-01 approval and D1–D4. The subsequent “si” to “¿Armo el plan?” authorizes this proposal only. [#624](https://github.com/egdev6/egdev-design-system/issues/624) is the consumer request; the canonical component issue and latest published comment remain Pending.
- **Visual authority:** VIS-01 (banded) and VIS-02 (default with eyebrow) remain Pending. Expected-design conformity is **Not evaluated**. Browser observations below would not approve expected-design references.
- **Preparation baseline:** `feat/section-panel` at `4855de6d1aaddd4aa33d141eec874d18d4f352d8`, with the approved spec uncommitted. No implementation, tests, generators, builds, browser checks or packed installs ran. All implementation checks are Pending.

## 1. Scope and gates

Add a passive `@egdev/ui` molecule that coordinates a native named section, optional context line, compact heading and consumer body. ModuleCard owns an article and a status Badge; a variant cannot make it a neutral section without changing that contract. Panel is title-less, strips naming attributes and uses different band geometry. Composing Panel in a named section would still miss the approved API and geometry. Extract only the band geometry and use the existing Surface, Heading and Text; no Radix primitive applies to this passive landmark. Legacy and canvas consumers stay unchanged.

**Unit 1** — proposed commit `feat(ui): add SectionPanel`. Estimate **500–630 authored changed lines**: component and barrel 180–220, ModuleCard extraction and parity 105–130, Storybook/CSS and package fixtures 125–155, registry/catalog/system checks and changelogs 90–125. Generated diffs are additional (roughly 50–100 changed lines). This exceeds 400 because the required matrix, metadata and packed-consumer evidence accompany the runtime change. Keep one unit so the extraction lands with its new consumer and the public export never ships without matching metadata and distribution checks. Report the actual authored and generated diff separately; seek a revised budget or split if it exceeds the estimate rather than dropping checks.

**Risk:** Recomposition can change which tokens `cn()` retains on existing ModuleCard heads or bodies, including overlay insets and normalized stopped input. The two recipe exports are internal source-module exports, not a ModuleCard package API change. Require the AC-08 differential against the unmodified baseline, the permanent pin and compiled CSS evidence.

Stop for owner approval of this plan. The table proposes future edit surfaces; it does not authorize implementation, generated/build output, a browser or server, isolated packed installs, staging or publication.

## 2. Proposed future edit surfaces

Order: (1) write the SectionPanel behavior tests and ModuleCard parity pin and record RED evidence; (2) extract the recipes and prove ModuleCard parity; (3) implement SectionPanel, rerun focused cases and add stories and exports; (4) update fixtures, registry, catalog and changelogs, then generate and verify the published projections. See §5 for the test-first and command sequence.

| Path | Bounded purpose |
| --- | --- |
| `packages/ui/src/lib/module-card-band-parity.test.tsx` | New AC-08 public-render regression test with baseline token sets factored across the 12 inputs. Keep the one-off before/after runner in system scratch, not in the repository. |
| `packages/ui/src/molecules/module-card/types.ts` | Extract marker-free `bandHeadVariants` and `bandBodyVariants` as static CVA recipes. Keep ModuleCard's part markers, base layout and overlay adjustment separate. Do not change any public prop or type. |
| `packages/ui/src/molecules/module-card/useModuleCard.ts` | Recompose existing head/body classes in the same `cn()` precedence. Leave `packages/ui/src/molecules/module-card/ModuleCard.tsx`, its barrel, stories and existing `packages/ui/src/molecules/module-card/ModuleCard.test.tsx` unchanged. |
| `packages/ui/src/molecules/section-panel/types.ts` | Declare `SectionPanelProps`, `SectionPanelVariant` and `SectionPanelLevel` with the exact native omissions, English JSDoc and controls. Own static root, head and body CVA variants and sibling-import the shared band geometry from `../module-card/types`. |
| `packages/ui/src/molecules/section-panel/useSectionPanel.ts` | Derive the heading ID, input validity, normalized level/variant, eyebrow presence and protected root props. Compose each part with `cn()` and return a typed render model. |
| `packages/ui/src/molecules/section-panel/SectionPanel.tsx` | Typed JSX over the hook result: native section, head with optional Text then Heading, and body with the supplied children. No extra wrapper or part. |
| `packages/ui/src/molecules/section-panel/SectionPanel.test.tsx` | Cover AC-01–AC-07 with public type and role/name checks, `renderHook` for derived defaults and `userEvent` for native body focus. Assert bounded token and merge invariants, not full class strings. |
| `packages/ui/src/molecules/section-panel/SectionPanel.stories.tsx` | `Molecules/SectionPanel`: `Default` supplies title and a meaningful body only; `Banded` opts in to the band and shows a consumer-owned control; `WithEyebrow` demonstrates optional context in the default treatment. Use typed `Meta`/`StoryObj` from `@storybook/react-vite`, autodocs and English JSDoc; no manual `argTypes`, `play` or renderer adapter. |
| `packages/ui/src/molecules/section-panel/index.ts`, `packages/ui/src/index.ts` | Export `SectionPanel` and the three types from the component and the package's Molecules barrel. Keep both hooks and all recipes off the package root; no new package subpath or manifest change. |
| `.storybook/main.ts` | Add only `documentedNativeProps.sectionPanel`: `id`, `dir`, `lang`, `aria-describedby`, `aria-busy` and `className`. The existing filter otherwise drops inherited rows; do not expose protected rows or change the parser, enhancer or preview. This is a documentation allowlist, not a new native API boundary. |
| `packages/ui/src/lib/storybook-docgen.test.ts`, `packages/ui/src/lib/storybook-controls.test.ts` | Add AST and real `react-docgen-typescript` fixtures; run the registered Storybook extraction/enhancement/inference pipeline with zero owned diagnostics. Pin requiredness, types, constants, exact enum choices, story args and native-prop boundaries. The shared harness already supports simple APIs, so no additional `section-panel-docgen.test.ts` is needed (the separate NavList fixture covers its entry branches). |
| `packages/ui/src/lib/storybook-css.test.ts` | Extend existing preview compilation coverage with representative SectionPanel declarations for tonal paint, band borders/radius and spacing, and compact typography. No scanner change: `packages/ui/src/styles/compiled.css` already scans `../molecules/**/types.ts` and `.storybook/preview.css` imports it and scans molecule stories. |
| `scripts/catalog_data.py` → `docs/CATALOGO.md`, `docs/catalog.json` | Add the v0.1 `SectionPanel` row (`molecule`, `ui`, no Radix/Foundation equivalent, `Surface, Heading, Text`, `nuevo`) next to related molecules. Link the spec and regenerate both outputs; do not hand-edit them. |
| `skills/_shared/prop-naming.json`, `scripts/prop-naming.test.mjs` → `docs/prop-naming.md` | Add the four reviewed usages and refresh the nine touched ModuleCard evidence digests (§4). Extend the existing post-receipt usage fixture and regenerate the reference. |
| `scripts/design-system-artifact.test.mjs` → `packages/system/design-system.json`, `packages/system/system.md`, `packages/mcp/README.md` | Pin the catalog/component entry, five own props and true defaults, static local recipes/Surface usage as emitted, and registry projection. Review ModuleCard recipe metadata changed by moving the shared geometry; keep its public API metadata unchanged. Regenerate JSON, the Markdown reference and the MCP README examples/digests through current generators; no schema, generator or MCP runtime change. |
| `scripts/package-exports.test.mjs` | Add the runtime and three declaration exports to the built-package inventories; reject leaked hooks/recipes. Render a banded SectionPanel from built `@egdev/ui` in SSR; check the native landmark/heading link and static utilities in shipped `styles.css`. |
| `scripts/package-consumption.test.mjs` | Add a typed SectionPanel sample outside the aggregate focus fixture, using all three public types and representative rejected props. On React 18.3.1 and 19.3.0 exercise SSR and CSR (including variant rerender) and verify the heading link and body content. Include the sample in the existing native Vite fixture outside `App`; verify it consumes compiled `@egdev/tokens/tokens.css` and `@egdev/ui/styles.css` without a Tailwind compiler. Preserve prior fixtures. |
| `packages/ui/CHANGELOG.md`, `packages/system/CHANGELOG.md` | Add English Unreleased entries citing `(#624)`: UI for the neutral named panel and opt-in banded treatment; system for the new component, catalog and prop metadata. No version bump. |

**No stylesheet.** Preserve `packages/ui/src/styles/legacy/bundle.css`, including its `.eg-module-card--banded` rules; SectionPanel neither targets them nor emits their markers.

## 3. Proposed recipe and invariants

- **D2 — extract geometry only.** `bandHeadVariants` owns `border-x-0 border-t-0 border-b rounded-t-xl py-3.5 px-6`; `bandBodyVariants` owns `gap-4 pt-5 px-6 pb-6`. No marker, Surface paint or overlay logic belongs in these recipes. In ModuleCard, preserve head order (conditional Surface paint → ModuleCard base/marker → geometry → ModuleCard-only overlay modifier) and body order (ModuleCard base/marker → geometry → overlay modifier), with the latter two contributions only when banded. Preserve the literal `group-data-[tone=overlay]/module-card:px-5` for both banded parts, including its presence on solid cards where the selector does not match. Head paint stays `surface-2` on solid cards and `surface-3` on overlays. The geometry must still win over Surface padding/border/radius and the ModuleCard body's base `gap-3` as it does now. No change to actions, footer, heading, Badge, status/tone normalization, DOM or class token sets.
- **D1 and D4 — SectionPanel paint.** The root composes `surfaceVariants({ tone: 'surface-1', elevation: 1, padding: 'none', radius: 'xl' })`; it emits `eg-section-panel` and the effective `data-variant`. Omitted or invalid `variant` resolves to `default`: unbanded `eg-section-panel__head` and `eg-section-panel__body` in a column with `gap-4 p-5` on the root. Only `banded` gives the head `surfaceVariants({ tone: 'surface-2', elevation: 0, padding: 'none', radius: 'none' })` followed by the shared head geometry and gives the body the shared body geometry; use a column layout for the banded body so its gap applies to body content. No tone/overlay prop, new tokens, inline appearance or ModuleCard-specific classes.
- **D3 — naming and anatomy.** `<section aria-labelledby={headingId}>` contains the head `div` then the body `div`. The head contains `Text variant='eyebrow'` (a `<p>`) only for a non-blank string, then `Heading variant='compact'` with the generated ID in both treatments. The eyebrow never names the region. Use `useId()` unconditionally so instances remain unique and SSR-safe; do not style IDs. `level` accepts only numeric 1–6, defaulting/falling back to 2; it never changes typography. `title` and `children` are required; a blank title renders `null` and warns in development: `SectionPanel requires a non-empty title. Nothing was rendered.` Preserve non-blank text, with casing from CSS only.
- **Native boundary.** Use the spec's `Omit<ComponentPropsWithoutRef<'section'>, …>` list exactly: consume `children`/`title`; strip `role`, `tabIndex`, `contentEditable`, `dangerouslySetInnerHTML`, `aria-label`, `aria-labelledby`, `aria-disabled`, `aria-selected`, `aria-pressed`, `aria-live` and untyped `ref` before forwarding safe native props to the section. Component-owned `aria-labelledby` and `data-variant` take precedence. Merge outer-layout `className` last for recognized conflicts only; do not promise part or appearance overrides. The panel adds no state, events, announcements, focus handling or tab stop; body controls retain their native behavior.

## 4. Prop-naming usage evidence

The [registry](../../../../skills/_shared/prop-naming.json) and [generated view](../../../prop-naming.md) already cover the approved names and meanings; none of these four entries has an alias or exception to adopt. After reviewing the implemented public symbol, append one `status: existing` SectionPanel usage per mapping with `source.path: packages/ui/src/molecules/section-panel/types.ts`, `source.symbol: SectionPanelProps` and the reviewed whole-file `sha256:<digest>`.

| Prop | Existing convention | Component-specific usage |
| --- | --- | --- |
| `title` | `heading-title` | `string`, required visible heading and complete region name |
| `level` | `heading-level` | `SectionPanelLevel` (`1`–`6`), optional; default `2` |
| `eyebrow` | `heading-eyebrow` | `string`, optional; blank is omitted; not a name or `kicker` alias |
| `variant` | `visual-treatment` | `SectionPanelVariant` (`default` or `banded`), optional; default `default` |

`children` is native React composition, not a naming-registry convention; it is still documented and required. The [NavList receipt](../../nav-list/v0.4/prop-naming-approval.json) binds a newly approved convention, not a usage observation. No SectionPanel prop-naming receipt is needed: do not modify convention text, status, approval/hash, aliases, exceptions or historical receipts. `scripts/prop-naming.test.mjs` should assert the four mappings and fresh source binding, adding their exact convention/source pairs to `postReceiptUsages` so the frozen receipt comparisons still apply.

Extraction changes the whole-file hash of `packages/ui/src/molecules/module-card/types.ts` despite preserving `ModuleCardProps`. Review that symbol and refresh **all nine** existing `source.revision` values for `heading-title`, `heading-level`, `visual-treatment`, `surface-material-tone`, `leading-icon`, `localized-messages`, `item-presentation-status`, `trailing-actions` and `panel-footer`; do not change their usage meaning or historical evidence. Regenerate the Markdown view only after both source hashes are final.

## 5. Test-first and verification matrix

1. **RED, before extraction:** Author SectionPanel tests first. If import resolution needs it, expose only a minimal compilable named component shell after writing the tests; capture failed behavior assertions, not a missing-module or setup error. No dummy hook or shell lands. Separately capture the unmodified ModuleCard baseline, author the permanent pin from it and prove the pin goes RED on a scratch-only negative control (for example remove `py-3.5` from one rendered band head by mutating the scratch recipe). The pin and existing ModuleCard tests should pass on untouched source; do not present this as a baseline failure.
2. **GREEN / PRESERVE:** Extract and recompose ModuleCard first, run the focused ModuleCard cases unchanged alongside the pin, and require a zero-diff comparison. Implement the SectionPanel rules next; rerun the same SectionPanel tests and typecheck. Add the metadata and consumer fixtures and proceed to compilation, generated projections and packaging. Refactor only while parity holds.

### AC-08: development differential and permanent pin

Before extraction, capture a baseline from an authorized system-temp copy of the pre-extraction source. In one development-only differential, render the same public fixture against that baseline and the candidate with the same React/test toolchain. Cover all **12** `status × variant × tone` input combinations (`default/error/stopped × default/banded × surface-1/overlay`). Supply required actions and exercise the icon, body and footer slots; use deliberately untyped input only for stopped conflicts and assert their normalization to `default`/`surface-1`. Walk each article subtree: compare ordered node shape, text and non-class attributes, normalizing generated IDs and their references consistently while preserving the name relationship. Compare each node's deduplicated, sorted class tokens as sets; report any changed input/part/token or DOM node, not just a mismatch count.

Commit the reviewed baseline token sets as factored expectations in `packages/ui/src/lib/module-card-band-parity.test.tsx`, with role/relationship and part-order assertions. Do not regenerate expectations from the extraction or commit HTML/class-string snapshots, the scratch runner, or base source. The one-off before/after differential runs only during development. The permanent test reads neither Git history nor a fixed commit and runs from the working source with the unchanged `ModuleCard.test.tsx`.

| ID | Planned evidence |
| --- | --- |
| AC-01 | `getByRole('region', { name })` identifies a native `SECTION`; a real heading provides the name via its ID. Two instances have distinct heading IDs, independent of forwarded root IDs. |
| AC-02 | Parameterize h1–h6, omitted `level` and an invalid untyped rank; the latter two render h2. Verify compact typography in both variants regardless of rank. |
| AC-03 | Test empty and whitespace-only titles: empty DOM and exactly one dev `console.warn` with the spec text per single render. Confirm no warning in production and a valid title renders on rerender. |
| AC-04 | Check a non-blank eyebrow is a paragraph before the heading; omitted, blank and untyped non-string values yield no eyebrow. The exact region name excludes the eyebrow. |
| AC-05 | Inject each protected prop and a ref callback through the untyped boundary; none overrides/injects semantics, HTML or ref attachment. Verify safe native attributes land only on the section and recognized layout utilities merge last while markers and Material remain. |
| AC-06 | Explicit `banded` yields the surface-2 head and approved geometry tokens on the correct parts. `Default` and invalid untyped variant yield an unbanded head/body and the padded root. Verify `data-variant`, absence of ModuleCard/overlay tokens and actual compiled CSS; compare `Banded` and `Default` in the browser. |
| AC-07 | Only head and body wrappers; no badge, icon, status, action or footer part or announcement. Tab skips the section and reaches the consumer's first body control without changing child semantics. |
| AC-08 | Zero differences across the 12-case differential, pin passes and existing ModuleCard suite passes unchanged. |
| AC-09 | Check the named value and three public types in both barrels and the built/packed package. AST and real docgen: required `title` (`text`) and `children` (`false`, with a concrete ReactNode reason pointing to `Default`/`Banded`); optional `eyebrow` (`text`), `level` (`select`, numeric 1–6) and `variant` (`select`, `default`/`banded`). Only bare `@default 2` and `@default default`; no manufactured args or defaults. Assert the disabled children control leaves its Docs row visible, safe native rows survive, protected rows are absent and registered Controls report zero diagnostics. |
| AC-10 | **Deferred until after release.** After a separately authorized Quorb migration under #624, compare the affected Settings section before/after: same accessible name and section/head/body structure without legacy `eg-module-card` classes. No claim of consumer parity or issue resolution at implementation time. |

### Planned commands from the repository root

Run one at a time after execution authorization. Run the first two in RED/GREEN as described above; use typecheck to prove public type assertions, not just Vitest transpilation. Record exit codes, test counts and failures. Commands below have not been run.

```sh
pnpm exec vitest run packages/ui/src/molecules/section-panel/SectionPanel.test.tsx --maxWorkers=2 --no-cache --configLoader runner
pnpm exec vitest run packages/ui/src/lib/module-card-band-parity.test.tsx packages/ui/src/molecules/module-card/ModuleCard.test.tsx --maxWorkers=2 --no-cache --configLoader runner
pnpm typecheck
pnpm exec vitest run packages/ui/src/lib/storybook-docgen.test.ts packages/ui/src/lib/storybook-controls.test.ts packages/ui/src/lib/storybook-css.test.ts --maxWorkers=2 --no-cache --configLoader runner
sha256sum packages/ui/src/molecules/section-panel/types.ts packages/ui/src/molecules/module-card/types.ts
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
pnpm artifact --check
pnpm system:check
pnpm test:package-exports
EGDEV_CONSUMER_OFFLINE=1 pnpm test:package-consumption
pnpm mcp:readme
node scripts/mcp-readme-examples.mjs --check
pnpm test:mcp
pnpm storybook-build
```

Build before the package gates; it regenerates system JSON, so recheck JSON and Markdown freshness before refreshing MCP examples. Inspect only intended generator diffs and retain the artifact's 768 KiB budget. Require actual compiled utility rules and their token references (including the fractional head padding, border/corners and compact heading) plus shipped styles in the no-compiler fixture, not just DOM classes. Authorize the packed harness and confirm offline cache/browser availability first; report unavailability rather than switching online or changing dependencies.

## 6. Browser and exclusions

On authorized local Storybook (`pnpm storybook`, `127.0.0.1:6006`), inspect `molecules-sectionpanel--banded`, `--default` and `--with-eyebrow` at a proposed 1280 × 900 CSS px, DPR 1, dark token theme and 100% zoom. Record browser/version, source, theme, actual fonts and preferences. Compare computed root `surface-1` and band `surface-2`, sheen/light edge, the bottom hairline, rounded top corners and token-resolved header/body padding; default must have no painted head band and keep its root inset. Confirm compact heading and eyebrow order, the exact named landmark and native Tab order with the body control. In the actual Docs/Controls UI, inspect the text fields, numeric level and variant selects, documented constants and the documented-but-disabled children control; unset optional args are expected. Change the selects to verify rank changes without changing typography and that switching variants changes the band. A build/HTML smoke or docgen pass is not browser evidence. Do not capture or adopt expected-design images under this plan.

**Out of scope:** Quorb edits or migration, release/version changes, expected-design capture or adoption (VIS-01/VIS-02 stay Pending), post-release AC-10, issue edits or publication, changes to ModuleCard's public API/markup or other consumers, legacy/canvas styling, new dependencies or tokens, stylesheet, `tone`/overlay, status, icon, actions, footer, collapsibility, `asChild`, `ref`, and any new interaction.

**Stop here:** Ask the owner to approve or return this implementation plan. D1–D4 are resolved; there is no separate naming decision to reopen. Do not execute from this proposal.
