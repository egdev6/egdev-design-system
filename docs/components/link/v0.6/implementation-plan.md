# Link v0.6 — Slotted Button icon motion implementation plan (#607)

Status: Approved by the owner on 2026-11-30 together with the new prop names it proposes (odd/tasks/website-backlog-v2.md, L9).

**Authority:** [Link v0.6](spec.md), the motion-only legacy guard approved in [Website backlog v2, L7](../../../../odd/tasks/website-backlog-v2.md#log), conditional on unaffected parity. Snapshot `cc4477d`, spec payload SHA-256 `4c169f18ca8e0be0151ec37dbbd664056bf5c31163be728b8dabfd0f9569ea12`. Preserve v0.5 and the Button no-hover-motion amendment. VIS-01/02 hashes are pending. T6a/S4–S5; Milestone VI is independent (S2). No implementation or check has run for this draft.

## 1. Bounded change

Keep one native Link anchor through Button's existing `@radix-ui/react-slot` composition. Link keeps its own arrow, `arrow={false}` still hides only that arrow, and external `target`, safe deduplicated `rel`, and the localized `@radix-ui/react-visually-hidden` notice are unchanged. Button owns its direct decorative start/end icon wrapper, focus, press, loading and disabled policies; keep its state and event semantics, including native Enter and no Space/button-role emulation on links.

Only in `packages/ui/src/styles/legacy/bundle.css` append `:where(:not(.eg-link.eg-btn > .eg-btn__icon *))` to the target `.eg-icon` of **both** motion selectors:

```css
.eg-link:hover .eg-icon:where(:not(.eg-link.eg-btn > .eg-btn__icon *)),
.eg-link.is-hover .eg-icon:where(:not(.eg-link.eg-btn > .eg-btn__icon *))
```

Keep their existing `transform: translate(2px,-2px)` declaration and layer. The guard excludes only the glyph under the Button's direct icon wrapper on a shared root, without increasing specificity. A separate Link-owned arrow must keep moving if the caller leaves it enabled. No other selector, transition, press, ink, border, size, focus, Material recipe, prop, ref, marker, root markup or `cn()` merge policy changes. Six existing roles for both atoms remain; **no stylesheet** for Link, no new module, token or dependency. The approved one-rule exception is not permission for legacy cleanup.

## 2. Intended future edit surfaces

| Exact paths | Work |
| --- | --- |
| `packages/ui/src/styles/legacy/bundle.css` | The one selector pair above; do not edit the surrounding transition/hover color and border rules. |
| `packages/ui/src/atoms/button/Button.test.tsx` | Extend public Button + Link composition tests; preserve existing guards and ref/keyboard behavior. |
| `packages/ui/src/atoms/button/Button.stories.tsx` | `ExternalButtonLink` demonstrates the system arrow glyph at both positions with `Link external arrow={false}` and a visible label; it documents which arrow belongs to which component. |
| `scripts/package-exports.test.mjs`, `scripts/package-consumption.test.mjs` | Check the exact selector scope/layer in emitted and packed CSS and render the single composed anchor in the installed React matrix. Retain native and slotted Link/standalone Button controls; no CSS compiler in the native case. |
| `scripts/catalog_data.py`, `docs/CATALOGO.md`, `docs/catalog.json` | Amend the Link note to name this one legacy exception and preserve standalone motion; regenerate both outputs without changing classification. |
| `packages/ui/CHANGELOG.md`, `docs/components/link/v0.6/implementation-evidence.md` (new) | Motion-only consumer note under `Unreleased`; record RED/GREEN, parity and owner evidence. Use `Refs #607` if size/ink work still leaves the issue open. |

`packages/ui/src/atoms/link/Link.test.tsx`, `packages/ui/src/atoms/link/Link.stories.tsx` and Button/Link production TS and barrels remain unchanged. No prop registry edit; no system artifact change expected from a catalog note.

## 3. Test-first acceptance

Begin with the current build and release-set tarballs in a disposable native consumer. Use the same rendered public React fixture and browser sequence on base and candidate; no Tailwind compiler and no Storybook preview substitutions. Use roles/names and the public marker/slot invariants, not full class strings. Record commands, exits, intended assertion failures and measurements.

| Spec acceptance | RED / preservation | GREEN requirement |
| --- | --- | --- |
| LK6-01 | Before touching the rule, assert that composed start/end glyphs have no displacement at rest, entering hover, settled hover, exiting hover and forced `.is-hover`. The packed browser assertion should fail when the legacy transform reaches the SVG. Add built CSS assertions for both guarded selectors in the components layer; they fail before the guard. | Under normal and reduced motion, record glyph rect relative to the shared anchor, computed `transform` **and** `translate` on the SVG and its wrapper, and root geometry. Compare after pointer entry on rendered frames, after any active transitions settle, and after pointer exit; verify the glyph stays in place and the root never gains hover movement. Repeat with `.is-hover` in the CSS fixture and verify the Link-owned arrow still moves when separately included in the normal-motion case. |
| LK6-02 | Preserve baseline single-anchor navigation. The new composed unit assertions can pass on base; CSS must not change them. | Check exact `href`, one named link including custom new-tab notice, `target="_blank"`, safe deduplicated `rel`, no Link arrow when false, decorative/unfocusable glyph at either position. Test Tab/Shift+Tab, Enter and click; existing disabled/loading policies block activation with the same focus behavior (no new handler or role). |
| LK6-03 | Run preservation checks against baseline for standalone default/quiet Link arrow and underline, ordinary legacy Link, native Button, and ink/icon dimensions on a composed anchor. | Differential in one script/browser run with the base in system temp space: compare native/slotted navigation, real hover, legacy `.is-hover`, focus, press and reduced motion. Unaffected computed properties, geometry, visual cues and DOM are unchanged; only translation of the Button-owned icon under the shared-root hover selectors is allowed to differ. No other consumer selector may drift. |

**GREEN order:** apply only the approved selector pair, rebuild, repeat console/DOM/CSS/browser checks, then update docs and evidence. Keep Link/Button tests green throughout. If the guard does not match both supported compositions, if the Link-owned arrow stops moving, or if paint/focus/press parity fails, stop and return evidence; no fallback reset, `!important`, change of class-string precedence or expanded patch.

## 4. Verification and owner gate

Future commands only, with approved build, pack/install, browser and server scope. Run focused first; build base and candidate for CSS checks. From repository root:

```text
pnpm exec vitest run packages/ui/src/atoms/button/Button.test.tsx packages/ui/src/atoms/link/Link.test.tsx --maxWorkers=2 --no-cache --configLoader runner
pnpm build
pnpm test:package-exports
EGDEV_CONSUMER_OFFLINE=1 pnpm test:package-consumption
PYTHONDONTWRITEBYTECODE=1 python3 scripts/build_catalog.py
pnpm artifact --check
pnpm typecheck
pnpm lint
pnpm test
pnpm storybook-build
git diff --check
```

The installed React 18.3.1/19.3.0 fixture checks native SSR/client anchor and refs where supported, CSS delivery, actual focus/navigation in the browser, and motion on the shipped split UI stylesheet (not dependent on #392). Install only if authorized with required cache/tooling; missing evidence stays pending. Use a fresh temp release-set pack and fixture server rather than the operator's release directory or actual website.

**Owner verification before the PR:** walk `Atoms/Button` → `ExternalButtonLink`, `AsChildLink`, `WithIcon` and `Atoms/Link` → `External`, `WithoutArrow`, `Quiet`. Review packed motion/no-motion comparisons and the still-visible focus/press cues, not just screenshots. Compare VIS-01/02 under normal/reduced motion, named source/revision, browser/version, viewport, DPR, theme, loaded fonts and matched crop if separately authorized. Record hashes as observed; expected-design adoption and any GitHub handoff are separate. Visual conformity is **Not evaluated**.

## 5. Risk, order and slices

- **High-risk item 3 — shared selector used by legacy and React links:** independent unaffected-rule and computed parity comparison required before accepting the narrow legacy exception. Do not expand to size, color or a bundle retirement. **Item 6 — browser-only interaction styles:** jsdom/class matches cannot detect displacement, press or real keyboard focus.
- No requirement for #392, #608/#612 or other VI items. Coordinate shared catalog and packed-test edits with the other plans, preserving their fixtures. No new approval of the motion choice is requested; approve this plan under T6b and separately authorize browser/pack work and any visual capture.
- Planned commits: `fix(ui): keep slotted Button icons still on Link hover` (~150 authored lines, selector, behavior/packed tests); `docs(link): document and verify composed hover parity` (~70, story, catalog, changelog and evidence). **Estimate: ~220 authored lines**, generated output separate; no standalone failing RED commit. This draft authorizes no Git actions or releases.
