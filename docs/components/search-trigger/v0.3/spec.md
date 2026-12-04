# SearchTrigger v0.3 — Pulso TopBar launcher

## Authority and scope

- Base: [#99 v0.2 implementation and contract identity](../v0.2/implementation.md).
- Delta: [Wave 2 adoption](../../../proposals/website-vi/pulso-parity-wave-2.md) and [L18–L19](../../../../odd/tasks/pulso-parity.md#log). New expected-design capture hashes are pending.

- **Snapshot identity:** `version: v0.3`; `contentSHA256: e04f6cfc25ea9deb8fb2d805da352de90b2167b8edd0e63058620e1dd153f557`; `visualHashes: Pending`; `approvalReference: L18 (approved delta), L19 (implementation)`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/99`; `latestPublishedComment: Pending`.
- **Hash definition:** SHA-256 of the UTF-8 payload from `## 1. Purpose and scope` through EOF, including its final LF.

## 1. Purpose and scope

Reuse the native launcher only in the Pulso TopBar composition. Do not restyle standalone wells, CommandPalette, a search field or the portalled mobile sheet.

## 2. Anatomy and composition

The existing button owns the launcher paint; the original Icon, text and optional decorative Kbd remain. No wrapper or interaction dependency is added.

## 3. Public API

No changes to props, defaults or conventions (`accessible-name`, `keyboard-shortcut-hint`, `compact-presentation`). Keep `eg-search`, native forwarding, ref, Slot compatibility and supported layout-only className.

## 4. Behavior

The host still owns opening and shortcut registration. Compact retains the name without visible label or Kbd. Only a certified document root permits translucency for the fixed launcher; otherwise use near-black backing. Disabled behavior is unchanged.

## 5. Accessibility

Maintain the native name, focus, keyboard and disabled promises. Normal focus remains independent of the decorative line. Forced colors use system paint and a separate outline; touch dimensions and reduced-motion behavior remain in force.

## 6. Appearance

On the certified TopBar stack: white .05, white .07 rim, neutral-500 ink, no bevel, image, blur or inset shadow. Enabled hover uses red .45 and secondary ink (P:7–8,10,102–105; M:997–1000). Without capability, supported backdrop optics or allowed transparency, use opaque near-black. Preserve the well in Grafito, outside TopBar and in portalled sheet content. No stylesheet or extra implementation module.

## 7. Acceptance

| ID | Promise | Check |
| --- | --- | --- |
| SEARCH3-01 | Named launcher has solid/system fallback, guarded .05 fill and independent hover/focus paint. | Public launcher rendering in TopBar and CSS review. |
| SEARCH3-02 | Name, compact/shortcut, disabled and standalone well are unchanged. | Existing SearchTrigger and TopBar regressions. |

Expected-design provenance: P/M in the approved proposal. Visual conformity: **Not evaluated**.

## Amendment (#698 S1, 4 December 2026)

Pulso glass no longer waits on `prefers-reduced-transparency`. The recipes were gated by `@media (not (prefers-reduced-transparency: reduce)) and (not (forced-colors: active))`, which is false in browsers without the feature (Firefox), so the opaque fallback always won there ([#698](https://github.com/egdev6/egdev-design-system/issues/698) item 1). It covers the TopBar-only launcher fill. Glass now applies by default inside the existing bound and support gates; `(prefers-reduced-transparency: reduce)` restores the opaque fill, `(forced-colors: active)` restores system paint, and both together keep system paint. Each override repeats the glass selector and variant chain, so it has the same specificity and is emitted later; one media list covers both preferences where the opaque and system values are the same. A scratch real-browser comparison (Chromium 159 and Firefox 159; rest, hover, active and keyboard focus; bounded, unbounded and Grafito hosts; each combination of normal, reduced transparency and forced colors) found no resolved-style difference in Chromium and Firefox 159 without the media feature resolving like Chromium. It is not a committed test. Grafito, unbounded Pulso hosts, the no-filter fallback and every other value are unchanged. This is an amendment, not a new snapshot: the identity above stays that of the approved version. Evidence: `packages/ui/src/test/glass-gate-form.test.ts`, `packages/ui/src/test/pulso-glass-gate.css.test.ts` and `SearchTrigger.test.tsx`.
