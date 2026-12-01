# Component contract — SectionNav

Status: Approved by the owner on 2026-11-30 (spec and implementation plan, odd/tasks/website-backlog-v2.md, L14).

- **Version / recovery:** v0.4 at this path, for [consumer request #615](https://github.com/egdev6/egdev-design-system/issues/615) ([ODD T7, S1–S5](../../../../odd/tasks/website-backlog-v2.md#specs)). Amends the [effective v0.3 contract](../v0.3/spec.md) only in the opted-in website document; the v0.3 snapshot and app contract stay intact.
- **Snapshot identity:** `version: v0.4`; `contentSHA256: db851dc260ead825705c2213dda9e6328a08e5806e8c1e515a1a51c4adc4d6e1`; `visualHashes: Pending`; `approvalReference: Pending`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/301`; `latestPublishedComment: Pending for v0.4`.
- **Hash definition:** SHA-256 of UTF-8 from the exact `## 1. Purpose and scope` heading through EOF, with LF line endings and the final LF. Tracking metadata above that heading is excluded.

## 1. Purpose and scope

The floating website dock should read at a glance as **number | current name | direction**: a larger, red-edged pill, a simpler index of plain links, and an upward cue when the next action wraps from the last section. Reopen the [v0.3 non-goals](../v0.3/spec.md#1-purpose-and-scope) explicitly: the variant and size decision, the Pulso separator, glow, name-transition animation, pill geometry and compact type steps. Do not copy reference dimensions, globalize the new scale or replace host-driven navigation. App documents keep the current dock. No scroll interception, section discovery, built-in links or names, choreography, new navigation roles, or migration of legacy HTML.

**Cataloging draft — register-scoped visual variant of the existing `@egdev/ui` organism.** The [UI barrel](../../../../packages/ui/src/index.ts) and [organism barrel](../../../../packages/ui/src/organisms/section-nav/index.ts) export `SectionNav`, `SectionNavProps` and `SectionNavItem`. The [props/recipes](../../../../packages/ui/src/organisms/section-nav/types.ts), [hook](../../../../packages/ui/src/organisms/section-nav/useSectionNav.ts) and [JSX](../../../../packages/ui/src/organisms/section-nav/SectionNav.tsx) show an independent disclosure and native next link, current section, portalled index and progress edge. Reusing unchanged already gives the wrap destination and padded numbers, but not the dock's hierarchy, separator, simpler list or upward cue. Keep the organism and its Popover/Surface composition rather than duplicate navigation and focus in the app or extract an additional organism; this is a visual change, not a different interaction pattern. If the owner wants auto/open-on-hover or an always-visible index instead, that is a different behavioral proposal.

## 2. Anatomy and composition

| Part | Responsibility | Element / base | Pulso delta |
| --- | --- | --- | --- |
| Root | One named floating navigation region | Native `nav`, stable `eg-section-nav` | Same safe-area anchor and host placement contract; room for the larger dock. |
| Pill | Floating Material shell | Existing `Surface` overlay | Rounded red rim, token-based responsive spacing. |
| Disclosure | Open the index | Existing Radix-backed `PopoverTrigger` button | Padded number and current name form the labelled button, separated by a decorative vertical rule. No extra chevron; show the host's `disclosureLabel` as visible fallback when no item is current. |
| Next | Native navigation to derived next destination | Existing sibling anchor with decorative Icon | A distinct trailing arrow with its own focus/target; points up on wrap, down otherwise. Not part of the disclosure button. |
| Index | Ordered destinations in a named, portalled non-modal dialog | Existing `PopoverContent`, `ol` / `li` / plain `a` links | Show unadorned labels; no visible Pixel or number in the list. Keep the padded number in its existing link name, `aria-current="location"` and visible current underline. |
| Progress | Host progress, decorative edge only | Existing small, edge `ProgressBar` | Keep visible and clipped to the pill edge without clipping a focused control. |

Reuse installed `@radix-ui/react-popover` via the public Popover molecule for trigger, focus, relationships, dismissal and portal placement. Keep native anchor navigation; no nested controls, menu roles, `asChild` API or replacement focus engine. No new public part selector and no legacy `.eg-section-nav__*`/`.is-*` class revival.

## 3. Public API

The recommended variant is selected by the host's existing `:root[data-eg-register="pulso"]`, not by a React prop, a subtree attribute, a JS DOM lookup or a new token. Missing/unknown root registers preserve v0.3. The document-wide choice reaches Radix's body portal and is present on first paint; it intentionally does not offer one v0.3 and one redesigned dock in the same Pulso document.

| Existing input | Type / rule |
| --- | --- |
| `items`, `activeId` | Required ordered `SectionNavItem[]` (`id`, `label`, `href` strings) and required `string`. The component derives number, current and next/wrap from this order. Host owns IDs, localized names and same-document destinations. |
| `label`, `disclosureLabel`, `nextLabel` | Required `string`s. Keep all three accessible name inputs. In Pulso the host includes the visible padded number and current label in `disclosureLabel` (e.g. `02 Build — show section index`), and names the actual next destination, including wrap. When unmatched, `disclosureLabel` is both the visible fallback and the button name. |
| `value`, `hidden` | Existing required progress `number` and optional native `boolean`. Host provides equivalent progress information elsewhere and moves focus before hiding. |
| `open`, `defaultOpen`, `onOpenChange`, `onNavigate` | No type, payload or default changes; controlled requests await acknowledgement, uncontrolled starts closed unless `defaultOpen` is true. `onNavigate` still receives the original item and native React anchor event. |

- **Naming:** [Registry source](../../../../skills/_shared/prop-naming.json), [generated view](../../../prop-naming.md) and [workflow](../../../../skills/_shared/component-contract.md#prop-naming-registry) consulted for `variant`, `size`, `register` and direction/placement concepts and aliases. **No new prop names to approve** in the recommended option; screen width and wrap are derived, not props. `variant` / `visual-treatment` could apply only if the owner requests a separate prop-based draft; `register` / `section-register` is not the document register. `label` → `accessible-name`; `disclosureLabel` and `nextLabel` keep their existing [scoped exceptions](../v0.1/accessible-name-exceptions-approval.json). Keep `collection-items`, `active-section-id`, `primary-value`, `navigation-intent`, `open-state`, `initial-uncontrolled-open`, `open-change` mappings. No new convention or exception. The opt-in use of `disclosureLabel` documents its existing meaning; no new synthetic fallback text.
- **Reviewed API evidence:** `source: {path: packages/ui/src/organisms/section-nav/types.ts, symbol: SectionNavProps, revision: sha256:e2f3868f1b82f1719c57eca59cccbffc28afebf8ce77ce98b5e13f18f48d79ee}` matches the current usages. Any edit there requires an explicit source review and usage revision refresh, not new convention approval.
- **Native props / compatibility:** Maintain the permitted `nav` attributes and root-only placement `className`, no public ref/`asChild`, no change to exports. Preserve unregistered look, names and v0.3 numbering, type, layout and interaction contracts. The Pulso host must localize the disclosure and wrap names and reserve page clearance for the dock. Verify React 18/19 via packed consumers, not just types.

## 4. Behavior

| State / action | Expected result | Events |
| --- | --- | --- |
| A matched item before the end / at the end | Next keeps the existing successor / first-item `href`; only the Pulso arrow differs (down / up). A single matched item still wraps to itself. A first item is not assumed to mean the page top. | Existing `onNavigate` |
| Active item changes, or items reorder | Padded numbers follow array order (`01`, `09`, `10`, `100`); current name is replaced immediately and only the visible name may briefly settle in. No focus move, URL change or scroll caused by the update. Progress-only changes do not restart the name treatment. | None |
| Unmatched or empty | Unmatched keeps the disclosure and plain index without current marker/number or next link; show the localized fallback. Empty keeps the named nav but no controls. | Unchanged |
| Activate disclosure, Escape, outside click or index link | Keep current Popover requests, keyboard/dismissal, focus restoration and native link handling. Plain links are a paint change, not a menu or new gesture. Native modified/middle clicks and consumer prevention remain supported. | Existing `onOpenChange` / `onNavigate` |
| Host hides while open | Keep existing forced removal of the panel and request closure; host first relocates focus. | Existing `onOpenChange(false)` |

Keep Radix ARIA/visibility state and `aria-current`; no mirror `.is-*` classes or independent component/controller state. No new live announcements; no JS listener that measures, scrolls, or selects a register.

## 5. Accessibility

Keep one named navigation landmark and one named non-modal portalled dialog when open. Preserve native links and the exact `NN Label` row name, including the whitespace before the original host text, even where the number is visually hidden. Do not remove current underline or rely on red alone; separators/icons are hidden from assistive technology. The Pulso named disclosure should contain its visible text as documented above; demonstrate the consumer-supplied matched and unmatched names, not an inaccessible iconless button. Do not change the unregistered v0.3 naming behavior in this issue.

Maintain the existing Tab/Shift+Tab, Enter/Space, Escape, outside-dismissal and destination-focus behavior without adding roving focus. All controls and row targets keep at least 44 CSS px on touch, including at the compact boundary with safe-area insets. Require unobscured focus, visible non-color cues, ≥4.5:1 small text and ≥3:1 required control/focus indicators on actual painted Pulso backgrounds. Do not count the decorative red rim or glow as focus or as a control boundary. Check bright backgrounds, solid fallbacks, reduced motion/transparency and forced colors.

## 6. Appearance

| Axis | Proposed treatment | Boundary / default |
| --- | --- | --- |
| Presentation | Pulso document: roomy red-edged dock and quiet list. Grafito: existing v0.3 paint, chevron, numbering, Pixels and geometry. | CSS scope on the exact #608 root; no public `variant` axis. |
| Pill geometry | Pulso regular: `min-h-16` with token spacing; compact: `min-h-14` and reduced token spacing. Reserve separate arrow width (`min-w-14`) and allow label wrapping/vertical growth rather than clipping. | Reuse inclusive `width <= 520px`; no public `size` axis or fixed pixel height. |
| Type | Pulso number/name: display family, tabular numerals and CSS uppercase name, `text-body-large` regular and `text-body-default` compact. Open links use sentence-case host text and `text-body-default`. | [#612](../../../proposals/website-v/612-web-type-scale.md) restores 20/16 px in the web register; app `text-meta` stays as is. Web `meta` is 14 px, not the requested prominent dock step. |

Compose the current Surface overlay and PopoverContent recipes using per-part static CVA/`cn()`. In Pulso the #608 overlay, light edge, paired elevation, blur and solid `surface-2` fallback remain distinct; no translucent-card token on a float. Use raised brand ink for the dock number, neutral text for names, and a slim decorative rule and rim from existing border/accent tokens (recommend `--color-alpha-red-22`). The arrow's independent target and focus remain readable without the tint. **Reopen glow but recommend no persistent halo:** keep the red rim so a PhotoFrame or another approved signature may coexist. If a halo is chosen, use only `--shadow-pulso-glow`, add it to (not in place of) Material, and first demonstrate a host composition with only one visible signature. No new token proposed; exact-pixel alternatives or any new role/value remain **pending owner confirmation**.

Recommend a brief entry of the visible current name on change using existing `--duration-base`, `--ease-out` and a small token offset; no exit clone, width tween or motion tied to progress. Reduced motion (or unsupported animation feature): immediate stable text. Point the current decorative down glyph upward at wrap with fixed orientation rather than an animated turn; no new public icon name. A static up cue remains in reduced motion. No dynamic geometry, inline appearance or raw measurements ported from Pulso. Use existing spacing, radii, safe-area and viewport constraints; reserve space for long labels, RTL and zoom without obscuring the page or triggering horizontal overflow.

**Layout / files:** `types.ts` owns part recipes, `useSectionNav.ts` derives wrap and view values using the existing order logic, `SectionNav.tsx` keeps native/Radix composition, tests/stories cover both registers, `index.ts` unchanged. Root placement `className` keeps its existing post-recipe merge and `hidden` wins; no part override. **No stylesheet** or extra runtime module proposed. Preserve legacy CSS and validate the supported cascade, including the portalled index. If shipped static utilities cannot express the approved name transition, stop; choose the immediate fallback or seek a narrowly defined stylesheet role before changing it.

### Expected-design visual reference

| ID | Requested reference | Status |
| --- | --- | --- |
| VIS-01 | Pulso dock matched and last/wrap: readable number and separator, red-edged pill, clear directional cue. | Pending expected-design source/capture/adoption |
| VIS-02 | Open plain links with current underline and visible keyboard focus; compare against an unregistered v0.3 dock. | Pending |
| VIS-03 | Compact/long localized labels, safe areas, zoom and reduced preferences on a bright backdrop. | Pending |

#615 points to `pulso-source.html:622–654` and a comparison board; they were not inspected or adopted here. The [v0.1 capture record](../v0.1/capture.json) and [v0.3 implementation evidence](../v0.3/implementation-evidence.md) are historical only. Agree a read-only source revision and component-zone captures (proposed dark 1440×900 and 390×844 CSS px; boundary probes at 519/520/521), with real browser/version, DPR, fonts, states, preferences, hashes and scoped adoption per the [capture guide](../../../design/README.md). Visual conformity is **Not evaluated**.

## 7. Acceptance criteria

| ID | Observable promise | Planned check | Evidence |
| --- | --- | --- | --- |
| SN4-01 | New dock only under the Pulso document root; absent/unknown root retains v0.3, including the default portal and old arrow. | Packed/browser comparisons of two documents, including portal scope, rendered HTML and legacy coexistence. VIS-01/02. | Pending |
| SN4-02 | Same successor and native activation; arrow points up only for Pulso last/wrap; fallback disclosure stays visible when unmatched. | Public role, name, target and native event tests for first/middle/last/one/empty/unmatched; real CSS glyph check. VIS-01. | Pending |
| SN4-03 | Plain links remain ordered/named and mark the current location without color alone; controlled state, focus and dismissal unchanged. | Exact role/name and `aria-current` tests, keyboard and native-navigation browser flows, closed/open/hidden. VIS-02. | Pending |
| SN4-04 | #612 type steps and compact geometry reflow without clipped labels, shrunken controls, obscured focus or horizontal overflow. | Computed styles and box/scroll at compact edges (including fractional), RTL, long labels, 200/400% zoom, safe areas and portal visibility. VIS-03. | Pending |
| SN4-05 | Token red rim, real Material fallback/contrast, focus and motion rules; progress alone does not animate the name. | Emitted CSS, computed paint, preference/feature checks and active/unchanged-id rerender checks. VIS-01/03. | Pending |
| SN4-06 | No new React inputs/exports; unchanged v0.3 cases and applicable app fixtures keep passing. | Existing `SectionNav.test.tsx`, controls and packed type/SSR/client checks. | Pending |

### Owner decisions before any plan approval

| Decision | Recommendation and alternatives |
| --- | --- |
| Register, size and type | Choose document opt-in, two responsive token sizes and 20/16 #612 steps. If a Pulso document must show both old and new docks, return for an explicit per-instance visual variant draft; do not add `register` or `size` by default. No exact 18 px requirement or token proposed. |
| Plain index and trigger | Keep Popover and the existing link names/current semantics, simplify paint only, and use host-supplied accessible disclosure/next labels (including the visible number and name when matched). If “plain links” means change accessible names or opening behavior, hold for a separately reviewed contract. |
| Rim, signature and motion | Choose a quiet red rim, brief token-timed name entry, and a fixed up cue on wrap; keep the portrait as the signature where they coexist. Alternatively defer name motion; require separate approval for a halo or an animated direction change. No reduced-motion exception for animation. |
| Visual source and closure | Capture the cited reference read-only with explicit permission, or record that visual conformity remains unevaluated. Do not promote the current dock or archived imagery to expected design automatically. |

**Stop at the catalog/spec gate.** The [conditional implementation-plan draft](implementation-plan.md) is not submitted for approval until the cataloging and exact spec snapshot are approved and the outstanding choices are resolved. After separate plan approval, implement and verify before owner Storybook review and the per-issue PR. No code, token, dependency or external write is authorized here.
