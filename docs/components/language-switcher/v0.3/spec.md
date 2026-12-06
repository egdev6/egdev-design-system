# LanguageSwitcher v0.3 — opt-in flags only

- **Amends:** the [v0.1 contract](../v0.1/spec.md) and [v0.2 Pulso paint](../v0.2/spec.md), including the #698 amendments.
- **Authority:** consumer [#729](https://github.com/egdev6/egdev-design-system/issues/729), [ODD T1, S1–S2 and L1–L3](../../../../odd/tasks/language-switcher-729.md#log). L1 records the consumer request, L2 limits it to opt-in instances, and L3 records `hideLabel` and removal of the hidden-mode check. T1 delegates the bounded implementation with the [plan](implementation-plan.md). The scope decision is not separate approval of this snapshot digest or any visual capture.
- **Snapshot identity:** `version: v0.3`; `contentSHA256: 75ca927f60378a65e1a15015c28ccb933b9112f7da59a05096133f150fc8b740`; `visualHashes: Pending`; `approvalReference: #729 / ODD L1–L3 (bounded scope)`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/391`; `latestPublishedComment: Pending`.
- **Hash definition:** SHA-256 of the UTF-8 payload from `## 1. Purpose and scope` through EOF, including its final LF.

## 1. Purpose and scope

Reuse the exported `@egdev/ui` locale-link molecule for a flags-only presentation in the website's TopBar and compact menu sheet. The existing API cannot hide its labels without overriding internal styling. The opt-in changes presentation only: no new component, locale data, artwork assets, routing or placement behavior.

## 2. Anatomy and composition

Keep the named Surface group, wrapping Cluster list, and pair of native link-mode Chips. The native anchors own navigation; Cluster retains its internal Radix Slot. Flag artwork is consumer-provided through the existing decorative `icon` slots. With hidden labels the link contains the artwork and visually hidden name, with no check node. The same group works in `TopBarEnd` in either placement.

## 3. Public API

| Prop | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `hideLabel` | `boolean` | No | `false` | Visually hides both locale names without changing the links' accessible names, and omits the current check. Supply decorative artwork for both destinations in this mode. |

Reuse [`visually-hidden-label`](../../../../skills/_shared/prop-naming.json) → `hideLabel?: boolean` per the [registry workflow](../../../../skills/_shared/component-contract.md#prop-naming-registry). This adds a usage of the approved convention, with no alias, exception, or convention change. The Storybook control is boolean, with documented default `false` and no default arg injection. No new exports, part overrides, ref or `asChild`.

## 4. Behavior

Omitted and `false` preserve the existing markup, including visible names and the check on the current link. `true` hides the names visually and does not render the check. Labels remain required, and artwork is not inferred when an item omits its icon. Item order, validation, native link activation, and the host's ownership of the current marker are unchanged.

## 5. Accessibility

Keep each full language name as the text alternative of its link (visually hidden, not `aria-hidden`). The flag remains decorative and excluded from the accessible name. Pass `lang` through on each anchor and keep `hreflang` explicit when provided, otherwise derived from `lang`. Preserve the single authored `aria-current="true"`, native keyboard behavior, and existing focus treatment. Preserve the `--space-14` touch rule: at least 44 CSS px in both dimensions on coarse pointers (44.8 px in Grafito, 56 px in Pulso at the default token scales).

## 6. Appearance

Center the artwork on the hidden-label link. The clipped label does not consume layout width; move the `min-w-14` floor from the visible-label box to the hidden-label link, keeping Chip's `pointer-coarse:min-h-14`. The current link retains the existing non-text paint: the red .12 fill in eligible Pulso hosts (opaque fallback elsewhere) with the red .45 rim, and Grafito's Chip active gradient, selected rim and stronger edge. Chip's current outline remains in forced colors. No new current paint is needed. The named well, focus styles, and visible-label layout are not changed.

**No stylesheet.** Use static CVA utilities in `types.ts`, presentation and link attributes in `useLanguageSwitcher.ts`, composition in `LanguageSwitcher.tsx`, public behavior and CSS tests, English stories, and the unchanged `index.ts`. Root `className` still supports placement only. No inline appearance, token, or dependency changes.

| Visual ID | Scenario | Source and status |
| --- | --- | --- |
| VIS-01 | `FlagsOnly` in Grafito and Pulso, with one current link; compare inline and compact sheet placement | #729 describes the desired outcome but supplies no approved comparable capture. Pending. |

Visual conformity: **Not evaluated**. Storybook is an example, not visual approval.

## 7. Acceptance criteria

| ID | Observable promise | Check |
| --- | --- | --- |
| LS3-01 (S2) | Omitted and explicit `false` have identical markup and retain both visible labels and the decorative current check. | Public rendered markup and existing locale navigation tests. |
| LS3-02 (S1, L3) | With `true`, only artwork is visible; both native links keep exact names, language attributes and the host's current marker. The check is absent. | Public role/name and DOM checks; `FlagsOnly` story. |
| LS3-03 (S1, L3) | Hidden-mode links keep the width/coarse height floor and existing current-link cues in both registers. | Emitted production CSS for the clipped text, target dimensions and current selectors. Real-browser geometry and contrast are separate checks. |
| LS3-04 (T1) | Registry, catalog and public reference artifacts agree with the optional boolean API. | Actual docgen and installed Storybook control extraction; registry, artifact, system and MCP checks. Packed consumer and live browser Controls verification remain with T2. |
