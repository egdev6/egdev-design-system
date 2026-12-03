# Component contract — LiveBand v0.3: Pulso archive frame

- **Version / status:** v0.3 implementation snapshot for the owner-approved [#665, item 3](https://github.com/egdev6/egdev-design-system/issues/665) layout correction.
- **Approval / recovery:** [Pulso parity, L10](../../../../odd/tasks/pulso-parity.md#log), 2026-12-02: “Paridad literal en DS”. This approves the layout outcome, not image hashes or a broader Material change. The [v0.1 contract](../v0.1/spec.md) and [v0.2 managed recording preview](../v0.2/spec.md) remain historical snapshots; v0.3 replaces only their conflicting Pulso frame placement.
- **Current situation / pending decisions:** L9 identifies the former whole-anchor Surface with no padding in `useLiveBandVod`. The [implementation plan](implementation-plan.md) records the first-paint recipe. Matched browser evidence is pending.
- **Snapshot identity:** `version: v0.3`; `contentSHA256: d125096ca8ef56dd6877221f15a514a8aa08e69efd484e7150eb15435ea3b8cb`; `visualHashes: VIS-01/02 → Pending`; `approvalReference: odd/tasks/pulso-parity.md, L10 (Pulso VOD layout)`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/302`; `latestPublishedComment: Pending for v0.3`.
- **Hash definition:** SHA-256 of UTF-8 bytes from the exact `## 1. Purpose and scope` heading through EOF, with LF line endings and the final LF. The digest identifies this snapshot; it was not quoted in the owner decision.

## 1. Purpose and scope

In the Pulso Live archive, the thumbnail is framed and the recording title and date read as content below it, not copy flush against the inside of a card. The link still represents one destination. This is [S4/T6b](../../../../odd/tasks/pulso-parity.md#tasks), not the separate Material glass adoption or a redesign of the preview artwork, play marker, Field, Streams, archive rows or link.

**Cataloging — reuse and compose.** Keep the public `LiveBandVod` part of the [LiveBand organism](../../../../packages/ui/src/organisms/live-band/index.ts), re-exported by the [UI barrel](../../../../packages/ui/src/index.ts). Reuse its managed PhotoFrame, Icon and Surface recipes; neither a new component nor a caller-selected variant is needed. A consumer padding workaround keeps copy inside the frame and does not match the reference.

## 2. Anatomy and composition

| Part | Native element / composition | Pulso responsibility |
| --- | --- | --- |
| Root | Existing native anchor | Unpainted at rest, one link and focus boundary for the entire recording. |
| Managed thumbnail frame | Private wrapper inside the existing media grid | The only enclosing Surface box; contains the 16:9 PhotoFrame and decorative play. Duration stays in its existing media-grid overlay/flow placement. |
| Body | Consumer children in supplied order | Title, date and other noninteractive content remain direct children of the anchor after the media, outside the Surface and without a required padding wrapper. |
| Duration without a thumbnail | Existing plain-text duration plate | Remains after the supplied children. No synthetic thumbnail, play or media gap. |

No new Radix responsibility: navigation is native, and PhotoFrame retains its existing aspect-ratio composition. No new public part marker or override. The anchor's existing Surface marker remains for compatibility; it does not imply a painted box in Pulso.

## 3. Public API

| Input | Type / default | Rule |
| --- | --- | --- |
| `href` | Required `string` | Consumer supplies a valid recording destination. |
| `children` | Required `ReactNode` | Consumer supplies the visible name and any date/meta. Opting into managed media does not move or duplicate these children. |
| `thumbnail` | Optional `Pick<PhotoFrameProps, 'src' \| 'alt'>` | Unchanged validation; see [v0.2](../v0.2/spec.md#3-public-api). |
| `durationText` | Optional `string` | Unchanged trimming, omission and placement rules. |

[Registry](../../../../skills/_shared/prop-naming.json): retain `recording-thumbnail` → `thumbnail` and `recording-duration-text` → `durationText`. No new convention, prop, alias or exception; the two existing source hashes are refreshed separately. Compatible native anchor attributes, protected semantics and the absence of an override `className`, ref, event or `asChild` API stay as in v0.2. The register is not a React input.

## 4. Behavior

| Condition | Expected result |
| --- | --- |
| `<html data-eg-register="pulso">` and valid thumbnail | The root has no enclosing frame; the thumbnail is framed and followed by a token gap before the supplied body. |
| Pulso with missing or invalid thumbnail | The root is still unpainted. There is no managed media or media gap; children and any valid duration keep their existing order. |
| Default, Grafito, unknown register or a Pulso attribute on a non-root element | Previous computed paint, layout and spacing. Pulso-only candidates do not match. |
| Tab, Enter or pointer activation | One native link with its previous keyboard order, hit area covering media and content, and navigation to the supplied destination. No new state or event. |

Static document-scoped CSS takes effect on first paint, independent of SSR or hydration. Markup does not read the register at runtime.

## 5. Accessibility

Keep the visible recording name, informative/empty image alternative rule, decorative play and existing duration exposure. The thumbnail introduces no focusable element. The existing token focus ring stays on the whole anchor, outside media clipping; the managed forced-colors outline remains. Removing at-rest paint must not suppress a focus indicator. The media rim is decorative, not a control boundary or state cue.

## 6. Appearance

- **Root:** Keep the existing raised, no-padding Surface recipe for Grafito. Only in Pulso, reset its fill, sheen and border width, and suppress its elevation when the anchor is not `:focus-visible`. Preserve the existing corners for focus and the link's inherited ink.
- **Media:** Compose `surfaceVariants({ padding: 'none' })` for the private thumbnail box: solid level-1 fill, sheen, light edge and two-layer elevation 1 per [Material](../../../MATERIAL.md). Use its XL radius (`--radius-xl`, 22px in Pulso) and its 1px perimeter with the existing decorative `--color-alpha-red-22` rim. In Grafito the wrapper is `display: contents`, so it contributes no box, paint or spacing. PhotoFrame still owns the center crop and clipping; the existing play and duration plates are unchanged.
- **Gap:** The managed media group ends with Pulso-only `mb-3.5`. The approved [fractional spacing scale](../../../proposals/website-vi/pulso-parity-wave-1.md#a-geometry) maps `--spacing` to `--space-1` ([token source](../../../../packages/tokens/src/theme.css)); in Pulso this is 4px, so the existing 3.5 step is exactly the reference's 14px. The body adds no DS background, border or inline inset.
- **Reference bounds:** In `pulso.html:368–378`, `.vod` is an unpainted block, `.thumb` alone has the 22px radius and red rim, and `.meta` starts below it. The source strengthens the rim and adds glow on link hover, and scales/recolors play. This amendment matches the frame placement, resting rim and gap without importing the radial image fill, hover glow or play animation. The separate Material wave is unchanged.
- **Files:** Static CVA candidates in `types.ts`, per-part `cn()` in `useLiveBand.ts`, and the private media wrapper in `LiveBand.tsx`. Keep the existing `index.ts`, organism stories and public API; demonstrate the new arrangement in `LiveBandVod.stories.tsx`. `LiveBand.test.tsx` checks the public parts and `LiveBand.css.test.ts` checks production CSS emission without writing a build. **No stylesheet**, new token, dependency, custom geometry or appearance override.

### Expected-design visual reference

| ID | Scenario and provenance | Status |
| --- | --- | --- |
| VIS-01 | Pulso Live archive, feature link at rest: the supplied [reference source](../../../../odd/tasks/pulso-parity.md#log) `egdev-website/egdev-foundation/reference-web/pulso.html:1109–1119`. Compare the frame and body boundary in `PulsoArchive`. | Read-only HTML source inspected; revision and comparable PNG pending. |
| VIS-02 | Grafito at matching widths, with the original enclosing card and consumer padding in `WithRecordingPreview`. | Baseline story retained; comparable capture pending. |

Compare the archive at wide and narrow widths with the same browser, DPR, settled fonts and motion/transparency preferences. Exercise whole-link focus, narrow title/date wrapping and the long-duration case separately. No capture is adopted for this snapshot. Visual conformity: **Not evaluated**.

## 7. Acceptance criteria

| ID | Observable promise | Check |
| --- | --- | --- |
| LV3-01 | Pulso removes the enclosing paint without removing anchor focus or native navigation. | Public VOD class/role assertions and emitted root rules including the non-focus guard. |
| LV3-02 | Only the managed thumbnail receives the new Surface box with the resting Pulso rim. | Public media anatomy, scoped production CSS and `PulsoArchive` (VIS-01). |
| LV3-03 | Title and date remain outside the media with a 14px gap from tokens; absent media adds no gap or placeholder. | Public child order/fallback and emitted spacing rule. |
| LV3-04 | Grafito's original unscoped frame and layout remain, including in an ordinary document containing a nested Pulso attribute. | Public recipe assertions and emitted baseline rules; `Default` and `WithRecordingPreview` (VIS-02). |

Recorded implementation and verification are separate from approval and visual adoption; see [implementation evidence](implementation-evidence.md).
