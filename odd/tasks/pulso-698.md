# Pulso glass in Firefox and five Pulso parity gaps (#698)

egdev-website consumer request #698 (DS 27d1e8a; ui 0.21.0 adopted). Full text and crops in the issue (ds-references 2026-12-04/). Reference: egdev-website egdev-foundation/reference-web/pulso.html (copy for workers in /tmp/pulso-ref/pulso.html when present).

## Specs

- S1 (item 1): "Glass never applies in Firefox ... Every Pulso glass recipe is wrapped in `@media (not (prefers-reduced-transparency:reduce)) and (not (forced-colors:active))`. Firefox 159 does not implement `prefers-reduced-transparency`, so the condition is false and the opaque fallback always wins." Expected: "glass also applies in browsers without that media feature; reduced transparency and forced colors still get the opaque/system fallback where supported." Use the positive form already used by footer/top-bar/surface/select/tooltip/section-shell (glass by default inside the existing bounded/support gates, opaque under `prefers-reduced-transparency: reduce`, system paint under `forced-colors: active`).
- S2 (item 2): "Round icon buttons (`IconButton` outline, e.g. SocialLinks) read burgundy. They paint `--color-surface-1` (`#200C12`) + sheen + white .14 border + shadow; Pulso `.hs` is white .03 fill, white .07 border, no shadow." Expected: "under Pulso they match the reference." (`.07` on hover per the website session note: white .03 / .07.)
- S3 (item 3): PhotoFrame overlay caption: neutral plate like Pulso (covered by S1 in Firefox) and "the caption marker renders as a square instead of a diamond: `bundle.css` applies `rotate(45deg)` and the marker also has `before:rotate-45`" (double rotation). Expected: "neutral plate like Pulso and a diamond marker."
- S4 (item 4): "TopBar navigation links are too large. Site 20px / weight 500 (`text-body-large`); Pulso 15px / 600. TopBar has no size option." Expected: "Pulso nav metrics under the Pulso register."
- S5 (item 5): "LanguageSwitcher current item ... The owner wants the current item in the secondary style: Pulso `.btn-secondary` is `--r12` fill, `--r45` border, white text." Expected: "the current language reads as the Pulso secondary style."
- S6 (item 6): "SectionNav dock open list. Under Pulso the Pixel and the zone number are hidden (`section-nav/types.ts` around 202-203) while the Grafito stories show them, and rows are 56px square with 1.2px tracking; Pulso rows are 41px, radius 12, `#CCC` text." Expected: "the Pulso dock list shows the Pixel and number with the Pulso row metrics."
- S7: Grafito and other registers unchanged in resolved rendering; tokens only (new token → stop, owner confirmation); fallbacks for reduced transparency, forced colors and no blur preserved.

## Tasks

- T1 — S1 Firefox gate fix across all glass recipes — worker — done (41 gates, 13 recipes; Chromium 0 diffs, Firefox glass)
- T2 — S2–S6 visual parity fixes — workers — done (L3/L4 tokens; dock rows box-border fix: rows measured 72px)
- T3 — integration + full Verify — worker — done (15/15 green, 4769 tests; dts excludes src/test)
- T4 — PR, CI, merge, release, close #698, notify website — parent — pending

## Log

- L1: egdev-website session (correlation e11a47db22ec0c4d8cb40baa55f4ea71): "New consumer request approved by Enrique: https://github.com/egdev6/egdev-design-system/issues/698. Most important: Pulso glass NEVER applies in Firefox ..." Also: "an incremental Next build reused stale @egdev/ui CSS; consumers should rebuild from a clean .next".
- L2: Owner in this session, 2026-12-04: "pues vamos con la 698". Plans in the commit (pulso-parity L19 precedent).
- L3: Owner 2026-12-04 approved two new pulso-scoped tokens ("Crear los dos tokens nuevos bajo pulso"): --color-bg-pulso-icon-button: rgba(255, 255, 255, .03) (S2) and --text-pulso-nav-link: 15px with --text-pulso-nav-link--font-weight: 600 (S4).
- L4: Owner 2026-12-04: dock row height "Token nuevo de 41px, solo con mouse": --size-pulso-dock-row-min: 41px applied only under pointer: fine (touch keeps 56px for the 44px minimum). Worker A had reused --color-bg-pulso-topic and --text-row-label; replaced by the L3 tokens.
- L5: Integration found Pulso dock rows rendering 72px (content-box min-h + padding); added a pulso-scoped box-border to the row recipe (trigger already had it).
