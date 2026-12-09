# Field v0.9 — Disabled hint and counter contrast

- **Amends:** [Field v0.8](../v0.8/spec.md) and supersedes the hint and counter dimming in [v0.3](../v0.3/counter-row-amendment.md) and [v0.4](../v0.4/choice-trailing-amendment.md).
- **Authority and status:** [#771](https://github.com/egdev6/egdev-design-system/issues/771), [ODD S2 / owner decision L2](../../../../odd/tasks/a11y-771.md#log); approved for this contrast delta only. Visual conformity beyond the scoped Chromium checks is not evaluated.
- **Snapshot identity:** `version: v0.9`; `contentSHA256: sha256:5a2f2e32a625a8b0f0066ce75ab9bf7e51fcc7424db36fbafa96f40920d33491`; `visualHashes: Pending`; `approvalReference: odd/tasks/a11y-771.md#log (L2)`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/84`; `latestPublishedComment: Pending`.

<!-- contentSHA256-scope: ## 1. Purpose and scope -->

## 1. Purpose and scope

When the control is disabled, hints keep their selected FieldMessage tone without opacity and counters keep their normal or over-limit ink without opacity. This applies in every layout that renders the part. The control keeps its own disabled treatment. The owner decision is limited to hint and counter; the label/readout row, replacing error and independent aside retain their existing behavior.

## 2. Unchanged behavior and appearance

The bottom row layout, control state and wiring, description order, and error precedence stay unchanged. The counter keeps its existing over-limit tone and still adds no validation state or announcement. There is no new API, stylesheet or token value.

## 3. Accessibility acceptance

The dimmed hint and counter measured 2.41:1 in Grafito. The undimmed default muted ink models 7.17:1 on the audited canvas. Both `Disabled` and `TrailingDisabled` run the standard WCAG 1.4.3 axe check without exceptions.
