# Consumer requests #724 (ProgressBar fill color), #725 (TikTok and Discord icons), #726/#727 (brand ink red-300)

Quorb #724 and website #725, triaged by the owner on 2026-12-06 in this session. Plans go in the commit.

## Specs

- S1 (#724): "A supported per-instance fill color on `ProgressBar` — e.g. a `color?: string` prop mapped to a CSS custom property the fill consumes (like `--eg-progress-value`) ... so consumers can paint each bar with its own identity color while keeping the track, radius, well and semantics component-owned." Owner decision (L2): an exception like ColorSwatchGroup's — a `color` prop that only accepts a validated opaque six-digit sRGB hex, applied only to the fill through one static utility; track, radius and well stay DS-owned; no per-instance gradients.
- S2 (#725): "The system icon set (54 names) has glyphs for GitHub, LinkedIn, X, YouTube and Twitch, but none for **TikTok** or **Discord** ... They need recognizable brand glyphs at the same size and stroke treatment as the" existing set. Owner decision (L2): draw both glyphs in the set's stroke style (24×24), derived from the recognizable shapes, with documented provenance; the set grows from 54 to 56.
- S3 (#726): "Under Pulso the plain link reads pink: `--color-link-default` → `--color-fg-brand-raised`, which the Pulso scope maps to `red-200` (`#FF8FA6`)". Owner decision (L3): "Todo fg-brand-raised en Pulso" — the whole Pulso `--color-fg-brand-raised` role moves to `red-300` (`#FF6680`); website relay (L4): also the direct `text-primitive-red-200` uses under Pulso (Now status band, soft featured tag), with measured AA (tightest: tag red .12 on card glass 4.74:1).
- S4 (#727): "Under the default Grafito register, the remaining pink brand ink (`red-200`, `#FF8FA6`) should move to `red-300` (`#FF6680`)"; keep WCAG AA (4.5:1 small text) on every Grafito backdrop, stop for a decision if a use falls below AA; legacy CSS keeps parity; status/danger reds and Gauge ring colors out of scope.

## Tasks

- T1 — S1 ProgressBar `color` + AGENTS.md/contract exception — worker — done (43 tests; exception drafts in v0.3 evidence)
- T2 — S2 Icon `tiktok` and `discord` — worker — done (103 tests; parent visual check beside github/twitch/youtube/x)
- T3 — integration (exception text, registry, shared re-pins, catalog, artifacts) — worker — done (4,982 tests, MCP 829 values)
- T5 — S3 + S4 brand ink red-200 → red-250 (new primitive per L6; Pulso role + direct uses; Grafito direct uses) with AA measurements — worker — done (102 token tests, 4,983 UI tests; overlay gap in #728)
- T4 — full Verify, PR, release, close #724–#727, notify Quorb and website — parent — in progress

## Log

- L1: Owner 2026-12-06: "revisa estado de peticiones" → found #724 (Quorb) and #725 (website).
- L2: Owner 2026-12-06 decisions: #724 "Excepción como ColorSwatchGroup" (prop `color` validated opaque 6-digit sRGB hex, fill only, static utility, track/radius/well DS-owned, no per-instance gradients); #725 "Dibujar los dos glifos" (stroke 24×24 glyphs derived from the recognizable shapes, documented provenance, 54 → 56).
- L3: Owner 2026-12-06 on #726: "Todo fg-brand-raised en Pulso" (red-300 also for tags, dock numbers and other fg-brand-raised uses under Pulso).
- L4: Website session relay 2026-12-06: owner scope update for #726 — change the pink everywhere under Pulso: `--color-fg-brand-raised` (21 class uses) and the 3 direct `text-primitive-red-200` uses (Now status band, soft featured tag); measured red-300 AA: tag red .12 on card glass 4.74:1, dock pill 6.98, open dock row 6.55, card glass 5.15, #0A0A0A 7.04.
- L5: Owner 2026-12-06: "en grafito también me gustaría hacer el mismo cambio...el rosa me parece mal. Si quieres en otra issue sin problemas" → #727.
- L6: Worker T5 stopped at the AA gate: red-300 fails for Badge soft on Grafito surface-3 with sheen (4.08:1), Badge tint on Pulso overlay over white (4.37), Pulso Timeline on overlay over white (4.44 / 4.31); ArticleFeature tag on the generated cover not proven (~4.44 at one sampled point). Owner 2026-12-06 chose "Nuevo primitivo intermedio red-250 #FF7A93": add primitive `--color-primitive-red-250: #FF7A93` (same hue, between red-300 and red-200) and use it instead of red-300 for S3 and S4, after measuring every backdrop; same AA stop rule applies.
- L7: Worker T5 (red-250 pass): every real backdrop passes, including the ArticleFeature generated plate at the measured label box (>=4.62); one new failure: Grafito soft brand Badge inside a translucent overlay above light content #ABABAB-#ECECEC (4.83 -> 4.19); overlay above white already fails with red-200 (4.32). Owner 2026-12-06 chose "Aplicar red-250 en todo + issue para overlays sobre contenido claro": apply red-250 to every S3/S4 use; the overlay-over-light-content class is tracked in #728 (fix at the overlay recipe).
