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

## Amendment (#553, 4 December 2026)

SearchTrigger keeps a visible keyboard focus indicator in forced colors ([#553](https://github.com/egdev6/egdev-design-system/issues/553)). Outside the Pulso TopBar the ring is a box-shadow (`focus-visible:shadow-focus`), which `forced-colors: active` suppresses, and the recipe removes the outline (`focus-visible:outline-none`), so a focused launcher drew nothing; only the Pulso TopBar already carried its own forced-colors outline. Headless Chrome 148 with forced colors emulated resolved `box-shadow: none` and `outline-style: none` on the focused launcher (full and compact), in both the Grafito and the Pulso registers, so nothing was drawn.

- **Change.** The base recipe adds the four static utilities `forced-colors:focus-visible:outline-solid`, `forced-colors:focus-visible:outline-(length:--focus-width)`, `forced-colors:focus-visible:outline-offset-(--focus-offset)` and `forced-colors:focus-visible:outline-[color:Highlight]`, the set that Button, IconButton, Chip, Pagination and LiveBand already use, so the launcher gets the outline in Grafito and anywhere outside the Pulso TopBar. The existing Pulso TopBar rules carry the same values at a higher specificity and keep winning there; nothing about them changes.
- **Cascade.** Each rule has the same specificity as the `focus-visible:outline-none` it stands in front of and is emitted after it in the utilities layer, so it wins. `outline-solid` must stay in the set: the width utility restates `outline-style` from `--tw-outline-style`, which an outline removal sets to `none`.
- **Normal mode is unchanged.** Every added rule sits inside `@media (forced-colors: active)`; the four rules were already in the production stylesheet (Chip, Pagination and LiveBand emit them), so for this component no rule is added. The ring, the outline removal and every other class stay as they were.
- **Scope.** No prop, default, export, registry convention, token, dependency or stylesheet changes. This is an amendment, not a new snapshot: the identity above stays that of the approved version and is not recomputed for this appended section.

Evidence: `packages/ui/src/atoms/search-trigger/SearchTrigger.test.tsx` (`SearchTrigger forced-colors focus (#553)`): the public classes of the launcher in both sizes, the Pulso TopBar classes still present, the absence of any normal-mode outline utility, and the compiled rules with their cascade, including that the Pulso TopBar rules out-rank the new base rules with identical declarations. RED before the change: 1 of the 5 new tests failed (the public-class assertion failed, while the stylesheet assertions passed because the four compiled rules already existed); GREEN after it: all 21 tests of the file pass. A scratch real-browser comparison (Chrome 148, forced colors emulated over CDP, real keyboard focus; the real components rendered with the production stylesheet and tokens; the base is the previous commit) over 43 scenarios in Grafito and Pulso found every normal-mode state identical across up to 856 computed properties, focused and at rest, and in forced colors only outline properties changed, the focused launcher resolved `solid`, 2px, offset 2px in the `Highlight` system color after the change; inside the Pulso TopBar its resolved style is identical before and after. It is not a committed test. Real Windows High Contrast themes and visual conformity: **Not evaluated**.
