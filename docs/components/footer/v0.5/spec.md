# Component contract — Footer v0.5

Status: Approved by the owner on 2026-11-30 (spec and implementation plan, odd/tasks/website-backlog-v2.md, L14).

- **Request:** [#611](https://github.com/egdev6/egdev-design-system/issues/611), [website backlog T7, S1–S5](../../../../odd/tasks/website-backlog-v2.md#specs).
- **Approval / recovery:** This draft amends only the motto treatment in [v0.4](../v0.4/spec.md), with its [recorded approval](../v0.4/approval.md) and inherited contracts. Earlier approvals do not cover this delta. The [companion plan](implementation-plan.md) is a conditional draft, not an approval request for code.
- **Current situation:** React source, public exports and the register branches were inspected. The reference copy, source revision and captures were not inspected; the measure token and visual adoption are pending.
- **Snapshot identity:** `version: 0.5`; `contentSHA256: Pending before finalization`; `visualHashes: VIS-01 → Pending; VIS-02 → Pending`; `approvalReference: Pending`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/293`; `latestPublishedComment: Pending`. #611 is the request, not a new canonical component issue.
- **Hash definition:** SHA-256 of the UTF-8 payload from `## 1. Purpose and scope` through EOF, including the final LF; metadata above it is excluded. Approval must identify the exact payload and any adopted visual hashes.

## 1. Purpose and scope

Make the supplied motto a compact, naturally wrapped display passage on the website: use the existing section title step (64 CSS px at the agreed wide reference) and a short reading measure, so the supplied reference sentence reads across three lines. The reported difference in overall footer height motivates the change; height remains content-driven. There is no three-line clamp, authored line-break requirement, minimum height or fixed footer height. Different copy, fonts and viewport widths may wrap differently.

**Cataloging draft — variant by document register, with existing Text composition.** Footer remains an organism in `@egdev/ui`: it coordinates the site boundary, motto, named navigation, brand, social and legal regions. [`FooterMotto`](../../../../packages/ui/src/organisms/footer/Footer.tsx) and [`FooterMottoProps` / `footerMottoVariants`](../../../../packages/ui/src/organisms/footer/types.ts) expose a non-interactive Text slot and stage spacing, not a motto font or measure. [`Footer.stories.tsx`](../../../../packages/ui/src/organisms/footer/Footer.stories.tsx) currently supplies `Text variant="display"`; the [public barrel](../../../../packages/ui/src/index.ts) exports Footer, its parts and Text. With [#612](../../../proposals/website-v/612-web-type-scale.md), `display` is much larger at wide widths. Reusing `Text variant="section"` meets the size; unchanged Footer does not supply the short measure. Recommend a local, register-scoped measure on the existing motto part. Repeating consumer styling would make that measure a site patch rather than a supported recipe. No extraction, Text API change, new component or width mode is needed.

Reopen [v0.4's scope and non-goals](../v0.4/spec.md#1-purpose-and-scope) only for the website motto measure and, if confirmed, its single new token. Keep the existing wrapper geometry, hairlines and Material contract; aligning all wrapped regions to TopBar's usable column in #616 is not part of #611. Renaming a navigation column and supplying social profiles are website data changes, not defaults or migrations in the system.

## 2. Anatomy and composition

| Part | Element and role | Treatment |
| --- | --- | --- |
| `Footer` and optional wrapper | Native `footer` (use outside sectioning content for `contentinfo`); existing `div.eg-footer__wrap` only when `wrap` is true and a part renders | Same full-width root, background ownership and gutter/wrapper behavior as v0.4. |
| `FooterMotto` | Existing passive stage `div.eg-footer__stage`; one consumer-supplied non-interactive `Text` | The Text remains a paragraph in the recommended composition; supply its copy, optional trailing accent and existing `variant="section"`. Only this stage's direct Text root is subject to the Pulso measure. |
| Grid, navigation, social and legal | Existing parts in their v0.4 order | Preserve names, optionality, Link `quiet`, and consumer content. |

No own Radix primitive: this is passive layout and native navigation through Link. No new marker, wrapper or slot. Preserve `eg-footer`, `eg-footer__wrap`, `eg-footer__stage`, `eg-footer__grid`, `eg-footer__legal`, `footer-brand` and existing composed component markers. Do not emit the historical `.eg-footer__motto` marker or style by ID.

## 3. Public API

| Existing input | Type and rule | v0.5 use |
| --- | --- | --- |
| `FooterMotto.children` | Required `ReactElement`; one non-interactive Text | Consumer chooses the Text recipe. `section` is the recommended Pulso composition, not an injected prop or a new default. No cloning or child-prop rewriting. |
| `Footer.wrap` | Optional `boolean`, default `false` | Unchanged. Motto measure is independent of the centered wrapper. |
| `Footer.register` | Optional `'none' \| 'grafito'`, default `none` | Unchanged root paint: `none` leaves the background to the host. This is not the document register. |

**Naming:** [Registry](../../../../skills/_shared/prop-naming.json) and [generated view](../../../prop-naming.md) reuse `section-content-wrap` (`wrap`), `section-register` (`register`) and `visual-treatment` (existing `Text.variant`); no new or renamed own prop, value, alias, exception or naming approval. `FooterProps` and `FooterMottoProps` were reviewed in `packages/ui/src/organisms/footer/types.ts` at `sha256:017dce7c459ba86411857a9a1c5c6be4980ad78e0fbe13f342796b5dfd9dbe6f`. Refresh existing usage revisions if that file changes; do not broaden the conventions.

Native props and per-part forwarding stay as in v0.4. No own ref, `asChild`, callback, state or change to named exports. Omitted/unknown document register values use the existing app composition and Grafito/×0.8 tokens; a nested attribute is not opt-in. React 18/19 consumption is a planned check.

## 4. Behavior

| Condition | Outcome | Event |
| --- | --- | --- |
| `<html data-eg-register="pulso">` with a direct Text in `FooterMotto` | Constrain the Text's own box, not the stage or columns. It wraps in flow without clipping or truncation. Text content and accent policy stay consumer-owned. | None |
| No motto, or document register absent/unknown | No new node; without opt-in there is no v0.5 measure. A class or `register` prop on the Footer does not opt in. | None |
| Narrow width, longer translation or zoom | Measure is a maximum, bounded by available width; no assumed number of lines or hard breaks. The existing grid breakpoint and order stay intact. | None |

No own `data-state`, measurement script or special handling for the website's wording. A typography change does not reassign navigation, resolve a destination or invent a social list.

## 5. Accessibility

No heading rank or landmark is added for the motto; it is readable text in document order. Keep names, `aria-current`, `useId` relationships, Link `quiet` and native Tab/Shift+Tab/Enter behavior for the navigation. The 44.8 CSS px Footer-owned link target recipe and visible focus remain; check that reflow does not clip focus. The host owns contrast over its backdrop and the semantics and target geometry of supplied brand/social/legal controls. No announcement, motion or new transparency treatment.

## 6. Appearance

- **Typography:** `Text variant="section"` consumes #612's `--text-title-section` (`clamp(40px, 5.6vw, 64px)` under Pulso), not the fixed `--text-heading-section`. Keep this Text recipe's display family, weight, leading, accent and wrapping. Do not retune a shared step or replace the whole footer's typography.
- **Measure:** Proposed `--container-footer-motto: 18ch` in the existing Pulso scope of `packages/tokens/src/theme.css` — **pending owner confirmation** of name, role and value. Neither `--container-quote-pull` (40ch) nor `--container-prose` (65ch) in `feat/612-web-type-scale:packages/tokens/src/theme.css` describes a short display motto. Apply a static root-qualified utility in `footerMottoVariants` to the direct `.eg-text` child, setting its `max-inline-size` to the smaller of available width and the token; use available width if the token is unavailable. Resolve `ch` on the Text itself, not on a sans-serif stage. The cap belongs to this supported composition: a host can narrow the stage through its existing layout surface, but cannot enlarge the cap or replace Text typography through `className`.
- **Material / layout:** No new paint. Use `Footer register="none"` over the #608 website canvas; the v0.4 Grafito wash and its fallback are unchanged where explicitly requested. `wrap` still caps the padded wrapper with `--content-max` and `--gutter`; on the #612 branch it gives 1136 CSS px of inner width at a 1440 CSS px viewport, not TopBar's proposed 1200. Do not couple motto width to a wrapper redesign. Keep `cn()` layout merges at supported parts; no dynamic geometry, inline style or legacy edits.
- **Files:** Keep the six meaningful Footer files (`types.ts`, `useFooter.ts`, `Footer.tsx`, `Footer.test.tsx`, `Footer.stories.tsx`, `index.ts`). The hook already composes the stage; JSX and exports need no change. **No stylesheet.** No new internal module, dependency or Radix package.

### Expected-design visual reference

| ID | Proposed component-zone capture | Source and status |
| --- | --- | --- |
| VIS-01 | Pulso wide footer: compact three-line motto, then complete grid and legal row at natural height | #611 cites `egdev-foundation/reference-web/pulso.html` and `pulso-source.html` in egdev-website. Exact revision, copy, accent treatment, capture and scoped approval Pending. |
| VIS-02 | Same content reflows at narrow width without clipping links or focus | Proposed narrow comparison; source and capture Pending. |

Agree the fixture (propose 1440×900 and 390×844 CSS px), real copy, theme, fonts, browser/version, DPR, crop, motion/transparency and revision under the [capture guide](../../../design/README.md). Obtain separate read-only preview/capture authorization and adoption of actual hashes. No reference image or visual conformity is claimed; **Not evaluated**.

## 7. Acceptance criteria

| ID | Observable promise | Planned proof | Observed evidence |
| --- | --- | --- | --- |
| FT5-01 | With the agreed fonts and reference copy, Pulso Text uses the section display step and short token measure, wrapping to three lines in flow at the agreed wide viewport. | Built-CSS browser check of font, Text measure, actual line boxes and natural footer height; `PulsoMotto` / VIS-01. | Pending; token arithmetic only. |
| FT5-02 | Narrow and localized content reflows without truncation, horizontal overflow or obscured focus. The full-width root and v0.4 wrapper/grid retain their geometry. | Browser at 320/390 CSS px, around the 860px grid boundary and under zoom; wrapped and unwrapped examples, VIS-02. | Pending. |
| FT5-03 | Unopted apps and legacy consumers retain v0.4 behavior; the scoped measure affects no Text outside this stage. No extra heading, landmark, content or control. | Render named parts, missing motto and `wrap` states; compare computed app and Pulso styles with absent, unknown and nested-only attributes, including the same Text outside Footer. | Pending. |
| FT5-04 | The same contract ships in native and Tailwind consumer bundles; nav names, current page, focus and targets survive. | Static CVA scan and packed React 18.3.1/19.3.0 CSS, browser keyboard and hit tests; unchanged Docs defaults. | Pending. |

### Owner decisions

1. **Measure and ownership:** Recommend the scoped FooterMotto cap and confirm `--container-footer-motto: 18ch` separately, with existing `Text variant="section"` for the size. Alternative: keep measure consumer-owned and deliver a composition recommendation only; defer the system-owned cap. No unapproved value or app override.
2. **Baseline and height:** Recommend approving the real copy and a matched wide/narrow reference, then judging three lines and natural rhythm without a fixed overall height. If a separate vertical-spacing or column-alignment target is required, pause and scope it explicitly rather than stretching this change.

Stop at these gates: approve cataloging and the recoverable spec first, then decide the [implementation plan](implementation-plan.md) separately. No code, token, dependency, browser or publishing action is authorized by this draft.
