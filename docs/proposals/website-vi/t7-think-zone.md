# T7 — Think zone: site-owned height disposition

**Draft ownership decision, not a new component spec** · [Approval batch](README.md) · [#665, item 13](https://github.com/egdev6/egdev-design-system/issues/665). `P` and `M` use the [batch evidence key](README.md#evidence).

## Ownership and boundary

**The composed zone height lives in egdev-website.** The source has one Think section enclosing a wrapped editorial board and separately wrapped tips controls plus a full-width rail (P:967–995,1006–1009). No published DS component sees these siblings and the site's content together. Do not reopen an approved no-fixed-height/non-domain promise to compensate for the home page's parts:

| Candidate / current contract | Responsibility and disposition |
| --- | --- |
| [SectionShell v0.2](../../components/section-shell/v0.2/spec.md), [current CVA](../../../packages/ui/src/templates/section-shell/types.ts) | Viewport minimum, existing nav reserve and optional wrapper, or natural height; the v0.2 non-goals exclude fixed height and automatic neighbor detection. Reuse `height="viewport"` and `wrap={false}` for this full-width composition. No new height value, second clearance or generic padding reduction. |
| [NotesBoard v0.2 snapshot](../../components/notes-board/v0.2/spec.md), [current CVA](../../../packages/ui/src/organisms/notes-board/types.ts) | Editorial 4fr/7fr layout, optional sticky side and a host-supplied list. The [v0.1 approved baseline](../../components/notes-board/v0.1/spec.md) does not own notes, filtering or page/zone geometry. The host chooses row composition/count, intro, topics and sticky choice. Do not globally compress editorial rows or enforce a height budget on the board. |
| [Carousel v0.5](../../components/carousel/v0.5/spec.md), [current track](../../../packages/ui/src/molecules/carousel/types.ts) | Owns poster geometry, header and track; [T7 Carousel](t7-carousel.md) reopens poster sizing/dimming. It does not own section height; preserve growth with content and do not cut captions or focus to shrink the zone. |
| Site host | Compose one named, growing zone, deliberate content/gaps, safe nav reserve, a constrained reading row and an unwrapped rail. Size and remeasure together after the scoped rail adoption. Do not place the Think-specific layout/data into the system or change WebTemplate's already-owned clearance rule. |

This uses existing `height` (`section-height`), `wrap` and rail options; the [registry](../../../skills/_shared/prop-naming.json) does not grant a numeric zone height prop. No new API, token or DS selectors here. The exact site source path is **undeterminable** from this repository and is not proposed.

## Reference and measurable result

- P authors a growing box: desktop at ≥961px uses `min-height:100vh; min-height:100svh`, centered with `68px + 32px` top padding and `32px` bottom padding (P:584–585); the later zone rule sets `min-height:100dvh` where supported and **`height:auto`** (P:613–614). At 1440×900 the authored floor is `900px`, of which `132px` is padding, leaving `768px` for content to fit at the floor. These are derived budget values, **not** a measured section height.
- The desktop reference uses `4fr / 7fr` editorial tracks, `40px` grid gap, static side with `10px` gap, compact note items and `28px` above tips (P:270–271,584–595). It stacks the editorial board at ≤1080px (P:490,494–495). On desktop the authored `2:3` poster at the reference viewport is about `340px` tall with `20px + 28px` rail padding, about `388px` before header/progress and surrounding gaps (P:259,596; M:1274–1275). Use the real target measures, not a global shrink preset.
- The separate #665 follow-up reports a **site observation**, not a P/M target: at site `f7c43ca`, the section still measured 924px at 1440×900 after site fixes, with approximately 301px NotesBoard and 486px Carousel. Their presence identifies what to measure, not a proven single cause. No P/M row gives the entire rendered target zone, Chrome's post-upgrade site height, or the remaining overlap after the new rail; these are **undeterminable** until a matched browser remeasurement. Do not declare the exact target 900px at all sizes or assume cutting 24px from a package component fixes it.

**Recommended application:** Match the site composition with a single real TopBar reserve and a proper usable column (P:23,43; [Wave 1](pulso-parity-wave-1.md)). Compare the shell, board, rail, header/progress, spacings and TopBar rectangles separately. At the reference conditions the standard content should fit in one viewport if the matches establish that budget; if text or media needs more space, allow growth and ensure the anchored heading, first row and focused controls clear the TopBar. No mask, fixed-height clip or internal vertical scroller to make a site measurement pass.

**Grafito:** No DS change or app behavior change. Preserve standalone SectionShell, NotesBoard and Carousel contracts outside the named rail delta.

## Planned acceptance

- Site browser check after removing the old Grafito zones and upgrading: at 1440×900 @2x with loaded fonts, record the target/candidate section height and child rectangles, top-bar clearance on anchor and keyboard focus, and body horizontal overflow. Isolate remaining package mismatches before opening another DS change.
- Repeat narrow/short viewport, long text and zoom with full reachable content and a growing zone. Keep one named section, existing note and Carousel actions, and no lost focus. Validate the existing standalone layout contracts if touched by the rail work. Visual conformity: **Not evaluated**.
