# Component contract — Hero v0.3

Status: Approved by the owner on 2026-11-30 (spec and implementation plan, odd/tasks/website-backlog-v2.md, L14).

- **Request:** [#613](https://github.com/egdev6/egdev-design-system/issues/613), [website backlog T7, S1–S5](../../../../odd/tasks/website-backlog-v2.md#specs).
- **Approval / recovery:** Amends only Hero in the [shared v0.2 scene contract](../v0.2/spec.md) ([approval](../v0.2/approval.md)) and the inherited [Hero v0.1](../v0.1/spec.md). Closing, ChapterBreak and LabStage keep v0.2. [Companion plan](implementation-plan.md) is conditional on approval of this exact change first.
- **Current situation:** Hero, Heading, the section host and the round social composition were inspected in React source. Token arithmetic is not a measurement of the website. Exact reference revision, copy, media and captures are pending.
- **Snapshot identity:** `version: 0.3`; `contentSHA256: Pending before finalization`; `visualHashes: VIS-01 → Pending; VIS-02 → Pending`; `approvalReference: Pending`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/318`; `latestPublishedComment: Pending`. #613 is the request, not a new canonical component issue.
- **Hash definition:** SHA-256 of the UTF-8 payload from `## 1. Purpose and scope` through EOF, including the final LF; tracking metadata above it is excluded. Approval binds exact payload and adopted visual hashes.

## 1. Purpose and scope

Give the website introduction a smaller, fluid display heading than the full #612 `hero` step, and let the copy start at the top of the split scene instead of hanging lower beside taller decorative media. A row of round social links can follow the supplied actions. Aim for the visual hierarchy of the reference, not a fixed top coordinate, a particular line break or baked-in site copy.

**Cataloging draft — a Hero-only register-scoped refinement, plus reuse as-is for socials.** Hero stays a passive scene organism in `@egdev/ui`, not a page or effects director. [`HeroProps` and the recipes](../../../../packages/ui/src/organisms/hero/types.ts), [`Hero.tsx`](../../../../packages/ui/src/organisms/hero/Hero.tsx) and the [public barrel](../../../../packages/ui/src/index.ts) show a composed Heading, optional consumer slots and centered split tracks. On `feat/612-web-type-scale` at 1440 CSS px, `hero` computes to 129.6 CSS px and `show` to 118.08 CSS px (arithmetic); unchanged `show` under the opt-in does not deliver the requested step near 94. The existing fixed `--text-display-show` step is 96 CSS px. Bound the existing fluid `show` in Hero alone; a fixed 96 CSS px at every width or a shared `show` retune would either impair reflow or change the other full-scale scenes. A consumer cannot set internal heading size or copy alignment through the root `className` contract. No extraction or new organism is needed.

[`SocialLinks`](../../../../packages/ui/src/molecules/social-links/SocialLinks.tsx) already delegates `outline` and `lg` to [`IconButton`](../../../../packages/ui/src/atoms/icon-button/types.ts), whose outline is circular. Both are public. Compose it through `Hero.social` unchanged, rather than add a variant, shape prop, social data API or second list. No SocialLinks or IconButton version change.

Reopen [v0.2's non-goals](../v0.2/spec.md#1-purpose-and-scope) for the local heading size and split copy alignment in the opted-in website only. No shared Heading change, automatic fit algorithm, new breakpoint, media-slot sizing, eyebrow step, effects change, global nav offset or SectionShell rewrite.

## 2. Anatomy and composition

| Part | Responsibility / native element | Change |
| --- | --- | --- |
| `eg-hero` and copy track | Passive `div` root and split or single-column grid; copy contains eyebrow, Heading, lede, actions and social in existing order | In the opted-in wide split, start-align only the copy track. Preserve media alignment, track sizes and the host's section layout. |
| Heading | Existing native `h1`–`h6` via Heading, with supplied `id`, text and optional block accent | Keep the same Heading and its semantics; cap only the `show` size in this Hero. |
| Media | Existing `aria-hidden` decorative slot | Remains non-focusable; narrow visual media-first order and DOM copy-first order stay unchanged. |
| Social | Existing optional slot after CTA controls | Supply the existing named SocialLinks list; the caption, names, hrefs, order and icons are host inputs. |

No own Radix interaction; keep Heading/Text and native controls. SocialLinks reuses IconButton's existing individual Slot/AccessibleIcon packages and native anchors. No nested controls, extra landmark, new public markers or DOM reordering. Preserve `eg-hero`, `eg-heading`, `eg-heading__accent` and the composed list/anchor markers.

## 3. Public API

| Existing input | Type and rule | v0.3 use |
| --- | --- | --- |
| `titleVariant` | Optional `'hero' \| 'show'`, default `hero`; invalid input falls back to `hero` | `hero` delegates its full current step and canvas glow. The website chooses `show` for the locally capped step; `show` keeps no accent glow. Unopted `show` still uses the existing app clamp. |
| `level`, `id`, `title`, `accent` | Existing rank, optional heading ID and supplied copy | Do not use rank as a styling switch; title plus accent remains one heading name. |
| `social` | Optional `ReactNode`, omitted when absent | Recommend `SocialLinks variant="outline" size="lg" inline` for the caption and round row. Neither six items nor any specific profile is required. |
| `media`, CTA `children`, `eyebrow`, `lede` | Existing optional slots and copy | No change. The copy alignment rule requires a split layout, not an extra prop. |

**Naming:** [Registry](../../../../skills/_shared/prop-naming.json) and [generated view](../../../prop-naming.md) reuse `heading-title-variant` (`titleVariant`, still selecting a Heading recipe), `heading-level` (`level`), `scene-social` (`social`), and SocialLinks' existing `visual-treatment` (`variant`), `preset-dimensions` (`size`) and `inline-caption-layout` (`inline`). The local cap is internal application of the selected recipe, not a new variant value, dimension, alias or naming exception. No new prop name needs approval. Reviewed `HeroProps` in `packages/ui/src/organisms/hero/types.ts` at `sha256:678ba18a2a2d1c2a3dc554423ca95e436d6dc4c47e2ebe2af326e2bbf90fe12c`; refresh its existing registered revisions after authorized edits.

Native root passthrough, `id` on Heading, protected props, no ref/`asChild`, no controlled state or callbacks, and all public exports remain as in v0.2. Do not leak `titleVariant` as a DOM attribute. React 18/19 verification is planned, not implied by the props.

## 4. Behavior

| Condition | Outcome | Event |
| --- | --- | --- |
| Pulso root and `titleVariant="show"` | Cap Hero's existing fluid `show` size at the existing #612 display-show step. Keep the Heading node and name on rerender. | None |
| Pulso root, media present, viewport above 860 CSS px | Copy aligns to block-start of its existing grid row. It starts earlier when media is taller than copy; no shift is forced when copy determines row height. | None |
| Media absent or viewport at/below 860 CSS px | No new alignment rule. Single-column and narrow media ordering remain as before; the `show` size still reflows. | None |
| Absent/unknown root register, or only a nested register attribute | Keep v0.2 sizing and alignment against the app tokens. | None |
| Social slot supplied or removed | Preserve supplied order and native link behavior. No placeholder when absent; SocialLinks itself omits empty/invalid data and wraps without changing tab order. | Native events only |

CSS scope only; no own `data-state`, JS viewport/copy measurement, root register reader, animation or transform. SectionShell owns its vertical frame and fixed-nav clearance; this rule changes where copy sits *within* Hero, not the section's viewport anchoring. If the approved fixture needs a further page-level shift, stop for a host-layout decision rather than offsetting Hero or moving the media.

## 5. Accessibility

Keep one heading at the supplied rank and `id`/`aria-labelledby` relation with the host. Retain the accent in the name and keep media decorative and out of the tab sequence. CTA and profile controls retain independent names and focus; native Tab, Shift+Tab and Enter, not a menu/toolbar or roving tabindex. Keep the default SocialLinks `lg` gap floor (`gap-3` in v0.3) and IconButton's extended 44.8 CSS px target under default tokens and an unobstructed host. No clipping, competing overlays or smaller spacing to fit six icons; let the list wrap. Verify non-overlapping hit areas and visible focus next to other controls, under reduced motion and forced colors, and verify contrast on the actual scene. No new announcement.

## 6. Appearance

- **Heading:** Under `:root[data-eg-register="pulso"]`, resolve `show` to `min(var(--text-title-show), var(--text-display-show))` for this heading only. The first token remains `clamp(56px, 8.2vw, 132px)` globally on the website; the cap is 96px. Keep `show` family, weight, tracking and leading, block-accent ink and no glow. `hero` preserves the #612 `--text-title-hero` clamp and canvas glow. No new token or variable reassignment. Use static CVA in the existing heading wrapper to target only its direct `.eg-heading` child; this is a bounded system composition, not permission to override Heading with consumer classes.
- **Start position:** Use logical grid start alignment on the copy only in the existing split range and only under the website root. Keep 860/961 breakpoints, gaps, flow, SectionShell nav clearance and media geometry. No negative offset, fixed eyebrow position or inline geometry. The eyebrow itself keeps its existing step.
- **Social Material:** Reuse SocialLinks v0.3 and IconButton's outline recipe, `--radius-full`, token-backed solid raised paint, edge/shadows and existing focus/press/reduced-motion treatments. Profile anchors stay native anchors, not buttons. No new Material treatment or decorative glow on Hero.
- **Files and merge:** CVA in `types.ts`; `useHero.ts` composes existing parts with `cn()` and passes the resolved recipe and media presence to their scoped utilities; `Hero.tsx` keeps JSX composition. `Hero.test.tsx` and `Hero.stories.tsx` verify/document the behavior; `index.ts` remains the named exports. `className` is root outer placement only; no new merge or part override contract. **No stylesheet** or extra internal module. Preserve compiled and legacy consumers; no dependencies.

### Expected-design visual reference

| ID | Proposed component-zone capture | Source and status |
| --- | --- | --- |
| VIS-01 | Wide site introduction with heading, higher copy start beside media, and labeled round social row | #613 cites egdev-website's `egdev-foundation/reference-web/pulso.html` and `pulso-source.html`; exact revision, copy, slots, source and adoption Pending. |
| VIS-02 | Narrow introduction with unchanged stacking, wrapped round links and visible focus | Proposed narrow comparison; source, capture and adoption Pending. |

Propose 1440×900 and 390×844 CSS px. Agree revision, title/accent split, loaded fonts, browser/version, DPR, viewport, crop, register, motion/transparency and media state under the [capture guide](../../../design/README.md). Obtain separate read-only preview/capture authorization and adoption of actual hashes. Historical v0.1 boards and v0.2 calculations are not approval of the new outcome. **Visual conformity: Not evaluated.**

## 7. Acceptance criteria

| ID | Observable promise | Planned proof | Observed evidence |
| --- | --- | --- | --- |
| HE3-01 | The opted-in `show` heading is approximately the requested desktop step (the existing 96px cap), remains fluid on narrow screens, and keeps rank, name, ID and no-glow accent. | Built-CSS computed font and line boxes; role/name, variant fallback, and Heading node identity tests; `PulsoScene` / VIS-01. | Pending; token arithmetic only. |
| HE3-02 | At the agreed split fixture copy starts earlier than the unchanged centered baseline with the same title size, media and host, without changing the media slot, clearance or DOM order. Narrow, media-less, short and long-copy layouts remain usable. | Compare copy/media rectangles at matched conditions and 860/961 boundary neighbors; test short height, narrow widths, zoom and localized copy; VIS-01/02. | Pending. |
| HE3-03 | The supplied caption and six example profile links can share a round desktop row and wrap as needed; names, destinations, order, targets and keyboard use survive. Missing social still omits its slot. | Real SocialLinks in story/render and built-CSS keyboard, wrap and hit-area checks; VIS-01/02. | Pending. |
| HE3-04 | App/default and other scenes keep their respective policies; #612's full `hero`/`show` tokens are unchanged. Scoped utilities compile and behave in native and Tailwind consumers. | Compare both variants and registers, including nested-only opt-in and ChapterBreak/Closing/LabStage samples; static scan, packed React 18.3.1/19.3.0, actual Controls. | Pending. |

### Owner decisions

1. **Heading and glow:** Recommend the local `show` cap with the existing no-glow accent and website use of `titleVariant="show"`. If glow is required at that size, hold for a revised, Hero-only recipe decision; do not retune shared Heading or silently change `show` glow.
2. **Position:** Recommend logical start within the existing split track; validate against real copy/media while preserving the centered section host. If the whole scene must move even when media is absent or shorter than copy, hold for a separately scoped host-layout follow-up rather than force a viewport coordinate.
3. **Reference:** Recommend confirming the real source and content and authorizing the visual comparison separately. Reuse round `outline`/`lg` without a new SocialLinks contract; if a different Material finish is required, scope it after inspecting the comparison.

Stop at these gates. Cataloging and spec approval precede separate [plan approval](implementation-plan.md); this draft authorizes no code, capture, token or external change.
