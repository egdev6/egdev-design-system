# Footer v0.5 — implementation plan (#611)

Status: Approved by the owner on 2026-11-30 (spec and implementation plan, odd/tasks/website-backlog-v2.md, L14).

## 1. Authority and order

[Footer v0.5 draft](spec.md) · [v0.4 plan precedent](../v0.4/implementation-plan.md) · [ODD T7, S1–S5](../../../../odd/tasks/website-backlog-v2.md#specs).

Plan the recommended option only. Confirm cataloging, the exact spec payload and `--container-footer-motto: 18ch` (name, role and value) separately; then seek approval of the exact plan and future edit scope. The spec digest, visual hashes and approvals are pending, not inferred from the previous version. If the owner chooses consumer-only measure, return a reduced plan; do not add a token by substitution. Recover the #608/#612 baseline (`feat/608-web-register` and `feat/612-web-type-scale`, the latter includes #608) and the implemented Footer v0.4 contracts before RED. No code, token changes, tool runs, captures or consumer migration are authorized by this draft.

## 2. Intended future edit surfaces and design

| Surface | Responsibility after approval |
| --- | --- |
| `packages/ui/src/organisms/footer/types.ts` | Scope a static utility in `footerMottoVariants` to the Pulso document root and the stage's direct `.eg-text` child. Limit its logical max size to available space and the token; do not constrain the whole stage. Document the composition on the existing `FooterMottoProps.children` field without changing its type or control policy. |
| `packages/ui/src/organisms/footer/useFooter.ts`, `Footer.tsx`, `index.ts` | Preserve existing roles and files. Reuse stage `cn()` composition, existing tree partition/wrapper and named exports; no change expected. Keep Link `quiet` and current-page forwarding. |
| `packages/ui/src/organisms/footer/Footer.test.tsx`, `Footer.stories.tsx` | Public composition test and preservation cases; `PulsoMotto` and narrow reflow examples. Reuse a real `Text variant="section"` paragraph with English copy (no preset site content). Keep `Default`, `Wrapped`, `Grafito` and existing layout-only overrides intact. |
| `packages/tokens/src/theme.css`, `packages/tokens/tests/pulso-typography.test.mjs` | Only with explicit token confirmation: declare and test the scoped measure. No app value, global alias or edit to generated `tokens.css`. Use the #608/#612 scoped extraction/build path. If it cannot handle the new name without broader changes, stop and report the exact missing surface. |
| `packages/ui/src/lib/storybook-css.test.ts`, `scripts/package-exports.test.mjs`, `scripts/package-consumption.test.mjs` | Pin the narrowed CSS selector, token declaration in native output, and effective packed composition. Use existing `compiled.css` source entry for `types.ts`; no new stylesheet, source glob or package import. |
| `skills/_shared/prop-naming.json`, generated `docs/prop-naming.md`; `packages/system/design-system.json` / `system.md`; `packages/ui/CHANGELOG.md` and `packages/tokens/CHANGELOG.md` | Review existing usage source hashes in the edited `types.ts`, regenerate the registry view, and refresh only affected derived API/CVA/token outputs if they differ. Document the narrow change and token in the appropriate existing release sections. No new convention, prop, dependency or export. |

Keep the six meaningful files; **No stylesheet** or new internal module. `FooterMotto` neither clones its child nor attempts to infer the font or line count. Width is a CSS max constraint on the Text box in its own font. If no authorized token is present the rule cannot impose the short cap. `wrap` still uses the same padded column. Do not make the motto change conditional on `wrap` or `Footer.register`, move the stage or adjust other regions' padding to match a screenshot.

## 3. Test-first sequence

| Slice | RED → GREEN | Preservation and evidence |
| --- | --- | --- |
| Scoped measure and output (FT5-01/04) | On the #608/#612 base, assert the short measure is missing from the scoped token output and the wide Text box is not capped in the actual compiled-CSS fixture; do not claim a DOM-only class assertion proves wrapping. After token approval, use the existing scope, add the utility in `types.ts`, build and repeat both checks. | Compare unchanged palette, typography tokens and `content-max` outside that one addition. Check fallback to available width in a fixture without the token. |
| Existing composition and reflow (FT5-02/03/04) | Pin one native motto paragraph and no extra wrapper or injected content. In the packed browser fixture show scoped computed sizing and use real fonts to verify the approved wide reference has three rendered lines. | Same Text outside the stage and unopted Footer are unaffected. Exercise `wrap` on/off, missing motto, both paint values, root hairlines, existing nav/`aria-current`/quiet links and target/focus. Test absent, unknown and nested-only opt-in. |

Record intended, reproducible failures and subsequent passes from the focused runner before broad checks. Preserve tests that cover the previously approved stage, root and part semantics; no full class snapshots. A fixture that fails to match the real copy/fonts is not a reason to insert `<br>` or loosen checks. Take unresolved reference fit to the owner.

## 4. Stories, metadata and captures

Keep typed Storybook autodocs using the installed renderer, with no `play`, manual `argTypes` or invented props/defaults. Isolate the Pulso story in a preview document with the real root attribute; do not leave register state on other stories. Keep `wrap` boolean, `register` select and the non-serializable motto child row with its disabled controller and reason. Check the real docgen/enhancer pipeline and actual widgets for affected rows; no central Storybook adapter changes.

After separate preview and capture authorization, verify FT5-01/02 on a comparable 1440×900 and 390×844 CSS px fixture, with fonts loaded and the approved real text and accent. Count line boxes, compare computed measure against the glyph-dependent cap, measure natural height without requiring the reported Pulso height, and inspect root and grid edges with legacy CSS loaded. Check 320 CSS px, widths around 860, long/localized copy, 200%/400% zoom, keyboard focus and targets. Record exact revision, crop, fonts, viewport, browser/version, DPR and settings; proposed PNGs and metadata go alongside the spec only if separately authorized. Site copy, renamed column and social seeding stay consumer work. Visual conformity remains **Not evaluated** until comparable approved captures exist.

**Implementation verification clarification (parent decision B).** Use a 47-character English motto in the packed browser fixture at 1440 × 900 CSS px. Check the three rendered lines and record the actual loaded font; test reflow separately. The actual website copy, approved fonts/accent, three-line reference fit and VIS-01/02 comparison remain at the owner's Storybook gate. See the [implementation evidence](implementation-evidence.md).

## 5. Planned verification (not run)

Run focused first, then only the separately authorized broader gates on the implementation base:

```sh
pnpm exec vitest run packages/ui/src/organisms/footer/Footer.test.tsx --maxWorkers=2 --no-cache --configLoader runner
pnpm typecheck
pnpm lint
pnpm props:docs
pnpm props:check
pnpm test:props
pnpm build
node --test packages/tokens/tests/pulso-typography.test.mjs packages/tokens/tests/token-contract.test.mjs
pnpm exec vitest run packages/ui/src/lib/storybook-docgen.test.ts packages/ui/src/lib/storybook-controls.test.ts packages/ui/src/lib/storybook-css.test.ts --maxWorkers=2 --no-cache --configLoader runner
pnpm artifact --check
pnpm system:check
pnpm test:package-exports
EGDEV_CONSUMER_OFFLINE=1 pnpm test:package-consumption
```

Run registry generation only if byte revisions change. Use `pnpm artifact --write` then `pnpm system:docs` only for authorized derived changes; run `pnpm test:artifact` and `pnpm test:system` if those outputs change. Recheck artifacts after the build. Verify emitted CSS and real packed React 18.3.1 and 19.3.0 consumers in native CSS (no Tailwind compiler) and with Tailwind, using supported imports. Isolated consumer installations require separate authorization and an available cache. Record command/results and browser observations separately; DOM, source and compilation are not visual proof.

## 6. Size, risk and stop

**Estimate: 230–340 authored changed lines** (scoped measure and token 20–35; tests/stories 90–130; packed checks, source revisions, release notes and evidence 120–175), plus derived artifacts. Natural wrapping depends on actual glyphs, copy and font loading. Stage selector specificity, app preservation and token native/Tailwind parity are the principal technical risks. If the cap cannot ship through the existing scan or does not fit approved reference copy, stop for a scoped decision rather than edit legacy CSS or the footer's height. No use of the independent TopBar alignment change to force a result.

Suggested future slices: scoped token/recipe with focused tests, then story and packed evidence. After approval of this plan, implementation and owner Storybook verification, the issue may have its own PR only under separate authorization. Stop here for the [spec decisions](spec.md#owner-decisions).
