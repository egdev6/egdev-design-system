# SelectTile v0.3 — text-only amendment

- **Status:** Approved — 2026-11-16 (owner, in session; proposal egdev-ds-nexo-adoption-v1). Implementation plan requires separate approval.
- **Amends:** [SelectTile v0.1](../v0.1/implementation.md) and [v0.2](../v0.2/underline-amendment.md); unmentioned promises remain unchanged. Request: [#413](https://github.com/egdev6/egdev-design-system/issues/413).
- **Approval / recovery:** Owner session 2026-11-16, proposal egdev-ds-nexo-adoption-v1; this spec is not an implementation authorization. Separate plan approval is required.
- **Snapshot identity:** `version: v0.3`; `contentSHA256: Pending`; `visualHashes: Pending`; `approvalReference: owner session 2026-11-16; proposal egdev-ds-nexo-adoption-v1`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/101`; `latestPublishedComment: Pending`. This amendment is unpublished. Before publication, hash the UTF-8 payload from `## 1. Purpose and scope` through EOF, with LF line endings and its final newline. The spec is approved without captures; visual hashes remain pending.

## 1. Purpose and scope

Propose media-less, whole-tile single radio choices for generic text options. Translation and onboarding are consumer-owned; no new selection component, renderer, data source or business flow. The separate settings-row selector reported in #413 is not a dependency of this amendment.

**Cataloging:** an opt-in presentation of the existing `@egdev/ui` SelectTile molecule. RadioGroup has the right single-selection semantics but not a tile; SelectTile already has stretched Radix radio controls and card Material, but absent thumbnails still render a media/fallback region. Reuse alone is insufficient; a SelectTile variant avoids duplicating selection and leaves RadioGroup unchanged. The public barrel exports both; inspected `packages/ui/src/molecules/select-tile/{types.ts,useSelectTile.ts,SelectTile.tsx}` and `packages/ui/src/atoms/radio-group/`. Existing media cards are implementation evidence, not evidence of this proposal.

## 2. Anatomy and composition

| Part | Responsibility / element | Content |
| --- | --- | --- |
| Root | Existing named Radix RadioGroup root, `eg-select-tile` | Ordered options in the existing grid |
| Card | Existing Surface-based `div`, `eg-tile` | Visible label, optional metadata and badge, decorative selected check |
| Control | Existing stretched `RadioGroup.Item` button, sibling of passive content | One radio covering the card, with generated name/description IDs |

The proposed text-only card renders no image, fallback, AspectRatio, media wrapper or media well. The existing label remains visible and names the radio; non-empty metadata and badge remain visible and describe it in that order. A badge, if supplied, appears in the text content rather than a removed media corner. The existing decorative selected check remains visible without obscuring text or badge. No extra tab stops, interactive descendants or public part markers are introduced. Keep existing root, card and inherited `eg-surface` markers.

## 3. Public API

| Prop | Type / required | Default and proposal |
| --- | --- | --- |
| `variant` | New, optional: single branch `'default' \| 'text-only'`; multiple branch `'default'` only | `default` preserves current media cards; `text-only` is explicitly opt-in and scoped to `type='single'`. Unsupported untyped multiple/text-only combinations have no promised behavior. |
| `type`, `label`, `options` | Existing discriminated API; all required as today | Unchanged: single is a named radio group; each option has a unique non-empty value and label. |
| `ratio`, option `thumb` | Existing optional types | Their media geometry and image are ignored in `text-only`; a supplied `thumb` emits a development-only console warning and never throws, while `ratio` alone does not warn. Default media behavior, including fallback/error retry, is unchanged. |
| `value`, `defaultValue`, `onValueChange`, `name`, `required`, `disabled`, `dir` | Existing single-branch types/defaults | Selection, form participation, direction and state remain unchanged. `meta`, `badge`, `live` and per-option disabled remain supported. |

**Naming:** lookup by meaning, name and aliases in the [registry source](../../../../skills/_shared/prop-naming.json) and [generated view](../../../prop-naming.md): reuse approved `visual-treatment` / `variant`; proposed SelectTile usage is `'default' | 'text-only'` for single and `'default'` for multiple. No new semantic ID or exception. Reviewed baseline source: `{ path: 'packages/ui/src/molecules/select-tile/types.ts', symbol: 'SelectTileProps', revision: 'sha256:2001f548d120e05600a886f8fed3d3632456b5bc0c211a84dcc7fda4836511be' }`. This hash identifies the existing symbol, which does not yet declare `variant`; add the reviewed usage and future revision only during separately authorized implementation. Convention approval is independent of approval of this amendment.

Root native div attributes and `className` retain their existing restrictions. No ref, `asChild`, custom card renderer or option API change is proposed. Existing multiple-mode toggles and media presentation are unaffected. Controlled `value` remains authoritative; `defaultValue` initializes uncontrolled state only, and incoming prop updates emit no callback.

## 4. Behavior

| Action / state | Proposed result |
| --- | --- |
| Click anywhere on an enabled text tile or press Space on its radio | Radix selects it once; reactivating the selected radio does not clear it. |
| Use horizontal arrows | Radix moves focus and selects the next enabled option, looping with the existing LTR/RTL direction; Home/End retain existing focus-only behavior. Enter does not activate or submit. |
| Controlled value | User interaction requests `onValueChange`; the visual/ARIA selection remains the supplied value until the owner changes it. |
| Disabled option or group | Selection is retained, disabled controls cannot be focused or activated, and each card dims once. |
| Missing or supplied thumbnail; supplied ratio | Text-only renders no media, whether or not thumbnail data exists; ratio does not reserve space. A supplied option `thumb` emits a development-only console warning, never throws and is not rendered; `ratio` alone does not warn. No warning for `thumb` is emitted in production. Existing default behavior is unchanged. |
| Empty options / long text | Named empty group has no radio or focus stop; labels and metadata wrap. Consumers choose root columns through the existing layout-only `className`; no automatic breakpoint is introduced. |

`live` remains independent of selection; at most one option may be live and it requires the existing non-empty badge. No validation, pruning, auto-selection or selection notification on prop updates is introduced.

## 5. Accessibility

Retain a named `radiogroup`, one uniquely named radio per option and generated, instance-unique relationships: visible label provides `aria-labelledby`; non-empty metadata and badge appear once each in `aria-describedby`. Radix owns radio state, roving focus, keyboard and native single-mode form behavior (`name`/`required`); no custom selection or key handler. The stretched native control is the only focus stop on each card; its focus-visible ring must remain visible outside clipping. A decorative check provides a non-color selected cue and remains hidden from accessibility APIs; selection also uses Radix `aria-checked`. Disabled state and labels remain perceivable. Plan at least a 44 × 44 CSS-pixel whole-tile hit target using existing tokens, with narrow-width browser verification; host width must permit a usable target.

## 6. Appearance

| Axis | Values / default | Rule |
| --- | --- | --- |
| `variant` | Proposed `default` (default), `text-only` (single only) | Default retains media; text-only has no media geometry or empty placeholder. |
| Selection / disabled | Existing Radix state | Keep v0.2's no-underline label and decorative selected check; selected treatment wins over hover, live remains independent, focus ring wins. |

Retain the existing `surfaceVariants` card Material and token-backed selected/hover/live treatments; no media well in text-only. Use static token-backed CVA utilities and per-part `cn()`; no handwritten shadows/gradients or inline appearance. Preserve reduced motion and the default presentation's existing fallback behavior. **No stylesheet** or extra internal module is proposed; preserve legacy CSS. The six existing roles remain `types.ts` (API/CVA), `useSelectTile.ts` (derivation), `SelectTile.tsx` (composition), `SelectTile.test.tsx`, `SelectTile.stories.tsx` and `index.ts` (exports). No token or dependency change is proposed; a missing token or package requires separate confirmation.

Root `className` continues to support margins, width, column count and parent layout only, merged last by `cn()`; it is not a part-appearance API. `twMerge` handles known utility conflicts, not arbitrary CSS/cascade precedence. Hosts can use one column when narrow and arrange responsive column utilities under their approved layout policy; the presentation does not infer viewport or change Radix's one-dimensional keyboard model.

### Expected-design visual reference

| ID | Image / scenario | Source / conditions / approval |
| --- | --- | --- |
| VIS-01 | Pending: text-only single group with selected, unselected and disabled tiles; also review focus and narrow/RTL | Expected-design source, version, viewport, scale, browser, theme, fonts, motion/transparency, crop, provenance, hash and owner approval all Pending. |

No capture is produced in this batch. The spec is approved without captures; each SelectTile implementation PR must provide stories and a real capture before merge. Historical media-card references are not approved expected design for text-only. Visual conformity: **Not evaluated**; capture and approval must follow the [guide](../../../design/README.md).

## 7. Acceptance criteria

All checks below are planned, not observed. Stories illustrate behavior and do not replace tests.

| ID | Observable promise | Planned check / story | Evidence |
| --- | --- | --- | --- |
| AC-01 | Opt-in single text-only renders no media or fallback even with thumb/ratio; label, optional meta/badge and selected check remain. A supplied thumb warns only in development and never throws; ratio alone does not warn. | Public DOM/role tests, development and production warning/no-throw checks, ratio-only check and text-only story; VIS-01 | Pending |
| AC-02 | Whole-tile click, Space, arrow looping/disabled skipping, Home/End, Enter and RTL retain Radix single behavior | Real Radix user-event tests; RTL and keyboard browser checks | Pending |
| AC-03 | Controlled requests wait for owner; uncontrolled initialization and callbacks work; selected radio cannot be cleared by reactivation | Controlled/uncontrolled public tests and stories | Pending |
| AC-04 | Group/option names, descriptions once each, unique IDs, disabled behavior, focus and native required/form values survive | Role/description, disabled, multi-instance and form tests; keyboard/AT browser follow-up | Pending |
| AC-05 | Selected and live cues, non-color check, focus visibility, no underline and single disabled dimming survive | State tests and browser visual/contrast/reduced-motion review; VIS-01 | Pending |
| AC-06 | Long text wraps, narrow host can use one column and whole-tile hit target is at least 44 × 44 CSS pixels | Narrow/RTL stories and browser geometry/hit tests at comparable conditions | Pending |
| AC-07 | Omitted/default variant and multiple mode retain media, fallback/retry, ratios, state, markers, class merge and form restrictions | Existing SelectTile regressions, negative type coverage, docgen/Controls and packed React 18/19 consumer checks | Pending |

### Resolved decisions

- “Solo single; media ignorada con warning en dev” — `variant='text-only'` is single-only; option `thumb` is ignored and emits a development-only console warning without throwing. `ratio` alone does not warn.
- “Sí, validación visual en cada PR” — the spec is approved without captures; the SelectTile implementation PR must provide stories and a real capture before merge.

### Remaining open decisions

- Decide separately whether multiple text tiles should ever be proposed.
- Confirm retaining textual badge/live semantics and using consumer-selected responsive columns rather than an automatic breakpoint.
- Supply and approve recoverable expected-design sources and conditions for VIS-01 and its additional states. No visuals are approved yet.

### Planned checks

Review a separate implementation plan; then run the AC matrix, focused regressions, built-CSS/package-consumer and browser/accessibility checks. No code, tokens, dependencies or GitHub writes are authorized by this spec.

## Amendment (#553, 4 December 2026)

SelectTile keeps a visible keyboard focus indicator in forced colors ([#553](https://github.com/egdev6/egdev-design-system/issues/553)). Each tile is a card with an `absolute inset-0` overlay control that is the real focus target (a Radix radio item for a single choice, a toggle item for multiple choice); the control draws its ring as a box-shadow (`focus-visible:shadow-focus`), which `forced-colors: active` suppresses, and removes the outline (`focus-visible:outline-none`), so a focused tile drew nothing. Headless Chrome 148 with forced colors emulated resolved `box-shadow: none` and `outline-style: none` on the focused tile control, in both the Grafito and the Pulso registers, so nothing was drawn.

- **Change.** The `control` part recipe adds the four static utilities `forced-colors:focus-visible:outline-solid`, `forced-colors:focus-visible:outline-(length:--focus-width)`, `forced-colors:focus-visible:outline-offset-(--focus-offset)` and `forced-colors:focus-visible:outline-[color:Highlight]`, the set that Button, IconButton, Chip, Pagination and LiveBand already use. The outline follows the control, which covers the whole tile, so it surrounds the tile in the same place as the ring.
- **Cascade.** Each rule has the same specificity as the `focus-visible:outline-none` it stands in front of and is emitted after it in the utilities layer, so it wins. `outline-solid` must stay in the set: the width utility restates `outline-style` from `--tw-outline-style`, which an outline removal sets to `none`.
- **Normal mode is unchanged.** Every added rule sits inside `@media (forced-colors: active)`; the four rules were already in the production stylesheet (Chip, Pagination and LiveBand emit them), so for this component no rule is added. The ring, the outline removal and every other class stay as they were.
- **Scope.** No prop, default, export, registry convention, token, dependency or stylesheet changes. This is an amendment, not a new snapshot: the identity above stays that of the approved version and is not recomputed for this appended section.

Evidence: `packages/ui/src/molecules/select-tile/SelectTile.test.tsx` (`SelectTile forced-colors focus (#553)`): the public classes of every control of a single-choice and of a multiple-choice group, the absence of any normal-mode outline utility, and the compiled rules with their cascade over the outline removal. RED before the change: 2 of the 5 new tests failed (the public-class assertion failed, while the stylesheet assertions passed because the four compiled rules already existed); GREEN after it: all 44 tests of the file pass. A scratch real-browser comparison (Chrome 148, forced colors emulated over CDP, real keyboard focus; the real components rendered with the production stylesheet and tokens; the base is the previous commit) over 43 scenarios in Grafito and Pulso found every normal-mode state identical across up to 856 computed properties, focused and at rest, and in forced colors only outline properties changed, the focused control of a single-choice and of a multiple-choice group resolved `solid`, 2px, offset 2px in the `Highlight` system color after the change. It is not a committed test. Real Windows High Contrast themes and visual conformity: **Not evaluated**.
