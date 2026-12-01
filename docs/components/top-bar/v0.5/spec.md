# Component contract — TopBar v0.5

Status: Approved by the owner on 2026-11-30 (spec and implementation plan, odd/tasks/website-backlog-v2.md, L14).

- **Request:** [#616](https://github.com/egdev6/egdev-design-system/issues/616), [website backlog T7, S1–S5](../../../../odd/tasks/website-backlog-v2.md#specs).
- **Approval / recovery:** Base is [TopBar v0.4 / #390](../v0.4/spec.md) as implemented on `feat/390-topbar-mobile-nav` at `71f0f76`, including the owner-amended first-destination focus behavior. Inherited contracts and approvals stay intact; they do not approve this delta. [Companion plan](implementation-plan.md) is conditional.
- **Current situation:** Branch source and public types, the #608/#612 token scope and #616's report were inspected. Contrast arithmetic below is not measured browser or reference evidence. The bounded glass recipe and visuals need approval.
- **Snapshot identity:** `version: 0.5`; `contentSHA256: Pending before finalization`; `visualHashes: VIS-01 → Pending; VIS-02 → Pending; VIS-03 → Pending`; `approvalReference: Pending`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/292`; `latestPublishedComment: Pending`. #616 is the request, not a new canonical component issue.
- **Hash definition:** SHA-256 of the UTF-8 payload from `## 1. Purpose and scope` through EOF including the final LF; metadata above it is excluded. Approval binds that payload and any adopted visual hashes.

## 1. Purpose and scope

On the Pulso website, give the fixed header a black translucent Material overlay with blur and a restrained brand bottom hairline when in glass state. Align `content` mode to the 1200 CSS px usable column where space allows without sacrificing gutters, changing header height (about 55 CSS px), or rewriting navigation. Top-of-page backing, `full` width and unopted app visuals stay as they are on the register-aware v0.4 baseline. The optional cross-document `view-transition-name` is deferred and neither reserved nor exposed as a prop or class override.

**Cataloging draft — internal appearance and width variant under the existing document register.** Keep the existing header organism in `@egdev/ui`: navigation and utility slots coordinate a site region. `TopBarProps`, `TopBar`, `useTopBar`, their local exports and the package barrel were checked on `feat/390-topbar-mobile-nav`; the [v0.4 contract](../v0.4/spec.md) and [plan](../v0.4/implementation-plan.md) record the mobile and focus base. `surfaceVariants` already supplies raised initial backing, but the #608 shared overlay uses tinted `--color-surface-2` at 90% where supported, not a black TopBar overlay. Existing `content` caps the padded box; substituting 1200 there gives only 1136 CSS px of usable space at 1440. `full` has no content cap. Reuse states and width inputs, refining their Pulso CSS locally; use a separately approved TopBar glass recipe because Surface has no matching fill and bottom-only accent combination. Changing shared Surface, composing another app-side header, extracting a row wrapper or adding a component or prop would duplicate the contract. No package/part migration.

## 2. Anatomy and composition

| Part | Element / owner | v0.5 boundary |
| --- | --- | --- |
| `eg-topbar` | Existing fixed native `header`; owns full-bleed backing and decorative lower edge | Pulso glass paint only. Still a banner in its intended host placement. |
| Container and centered row | Existing query container and inner row | Only change the `content` row cap in Pulso; do not cap the query container. Preserve Brand → nav → full search → compact search → End when inline → user → compact trigger. |
| Built-in compact navigation | Existing IconButton/`DialogTrigger asChild` and portalled `DialogContent` sheet with named native nav links, optional End | All #390 behavior and the manual `TopBarMobileTrigger` path stay intact. The sheet owns its own Surface paint, not the header recipe. |

Keep `eg-topbar`, all v0.4 named parts/types and compatible attributes. No wrapper, new marker, style-by-ID or legacy `.is-scrolled`/`.is-open` class. The built-in sheet continues to use the installed `@radix-ui/react-dialog` through Dialog. Native links retain their own keyboard semantics; no new dependency or custom ARIA/focus engine.

## 3. Public API

| Existing input | Type and rule | v0.5 interpretation |
| --- | --- | --- |
| `contentWidth` | Optional `'content' \| 'full'`; default `content` | `content` centers the row with gutters in both registers; only Pulso treats the cap as usable width. `full` remains uncapped with gutters. |
| `initialBackground` | Optional `'transparent' \| 'solid'`; default `transparent` | Initial backing when no explicit state and no scroll glass. No change. |
| `data-state` | Optional `'transparent' \| 'glass'` | Host override still wins. Pulso refines the paint whenever the resolved state is `glass`, regardless of what selected it. |
| `mobileNavigation`, `items`, `onNavigate`, `label` and children | Existing `TopBarMobileNavigation`, `TopBarItem[]`, native link callback, landmark name and named parts | Unchanged; preserve `endPlacement` (`bar` default, `sheet` opt-in) and precedence of the supplied compact trigger. |

**Naming:** [Registry](../../../../skills/_shared/prop-naming.json) and [generated view](../../../prop-naming.md): `top-bar-content-width` (`contentWidth`) still denotes constrained/full width with gutters; `top-bar-initial-background` (`initialBackground`) remains the initial backing, not a tone or glass control. Keep #390's approved `top-bar-mobile-navigation` and `top-bar-end-mobile-placement` mappings and the scoped Dialog close-autofocus convention on that base; they are not reopened here. `data-state` remains the existing attribute. No new prop names, values, conventions or exceptions. Reviewed `TopBarProps` in `packages/ui/src/organisms/top-bar/types.ts` on the #390 branch (`sha256:7451dcd43e7711e30b1ffe7b5bd400b9ae63ace07270d8b17935df155700b563`); update existing byte-hash usage revisions after approved edits.

The document root opts in through [#608](../../../proposals/website-iv/608-web-register.md), not a new `register`, `tone` or `variant` prop, a nested attribute or a runtime switch. Native header props, no public ref/`asChild`, and state ownership are unchanged. Preserve exported types and names. Verify rather than infer React 18/19 compatibility.

## 4. Behavior

| Condition | Observable result |
| --- | --- |
| No explicit state; initial render or `scrollY <= 0` | Existing `initialBackground` behavior, transparent or Surface solid. SSR/initial hydration do not read browser state. |
| No explicit state; client samples `scrollY > 0`, including restored scroll | Existing scroll selection emits `data-state="glass"`; returning to top restores initial backing. |
| Explicit `data-state` | `transparent` or `glass` takes precedence independent of scroll; removing it resumes existing detection. Only the resolved glass state takes the scoped recipe. |
| No valid Pulso root, or scoped attribute on a descendant only | Existing app paint and padded-box `content` cap. |
| Compact sheet opens, closes, loses availability or the container crosses 900 CSS px | Preserve v0.4 container-based visibility, focus, modal cleanup and navigation events. Opening does not force glass or change row width. |

No new event, JS register detection, listener, geometry observer, scroll threshold, transition or state class. The v0.4 passive listener and animation-frame cleanup are unchanged. The host still owns clearance, routing and page-level focus after navigation. The new CSS changes only the existing header paint and inner row cap. It must not move the portalled sheet, change its stacking or give it the header's new paint.

## 5. Accessibility

Keep at most one visible TopBar-owned page-navigation branch, the current-page cue, separate focus indication, native destinations and `onNavigate` semantics. #390 still focuses the first destination on open, traps focus through Radix and restores it on dismissal or resize to a reachable target (current or first desktop link, trigger, or row fallback as appropriate). Preserve End placement, the inclusive **container** boundary, and actual 44 CSS px minimum built-in mobile targets. Keep contrast on real light/dark scrolled content: at least 4.5:1 for ordinary text, 3:1 for qualifying large text and required non-text indicators. A decorative hairline is not a control boundary or current-page cue. Check keyboard, forced colors, zoom, reduced motion/transparency, unsupported filters, portalled content and hit areas; supplied controls keep their own semantics and contrast obligations. No new announcement.

## 6. Appearance

| Scope | Width and paint |
| --- | --- |
| Pulso `content` row | Actual usable width is the lesser of `--content-max` and available width minus two `--gutter`s. Keep a full-width row box capped at `calc(var(--content-max) + 2 * var(--gutter))`, inclusive of its original padding. At 1440 CSS px available width with #612 tokens this yields x=120 to x=1320; this is token arithmetic, not measurement. |
| Pulso `full` row; app widths | `full` keeps its current padding and no cap. Apps keep the original padded `content` cap (1024 box / 960 usable at 1440), plus unchanged `full`. Do not alter `--content-max` or adopt this calculation in other wrappers. |
| Pulso glass | Scope static CVA utilities to `:root[data-eg-register="pulso"]` plus existing `data-state="glass"`. Proposed black fill uses #608 `--color-bg-canvas` with the existing 90% overlay opacity level via a token opacity utility; the red hairline uses `--color-border-brand`, confined to the existing bottom border. Retain `--blur-overlay`, current saturation, inset light edge (`--shadow-edge-strong`) and two-layer `--shadow-elev-3`; no extra glow or elevation. |
| Pulso glass fallback | Opaque `--color-surface-2` and no filter if transparency is reduced or backdrop filtering / token-alpha color support is unavailable. Keep the edge and height. Forced colors may override decorative paint; usable state and focus cues still need proof. |
| Initial and app paint | Keep the v0.4 transparent and Surface solid initial recipes, and v0.4 glass outside the Pulso root. The sheet continues to use its existing overlay/fallback with inherited scoped tokens. |

This is a **proposed TopBar-only Material recipe**. Material normally uses a neutral separation line; authorize the restrained red bottom accent here specifically, without spending a second glow/signature treatment. Use existing `--nav-height` (54.4 CSS px) and current border width; no taller row, shifted header or new clearance. No new token value, dependency, color literal, handwritten mix, transform, inline style or `className` appearance permission. Root `className` still supports outer placement/stacking only. Retain the existing CSS layers and legacy bundle. **No stylesheet.** Six existing files: `types.ts` for static scoped CVA and JSDoc, `useTopBar.ts` for existing per-part `cn()` and state, `TopBar.tsx` for composition, `TopBar.test.tsx` / `TopBar.stories.tsx` for checks and documentation, and `index.ts` for unchanged named exports. No new internal module.

**Contrast trade-off.** The request's reported ~55% near-black tint is not a safe unrestricted default. For a simple black-over-white sRGB composite without blur/sheens, 55% black gives about 2.96:1 with the existing secondary ink and 1.20:1 with neon focus ink; 90% black gives about 10.89:1 and 4.42:1 respectively. These are arithmetic estimates for two existing inks, not verification of the actual stacks, icon states or adjacent paints. Recommend stronger black glass pending owner review. A lighter treatment must pass with documented backdrop constraints and a solid fallback, not be selected by runtime pixel sampling, hardcoded Pulso colors or reduced contrast requirements.

### Expected-design visual reference

| ID | Proposed component-zone capture | Source and status |
| --- | --- | --- |
| VIS-01 | Wide TopBar before scroll and after glass activation; compare inner content alignment and hairline over agreed content | #616 cites egdev-website `egdev-foundation/reference-web/pulso-source.html` (and `pulso.html`); exact revision, backdrop, images and adoption Pending. |
| VIS-02 | Narrow scrolled header with v0.4 compact trigger and open-sheet comparison | Proposed composition; source, capture and adoption Pending. |
| VIS-03 | Same scrolled layout with solid reduced-transparency fallback | Proposed checked scenario; source, capture and adoption Pending. |

Propose 1440×900 and 390×844 CSS px. Record actual available row width, scroll, controls, backdrop, browser/version, DPR, fonts, register, crop and preferences under the [capture guide](../../../design/README.md). Agree and authorize read-only preview and capture separately; historical v0.4 visuals do not approve this paint. **Visual conformity: Not evaluated.**

## 7. Acceptance criteria

| ID | Observable promise | Planned proof | Observed evidence |
| --- | --- | --- | --- |
| TB5-01 | Only Pulso glass uses black translucent blur and decorative red lower edge; unsupported or reduced-transparency paths are solid and unblurred without a height change. | Browser computed styles and rendered contrast over light/dark content, explicit states and scroll transitions; `PulsoScrollGlass`, VIS-01/03. | Pending; arithmetic only. |
| TB5-02 | `content` reaches the usable 1200 CSS px column at the agreed 1440 width and keeps gutters below the cap; `full`, app width, query container and header height are preserved. | Browser content-edge/width measurements across cap, narrow and app cases, including RTL; native and Tailwind builds. | Pending. |
| TB5-03 | v0.4's compact trigger and manual path, first focus, trapping, resize/close continuation, End placement, current page and native navigation are unaffected. | Rerun v0.4 behavior; real container boundary and portal/focus/hit tests in both registers; VIS-02. | Pending for this delta. |
| TB5-04 | No prop or export changes, legacy regressions or stylesheet/import-order workaround; explicit state still beats scroll. | DOM and docgen/Controls preservation, static scan and packed SSR/client React 18.3.1/19.3.0, distributed cascade checks. | Pending. |

### Owner decisions

1. **Glass and brand edge:** Recommend approving the stronger black glass (90% token opacity), solid fallback and quiet decorative red edge for the Pulso header only. Alternative: require a closer, lighter treatment and hold the paint for a scoped, contrast-proven revision. If neither is acceptable, approve width-only as a narrower scope and leave the paint request open. No new token is proposed; any additional token would need separate owner confirmation.
2. **Review baseline and optional transition:** Recommend the usable-width interpretation of #612 and matched reference/backdrop evidence with #390 enabled. Approve separate preview/capture and adoption, or leave visual conformity pending. Defer the optional transition name to a separate follow-up if the site still needs it; no current API change.

Stop at these gates. Cataloging and exact spec approval precede separate [plan approval](implementation-plan.md); no code, token, dependency, browser or GitHub action is authorized here.
