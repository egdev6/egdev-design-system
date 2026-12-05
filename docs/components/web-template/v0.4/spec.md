# Component contract — WebTemplate

- **Version / status:** v0.4 — owner-approved Pulso-only clearance amendment for [#665](https://github.com/egdev6/egdev-design-system/issues/665).
- **Approval / recovery:** [Pulso parity, L10](../../../../odd/tasks/pulso-parity.md#log), 2026-12-02: “Sí, enmienda pulso-only”. This approves the layout rule, not a capture or a new component API. The [v0.2 baseline](../v0.2/spec.md) and its [approval](../v0.2/approval.md), and the [v0.3 host-canvas contract](../v0.3/spec.md) and its [approved plan](../v0.3/implementation-plan.md), remain historical snapshots.
- **Current situation / pending decisions:** The Pulso composition applies fixed-header clearance twice. This amendment changes only the template's additive clearance under Pulso. Browser parity verification is separate.
- **Snapshot identity:** `version: v0.4`; `contentSHA256: 81f7c8619558d9456fb4d546f29fd54d0030bdc5145a5fd94bb275b2409f04dc`; `visualHashes: VIS-01 → Pending`; `approvalReference: odd/tasks/pulso-parity.md, L10 (Pulso-only clearance)`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/341`; `latestPublishedComment: Pending`. #665 is the consumer parity issue, not a new component issue.
- **Hash definition:** SHA-256 of the UTF-8 bytes from `## 1. Purpose and scope` through EOF, with LF line endings and a final newline. This digest identifies the recovered payload; the owner decision did not quote a digest or adopt any visual hashes.

## 1. Purpose and scope

Reuse the exported page template (`packages/ui/src/index.ts`, `packages/ui/src/templates/web-template/index.ts`). It orders supplied regions and owns the main landmark and skip link. The document host still owns canvas paint, the register, content and any effects. Assigning clearance through a new prop, changing TopBar positioning, or removing SectionShell padding would broaden the fix beyond the affected Pulso composition.

**Cause — [Pulso parity, S4/T6a and L9](../../../../odd/tasks/pulso-parity.md#log):** TopBar is fixed (`packages/ui/src/organisms/top-bar/types.ts:93`), its in-flow WebTemplate host reserves `--nav-height` (pre-amendment `packages/ui/src/templates/web-template/types.ts:32`), and viewport SectionShell adds `--nav-height + --space-8` (`packages/ui/src/templates/section-shell/types.ts:48`). The reference has a fixed nav but only the hero's own top padding (`pulso.html:90` and `:572`). Remove the extra host reservation only for the Pulso document register.

## 2. Anatomy and composition

| Part | Responsibility | Native element / Radix primitive | Allowed content |
| --- | --- | --- | --- |
| Root | Transparent page flow | `div.eg-web-template` | Skip row, optional top-bar host, main, supplied footer |
| Skip row/link | Focus this instance's main | Native anchor composed via Button `asChild`; existing AppShell recipes | Localized skip label |
| Top-bar host | Hold the supplied header; reserve a minimum only outside Pulso | `div` only when `topBar` is non-nullish | Fixed TopBar or a supplied in-flow header |
| Main | Main landmark and skip target | `main` with a generated ID and `tabIndex={-1}` | First section and remaining consumer content, without another main |
| Footer | Render the supplied node untouched | No added element | Consumer footer or other supplied node |

No direct Radix primitive, additional public marker or WebTemplate `asChild` API.

## 3. Public API

| Prop | Type | Required | Default or rule | Description |
| --- | --- | --- | --- | --- |
| `topBar` | `ReactNode` | No | Nullish values omit the host; other nodes count as supplied | Consumer-owned header |
| `content` | `ReactNode` | Yes | No default or nonempty-content validation | Content of the owned main |
| `footer` | `ReactNode` | No | Nullish values omit the footer; no wrapper | Consumer-owned footer |
| `messages` | `AppShellMessages` | No | Nullish `skipToContent` uses `Skip to content` | Localized skip text |

**Prop conventions:** No new or renamed props or exceptions. Preserve the [registry](../../../../skills/_shared/prop-naming.json) mappings `page-top-bar-slot` → `topBar`, `tooltip-content` → `content`, `panel-footer` → `footer`, and `localized-messages` → `messages` (including its existing `skipToContent` member), as recorded in [v0.3](../v0.3/spec.md#3-public-api).

**Compatibility:** Native-prop protection, placement-only root `className`, named exports, and slot semantics are unchanged. No public ref, controlled state, events or register prop. The amendment adds a CSS variant, not a runtime register check or a change to the default styles or markup structure.

## 4. Behavior

| Initial state / action | Expected result | Emitted event |
| --- | --- | --- |
| `topBar` is nullish in any register | No host or reserved clearance | None |
| `topBar` is supplied, including `false`, without `:root[data-eg-register="pulso"]` | Host retains the `--nav-height` minimum byte-for-byte; in-flow headers can grow it | None |
| `topBar` is supplied under `:root[data-eg-register="pulso"]` | Host minimum is zero. Fixed TopBar and render-empty slots take no space; an in-flow header still occupies its natural height | None |
| Activate the skip link by Enter or click | Focus moves to the owned main; no default hash navigation | None |

**Consumer guard:** In Pulso, the first content after a fixed TopBar must supply its own clearance, for example by starting the main with `<SectionShell height="viewport">`. Place introductory content inside that section, not in an unpadded sibling before it. `height="content"` does not supply the viewport section's nav reserve. WebTemplate does not measure headers or add main padding. The rule responds only to the document root register, not to an attribute on a local wrapper or a SectionShell `register` prop.

## 5. Accessibility

Keep one native main and a keyboard-reachable, localized skip link that focuses it. No wrapper landmarks or additional tab stops. The host still owns contrast and accessible supplied regions, and must keep the first content and its focus targets clear of a fixed TopBar.

## 6. Appearance

No new appearance axis. The host CVA in `types.ts` retains `min-h-[var(--nav-height)]` and adds the static selector variant `[:root[data-eg-register=pulso]_&]:min-h-0`. The higher-specificity selector overrides only the host's minimum under Pulso; the zero utility uses the existing spacing scale. No new tokens, inline geometry, theme detection, Material paint or effects. The [host canvas rule](../../../distribution/install.md#webtemplate-canvas) remains unchanged.

**Class composition and files:** The existing per-part `cn()` calls, placement-only root `className` and six component file roles remain. No host override surface, arbitrary cascade promise, stylesheet (“No stylesheet”), or added production module. The in-memory CSS build check is test-only.

### Expected-design visual reference

| Visual ID | Image / description | Variant / state / props | Source and version | Status / recoverable approval |
| --- | --- | --- | --- | --- |
| VIS-01 | Pending — first viewport section below the fixed nav with no separate host reserve | Pulso document register, fixed TopBar, viewport SectionShell | Supplied `pulso.html` reference cited in L9; fixed nav and hero padding inspected in source | No PNG or capture conditions adopted; L10 approves the rule only |

No historical visual hashes are reused. Visual conformity is **Not evaluated**. Any browser comparison must record viewport, DPR, browser/version, fonts, register, preferences, crop and source revision under the [capture guide](../../../design/README.md).

## 7. Acceptance criteria

| ID | Observable promise | Planned test / method | Planned story / visual check | Observed evidence |
| --- | --- | --- | --- | --- |
| WT-AC3 (amended) | Only the Pulso document root clears the host minimum. Default/Grafito keeps the previous unscoped class and CSS declaration. | Render the public template and inspect the host classes; compile the production CSS in memory and assert the emitted scope and declarations. | `CatalogPage` with the document root register set externally; compare against default/Grafito (VIS-01 pending). | [Implementation evidence](implementation-evidence.md) |
| WT-AC5 (preserved) | Omitted/nullish slots still omit the host; `false` still renders one. | Keep the existing slot tests. | `Default` | [Implementation evidence](implementation-evidence.md) |
| WT-AC12 | First content under a fixed Pulso TopBar owns its clearance; no extra main padding. | Document the guard and compose the first viewport section directly in main. Browser follow-up measures zero host height and the section's own top padding. | `CatalogPage` and VIS-01 | [Implementation evidence](implementation-evidence.md) |

Other [v0.3 criteria](../v0.3/spec.md#7-acceptance-criteria) are unchanged. This amendment does not confer new packed, browser or visual approval. See the [bounded implementation plan](implementation-plan.md); no remote publication is authorized.

## Amendment (3 December 2026)

The skip row lifts above the fixed TopBar while it holds focus (`focus-within:relative focus-within:z-20`), in every register. Wave 2 made the Pulso TopBar backing opaque, and the package pilot (WR-05) caught the focused "Skip to content" link hidden under it. This keeps keyboard focus unobscured (WCAG 2.4.11) without changing the opaque fallback or the unfocused layout.

## Amendment (#708)

Approved on 5 December 2026 ([#708, L2](../../../../odd/tasks/followups-708-711.md#log)). Replace the previous numeric lift with `focus-within:z-skip-link` (300), keeping `focus-within:relative`. In the same stacking context, the focused row sits above fixed chrome and below modal overlays in both registers. When focus is outside the row there is no explicit lift. No change to link semantics or clearance, and no new cross-context stacking guarantee.
