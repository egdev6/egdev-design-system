# Field v0.6 — readout marker and generalized scoped typography

- **Version / status:** v0.6 — Approved 2026-12-01 (owner, in session). Implementation plan requires separate approval.
- **Amends:** The Field contract as amended by [v0.5 row scale](../v0.5/row-scale-amendment.md) and the #411 scoped-typography clause. Everything not stated here is unchanged.
- **Consumer request:** [#668 scope extension](https://github.com/egdev6/egdev-design-system/issues/668#issuecomment-7322620659) (Quorb Settings slider rows with `readout`; quorb#333, quorb#343 commit `1abc644`).
- **Approval / recovery:** Owner session 2026-12-01. Direction approved with "si" to: stable `eg-field-readout` marker plus generalizing the scoping clause to `eg-label`, `eg-field-message` and `eg-field-readout` in any Field layout, typography-only and token-backed. This spec does not authorize implementation; a separate plan approval is required.
- **Snapshot identity:** `version: v0.6`; `contentSHA256: c9ab35721014b2efc7cbb1c67e49e5414cc864fda99617f307cb1ff6a8f346c2`; `visualHashes: VIS-01 Pending (scoped row-scale Slider row)`; `consumerRequest: #668`; `latestPublishedComment: Pending`.
- **Hash definition:** SHA-256 of the UTF-8 payload from the line-start `## 1. Purpose and scope` through EOF, with LF line endings and the final newline. Tracking metadata above that heading is excluded.

## 1. Purpose and scope

**Proposal.** Let the v0.5 row type scale reach every Field text part in every layout: the readout gains a stable public marker, and the scoped-typography clause stops being conditioned on `choice-trailing`.

**Evidence (current behavior).** The readout renders with `cn(fieldReadoutVariants())` only — `text-label-default tabular-nums text-fg-default`, no `eg-*` marker (`packages/ui/src/molecules/field/types.ts:140`, `useField.ts:95`) — so a consumer cannot target it through the published contract at all. The v0.5 clause (`types.ts:23-28`) sanctions scoping only "in choice-trailing", while Quorb's slider rows (`readout` + `Slider`) use the stacked layout.

**Cataloging (CATALOGACION: variante/enmienda).** Contract amendment to the existing Field molecule; no new component, prop or token (the v0.5 row tokens already cover 15px/13px).

**Rationale for generalizing.** Keeping the clause conditional on layout is complexity without protection: the guardrails that matter are "typography only, token-backed values only, never colors, geometry or control parts", and they hold identically in every layout.

**Non-goals:** new props; new tokens; scoping of colors, geometry or control parts; any change to readout content, `htmlFor` wiring or `tabular-nums` behavior.

## 2. Anatomy and composition

Unchanged parts; the readout element adds the stable public marker `eg-field-readout` alongside its existing classes. Markers remain public API, never styled by `id`.

## 3. Public API

No prop changes. **Prop naming:** not applicable.

- **New public marker:** `eg-field-readout` on the readout element (additive; existing classes unchanged).
- **Amended #411 clause (normative wording):** a root-scoping class may target `eg-label`, `eg-field-message` and `eg-field-readout`, in any Field layout, for token-backed font family, size, weight and line-height; not colors, geometry or control parts. The row scale uses the v0.5 `--text-row-label` / `--text-row-description` token families; the readout uses the label family. CSS layer and specificity determine precedence; `cn` only merges utilities.

**Compatibility:** additive. Adding a class to the readout cannot break consumers that do not select it; no selector in the repository or sanctioned contract matched the readout before.

## 4. Behavior

Unchanged.

## 5. Accessibility

Unchanged. Scoped typography cannot change colors, so contrast is unaffected; the readout keeps `htmlFor` and disabled-opacity behavior.

## 6. Appearance

- Default rendering is unchanged except for the added marker class (pinned by AC-01).
- No new tokens. No stylesheet. VIS-01 (scoped row-scale Slider row) Pending.

## 7. Acceptance criteria

All Pending.

| ID | Promise → check |
| --- | --- |
| AC-01 | The readout carries `eg-field-readout` plus exactly its previous classes; default Field rendering is otherwise unchanged (pin test vs current output). |
| AC-02 | In a packed consumer, a scoped rule using only row tokens styles label (15px/500), readout (15px/500) and message (13px/400) in a stacked `readout` + Slider row, and does not reach the Slider. Browser computed-style check. |
| AC-03 | The clause JSDoc names the three parts and drops the layout condition; docgen output is unchanged (no API change). |
| AC-04 | A story shows a scoped row-scale Slider row with readout, LTR and RTL; its capture becomes VIS-01. |
| AC-05 | Quorb retires its slider-row theme override (`TODO(egdev-design-system#668)`). Consumer check after release. |

## Resolved decisions

- **D1:** Generalize the scoping clause to the three text parts in any layout (owner: "si" to the recommended direction).
- **D2:** Marker name `eg-field-readout`, following the `eg-field-message` part-naming pattern.
