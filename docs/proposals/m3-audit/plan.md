# Catalog-wide M3 audit plan

**Draft for owner approval.** This is the T1 proposal for [ODD S1–S2](../../../odd/tasks/m3-audit.md), not an audit or a change to any component contract. The inventory is pinned to `df2c98de` (2026-12-05). Start the audit only after the owner approves the plan; this document authorizes neither fixes nor external actions.

## What counts as M3 compliance

M1 aligns the stack and uses individual Radix packages while preserving the public API and legacy CSS. M2 defines the target contract and contribution rules. M3 is **verified adaptation of each public implementation**, including its parts, to those rules and to its own approved spec. Neither export status, an approved spec, green CI, nor an owner's acceptance of an earlier delivery proves M3 compliance. The [stack alignment](../../odd/stack-alignment.md), [shared contract](../../../skills/_shared/component-contract.md), [auditor procedure](../../../skills/components-auditor/SKILL.md), [architecture](../../ARQUITECTURA.md) and [cataloging rules](../../CATALOGACION.md) govern the audit.

| Check | Automatable evidence or pre-pass flag | Manual judgment and evidence |
| --- | --- | --- |
| Scope, level and spec | Resolve the public barrel, sub-barrels, and aliases; compare runtime exports with docs, and verify recorded payload and visual SHA-256 values where recoverable. | Confirm level by responsibility, dependencies and composition (reuse → variant → compose → extract → new), not size or number of parts. Recover the exact spec/version/amendments, scoped owner approval, plan, canonical issue and latest published snapshot before judging individual promises. |
| Six meaningful files | Check for `types.ts`, `useComponentName.ts`, `ComponentName.tsx`, `ComponentName.test.tsx`, `ComponentName.stories.tsx` and `index.ts`; flag empty files, extras and unexpected public exports. | JSX consumes the hook; the hook owns state, refs, handlers, derived ARIA and CVA calls; types own variants and props. Confirm each file is meaningful; internal modules must be named and justified in the approved spec and remain unexported. Confirm exceptions such as pure upstream re-exports; do not make a fake hook or manufacture a root. |
| React, TypeScript and Radix | Typecheck, lint, inspect import syntax and public declarations, and run export and behavior tests. | Enforce named exports, `type` rather than `interface`, no `any` or unjustified suppressions; verify native props and `...rest` reach the intended host without overriding semantics. Use individual `@radix-ui/react-*` namespace imports and the real primitive for keyboard/focus/ARIA where available. Check portalling for floating UI, `asChild` on composed triggers and actual child prop/ref behavior; preserve native semantics where Radix does not apply. Verify supported refs in the client on both React majors, not just types or SSR. |
| CVA, parts and markers | Flag CVA declarations outside `types.ts`, interpolation that a utility scan cannot resolve, missing `cn()`, missing stable roots, `.is-*` mirrors, and ID selectors. Assert marker and merge invariants, not full class strings. | Confirm static variants and per-part `cn()` composition (including clsx/twMerge limits). Keep documented public `eg-*` roots and parts (IconButton is `eg-icon-btn`); do not turn internal markers into API. Use `useId()` for internal accessibility relationships, never for styling. Style Radix/ARIA/own `data-state` with data/aria variants. Verify actual `className` placement/merge limits and any approved `@classNameAllows` metadata. |
| Tokens, Material and layers | Compare candidate appearance utilities/custom properties with the [token source](../../../packages/tokens/src/theme.css); flag raw color, font, spacing, inline appearance and role-layer integers. Prove production CVA utilities are emitted in built CSS. | Check actual theme/register resolution, role-based stacking and portal context; use Surface/`surfaceVariants` or a spec-approved recipe. Verify tonal elevation, light edge and two-layer shadows, wells, overlays with solid/reduced-transparency fallback, pressed states and reduced-motion behavior where applicable. No generic Surface clones, improvised shadows/gradients or unapproved token fallbacks. |
| Stylesheet role and legacy parity | Flag unexpected imports/files, empty CSS, layering, high specificity or `!important`; inspect the build, not only source. | Require a named, meaningful utility-inexpressible role approved in spec and plan, or “No stylesheet”. Keep justified global CSS minimal; approved hand-authored recipes go in `@layer components`. Preserve legacy styles, selectors and consumers until demonstrated parity and explicit migration approval. Check exact exception bounds rather than blanket exemptions. |
| Prop naming and controls metadata | Registry checks validate schema, source-byte evidence and generated view; AST/docgen/enhancer regressions can check metadata by own declaration and union branch. | Look up meaning, canonical name and aliases for new/changed own props; record exact entry IDs, component-specific types, reviewed source hashes and scoped exception reasons/approval. Convention and component approval are separate. Do not migrate existing names, redeclare native props, or infer semantic compliance from registry tooling. Verify English JSDoc, requiredness, actual constant defaults and derived/absence descriptions. |
| Storybook | Reconcile barrel, story metadata, parts and Docs manifest; use real docgen/extraction, central enhancer and native inference checks. | Storybook 10/autodocs, `@storybook/react-vite`, `storybook/actions` for applicable events; correct level and meaningful English stories. No `play`, manual `argTypes` to mask extraction, or JSX adapters. Verify widgets in the browser: `@control` is local, with supported `text`, `number`, `boolean`, `select` and `false`; justified `@control false` retains the row and has a concrete `@controlReason` and story examples. Require zero owned metadata diagnostics; corroborate real Docs defaults without dummy defaults or injected optional args. |
| Tests and accessibility | Run focused hook and public-interface tests for defaults, states, forwarding, roles/names, ARIA, focus, keyboard, disabled behavior and composition where applicable. Compare build and packed-consumer assertions separately. | Review meaningful coverage (not mocks of Radix/a class snapshot). Exercise accessible icon-only names, focus entry/return, keyboard, announcements, disabled behavior, contrast and non-color cues, actual touch hit targets and overlap. Check the 32/40/48px control scale and 44px mobile target where applicable against explicit scoped exceptions. Check `:focus-visible`, including a forced-colors outline when focus relies on a shadow; test motion/transparency preferences and representative browser/assistive-technology paths. |
| Visual and language evidence | Check linked files, capture metadata and hashes; test static text/file rules only where a reliable check exists. | Compare approved VIS IDs in matching scenarios against authorized browser captures; record source, viewport, theme, state, fonts, browser and differences. Follow the [visual guide](../../design/README.md); current pixels never replace approved design. Inspect code, tests, new/updated docs, JSDoc and visible story copy for English; do not translate unrelated legacy material. |

