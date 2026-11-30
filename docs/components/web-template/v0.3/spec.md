# Component contract — WebTemplate

Status: Approved by the owner on 2026-11-30 with the recommended options (odd/tasks/website-backlog-v2.md, L7). Implementation plan pending separate approval.

- **Version / status:** v0.3, draft for [#394](https://github.com/egdev6/egdev-design-system/issues/394) (Website I, [roadmap #491](https://github.com/egdev6/egdev-design-system/issues/491)).
- **Approval / recovery:** Pending for this snapshot. The [v0.2 spec](../v0.2/spec.md) and [scoped approval](../v0.2/approval.md) remain the baseline; they do not approve this clarification or root paint.
- **Current situation / pending decisions:** The structural WebTemplate is exported and does not paint the page. Choose A or B in §1. The draft's acceptance criteria use A as the recommendation, not as a decision already made.
- **Snapshot identity:** `version: v0.3`; `contentSHA256: Pending before finalization`; `visualHashes: VIS-01 → Pending; VIS-02 → Pending`; `approvalReference: Pending`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/341`; `latestPublishedComment: Pending` (no v0.3 snapshot published). #394 is the integration issue, not a replacement component issue.
- **Hash definition:** SHA-256 of the UTF-8 bytes from `## 1. Purpose and scope` through EOF, with LF line endings and final newline. Metadata above is excluded. Approval must bind this version, finalized digest, scope and any visuals explicitly adopted.

## 1. Purpose and scope

WebTemplate is a domain-free page frame in `@egdev/ui`: it orders the top bar, main and footer, and supplies the skip link. The website supplies the content, navigation, decorative effects and choreography. This issue is about the CSS page backdrop, not adding an HTML canvas or owning a product register.

**Cataloging decision (draft): reuse the existing template.** `packages/ui/src/index.ts:250–254` and `packages/ui/src/templates/web-template/index.ts:1–2` confirm the public component and type; [the catalog](../../../CATALOGO.md) records the template level. No new component or prop variant is needed. AppShell owns application navigation/docking and already paints its own root; replacing WebTemplate with it would change page composition. SectionShell frames a region, not the page. `HomeTemplate` is exported from `packages/effects/src/index.ts:5–6` and accepts choreography zones (`packages/effects/src/home-template/types.ts:24–42`); it is not a structural substitute. No extraction, effects dependency, or migration is proposed.

**Confirmed cause.** `packages/ui/src/templates/web-template/types.ts:31–32` defines a marker-only root and top-bar clearance, and `useWebTemplate.ts:35–39` applies those recipes, borrowing only AppShell's skip styling. `WebTemplate.tsx:10–23` renders that transparent root. The contrast with AppShell is intentional in v0.2: `packages/ui/src/templates/app-shell/types.ts:48–49` applies `bg-bg-canvas font-sans text-fg-default`. SectionShell `pro` and `show` both have transparent background colors and token foreground; `show` adds a gradient with transparent areas (`packages/ui/src/templates/section-shell/types.ts:39–49`, `packages/tokens/src/theme.css:530–531`). The install guide loads the styles but does not establish a painted page. Token declarations and `color-scheme: dark` (`packages/tokens/src/theme.css:432–434`) do not set those three document properties. The standard Storybook preview does set them on `body` (`.storybook/preview.css:84–89`), so a normal preview can hide the integration gap. [Consumer report #16](https://github.com/egdev6/egdev-website/issues/16) measured a transparent body, black body text and a white heading. Source confirms the missing paint; those measurements are from the report, not a fresh browser run here.

**Owner decision: who paints the page canvas?**

| Option | Proposed contract | Tradeoff |
| --- | --- | --- |
| **A — Document host paint (recommended)** | Keep WebTemplate transparent. The install guide instructs the website to set the active canvas, default foreground and sans family on its document canvas after importing tokens. No component source or markup change. | Preserves existing layouts and the stacking of host effects; the same host controls short pages, document scroll and the viewport outside the frame. Every host must apply the documented rule. |
| **B — Paint the WebTemplate root** | Approve a page-canvas recipe on the existing root: `min-h-dvh bg-bg-canvas text-fg-default font-sans`, using the inherited register tokens. Keep normal document scroll; do not add isolation, clipping or a selector or variant for the register. Document that body/portals outside the root remain host-owned. | Works for a page that mounts the template as its viewport-height frame without repeating the three paint utilities. Changes the v0.2 transparency and inherited text/font, may cover an ambient layer behind the root, and cannot theme the document outside the root. Needs parity proof for fixed header, effects and short/long pages. |

A closes the integration gap without turning the frame into the register owner. S3 already decides **black canvas for the website; Grafito for apps**, with the website's full type scale and the apps' existing ×0.8 scale ([owner record](../../../DECISIONES.md#web-and-app-registers-30-november-2026), `docs/DECISIONES.md:102–109`). [#608](https://github.com/egdev6/egdev-design-system/issues/608) will define register selection and its token scope. Neither option defines that mechanism, changes `AppShell`, aliases a scrim/effects color into a page canvas, or changes `SectionShell`'s local section variants. The current shipped `--color-bg-canvas` resolves to Grafito (`packages/tokens/src/theme.css:60–61,150–151`); do not claim that the existing tokens already yield the approved website black.

## 2. Anatomy and composition

| Part | Responsibility | Native element / primitive | Allowed content |
| --- | --- | --- | --- |
| Root | Page flow and public marker; unpainted under A | `div`, no landmark | Skip row, optional top-bar host, main, supplied footer |
| Skip row/link | Skip to this instance's main | Native anchor composed via Button `asChild`; AppShell skip recipes | Localized skip label |
| Top-bar host | Reserve header clearance in normal flow | `div`, only when `topBar` is non-nullish | Fixed TopBar or a supplied in-flow header |
| Main | Page's main landmark and skip target | `main` with `useId()` and `tabIndex={-1}` | Consumer content without another main landmark |
| Footer | Render the supplied node untouched | No added element | Consumer footer or other supplied node |

**Radix / composition:** No direct Radix primitive for the structural frame. Existing Button `asChild` supplies the native anchor composition. A supplied header/footer owns its semantics and receives no extra wrapper landmark or role. **Public markers:** `eg-web-template` remains the stable root; no part selectors or WebTemplate `asChild` API.

## 3. Public API

| Prop | Type | Required | Default or rule | Description |
| --- | --- | --- | --- | --- |
| `topBar` | `ReactNode` | No | Nullish: no host or clearance; other nodes count as supplied | Header content supplied by the host |
| `content` | `ReactNode` | Yes | No default; a required prop is not runtime nonempty-content validation | Content of the owned main, without another main |
| `footer` | `ReactNode` | No | Nullish: no footer; no wrapper even when supplied | Footer content supplied by the host |
| `messages` | `AppShellMessages` (`{ skipToContent?: string }`) | No | Nullish `skipToContent` falls back to `Skip to content` | Localized skip text and accessible name |

- **Prop conventions:** No new or changed own props or scoped exceptions. Preserve existing mappings: `page-top-bar-slot` → `topBar`, `tooltip-content` → `content` (generalized for the page), `panel-footer` → `footer` (generalized for the page), and `localized-messages` → `messages`, with the existing `skipToContent` member. See [registry source](../../../../skills/_shared/prop-naming.json), [generated view](../../../prop-naming.md) and [v0.2 approval](../v0.2/approval.md). No registry edit or new approval is implied.
- **Native props / refs:** `Omit<ComponentPropsWithoutRef<'div'>, 'children' | 'content' | 'role' | 'style' | 'dangerouslySetInnerHTML'>` plus the table above (`packages/ui/src/templates/web-template/types.ts:5–29`). Compatible native attributes/handlers go to the div; the hook strips protected `children`, `role`, `style` and raw HTML. No public ref; the main ref is internal. `children` is not a second content input.
- **Controlled / uncontrolled:** Not applicable. No owned state or emitted events; inherited native event handlers are not component notifications.
- **Compatibility:** Named exports, slot and merge policies, and AppShell and effects behavior remain unchanged under A. B keeps the API but changes the painting contract. React 18.3.1 / 19.3.0 compatibility is a packed check, not a claim based on the current types; this draft makes no RSC promise.

## 4. Behavior

| Initial state / action | Expected result | Emitted event |
| --- | --- | --- |
| Render a valid page | Skip precedes top bar → main → footer; one owned main | None |
| `topBar` is `null` or `undefined` | No header host or reserved height | None |
| `topBar` is supplied, including `false` | The host keeps `--nav-height` minimum clearance; an in-flow header can grow it. No extra main padding or automatic header measurement | None |
| `footer` is omitted or supplied | Render the node as given, with no placeholder or added wrapper | None |
| Activate the skip link by Enter or click | Its `href` names this main; the handler focuses the main instead of using default hash navigation | None |
| Load the host canvas rule in either CSS mode (A) | The backdrop behind transparent sections and short pages comes from the host; WebTemplate adds no paint, stacking context or document style | None |

No component `data-state`, layout variants, observers, ambient listeners or zone API are introduced. The host keeps supplied landmarks and interaction usable and avoids nested or sibling main landmarks.

## 5. Accessibility

The template owns one native main and a keyboard-reachable skip anchor with a unique target and localized name. The skip row becomes visible on focus via the existing AppShell recipe; activation focuses main without adding it to the regular tab sequence. No trap, roving focus, announcements, or new touch targets; supplied controls and landmarks belong to the host. The host must choose usable skip text and ensure text and focus contrast against its effective backdrop, including transparent sections and any decorative effects. A paint choice does not replace this check.

## 6. Appearance

| Variant axis | Allowed values | Default or rule | Combinations / restrictions |
| --- | --- | --- | --- |
| None | Not applicable | Structural frame; unpainted under A | No component-level palette, size or register switch |

**Tokens / Material.** A proposes this consumer rule, after the documented imports in the app's global CSS. Put the selected register's tokens in scope for the paint element, not only on a descendant of `body`. The snippet also works in native mode with the compiled token file. Today it uses the current canvas alias; after #608 it consumes the website's active values without the component choosing them.

```css
body {
  background-color: var(--color-bg-canvas);
  color: var(--color-fg-default);
  font-family: var(--font-sans);
}
```

A paints no component Material surface. B would require approval of the bounded un-elevated page-canvas recipe in §1, not a Surface card, well, overlay or new stylesheet. Both preserve the existing skip recipes, `min-h-[var(--nav-height)]` and composed organisms' Material/focus/reduced-transparency fallbacks. No changes to motion, fonts loaded by the host, token definitions, dependencies or register-specific typography. **Dynamic geometry:** Not applicable; no new inline values or generated utilities.

**Class composition:** Only root `className` is supported for outer margin/self-alignment. It is composed with the marker using `cn()`; recognized utility merges are not arbitrary cascade overrides. No supported appearance override or additional part `className`. A requires no new utility; if B is selected, the plan must show that root paint/height are shipped and not change the placement-only contract.

**Files:** Keep the six existing roles: `types.ts` (props/CVA), `useWebTemplate.ts` (IDs, focus, slot presence, per-part `cn`), `WebTemplate.tsx` (markup), `WebTemplate.test.tsx` (behavior), `WebTemplate.stories.tsx` (examples), and `index.ts` (named public exports). **No stylesheet** or extra internal modules. A changes the installation guidance only in a later approved plan; it does not teach the CLI to write app-wide styles.

### Expected-design visual reference

| Visual ID | Real image / descriptive English alt text | Variant / state / props | Source and version | Status / recoverable approval |
| --- | --- | --- | --- | --- |
| VIS-01 | Pending — short page with a visible backdrop beneath the footer | Fixed TopBar, transparent `pro` SectionShell, supplied footer; short and long page checks | Proposed packed WebTemplate composition; approved source and revision pending | Proposed; not captured or approved |
| VIS-02 | Pending — show gradient over the host backdrop without hiding decorative layers | `show` section, representative heading and host-managed effects; include skip focus in the review | Proposed packed composition; approved source and revision pending | Proposed; not captured or approved |

Proposed conditions: 390 px and 1280 px viewport widths, agreed viewport heights and component/page crop, with browser/version, DPR, loaded fonts, resolved register, motion and transparency settings recorded. Capture after the owner selects the source and authorizes capture under the [visual guide](../../../design/README.md), retaining real PNG provenance and SHA-256 hashes. A current-token capture would show the fallback palette, not validate the black website register. No v0.2 captures were approved or reused. Visual conformity is **Not evaluated**; the screenshots would address WT-AC10 and WT-AC11, not replace keyboard or contrast checks.

## 7. Acceptance criteria

| ID | Observable promise | Planned test / method | Planned story / visual check | Observed evidence |
| --- | --- | --- | --- | --- |
| WT-AC1/3/5 | One main; header/content/footer order; fixed-header clearance only with a supplied header; nullish vs render-empty behavior preserved | Keep existing landmark/order/slot tests, plus browser clearance for fixed/in-flow header | `Default`, `Full`, VIS-01 | Existing test definitions at `packages/ui/src/templates/web-template/WebTemplate.test.tsx:7–30`; not run here |
| WT-AC4/8 | Localized or default skip links target distinct mains; click and Enter focus main; no extra landmark or tab stop around supplied regions | Preserve link/name/ID tests; browser Tab → Enter and subsequent focus order | `Localized` and focused skip check | Existing click and ID test definition at `WebTemplate.test.tsx:31–47`; browser evidence pending |
| WT-AC2/6/7/9 | No effects or canvas element; unchanged exports/types, protected attributes and placement merge; AppShell/HomeTemplate unchanged | Check package surface, DOM and packed React 18/19 consumption; compare unaffected components | No new visual requirement for unchanged APIs | Protected-native and placement test definition at `WebTemplate.test.tsx:48–66`; packed results pending |
| WT-AC10 | A: installed CSS plus the documented host rule paints the short and scrolling page, and plain text inherits the token foreground/family; WebTemplate stays transparent | Real browser fixture with packed tokens/UI in native and Tailwind modes, without Storybook's body rule. Check computed body properties against resolved tokens, root transparency, and `pro`/`show` readability. Compare without the host rule to isolate ownership. If B is chosen, revise this criterion to measure root paint/min-height, unchanged document styles and effects visibility with existing integrations. | VIS-01/VIS-02 and owner Storybook walkthrough with explicit host setup | Source and historical report only; new browser verification pending |
| WT-AC11 | The canvas follows the active token scope; the eventual website register paints black while the app remains Grafito | With current tokens, verify alias resolution only. After #608, verify both products and confirm the background still shows through `pro` and transparent areas of `show` | Repeat VIS-01/VIS-02 under the agreed registers after #608 | Owner palette decision recorded; selection/black-register verification pending #608 |

### Spec closure

- [ ] Select A or B; if B, finalize the changed paint and compatibility contract and its acceptance criteria before approval.
- [ ] Finalize the snapshot digest and record exact scoped approval. Visuals remain pending until an authorized capture and explicit adoption; no visual conformity is claimed.
- [ ] Retain #341 and the historical v0.2 snapshot. No GitHub write is authorized. After exact spec approval, seek separate implementation-plan approval, then owner verification before the issue's PR.
