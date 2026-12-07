# Component contract — Pressable v0.2

- **Version / scope:** v0.2, a bounded amendment to [Pressable v0.1](../v0.1/spec.md). Unchanged promises carry forward; the public API, behavior and appearance do not change.
- **Approval / recovery:** [#746](https://github.com/egdev6/egdev-design-system/issues/746), [ODD T3 / S2–S3](../../../../odd/tasks/gaugegroup-decorative-746.md#specs) and [owner decisions L2–L3](../../../../odd/tasks/gaugegroup-decorative-746.md#log). These decisions authorize the scoped documentation change; they do not approve the snapshot digest or a visual capture.
- **Snapshot identity:** `version: v0.2`; `contentSHA256: 5d2d5068710a070446365b1e1209d85322cb30c5e1b3ba544bdc213181510050`; `visualHashes: Pending`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/741`; `latestPublishedComment: Pending`.
- **Hash definition:** SHA-256 of the UTF-8 payload from `## 1. Purpose and scope` through EOF, including its final LF.

## 1. Purpose and scope

v0.1 composed the compact GaugeGroup orb through an SVG `foreignObject`, and the #741 release note recommended a direct `<Pressable><GaugeGroup … /></Pressable>` that contradicted the `children` contract (#746). [GaugeGroup v0.5](../../gauge-group/v0.5/spec.md) adds a `decorative` render made only of hidden phrasing content. This amendment makes it the supported orb composition and retires the `foreignObject` workaround.

## 2. Anatomy and composition

The native button content model is unchanged: phrasing content with no interactive or independently tabbable descendants. A GaugeGroup inside a native Pressable must use `decorative`:

```tsx
<Pressable label='Open widget, Processor 68%' radius='full' onClick={toggle}>
  <GaugeGroup label='Performance levels' items={readings} density='compact' size='sm' decorative />
</Pressable>
```

The default, semantic GaugeGroup renders flow content and named meters and is not valid button content, even inside an `aria-hidden` wrapper. The `CompactOrb` story uses the decorative render and a separate disclosure for the readings. The decorative GaugeGroup is the button's only HTML child, so its diameter still sizes the button.

## 5. Accessibility

Replace the v0.1 paragraph on GaugeGroup composition: the decorative GaugeGroup is hidden from assistive technology as a whole, so Pressable's `label` is the only accessible name. Summarize the readings that matter in that label, or expose them through a caller-owned disclosure or visible text. The 44 × 44 CSS px touch-target and clipping guidance is unchanged.

## 7. Acceptance criteria

| ID | Observable promise | Check |
| --- | --- | --- |
| PR-02 (v0.2) | The decorative compact orb is the button's only child, contains no flow content or meters, and the button keeps its name and activation. | Pressable composition test; GaugeGroup v0.5 composition test; `CompactOrb` story. |

PR-01, PR-03 and PR-04 carry forward from v0.1.
