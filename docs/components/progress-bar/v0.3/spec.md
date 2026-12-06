# Component contract — ProgressBar v0.3 fill color

- **Version / status:** v0.3 — records the owner-approved scope of [#724](https://github.com/egdev6/egdev-design-system/issues/724) in [ODD S1, T1 and L2](../../../../odd/tasks/requests-724-725.md#log). This exact publication snapshot and new visual references have not been separately ratified.
- **Approval / recovery:** L2 authorizes a fill-only validated-color exception modeled on ColorSwatchGroup. The T1 delegation asks for the bounded implementation and its [plan](implementation-plan.md) in the same commit. The approved [v0.1 contract](https://github.com/egdev6/egdev-design-system/issues/65#issuecomment-6251455009) and its [implementation record](../v0.1/implementation.md) remain the base; the [v0.2 scale-conversion draft](../v0.2/spec.md) is not adopted by this change.
- **Snapshot identity:** `version: 0.3`; `contentSHA256: 36432f3f870dee11a5c22b49874720324db01300091b45170ab25f3e4aae35d3`; `visualHashes: VIS-01 6c5e7d0eed830604b22b731e21383ee91778dbcde7745982ab478771dab633e9, VIS-02 6e6d838662bb4c7c63735d0738c8e843533dbc2325ecf881acf9796420c28025 (reused v0.1), VIS-03 Pending`; `approvalReference: ODD L2 (bounded scope, not a digest approval)`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/65`; `latestPublishedComment: Pending`.
- **Hash definition:** SHA-256 of the UTF-8 canonical payload from `## 1. Purpose and scope` through EOF, including its final LF.

## 1. Purpose and scope

Quorb needs adjacent quota bars with different identity colors while the design system continues to own the track, radius, well and progress semantics. Reuse the public `@egdev/ui` ProgressBar atom with one bounded paint option: its existing `default` and `muted` treatments alone cannot express per-instance colors. A wrapper, new component, exposed part selector or public CSS variable is not needed. No gradient, theme, token, geometry, dependency or progress-scale change is in scope. The React API is defined in `packages/ui/src/atoms/progress-bar/` and already exported by `packages/ui/src/index.ts`.

## 2. Anatomy and composition

| Part | Native element / Radix primitive | Responsibility |
| --- | --- | --- |
| Root (track) | `ProgressPrimitive.Root` (div) | Name, value, track, size, well, radius and placement; no change |
| Fill | `ProgressPrimitive.Indicator` (div) | Normalized geometry and fill paint; no children or public part overrides |

Keep the individual Radix Progress package, public `eg-progress` root and internal `eg-progress-fill` marker. No ref or `asChild` API.

## 3. Public API

| Prop | Type | Required | Rule |
| --- | --- | --- | --- |
| `color` | `string` | No | A case-insensitive opaque six-digit sRGB hex (`#rrggbb`) overrides only the fill background. Omitted or invalid uses the current `variant` paint without warnings. Storybook uses `@control text`, with no constant default. |

All existing props, defaults, exports and supported native/root layout attributes retain their contracts. The formerly inherited legacy HTML `color` attribute is omitted from the native-prop intersection: `color` is an own prop and is never forwarded to the DOM as an attribute. This remains a passive display, with no internal state or events.

**Prop conventions:** The [registry](../../../../skills/_shared/prop-naming.json) and [generated reference](../../../prop-naming.md) contain no matching meaning, canonical name or alias. `visual-treatment` / `variant` is a preset and `tone` selects semantic or Material families; neither is a literal paint input. Propose the scoped semantic ID `progress-fill-color` / `color`, optional `string` on `ProgressBarProps.color` ([reviewed source and entry](implementation-evidence.md#registry-handoff)); do not infer global convention approval from L2. Existing mappings remain `primary-value` (`value`), `accessible-name` (`label`), `measurement-text-equivalent` (`valueText`), `preset-dimensions` (`size`), `visual-treatment` (`variant`), and `container-edge-placement` (`edge`). No naming exception or alias is proposed.

## 4. Behavior

| Input or update | Result |
| --- | --- |
| `color="#12ABef"` | Only the fill receives `--eg-progress-fill: #12abef` and its matching utility. |
| Omitted, blank, non-string, wrong hex length or digits, whitespace (including a trailing newline), named colors or other CSS syntax | Ignore silently in all builds, matching ColorSwatchGroup's lack of a validation warning. Render the same markup as when the prop is omitted. Do not trim, coerce or forward the value. |
| Update or remove a valid color | Render the next accepted fill color or remove both the color property and its utilities, restoring the preset. No state persists across updates. |

The Radix states, 0–100 clamp, indeterminate empty fill, motion treatment, sm-only `edge` and value/text behavior stay unchanged.

## 5. Accessibility

Keep Radix's named progressbar and its range/value attributes, and the unnamed bar's decorative `aria-hidden` behavior. Consumers still provide readable text for decorative progress and must choose colors with sufficient contrast against the actual track; color conveys no state on its own. No new focus, keyboard or live-announcement behavior. Under forced colors the custom-fill branch uses system paint, not the consumer hex.

## 6. Appearance

- **Unchanged track and preset paint:** `sm` keeps its hairline track, `lg` its recessed Material well, and `edge` its existing sm-only track. Without a valid color the `default` paint is solid brand on `sm` and `--gradient-progress` on `lg`; `muted` is `fg-muted` at both sizes.
- **Bounded fill-color exception:** In static CVA source, only the fill element may use the single utility `bg-[color:var(--eg-progress-fill)]`, with the inline custom property `--eg-progress-fill` set only after validation. A valid color replaces the preset background entirely, including the `lg` brand gradient; the `lg` token bevel and rounding still belong to the preset size. No other inline appearance, CSS expression, dynamic utility interpolation or use by other parts or components is permitted. The property is private.
- **Media preferences:** The custom fill background is already opaque, so reduced transparency needs no special fill rule and does not change the track. Under `forced-colors: active`, paint the custom fill with `CanvasText` against the browser-adjusted track and suppress its shadow; scope `forced-color-adjust: none` to that fill in that media only, so the system color remains visible. If both preferences apply, system paint wins. No-color branches keep their existing treatment. Reduced motion is unchanged.
- **Geometry and layout:** D8 still sets `--eg-progress-value` solely on the fill for its fixed scale utility; the track never receives a color-derived style or class. Root `className` still merges last for outer layout only, with the established `cn()` limits.
- **Files:** `types.ts` owns the prop and static CVA recipes, `useProgressBar.ts` validates and composes both parts, `ProgressBar.tsx` remains JSX, `ProgressBar.test.tsx` and `ProgressBar.stories.tsx` cover the addition and `index.ts` keeps the public exports. **No stylesheet** or additional module.

### Expected-design visual reference

| ID | Reference | Status |
| --- | --- | --- |
| VIS-01 | [ProgressBar board: hairline values and edge strip](../../../design/foundation-boards/v2026-10-17/ProgressBar.png) | Historical v0.1 approved baseline; original conditions and approval retained. |
| VIS-02 | [ProgressBar specimen: sizes and edge placement](../../../design/foundation-boards/v2026-10-17/specimens/progress-bar--specimen.png) | Historical v0.1 approved baseline; original conditions and approval retained. |
| VIS-03 | Pending: different flat fill colors beside an uncolored goal bar, including forced colors | The `FillColors` story is an implementation example, not an approved expected-design capture. |

Do not replace prior references. Visual conformity for this delta is **Not evaluated**; computed CSS, contrast and any new capture/adoption need separate evidence.

## 7. Acceptance criteria

| ID | Observable promise | Check |
| --- | --- | --- |
| AC-01 | Valid lower-, upper- or mixed-case hex sets only the fill custom property and the static fill-color utility; no DOM `color` attribute or new track style. | Public render and rerender across size/variant combinations; `FillColors`. |
| AC-02 | Omitted or rejected color leaves the preset markup intact and removes any prior override, without a warning. | Public fallback and rerender tests; existing default and variant cases. |
| AC-03 | Custom background is flat even on `lg`, with its existing well, radius and normal-mode bevel; the color does not affect ARIA or value geometry. | Focused DOM tests; computed styles with built CSS remain a distinct check. |
| AC-04 | Reduced transparency keeps the opaque fill; forced colors switches the custom fill to system paint without changing geometry. | Static class assertions and follow-up built-CSS/browser checks under each media condition and both combined. |
| AC-05 | The package ships the static utility without requiring a consumer Tailwind compiler; text control is extracted for the own prop. | T3 built/packed consumer and installed Storybook metadata/Controls verification. |

See the separate [implementation evidence](implementation-evidence.md) for what was actually checked.
