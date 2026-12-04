# GaugeGroup v0.2 — compact concentric readings

- **Version / scope:** v0.2, a bounded amendment to [GaugeGroup v0.1](../v0.1/contract-recovery.md). Unchanged promises are carried forward.
- **Approval / recovery:** [#677 and maintainer review](https://github.com/egdev6/egdev-design-system/issues/677), [T2, S5–S6](../../../../odd/tasks/quorb-requests-676-677-682.md#specs) and [owner decision L2](../../../../odd/tasks/quorb-requests-676-677-682.md#log). L2 authorizes the scoped delta and plans in the commit, with review in the PR; this written snapshot is not a separate digest-bound approval receipt.
- **Snapshot identity:** `contentSHA256: sha256:2a0f2ee1f75297c4b1d50b8141cdaaa106d2a914da3cab93daa3fa6131cd6bef`, UTF-8 bytes from `## 1. Purpose and scope` through EOF, including final LF. Inherited visual hashes are recorded in [v0.1 recovery](../v0.1/contract-recovery.md#1-recoverable-authorities); no new visual adoption. Canonical component issue [#31](https://github.com/egdev6/egdev-design-system/issues/31); latest v0.2 published comment: Pending.

## 1. Purpose and scope

Amend the [v0.1 contract](../v0.1/contract-recovery.md) in place, not the single-measurement Gauge atom. [#677](https://github.com/egdev6/egdev-design-system/issues/677) and its maintainer review distinguish Quorb's passive widget orb (independent provider readings) from the Appearance preview (consumer-authored example data). The preview reuses the same diagram. Quorb owns its 32–80 px preference range, input data and migration from private Gauge ring markup. The design system has no app-specific size cap.

Continue to export the existing `@egdev/ui` molecule from the public barrel. Reuse its concentric diagram and ordered readings rather than adding multi-arc semantics to Gauge, composing multiple Gauge roots, or creating another component. No total, average, collection condition, task progress or interactive behavior.

## 2. Anatomy and composition

| Part | Native element and responsibility |
| --- | --- |
| Root | Named passive `div` group, stable public class `eg-gauge-group`. |
| Diagram | Decorative, accessibility-hidden frame containing one concentric slot per available reading and an optional decorative center. |
| Readings | Ordered list in tuple order, visible by default and visually hidden (not removed) with `hideList`. |
| Row | Position and label, then an independent named meter and optional condition cue, or plain unavailable text. |

No Radix primitive is needed for these passive semantics. Continue to share Gauge's existing private normalization, cues and arc recipe. No new public parts, exports, refs or `asChild`.

## 3. Public API

| Prop | Type | Default / rule |
| --- | --- | --- |
| `label` | `string` | Required non-empty accessible name of the group. |
| `items` | `GaugeGroupItems` | Required readonly tuple of **one, two or three** `GaugeGroupRing` readings. The ring shape and condition-text requirements are unchanged. |
| `size` | `GaugeGroupSize \| number` | Optional; `md`. Accept the existing preset names or any finite positive CSS-pixel diameter, including fractions. Invalid numbers fall back to the `md` preset. |
| `hideList` | `boolean` | Optional; `false`. When true, hide the ordered list visually without changing its accessible readings or descriptions. |
| `center` | `ReactNode` | Absent by default. Decorative only; omit when all readings are unavailable. |

The named exports and the `GaugeGroupSize = 'sm' | 'md' | 'lg'` alias stay unchanged. Native `div` props, semantic exclusions and description protection retain the v0.1 contract. The numeric alternative is a diameter, not the root's total layout size or a measurement value. No events or uncontrolled state are added.

**Prop naming:** use the [registry source](../../../../skills/_shared/prop-naming.json) and [generated reference](../../../prop-naming.md). Reuse `collection-items` for `items` (now one to three) and `preset-dimensions` for `size` (GaugeGroup usage becomes `GaugeGroupSize | number`; no other scope changes). `hideList` is a new convention analogous to, not an alias of, `hideLabel` (`visually-hidden-label` names a control). Record `visually-hidden-list` with meaning “Visually hides a passive reading list while preserving it and its per-reading semantics in the accessibility tree.” Use: “A visible measurement diagram needs a compact presentation without a visible list of its independent readings.” Avoid: “Removing readings, hiding them from assistive technology or replacing them with an aggregate measurement.” No aliases or exceptions. Sole usage: GaugeGroup, `boolean`, `packages/ui/src/molecules/gauge-group/types.ts#GaugeGroupProps`. [L2](../../../../odd/tasks/quorb-requests-676-677-682.md#log) records separate naming approval; registry integration and source revisions belong to T4/S8.

## 4. Behavior

- One reading occupies the outermost slot and is labelled **Single**. Two are **Outer**, **Inner**; three are **Outer**, **Middle**, **Inner**. Never sort or collapse an unavailable slot.
- Reject non-array input or counts outside 1–3 with `TypeError("GaugeGroup: items must contain one to three readings")`. Sparse or malformed readings still fail the v0.1 structural and text validation.
- A zero, negative, NaN or infinite `size` uses the ordinary `md` preset, independently of the values. A supplied non-number other than a supported preset is still rejected, with `TypeError("GaugeGroup: size must be sm, md, lg or a number")`.
- Preserve independent finite clamping to 0–100, decimal/consumer value text, the plain fallback for non-finite readings, state cue suppression while unavailable, and stable mounted-slot description IDs. Updates emit no events.

## 5. Accessibility

Keep a named group, an ordered list and one named meter per available reading. `hideList` hides the list visually only, including its position text, labels, unavailable messages and condition cues. The list, list items, per-reading meter bounds and value text, and each cue's existing `aria-describedby` relationship remain available. No aggregate meter or accessible diagram duplicate. The optional center must not contain focusable content or carry essential information. If a hidden-list use needs a visible indication of condition, the host must provide non-color text or a cue outside the diagram. No focus, keyboard handling, live announcements or disabled semantics are added.

## 6. Appearance

- Keep the transparent frame, Grafito and other theme mappings, state/track treatment, arc origin/endpoints and mask smoothing unchanged. Presets still use `--space-14`, `--space-20`, `--space-24` for `sm`, `md`, `lg`, with `--space-1` stroke and gap. Keep both existing two- and three-reading center offsets; a single preset reading insets the center by its stroke.
- S6 permits only static `w-[var(--eg-gauge-group-size)]` / `h-[var(--eg-gauge-group-size)]` reading a validated inline CSS-pixel `--eg-gauge-group-size` for numeric diameter. No interpolated utilities, new inline appearance or additional inline inputs for stroke, slot or center. Keep each available arc's existing normalized measurement input unchanged.
- For numeric diameter D, take stroke W = D / 14 as in Gauge, and the radial gap equal to W. Slot insets are 0, 2W and 4W (in tuple order); center inset is last slot inset + W. At 32 px the stroke and gap are about 2.29 px each, with about 9.14 px of center diameter with three active rings. The consumer must omit decorative center content that does not fit.
- Use statically scanned CVA utilities in `types.ts`, composed with `cn()` in the hook. Root `className` still supports only outer margin/alignment. The six component file roles remain; the existing `gauge-group.css` role stays slot/center geometry only. No new stylesheets, tokens, dependencies or broader Material recipe.

**Visual references:** retain the v0.1 [VIS-01 and VIS-02 identities, provenance and approved scopes](../v0.1/contract-recovery.md#1-recoverable-authorities). They are not reference captures for 32 px or the hidden list. Comparable runtime visuals for the delta are **Not evaluated**; do not infer raster or screen-reader behavior from DOM tests.

## 7. Acceptance criteria

| ID | Promise | Check |
| --- | --- | --- |
| S5-A | 1–3 independent readings and exact position wording; invalid tuples rejected. | Public render and validation cases; SingleRing, Default, ThreeRings. |
| S5-B | Hidden list retains ordered accessibility semantics, unavailable text and per-reading cues without aggregate semantics. | Public role/name/description queries with the list hidden and toggled; DiagramOnly, then browser/AT inspection. |
| S5-C | Finite positive diameter has no artificial minimum/cap; invalid numbers fall back; bad presets fail. | Public frame and meter assertions, fractions and 32–80 px examples; NumericSizes. |
| S5-D / S6 | Static numeric utilities and proportional stroke/insets; no new inline appearance, Grafito/preset regression or Gauge change. | Public DOM geometry contract and preset regressions, then emitted CSS, package and browser checks. |

See the [bounded implementation plan](implementation-plan.md) and [observed implementation evidence](implementation-evidence.md).
