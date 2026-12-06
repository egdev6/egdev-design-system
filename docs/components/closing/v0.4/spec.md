# Component contract — Closing v0.4: Pulso show title cap

- **Version / status:** v0.4 implementation snapshot of [#737](https://github.com/egdev6/egdev-design-system/issues/737), [T1 / S1–S2](../../../../odd/tasks/closing-show-737.md#specs), and the [L1 owner request](../../../../odd/tasks/closing-show-737.md#log). The scope is the requested correction, not approval of any new visual reference.
- **Snapshot identity:** `version: v0.4`; `contentSHA256: 1236aa8c4dedd95baf62a9e91dfb5bed9197e608aee4cd29714a8a360ad97e53`; `visualHashes: Pending`; `approvalReference: odd/tasks/closing-show-737.md, L1 (bounded owner request)`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/319`; `latestPublishedComment: Pending for v0.4`.
- **Hash definition:** SHA-256 of UTF-8 bytes from the exact `## 1. Purpose and scope` heading through EOF, including the final LF. It identifies this snapshot, not a hash quoted by the owner. See the [implementation plan](implementation-plan.md).

## 1. Purpose and scope

Refine the existing Closing `show` recipe so the reported word fits the wide Pulso split scene. Closing remains a passive organism; no new variant, component, token, or dependency is needed. The [v0.1 contract](../v0.1/spec.md), [v0.2 title variant](../v0.2/amendment.md), and [v0.3 CTA composition](../v0.3/spec.md) otherwise stand.

## 2. Anatomy and composition

The existing heading wrapper still contains the native Heading as its direct child. Preserve the copy, CTA, and decorative media parts, their order, and all public markers. The wrapper gains one class for `show`; no element or attribute is added.

## 3. Public API

`titleVariant` remains `'hero' | 'show'` with `hero` as the default and invalid-input fallback. No prop, export, placement-only `className` rule, or [naming convention](../../../../skills/_shared/prop-naming.json) changes. `titleVariant` still uses `heading-title-variant`.

## 4. Behavior

Only `titleVariant="show"` under the Pulso document root receives the cap, with or without media. Grafito, an absent or unknown root register, and a nested-only opt-in retain their previous sizing. Explicit and default `hero` are unchanged. Keep the existing wrapping behavior; the cap is not an automatic fit guarantee for other words or narrower host columns.

## 5. Accessibility

Keep the same Heading node, rank, accessible name, and ID, including on variant changes. CTA order and interaction, decorative media semantics, and existing focus treatment are unchanged.

## 6. Appearance

Match [Hero v0.3](../../hero/v0.3/spec.md#6-appearance): in the existing heading wrapper CVA, the static utility `[:root[data-eg-register=pulso]_&>.eg-heading]:[font-size:min(var(--text-title-show),var(--text-display-show))]` sets only the font size of the direct `.eg-heading` child. The fluid title step is capped at Pulso's existing 96 CSS px display-show step, not replaced with a fixed size. Family, weight, tracking, leading, and accent paint still come from Heading. The media grid, spacing, and Material treatment do not change. **No stylesheet.**

## 7. Acceptance criteria

| ID | Observable promise | Evidence |
| --- | --- | --- |
| S1 | The reported first word fits the media-present copy column across 1300–1920 CSS px using the capped Pulso size and the consumer's measured font metrics. | [Wide sizing check](implementation-evidence.md#wide-sizing) |
| S2 | The production rule uses the same scoped size cap as Hero. Closing keeps its existing title markup, and Pulso `hero`, default `hero`, and Grafito are unaffected. | [Render and CSS checks](implementation-evidence.md) |
