# Switch v0.2 — size amendment

- **Version / status:** v0.2 — Approved 2026-12-01 (owner, in session). Implementation plan requires separate approval.
- **Amends:** The approved Switch v0.1 contract (issue #72; [implementation evidence](../v0.1/implementation.md)). **Supersedes v0.1 D5** ("Size: None") and corrects the stale v0.1 geometry record: since the ×0.8 rescale (#218) the default track is 28.8×16 px, not 36×20. Everything not stated here is unchanged.
- **Consumer request:** [#669](https://github.com/egdev6/egdev-design-system/issues/669) (Quorb Settings header switch at the app's control size; quorb#333, quorb#344). Companion amendment: [Field v0.5](../../field/v0.5/row-scale-amendment.md).
- **Approval / recovery:** Owner session 2026-12-01. The union `'sm' | 'md' | 'lg'` and the `w-11` lg width were chosen through a structured question ("'sm' | 'md' | 'lg'"; "w-11 = 35,2 px (Recomendado)"); the spec was approved with "si". This spec does not authorize implementation; a separate plan approval is required.
- **Snapshot identity:** `version: v0.2`; `contentSHA256: cb68e783173872009acccb1b1be20dab6f96f847ed7dde2397bed1f274462f9c`; `visualHashes: VIS-01 Pending (Sizes story)`; `consumerRequest: #669`; `latestPublishedComment: Pending`.
- **Hash definition:** SHA-256 of the UTF-8 payload from the line-start `## 1. Purpose and scope` through EOF, with LF line endings and the final newline. Tracking metadata above that heading is excluded.

## 1. Purpose and scope

**Proposal.** Opt-in size presets for the Switch control so standalone header or toolbar placements can use a larger (or smaller) track through the published contract.

**Cataloging / alternatives (CATALOGACION: variante).** A token-only route was rejected: it would need new control-geometry tokens plus consumer scoping of control internals, which the #411 clause forbids ("not geometry or control parts"). A CVA `size` variant built from existing `--spacing` utilities needs no new token. Radix Switch does not constrain this: the styling rules depend only on `data-[state]`.

**Rejected consumer-side routes (from #669):** keeping the native input loses the Switch contract; wrapping in `Field layout="choice-trailing"` changes the header layout (quorb#344).

**Non-goals:** touch-target ownership (v0.1 D7 stands: the composing row or host owns the 44px target — `skills/_shared/component-contract.md:135` — at every size, `lg` included); any change to state, Material well, focus, invalid or disabled styling; new tokens.

## 2. Anatomy and composition

Unchanged: `eg-switch` root (Radix `Root`) and thumb (Radix `Thumb`), `packages/ui/src/atoms/switch/Switch.tsx:10-11`.

## 3. Public API

```ts
export type SwitchSize = 'sm' | 'md' | 'lg';
```

| Prop | Type | Default | Rule |
| --- | --- | --- | --- |
| `size` | `SwitchSize` | `'md'` | Opt-in preset; invalid values fall back to `md`. `@control select`. |

- **Prop naming:** reuses the approved `preset-dimensions` convention (`skills/_shared/prop-naming.json:794-803`; Toggle/IconButton/Button precedent). Add a Switch usage row in the implementation.
- **Compatibility:** additive; no existing consumer passes `size` (`Field.stories.tsx`, `Field.test.tsx`, `Table.stories.tsx`, Switch's own tests all use the default). `expectTypeOf<SwitchProps['size']>` widens to `'sm' | 'md' | 'lg' | undefined`.

## 4. Behavior

Unchanged; owned by Radix. Thumb travel scales with the track; RTL mirroring (#432) and reduced motion are kept.

## 5. Accessibility

One tab stop, unchanged role and states. No size satisfies the 44px touch target on its own; the composing row owns it (D7). Document this on the `size` JSDoc.

## 6. Appearance

CVA `size` variants on both parts; everything else (well, selected, focus ring, invalid, disabled) unchanged. All values on the existing `--spacing` scale (3.2px step); no new tokens, no stylesheet.

| Size | Track (border-box) | Thumb | Start inset | Travel |
| --- | --- | --- | --- | --- |
| `sm` | `w-7 h-4` = 22.4×12.8 | `size-2.5` = 8 | `0.5` = 1.6 | `translate-x-3` = 9.6 |
| `md` (default) | `w-9 h-5` = 28.8×16 | `size-3.5` = 11.2 | `0.5` = 1.6 | `translate-x-4` = 12.8 |
| `lg` | `w-11 h-6` = 35.2×19.2 | `size-4.5` = 14.4 | `0.5` = 1.6 | `translate-x-5` = 16 |

- Every size keeps md's 1.6px start inset and 3.2px end clearance; aspect ratios stay close (sm 1.75, md 1.8, lg 1.83).
- `lg` answers Quorb's "~36px" with the on-scale 35.2px (D4).
- `sm` is union parity chosen by the owner (D3); it has no requesting consumer yet and ships with the same checks.
- `lg` fits `Field layout="choice-trailing"`: the trailing column is `auto` and 19.2px is under the row's `min-h-9` (28.8px).

## 7. Acceptance criteria

All Pending.

| ID | Promise → check |
| --- | --- |
| AC-01 | With `size` omitted or `'md'`, emitted classes and geometry are identical to v0.1 today. Class-token pin test. |
| AC-02 | `sm` and `lg` produce the tabulated computed geometry in both states, LTR and RTL. Browser check. |
| AC-03 | Every size toggles on click, Space and Enter; keeps the form value; disabled blocks interaction. Tests. |
| AC-04 | Focus, invalid and checked styling hold at `sm` and `lg`. Tests + story. |
| AC-05 | `lg` inside a Field `choice-trailing` row keeps the row layout and label activation. Test. |
| AC-06 | Docgen select control for `size`; `expectTypeOf` covers the widened union. Tests. |
| AC-07 | A `Sizes` story shows the three presets; its capture becomes VIS-01. |
| AC-08 | Packed consumer fixtures (React 18/19) render a sized Switch. package-consumption test. |

## Resolved decisions

- **D3:** union `'sm' | 'md' | 'lg'` (owner choice, overriding the md/lg-only recommendation; `sm` is derived from the md pattern).
- **D4:** `lg` width `w-11` = 35.2px (owner: "w-11 = 35,2 px (Recomendado)").
- **D5 (v0.1) superseded:** Switch now has a size API; the touch-target rule (v0.1 D7) is unchanged.
- **Geometry record corrected:** default track 28.8×16 px since #218.

## Amendment (#553, 4 December 2026)

Switch keeps a visible keyboard focus indicator in forced colors ([#553](https://github.com/egdev6/egdev-design-system/issues/553)). The ring is a box-shadow (`focus-visible:shadow-[var(--shadow-focus)]`, restated for the checked state), which `forced-colors: active` suppresses, and the recipe removes the outline (`focus-visible:outline-none`), so a focused Switch drew nothing. Headless Chrome 148 with forced colors emulated resolved `box-shadow: none` and `outline-style: none` on the focused switch root, in both the Grafito and the Pulso registers, so nothing was drawn.

- **Change.** `switchVariants` gets one more array element with the four static utilities `forced-colors:focus-visible:outline-solid`, `forced-colors:focus-visible:outline-(length:--focus-width)`, `forced-colors:focus-visible:outline-offset-(--focus-offset)` and `forced-colors:focus-visible:outline-[color:Highlight]`, the set that Button, IconButton, Chip, Pagination and LiveBand already use, so every size (sm, md, lg) and both checked states get the outline.
- **Cascade.** Each rule has the same specificity as the `focus-visible:outline-none` it stands in front of and is emitted after it in the utilities layer, so it wins. `outline-solid` must stay in the set: the width utility restates `outline-style` from `--tw-outline-style`, which an outline removal sets to `none`.
- **Normal mode is unchanged.** Every added rule sits inside `@media (forced-colors: active)`; the four rules were already in the production stylesheet (Chip, Pagination and LiveBand emit them), so for this component no rule is added. The ring, the outline removal and every other class stay as they were.
- **Scope.** No prop, default, export, registry convention, token, dependency or stylesheet changes. This is an amendment, not a new snapshot: the identity above stays that of the approved version and is not recomputed for this appended section.

Evidence: `packages/ui/src/atoms/switch/Switch.test.tsx` (`Switch forced-colors focus (#553)`): the public classes of the switch while unchecked and checked, the absence of any normal-mode outline utility, and the compiled rules with their cascade over the outline removal. RED before the change: 1 of the 4 new tests failed (the public-class assertion failed, while the stylesheet assertions passed because the four compiled rules already existed); GREEN after it: all 32 tests of the file pass; the v0.1 track pins keep their original set and every comparison adds the four utilities explicitly, so the rest of the recipe is still proven unchanged. A scratch real-browser comparison (Chrome 148, forced colors emulated over CDP, real keyboard focus; the real components rendered with the production stylesheet and tokens; the base is the previous commit) over 43 scenarios in Grafito and Pulso found every normal-mode state identical across up to 856 computed properties, focused and at rest, and in forced colors only outline properties changed, the focused switch in the unchecked and checked states resolved `solid`, 2px, offset 2px in the `Highlight` system color after the change. It is not a committed test. Real Windows High Contrast themes and visual conformity: **Not evaluated**.
