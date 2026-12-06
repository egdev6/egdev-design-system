# ArticleFeature v0.4 — Pulso glass, generated cover and featured tag

## Authority and scope

- Base: [v0.1](../v0.1/spec.md), [v0.2 description](../v0.2/approval.md) and [v0.3 cover mark](../v0.3/spec.md). All promises not amended here remain in force.
- Scoped change: [#688](https://github.com/egdev6/egdev-design-system/issues/688), [T2 / S2, S4, S6](../../../../odd/tasks/pulso-glass-688.md#specs). The task handoff applies the [L19](../../../../odd/tasks/pulso-parity.md#log) plan-in-change precedent; the [plan](implementation-plan.md) ships beside this spec. This is not a new visual adoption or convention approval.
- Color-only follow-up: [Featured tag ink amendment](brand-ink-amendment.md).
- **Snapshot identity:** `version: v0.4`; `contentSHA256: e190b053e96e2b179fb973ca165275873cd82209adf36bafe4d53c88e2b7add6`; `visualHashes: Pending`; `approvalReference: #688 T2 implementation handoff (scoped delta)`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/280`; `latestPublishedComment: Pending`.
- **Hash definition:** SHA-256 of UTF-8 bytes from the exact `## 1. Purpose and scope` heading through EOF, including its final LF.

## 1. Purpose and scope

Reuse ArticleFeature and its cover in `@egdev/ui`. Under the Pulso document register, replace the warm reading-card finish and generated well paint and soften the featured flag. Do not fork the card, add a public variant or restyle generic Surface or Badge.

## 2. Anatomy and composition

The whole-card link stays a single anchor, or a single consumer anchor through Radix Slot. Keep the existing cover, AspectRatio reservation, decorative word and optional mark, media branch, context row, heading, description and paint-only action. Paint the existing generative plate and its bottom edge, not the PhotoFrame, and keep the existing Badge node as the optional overlay on either branch. No new wrapper, part marker or selector API.

## 3. Public API

Keep the native and slotted branches, cover inputs, naming, rank, defaults, native forwarding, exports and layout-only `className` merging. No prop, ref or event is added. `badge` still takes a caller-supplied label, omits blanks and retains the brand-solid Badge composition; only the cover's Pulso presentation changes.

Retain the [registry](../../../../skills/_shared/prop-naming.json) usages: `slot-composition`, `heading-title`, `heading-level`, `heading-eyebrow`, `content-description`, `card-link-action-label` and `content-detail` for ArticleFeature; `cover-badge` (the existing scoped `badge` exception), `decorative-cover-word` and `decorative-cover-mark` for ArticleFeatureCover.

## 4. Behavior

Only `<html data-eg-register="pulso">` selects the amendment. Use [Surface v0.2](../../surface/v0.2/spec.md) on the anchor, with the same bound, filter support and preference gates. A descendant-only register, an absent register or another register keeps the old finish. Hover retains the brand rim without bringing back the tonal fill; no new hover glow, movement or target. Media still wins over generative inputs. It receives neither the gradient nor the bottom edge; its featured flag uses the opaque fallback even in a bounded host because the bound does not certify foreground imagery.

## 5. Accessibility

Keep the same accessible name, decorative hiding and native Tab/Shift+Tab and Enter behavior. The decorative rim is not a focus indicator. Under Pulso, use an independent token-backed focus outline, with system Highlight in forced colors. Follow the [Wave 2 backdrop and contrast gate](../../../proposals/website-vi/pulso-parity-wave-2.md#contrast-proof-and-safety-gate); a host must not assert the backdrop bound over unreviewed content. Featured text carries the meaning independently of the tint.

## 6. Appearance

- **Shell (S2):** Surface's near-black fallback and bounded `--color-bg-glass`, `--color-alpha-red-22` rim, `--shadow-card` and `--blur-glass`. No tonal sheen, decorative shadow or blur in the opaque fallback. System paint in forced colors.
- **Generated cover (S2):** radial `80% 120% at 85% 0%` with `color-mix(in srgb, var(--color-primitive-red-neon) 35%, transparent)` to transparent at `60%`, over a `160deg` linear gradient from `--color-primitive-neutral-900` to `--color-primitive-neutral-950` at `55%` and `--color-bg-deep` (`--logo-red-shade`) at `140%`. The plate has a bottom-only `--border-width` (1px) edge using `--color-alpha-red-22`. The gradient is internally opaque and does not sample the backdrop. Without color-mix support it reduces to the opaque near-black plate, and forced colors remove the gradient and use system paint.
- **Featured tag (S4):** the cover's own Badge gets `--color-primitive-red-200` ink and `--color-alpha-red-22` border. Use `--color-alpha-red-12` on a generated cover with the same usable-glass gate as Surface; otherwise back the tag with opaque `--color-primitive-neutral-950`. In forced colors use Canvas and CanvasText. No change to other Badges; TipCard's category stays solid neon with black ink.
- **Isolation (S6):** component-local static CVA and per-part `cn()`. Keep the existing six source-file roles. **No stylesheet**; a colocated test compiles the production CSS entry in memory.

### Expected-design visual reference

VIS-01: [#688's featured article and tag comparisons](https://github.com/egdev6/egdev-design-system/issues/688) and supplied `pulso.html` lines 86, 288–295, 1019–1022. The issue reports Chromium 1440 × 900 @2× crops; no approved comparable implementation capture. Review bounded/opaque shells, generated and media covers, and high-contrast focus separately. Visual conformity: **Not evaluated**.

## 7. Acceptance criteria

| ID | Promise | Check |
| --- | --- | --- |
| AF4-01 (S2/S6) | Both anchors carry the bounded Surface finish and retain a distinct focus indicator and opaque/system fallbacks. | Public render and production CSS checks; `PulsoGlass` story. |
| AF4-02 (S2/S6) | Only the generated cover gets the tokenized gradient and 1px red bottom edge; media and reservation survive. | Render branch tests and emitted CSS checks. |
| AF4-03 (S4/S6) | Only the cover flag softens; generated tint is gated, opaque/media and system paths remain readable, the tip category stays solid. | Rendered Badge classes, semantics and emitted CSS checks. |
| AF4-04 (S6) | Grafito and other registers retain the existing paint and behavior. | Base utility and root selector checks, existing regression cases. |

## Amendment (#698 S1, 4 December 2026)

Pulso glass no longer waits on `prefers-reduced-transparency`. The recipes were gated by `@media (not (prefers-reduced-transparency: reduce)) and (not (forced-colors: active))`, which is false in browsers without the feature (Firefox), so the opaque fallback always won there ([#698](https://github.com/egdev6/egdev-design-system/issues/698) item 1). It covers the generative cover's featured tag tint; the shell reaches the same gates through the Surface card recipe. Glass now applies by default inside the existing bound and support gates; `(prefers-reduced-transparency: reduce)` restores the opaque fill, `(forced-colors: active)` restores system paint, and both together keep system paint. Each override repeats the glass selector and variant chain, so it has the same specificity and is emitted later; one media list covers both preferences where the opaque and system values are the same. A scratch real-browser comparison (Chromium 159 and Firefox 159; rest, hover, active and keyboard focus; bounded, unbounded and Grafito hosts; each combination of normal, reduced transparency and forced colors) found no resolved-style difference in Chromium and Firefox 159 without the media feature resolving like Chromium. It is not a committed test. Grafito, unbounded Pulso hosts, the no-filter fallback and every other value are unchanged. This is an amendment, not a new snapshot: the identity above stays that of the approved version. Evidence: `packages/ui/src/test/glass-gate-form.test.ts`, `packages/ui/src/test/pulso-glass-gate.css.test.ts`, `ArticleFeature.test.tsx` and `ArticleFeature.css.test.ts`.
