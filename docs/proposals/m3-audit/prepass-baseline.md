# M3 audit pre-pass baseline

- **Source commit:** `df2c98dec22b77523113200742297ef0fe45a20d` (`docs/m3-audit-plan`, with the Wave 0 tooling in the worktree)
- **Scan date (UTC):** 2026-12-05
- **Command:** `pnpm audit:prepass` from the workspace root (exit 0)

The resolved inventory matches the [pinned plan](plan.md#inventory): 105 units and 170 public React exports/parts. This is a snapshot of source observations, not a component audit or a compliance verdict.

## Summary

105 units, 170 public React exports/parts, 127 findings: 5 mismatch, 122 candidate.
89 observations matched a scoped exception (see JSON for scope and reasons).

| Rule | Mismatch | Candidate |
| --- | ---: | ---: |
| artifact-export | 0 | 0 |
| cn-composition | 0 | 0 |
| css-empty | 0 | 0 |
| css-important | 0 | 0 |
| css-layer | 0 | 0 |
| css-parse | 0 | 0 |
| css-role | 0 | 3 |
| cva-location | 0 | 0 |
| cva-source | 0 | 1 |
| dynamic-class | 0 | 0 |
| extra-file | 0 | 22 |
| file-role | 0 | 0 |
| id-selector | 0 | 0 |
| inline-style | 0 | 3 |
| prop-control | 0 | 5 |
| public-export | 0 | 1 |
| radix-import | 5 | 0 |
| raw-color | 0 | 0 |
| raw-font | 0 | 0 |
| raw-spacing | 0 | 0 |
| raw-z-index | 0 | 0 |
| stable-root | 0 | 0 |
| state-mirror | 0 | 87 |
| story-coverage | 0 | 0 |
| ts-any | 0 | 0 |
| ts-interface | 0 | 0 |

| Level | Units | Parts | Mismatch | Candidate |
| --- | ---: | ---: | ---: | ---: |
| primitives | 12 | 16 | 5 | 1 |
| atoms | 34 | 34 | 0 | 46 |
| molecules | 40 | 79 | 0 | 43 |
| organisms | 16 | 38 | 0 | 31 |
| templates | 3 | 3 | 0 | 1 |

## Top signals and calibration

| Rule | Findings | Triage |
| --- | ---: | --- |
| `state-mirror` | 87 candidates | 81 linked to the shared legacy bundle. Keep those selectors until parity and migration approval are confirmed. Review the other class names in context; an `.is-*` prefix alone does not establish a state mirror. |
| `extra-file` | 22 candidates | Includes supplemental tests and private modules, not 22 confirmed violations. For example, `gauge-model.ts` has a documented private role; reconcile each candidate with its own spec and plan. |
| `radix-import` | 5 mismatches | Grid, Stack, Cluster, Surface and Text use named Radix Slot imports. The mismatch is import syntax, not a runtime, accessibility or parity verdict. |
| `prop-control` | 5 candidates | These exported props have no supported source tag. Inspect whether each property is owned and exposed by the real docgen pipeline before making a change. |
| `cva-source` | 1 candidate | WebSection's CVA file is not matched by a production `@source` registration. Check actual production CSS before judging impact. |

The initial run missed Surface (a local alias over `forwardRef`) and flagged Table's generic story meta as uncovered. The scanner now resolves those forms, shorthand subcomponents, per-part CVA recipe records and root class evidence carried by hooks and JSX spreads. No per-component waivers were added for those forms. Slot and Slottable remain in inventory as upstream re-exports; they still get story checks, without expecting invented implementations.

The [exception data](../../../scripts/m3-audit-prepass.exceptions.json) accounted for 89 observations: 81 stayed visible as legacy review candidates; eight exact signals were omitted for approved diameter/zone/swatch inputs and Gauge's stylesheet role. Other geometry inputs and stylesheet roles (including GaugeGroup's) still show up as candidates rather than inheriting those allowances. Matching a snippet does not prove its validation, consumers or rendered placement.

The pre-pass uses parsed source and existing metadata. It does not evaluate live Storybook controls, emitted or packed CSS, selector specificity in the cascade, spec approvals/hashes, visuals or accessibility. Zero source flags on a unit do not imply M3 compliance.

