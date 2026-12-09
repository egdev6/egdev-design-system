# CalendarGrid v0.2 — Today lane text contrast

- **Amends:** [CalendarGrid v0.1 layout and Material contract](../v0.1/implementation-plan.md).
- **Authority and status:** [#771](https://github.com/egdev6/egdev-design-system/issues/771), [ODD S2 / owner decision L2](../../../../odd/tasks/a11y-771.md#log); approved for this contrast delta only. Visual conformity beyond the scoped Chromium checks is not evaluated.
- **Snapshot identity:** `version: v0.2`; `contentSHA256: sha256:f0dad1b1feab0be69d4b2567d670dc3c57c1882497f6648c3f159bc2f831f632`; `visualHashes: Pending`; `approvalReference: odd/tasks/a11y-771.md#log (L2)`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/126`; `latestPublishedComment: Pending`.

<!-- contentSHA256-scope: ## 1. Purpose and scope -->

## 1. Purpose and scope

Only the current day's short weekday and visible Today label change ink. The two parts keep `text-fg-brand-raised`. In Grafito, a static CVA foreground utility prefers `--color-primitive-red-250` with `--color-fg-brand-raised` as its fallback. It applies to the text parts only, never the lane or the component root. Pulso keeps its existing raised ink resolution.

## 2. Unchanged behavior and appearance

The lane tint and border, day numbers, other weekdays, entry metadata, accessible heading and day-current semantics are unchanged. No API, markup, global token value or stylesheet changes.

## 3. Accessibility acceptance

On the audited Grafito Today lane, the original text measured 4.45:1 against a 4.5:1 minimum. Red-250 models 7.11:1 on that backdrop. The eight formerly deferred stories run the standard WCAG 1.4.3 axe check without exceptions.
