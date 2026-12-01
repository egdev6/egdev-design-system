# Component contract — Text flood eyebrow

Status: Approved by the owner on 2026-11-30 with the recommended options (odd/tasks/website-backlog-v2.md, L7). Implementation plan pending separate approval.

- **Version / recovery:** v0.4, local amendment at `docs/components/text/v0.4/spec.md`. Approval is Pending. The [v0.1 contract](https://github.com/egdev6/egdev-design-system/issues/108#issuecomment-6251575943), [v0.2 body and foreground amendment](../v0.2/body-tone-amendment.md), and [v0.3 truncation amendment](../v0.3/truncate-amendment.md) still apply except for the explicit eyebrow opt-in below.
- **Current situation / pending decisions:** The exported eyebrow has fixed text and diamond colors and rejects both `tone` and `foreground`. §7 leaves the flood API, mark shape and visual approval open.
- **Snapshot identity:** `version: v0.4`; `contentSHA256: 13579c5e5ecbba897780237b5229d4aef24ce2e26e98dc2a39be3566e4e2a28f`; `visualHashes: VIS-01/02 → Pending`; `approvalReference: Pending`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/108`; `latestPublishedComment: Pending for this amendment`.
- **Hash definition:** SHA-256 of the UTF-8 LF payload from `## 1. Purpose and scope` through EOF including the final newline; metadata above is excluded. Approval must identify the version, payload digest, adopted visual hashes (if any), and scope.

## 1. Purpose and scope

- **Need:** The [#398 scope revision](https://github.com/egdev6/egdev-design-system/issues/398#issuecomment-6996417130) requests a readable eyebrow and visible mark on `SectionShell register="flood"`, using the same foreground role as `Heading variant="inverse"`. The later [owner note](https://github.com/egdev6/egdev-design-system/issues/398#issuecomment-7275347512) describes the uppercase, condensed Live label in Pulso. Consumer copy is not baked in. The issue body describes a radio glyph in Pulso; the revised scope requires visibility, not a particular glyph.
- **Cataloging proposal:** Add an appearance choice to the existing `@egdev/ui` Text primitive; the responsibility is still passive, non-heading typography. Unchanged Text cannot select flood ink for its eyebrow; its current `inverse` variant is a display-size title, not an eyebrow. Native labels and CSS overrides duplicate the typography recipe and cannot use the supported layout-only `className` contract to recolor the mark. No separate Live eyebrow, extraction, or new component is needed.
- **Observed evidence:** [Public barrel](../../../../packages/ui/src/index.ts) (lines 238–247, 251–252), `packages/ui/src/primitives/text/{types.ts,useText.ts,Text.tsx,Heading.tsx,index.ts,Text.test.tsx,Heading.test.tsx,Text.stories.tsx}`, and the [catalog](../../../CATALOGO.md) establish public Text/Heading and the existing eyebrow, truncation and inverse recipes. [PR #443](https://github.com/egdev6/egdev-design-system/pull/443) merged body foreground separately from accent `tone` and intentionally preserved the eyebrow. The proposal reverses only its ban on an explicit eyebrow tone for flood.
- **Non-goals:** No scene state, announcement, auto-detection of background or product, new icon API, scale or heading/title change, or change to `SectionShell`, LiveBand, or CommunityCard's separate local eyebrow. The [#612 triage](https://github.com/egdev6/egdev-design-system/issues/612#issuecomment-7277345944) drops the Live eyebrow from that request; #612 still owns the website display/section scale work. #608 owns the website's canvas and tinted surface recipe. Neither is required to fix ink on today's solid flood.

## 2. Anatomy and composition

| Part | Native element / primitive | Responsibility / allowed content |
| --- | --- | --- |
| Text root | `p` or one compatible, prop-spreading non-heading element through existing `@radix-ui/react-slot` Slot/Slottable | Consumer's passive phrasing content, once and in order. No new wrapper. |
| Eyebrow mark | Existing empty CSS `::before` diamond | Decorative only. Recommended: keep the same shape, dimensions and gap; select its ink together with the root on flood. No generated words, tooltip or focus stop. |
| Host and heading | Consumer-supplied `SectionShell` or equivalent opaque flood host; separate native `Heading` when needed | Own the band, heading rank and accessible section name. Text is not the heading. |

Stable `eg-text` and the existing `eg-text__accent` marker for display accents are unchanged. No newly exposed mark element or selector. No new Radix primitive or dependency.

Example for both product registers (only the explicit host is relevant):

```tsx
<SectionShell register="flood">
  <Text variant="eyebrow" tone="flood">Live · Twitch</Text>
  <Heading level={2} variant="inverse">Watch the stream</Heading>
</SectionShell>
```

## 3. Public API

| Input | Type / default | Proposed contract |
| --- | --- | --- |
| `Text.variant` | Existing `TextVariant`: `eyebrow`, `display`, `hero`, `section`, `show`, `inverse`, `body`, `body-large`, `lede`. Default `eyebrow`. | No value added or removed. Existing normalization remains. |
| `Text.tone` on the eyebrow branch | **New:** `variant?: 'eyebrow'; tone?: 'flood'`. Omission keeps the existing ink recipe. | Explicit opt-in when variant is `eyebrow` or omitted. Only `flood` is supported on this branch. It changes **both** label and mark color, not type, semantics or surface paint. |
| `Text.tone` on other branches | Existing `TextTone = 'canvas' \| 'raised'` for non-inverse title variants (default `canvas`); unavailable on `inverse` and body variants. | The exported `TextTone` stays display-accent-only. No `flood` value in the type or this branch. |
| `Text.foreground`, `accent`, `accentBreak` | Existing body and title contracts in [v0.2 §3](../v0.2/body-tone-amendment.md#3-public-api). | Remain unavailable on either eyebrow treatment. `foreground="on-flood"` continues to be a body foreground, not an eyebrow mark control; display accents are unchanged. |
| `children`, `asChild`, `truncate`, native props and `className` | Existing `TextProps`; required `children: ReactNode`; `asChild` and `truncate` are optional booleans, default false. | Preserve [v0.3](../v0.3/truncate-amendment.md) including Slot and truncation limits. No public ref; a compatible slotted child's own ref is preserved. Native paragraph prop routing and protected inputs stay unchanged. |

- **Prop conventions:** Checked meaning, canonical names and aliases in the [registry](../../../../skills/_shared/prop-naming.json), [generated view](../../../prop-naming.md) and [workflow](../../../../skills/_shared/component-contract.md#prop-naming-registry). Reuse approved `surface-material-tone` → `Text.tone`: proposed eyebrow-only usage `tone?: 'flood'` alongside the existing title usage. This is a color pairing for one Material context, not `section-register` (host selection) or a different `visual-treatment` typography value. Keep `visual-treatment` → `variant`, `slot-composition` → `asChild`, and `single-line-text-truncation` → `truncate` unchanged. The [approved Text foreground exception](../v0.2/foreground-exception-approval.json), `exception:surface-material-tone:Text:foreground`, remains body-only; no new convention, alias or exception. No mark prop.
- **Reviewed source:** `{path: 'packages/ui/src/primitives/text/types.ts', symbol: 'TextProps', revision: 'sha256:41a2d11b8fd42de6f7ec8fc8b05d203459c1dd93eb62b184b8f83e75ebe0f4fc'}` and its `TextVisualProps` branches. This is the baseline, not an implemented usage; any separately authorized registry update must use the resulting reviewed bytes. Convention approval is not spec approval.
- **Compatibility / controls:** Additive to the eyebrow branch; retains named exports, display and body call sites, Heading API and default visuals (including the existing diamond). Add English `@control select` documentation per declaration, showing valid combinations in stories. Do not assume flat docgen can enforce branch-specific options or add a fake public default for omitted eyebrow tone. No controlled/uncontrolled state, events or new native/Slot attributes. Packed React 18/19 compatibility is pending verification.

## 4. Behavior

| Input / context | Proposed observable result | Event |
| --- | --- | --- |
| Eyebrow tone omitted (including default Text) | Same secondary label and neon diamond as today. No change even under a flood ancestor: the consumer explicitly opts in. | None |
| Explicit `tone="flood"` on explicit or default eyebrow | Label and diamond use the existing on-flood token. Native/Slot structure, content and eyebrow typography are unchanged. Does not add a background or infer a host. | None |
| Unsupported eyebrow tone, a malformed explicit variant, or untyped flood tone on another branch | Unsupported combinations do not activate the treatment or leak a tone attribute. A malformed explicit variant still falls back to the existing default eyebrow. Keep other branches' existing color/normalization (including the independent existing inverse behavior). | None |
| `truncate={true}` with an eligible root and bounded, shrinkable host | The existing one-line behavior and decorative diamond positioning apply with the selected ink. Full content stays in the DOM; the host supplies a visible route to it. Toggling the tone does not toggle truncation; changing or removing tone restores the previous ink. | None |

No data state, keyboard, event synthesis or active/live semantics. The consumer selects flood only on the solid flood band, supplies a full label (including words conveying any actual status), and keeps the current website native-label mitigation until the shipped and visually checked replacement is available.

## 5. Accessibility

- Preserve the native paragraph or compatible slotted element and full source text. The empty pseudo-element adds no text or accessible name, role, focus target, or announcement. Case is a visual transform; the label's words and reading order remain intact. The host names its own section and supplies any actual live-region semantics if appropriate; no changes to focus, keyboard or touch on the passive label.
- For normal color modes, require at least **4.5:1** for the small eyebrow text and a **3:1** visibility floor for the decorative mark against the actual background. The latter is a design threshold, not a claim that a purely decorative diamond is required by WCAG non-text contrast. The words carry the meaning independent of color or shape. Verify text at zoom and in forced colors without disabling system overrides; loss of a purely decorative mark in forced colors must not remove meaning. Preserve v0.3's full-text route when truncating.
- No claim for flood ink on an arbitrary dark, tinted, translucent or gradient host. Test the effective color where the eyebrow actually paints, not just declared tokens.

## 6. Appearance

| Treatment | Label and mark | Typography / surface |
| --- | --- | --- |
| Default eyebrow | `text-fg-secondary` plus `before:bg-fg-brand-default` as today | Existing condensed `font-display`, `uppercase`, `text-label-eyebrow` and diamond geometry/gap. |
| Flood eyebrow (opt-in) | `text-fg-on-flood` plus `before:bg-fg-on-flood`; match the ink role of the inverse Heading, not its display scale | Same typography, diamond geometry, gap and truncated/untruncated layout as the default. Text paints no background, shadow, glow or animation. |

**Registers and scale (S3):** the [owner decision](../../../DECISIONES.md#web-and-app-registers-30-november-2026) keeps Grafito and the ×0.8 type scale for apps and selects a black canvas, red-tinted surfaces and full type scale for the website. Those are product surroundings, not new meanings of the `flood` band. The [current SectionShell flood recipe](../../../../packages/ui/src/templates/section-shell/types.ts) paints the same opaque `--color-bg-flood` with no background image, regardless of the underlay. The opt-in is supported on that band in either product; do not use it on the black canvas, red-tinted card surfaces or Grafito outside a flood host. If a future register changes the actual band paint or layers effects over it, remeasure before declaring support. This amendment adopts no red-tinted recipe and adds no app/website selector. Its typography follows the effective eyebrow token: [current source](../../../../packages/tokens/src/theme.css) documents 11.2 px (14 px ×0.8), line height 1.2, weight 700 and tracking 0.12em. The 14 px base is source evidence, not a separately approved value/selector for a website token. Any register-scoped unscaled eyebrow token/value selection needed for website scale parity is **Pending owner confirmation**; no #612 heading steps are specified here.

**Observed contrast calculation (solid sRGB tokens, not a new browser run).** Source: `packages/tokens/src/theme.css:19,27,31,73–79,133–135,151`, plus the Text and SectionShell recipes above. Linearize sRGB channels at 0.04045, compute relative luminance with 0.2126/0.7152/0.0722 weights, then divide `(Llighter + 0.05) / (Ldarker + 0.05)`. Values are display-rounded; use the unrounded comparison to [WCAG normal-text contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html).

| Ink | Solid host | Ratio | Interpretation |
| --- | --- | ---: | --- |
| Current `--color-fg-secondary` (#CCCCCC) | Flood #FF0036 | 2.46:1 | Fails small text. This is the checked branch's gray text, not the older issue's color description. |
| Current diamond `--color-fg-brand-default` (#FF0036) | Flood #FF0036 | 1.00:1 | Invisible. |
| `--color-fg-default` (#FFFFFF), comparison only | Flood #FF0036 | 3.96:1 | White is not a small-text substitute. |
| Proposed `--color-fg-on-flood` (#000000) on label and mark | Flood #FF0036, in either product register | 5.31:1 | Passes both thresholds. [v0.2 browser evidence](../v0.2/implementation.md#parent-browser-verification-2026-11-17) independently reports 5.31:1 for the same token pair on body text, not the proposed eyebrow. |
| Proposed ink misapplied to dark surroundings | Black #000000 / Grafito surface-0 #141518 | 1.00:1 / 1.15:1 | Unsupported. No values for the future #608 surfaces are assumed. |

**Recipe and file roles:** Use mutually exclusive static CVA color utilities in `types.ts`, derived in `useText.ts` and merged with the established `cn()` rules; do not add both conflicting color utilities. No inline appearance, dynamic geometry, new token for the flood treatment, dependency, legacy CSS changes or new Material paint. `className` remains outer layout only; the existing `@classNameAllows` width/constraint properties and recognized placement/merge precedence are unchanged. Neither Slot child's CSS nor classes confer arbitrary appearance override. **No stylesheet**, new internal module or extra component. Keep the six roles: `types.ts` props/CVA and controls, `useText.ts` resolution, `Text.tsx` existing JSX/Slot, `Text.test.tsx`, `Text.stories.tsx` and `index.ts` existing exports. Heading's source and public behavior are outside the change.

### Expected-design visual reference

| Visual ID | Proposed component-zone capture | Source / status |
| --- | --- | --- |
| VIS-01 | Condensed uppercase “LIVE · TWITCH” with a visible on-flood mark beside an inverse Heading, on an opaque red band | [Pulso description](https://github.com/egdev6/egdev-design-system/issues/398#issuecomment-7275347512) is textual context; approved preview/version and mark choice Pending. |
| VIS-02 | Same flood label above a Grafito app underlay, and unchanged default eyebrow off flood; include narrow/truncated case with a full-text route | Approved comparison source, image and adoption Pending. Historical v0.2 body screenshots do not approve this appearance. |

Propose narrow (390 CSS px) and wide (1280 CSS px) component crops on dark website and app hosts. Agree on viewport heights, device scale, browser/version, loaded Barlow Condensed fonts, motion/transparency, and effective register/type-scale configuration. With authorized read-only preview/hosting and browser access, use Playwright MCP for real component-zone captures, record provenance, date/tool, conditions and SHA-256 per [capture guide](../../../design/README.md), and obtain scoped human adoption. No approved visual source/capture permission was supplied. Capture Pending; visual conformity **Not evaluated**.

## 7. Acceptance criteria

All checks below are planned except the stated token calculation; stories do not replace tests.

| ID | Observable promise | Planned check / story | Observed evidence |
| --- | --- | --- | --- |
| TE-01 | Only explicit `flood` on the eyebrow branch (including the omitted default variant) opts in; invalid combinations normalize without leaking props. | Public render, rerender, and type tests, including unsupported `canvas`/`raised` on eyebrows, an invalid explicit variant, and `flood` on title/body/Heading; real docgen/Controls plus valid-combination stories. | Source inspection only; new tests Pending |
| TE-02 | The label and chosen mark meet 4.5:1 and 3:1 on the actual solid band in both product contexts; no other background is painted by Text. | Real browser computed foreground, pseudo-element paint, and effective background; test `SectionShell register="flood"` over black and Grafito, then the actual approved website register when available; VIS-01/02. | Static token calculation: 5.31:1 for both on current flood |
| TE-03 | The label displays condensed uppercase with existing eyebrow weight, tracking and gap, distinct from inverse Heading typography; it follows the active scale without changing layout when tone changes. | Compare browser font metrics and casing with/without opt-in and at zoom; document current and eventual website scale evidence independently. | Pending |
| TE-04 | Paragraph and compatible Slot preserve markup/attributes and readable full text; truncation retains exactly one decorative mark and no added semantics/focus. | Public DOM/Slot, supported class-merge and accessibility tree checks plus browser layout, forced-colors, keyboard and full-text-route check with v0.3 constraints; VIS-02. | Pending |
| TE-05 | Default eyebrow, display/body variants and Heading keep the same API and recipes; no card-local eyebrow or scale/register change. | Focused Text/Heading preservation tests (including inverse ink and accent behavior); source/diff audit; existing default, body and inverse stories. | Pending |
| TE-06 | Shipped static utilities resolve both label and mark tokens, and the part works without a consumer Tailwind compiler. | Built-CSS scan and packed React 18/19 types/SSR/consumer rendering; inspect actual Controls and owner-verify the flood story before consumer migration. | Pending |

### Spec closure and blocking decisions

| ID | Owner choice | Recommendation |
| --- | --- | --- |
| TE-D1 | Permit eyebrow-only `tone="flood"` as drafted, or choose a separate `variant="eyebrow-inverse"` with no new eyebrow tone (requires a revised snapshot). | Use `tone="flood"`; keeps the same typography and preserves the already scoped body `foreground` and title `TextTone` APIs. |
| TE-D2 | Retain the geometric diamond in on-flood ink, or match the Pulso description with a decorative same-ink `Icon name="radio"` for this treatment (requires a revised snapshot and truncation/layout checks). | Retain and recolor the diamond: one legible recipe for both registers without making a generic eyebrow imply broadcasting. the public `Icon` already supports `name="radio"`; no new icon or prop is approved. |
| TE-D3 | Deliver the ink/mark treatment in Milestone III and verify full-size website adoption separately, or require the full-size label and ink/mark treatment to ship together before replacing the website's native label. | Deliver the bounded contract independently; unresolved website sizing remains Not evaluated, not full Pulso parity. Confirm any new token value/selection before use. |
| TE-D4 | Approve the exact snapshot with captures explicitly Pending, or defer until proposed references can be captured and compared. | Review the contract now; capture and adopt comparable references before the owner Storybook handoff. |

Seven blocks and check mappings are drafted; decisions, visual evidence and scoped approval are not closed. #398 is the request, not a replacement for canonical #108. Preserve historical snapshots; any later adopted visuals must bind a recoverable snapshot with their hashes. After owner resolution, obtain separate plan approval, implementation and owner Storybook verification before an issue-scoped PR. No GitHub mutation, code, token or dependency change is authorized by this draft.
