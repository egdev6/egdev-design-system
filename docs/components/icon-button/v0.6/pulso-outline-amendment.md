# IconButton v0.6 — Pulso outline treatment (#698 S2)

- **Version / status:** v0.6 — implemented from the #698 owner decision ([`odd/tasks/pulso-698.md`](../../../../odd/tasks/pulso-698.md), L2: "pues vamos con la 698"), with the plan in the commit under the owner's waiver in L19 of the [pulso-parity record](../../../../odd/tasks/pulso-parity.md#log). The owner reviews it in the pull request. It uses the one Pulso-scoped token the owner approved in [L3](../../../../odd/tasks/pulso-698.md#log) (`--color-bg-pulso-icon-button`, §4) and authorizes no other token, dependency, registry or publication change.
- **Amends:** the Pulso-register appearance of `variant="outline"` only. The v0.3 outline recipe stays the Grafito contract; [v0.5](../v0.5/press-feedback-amendment.md) press feedback, the v0.4 hit area, the v0.2 no-hover-motion rule and the public API are unchanged.
- **Snapshot identity:** `version: v0.6`; `contentSHA256: 2c1b2475b403ef4c6d95d07457c489781c8a13a290d02b33d19148035c01fc1b`; `visualHashes: Pending`; `approvalReference: owner L2 (odd/tasks/pulso-698.md), plan waiver L19 (odd/tasks/pulso-parity.md)`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/57`; `latestPublishedComment: Pending` (unpublished; the latest remote history was not checked). The request is [#698](https://github.com/egdev6/egdev-design-system/issues/698) item 2.
- **Hash definition:** SHA-256 of the UTF-8 payload from the line-start `## 1. Purpose and scope` through EOF, with LF line endings and the final LF.

## 1. Purpose and scope

Under the Pulso register the round outline IconButton (for example in SocialLinks) read burgundy: `--color-surface-1` (`#200C12`) plus the top sheen, a white .14 line and a two-layer shadow. Pulso `.hs` (`pulso.html:669-673`) is a flat white .03 fill, a white .07 line and no shadow. This version gives `outline` that treatment inside the Pulso document root, for every outline IconButton there (SocialLinks, and the outline buttons inside ShortcutRecorder and AttachmentField). Grafito and every other register resolve exactly as before, and so do ghost, primary and secondary. No prop, default, semantics, geometry, hit area, motion, dependency or stylesheet changes, and no token other than the owner-approved Pulso-scoped fill of §4; the stable `eg-icon-btn` root and the six-file shape stay.

## 2. Appearance in the Pulso register

| State | Reference (`pulso.html`) | Token or utility | Notes |
| --- | --- | --- | --- |
| Rest line | white .07 (`--border-subtle`) | `--color-border-subtle` | Replaces the white .14 line. |
| Rest fill | white .03 | `--color-bg-pulso-icon-button` inside bounded glass; `--color-primitive-neutral-950` (near-black) elsewhere | Translucent only where the document bounds the backdrop; see §3. The token is Pulso-scoped and owner-approved (L3, §4). |
| Rest sheen and shadow | none | `bg-none`, `box-shadow: none` | The Grafito sheen and two-layer shadow are removed. |
| Hover line | red .45 (`--r45`) | `--color-border-brand` | Same value as the Grafito hover line, restated above the Pulso rest line. |
| Hover fill | red .10 (`--r10`) | `--color-bg-brand-subtle` inside bounded glass; near-black elsewhere | Text becomes `--color-fg-default` and the icon the brand neon, both unchanged. The Grafito hover glow is removed. |
| Pressed | not in the reference | flat near-black fill under the unchanged `--shadow-btn-pressed` | The reference has no pressed state; v0.5 press feedback keeps its inset shadow, and the fill never turns burgundy. |
| Focus | white ring with a canvas gap | `--shadow-focus` | Restated explicitly: the resting "no shadow" would otherwise out-rank the Grafito `focus-visible` shadow. |
| Disabled | unchanged | unchanged | Resting paint at opacity .45, as in Grafito. |

