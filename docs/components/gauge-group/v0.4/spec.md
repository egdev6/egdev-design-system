# GaugeGroup v0.4 — series color

- **Version / scope:** v0.4, a bounded amendment to [GaugeGroup v0.3](../v0.3/spec.md). Unchanged promises carry forward.
- **Approval / recovery:** [#724 Quorb follow-up](https://github.com/egdev6/egdev-design-system/issues/724#issuecomment-7455988024), [ODD T1 / S1–S2 and S4](../../../../odd/tasks/series-color-724b.md#specs), and [Quorb relay L1 / owner decision L2](../../../../odd/tasks/series-color-724b.md#log). L2 authorizes the scoped implementation with its plan recorded alongside; it is not separate approval of this snapshot's digest, registry text or visual references.
- **Snapshot identity:** `contentSHA256: sha256:3fd9dfc84eb674f59a8795746e783ca1bf9c648b030dba4f825bf64df4f743c7`, SHA-256 of UTF-8 bytes from `## 1. Purpose and scope` through EOF, including the final LF. Retain the [historical VIS-01 and VIS-02 hashes and scopes](../v0.1/contract-recovery.md#1-recoverable-authorities); VIS-03 is pending. Canonical component issue [#31](https://github.com/egdev6/egdev-design-system/issues/31); latest v0.4 snapshot comment: Pending.

## 1. Purpose and scope

Quorb uses user-accent-derived colors to associate its widget orb rings with quota bars. Preserve those series identities when adopting the existing passive `@egdev/ui` GaugeGroup molecule. This is cataloging step 2 (variant within the existing contract), not a new component, shared condition, progress aggregate, Gauge atom change or raw CSS hook.

## 2. Anatomy and composition

The stable `eg-gauge-group` root, accessibility-hidden diagram, circular slots, optional decorative center and ordered reading list are unchanged. Only the painted arc segment of an available reading may take its series color. The list has no series swatch today and gains none: visible position, label, value and condition cues still correspond to the same reading. There is no new part, export, ref, interaction or need for Radix.

## 3. Public API

| Member | Type | Default / rule |
| --- | --- | --- |
| `GaugeGroupRing.color` | `string` | Optional in an `items` reading, with no default. Only opaque six-digit sRGB hex (`#rrggbb`, case-insensitive) can paint that reading's arc, and only when its value is available and its state is normal. |

Both state branches accept the field; the non-normal branch still requires its own non-empty `stateText`. Neither the readonly tuple nor the root/native API changes. The color is not serialized as a DOM attribute or exposed as a raw custom-property interface. The nested field has `@control text` metadata and is illustrated in `SeriesColorOrb`; the top-level `items` tuple still has no single control.

**Prop naming:** the [registry source](../../../../skills/_shared/prop-naming.json) and [generated reference](../../../prop-naming.md) already have `progress-fill-color` for the same literal series paint input on a bar. Recommend retaining the ID and broadening its proposed meaning to cover an independent measurement arc as well as a progress fill; add `GaugeGroupRing.color` with the [reviewed source and type](implementation-evidence.md#registry-and-shared-re-pins-t2). `visual-treatment`, `surface-material-tone` and `consumer-selected-condition` are not literal color inputs. No alias, exception or registry approval is inferred.

## 4. Behavior

| Input or update | Result |
| --- | --- |
| Available reading, omitted `state` or `state: 'normal'`, `color: '#12ABef'` | Paint only its arc using `#12abef`. Other readings are independent. |
| Omitted color, non-string, wrong length or digits, whitespace (including a trailing newline), named color or other CSS syntax | Ignore silently; do not trim, coerce or pass the input through. Render the same markup as when the color is absent. |
| `warning`, `critical` or `muted` | Keep the existing condition paint and text cue even with a valid color. Apply no color custom property or utility. |
| Unavailable or changes on rerender | Keep the existing unavailable slot and text, without an arc. Updating an eligible color uses the new value; losing eligibility or removing the color restores the pre-existing treatment. |

The color option composes with both densities, `hideList`, and the existing preset and validated numeric diameters. It has no effect on ordering, size validation, normalization, or readout. No event is emitted.

## 5. Accessibility

Keep the named group, ordered list, independent named meters, value text, fallback and non-color condition cues. The diagram is decorative and introduces no duplicate measurement. With `hideList`, all readings and cues stay in the accessibility tree; provide non-color text or position cues elsewhere if visible meaning is needed outside the diagram. Consumers choose colors with sufficient contrast against the actual track. Color does not replace names, values, unavailable text or condition cues.

## 6. Appearance

- **Bounded color exception:** only the arc element of an available normal reading may set the private inline custom property `--eg-gauge-ring-color` to a validated, lowercased hex value. The single static CVA utility `[--eg-gauge-fill:var(--eg-gauge-ring-color)]` substitutes only the filled stroke's paint input in the existing conic-gradient arc recipe. The arc is a masked HTML element, not an SVG stroke. Per-part `cn()` removes only the competing normal fill declaration; the state-specific token declarations remain.
- The track and its transparency, gradient geometry, mask smoothing, stroke width, radius, transparent frame, center and list appearance stay unchanged. No new gradient, sheen, inline appearance value, raw CSS expression or interpolated class is introduced. Preset size and the separate numeric size exception are unchanged.
- The six component file roles remain. `gauge-group.css` is still slot/center geometry only; the shared Gauge recipe and the root's outer margin/alignment `className` contract are unchanged. No new stylesheet, token or dependency.

**Visual references:** retain the historical visuals under their original scopes. `SeriesColorOrb` demonstrates three illustrative colors in a 32 px compact diagram next to visible quota readings; it does not reproduce a specific Quorb user's palette. VIS-03 (a comparable approved series-color capture) is pending. Visual conformity and actual assistive-technology output are **Not evaluated**.

## 7. Acceptance criteria

| ID | Promise | Check |
| --- | --- | --- |
| S1–S2 A | A valid hex paints only its eligible arc; peer and list markup, value and geometry are preserved. | Public render and removal at a preset and a numeric size, with a compact diagram and both list settings; `SeriesColorOrb`. |
| S1–S2 B | Non-normal conditions and unavailable readings keep their markup and text cues; color is not semantic. | Public rerender, role/name/value/description, cue and unavailable assertions. |
| S4 A | Invalid colors silently restore the original markup. | Public rerender with invalid hex, non-string, whitespace and CSS inputs. |
| S2 C | The package emits the single static utility and keeps the existing loaded arc recipe. | T2/T3 emitted CSS, packed consumer without a Tailwind compiler and browser verification; not implied by DOM assertions. |

See the [implementation plan](implementation-plan.md) and [observed evidence](implementation-evidence.md).
