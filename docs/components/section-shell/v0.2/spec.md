# Component contract — SectionShell

- **Version:** v0.2
- Status: Approved by the owner on 2026-11-30 with the recommended options (odd/tasks/website-backlog-v2.md, L7). Implementation plan pending separate approval.
- **Approval / recovery:** This file is the review snapshot; the [v0.1 contract](../v0.1/spec.md) and its [recorded approval](../v0.1/implementation-plan.md) are the baseline.
- **Current situation / pending decisions:** [#621](https://github.com/egdev6/egdev-design-system/issues/621), Website VI in [#491](https://github.com/egdev6/egdev-design-system/issues/491). The frame always has a viewport minimum; the follow-on recordings section does not need it. The opt-out and its padding policy are pending.
- **Snapshot identity:** `version: 0.2`; `contentSHA256: a3dd1f1b6222f60434a64f902f6bf480b5558a6c17f4252a1ff77298b3faf080`; `visualHashes: VIS-01 → Pending`; `approvalReference: Pending`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/291`; `latestPublishedComment: Pending (this snapshot unpublished)`.
- **Hash definition:** SHA-256 of UTF-8 bytes from the full `## 1. Purpose and scope` line through EOF, including the final LF; metadata above it is excluded.

## 1. Purpose and scope

- **Need / non-goals:** Support a natural-height follow-on section with the same section frame, optional page wrap and selectable register. For the Live scene, a full-height red band can be followed by a dark archive with no second viewport of reserved height. No nested zone, automatic neighbor detection, fixed-height mode, new register, fade, effect or episode data.
- **Cataloging decision — variant:** Reuse the SectionShell template in `@egdev/ui` and vary only vertical sizing. Today `wrap={false}` changes the width wrapper, not height, and all five registers share the same minimum. A consumer can clear a zero minimum for placement under DS046, but that alone keeps the extra fixed-nav padding and is not a documented content-height recipe. Composing a raw section/Stack would repeat the frame; Footer is a different landmark and does not substitute for it.
- **Public evidence:** `packages/ui/src/index.ts:251–252` publishes the template and its types. `packages/ui/src/templates/section-shell/types.ts:35–56`, `useSectionShell.ts:5–21` and `SectionShell.tsx:5–8` establish the frame and wrapper; reviewed `Default`, `WithoutWrap`, `FiveRegisters` and `HostFixedBar`. [Footer v0.4 §6](../../footer/v0.4/spec.md#6-appearance), line 159, is the natural-height precedent, explicitly excluding viewport sizing/centering/nav compensation from Footer. It does not authorize transferring a Footer recipe, changing Footer, or removing SectionShell's existing default.

## 2. Anatomy and composition

| Part | Responsibility | Native element / Radix primitive | Allowed content |
| --- | --- | --- | --- |
| Root | Passive section frame in either height | `section.eg-section` | Host-supplied content in reading order |
| Optional wrap | Page measure and gutters | `div.eg-section__wrap` | Same children; none inserted for `wrap={false}` |

No Radix primitive needed for a passive section. Keep markers, wrapper, DOM and native semantics in both modes. The host places sibling shells in document order, for example `register="flood"` with default height followed by `height="content" register="pro"` over a host-owned dark canvas. Color choice and section sizing are independent.

## 3. Public API

| Prop / event | Type | Required | Default or rule | Description |
| --- | --- | --- | --- | --- |
| `height` (proposed) | `'viewport' \| 'content'` | No | `viewport`; an out-of-union runtime value falls back to it | Select normal viewport minimum/nav reserve or natural content height with ordinary section padding. Not a fixed height or length. |
| `register` | `SectionShellRegister` (`'pro' \| 'show' \| 'flood' \| 'deep' \| 'grafito'`) | No | `pro` | Existing scene paint and foreground, independently selectable. |
| `wrap` | `boolean` | No | `true` | Existing centered wrapper and width policy. |
| `children` | `ReactNode` | Yes | Host-supplied | Unchanged content and order. |

**Prop conventions:** [Registry](../../../../skills/_shared/prop-naming.json), [generated view](../../../prop-naming.md), [lookup workflow](../../../../skills/_shared/component-contract.md#prop-naming-registry). Keep `section-register` → `register`, `section-content-wrap` → `wrap`. By meaning/name/aliases, `compact-presentation` is for icon-only launchers that retain their accessible name, `host-fill` fills a definite host and creates internal scrolling, and `viewport-max-height` caps a scroll viewport; none denotes a section sizing policy. Propose `section-height` → `height`, a finite policy for reserving a viewport minimum or sizing a section to its content, not numeric dimensions, control density, tone or scrolling. Component-specific type `'viewport' | 'content'`; proposed, no aliases or exceptions, `approval: null`. Reviewed baseline `source: {path: "packages/ui/src/templates/section-shell/types.ts", symbol: "SectionShellProps", revision: "sha256:2ffb7ade60035149a30c05ad5f32666f4087e7d5ef0d522b8182876266585cd1"}`. No changed declaration exists yet; re-review changed source before recording usage. The planned English JSDoc has `@control select` and a bare `@default viewport`.

**Native props / refs / compatibility:** Native section attrs keep their current target and exclusions (`role`, `style`, `dangerouslySetInnerHTML`); height is consumed, never emitted. No ref, `asChild`, controlled state or custom event API. No export rename or compulsory option. Existing calls keep the same computed results.

## 4. Behavior

| Initial state / action | Expected result | Emitted event |
| --- | --- | --- |
| Missing, explicit `viewport`, or out-of-union height | Existing viewport minimum and nav offset; can grow above the minimum with long content | None |
| Explicit `content` on the following sibling | In normal flow, height is its content plus ordinary token padding; no viewport minimum or fixed-nav reserve; long content increases height rather than scrolling inside | None |
| Change register or wrapper in either mode | Existing paint and wrapping rules; no sibling effects or reordering | None |

No own data state or choreography. The host owns fixed-bar scroll padding, anchor position, names, group edges, section order and effects. Compact height does not change a scroll director or guarantee its timing.

## 5. Accessibility

Use the same native section, named by a host heading via `aria-labelledby` or by `aria-label` when appropriate; two purposeful landmarks should have distinct names. Host-provided IDs and `data-zone` pass through with unchanged semantics. No additional tab stop, keyboard handlers, announcements or touch target; descendants own their interaction and focus. Verify that the real fixed bar and host scroll offsets still leave the archive heading and focused controls visible.

## 6. Appearance

| Variant axis | Allowed values | Default or rule | Combinations / restrictions |
| --- | --- | --- | --- |
| Height | `viewport`, `content` | `viewport` | Independent of register and wrapper |
| Register / wrap | Existing five recipes; wrapped or unwrapped | `pro` / `true` | No palette or width change |

- **Tokens / Material:** Proposed static height axis in CVA: viewport keeps `min-h-[var(--section-min-height)]` (currently `100dvh`) and `pt-[calc(var(--nav-height)+var(--space-8))]`; content emits `min-h-0 pt-8` with the existing `pb-8`. Keep flex, isolation, centering (no free space at natural height), wrap measure/gutters, register recipes and reduced-transparency behavior. No height cap, new paint, token, inline geometry or new motion. The explicit reset must win over the retained `.eg-section` minimum and padding at `packages/ui/src/styles/legacy/bundle.css:1045–1051` via the existing utilities layer, not legacy CSS edits or class-string order.
- **Register boundary:** [The website/app decision](../../../DECISIONES.md#web-and-app-registers-30-november-2026) leaves black/full-scale to the website and Grafito/0.8 scale to apps. This variant does not implement that switch or need #608/#612 to ship; consumers choose existing host/register paint independently of height.
- **Classes / files:** Preserve root external-placement-only and no public wrapper overrides, with per-part `cn()`. `types.ts` owns optional API and static axis, `useSectionShell.ts` selects it and composes classes, JSX preserves the structure, tests and stories cover both heights, and `index.ts` keeps the public entry points. No stylesheet or extra module.

### Expected-design visual reference

| Visual ID | Image / scenario | Source and conditions | Status |
| --- | --- | --- | --- |
| VIS-01 | Pending — full-height flood then content-height archive with small content, wide and narrow; include a long-content/focus case | Issue's Pulso Live comparison; the historical v0.1 register board deliberately shortened the minimum and cannot establish this pair. Agree source/revision, viewport/DPR, browser, theme, loaded fonts, motion/transparency and the crop at the join. | Pending |

Follow the [capture guide](../../../design/README.md); no capture asserted. Visual conformity **Not evaluated**. Computed height and padding require a real browser, not screenshot inspection alone.

## 7. Acceptance criteria

| ID | Observable promise | Planned test / method | Planned story / visual check | Observed evidence |
| --- | --- | --- | --- | --- |
| SS2-01 | Omitted/explicit viewport and invalid height keep old minimum, offsets, DOM and default appearance; long content still grows; the first sibling is unaffected. | `SectionShell.test.tsx` fallback/no prop leak; packed-CSS browser at two viewport heights with retained legacy layer. | `Default`, `HostFixedBar`, adjacent fixture, VIS-01 | Pending |
| SS2-02 | Compact archive after the band uses only content plus ordinary token padding, preserves page gutters, and grows for long content without an inner scroller. | Real browser computed minimum, padding and rects with shorter/taller content, narrow/wide; verify CSS emission and a packed consumer without Tailwind compilation. | `ViewportThenContent`, VIS-01 | Pending |
| SS2-03 | Both wraps, all registers, reduced transparency, named sections, child tab order and host anchors keep their existing behavior. | Render pair by role/name; preserve register/wrap suite, compare computed paint and test focus/anchor clearance with the host's bar. | `FiveRegisters`, `WithoutWrap`, VIS-01 | Pending |
| SS2-04 | An optional two-option select with documented default ships with unchanged native surface. | Public type fixture, real docgen/Controls checks and packed React 18/19; registry checks after separately approved usage. | `ViewportThenContent` Controls | Pending |

### Spec closure

- [x] Source observations and proposed runtime checks are separated; the seven blocks cover the delta.
- [ ] Record the decisions below and approve the exact snapshot. Visual evidence and implementation-plan approval remain separate.

**Owner decisions (blocking):** Approve `height="content"` with no extra nav reserve and symmetric existing padding (recommended for a following sibling), or keep nav compensation and remove only the viewport floor. Separately approve or decline `section-height`; agree on the Live source/conditions and capture/adoption authority. The implementation plan and owner Storybook verification are separate gates. No source, token, dependency, legacy CSS or external write is authorized.
