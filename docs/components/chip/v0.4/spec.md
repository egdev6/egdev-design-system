# Component contract — Chip v0.4: Pulso static compositions

- **Amends:** [Chip v0.3](../v0.3/spec.md) in the named static paint only. Canonical component issue [#55](https://github.com/egdev6/egdev-design-system/issues/55).
- **Approval:** [Wave 2](../../../proposals/website-vi/pulso-parity-wave-2.md) and [L18–L19](../../../../odd/tasks/pulso-parity.md#log). New expected-design capture hashes are pending.

- **Snapshot identity:** `version: v0.4`; `contentSHA256: 9678556438315ee5814ed914f03af51d86977ddac65637c4b6362a9fc215b5fd`; `visualHashes: Pending`; `approvalReference: L18 (approved delta), L19 (implementation)`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/55`; `latestPublishedComment: Pending`.
- **Hash definition:** SHA-256 of the UTF-8 payload from `## 1. Purpose and scope` through EOF, including its final LF.

## 1. Purpose and scope

Reuse the existing static Chip for the evidenced ProjectCard tags and editorial topic group. Do not globalize flat paint to other static chips or change the site-owned Think layout.

## 2. Anatomy and composition

The existing passive span, children and optional decorative icon stay in place. The approved card tags use the existing ProjectCardTags part; editorial topics use the introductory NotesBoardSide as shown in NotesBoard's Topics story. No new marker is required.

## 3. Public API

No prop, default, slot, ref, export or registry convention changes. Static mode remains `mode="static"`; other modes and the shared `chipVariants` API retain their contracts.

## 4. Behavior

Only the named static compositions attach the paint in a Pulso document. They do not gain any interactive behavior. The root/local backdrop capability enables the translucent fill; unqualified surfaces use the opaque fallback.

## 5. Accessibility

Keep the native span semantics and the host's list structure. No Tab stop, pressed state or status role is added. Use secondary ink on bounded or opaque paint and system ink/line in forced colors.

## 6. Appearance

Static card tags use white .04 (P:82); editorial topics use white .03 (P:239–240). Both use the white .07 line, no image, bevel, shadow or filter, and unchanged geometry. If the backdrop cannot be qualified, transparency is reduced or filter support is absent, use opaque near-black. No stylesheet or extra implementation module.

## 7. Acceptance

| ID | Promise | Check |
| --- | --- | --- |
| CHIP4-01 | Named compositions resolve separate fills with the root/backdrop and preferences gate. | Static Chip DOM and production CSS output. |
| CHIP4-02 | Passive structure and other modes, ordinary static paint, and Grafito are preserved. | Public mode regressions and scoped story. |

Reference: P/M in the approved proposal. Visual conformity: **Not evaluated**.

## Amendment (#698 S1, 4 December 2026)

Pulso glass no longer waits on `prefers-reduced-transparency`. The recipes were gated by `@media (not (prefers-reduced-transparency: reduce)) and (not (forced-colors: active))`, which is false in browsers without the feature (Firefox), so the opaque fallback always won there ([#698](https://github.com/egdev6/egdev-design-system/issues/698) item 1). It covers the static Chip fills inside ProjectCard tags and NotesBoard topics. Glass now applies by default inside the existing bound and support gates; `(prefers-reduced-transparency: reduce)` restores the opaque fill, `(forced-colors: active)` restores system paint, and both together keep system paint. Each override repeats the glass selector and variant chain, so it has the same specificity and is emitted later; one media list covers both preferences where the opaque and system values are the same. A scratch real-browser comparison (Chromium 159 and Firefox 159; rest, hover, active and keyboard focus; bounded, unbounded and Grafito hosts; each combination of normal, reduced transparency and forced colors) found no resolved-style difference in Chromium and Firefox 159 without the media feature resolving like Chromium. It is not a committed test. Grafito, unbounded Pulso hosts, the no-filter fallback and every other value are unchanged. This is an amendment, not a new snapshot: the identity above stays that of the approved version. Evidence: `packages/ui/src/test/glass-gate-form.test.ts`, `packages/ui/src/test/pulso-glass-gate.css.test.ts` and `Chip.test.tsx`.
