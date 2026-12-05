# ColorSwatchGroup — compact size and visually hidden current value

- **Version / status:** v0.3 — local snapshot of the approved S1–S2 amendment in [#710](https://github.com/egdev6/egdev-design-system/issues/710); [v0.1](../v0.1/spec.md) and the [v0.2 picker appearance](../v0.2/picker-look-amendment.md) otherwise stand.
- **Approval / recovery:** the [owner triage](https://github.com/egdev6/egdev-design-system/issues/710#issuecomment-7435863337) defines the UI outcome; [ODD S1–S2 and L2](../../../../odd/tasks/quorb-710.md#log) record the scope, prop names and authorization to keep the plan in the commit. This snapshot records those decisions; no separately published digest or visual approval is claimed.
- **Snapshot identity:** `version: v0.3`; `contentSHA256: sha256:2b14204afd8e10e62fa98a15815fa664b7e4daebec168d1edf5f5731ef07bb56`; `visualHashes: Pending`; `approvalReference: odd/tasks/quorb-710.md#log (L2)`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/416`; `latestPublishedComment: Pending`.
- **Hash definition:** SHA-256 of the UTF-8 payload from `## 1. Purpose and scope` through EOF, including its final LF.

## 1. Purpose and scope

Quorb needs smaller swatches in a narrow appearance panel and already displays the accepted color elsewhere. The existing `@egdev/ui` molecule coordinates named presets, an optional native picker and a shared current value. Reuse alone cannot supply either presentation; two variants of the existing component meet the need without new responsibility, layout wrappers or a new component. This does not guarantee an unwrapped row at all widths or integrate any consumer.

## 2. Anatomy and composition

The stable `eg-color-swatch-group` fieldset retains its visible legend, horizontal wrapping row, named Radix RadioGroup and separately named native color input. A decorative circular patch or spectrum and a decorative ring sit inside each target. The optional native input covers its full target. The single native `<output>` follows the row and holds the accepted value. Only the row geometry and the output's visual presence can change; option and custom-control labels remain visually hidden and accessible.

## 3. Public API

| Prop | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `size` | `'md' \| 'sm'` | No | `md` | Existing geometry or compact circle, target and row gaps. |
| `hideValue` | `boolean` | No | `false` | Visually hides the group-level current-value output without removing its live status. |

Existing props, named exports, native fieldset forwarding, root-only layout `className`, controlled semantics and lack of ref, `asChild` or form API are unchanged. Neither new prop is forwarded to the fieldset.

[Registry lookup](../../../../skills/_shared/prop-naming.json) ([generated view](../../../prop-naming.md)): reuse `preset-dimensions` for `ColorSwatchGroupProps.size`. Propose `visually-hidden-value` for `ColorSwatchGroupProps.hideValue`, analogous to `visually-hidden-list` (`hideList`) but for the current-value output, not a reading list or accessible name. No alias or naming exception is needed. The [evidence](implementation-evidence.md#registry-handoff) records the exact usages and reviewed source revision. Component API approval does not approve the new registry convention globally.

## 4. Behavior

- Omitting both props is equivalent to `size="md" hideValue={false}`.
- Switching size changes only geometry. Switching `hideValue` changes the presentation of the existing output node; the legend, controls and output content are preserved. The variants can be used independently or together. Neither emits a request.
- The output is still `label: value`, using the consumer's accepted hex spelling, or `label: —` for an invalid current value. Rejected requests do not change output, checked state or picker value. Validation and request payloads are unchanged.

## 5. Accessibility

Keep the native output's status semantics and explicit `aria-live="polite"` at both visibility settings. Use `sr-only`; never remove, mark `aria-hidden`, or use `hidden` on the output. Radix and the native picker still own interaction. The selection cue, distinct focus outline and their forced-colors fallbacks keep the existing token geometry. The compact hit target is 38.4 CSS px on the default scale, above the [WCAG 2.2 AA 24 CSS px minimum](https://www.w3.org/TR/WCAG22/#target-size-minimum); this is not a claim that `sm` meets a 44 px touch target or that full application accessibility was evaluated.

## 6. Appearance

| Preset | Visible patch, spectrum and ring box | Radio target and native picker frame | Inner and outer row gaps |
| --- | --- | --- | --- |
| `md` (unchanged) | `size-12` → `--space-12` (38.4 / 48 CSS px) | `size-14` → `--space-14` (44.8 / 56 CSS px) | `gap-3` → `--space-3` (9.6 / 12 CSS px) |
| `sm` | `size-10` → `--space-10` (32 / 40 CSS px) | `size-12` → `--space-12` (38.4 / 48 CSS px) | `gap-2` → `--space-2` (6.4 / 8 CSS px) |

Values are Grafito / Pulso. The [token source](../../../../packages/tokens/src/theme.css) aliases Tailwind's `--spacing-10` to `--space-10`: the default step is 3.2px, so 10 × 3.2px = 32px. Pulso keeps its 4px step (10 × 4px = 40px). The baseline `size-14` sizes the hit box, not the inner patch. The compact target and circle both step down by two units, retaining the same circle-to-target inset for independent focus and selection outlines. Keep the plus badge, token paint, output typography when visible and legend spacing unchanged.

Use static CVA variants and per-part `cn()`; no new token, dependency, color recipe or inline geometry. Only a validated decorative preset patch may receive `--eg-swatch-color` under the existing bounded exception. The custom control's spectrum remains token paint. Keep the six existing files and their responsibilities per the [plan](implementation-plan.md). **No stylesheet.**

### Expected-design visual reference

The issue identifies the compact size and simplified row; it does not supply an approved, comparable capture for this version. Visual conformity: **Not evaluated**. Do not treat the current stories as approved reference images.

## 7. Acceptance criteria

| ID | Observable requirement | Check |
| --- | --- | --- |
| S1 | Omitted and explicit `md` retain the current circle, target and wrapping gaps; `sm` uses compact token dimensions with the same focus and selection treatment. | Public DOM tests for presets, native picker, keyboard focus and styling hooks; `Presets` and `Compact` stories. Browser target and outline measurements remain separate. |
| S2 | The visible default is preserved. `hideValue` visually hides only the current value while the same polite status reports accepted updates. | Public role, CSS marker, controlled-request, accepted-update and visibility-toggle tests; `HiddenValue` story. Browser and AT validation remain separate. |

See the [implementation evidence](implementation-evidence.md) for observed checks and limits.