Use the [Radix patterns](../../../skills/component-contributor/references/radix-patterns.md), [Storybook guide](../../../skills/component-contributor/references/stories.md), [testing guide](../../../skills/component-contributor/references/testing.md), [Material recipes](../../MATERIAL.md) and [prop-naming registry](../../../skills/_shared/prop-naming.json) ([generated view](../../prop-naming.md)). Allow `Not applicable` only with a reason (for example a passive piece has no keyboard interaction). Missing inspection, comparable VIS evidence, tooling or a recoverable spec is **Not evaluated**, not a pass. Without a recoverable individual spec, inspect the general contract, but leave the individual and overall verdict Not evaluated.

## Inventory

The [public barrel](../../../packages/ui/src/index.ts) and its re-exports define coverage and grouping. The [generated catalog](../../CATALOGO.md) and [catalog data](../../../scripts/catalog_data.py) cross-check names, levels and spec pointers, not availability or actual Radix imports; their rows also cover retired entries, recipes and proposals. Count one audit unit per source directory, listing every public React component/part in that row. Type exports, CVA recipes and `cn` are not React components. `useToast` is reviewed with `ToastProvider` but is not counted as a React export.

| Level | Audit units | React components/parts | Files | LOC |
| --- | ---: | ---: | ---: | ---: |
| Primitives | 12 | 16 | 78 | 7,887 |
| Atoms | 34 | 34 | 210 | 25,912 |
| Molecules | 40 | 79 | 253 | 54,029 |
| Organisms | 16 | 38 | 102 | 14,670 |
| Templates | 3 | 3 | 19 | 1,438 |
| **Total** | **105** | **170** | **662** | **103,936** |

- **Last source touch:** date and hash from `git log -1 --format='%cs %h' -- <component-directory>`. This includes test and story edits; later shared CSS, tokens, barrel or docs edits can affect a component without moving its date. Size is tracked files and physical lines (including tests, stories, local CSS and internal files) in that directory only, not a change forecast.
- **Spec:** latest located local version or governing amendment. “Ref.” means an implementation/plan/catalog pointer rather than a full local copy. Version alone says nothing about approval; a directional or unpublished record must still be reconciled with its receipt. For example, ProgressBar's [v0.2 approval record](../../../odd/tasks/web-catalog.md) describes a docs-only conversion; v0.1 remains the runtime contract. AppShell's v0.2 folder records recovery of **v0.1**, not a new contract.
- **Evidence:** **None** = no recorded component-contract check located in the scoped sources; **Partial** = a recorded scoped check, implementation/verification report, or browser/delivery receipt, not a current full audit. An unlinked Partial refers to the same file linked in the spec cell. **Audited** = a dated auditor report against the complete applicable checklist that explicitly identifies any gaps; its functional verdict is separate. This search found **104 partial, 1 none, 0 audited**.
- The [historical M3 inventory](../../odd/m3-component-inventory.md) counted candidates and explicitly did not audit them. A case-insensitive audit-history search (`git log --oneline -i --grep=audit -n 30`) on this branch found only the current tracker commit; the local `docs/components/` audit/compliance search found prior verification and implementation records, not a dated catalog-wide audit. The [old handoff plan](../../PLAN.md), [decision log](../../DECISIONES.md) and [website roadmap record](../../../odd/tasks/website-backlog-v2.md) provide context, not audit clearance.

### Primitives

