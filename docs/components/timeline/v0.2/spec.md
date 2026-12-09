# Timeline v0.2 — Command and highlighted category contrast

- **Amends:** [Timeline v0.1 contract and implementation](../v0.1/implementation.md).
- **Authority and status:** [#771](https://github.com/egdev6/egdev-design-system/issues/771), [ODD S2 / owner decision L2](../../../../odd/tasks/a11y-771.md#log); approved for this contrast delta only. Visual conformity beyond the scoped Chromium checks is not evaluated.
- **Snapshot identity:** `version: v0.2`; `contentSHA256: sha256:26e6849fff784e876682c5d5e786bd1c295e07726f86e1fd1687efd9eb4af403`; `visualHashes: Pending`; `approvalReference: odd/tasks/a11y-771.md#log (L2)`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/109`; `latestPublishedComment: Pending`.

<!-- contentSHA256-scope: ## 1. Purpose and scope -->

## 1. Purpose and scope

Use the existing red-250 as raised brand ink in Grafito for command message text, including highlighted commands, and for an event category only when the event is both highlighted and brand-toned. Static CVA foreground utilities prefer `--color-primitive-red-250` with `--color-fg-brand-raised` as the fallback. The category selector uses the existing highlighted row state and brand tone; there is no new prop or state.

## 2. Unchanged behavior and appearance

Unhighlighted categories, neutral categories, plain messages, qualifier badges, backgrounds and the Pulso register keep their existing treatment. The decorative category glyph continues to inherit its category color. There is no change to row semantics, announcement policy, global tokens or stylesheets.

## 3. Accessibility acceptance

The audited Grafito command tint measured 4.30:1 with the old ink; the highlight measured 4.36:1. Red-250 models 6.86:1 and 6.95:1 respectively. The 19 formerly deferred stories run the standard WCAG 1.4.3 axe check without exceptions.
