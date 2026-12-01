# Field v0.5 — row type scale amendment

- **Version / status:** v0.5 — Approved 2026-12-01 (owner, in session). Implementation plan requires separate approval.
- **Amends:** The approved Field contract as amended by [v0.4 choice-trailing](../v0.4/choice-trailing-amendment.md) and its #411 scoped-typography clause. Everything not stated here is unchanged.
- **Consumer request:** [#668](https://github.com/egdev6/egdev-design-system/issues/668) (Quorb Settings rows at the app's row type scale; quorb#333, quorb#343). Companion amendment: [Switch v0.2](../../switch/v0.2/size-amendment.md).
- **Approval / recovery:** Owner session 2026-12-01. Token values and the tokens-plus-scoping mechanism were approved through a structured question ("Sí (Recomendado)" for the six tokens; "Tokens + scoping #411 (Recomendado)" for the mechanism); the spec was approved with "si". This spec does not authorize implementation; a separate plan approval is required.
- **Snapshot identity:** `version: v0.5`; `contentSHA256: 2999d6d716f7dd38f5eeb0b32ec96d6a7e127b6925845f23d1d9b52f80952855`; `visualHashes: VIS-01 Pending (scoped row-scale Switch row)`; `consumerRequest: #668`; `latestPublishedComment: Pending`.
- **Hash definition:** SHA-256 of the UTF-8 payload from the line-start `## 1. Purpose and scope` through EOF, with LF line endings and the final newline. Tracking metadata above that heading is excluded.

## 1. Purpose and scope

**Proposal.** Let a consumer render `choice-trailing` rows at a larger, settings-row type scale through the existing #411 scoped-typography surface, using design-system tokens only. No new component, prop or variant.

**Cataloging / alternatives (CATALOGACION: reutilizar).** The #411 clause (`packages/ui/src/molecules/field/types.ts:23-24`; [v0.4 amendment](../v0.4/choice-trailing-amendment.md) §6) already lets a consumer root-scoping class set token-backed font family, size, weight and line-height on `eg-label` and `eg-field-message`. What is missing is a legal token at the requested sizes: the current text scale has no step at 15px or 13px (nearest: `--text-nav-group` 14px, `--text-body-default` 12.8px, `--text-body-large` 16px, `--text-label-default` 11.2px). A `scale`/`density` prop on Field was considered and rejected: it adds API surface for a single consumer when the scoping contract already covers the outcome; it can be added later without breaking if more products adopt the row scale.

**Rejected consumer-side routes (from #668):** `layout="choice"` puts the control first (maintainer rejected); rebuilding the row with a raw Switch loses Field's `id`/`aria-describedby`/disabled wiring; raw `font-size` values in the scoping class are not token-backed; consumer-defined tokens are out of bounds.

**Non-goals:** changing Field's default typography, adding Field API, touching control geometry (the #411 clause still never reaches `.eg-switch` internals).

## 2. Anatomy and composition

Unchanged: `eg-field` root, `eg-label`, `eg-field-message` and the slotted control.

## 3. Public API

No prop changes. **Prop naming:** not applicable; no own prop is new or changed.

**Token additions (owner-approved 2026-12-01):**

| Token | Value |
| --- | --- |
| `--text-row-label` | `15px` |
| `--text-row-label--line-height` | `1.35` |
| `--text-row-label--font-weight` | `500` |
| `--text-row-description` | `13px` |
| `--text-row-description--line-height` | `1.45` |
| `--text-row-description--font-weight` | `400` |

They sit off the ×0.8 scale on purpose, like the navigation tokens (`--text-nav-row` 13.5px, `--text-nav-group` 14px — `packages/tokens/src/theme.css:265-271` precedent). The `row` name is product-neutral. Line heights follow the body and muted recipes.

## 4. Behavior

Unchanged. Larger text may wrap more; the v0.4 wrap rules apply.

## 5. Accessibility

Unchanged. Label and description wiring is untouched; colors do not change, so contrast is unaffected.

## 6. Appearance

- The six tokens are added to `packages/tokens/src/theme.css` and ship in the compiled `tokens.css`.
- The #411 clause is amended to list them as sanctioned row-scale values, e.g.:

  ```css
  .settings-row.eg-field .eg-label {
    font-size: var(--text-row-label);
    line-height: var(--text-row-label--line-height);
  }
  ```

- Field's own defaults are unchanged (`text-label-default` stays).
- The tokens also surface as Tailwind `text-row-*` utilities. The cascade (layer and specificity) decides which rule wins; `cn()` plays no role in consumer-scoped CSS.
- No stylesheet. No other appearance change.

## 7. Acceptance criteria

All Pending.

| ID | Promise → check |
| --- | --- |
| AC-01 | The six tokens exist in `theme.css` and compiled `tokens.css` with the approved values. Token build/contract test. |
| AC-02 | In a built consumer, a scoped rule using only the new tokens reaches `.eg-label` and `.eg-field-message` and does not reach `.eg-switch` or its thumb. Browser computed-style check. |
| AC-03 | Field rows without a scoping class render identically to v0.4. Regression test and story. |
| AC-04 | A story shows a scoped row-scale Switch row, covering long text and RTL; its capture becomes VIS-01. |
| AC-05 | Quorb retires its two raw `font-size` rules (`src/theme/theme.css:286-287`). Consumer check after release (#668). |

## Resolved decisions

- **D1:** The six row-scale tokens and their exact values are approved (owner: "Sí (Recomendado)").
- **D2:** Mechanism is tokens plus the existing #411 scoping; no Field prop (owner: "Tokens + scoping #411 (Recomendado)").
