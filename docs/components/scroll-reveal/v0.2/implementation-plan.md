# ScrollReveal v0.2 — implementation plan (#643)

Status: Approved by the owner on 2026-11-30 (spec and implementation plan, odd/tasks/website-backlog-v2.md, L17).

- **Contract authority:** [Local v0.2 usage draft](spec.md), `contentSHA256: dc2b551c1d3e4c5d979f9ed10d187f3b87782a97088f13f451ccfd3a8adec789`; cataloging, usage and VIS-01/02 approval pending. [ODD T9, S1–S5](../../../../odd/tasks/website-backlog-v2.md#specs). Conditional feasibility plan, not implementation-ready.
- **Plan identity:** `contentSHA256: af7e4d88d38da8f98c37f713e200ceeaf705c0f6a60164a4ffede019c4d99470`; SHA-256 of UTF-8 LF bytes from the `## 1. Authority and gates` line through EOF including final LF; header metadata excluded.

## 1. Authority and gates

Approve #643's once-only interpretation and representative group(s) before preparing integration. This is a draft feasibility plan for existing public behavior, not a plan for a new animator. Recover and pin approved spec and visual basis, then approve this plan, preview/capture access and the independent consumer follow-up separately. If repeat/exit is required, stop at the owner choice in the spec.

## 2. Intended future edit surfaces — not currently authorized

| Path | Planned responsibility |
| --- | --- |
| `packages/effects/src/scroll-reveal/ScrollReveal.stories.tsx` | Add a neutral `SectionEntrance` composition, preferably using existing SectionShell plus separate content groups. Document wrapper placement, once-only behavior and access to native targets. |
| `packages/effects/src/scroll-reveal/ScrollReveal.test.tsx` | Extend existing public-interface coverage only where the composition exposes a missing case (e.g. revisit or focus inside a retained wrapper). |
| `packages/effects/README.md` | Usage guidance for native section structure, focus and reduced-motion behavior. |
| Website home call site | Separate authorization; select groups and adopt wrappers in stable native flow. No product content or live dependencies in the DS story. |

Keep `types.ts`, `useScrollReveal.ts`, `ScrollReveal.tsx`, exports, HomeTemplate and other effects, metadata, registry, token values, dependency and legacy CSS unchanged. **No stylesheet** or additional observer. No integration surface outside the listed package paths commissioned here.

## 3. Design of the change

Compose one default ScrollReveal inside each approved section's in-flow content position. Leave the native section, stable anchor/id, sticky ancestor, skip target and all page controls outside the animated group. The consumer keeps wrappers mounted and chooses neutral examples with natural height; do not set up a DOM scan of section markers, autofocus, any delay, or a duplicate ScrollReveal observer for a group. If the wrapper would change grid/flex participation or anchor measurement, move it to a stable inner slot; do not fix geometry with new classes on the template.

## 4. Test-first sequence

- **No DS behavior RED expected:** v0.1 already supplies the behavior. Establish the base with the public suite first; do not fake a runtime regression to justify an example. In the separately approved consumer follow-up capture a real baseline with no entrance at the designated group, add the same first-visit no-motion-preference test, then verify the minimal wrapper meets SR2-01 and passes the preservation cases.
- **PRESERVE:** existing explicit wipe, delay and restricted native `asChild` continue to work. Check first entry, reverse and link revisit, initial/hash/restored views, missing IO/media/JS, initial/live reduced motion and focus while waiting. Compare scroll extent, tab order, section anchor geometry and HomeTemplate's layout reads before/after. Real browser evidence, not class snapshots, establishes motion and focus.
- If any case would require changing the ScrollReveal hook, the director, or tweaking native scrolling, record a failing public witness and return for approved scope. No timeout or screenshot can stand in for observed terminal visibility.

## 5. Stories, checks and delivery

Add the existing-component example with autodocs, `Meta`/`StoryObj` and required/example args only; no `play`, manual controls or preview-wide state. Verify in compiled and packed/native styles and preserve SSR/no JS. Planned commands only (not run for this draft):

```sh
pnpm test packages/effects/src/scroll-reveal
pnpm test packages/effects/src/home-template
pnpm typecheck
pnpm tokens
pnpm --filter @egdev/effects build
pnpm test:package-exports
EGDEV_CONSUMER_OFFLINE=1 pnpm test:package-consumption
```

Use the VIS-01/02 scenario and an authorized production-like website smoke test after the change. Record motion/focus results separately from optical comparison, then owner Storybook verification before the issue PR. Keep the product-only adoption separately reviewable.

**Size:** Small, no DS runtime changes; roughly 70–125 changed handwritten lines of examples, docs and any focused tests (0.5–1 engineering day); estimated 20–50 lines for separately authorized website composition. **Risk/stop:** wrong interpretation of “section change”; an animated wrapper changes layout, moves a 3D anchor, affects focus or adds paint work. Do not broaden to full-page transition work without a new choice.