## Findings by unit

### AspectRatio (primitives)

No source flags.

### Divider (primitives)

No source flags.

### Grid (primitives)

- mismatch **radix-import** `packages/ui/src/primitives/grid/Grid.tsx:1` — Use an individual Radix namespace import instead of this @radix-ui/react-slot import.

### Label (primitives)

No source flags.

### Portal (primitives)

No source flags.

### Prose (primitives)

No source flags.

### Skeleton (primitives)

No source flags.

### Slot (primitives)

No source flags.

### Stack (primitives)

- mismatch **radix-import** `packages/ui/src/primitives/stack/Cluster.tsx:1` — Use an individual Radix namespace import instead of this @radix-ui/react-slot import.
- mismatch **radix-import** `packages/ui/src/primitives/stack/Stack.tsx:1` — Use an individual Radix namespace import instead of this @radix-ui/react-slot import.

### Surface (primitives)

- candidate **extra-file** `packages/ui/src/primitives/surface/Surface.css.test.ts:1` — Not one of the expected unit or public-part file roles; verify explicit spec approval.
- mismatch **radix-import** `packages/ui/src/primitives/surface/Surface.tsx:1` — Use an individual Radix namespace import instead of this @radix-ui/react-slot import.

### Text (primitives)

- mismatch **radix-import** `packages/ui/src/primitives/text/Text.tsx:1` — Use an individual Radix namespace import instead of this @radix-ui/react-slot import.

### VisuallyHidden (primitives)

No source flags.

### AppIcon (atoms)

No source flags.

### Avatar (atoms)

- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:1319` — Legacy selector uses .is-paused. Preserve the compatibility selector until parity and migration approval are confirmed.

### Badge (atoms)

No source flags.

### Button (atoms)

- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:39` — Legacy selector uses .is-hover. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:41` — Legacy selector uses .is-hover. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:43` — Legacy selector uses .is-hover. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:45` — Legacy selector uses .is-hover. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:47` — Legacy selector uses .is-pressed. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:48` — Legacy selector uses .is-pressed. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:49` — Legacy selector uses .is-pressed. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:50` — Legacy selector uses .is-hover. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:90` — Legacy selector uses .is-hover. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:1787` — Legacy selector uses .is-pressed. Preserve the compatibility selector until parity and migration approval are confirmed.

### Checkbox (atoms)

No source flags.

### Chip (atoms)

- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:130` — Legacy selector uses .is-hover. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:131` — Legacy selector uses .is-active. Preserve the compatibility selector until parity and migration approval are confirmed.

### Countdown (atoms)

No source flags.

### Dropzone (atoms)

- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:1471` — Legacy selector uses .is-over. Preserve the compatibility selector until parity and migration approval are confirmed.

### Embed (atoms)

No source flags.

### FieldMessage (atoms)

No source flags.

### Gauge (atoms)

- candidate **extra-file** `packages/ui/src/atoms/gauge/gauge-model.ts:1` — Not one of the expected unit or public-part file roles; verify explicit spec approval.
- candidate **inline-style** `packages/ui/src/atoms/gauge/useGauge.ts:65` — Inline custom property --eg-gauge-value; verify its bounded geometry or appearance role.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:1714` — Legacy selector uses .is-warning. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:1715` — Legacy selector uses .is-over. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:1716` — Legacy selector uses .is-muted. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:1717` — Legacy selector uses .is-hover. Preserve the compatibility selector until parity and migration approval are confirmed.

### Icon (atoms)

