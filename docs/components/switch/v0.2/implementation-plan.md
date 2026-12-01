# Switch v0.2 — implementation plan for size presets

- **Status:** Approved 2026-12-01 (owner, in session: "si"). The 3.2px end-clearance note in the Switch spec table is informative; the utility classes are normative.
- **Contract authority:** [Approved Switch v0.2 size amendment](size-amendment.md), `contentSHA256: cb68e783173872009acccb1b1be20dab6f96f847ed7dde2397bed1f274462f9c`. Verified from the unique `## 1. Purpose and scope` line through EOF, including the final LF. The digest identifies the payload, not the approval.
- **Approval and recovery:** The amendment records the owner's 2026-12-01 approval ("si") of D3–D4: the three-size union and the `w-11` large track. It supersedes v0.1 D5 (no size axis), not D7 (host-owned touch target). Canonical issue [#72](https://github.com/egdev6/egdev-design-system/issues/72); consumer request [#669](https://github.com/egdev6/egdev-design-system/issues/669); latest published amendment comment Pending. Plan approval is separate.
- **Visual authority:** VIS-01 (`Sizes`) remains Pending. The [v0.1 specimen record](../v0.1/implementation.md#spec-identity) predates the #218 rescale; the current unmodified v0.1 render is the compatibility baseline, not a new reference image. Visual conformity: **Not evaluated**.
- **Preparation baseline:** `feat/quorb-settings-controls` at `a2af93f2695714a9447e531aca2da03784fa0a2e`, with the two approved amendments uncommitted. No implementation, tests, generators, builds, browser checks or packed installs ran. All implementation checks are Pending.

## 1. Scope and gates

Add a geometry variant to the existing `@egdev/ui` Switch atom, not a separate control or a Field layout. A consumer CSS override would reach protected track/thumb internals, and Field's `choice-trailing` layout cannot replace a standalone header control. The `eg-switch` root and thumb remain `@radix-ui/react-switch` Root and Thumb. Keep the approved Material well, checked gradient/halo, invalid border, visible focus, disabled treatment and reduced-motion behavior. Radix retains state, name/role/ARIA semantics, keyboard, native form input and single tab stop; the forwarded ref still targets the button. The consumer provides an accessible name and owns the 44px touch target at every size, including `lg`.

**Unit 2** — proposed commit `feat(switch): add size presets`, after [Unit 1: Field v0.5](../../field/v0.5/implementation-plan.md) is verified. Estimate **300–400 authored changed lines**: runtime and barrel 45–65, DOM tests and story 90–115, docgen/Controls/CSS fixtures 40–60, package fixtures 70–95, registry/catalog/artifact tests and changelogs 55–65. Count generated diffs separately. No runtime dependency on Field v0.5 tokens; the sequence keeps shared fixtures and projections independently verifiable. Seek a revised budget rather than dropping checks if needed.

**Risk:** Item 3 — the additive `SwitchProps['size']` union and type export change the public contract, and the shared `switchVariants` / `switchThumbVariants` paths serve every existing Switch. Freeze the unmodified `md` token sets and geometry (AC-01); independently verify defaults, static CSS, generated API metadata and React 18/19 consumers. No existing option or value is removed.

Stop for owner approval of this plan. The table proposes future edit surfaces; it does not authorize implementation, generated/build output, browser/server access, isolated packed installs, staging or publication.

## 2. Proposed future edit surfaces

| Step | Path | Bounded purpose |
| --- | --- | --- |
| 1 — RED / baseline | `packages/ui/src/atoms/switch/Switch.test.tsx` | Pin the unmodified track/thumb geometry and state recipe token sets. Add size-specific expected geometry tokens, invalid-value fallback, no forwarded `size`, parameterized behavior and existing style invariants (AC-01–AC-04). Assert `SwitchProps['size']` and `SwitchSize` through the public package barrel (AC-06); remove `size` only from the old absence assertion, retaining all other excluded props. |
| 1 — RED / baseline | `packages/ui/src/molecules/field/Field.test.tsx` | Add one AC-05 composition case for `lg` in `choice-trailing`. Preserve Unit 1's unscoped pin and all existing Field cases; no Field runtime edits. |
| 1 — RED / baseline | `packages/ui/src/lib/storybook-docgen.test.ts`, `packages/ui/src/lib/storybook-controls.test.ts` | Extend the existing Switch own-prop, hook default and native boundary fixtures with optional enum `size`, documented default `md`, its real select widget and zero diagnostics. Assert the real `Sizes` story and unchanged default args. Existing `.storybook/main.ts` native allowlist and the registered enhancer stay unchanged. |
| 1 — RED / baseline | `packages/ui/src/lib/storybook-css.test.ts` | Extend the existing #432 Switch compilation assertion using the SectionPanel/NavList in-memory preview build pattern: assert actual width, height, thumb size, logical inset and signed checked travel for the three sizes; keep focus/invalid/reduced-motion coverage. `packages/ui/src/styles/compiled.css` already scans Switch `types.ts`; `.storybook/preview.css` already scans the stories. |
| 2 — GREEN | `packages/ui/src/atoms/switch/types.ts` | Add `export type SwitchSize = 'sm' \| 'md' \| 'lg'` and `size?: SwitchSize`. English JSDoc: bare `@default md`, `@control select`, invalid falls back to `md`, and the host owns a 44px target. Move only size-dependent geometry into static CVA `size` variants on track and thumb with `defaultVariants.size = 'md'` on both. |
| 2 — GREEN | `packages/ui/src/atoms/switch/useSwitch.ts` | Destructure the documented `size = 'md'`, normalize once to the closed preset set and pass it to both recipes. Consume `size` rather than spreading it to Radix; exclude it from the root-prop return type. Compose each part with `cn()`, with placement-only `className` last on the root and no consumer thumb classes. Keep all other defaults and forwarding unchanged. |
| 2 — GREEN | `packages/ui/src/atoms/switch/index.ts`; `packages/ui/src/index.ts` (verify only) | Add named type export `SwitchSize` alongside `SwitchProps` at the component barrel. The existing `export * from './atoms/switch'` already exposes that type from `@egdev/ui`; no root-barrel, manifest, runtime inventory or subpath change. Keep the recipes, hook and `SwitchNativeProps` off the package root. |
| 3 — example | `packages/ui/src/atoms/switch/Switch.stories.tsx` | Add `Atoms/Switch` → `Sizes`: visibly and accessibly named `sm`, `md`, `lg` examples, both on/off and representative invalid/focus cases at the extremes. Use the same story with inherited `dir` for the LTR/RTL browser matrix. Correct the stale 36×20 meta text and explain the host's touch target; leave `Default` without a `size` arg. Use English JSDoc and typed autodocs; no manual `argTypes`, `play` or renderer adapter. |
| 4 — distribution | `scripts/package-exports.test.mjs` | Add only `SwitchSize` to the built declaration inventories. Preserve the runtime inventory and `forwardRef`; use public SSR assertions for the stated geometry tokens and no leaking `size` attribute. Where a v0.1 SSR assertion assumes token order, assert the same tokens and markup without relying on class-string order. Extend the built `styles.css` Switch utility checks to cover both new presets and signed RTL travel. |
| 4 — distribution | `scripts/package-consumption.test.mjs` | Import `SwitchSize` from `@egdev/ui` in the strict fixture, add a typed sized sample outside `App`, and replace the old `size: 'sm'` negative with an unsupported preset. Run installed SSR/CSR on React 18.3.1 and 19.3.0; check a sized Switch's role/name, classes, value/ref and toggle, preserving default samples. Put the sized sample and one `lg` Field row in the existing native Vite fixture; extend `assertSwitchCSS` for shipped/native and Tailwind CSS, with no compiler in the native case. |
| 4 — projections | `skills/_shared/prop-naming.json`, `scripts/prop-naming.test.mjs` → `docs/prop-naming.md` | Add the Switch `preset-dimensions` usage and refresh `checked-change` evidence (§4); extend the existing post-receipt usage list and pin the new binding without weakening prior checks. |
| 4 — projections | `scripts/catalog_data.py` → `docs/CATALOGO.md`, `docs/catalog.json` | Update the existing Switch row's notes, not the catalog schema. There is no props column, but the notes say no size axis and give stale geometry. Replace those facts with the optional presets and current default, link v0.2/#669 and preserve the atom, Radix and legacy boundaries. Generate both catalogs; never edit generated rows by hand. |
| 4 — projections | `scripts/design-system-artifact.test.mjs` → `packages/system/design-system.json`, `packages/system/system.md`, `packages/mcp/README.md` | Pin the optional `size` prop/default, the static track/thumb recipes and the existing convention usage as projected by the current generator. Regenerate catalog-fed JSON, the Markdown reference and MCP example digests; no generator/schema expansion, named recipe exports or MCP runtime change. |
| 4 — documentation | `packages/ui/CHANGELOG.md`, `packages/system/CHANGELOG.md` | Add English Unreleased entries citing `(#669)`: UI documents the optional presets, additive type and unchanged `md` default; system documents the Switch prop, recipe and catalog/reference changes. No token changelog or version bump. |

The six existing roles remain: `packages/ui/src/atoms/switch/types.ts`, `packages/ui/src/atoms/switch/useSwitch.ts`, `packages/ui/src/atoms/switch/Switch.tsx` (Radix JSX/ref, unchanged), `packages/ui/src/atoms/switch/Switch.test.tsx`, `packages/ui/src/atoms/switch/Switch.stories.tsx`, and `packages/ui/src/atoms/switch/index.ts`. **No stylesheet.** Leave `packages/ui/src/styles/legacy/bundle.css` and its `.eg-check--switch` rules unchanged; no migration of canvas consumers.

## 3. Proposed recipe and invariants

| Size | Track (border-box) | Thumb | Start inset | Checked travel |
| --- | --- | --- | --- | --- |
| `sm` | `w-7 h-4` = 22.4 × 12.8px | `size-2.5` = 8px | `start-0.5` = 1.6px | `translate-x-3` = 9.6px |
| `md` (default) | `w-9 h-5` = 28.8 × 16px | `size-3.5` = 11.2px | `start-0.5` = 1.6px | `translate-x-4` = 12.8px |
| `lg` | `w-11 h-6` = 35.2 × 19.2px | `size-4.5` = 14.4px | `start-0.5` = 1.6px | `translate-x-5` = 16px |

- Use the existing 3.2px spacing scale and keep `top-0.5`, logical `start-0.5` and the border-box/padding reset. Apply positive `data-[state=checked]:translate-x-*` and corresponding static `rtl:data-[state=checked]:-translate-x-*` classes for #432, with no unchecked translation. The table leaves a nominal 3.2px end clearance at each size. Keep the current border and inspect rendered offsets as described in §6; do not introduce inline dimensions, tokens, dynamic class strings or a stylesheet.
- Omitted `size`, explicit `md` and invalid untyped values resolve to the original `md` recipe. Only the two other exact strings opt in. Keep `eg-switch`, the DOM/ref, the default checked/form values and state selectors. Keep the current semantic well, `--gradient-state-selected` and `--shadow-state-selected` checked paint, `bg-on-selected` thumb, and `--shadow-focus` winning even when checked. Preserve invalid border/tint, disabled opacity and motion suppression. No size is reflected into ARIA or forwarded to the button.
- The `lg` track's 19.2px height fits the existing `min-h-9` (28.8px) Field row, whose trailing column is `auto`. Label remains the activation target in Field; do not adjust its geometry or pass classes to the thumb.

## 4. Prop-naming usage evidence

Reuse approved `preset-dimensions` (`size`), precedent Toggle/IconButton/Button, in the [registry](../../../../skills/_shared/prop-naming.json) and its [generated view](../../../prop-naming.md). No alias, exception, numeric size or shared enum is needed. After reviewing the implemented public symbol, append a `status: existing` Switch usage, type `SwitchSize ('sm' | 'md' | 'lg'; default md)`, `source.path: packages/ui/src/atoms/switch/types.ts`, `source.symbol: SwitchProps`, `source.revision: sha256:<post-edit whole-file digest>`.

Refresh the existing `checked-change` usage revision from that same file even though its API is unchanged. Add only the new `preset-dimensions` / `packages/ui/src/atoms/switch/types.ts#SwitchProps` pair to `postReceiptUsages` in `scripts/prop-naming.test.mjs`. Do not change convention text, approvals/hashes, aliases, exceptions or historical receipts. `pnpm props:docs`, `pnpm props:check` and `pnpm test:props` verify the resulting projection and freshness; they do not grant approval.

## 5. Test-first and verification matrix

1. **RED and baseline:** Render the unmodified public default in both states/directions; factor track/thumb class-token sets into explicit expectations before touching CVA. Test invariants as token sets, not full class strings, and record computed `md` geometry on the pre-change build when browser access is authorized. The default pin should pass on baseline; confirm it catches a missing `md` token on an approved scratch-only negative control. Add new size behavior/class, Field composition and metadata tests before code; observe intended preset/metadata failures with the existing component, not a missing module. Run typecheck separately for the expected absent type/prop boundary.
2. **GREEN / PRESERVE:** Implement only the public type and shared recipe/selection change; rerun focused cases and typecheck. Keep the old v0.1 cases and the default Field/Table uses unchanged. Complete story, built CSS, metadata, generated projections and packed checks. Compare with the saved pre-change `md` public render; the permanent test reads neither Git history nor a fixed commit. Refactor only while parity holds.

| ID | Planned evidence |
| --- | --- |
| AC-01 | For omitted and explicit `md`, exact baseline track/thumb token sets, equivalent computed geometry and unchanged `cn()` root placement merge. Invalid untyped input falls back to the same sets, with no `size` DOM attr. Check both states and directions. |
| AC-02 | In a real browser, verify the `sm`/`lg` table in both Radix states, LTR/RTL: track and thumb dimensions, inset and signed travel, settled positions and logical mirroring. Confirm emitted CSS from scanned static CVA, not just DOM class names. |
| AC-03 | `userEvent` for each preset: click, Space and Enter toggle and report the next boolean exactly once; a named form carries its value only when on. Disabled stays off or on as supplied, has no callback and is skipped by Tab. Preserve the existing controlled, ref and reset tests. |
| AC-04 | At both extremes, check focus wins even when checked, the invalid border/tint follows checked/unchecked precedence, checked paint/thumb color is unchanged, and reduced motion suppresses transitions. Use token/ARIA assertions plus computed paint, focus and `Sizes` evidence. |
| AC-05 | Public Field row test: accessible name/description, unchanged text-first placement and auto trailing column, actual `lg` classes on the control and a label click toggling exactly once. Confirm no overlap or resizing in a narrow built fixture; this is not delayed until Quorb adoption. |
| AC-06 | `expectTypeOf<SwitchProps['size']>` equals `SwitchSize \| undefined` with the exact three-member union. Real AST/parser and registered Controls show only the extracted `sm`, `md`, `lg` strings in extraction order, optional and default `md`, with no changed native/default rows or owned diagnostics. Inspect the live select and apply it in the actual Storybook UI. |
| AC-07 | `Sizes` documents all presets and named examples; no new default args or stylesheet. VIS-01 capture is a later gate. |
| AC-08 | Strict packed imports, type negative, SSR/CSR-sized Switch and shipped styles on both React majors (native browser fixture has no Tailwind compiler). Default consumers continue to work; skipped browser or packed setup is not observed compatibility. |

### Planned commands from the repository root

Run one at a time after the relevant authorization. Start with the focused tests/typecheck in RED and GREEN (Vitest transpilation alone does not assert types). Compile tokens before the preview CSS test, then verify actual shipped CSS after the build. Record exit codes, test counts and failures. Recheck JSON and Markdown freshness after `pnpm build` before refreshing MCP examples; retain the 768 KiB artifact budget.

```sh
pnpm exec vitest run packages/ui/src/atoms/switch/Switch.test.tsx packages/ui/src/molecules/field/Field.test.tsx --maxWorkers=2 --no-cache --configLoader runner
pnpm typecheck
pnpm tokens
pnpm exec vitest run packages/ui/src/lib/storybook-docgen.test.ts packages/ui/src/lib/storybook-controls.test.ts packages/ui/src/lib/storybook-css.test.ts --maxWorkers=2 --no-cache --configLoader runner
sha256sum packages/ui/src/atoms/switch/types.ts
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
pnpm test:package-consumption
pnpm mcp:readme
node scripts/mcp-readme-examples.mjs --check
pnpm test:mcp
pnpm storybook-build
```

The packed harness installs into a fresh temp fixture/store for React 18.3.1 and 19.3.0. Authorize the install and any required network access explicitly; if only offline execution is authorized, use `EGDEV_CONSUMER_OFFLINE=1 pnpm test:package-consumption` and report missing inputs rather than falling back online. Do not treat jsdom or a stylesheet inventory as browser geometry.

## 6. Browser and exclusions

Use authorized local Storybook (`pnpm storybook`, `127.0.0.1:6006`), following the SectionPanel/NavList separation of discovery, compiled CSS and real-browser checks. Start with `atoms-switch--sizes` and `--default` at 1280 × 900 CSS px, DPR 1, Grafito, 100% zoom. Record browser/version, source, theme, actual fonts and preferences. Compare real `getComputedStyle` values and bounding rectangles after transitions settle, including emulated reduced motion. In each direction compare both states using the CSS inset and signed `translate`; allow only engine subpixel rounding. Compare rendered end clearances with unchanged `md` in the same border state. The table's nominal clearance arithmetic excludes the border's effect on absolute positioning; record actual edge-to-edge gaps separately. If an exact 3.2px edge-to-edge gap is intended instead, obtain clarification rather than changing `md`, the border or the approved utilities to force it.

Confirm keyboard focus and the invalid/checked paint samples, then exercise the live `size` select on `Default`: an initially unset Control is valid with the Docs default `md`; selecting each value updates geometry. Use the NavList-style `withBuiltDocs` / `withPilotBrowser` probe in `scripts/package-consumption.test.mjs` for a named sized Switch and `lg` Field composition in the native fixture. Browser results do not approve expected-design captures, establish AT behavior or demonstrate Quorb migration.

**Out of scope:** Quorb edits/migration, release/version changes, the post-release AC-02 consumer recheck on Quorb's installed Settings header, VIS-01 capture/adoption, new tokens/dependencies/stylesheet, changes to any approved spec, touch-target or interaction ownership, new label/variant APIs, legacy/canvas styling, issue edits or publication.

**Stop here:** Ask the owner to approve or return this implementation plan. D3–D4 are resolved and require no new naming convention. Do not execute from this proposal.
