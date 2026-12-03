# Pulso glass for the remaining warm surfaces (#688)

egdev-website consumer request #688: under `data-eg-register="pulso"`, five pieces still paint `--color-surface-1` (#200C12) / `--color-surface-0` (#13070A) even inside `data-eg-pulso-glass="bounded"` zones, while pulso.html uses near-black glass. Extends the approved Wave 2 glass recipe (docs/proposals/website-vi/pulso-parity-wave-2.md, Surface v0.2).

## Specs

- S1: `ListItem` `variant="editorial"` (notes and blog rows) under pulso: "`rgba(10,10,10,.60)` + `blur(16px)`, `.22` red line on hover" (issue #688 table), via the glass recipe with bounded opt-in and the existing fallbacks.
- S2: `ArticleFeature` under pulso: "glass shell (`--color-bg-glass`, `--color-alpha-red-22` border, `--shadow-card`, `--blur-glass`); cover `radial-gradient(80% 120% at 85% 0%, rgba(255,0,54,.35), transparent 60%), linear-gradient(160deg, #1A1A1A, #0A0A0A 55%, #800C1D 140%)` with a 1px `.22` red bottom edge".
- S3: `TipCard` `variant="overlay"` under pulso: "frame `#0A0A0A`, `.22` red border, `0 20px 50px rgba(0,0,0,.6)`; caption `linear-gradient(transparent, rgba(0,0,0,.85) 55%)` over the image".
- S4: Featured tag ("Destacado", ArticleFeature / Badge brand) under pulso: "`.tag`: `--r12` background, `--r22` border, `--red-200` text (the tip category stays solid neon with black text, which already matches)".
- S5: `LanguageSwitcher` under pulso: "no counterpart in Pulso; use the Pulso chip recipe (`rgba(255,255,255,.04)`, subtle border) so it does not read burgundy".
- S6: "Other registers and other uses of the surface tokens stay as they are"; keep reduced-transparency, forced-colors and no-blur fallbacks. Existing tokens only; any genuinely new token needs owner confirmation (stop and report). Literal colors only through tokens.

## Tasks

- T1 — S1 + S5 (ListItem, LanguageSwitcher) — worker A — done (RED 4 → GREEN 70)
- T2 — S2 + S3 + S4 (ArticleFeature, TipCard, Badge featured tag) — worker B — done (ArticleFeature + tag 117; TipCard RED 3 → GREEN 123; Badge untouched)
- T3 — integration (registry, shared tests, catalog, artifacts) + full Verify — parent + worker — done (16/16; registry 24 hashes; BlogGrid single .22 rim confirmed)
- T4 — PR, CI, merge, release, pack, comment/close #688, notify website — parent — pending

## Log

- L1: egdev-website session (correlation 071f455fb4cb99b77cc82443a0541ed5): "New consumer request, approved by Enrique: https://github.com/egdev6/egdev-design-system/issues/688 ... the owner asks to capture it with Playwright whenever what to apply is unclear."
- L2: Owner in this session, 2026-12-03: "si" (start #688). Plan-gate waiver precedent: pulso-parity L19 (plans in commit, review in PR).
- L3: Owner approved new token 2026-12-03 ("Sí, agregalo"): --shadow-pulso-tip-poster: 0 20px 50px color-mix(in srgb, var(--color-primitive-black) 60%, transparent) (pulso scope) for S3.
- L4: Token added as `--shadow-pulso-tip-poster: 0 20px 50px 0 rgba(0, 0, 0, .6)` (same 60% black as approved; color-mix form compiled to #000000 in native CSS, rgba matches the sibling dock shadow pattern); tokens RED 1 → GREEN 97.