**Not adopted.** The reference hover lift (`transform: translateY(-2px)`): v0.2 retired hover motion and v0.5 keeps the root still on hover and press, so the root never moves. No new motion, size or hit-area change.

## 3. Gate form and cascade

Glass follows the positive form of [#698 S1](../../../MATERIAL.md#proposed-pulso-glass-amendment): the translucent fills apply by default inside the existing bounded-backdrop gate (`data-eg-pulso-glass="bounded"` on the element or an ancestor) and the `@supports (backdrop-filter …)` gate. `@media (prefers-reduced-transparency: reduce)` restores the opaque near-black fill, `@media (forced-colors: active)` restores `ButtonFace`, and both together keep `ButtonFace`. Each override repeats the glass selector and variant chain, so it has the same specificity and is emitted later. Outside the bounded gate, the opaque near-black fill is the default; an unbounded backdrop is never translucent.

Every added class is scoped to `:root[data-eg-register=pulso]` and lives in a `compoundVariants` entry for `outline` in `types.ts`. Each state restates its rule above the Grafito state rule it replaces, by specificity and not by source order: the hover fill and glow and the pressed fill out-rank their Grafito counterparts, the hover line out-ranks the Pulso rest line, the Material press shadow still out-ranks the resting "no shadow", and the Pulso focus ring out-ranks both. Tests assert each pairing.

## 4. Token decision (owner-approved, L3)

The owner approved one new Pulso-scoped token for this fill ([L3](../../../../odd/tasks/pulso-698.md#log), 4 December 2026: "Crear los dos tokens nuevos bajo pulso"): `--color-bg-pulso-icon-button: rgba(255, 255, 255, .03)`, declared once in the Pulso scope of `packages/tokens/src/theme.css`, so Grafito never resolves it. The glass rule reads it through the static `bg-[color:var(--color-bg-pulso-icon-button)]` utility. The first draft reused `--color-bg-pulso-topic` by value (documented for the Think topic group) because it was the only existing token with that value; the owner chose a dedicated, role-named token instead, so IconButton and the topic group can move independently. The Table precedent `bg-fg-default/3` was not adopted. No other token, value or dependency is added or changed.

## 5. Acceptance

| ID | Promise | Check |
| --- | --- | --- |
| IB6-01 | In the Pulso register the resting outline is a white .07 line over a flat fill, with no sheen and no shadow. | `icon-button-pulso.css.test.tsx` on the public button and the production stylesheet. |
| IB6-02 | Hover takes the red .45 line and drops the glow; inside bounded glass it also takes the red .10 fill. Press keeps its shadow over a flat fill; the focus ring is never removed. | Same file (emitted declarations and specificity pairings); glass rows in `pulso-glass-gate.css.test.ts`. |
| IB6-03 | Translucent fills apply only inside bounded glass with backdrop support; reduced transparency and forced colors restore opaque and system paint. | Glass gate table rows `IconButton outline fills`. |
| IB6-04 | Grafito outline classes, the other treatments, geometry, hit area, motion and the public API are unchanged. | The same file's preservation test and the existing IconButton suite. |
| IB6-05 | The rest glass fill reads `--color-bg-pulso-icon-button`, declared once with the white .03 value in the Pulso scope only; no reused topic or chip token remains. | `icon-button-pulso.css.test.tsx` (token test), the `IconButton outline fills` row of `pulso-glass-gate.css.test.ts` and the tokens contract tests. |

## 6. Plan (in the commit; owner waiver L19)

Surfaces: `packages/ui/src/atoms/icon-button/types.ts` (one `compoundVariants` entry and one JSDoc sentence), `IconButton.stories.tsx` (`PulsoOutline`), `packages/ui/src/test/icon-button-pulso.css.test.tsx`, two rows and one named declaration in `pulso-glass-gate.css.test.ts`, and the `css-output.ts` helper with its own tests. No hook, component, index or stylesheet change; the token itself was added to `packages/tokens/src/theme.css` (with its parity fixture and contract test) under L3. RED: render the public outline button and require the Pulso classes, their emitted declarations and the specificity pairings. GREEN: add the `compoundVariants` entry. PRESERVE: the full existing IconButton suite (the six-file shape, hover and press stillness, Slot and disabled behavior) and the pinned Grafito outline classes.

## 7. Evidence and parent integration

RED: the new tests failed before the change (four IconButton assertions and the two glass rows reported the Pulso classes as absent). GREEN: `pnpm test packages/ui/src/atoms/icon-button packages/ui/src/atoms/photo-frame packages/ui/src/organisms/top-bar packages/ui/src/test packages/ui/src/molecules/social-links` passed except one row that belonged to another work unit (the LanguageSwitcher current-link glass row, while that recipe was being changed); `pnpm typecheck` and `pnpm lint` were clean. A scratch real-browser run (Chromium 159 over CDP, fixture rendered from the real component with the production stylesheet, not a committed test) resolved, in a bounded host: rest `rgba(255, 255, 255, .03)` fill and `rgba(255, 255, 255, .07)` line with no image or shadow; hover `rgba(255, 0, 54, .10)` fill, `rgba(255, 0, 54, .45)` line and white text; press a near-black fill with the inset shadow; keyboard focus the white ring with the canvas gap (`0 0 0 2px #000, 0 0 0 4px #fff`). An unbounded host and reduced transparency resolved the near-black fill in every state, and forced colors resolved system paint. The same fixture without `data-eg-register` resolved identically with the previous and the new stylesheet (rest, hover, press and focus), so Grafito is unchanged.

**L3 token swap (4 December 2026).** RED: with the tests moved to `--color-bg-pulso-icon-button` and the implementation still on `--color-bg-pulso-topic`, `pnpm exec vitest run packages/ui/src/organisms/section-nav packages/ui/src/organisms/top-bar packages/ui/src/test packages/ui/src/molecules/list-item/PulsoGlass688.css.test.tsx --maxWorkers=2` exited 1 with 7 failed and 163 passed; two of the failures were IconButton's (the `IconButton outline fills` row of `pulso-glass-gate.css.test.ts` and the new token test in `icon-button-pulso.css.test.tsx`, because the public button lacked the class). GREEN: after the one-utility swap in `types.ts`, the same command extended with `packages/ui/src/atoms/icon-button packages/ui/src/molecules/language-switcher packages/ui/src/molecules/social-links` exited 0 with 13 files and 264/264. A scratch Chromium 148 pass over the built stylesheet and tokens (static fixture from the real recipe classes, not a committed test) resolved, inside a `data-eg-pulso-glass="bounded"` host, the rest fill `rgba(255, 255, 255, 0.03)`, the line `rgba(255, 255, 255, 0.07)`, no shadow and no image; outside the host `rgb(10, 10, 10)`; and without `data-eg-register` `rgb(27, 28, 32)` with the Grafito sheen and shadow, identical to the result of the pre-#698 stylesheet. Visual conformity to approved captures: **Not evaluated**.

Parent integration (T3 of the #698 record):

- The IconButton usage source revisions in the prop-naming registry are refreshed for `types.ts`; no prop changed, only the `variant` description gained one sentence, and the system artifact is regenerated.
- `'PulsoOutline'` sits between `'AsChildLink'` and `'RawSvg'` in the IconButton story-name list of `packages/ui/src/lib/storybook-docgen.test.ts`.
- `scripts/package-exports.test.mjs` scans only the `variants` axes of `icon-button/types.ts`, so it does not cover the `compoundVariants` classes; their emission is covered by the production-stylesheet tests above.
- `packages/ui/src/test/css-output.ts` is a test helper, not a test file, so `vite-plugin-dts` would have emitted `dist/test/css-output.d.ts`; `src/test/**` is now excluded in `packages/ui/vite.config.ts`, and `pnpm build` leaves no `packages/ui/dist/test`.
