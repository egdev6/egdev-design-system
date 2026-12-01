# ScrollReveal v0.2 — home section entrance composition spec (#643)

Status: Approved by the owner on 2026-11-30 (spec and implementation plan, odd/tasks/website-backlog-v2.md, L17).

- **Authority:** [ODD T9, S1–S5](../../../../odd/tasks/website-backlog-v2.md#specs). Inherits [approved v0.1](../v0.1/owner-approval.md) and its documented fail-open, once-only behavior. No public utility contract change is proposed.
- **Snapshot identity:** `version: 0.2`; `contentSHA256: dc2b551c1d3e4c5d979f9ed10d187f3b87782a97088f13f451ccfd3a8adec789`; `visualHashes: Pending`; `approvalReference: Pending`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/330` (#643 is the consumer outcome); `latestPublishedComment: Pending`.
- **Hash:** SHA-256 of UTF-8 bytes from the exact `## 1. Purpose and scope` heading line through EOF, including final LF; header metadata excluded.

## 1. Purpose and scope

Make the first arrival at an eligible home section feel like an entrance, without changing how the page scrolls or navigates. [#643](https://github.com/egdev6/egdev-design-system/issues/643) describes immediate section changes but does not say whether every return or an exit should animate. This draft proposes **one entrance per mounted content group**, not a replay or whole-section transition. The archived [Pulso director](../../../../packages/effects/reference/pulso-director.js#L519-L537) pre-reveals in-view content and unobserves entrances after intersection; that is evidence for an entrance interpretation, not a binding visual reference. No recreation of Pulso pixels, auto-stagger, scroll lock, snap, time-based section switching or change to the ambient/3D director.

**Cataloging draft — compose an existing utility in the website.** [ScrollReveal](../../../../packages/effects/src/scroll-reveal/ScrollReveal.tsx) is an atom-level presentation utility in `@egdev/effects`, available from the [effects barrel](../../../../packages/effects/src/index.ts). Its public [props](../../../../packages/effects/src/scroll-reveal/types.ts) and [hook](../../../../packages/effects/src/scroll-reveal/useScrollReveal.ts) already implement once-only reveal/wipe, focus reveal, fail-open observation and reduced motion. Reuse it for each chosen inner content group. Neither a variant nor extraction/new component is needed. Changing HomeTemplate's director would change the wrong responsibility; only revisit that route if the owner expressly needs repeatable, coordinated transitions rather than entrances. This is a usage spec, not a revision of ScrollReveal v0.1 behavior.

## 2. Anatomy and composition

| Part | Native element / Radix primitive | Contract |
| --- | --- | --- |
| Host section | Existing semantic section/SectionShell and inner layout | Owns heading association, navigation target, reserve space, scene anchors and content order. |
| Entrant | Existing default ScrollReveal `div` | Wrap one contained in-flow content group in each selected below-fold section. Leave the observed section/anchor box and sticky navigation outside the motion subtree. |
| Content | Existing text, links and layout | Preserve real visible focus, native interactions and DOM order; no cloned or overlaid content. |

No new Radix interaction. The utility's existing optional `asChild` path uses the UI package's Radix-backed Slot under its native-child restrictions; the recommended composition uses the default wrapper. Do not mount nested reveal wrappers, wrap a whole story section, put reveal on the anchor or on an ancestor that moves it, or put it around primary navigation or skip targets. `eg-scroll-reveal` and its v0.1 state/variant markers and meaning remain unchanged.

## 3. Public API

| Existing input | Type | Recommended website use |
| --- | --- | --- |
| `variant` | `'reveal' \| 'wipe'`; default `reveal` | Default fade/rise. Keep wipe available as before, but do not switch treatment automatically or use wipe for the primary composition. |
| `delay` | Optional finite nonnegative milliseconds | Omit; no offset or auto-stagger. Existing explicit delay contract does not change. |
| `asChild`, `children` | Existing optional boolean and React children | Default `asChild: false`; keep a stable content group and do not key it by active zone. |

Reuse `visual-treatment` → `variant` (see [v0.1 naming correction](../v0.1/naming-correction.md)), `entrance-delay` → `delay`, and `slot-composition` → `asChild` as recorded in the [naming source](../../../../skills/_shared/prop-naming.json) and [generated view](../../../prop-naming.md). No new convention, prop name, event or renamed existing usage. Native props, forwarded ref and reserved markers follow v0.1. No controlled state, new callback or automatic HomeTemplate observer.

## 4. Behavior

| Condition | Result | Events |
| --- | --- | --- |
| First eligible entry following ordinary scroll | The existing observer releases the group and it transitions once from fade/rise start to normal layout. It does not postpone scroll, input or navigation. | None added. |
| Exit/reenter, reverse scroll or SectionNav returns to a revealed group | The already visible group remains in its final state. Do not remount via a changing section key or animate outgoing content. | None added. |
| Initially in view (including in-view direct deep link or restored scroll) | The existing pre-pass keeps it visible without animation. SSR/no JS remains fully visible. With JS, only eligible below-fold content may arm. | None added. |
| Focus before reveal, reduced motion at load or changed live, missing observer/media capability | Fail open to visible content with no entrant displacement or delay in the reduced-motion/focus path. Tab/hash behavior and scroll position remain native. | None added. |

Eligibility is unchanged from the [v0.1 contract](../v0.1/spec.md) and actual hook: no new threshold, auto-group logic, or assumption that clicking a section link always triggers an animation. Mounted lifetime is the reset boundary.

## 5. Accessibility

Keep section landmark/name, heading link targets and tab order intact. No `aria-hidden`/inert tricks, moving focus, announcements, or disabling controls until an animation completes. Use the existing immediate reveal on `focusin`, retain visible and unobscured focus, and verify reduced motion with both initial and live preferences. In-view/deep-link content is shown without a prerequisite animation. Keyboard, touch and pointer navigation stay owned by the host and existing controls.

## 6. Appearance

Reuse v0.1's data-state utility transitions with `--duration-reveal`, `--ease-out` and its existing tokenized rise; no new timing, texture, layout geometry or Material variant. No changes to register paint, Surface, or the document's reduced-transparency/forced-colors treatment. The wrapper's supported existing classes may place it in the layout, not override its motion/visibility or hide focus; keep paint and sticky/3D geometry with the original host parts. No inline appearance or arbitrary motion utility override.

**No stylesheet.** Preserve the six existing ScrollReveal roles: `types.ts` (API/CVA), `useScrollReveal.ts` (observer/lifecycle), `ScrollReveal.tsx` (wrapper/Slot), `ScrollReveal.test.tsx` (public behavior), `ScrollReveal.stories.tsx` (examples), `index.ts` (exports). The proposed work is example/consumer composition only; no new internal module or runtime change.

### Expected-design visual reference

| ID | Proposed scenario (real capture pending) | Criterion |
| --- | --- | --- |
| VIS-01 | Two eligible home sections: first time entry sampled before/during/after, then reverse/revisit at equivalent position. | SR2-01/02 |
| VIS-02 | Same composition at narrow width; focus while armed, direct link/restored view and reduced motion. | SR2-03/04 |

Agree the expected reference and exact selected groups with the owner. Future captures: isolate real section content from the agreed read-only source, dark Pulso root, 1440×900 and 390×844 CSS px, DPR 1, record Chromium version, fonts, focus and motion/transparency preferences, scroll positions and sampled elapsed times. Historical v0.1 captures attest only to the scoped v0.1 design approval; they do not prove this website composition. No new capture/hash; visual conformity **Not evaluated**.

## 7. Acceptance criteria

| ID | Observable promise | Planned proof | Observed |
| --- | --- | --- | --- |
| SR2-01 | Offscreen eligible group enters once on first intersection with tokenized fade/rise; no changes to section height, anchors or scroll input. | Existing utility suite and an isolated browser story/consumer test, VIS-01. | Pending |
| SR2-02 | Returning by wheel, keyboard or section link to a revealed group does not re-hide or reanimate it. | Observe equivalent positions, transition/state markers and scroll behavior; VIS-01. | Pending |
| SR2-03 | Initial/reduced/live-reduced, absent capability, in-view direct link and no-JS/SSR all expose readable content with no hidden terminal state. | Existing lifecycle tests and packed browser checks, VIS-02. | Pending |
| SR2-04 | When tabbing into an armed group, focus and content are visible immediately, with original target, tab order, landmarks and fixed/sticky behavior. | Real Tab/Shift+Tab and pointer at narrow/wide sizes; anchor-motion comparison, VIS-02. | Pending |

### Owner decisions

1. **Approve one reveal on first entry (recommended)** and choose the intended below-fold groups on the website. If the requirement instead is on every active-section change, including revisits or exits, stop: return for a HomeTemplate choreography proposal with playback, reverse/navigation, focus and reduced-motion behavior defined. Do not alter the existing once-only contract by implication.
2. **Approve the default reveal and no stagger (recommended)**. If a distinct treatment is needed for a specific group, identify the outcome and approve its reference; do not copy source selectors or timing.
3. Approve capture conditions separately. Approve this exact usage snapshot and the re-pinned [implementation plan](implementation-plan.md) in separate gates. No implementation or website edit is authorized here.
