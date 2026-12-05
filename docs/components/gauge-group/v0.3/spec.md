# GaugeGroup v0.3 — ring density

- **Version / scope:** v0.3, a bounded amendment to [GaugeGroup v0.2](../v0.2/spec.md); unchanged promises carry forward.
- **Approval / recovery:** [#710 item 3 owner decision](https://github.com/egdev6/egdev-design-system/issues/710#issuecomment-7435956182), [ODD T2 / S3](../../../../odd/tasks/quorb-710.md#specs) and [owner decision L2](../../../../odd/tasks/quorb-710.md#log). L2 authorizes the scoped work, with plans recorded alongside the implementation; it is not a separate digest-bound receipt.
- **Snapshot identity:** `contentSHA256: sha256:e6f5246cbb2473f9a57516a78dd3c1670870d04af2a134fe252029f621495915`, UTF-8 bytes from `## 1. Purpose and scope` through EOF, including the final LF. Retain the [historical visual hashes and scopes](../v0.1/contract-recovery.md#1-recoverable-authorities). Canonical component issue [#31](https://github.com/egdev6/egdev-design-system/issues/31); latest v0.3 snapshot comment: Pending.

## 1. Purpose and scope

Give consumers such as Quorb a larger clear center for decorative provider artwork at the same orb diameter. The center already fills the area inside the innermost ring, so changing only the center size would make it overlap the rings. Use a ring-spacing variant of the existing passive `@egdev/ui` molecule, already exported from [the public barrel](../../../../packages/ui/src/index.ts). This is cataloging step 2 (variant), not a new component, Gauge atom change or aggregate measurement.

## 2. Anatomy and composition

The [v0.2 anatomy](../v0.2/spec.md#2-anatomy-and-composition) is unchanged: stable `eg-gauge-group` root, accessibility-hidden diagram, ordered readings list and optional decorative center. The slot and center positions change only in compact density. No Radix primitive is needed for this passive component. No new public parts, exports, refs or `asChild`.

## 3. Public API

| Prop | Type | Default / rule |
| --- | --- | --- |
| `density` | `'default' \| 'compact'` | Optional; `default`. Selects the radial gap between rings independently of `size` and `hideList`. |

All other [props and native restrictions](../v0.2/spec.md#3-public-api) are unchanged. `density` is used by the component, not forwarded as a DOM attribute. No `centerScale` or `centerSize` is added; consumers can size their own decorative artwork if it needs to have a constant size across reading counts.

**Prop naming:** the [registry source](../../../../skills/_shared/prop-naming.json) and [generated reference](../../../prop-naming.md) have no matching `density` name, alias or concentric ring-spacing convention. `compact-presentation` is for icon-only launchers, `layout-gap` is for token spacing in layout containers, and `preset-dimensions` still maps only to `size` here. Propose `ring-density` → `density`, with the type above and sole `GaugeGroup` usage at `packages/ui/src/molecules/gauge-group/types.ts#GaugeGroupProps`. The [exact candidate and reviewed source revision](implementation-evidence.md#registry-and-shared-re-pins-t3) are for T3; there are no aliases or exceptions. Do not treat the scoped API naming decision as approval of the registry payload.

## 4. Behavior

- Omitting `density` or passing `default` preserves v0.2 geometry. `compact` reduces each radial gap to half the existing stroke.
- Both densities respect tuple order and the full declared count, including reserved unavailable slots. A single reading has no inter-ring gap to change.
- Both densities apply to the existing presets and validated numeric diameters. Numeric validation, invalid-number fallback to `md`, reading normalization, and omission of the center when no readings are available are unchanged.
- `hideList` and `density` can change independently. No state ownership, events or announcements are added.

## 5. Accessibility

Keep the named group, ordered list, per-reading meters, fallback text and cue descriptions from v0.2. With `hideList`, the list and its readings remain in the accessibility tree. The decorative frame and center provide no duplicate accessible measurement; the center must not contain focusable or essential content. A consumer that conveys a condition with a hidden list must still provide a visible non-color cue elsewhere.

## 6. Appearance

Let `D` be the frame diameter and `W` its stroke. Numeric sizes keep `W = D / 14`; presets keep the token-backed diameters and `--space-1` stroke from v0.2.

| Readings | Compact slot insets, outer to inner | Compact center inset, from each side |
| --- | --- | --- |
| 1 | `0` | `W` |
| 2 | `0, 1.5W` | `2.5W` |
| 3 | `0, 1.5W, 3W` | `4W` |

The compact center ends at the inner edge of the innermost ring. With three readings it spans `D − 8W`, about 43% of `D` for numeric sizes (about 29% at default density). Presets use the same inset factors with their existing token stroke and diameter, not a new percentage-based sizing rule. Default preset declarations and default numeric factors are left unchanged.

The four new literals in the existing slot and center CVAs assign their existing inset properties with static multiples of `--eg-gauge-stroke`. No new custom property names or inline geometry inputs are added. The numeric frame still uses only static `w-[var(--eg-gauge-group-size)]` and `h-[var(--eg-gauge-group-size)]` reading a finite positive CSS-pixel `--eg-gauge-group-size`. Keep the prior normalized arc value input. No dynamic class interpolation, inline appearance, token changes, new Material treatment or className permissions. The existing `gauge-group.css` remains a slot/center geometry-only recipe.

**Visual references:** historical references remain unchanged. The owner decision documents Quorb's intended ring proportions, not a newly adopted reference capture. `CompactOrb` demonstrates three readings and a decorative provider mark at 32 px; `Default` retains its required-input-only example. Comparable visuals and actual assistive-technology output are **Not evaluated**.

## 7. Acceptance criteria

| ID | Promise | Check |
| --- | --- | --- |
| S3-A | Omitted and explicit default density are equivalent and retain the preset and numeric geometry. | Public render and existing geometry assertions; required-input-only `Default`. |
| S3-B | Compact slot and center insets match the table at every reading count for both kinds of diameter. | Public render at all presets and a fractional CSS-pixel size; three-ring geometry calculation. |
| S3-C | Compact and `hideList` compose without changing the diagram or dropping list, readings or descriptions. | Hide-list toggle and role/description assertions; `CompactOrb`. |
| S3-D | Only the intended static inset declarations and public option change. | DOM geometry declarations, type boundaries and CSS/Controls re-pins; see verification limits in the evidence. |

See the [implementation plan](implementation-plan.md) and [observed evidence](implementation-evidence.md).