- candidate **extra-file** `packages/ui/src/atoms/icon/icon-paths.ts:1` — Not one of the expected unit or public-part file roles; verify explicit spec approval.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:74` — Legacy selector uses .is-hover. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:90` — Legacy selector uses .is-hover. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:337` — Legacy selector uses .is-hover. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:462` — Legacy selector uses .is-hover. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:621` — Legacy selector uses .is-up. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:623` — Legacy selector uses .is-up. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:627` — Legacy selector uses .is-up. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:1165` — Legacy selector uses .is-approved. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:1167` — Legacy selector uses .is-denied. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:1169` — Legacy selector uses .is-expired. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:1283` — Legacy selector uses .is-active. Preserve the compatibility selector until parity and migration approval are confirmed.

### IconButton (atoms)

- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:66` — Legacy selector uses .is-hover. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:73` — Legacy selector uses .is-hover. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:74` — Legacy selector uses .is-hover. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:75` — Legacy selector uses .is-pressed. Preserve the compatibility selector until parity and migration approval are confirmed.

### Indicator (atoms)

No source flags.

### Input (atoms)

No source flags.

### Kbd (atoms)

No source flags.

### Link (atoms)

- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:89` — Legacy selector uses .is-hover. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:90` — Legacy selector uses .is-hover. Preserve the compatibility selector until parity and migration approval are confirmed.

### Logo (atoms)

- candidate **extra-file** `packages/ui/src/atoms/logo/logo-artwork.ts:1` — Not one of the expected unit or public-part file roles; verify explicit spec approval.

### PhotoFrame (atoms)

- candidate **extra-file** `packages/ui/src/atoms/photo-frame/PhotoFrame.css.test.ts:1` — Not one of the expected unit or public-part file roles; verify explicit spec approval.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:416` — Legacy selector uses .is-hover. Preserve the compatibility selector until parity and migration approval are confirmed.

### Pixel (atoms)

- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:189` — Legacy selector uses .is-past. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:190` — Legacy selector uses .is-active. Preserve the compatibility selector until parity and migration approval are confirmed.

### ProgressBar (atoms)

- candidate **inline-style** `packages/ui/src/atoms/progress-bar/useProgressBar.ts:58` — Inline custom property --eg-progress-value; verify its bounded geometry or appearance role.

### PullQuote (atoms)

No source flags.

### RadioGroup (atoms)

No source flags.

### SearchTrigger (atoms)

- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:246` — Legacy selector uses .is-hover. Preserve the compatibility selector until parity and migration approval are confirmed.

### Select (atoms)

No source flags.

### Slider (atoms)

No source flags.

### Spinner (atoms)

No source flags.

### Stat (atoms)

No source flags.

### StatusDot (atoms)

- candidate **css-role** `packages/ui/src/atoms/status-dot/status-dot.css:1` — Verify this stylesheet has a named, approved role that utilities cannot express.

### StepMeter (atoms)

No source flags.

### Switch (atoms)

No source flags.

### Textarea (atoms)

No source flags.

### Toggle (atoms)

No source flags.

### Tooltip (atoms)

No source flags.

### AlertDialog (molecules)

- candidate **extra-file** `packages/ui/src/molecules/alert-dialog/AlertDialog.header-layout.test.tsx:1` — Not one of the expected unit or public-part file roles; verify explicit spec approval.
- candidate **extra-file** `packages/ui/src/molecules/alert-dialog/AlertDialog.interactions.test.tsx:1` — Not one of the expected unit or public-part file roles; verify explicit spec approval.

### ArticleFeature (molecules)

- candidate **extra-file** `packages/ui/src/molecules/article-feature/ArticleFeature.css.test.ts:1` — Not one of the expected unit or public-part file roles; verify explicit spec approval.
- candidate **prop-control** `packages/ui/src/molecules/article-feature/types.ts:95` — ArticleFeatureSlottedProps.href has no supported @control metadata (including a reason for false).
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:360` — Legacy selector uses .is-hover. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:367` — Legacy selector uses .is-light. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:368` — Legacy selector uses .is-shade. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:369` — Legacy selector uses .is-hover. Preserve the compatibility selector until parity and migration approval are confirmed.

### AttachmentField (molecules)

No source flags.

### Breadcrumb (molecules)

No source flags.

### ButtonGroup (molecules)

No source flags.

### Carousel (molecules)

- candidate **extra-file** `packages/ui/src/molecules/carousel/Carousel.css.test.ts:1` — Not one of the expected unit or public-part file roles; verify explicit spec approval.

### ChipGroup (molecules)

No source flags.

### Collapsible (molecules)

No source flags.

### ColorSwatchGroup (molecules)

No source flags.

### CommandPalette (molecules)

No source flags.

### CommunityCard (molecules)

No source flags.

### DetailHeader (molecules)

No source flags.

### Dialog (molecules)

- candidate **extra-file** `packages/ui/src/molecules/dialog/Dialog.header-layout.test.tsx:1` — Not one of the expected unit or public-part file roles; verify explicit spec approval.
- candidate **extra-file** `packages/ui/src/molecules/dialog/runtime-accent.test.tsx:1` — Not one of the expected unit or public-part file roles; verify explicit spec approval.

### EmptyState (molecules)

No source flags.

### Field (molecules)

- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:1377` — Legacy selector uses .is-focus. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:1383` — Legacy selector uses .is-over. Preserve the compatibility selector until parity and migration approval are confirmed.

### GaugeGroup (molecules)

- candidate **css-role** `packages/ui/src/molecules/gauge-group/gauge-group.css:1` — Verify this stylesheet has a named, approved role that utilities cannot express.
- candidate **inline-style** `packages/ui/src/molecules/gauge-group/useGaugeGroup.ts:84` — Inline custom property --eg-gauge-value; verify its bounded geometry or appearance role.

### LanguageSwitcher (molecules)

- candidate **extra-file** `packages/ui/src/molecules/language-switcher/LanguageSwitcher.css.test.tsx:1` — Not one of the expected unit or public-part file roles; verify explicit spec approval.

### ListItem (molecules)

- candidate **extra-file** `packages/ui/src/molecules/list-item/PulsoGlass688.css.test.tsx:1` — Not one of the expected unit or public-part file roles; verify explicit spec approval.

### Menu (molecules)

No source flags.

### MeterRow (molecules)

No source flags.

### ModuleCard (molecules)

- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:1214` — Legacy selector uses .is-hover. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:1764` — Legacy selector uses .is-hover. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:1787` — Legacy selector uses .is-hover. Preserve the compatibility selector until parity and migration approval are confirmed.

