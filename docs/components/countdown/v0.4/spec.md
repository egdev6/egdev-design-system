# Component contract — Countdown

- **Version:** v0.4
- Status: Approved by the owner on 2026-11-30 with the recommended options (odd/tasks/website-backlog-v2.md, L7). Implementation plan pending separate approval.
- **Approval / recovery:** This file is the proposed review snapshot. Preserve the [approved v0.2 contract](https://github.com/egdev6/egdev-design-system/issues/82#issuecomment-6251498632) and the [v0.3 documentation-only mapping](../v0.3/spec.md); neither approves a footer.
- **Current situation / pending decisions:** [#622](https://github.com/egdev6/egdev-design-system/issues/622), Website VI in [#491](https://github.com/egdev6/egdev-design-system/issues/491). The readable date is required and rendered by Countdown today. The owner must decide whether to amend its composition boundary for the exact row or accept the consumer-only fallback.
- **Snapshot identity:** `version: 0.4`; `contentSHA256: f97cbb4a4c9f5030a1cfa6f15a2d6fd2d1d2ed49e51480a36f0dc4428f81c825`; `visualHashes: VIS-01 → Pending`; `approvalReference: Pending`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/82`; `latestPublishedComment: Pending (this snapshot unpublished)`.
- **Hash definition:** SHA-256 of UTF-8 bytes from the full `## 1. Purpose and scope` line through EOF, including the final LF; metadata above it is excluded.

## 1. Purpose and scope

- **Need / non-goals:** Render a host-supplied action and the existing readable date in one row below the readout: action left, date right in the LTR reference. Keep one visible date and a quiet, passive timer. No Twitch-specific API, recurring schedule, auto-switch to elapsed time, second date input, slot for arbitrary footer regions or new announcement.
- **Cataloging decision — bounded amendment for the exact row:** Reuse the Countdown atom's clock, formatting and semantics and compose one host action alongside its date, outside the timer role. No variant can insert the missing element. Consumer composition in `LiveBandField` can already put a Button after Countdown, but its required visible `<time>` stays inside, before the Button. Reproducing the exact row that way would duplicate the date, hide it or target an internal node. If the exact row is not required, prefer that consumer composition with a single date followed by the action and no library change. Do not make the timer manage a separate control or general-purpose compound footer.
- **Public evidence:** `packages/ui/src/index.ts:5,8,25,177–183` exports Button, Countdown, Link and LiveBandField. `packages/ui/src/atoms/countdown/Countdown.tsx:9–24`, `types.ts:13–47` and `useCountdown.ts:174–212` show the owned time, role and related IDs. `packages/ui/src/organisms/live-band/LiveBand.stories.tsx:18–32` already composes the Button as a separate sibling. Reviewed `Countdown.test.tsx`, `Default`, `InvalidDeadline`, `Expired` and `WithExpiration`. No interaction dependency is needed for layout.

## 2. Anatomy and composition

| Part | Responsibility | Native element / Radix primitive | Allowed content |
| --- | --- | --- | --- |
| Root, no slot | Shipped timer and layout | Existing `div.eg-countdown[role="timer"]` | Existing label, digits, time and status |
| Root, with slot | Passive layout for readout and footer row | Existing root marker on a neutral `div`; no landmark | Timer subtree then the internal footer row |
| Timer, with slot | Same named quiet readout and status, separate from action | Inner `div[role="timer"]` | Label, current digits and applicable state message |
| Footer row | Place action before the existing date | Internal neutral `div`, not a semantic `footer` | One consumer element, then the same `<time>` if the deadline is valid |

No new Radix primitive, marker or exported part. Keep `eg-countdown`, `__label`, `__row`, `__unit`, `__value`, `__name` and the state marker on the root. The consumer composes the action with its existing Button or Link API; Countdown adds no handlers and does not manage it.

## 3. Public API

| Prop / event | Type | Required | Default or rule | Description |
| --- | --- | --- | --- | --- |
| `actions` (proposed footer slot) | `ReactElement \| null` | No | Omitted; no fixed default tag | One host-supplied Button or Link for this deadline. The component still renders the date; do not pass a date or a second action. |
| `deadline` | `number` | Yes | Safe integer Unix ms in UTC years 1–9999; no coercion | Existing instant, validated as before. |
| `deadlineText` | `string` | Yes | Existing blank fallback to UTC ISO; absent in DOM for invalid deadline | Host-formatted date/time; remains one native `<time dateTime="…">`. |
| `onExpire` | `(deadline: number) => void` | No | At most once per deadline episode | Unchanged; no new event or shared action state. |

**Prop conventions:** [Registry](../../../../skills/_shared/prop-naming.json), [generated view](../../../prop-naming.md), [lookup workflow](../../../../skills/_shared/component-contract.md#prop-naming-registry). Apply approved `trailing-actions` → `actions` with component-specific `ReactElement | null` restricted to one action; the registry already has a one-action usage in EmptyState. `panel-footer` → `footer` is a supplemental-content slot; that would imply the caller owns more than the action. `card-link-action-label` is paint-only and not applicable. Keep `deadline-instant` → `deadline`, `absolute-deadline-text` → `deadlineText` and `deadline-expiration` → `onExpire`. No new convention or alias/exception. Proposed usage, not yet in code or registry: reviewed baseline `source: {path: "packages/ui/src/atoms/countdown/types.ts", symbol: "CountdownProps", revision: "sha256:35d8c209c7aa249f4a78bb3c0c8c1154dd34affed22529cff4af8e134b97908e"}`. Re-review changed source for a usage receipt. Use English JSDoc `@control false` with a reason pointing to `WithFooterAction`; no manual argType.

**Native props / refs / compatibility:** No changes to the default markup, sizing/tone or prop forwarding. In the opt-in branch, root ID, `className`, `data-state` and allowed native attributes stay on the outer element; the timer role, its built-in ARIA and the merged `aria-describedby` move to the inner timer together. Existing protected inputs stay protected, and `actions` does not reach the DOM as an attribute. No ref, `asChild`, free `children` or controlled clock. Existing exports remain.

## 4. Behavior

| Condition | Proposed result | Emitted event |
| --- | --- | --- |
| Omitted/null slot or out-of-type non-element | Exact prior readout, date, state and order; no new wrapper or row | Existing `onExpire` only |
| Action with a valid deadline | Footer follows readout (including any status); action then the same date in initializing, running and expired states; one date only | Existing `onExpire` only |
| Action with an invalid deadline | Existing unavailable text; no digits, date or date description ID. Action remains independently available if the host still supplies it. | None |

Changing timer state or deadline must not remount the action while the slot remains in use. The consumer supplies one named action with its own navigation/disabled behavior and decides whether it exists. The slot only checks presence of a React element, not the content of arbitrary subtrees. Clock sampling, initial SSR/hydration output, formatting, validation and expiration rules remain v0.2's.

## 5. Accessibility

The timer remains named by its visible label and has `aria-live="off"`. Its existing date/status and consumer `aria-describedby` references are retained with deduplication; an ID may reference the sibling date, not the action. The date is visible, not duplicated or hidden. The action is outside the timer subtree, keeps its native role/name and is the only new keyboard stop if operable; no new tab stops, scripted keyboard handling, live announcements or automatic focus moves. Consumer owns the action's name, focus style, touch target and host-field contrast.

## 6. Appearance

- **Variant / defaults:** Preserve `size="md" | "sm"` (default `md`) and `tone="inherit" | "canvas"` (default `inherit`). The new row is purely structural. At available width lay out action at inline start, date at inline end; wrap naturally in action-then-date order at narrow widths. Do not reverse with CSS or fix widths. A localized date can wrap without clipping; when the date is absent, leave the action at inline start.
- **Tokens / Material:** Existing digit, eyebrow and date recipes are unchanged (except the row, not the date itself, owns the date's top separation in the opt-in branch). Use static CVA and existing spacing utilities for row margin/gap; use the original date ink/type; inherit the host field. No panel paint, bespoke press/motion, inline geometry, token change or dependency on the website register/type-scale work or on #607.
- **Classes / files:** Same root placement-only `className` contract, no part override. `types.ts` owns the prop/static layout, `useCountdown.ts` derives the slot and timer props through per-part `cn()`, `Countdown.tsx` renders the two shapes, and tests/stories cover the cases; keep `index.ts` and exports. No stylesheet or extra module.

### Expected-design visual reference

| Visual ID | Image / scenario | Source and conditions | Status |
| --- | --- | --- | --- |
| VIS-01 | Pending — wide action/date row on flood, narrow wrapped row with long date, and no-slot baseline | Issue's Pulso Live comparison is a reference lead. [v0.3 VIS-03](../v0.3/spec.md#expected-design-visual-reference) is historical, not adopted for this delta. Agree source/revision, viewport/DPR, browser, theme, fonts, motion/transparency, fixed clock sample and component crop before capture. | Pending |

Follow the [capture guide](../../../design/README.md); no capture asserted. Visual conformity **Not evaluated**.

## 7. Acceptance criteria

| ID | Observable promise | Planned test / method | Planned story / visual check | Observed evidence |
| --- | --- | --- | --- | --- |
| CD4-01 | Omitted/null/invalid slot keeps prior timer markup and behavior, without an extra date or row. | Preserve `Countdown.test.tsx` default, protected-prop and SSR/hydration checks; compare omitted/null structures. | `Default`, VIS-01 | Pending |
| CD4-02 | In the opt-in layout a single owned date and the action appear below the digits, in action-first order; narrow layout wraps without overflow. | Render/role checks and browser geometry at two widths with packed CSS and no app compiler, including a long localized date and the built-in ISO fallback. | `WithFooterAction`, VIS-01 | Pending |
| CD4-03 | Initializing/running/expired keep the date ID; invalid drops it, not the supplied action. Expiration fires once; a focused action keeps focus through ticks and state changes. | `Countdown.test.tsx` fake clock, deadline-change and SSR/hydration checks; assert description references, status and active element. | `WithFooterAction`, `Expired`, `InvalidDeadline` | Pending |
| CD4-04 | Timer name and quiet semantics are unchanged; one supplied operable action is outside the timer role, labelled and natively keyboard-operable. | Role/name/description tests, Tab/Enter activation, browser focus ring and contrast on flood. | `WithFooterAction`, VIS-01 | Pending |
| CD4-05 | Slot is optional and documented without a live editor; current props and exports still work. | Public type fixture, real docgen/Controls, packed React 18/19; registry checks after approved usage. | `WithFooterAction` Controls | Pending |

### Spec closure

- [x] Source observations and proposed runtime checks are separated; the seven blocks cover the delta.
- [ ] Record the decisions below and approve the exact snapshot. Visual evidence and implementation-plan approval remain separate.

**Owner decision (blocking):** A — approve the exact row with the single bounded `actions` slot and the neutral opt-in shell outside the timer role (recommended if left/right parity is required). This approval must explicitly accept the narrow composition boundary: the timer owns its date/readout, not an independent action region or workflow. B — keep the Countdown contract unchanged and put the CTA after the existing date in `LiveBandField`; accept that it will not be a shared row. If the new slot would require broader coordination or reclassification, do not implement this amendment; return to cataloging. Agree visual source/conditions and authorize reference capture/adoption separately. A later plan and owner Storybook check are required; no code, token, dependency or external write is authorized.