| Component and public parts | Spec or recovery lead | Last source touch | Existing evidence | Files / LOC | Wave / effort |
| --- | --- | --- | --- | ---: | --- |
| `AspectRatio` | [v0.1 ref.](../../components/aspect-ratio/v0.1/implementation-evidence.md) | 2026-10-21 `0ef15fab` | Partial — ratio/semantics checks | 6 / 348 | C / S |
| `Divider` | [v0.1 ref.](../../components/divider/v0.1/implementation.md) | 2026-10-21 `22ffb689` | Partial — implementation checks | 6 / 261 | C / S |
| `Grid`, `GridItem` | [v0.1](../../components/grid/v0.1/spec.md) | 2026-11-27 `adc60a14` | [Partial](../../components/grid/v0.1/implementation-evidence.md) — layout and exports | 6 / 889 | C / M |
| `Label` | [v0.1 ref.](../../components/label/v0.1/implementation-evidence.md) | 2026-10-21 `ac888b9c` | Partial — label association checks | 6 / 313 | A / S |
| `Portal` | [v0.1 ref.](../../components/portal/v0.1/implementation.md) | 2026-10-21 `fe11ee46` | Partial — portal/ref checks | 6 / 180 | A / M |
| `Prose` | [v0.2](../../components/prose/v0.2/spec.md) | 2026-12-04 `48205b0b` | [Partial](../../components/prose/v0.2/implementation-evidence.md) — prose/link styling checks | 6 / 1063 | C / M |
| `Skeleton` | [v0.2 ref.](../../components/skeleton/v0.2/implementation.md) | 2026-11-05 `91f9304e` | Partial — pulse and reduced-motion checks | 6 / 416 | D / S |
| `Slot`, `Slottable` | [#103 ref.; version not recovered](../../../docs/CATALOGO.md) | 2026-10-21 `3da60c49` | None — no dated conformance record found | 3 / 211 | A / S |
| `Cluster`, `Stack` | [v0.1 ref.](../../components/stack/v0.1/implementation-evidence.md) | 2026-10-21 `5bc0ddca` | Partial — layout and no-ref checks | 10 / 673 | C / M |
| `Surface` | [v0.2](../../components/surface/v0.2/spec.md) | 2026-12-04 `4a176dc2` | [Partial](../../components/surface/v0.2/implementation-evidence.md) — paint and overlay fallback checks | 7 / 878 | P / L |
| `Heading`, `Text` | [v0.4](../../components/text/v0.4/spec.md) | 2026-12-04 `48205b0b` | [Partial](../../components/text/v0.4/implementation-evidence.md) — typography/ink checks | 10 / 2458 | A / L |
| `VisuallyHidden` | [v0.1 ref.](../../components/visually-hidden/v0.1/implementation.md) | 2026-10-21 `25ed9057` | Partial — hidden content/ref checks | 6 / 197 | A / S |

### Atoms

| Component and public parts | Spec or recovery lead | Last source touch | Existing evidence | Files / LOC | Wave / effort |
| --- | --- | --- | --- | ---: | --- |
| `AppIcon` | [v0.1](../../components/app-icon/v0.1/spec.md) | 2026-11-17 `8dcb9b39` | [Partial](../../components/app-icon/v0.1/implementation.md) — fallback/name checks | 6 / 408 | B / S |
| `Avatar` | [v0.3 delta](../../components/avatar/v0.3/badge-icon-removal-amendment.md) | 2026-11-01 `11333bae` | [Partial](../../components/avatar/v0.1/implementation.md) — base fallback checks | 6 / 366 | B / M |
| `Badge` | [v0.2](../../components/badge/v0.2/spec.md) | 2026-12-04 `4a176dc2` | [Partial](../../components/badge/v0.2/implementation-evidence.md) — label/variant checks | 6 / 463 | A / S |
| `Button` | [v0.5](../../components/button/v0.5/spec.md) | 2026-12-04 `48205b0b` | [Partial](../../components/button/v0.5/implementation-evidence.md) — hover/press regression checks | 6 / 1378 | A / L |
| `Checkbox` | [v0.1 ref.](../../components/checkbox/v0.1/implementation.md) | 2026-12-04 `48205b0b` | [Partial](../../components/checkbox/v0.1/delivery.md) — delivery checks | 6 / 503 | B / M |
| `Chip` | [v0.4](../../components/chip/v0.4/spec.md) | 2026-12-04 `4a176dc2` | [Partial](../../components/chip/v0.4/implementation-evidence.md) — compact fit checks | 6 / 1695 | C / M |
| `Countdown` | [v0.4](../../components/countdown/v0.4/spec.md) | 2026-12-01 `4cd4b6c9` | [Partial](../../components/countdown/v0.4/implementation-evidence.md) — footer/date checks | 6 / 1358 | C / M |
| `Dropzone` | [v0.1 ref.](../../components/dropzone/v0.1/implementation.md) | 2026-12-04 `48205b0b` | Partial — input and file selection checks | 6 / 570 | B / M |
| `Embed` | [v0.1](../../components/embed/v0.1/spec.md) | 2026-11-27 `e52a5a10` | [Partial](../../components/embed/v0.1/implementation-evidence.md) — fallback/render checks | 6 / 1671 | C / L |
| `FieldMessage` | [v0.3](../../components/field-message/v0.3/spec.md) | 2026-12-04 `c46f373a` | [Partial](../../components/field-message/v0.3/implementation-evidence.md) — rich description checks | 6 / 361 | B / S |
| `Gauge` | [v0.10 effective](../../components/gauge/v0.10/transparent-interior-amendment.md) | 2026-11-01 `2f63c8aa` | [Partial](../../components/gauge/v0.10/verification/report.md) — bounded pilot; see contract below | 8 / 673 | B / M |
| `Icon` | [v0.6](../../components/icon/v0.6/spec.md) | 2026-12-04 `c4909d27` | [Partial](../../components/icon/v0.6/implementation-evidence.md) — glyph/API checks | 7 / 1345 | A / M |
| `IconButton` | [v0.6 delta](../../components/icon-button/v0.6/pulso-outline-amendment.md) | 2026-12-04 `48205b0b` | [Partial](../../components/icon-button/v0.4/implementation-evidence.md) — hit-area/consumer limits | 6 / 876 | P / L |
| `Indicator` | [v0.2](../../components/indicator/v0.2/spec.md) | 2026-11-01 `11333bae` | [Partial](../../components/indicator/v0.2/runtime/index.md) — scoped browser/Storybook record | 6 / 870 | D / M |
| `Input` | [v0.1 + v0.2 loading direction](../../components/input/v0.2/amendment.md) | 2026-12-04 `48205b0b` | [Partial](../../components/input/v0.1/implementation.md) — base control checks | 6 / 843 | B / M |
| `Kbd` | [v0.1 ref.](../../components/kbd/v0.1/implementation.md) | 2026-10-26 `23981352` | Partial — passive markup checks | 6 / 243 | A / S |
| `Link` | [v0.6](../../components/link/v0.6/spec.md) | 2026-12-04 `48205b0b` | [Partial](../../components/link/v0.6/implementation-evidence.md) — variant and focus checks | 6 / 1186 | A / M |
| `Logo` | [v0.2 delta](../../components/logo/v0.2/revision.md) | 2026-12-04 `48205b0b` | Partial — wordmark regression evidence | 7 / 705 | C / M |
| `PhotoFrame` | [v0.7](../../components/photo-frame/v0.7/spec.md) | 2026-12-05 `3cb5d9e3` | [Partial](../../components/photo-frame/v0.7/implementation-evidence.md) — frame/height checks | 7 / 1444 | C / M |
| `Pixel` | [v0.1](../../components/pixel/v0.1/spec.md) | 2026-11-03 `c0e3cbef` | [Partial](../../components/pixel/v0.1/observed/browser-check.md) — Storybook geometry, forced colors and host semantics | 6 / 303 | C / S |
| `ProgressBar` | [v0.1 runtime; v0.2 docs](../../components/progress-bar/v0.2/spec.md) | 2026-11-22 `da0114fb` | [Partial](../../components/progress-bar/v0.1/implementation.md) — base runtime checks | 6 / 592 | C / M |
| `PullQuote` | [v0.2 ref.](../../components/pull-quote/v0.2/implementation.md) | 2026-10-26 `c12b5da7` | Partial — native quote checks | 6 / 572 | C / S |
| `RadioGroup` | [v0.1 ref.](../../components/radio-group/v0.1/implementation.md) | 2026-12-04 `48205b0b` | Partial — selection and keyboard checks | 6 / 880 | B / M |
| `SearchTrigger` | [v0.3](../../components/search-trigger/v0.3/spec.md) | 2026-12-04 `48205b0b` | [Partial](../../components/search-trigger/v0.3/implementation-evidence.md) — appearance/behavior checks | 6 / 702 | A / M |
| `Select` | [v0.1 ref.](../../components/select/v0.1/implementation.md) | 2026-12-05 `3cb5d9e3` | Partial — selection and portal checks | 6 / 825 | B / L |
| `Slider` | [v0.1 ref.](../../components/slider/v0.1/implementation.md) | 2026-12-04 `48205b0b` | Partial — value/keyboard checks | 6 / 783 | B / M |
| `Spinner` | [v0.1 ref.](../../components/spinner/v0.1/implementation.md) | 2026-11-17 `5536a739` | Partial — passivity/motion checks | 6 / 354 | A / S |
| `Stat` | [v0.1 ref.](../../components/stat/v0.1/implementation.md) | 2026-10-26 `82b5a81d` | Partial — readout checks | 6 / 477 | D / S |
| `StatusDot` | [v0.1 ref.](../../components/status-dot/v0.1/implementation.md) | 2026-11-01 `2f63c8aa` | Partial — decorative state/pulse checks | 7 / 367 | D / S |
| `StepMeter` | [v0.1](../../components/step-meter/v0.1/spec.md) | 2026-11-26 `ea26078b` | [Partial](../../components/step-meter/v0.1/implementation-evidence.md) — step semantics/paint | 6 / 786 | C / S |
| `Switch` | [v0.2 delta](../../components/switch/v0.2/size-amendment.md) | 2026-12-04 `48205b0b` | [Partial](../../components/switch/v0.1/implementation.md) — base interaction checks | 6 / 788 | B / M |
| `Textarea` | [v0.1 ref.](../../components/textarea/v0.1/implementation.md) | 2026-12-04 `48205b0b` | Partial — native control checks | 6 / 524 | B / M |
| `Toggle` | [v0.1 ref.](../../components/toggle/v0.1/implementation-evidence.md) | 2026-12-04 `48205b0b` | Partial — pressed/name checks | 6 / 519 | B / M |
| `Tooltip` | [v0.1 ref.](../../components/tooltip/v0.1/implementation.md) | 2026-12-05 `3cb5d9e3` | Partial — portal/keyboard checks | 6 / 482 | A / M |

### Molecules

| Component and public parts | Spec or recovery lead | Last source touch | Existing evidence | Files / LOC | Wave / effort |
| --- | --- | --- | --- | ---: | --- |
| `AlertDialog`, `AlertDialogAction`, `AlertDialogCancel`, `AlertDialogContent`, `AlertDialogTrigger` | [v0.2 delta](../../components/alert-dialog/v0.2/container-and-pending-amendment.md) | 2026-12-05 `3cb5d9e3` | [Partial](../../components/alert-dialog/v0.2/implementation-evidence.md) — pending and scoped modal checks | 8 / 1768 | A / L |
| `ArticleFeature`, `ArticleFeatureCover` | [v0.4](../../components/article-feature/v0.4/spec.md) | 2026-12-04 `4a176dc2` | [Partial](../../components/article-feature/v0.4/implementation-evidence.md) — cover/placement checks | 7 / 1544 | C / M |
| `AttachmentField` | [v0.4 delta](../../components/attachment-field/v0.4/remove-action-hit-area-amendment.md) | 2026-11-23 `4e9fdaa3` | [Partial](../../components/attachment-field/v0.4/implementation-evidence.md) — remove target and interaction | 6 / 1999 | B / L |
| `Breadcrumb` | [v0.1](../../components/breadcrumb/v0.1/spec.md) | 2026-11-27 `e52a5a10` | [Partial](../../components/breadcrumb/v0.1/implementation-evidence.md) — native navigation checks | 6 / 1139 | C / M |
| `ButtonGroup` | [v0.2 delta](../../components/button-group/v0.2/hit-area-amendment.md) | 2026-12-05 `3cb5d9e3` | [Partial](../../components/button-group/v0.2/implementation-evidence.md) — attached target checks | 6 / 450 | A / M |
| `Carousel` | [v0.6](../../components/carousel/v0.6/spec.md) | 2026-12-03 `70a5e0cf` | [Partial](../../components/carousel/v0.6/implementation-evidence.md) — track/current-slide checks | 7 / 2823 | C / L |
| `ChipGroup` | [v0.2 delta](../../components/chip-group/v0.2/underline-amendment.md) | 2026-11-22 `da0114fb` | [Partial](../../components/chip-group/v0.1/implementation.md) — base selection checks | 6 / 854 | B / M |
| `Collapsible`, `CollapsibleContent`, `CollapsibleHeader`, `CollapsibleTrigger` | [v0.6 delta](../../components/collapsible/v0.6/actions-spacing-amendment.md) | 2026-12-04 `48205b0b` | [Partial](../../components/collapsible/v0.6/implementation-evidence.md) — spacing and focus checks | 6 / 1767 | A / L |
| `ColorSwatchGroup` | [v0.3](../../components/color-swatch-group/v0.3/spec.md) | 2026-12-05 `1bf2fb7b` | [Partial](../../components/color-swatch-group/v0.3/implementation-evidence.md) — size/value checks | 6 / 1552 | B / L |
| `CommandPalette` | [v0.1 ref. + native D4](../../components/command-palette/v0.1/implementation-plan.md) | 2026-12-05 `3cb5d9e3` | [Partial](../../../odd/tasks/organisms-build.md) — delivery and native combobox decision | 6 / 622 | A / L |
| `CommunityCard`, `CommunityCardAction`, `CommunityCardMark`, `CommunityCardMarkImage` | [v0.5](../../components/community-card/v0.5/spec.md) | 2026-12-03 `70a5e0cf` | [Partial](../../components/community-card/v0.5/implementation-evidence.md) — Pulso paint/parts checks | 6 / 1682 | C / L |
| `DetailHeader` | [v0.1](../../components/detail-header/v0.1/spec.md) | 2026-11-27 `e52a5a10` | [Partial](../../components/detail-header/v0.1/implementation-evidence.md) — slot/semantics checks | 6 / 1980 | B / M |
| `Dialog`, `DialogClose`, `DialogContent`, `DialogTrigger` | [v0.4 delta](../../components/dialog/v0.4/sheet-layout-amendment.md) | 2026-12-05 `3cb5d9e3` | [Partial](../../components/dialog/v0.4/implementation-evidence.md) — sheet/target checks | 8 / 2484 | A / L |
| `EmptyState` | [v0.1](../../components/empty-state/v0.1/spec.md) | 2026-11-27 `e52a5a10` | [Partial](../../components/empty-state/v0.1/implementation-evidence.md) — empty state and action checks | 6 / 911 | D / M |
| `Field` | [v0.7 + v0.8 compatibility direction](../../components/field/v0.8/spec.md) | 2026-12-04 `c9558804` | [Partial](../../components/field/../shortcut-recorder/v0.1/implementation-evidence.md) — associated control checks; exact v0.8 review pending | 6 / 1536 | B / L |
| `GaugeGroup` | [v0.3](../../components/gauge-group/v0.3/spec.md) | 2026-12-05 `1bf2fb7b` | [Partial](../../components/gauge-group/v0.3/implementation-evidence.md) — ring geometry/density checks | 7 / 985 | B / M |
| `LanguageSwitcher` | [v0.2](../../components/language-switcher/v0.2/spec.md) | 2026-12-04 `4a176dc2` | [Partial](../../components/language-switcher/v0.2/implementation-evidence.md) — locale and layout checks | 7 / 825 | C / M |
| `ListItem`, `ListItemActions`, `ListItemBody`, `ListItemContent`, `ListItemFooter`, `ListItemLeading`, `ListItemMedia`, `ListItemMeta`, `ListItemTitle`, `ListItemTrailing` | [v0.5](../../components/list-item/v0.5/spec.md) | 2026-12-04 `48205b0b` | [Partial](../../components/list-item/v0.5/implementation-evidence.md) — compound row checks | 7 / 2324 | A / L |
| `Menu` | [v0.1 ref.](../../components/menu/v0.1/implementation.md) | 2026-12-05 `3cb5d9e3` | Partial — menu semantics and focus checks | 6 / 1328 | A / L |
| `MeterRow` | [v0.1 ref.](../../components/meter-row/v0.1/implementation.md) | 2026-11-22 `da0114fb` | Partial — label/readout checks | 6 / 605 | B / S |
| `ModuleCard` | [v0.1 ref.](../../components/module-card/v0.1/implementation.md) | 2026-12-01 `a2af93f2` | [Partial](../../../odd/tasks/section-panel.md) — band parity differential | 6 / 1086 | D / M |
| `NavList` | [v0.6](../../components/nav-list/v0.6/spec.md) | 2026-12-04 `c4909d27` | [Partial](../../components/nav-list/v0.6/implementation-evidence.md) — rail geometry/keyboard checks | 6 / 2219 | A / L |
| `Notice` | [v0.3 delta](../../components/notice/v0.3/row-alignment-amendment.md) | 2026-11-22 `da0114fb` | [Partial](../../components/notice/v0.1/implementation.md) — base status/alert checks | 6 / 581 | B / M |
| `NowCard`, `NowCardBody`, `NowCardDetail`, `NowCardFooter` | [v0.6](../../components/now-card/v0.6/spec.md) | 2026-12-03 `70a5e0cf` | [Partial](../../components/now-card/v0.6/implementation-evidence.md) — readout and footer checks | 7 / 1854 | C / L |
| `PageHeader` | [v0.2 delta](../../components/page-header/v0.2/leading-action-amendment.md) | 2026-11-22 `da0114fb` | [Partial](../../components/page-header/v0.2/implementation.md) — leading action checks | 6 / 846 | B / M |
| `Pagination` | [v0.1](../../components/pagination/v0.1/spec.md) | 2026-11-27 `e52a5a10` | [Partial](../../components/pagination/v0.1/implementation-evidence.md) — links/current-page checks | 6 / 1782 | C / M |
| `Panel`, `PanelBody`, `PanelFooter`, `PanelHeader` | [v0.5 delta](../../components/panel/v0.5/fill-amendment.md) | 2026-12-05 `3cb5d9e3` | [Partial](../../components/panel/v0.5/implementation.md) — fill/scroll checks | 6 / 1931 | B / L |
| `Popover`, `PopoverClose`, `PopoverContent`, `PopoverTrigger` | [v0.1 + A1/A2](../../components/popover/v0.1/close-autofocus-amendment.md) | 2026-12-05 `3cb5d9e3` | [Partial](../../components/popover/v0.1/implementation.md) — portal and focus checks | 6 / 959 | A / L |
| `ProjectCard`, `ProjectCardBackdrop`, `ProjectCardCode`, `ProjectCardFooter`, `ProjectCardMark`, `ProjectCardTags` | [v0.5](../../components/project-card/v0.5/spec.md) | 2026-12-03 `70a5e0cf` | [Partial](../../components/project-card/v0.5/implementation-evidence.md) — parts/action layout checks | 6 / 2223 | C / L |
| `SectionHeader` | [v0.2 delta](../../components/section-header/v0.2/multilingual-amendment.md) | 2026-11-27 `e52a5a10` | [Partial](../../components/section-header/v0.2/implementation.md) — multilingual checks | 6 / 861 | B / M |
| `SectionPanel` | [v0.1](../../components/section-panel/v0.1/spec.md) | 2026-12-01 `a2af93f2` | [Partial](../../../odd/tasks/section-panel.md) — delivered and band parity checked | 6 / 377 | B / S |
| `SelectTile` | [v0.3 delta](../../components/select-tile/v0.3/text-only-amendment.md) | 2026-12-04 `48205b0b` | [Partial](../../components/select-tile/v0.3/implementation.md) — text-only/selection checks | 6 / 1340 | B / M |
| `ShortcutRecorder` | [v0.1 direction](../../components/shortcut-recorder/v0.1/spec.md) | 2026-12-04 `c9558804` | [Partial](../../components/shortcut-recorder/v0.1/implementation-evidence.md) — capture and Field integration checks | 6 / 702 | B / L |
| `SocialLinks` | [v0.3 delta](../../components/social-links/v0.3/spacing-amendment.md) | 2026-11-27 `e52a5a10` | [Partial](../../components/social-links/v0.3/implementation-evidence.md) — adjacent target checks | 6 / 666 | A / M |
| `Table` | [v0.1 ref.](../../components/table/v0.1/implementation-plan.md) | 2026-12-05 `3cb5d9e3` | [Partial](../../../odd/tasks/organisms-build.md) — Table delivery/column alignment | 6 / 821 | B / L |
| `Tabs` | [v0.6 delta](../../components/tabs/v0.6/scroll-buttons-hit-area-amendment.md) | 2026-12-04 `48205b0b` | [Partial](../../components/tabs/v0.6/implementation-evidence.md) — tab/scroll target checks | 7 / 2277 | A / L |
| `TerminalCard`, `TerminalCardBar`, `TerminalCardList` | [v0.3](../../components/terminal-card/v0.3/spec.md) | 2026-12-03 `70a5e0cf` | [Partial](../../components/terminal-card/v0.3/implementation-evidence.md) — scoped card paint checks | 6 / 915 | C / M |
| `Timeline` | [v0.1 ref.](../../components/timeline/v0.1/implementation.md) | 2026-11-22 `da0114fb` | Partial — chronology and scroll checks | 6 / 1075 | D / M |
| `TipCard` | [v0.3](../../components/tip-card/v0.3/spec.md) | 2026-12-05 `3cb5d9e3` | [Partial](../../components/tip-card/v0.3/implementation-evidence.md) — scrim/overlap checks | 7 / 1016 | C / M |
| `ToastProvider` | [v0.2 delta](../../components/toast/v0.2/api-visual-proposal.md) | 2026-12-05 `3cb5d9e3` | [Partial](../../components/toast/v0.2/implementation.md) — provider/store checks | 7 / 1320 | A / L |

### Organisms

| Component and public parts | Spec or recovery lead | Last source touch | Existing evidence | Files / LOC | Wave / effort |
| --- | --- | --- | --- | ---: | --- |
| `BlogGrid`, `BlogGridArchive`, `BlogGridFeature`, `BlogGridRow`, `BlogGridRows` | [v0.3](../../components/blog-grid/v0.3/spec.md) | 2026-12-04 `4a176dc2` | [Partial](../../components/blog-grid/v0.3/implementation-evidence.md) — layout/spacing checks | 6 / 653 | C / M |
| `CalendarGrid` | [v0.1 + delta](../../components/calendar-grid/v0.1/collection-items-organism-amendment.md) | 2026-12-04 `48205b0b` | [Partial](../../../odd/tasks/organisms-build.md) — move focus and stacking checks | 6 / 1103 | B / L |
| `ChapterBreak` | [v0.2 delta](../../components/chapter-break/v0.2/amendment.md) | 2026-11-29 `706f15dc` | [Partial](../../../docs/components/hero/v0.2/implementation-evidence.md) — shared scene typography checks | 6 / 556 | C / M |
| `Closing` | [v0.3](../../components/closing/v0.3/spec.md) | 2026-12-03 `70a5e0cf` | [Partial](../../components/closing/v0.3/implementation-evidence.md) — CTA and paint checks | 7 / 887 | C / M |
| `Footer`, `FooterBrand`, `FooterLegal`, `FooterMotto`, `FooterNavigation`, `FooterSocial` | [v0.5](../../components/footer/v0.5/spec.md) | 2026-12-01 `d86fb3a2` | [Partial](../../components/footer/v0.5/implementation-evidence.md) — part spacing and wrap checks | 6 / 1587 | C / L |
| `Hero` | [v0.3](../../components/hero/v0.3/spec.md) | 2026-12-01 `208999c2` | [Partial](../../components/hero/v0.3/implementation-evidence.md) — title geometry checks | 6 / 983 | C / M |
| `LabStage` | [v0.2 delta](../../components/lab-stage/v0.2/amendment.md) | 2026-11-29 `706f15dc` | [Partial](../../../docs/components/hero/v0.2/implementation-evidence.md) — shared scene typography checks | 6 / 622 | C / M |
| `LiveBandField`, `LiveBandList`, `LiveBandRow`, `LiveBandRows`, `LiveBandStreams`, `LiveBandVod` | [v0.3](../../components/live-band/v0.3/spec.md) | 2026-12-03 `8d99694b` | [Partial](../../components/live-band/v0.3/implementation-evidence.md) — VOD layout/focus checks | 8 / 1399 | C / L |
| `NotesBoard`, `NotesBoardList`, `NotesBoardSide` | [v0.2](../../components/notes-board/v0.2/spec.md) | 2026-11-22 `da0114fb` | [Partial](../../../odd/tasks/pulso-visual-corrections.md) — rhythm and browser checks | 6 / 440 | C / M |
| `NowStrip` | [v0.2](../../components/now-strip/v0.2/spec.md) | 2026-11-22 `da0114fb` | [Partial](../../../odd/tasks/pulso-visual-corrections.md) — inset and browser checks | 6 / 360 | C / S |
| `PreviewFrame` | [v0.1 ref. + plan decisions](../../components/preview-frame/v0.1/implementation-plan.md) | 2026-11-23 `dc5900dd` | [Partial](../../../odd/tasks/organisms-build.md) — delivery gates; scoped geometry | 6 / 412 | B / M |
| `SectionNav` | [v0.5](../../components/section-nav/v0.5/spec.md) | 2026-12-05 `3cb5d9e3` | [Partial](../../components/section-nav/v0.5/implementation-evidence.md) — floating dock/focus checks | 7 / 1703 | C / L |
| `Sidebar` | [v0.5](../../components/sidebar/v0.5/spec.md) | 2026-12-04 `c4909d27` | [Partial](../../components/sidebar/v0.5/implementation-evidence.md) — compact rail/toggle checks | 6 / 1025 | A / L |
| `TabBar` | [v0.1 ref.](../../components/tab-bar/v0.1/implementation-plan.md) | 2026-11-01 `3fab7f16` | [Partial](../../../odd/tasks/organisms-build.md) — delivery and AppShell composition | 6 / 334 | A / M |
| `TopBar`, `TopBarBrand`, `TopBarEnd`, `TopBarMobileTrigger`, `TopBarSearchCompact`, `TopBarSearchFull`, `TopBarUserMenu` | [v0.6](../../components/top-bar/v0.6/spec.md) | 2026-12-05 `3cb5d9e3` | [Partial](../../components/top-bar/v0.6/implementation-evidence.md) — mobile navigation/parts checks | 8 / 2387 | C / L |
| `WebSection` | [v0.2 + receipt](../../components/web-section/v0.2/approval.md) | 2026-11-05 `7e8f75a6` | [Partial](../../../odd/tasks/pulso-visual-corrections.md) — neutral slots/browser checks | 6 / 219 | C / S |

### Templates

| Component and public parts | Spec or recovery lead | Last source touch | Existing evidence | Files / LOC | Wave / effort |
| --- | --- | --- | --- | ---: | --- |
| `AppShell` | [v0.1; v0.2 recovery only](../../components/app-shell/v0.2/contract-recovery.md) | 2026-12-04 `c46f373a` | [Partial](../../../odd/tasks/organisms-build.md) — responsive/skip-link checks | 6 / 521 | A / L |
| `SectionShell` | [v0.2](../../components/section-shell/v0.2/spec.md) | 2026-12-01 `cde32065` | [Partial](../../components/section-shell/v0.2/implementation-evidence.md) — register transparency checks | 6 / 532 | C / M |
| `WebTemplate` | [v0.4](../../components/web-template/v0.4/spec.md) | 2026-12-05 `3cb5d9e3` | [Partial](../../components/web-template/v0.4/implementation-evidence.md) — template layout checks | 7 / 385 | C / M |

## Cost and batching

| Effort | Units | Audit and report per unit | Target per worker run and PR |
| --- | ---: | ---: | --- |
| Small (S) | 20 | 1–1.5 hours: bounded API, few variants or passive structure | 3–4 |
| Medium (M) | 52 | 2–3 hours: meaningful interaction/layout, several variants or parts | 2, or 1 plus 1–2 small |
| Large (L) | 33 | 4–6 hours: multi-part, high-consumer-risk or browser/AT matrix | 1 |

**256–384 person-hours** for the component audits, reports and initial triage (32–48 eight-hour days); **272–416 hours** including 8–16 hours each for pre-pass setup and final reconciliation (34–52 days). This is active time, not elapsed calendar time. It excludes remediation, approval waits, consumer releases and recovering missing external evidence. Re-estimate after the two pilot reports. LOC is a review-size signal, not the effort rule: AppShell has a small folder but a large responsive/focus matrix.

One run normally owns one coherent 4–6 hour report batch. Keep a PR near **400 authored changed lines** (additions plus deletions, including reports, code and tests); list generated and binary evidence separately so the full review footprint stays visible. Split along audit units or put remediation in a follow-up when the change would exceed guidance. Do not compress evidence, drop tests or divide an inseparable contract to fit. Reuse shared read-only build evidence only for the same commit, emitters and scenarios. Serialize shared build/output or generator updates; [Nexo's delivery log](../../../odd/tasks/milestones-1-2-delivery.md) documents why separate worktrees alone did not prevent integration conflicts.

## Execution proposal

### 0 — Catalog-wide automated pre-pass

After approval, propose one read-only inventory/diagnostics script (e.g. `scripts/m3-audit-prepass.mjs` using the installed TypeScript parser and existing manifest reconciliation as the reference). Start at the package barrel, not a directory count. Resolve re-exports, enumerate units and public parts, compare tracked file roles and story coverage, and flag syntax-level Radix imports, CVA location, dynamic utility interpolation, state mirrors, missing marker/metadata signals, inline style, token-like literals, ID selectors and unexpected CSS. Cross-check artifact/Storybook exposure and candidate token utility coverage, including build scanning of production sources in [compiled.css](../../../packages/ui/src/styles/compiled.css).

Emit deterministic findings to stdout with unit/part, rule ID, file:line and reason. Distinguish a definite mechanical mismatch from a candidate needing review. Scope exceptions by rule, path, exact spec/version and reason, including pure re-exports and documented CSS/geometry exceptions; do not suppress unknowns globally. Compare output to the pinned inventory and calibrate false positives during the pilot. Do not auto-fix, install tooling, mutate generated files or promote flags into compliance verdicts or a CI gate.

Available checks for later authorized runs (read here, not run for this plan):

| Existing check | What it can and cannot prove |
| --- | --- |
| Scoped `pnpm exec vitest run <focused test paths>`; `pnpm typecheck`; `pnpm lint` and `pnpm test` if authorized | Behavior asserted in the selected tests, syntax and types; jsdom with CSS disabled is not layout, visual or assistive-technology proof. |
| `pnpm props:check` and `pnpm test:props` | Registry schema, receipts, source freshness and generator/test behavior, not API meaning, type matching or human consent. |
| `node --test scripts/storybook-mcp-contract.test.mjs` and focused [docgen](../../../packages/ui/src/lib/storybook-docgen.test.ts)/[Controls](../../../packages/ui/src/lib/storybook-controls.test.ts) tests | Offline export/story/docs reconciliation (including documented exceptions) and exercised AST/docgen/inference cases only. The optional `pnpm test:storybook-mcp` live smoke needs an authorized existing Storybook; its iframe HTML is not browser widget or visual evidence. |
| `pnpm build` then `pnpm test:package-exports`, targeted [CSS tests](../../../packages/ui/src/lib/storybook-css.test.ts), `pnpm test:tokens` as applicable | Fresh artifacts, export graph and CSS/token emission for exercised cases. Check selectors from static CVA in the actual distributed CSS, not classes that only resolve because Storybook scans its stories. |
| `pnpm test:package-consumption` and `pnpm test:package-pilot` as applicable | Isolated tarball fixtures; use React 18.3.1/19.3.0 with SSR/client/ref evidence and built `@egdev/tokens/tokens.css` plus `@egdev/ui/styles.css` **without** a Tailwind compiler. Packing, fixture installs and a browser/server require their own scope; fixture coverage cannot stand in for every component or for comparable visual review. Record offline/cache, browser or access blockers rather than retrying online or counting a skipped check as green. |
| `node scripts/build-artifact.mjs --check`, `pnpm test:artifact`, `pnpm system:check` as applicable | Generated API, parts, naming/placement metadata, system-doc consistency for covered data; not a component audit or a reason to regenerate outputs in an audit-only batch. |

Run focused checks first, then only the authorized broader checks for that batch. Snapshot the exact commands, outputs/counts, commit and relevant limits. Do not assume that historical pilot blockers still occur, or that a historical pass covers the current checkout.

#### Wave 0 status

The [read-only pre-pass](../../../scripts/m3-audit-prepass.mjs) and its [baseline](prepass-baseline.md) implement D2 only. From the workspace root, run `pnpm audit:prepass` for Markdown, `pnpm audit:prepass --unit Gauge` for one unit, or `node scripts/m3-audit-prepass.mjs --json` for machine output without pnpm’s script banner. `--unit` also accepts an exact public part name and selects its whole unit. Findings do not change the exit code or establish compliance; invalid usage exits 2.

Verify runs the fixture tests through the existing `test:artifact` script, not a catalog-wide findings gate. Source-level story metadata, artifact and production `@source` comparisons do not verify live Storybook, compiled CSS, or design parity. The manual pilot, waves A–D and decisions D1 and D3–D8 remain open per [L2](../../../odd/tasks/m3-audit.md#log).

### 1 — Prioritize manual batches by impact

Use documented live-use signals and affected flows before raw file counts. The evidence below is repository history at specific consumer revisions or documented requests, not a current import census or production verification. Do not read other worktrees, consumer source, or live issues without separate authorization.

| Consumer | Local signal and ordering consequence |
| --- | --- |
| egdev-website | [Pulso parity requests](../../../odd/tasks/pulso-consumer-requests.md) identify Carousel/TipCard, NowCard/StepMeter, ProjectCard and Footer; the [website backlog](../../../odd/tasks/website-backlog-v2.md) adds TopBar, SectionNav and the register/layout wave. Audit navigation, scroll and scoped Pulso material before passive scene variants. |
| Quorb | [#676/#677/#682 records](../../../odd/tasks/quorb-requests-676-677-682.md) name Sidebar/NavList/AppShell navigation, GaugeGroup and Field; [#710](../../../odd/tasks/quorb-710.md) names ColorSwatchGroup and GaugeGroup. Review mobile navigation and settings/geometry/accessibility early; keep Gauge unchanged. |
| Nexo | [Adoption I](../../../odd/tasks/nexo-adoption-m1-specs.md), [adoption II](../../../odd/tasks/nexo-adoption-m2-specs.md) and the [fleet guard evidence](../../../odd/tasks/app-side-consumer-flow.md) name Tabs, Button, Icon, Text, SelectTile, Field, Panel, Collapsible and Dialog. Prioritize shared actions, Radix focus and documented composition boundaries. |
| Recado | [Modal requests](../../../odd/tasks/release-ui-0.10.0.md), [compact-note requests](../../../odd/tasks/consumer-request-specs.md) and the [attachment reset record](../../../odd/tasks/attachment-field-reset-key.md) exercise Dialog/AlertDialog, ListItem/Text/IconButton, SocialLinks target spacing and AttachmentField. Verify container portals and real hit-area overlap rather than relying on nominal sizes. |

The [fleet token guard findings](../../../odd/tasks/tooling-702-705.md) are app CSS signals; hits do not diagnose DS components and zero hits do not prove compliance. The [forced-colors sweep](../../../odd/tasks/backlog-553-604-513.md) supplies regression scenarios, not audit verdicts. Where usage is unknown, sort by shared dependencies, accessibility and interaction risk (modal/focus, forms, touch, overlay stacking, then passive layout), and escalate a newly confirmed critical risk without waiting for its wave.

| Order | Scope (inventory wave column) | Units | Nominal audit PRs |
| --- | --- | ---: | ---: |
| 0 | Pre-pass, baseline and report format; no component fixes | — | 1 tooling PR |
| P | Surface then IconButton, one report/run each: measure compiled Material and Radix/native composition with known consumer constraints | 2 | 2 |
| A | Shared actions, focus and navigation: Slot/Portal prerequisites, Button/Link/Text and shared parts, Dialog/AlertDialog and other overlays, Tabs, then Sidebar/NavList/TabBar/AppShell composition. Keep Recado modal checks early within this wave. | 28 | 20 |
| B | Quorb/Nexo/Recado fields, settings and data: Field/FieldMessage and Recorder/AttachmentField, selection and Panel, bounded Gauge evidence then GaugeGroup/ColorSwatchGroup; Table and CalendarGrid as single-unit audits. | 30 | 18–19 |
| C | Website: navigation/landmarks first (TopBar, SectionNav, WebTemplate/SectionShell); then Carousel, compound cards and live content; then remaining scenes, layout and passive parts. Exercise the applicable Pulso and Grafito contracts rather than assuming either is universal. | 38 | 22–23 |
| D | Remaining feedback and data-display units without stronger traced consumer signals; verify shared dependency evidence and reconcile the inventory. | 7 | 3 |
| Closeout | Report links, verdicts, dispositions and stale-scope check | — | 1 catalog/index PR if not done after the pilot |

**65–67 report batches** before remediation, plus pre-pass and index work. These are starting caps, not quotas. Audits of related compositions may reuse evidence and link reports; do not duplicate part counts or move unrelated work into a component PR. At wave boundaries re-resolve the barrel and flag changed contracts/exports for the owner before rebasing coverage.

### 2 — Record verdicts and route findings

Put one report at `docs/components/<directory>/audit-YYYY-MM-DD.md` including all listed parts. Keep a batch index with one row per unit, date, audited commit, verdict and report link. Use the auditor's English report schema:

- **Scope and identity:** exports/parts, source commit, spec/version/digest and scoped approval or Missing, authorized plan and exceptions, excluded areas, VIS IDs/hashes and comparable conditions or gaps.
- **Results:** one row per checklist area, with status and path:line evidence; exact commands/outcomes, what was not run and why, browser/consumer scenarios and limits. Include **Native approval: Not granted by this audit**.
- **Findings and verdict:** expected vs. observed, severity (CRITICAL for a11y/focus/disabled/unsafe types or public API failure; MAJOR for blocking contract violations; MINOR for non-breaking docs/test gaps; SUGGESTION for optional improvements), consumer impact and proposed disposition. **PASS** means no findings and all required evidence; **PASS WITH WARNINGS** means only minor/suggestions; **FAIL** means an open critical/major violation; **Not evaluated** means essential evidence is absent. List confirmed findings even when an essential evidence gap prevents a full verdict.

Report by default, do not fix by default. In a separately authorized batch, co-locate only bounded non-contract fixes (e.g. an English typo, a broken docs link, or a test of already-promised behavior). Keep both the observed finding and its recheck. For changes to API/defaults/refs, public classes or parts, behavior/accessibility, visual/Material recipes, stylesheet roles, tokens, dependencies or legacy parity, stop and hand off the finding with a minimal reproducer, consumer impact and proposed scope, not source changes. Recover or propose a version through the [spec workflow](../../../skills/component-spec-proposer/SKILL.md), obtain exact owner approval, then obtain separate implementation-plan approval. Follow [prop naming](../../../skills/_shared/component-contract.md#prop-naming-registry) and the [issue handoff](../../../skills/component-spec-proposer/references/issue-handoff.md): one canonical component issue, approved later snapshots in authorized comments, no silent body replacement or duplicate issue per version. Coordinate separately with the [consumer request flow](../../distribution/consumer-requests.md) where applicable. GitHub writes, uploads, review lifecycle, releases and upgrades remain with the owner/orchestrator.

## Scope limits and success criteria

- Gauge participates as a **bounded evidence check** against its [effective v0.10 base-plus-amendments contract](../../../skills/_shared/component-contract.md#current-gauge-contract) and separate plan approval: passive meter, validated finite-positive diameter with existing fallback, transparent frame, geometry-only `gauge.css`. Do not reopen those decisions or transfer its exceptions to another component. The pilot's [v0.9 retirement](../../components/gauge/v0.9/verification/report.md) and [v0.10 verification](../../components/gauge/v0.10/verification/report.md) have bounded CSS/browser results, not current full packed-consumer or screen-reader proof.
- Preserve other scoped exceptions as documented: GaugeGroup numeric diameter, PreviewFrame's four validated percentage zone properties and ColorSwatchGroup's validated six-digit opaque swatch patch, not general dynamic classes/inline appearance. Keep stable public selectors, legacy CSS and consumers unchanged until parity has been demonstrated and the owner explicitly approves migration. Do not retarget this work to the retired GaugeDock, HoverCard or ModuleRail, app-owned patterns or extracted [website effects](../../DECISIONES.md#egdeveffects-moves-to-egdev-website-3-december-2026).
- Finish coverage with 105 dated unit reports accounting for all 170 React exports/parts at the baseline, or an owner-reviewed inventory delta. Every essential check is evaluated or has a named evidence gap and an assigned follow-up. Every confirmed finding is rechecked if fixed, linked to a follow-up, or explicitly accepted with scope; no open critical/major finding or unknown essential evidence counts as M3 compliant.
- After the pilot, publish catalog audit **coverage**, date and report link separately from verdict (e.g. Unreviewed / Audited; report may say Fail or Not evaluated). Use the existing [catalog generator](../../../scripts/build_catalog.py), not manual edits of generated Markdown. Preserve the existing generated JSON/artifact contract unless a separately approved consumer-facing schema change is justified.

## Owner decisions

- D1 — Scope: Audit all 105 public `@egdev/ui` units and their 170 React exports/parts; check Gauge only against its effective v0.10 contract.
- D2 — Pre-pass: Add a read-only, advisory scanner using the installed tooling; do not make it an enforcement gate in this initiative.
- D3 — Reports: Keep one dated report per component directory, with all public parts and a separate functional verdict; link them from a batch index.
- D4 — Fix policy: Allow only separately authorized, non-contract-changing fixes inside a batch; route changes to promises through an approved spec and a separately approved implementation plan.
- D5 — Status: Add audit coverage and dated report links to the generated catalog after the pilot; defer system artifact/MCP schema changes.
- D6 — Batch size: One worker and one PR for up to four small, two medium, or one large unit; split when the roughly 400 changed-line guidance would be exceeded.
- D7 — Tracking: Use one GitHub milestone and one coordination issue per batch, opened as each wave is approved; retain canonical component issues for contract changes.
- D8 — Evidence gaps: Record unavailable proof as Not evaluated and assign a follow-up; never turn a gap or a legacy-parity exception into a pass.