### NavList (molecules)

No source flags.

### Notice (molecules)

No source flags.

### NowCard (molecules)

- candidate **extra-file** `packages/ui/src/molecules/now-card/PulsoCards.css.test.ts:1` — Not one of the expected unit or public-part file roles; verify explicit spec approval.

### PageHeader (molecules)

No source flags.

### Pagination (molecules)

No source flags.

### Panel (molecules)

No source flags.

### Popover (molecules)

No source flags.

### ProjectCard (molecules)

- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:295` — Legacy selector uses .is-hover. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:302` — Legacy selector uses .is-prompt. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:303` — Legacy selector uses .is-comment. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:307` — Legacy selector uses .is-shade. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:310` — Legacy selector uses .is-hover. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:313` — Legacy selector uses .is-a, .is-hover. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:313` — Legacy selector uses .is-a. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:314` — Legacy selector uses .is-b, .is-hover. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:314` — Legacy selector uses .is-b. Preserve the compatibility selector until parity and migration approval are confirmed.

### SectionHeader (molecules)

No source flags.

### SectionPanel (molecules)

No source flags.

### SelectTile (molecules)

No source flags.

### ShortcutRecorder (molecules)

No source flags.

### SocialLinks (molecules)

No source flags.

### Table (molecules)

No source flags.

### Tabs (molecules)

- candidate **css-role** `packages/ui/src/molecules/tabs/tabs.css:1` — Verify this stylesheet has a named, approved role that utilities cannot express.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:1351` — Legacy selector uses .is-hover. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:1352` — Legacy selector uses .is-active. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:1353` — Legacy selector uses .is-active. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:1360` — Legacy selector uses .is-active. Preserve the compatibility selector until parity and migration approval are confirmed.

### TerminalCard (molecules)

No source flags.

### Timeline (molecules)

- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:1575` — Legacy selector uses .is-new. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:1583` — Legacy selector uses .is-command. Preserve the compatibility selector until parity and migration approval are confirmed.

### TipCard (molecules)

- candidate **extra-file** `packages/ui/src/molecules/tip-card/TipCard.css.test.tsx:1` — Not one of the expected unit or public-part file roles; verify explicit spec approval.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:354` — Legacy selector uses .is-active. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:355` — Legacy selector uses .is-active, .is-hover. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:355` — Legacy selector uses .is-active. Preserve the compatibility selector until parity and migration approval are confirmed.

### Toast (molecules)

- candidate **extra-file** `packages/ui/src/molecules/toast/toastStore.ts:1` — Not one of the expected unit or public-part file roles; verify explicit spec approval.
- candidate **public-export** `packages/ui/src/molecules/toast/useToast.ts:48` — Runtime export useToast is not a React part or a CVA recipe in types.ts; verify its public role.

