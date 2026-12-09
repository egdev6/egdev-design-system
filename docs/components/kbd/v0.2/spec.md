# Component contract — Kbd v0.2

- **Status:** Compact preset implemented under the approved Option A scope of [#776 T1](../../../../odd/tasks/quorb-776.md#tasks); exact snapshot and expected-design approval pending. The [v0.1 contract](https://github.com/egdev6/egdev-design-system/issues/60) and its [implementation evidence](../v0.1/implementation.md) remain unchanged.
- **Snapshot identity:** `version: v0.2`; `contentSHA256: Pending`; `visualHashes: VIS-01 Pending`; `approvalReference: Pending (exact snapshot)`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/60`; `latestPublishedComment: Pending`.
- **Hash definition:** SHA-256 of the UTF-8 payload from the purpose heading through EOF, including the final LF.

<!-- contentSHA256-scope: ## 1. Purpose and scope -->

## 1. Purpose and scope

Give the existing passive keycap a smaller footprint for ShortcutRecorder and other dense layouts. Reuse the atom; do not copy its recipe into consumers.

## 2. Anatomy and composition

Keep the native `kbd` root and `eg-kbd` marker. Radix VisuallyHidden continues to render the optional spoken label for symbol keys. No new part.

## 3. Public API

`size?: 'sm' | 'md'` offers an ascending contiguous subset of the shared size scale and defaults to `md`. [Prop convention](../../../prop-naming.md): `size` reuses `preset-dimensions` with [`KbdProps`](../../../../packages/ui/src/atoms/kbd/types.ts) as the pinned source in the [registry](../../../../skills/_shared/prop-naming.json). No aliases or exceptions. The own size is consumed by the hook rather than forwarded to the native element.

## 4. Behavior

The preset controls padding only. The component remains passive and displays a single key. No new events or state.

## 5. Accessibility

Short text does not wrap and retains the same font size. The optional spoken label still replaces the visible glyph for assistive technology. Kbd does not introduce a focus stop.

## 6. Appearance

`sm` uses `px-1 py-0`; `md` keeps `px-1.5 py-0.5`. The two presets use the same label typography, secondary foreground, subtle hairline, and small radius. No token, dependency, Material, layout-override, or legacy style change. Keep the six existing files and **No stylesheet**.

Visual reference VIS-01 (`Small` alongside the existing keycap recipe) is pending. Visual conformity is **Not evaluated**.

## 7. Acceptance criteria

- **S3 prerequisite:** Public rendering and shipped CSS distinguish compact padding while preserving text and its spoken label, and default and explicit `md` retain the v0.1 recipe. The `Small` story demonstrates the new preset.
- See the [implementation plan](implementation-plan.md) and [observed T1 evidence](../../../../odd/tasks/quorb-776.md#tasks).
