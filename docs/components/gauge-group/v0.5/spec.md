# GaugeGroup v0.5 — decorative diagram

- **Version / scope:** v0.5, a bounded amendment to [GaugeGroup v0.4](../v0.4/spec.md). Unchanged promises carry forward.
- **Approval / recovery:** [#746](https://github.com/egdev6/egdev-design-system/issues/746), [ODD T1 / S1–S3](../../../../odd/tasks/gaugegroup-decorative-746.md#specs), and [owner decisions L2–L3](../../../../odd/tasks/gaugegroup-decorative-746.md#log). L2–L3 authorize the scoped implementation with its plan recorded alongside; they are not separate approval of this snapshot's digest, registry text or visual references.
- **Snapshot identity:** `contentSHA256: sha256:cf30d3b24b4c13cd7fbe45b5598f6ee1646125c2bcdbf69a697bd717bc1c9a10`, SHA-256 of UTF-8 bytes from `## 1. Purpose and scope` through EOF, including the final LF. Retain the [historical VIS-01 and VIS-02 hashes and scopes](../v0.1/contract-recovery.md#1-recoverable-authorities); VIS-03 is pending. Canonical component issue [#31](https://github.com/egdev6/egdev-design-system/issues/31); latest v0.5 snapshot comment: Pending.

## 1. Purpose and scope

Quorb's widget orb is a compact GaugeGroup that opens a widget when activated. The orb must sit inside the [Pressable](../../pressable/v0.2/spec.md) primitive's native button, whose HTML content model accepts phrasing content only. The default GaugeGroup renders flow content (`div`, `ol`/`li`) and named meters, which are invalid inside a button and are flattened by its presentational-children rule anyway. This is cataloging step 2 (a variant within the existing contract): a decorative render of the same diagram. It is not a new component, an interactive GaugeGroup, an aggregate measurement or a Gauge atom change.

## 2. Anatomy and composition

With `decorative`, the root and the diagram frame are `span` elements and the subtree contains only phrasing elements. The stable `eg-gauge-group` root class, slots, arcs and optional center keep the classes, custom properties and geometry of the default render. The reading list, its positions, values, condition cues and fallbacks, and the meters are not rendered. There is no new part, export, ref, interaction or need for Radix. The center is caller content: inside an action it must also be phrasing content without controls or tab stops.

## 3. Public API

| Member | Type | Default / rule |
| --- | --- | --- |
| `decorative` | `boolean` | `false`. When `true`, render only the accessibility-hidden diagram as phrasing content. |

`label` and `items` stay required and are validated in both modes; in decorative mode `label` is not exposed. `hideList` has no effect in decorative mode, because no list is rendered. `size`, `density`, `center`, `GaugeGroupRing.color` and the root `className` contract are unchanged. Root `aria-describedby` is dropped in decorative mode. The prop has `@control boolean` metadata; the [Pressable `CompactOrb` story](../../pressable/v0.2/spec.md#2-anatomy-and-composition) illustrates the composition.

**Prop naming:** the registry name `decorative` belongs to [`decorative-separation`](../../../prop-naming.md). Per owner decision L3, amend that convention to cover passive visual decoration hidden from assistive technology, and add `GaugeGroupProps.decorative` as a `boolean` usage. No alias, exception or new convention is added.

## 4. Behavior

| Input or update | Result |
| --- | --- |
| Omitted or `decorative: false` | Unchanged default render: named group, decorative frame, ordered list and independent meters. |
| `decorative: true` | `span` root with `aria-hidden="true"`, no `role`, `aria-label` or `aria-describedby`; a `span` frame with the same slots, arcs, center and inline geometry as the default render; no list or meters. |
| `decorative: true` with `hideList`, any size, density or series colors | The diagram follows those options exactly as in the default render; `hideList` is ignored. |
| Invalid `label` or `items` in decorative mode | Throws the same `TypeError` as the default render. |
| Toggling `decorative` on rerender | Switches between both renders with no retained state. |

No event is emitted and nothing becomes focusable.

## 5. Accessibility

Decorative mode removes the GaugeGroup from the accessibility tree. Use it only when another element conveys the meaning: inside an action, the action's accessible name must summarize the readings that matter (for example `Open widget, Session 42 / 100`), or a separate disclosure or visible text must expose them. Do not use it to hide the only representation of a measurement. The default render keeps every promise of v0.4.

## 6. Appearance

No appearance change. The decorative frame receives the same CVA classes and validated custom properties as the default frame, so the existing size, density and series-color exceptions apply unchanged. The `span` frame is a flex item of the root and is laid out as a block. No new utility, stylesheet, token or dependency; `gauge-group.css` is unchanged.

**Visual references:** the decorative diagram is pixel-identical by construction to the default diagram; no new visual reference. Visual conformity and actual assistive-technology output are **Not evaluated**.

## 7. Acceptance criteria

| ID | Promise | Check |
| --- | --- | --- |
| S2 A | Decorative mode renders only phrasing elements, hidden as a whole, without group, list or meter semantics. | Public render: element tags, `aria-hidden`, absent roles, names and descriptions. |
| S2 B | The decorative diagram keeps the default geometry. | Frame class, style and inner markup equal to the default render at a numeric compact size. |
| S1 A | Inside Pressable, the button keeps the only accessible name and contains no flow content. | Public composition test and the Pressable `CompactOrb` story. |
| S2 C | Validation, rerender and the default render are unchanged. | Invalid-input and rerender tests; the existing GaugeGroup suite. |

See the [implementation plan](implementation-plan.md) and [observed evidence](implementation-evidence.md).