### BlogGrid (organisms)

No source flags.

### CalendarGrid (organisms)

No source flags.

### ChapterBreak (organisms)

- candidate **prop-control** (ChapterBreak) `packages/ui/src/organisms/chapter-break/types.ts:41` — ChapterBreakProps.id has no supported @control metadata (including a reason for false).

### Closing (organisms)

- candidate **extra-file** `packages/ui/src/organisms/closing/Closing.css.test.ts:1` — Not one of the expected unit or public-part file roles; verify explicit spec approval.
- candidate **prop-control** (Closing) `packages/ui/src/organisms/closing/types.ts:55` — ClosingProps.id has no supported @control metadata (including a reason for false).

### Footer (organisms)

No source flags.

### Hero (organisms)

No source flags.

### LabStage (organisms)

- candidate **prop-control** (LabStage) `packages/ui/src/organisms/lab-stage/types.ts:46` — LabStageProps.id has no supported @control metadata (including a reason for false).
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:766` — Legacy selector uses .is-active. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:767` — Legacy selector uses .is-active. Preserve the compatibility selector until parity and migration approval are confirmed.

### LiveBand (organisms)

- candidate **extra-file** `packages/ui/src/organisms/live-band/LiveBand.css.test.ts:1` — Not one of the expected unit or public-part file roles; verify explicit spec approval.

### NotesBoard (organisms)

No source flags.

### NowStrip (organisms)

No source flags.

### PreviewFrame (organisms)

No source flags.

### SectionNav (organisms)

- candidate **extra-file** `packages/ui/src/organisms/section-nav/SectionNav.css.test.tsx:1` — Not one of the expected unit or public-part file roles; verify explicit spec approval.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:565` — Legacy selector uses .is-away. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:579` — Legacy selector uses .is-open. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:595` — Legacy selector uses .is-hover. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:595` — Legacy selector uses .is-open. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:612` — Legacy selector uses .is-leaving. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:613` — Legacy selector uses .is-entering. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:620` — Legacy selector uses .is-hover. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:621` — Legacy selector uses .is-up. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:623` — Legacy selector uses .is-up. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:627` — Legacy selector uses .is-up. Preserve the compatibility selector until parity and migration approval are confirmed.

### Sidebar (organisms)

No source flags.

### TabBar (organisms)

- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:1282` — Legacy selector uses .is-active. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:1283` — Legacy selector uses .is-active. Preserve the compatibility selector until parity and migration approval are confirmed.

### TopBar (organisms)

- candidate **extra-file** `packages/ui/src/organisms/top-bar/TopBar.css.test.ts:1` — Not one of the expected unit or public-part file roles; verify explicit spec approval.
- candidate **extra-file** `packages/ui/src/organisms/top-bar/stacking-layers-styles.test.ts:1` — Not one of the expected unit or public-part file roles; verify explicit spec approval.
- candidate **prop-control** (TopBar) `packages/ui/src/organisms/top-bar/types.ts:41` — TopBarProps.'data-state' has no supported @control metadata (including a reason for false).
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:499` — Legacy selector uses .is-open. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:499` — Legacy selector uses .is-scrolled. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:514` — Legacy selector uses .is-hover. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:520` — Legacy selector uses .is-active. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:521` — Legacy selector uses .is-active. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:1784` — Legacy selector uses .is-open. Preserve the compatibility selector until parity and migration approval are confirmed.
- candidate **state-mirror** `packages/ui/src/styles/legacy/bundle.css:1784` — Legacy selector uses .is-scrolled. Preserve the compatibility selector until parity and migration approval are confirmed.

### WebSection (organisms)

- candidate **cva-source** `packages/ui/src/organisms/web-section/types.ts:36` — No production @source registration in packages/ui/src/styles/compiled.css covers this CVA.

### AppShell (templates)

No source flags.

### SectionShell (templates)

No source flags.

### WebTemplate (templates)

- candidate **extra-file** `packages/ui/src/templates/web-template/WebTemplate.css.test.ts:1` — Not one of the expected unit or public-part file roles; verify explicit spec approval.
