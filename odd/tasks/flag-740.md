# Consumer request #740: cross-platform flag artwork (Flag atom)

Website request from the owner, relayed by the website session on 2026-12-07; exposure decided by the owner in this session. Plans go in the commit.

## Specs

- S1 (#740): "LanguageSwitcher hideLabel shows only the flag icon, and the site passes emoji flags; Windows Chrome/Edge have no flag emoji font and render «ES»/«GB». Expected cross-platform flag artwork for es and gb (English) sized for LanguageSwitcher items, decorative when the item has an accessible name, sensible in forced colors; exposure (Icon names, Flag atom, or built-in by lang) is your call."
- S2 (owner, L2): new atom `Flag` with a closed set (`es`, `gb`; extensible), own SVG artwork; decorative (`aria-hidden`) inside an item that has an accessible name; national colors as fixed artwork, like Logo, under a limited exception; LanguageSwitcher consumes it via `icon={<Flag code="es" />}`.

## Tasks

- T1 — S1–S2 Flag atom (cataloging, spec, component, LanguageSwitcher composition story) + integration (barrel, registry, catalog, artifacts, exception text) — worker — done (5,062 tests; Chromium captures reviewed by parent)
- T2 — full Verify, PR, release, close #740, notify website — parent — in progress

## Log

- L1: Website session relay 2026-12-07 (correlation 3c7605627569eb3da61b9c8c79fc4e31): new consumer request from Enrique, #740 (text in S1).
- L2: Owner 2026-12-07 chose "Átomo nuevo `Flag` con set cerrado": own SVG for `es` and `gb`, extensible; decorative inside a named item; colors as fixed artwork like Logo with a limited exception; LanguageSwitcher uses `icon={<Flag code="es" />}`.
