# Badge v0.2 — Pulso soft brand tag

## Authority and scope

- Base: [Badge v0.1, #52](../v0.1/implementation.md).
- Delta: [Wave 2 adoption](../../../proposals/website-vi/pulso-parity-wave-2.md) and [L18–L19](../../../../odd/tasks/pulso-parity.md#log). New expected-design capture hashes are pending.

- Color-only follow-up: [Brand ink amendment and contrast evidence](brand-ink-amendment.md).

- **Snapshot identity:** `version: v0.2`; `contentSHA256: 8e606f69beaa4bc78dd1802612a2e0a0b5d70841fd572413fc39228c23e7e9c8`; `visualHashes: Pending`; `approvalReference: L18 (approved delta), L19 (implementation)`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/52`; `latestPublishedComment: Pending`.
- **Hash definition:** SHA-256 of the UTF-8 payload from `## 1. Purpose and scope` through EOF, including its final LF.

## 1. Purpose and scope

Reuse the brand soft Badge in the documented NowCard status slot. No general Badge tone or solid TipCard treatment changes.

## 2. Anatomy and composition

The existing span and optional decorative icon retain their order. The NowCard status slot remains consumer supplied and keeps its existing marker and wrapper behavior.

## 3. Public API

Keep `tone="brand"` with soft treatment (the existing default). No new props, exports or registry conventions; other tones and variants are unchanged.

## 4. Behavior

Only the named brand soft tag responds to the Pulso backdrop capability. Badge remains passive, with no tab stop, announcements or inferred actions. Outside the named composition the existing recipe applies.

## 5. Accessibility

The label, not just color, carries the status. The icon remains decorative. An uncertified backdrop uses solid near-black with contrasting raised red ink; forced colors use system paint. No motion is added.

## 6. Appearance

Use red .12, a red .22 rim and red-200 ink; no bevel, image, blur or inset (P:9–10,86; M:74–79). Gate tint on the approved root/local backdrop and transparency/support conditions. Keep the rim in the opaque fallback. The solid neon and black-ink TipCard badge is unchanged (P:262). No stylesheet or extra implementation module.

## 7. Acceptance

| ID | Promise | Check |
| --- | --- | --- |
| BADGE2-01 | Named tag emits bounded tint, opaque/system fallback and no edge shadow. | Public Badge/NowCard slot assertions and emitted CSS. |
| BADGE2-02 | Other tones, TipCard solid and Grafito retain their paint and passive behavior. | Focused component regressions and story. |

Reference: P/M in the approved proposal. Visual conformity: **Not evaluated**.

## Amendment (#698 S1, 4 December 2026)

Pulso glass no longer waits on `prefers-reduced-transparency`. The recipes were gated by `@media (not (prefers-reduced-transparency: reduce)) and (not (forced-colors: active))`, which is false in browsers without the feature (Firefox), so the opaque fallback always won there ([#698](https://github.com/egdev6/egdev-design-system/issues/698) item 1). It covers the NowCard status tag tint. Glass now applies by default inside the existing bound and support gates; `(prefers-reduced-transparency: reduce)` restores the opaque fill, `(forced-colors: active)` restores system paint, and both together keep system paint. Each override repeats the glass selector and variant chain, so it has the same specificity and is emitted later; one media list covers both preferences where the opaque and system values are the same. A scratch real-browser comparison (Chromium 159 and Firefox 159; rest, hover, active and keyboard focus; bounded, unbounded and Grafito hosts; each combination of normal, reduced transparency and forced colors) found no resolved-style difference in Chromium and Firefox 159 without the media feature resolving like Chromium. It is not a committed test. Grafito, unbounded Pulso hosts, the no-filter fallback and every other value are unchanged. This is an amendment, not a new snapshot: the identity above stays that of the approved version. Evidence: `packages/ui/src/test/glass-gate-form.test.ts`, `packages/ui/src/test/pulso-glass-gate.css.test.ts` and `Badge.test.tsx`.
