# Pulso register: literal parity with pulso.html (#665, #666, #667)

Consumer requests #665/#666/#667 (egdev-website, evidence in /tmp/ws-merge/pulso-ev and the private ds-references branch). Owner decision 2026-12-01: the pulso register targets literal parity with pulso.html.

## Specs

- S1: Decision record — amend docs/DECISIONES.md ("Web vs app registers"): pulso = literal pulso.html parity (geometry, type, material glass, white focus); Grafito apps unchanged. Owner answers (verbatim choices): "Sí, paridad", "Sí, valores reales", "Sí, con prueba de contraste", "Sí, blanco".
- S2: Wave 1 token amendments — pulso scope in packages/tokens/src/theme.css: (A) ~20 geometry overrides (radius/space/control sizes), (B) re-based #612 type table (~12 values from the measured target), (D) white focus ring + 3:1 contrast check. Spec amendments to #612's table + a geometry/focus addendum required before implementation.
- S3: Wave 2 Material glass — MATERIAL.md amendment (glass fill, red rim, glow, hover-glow, flat primary at rest, warm ambient) + scoped tokens + contrast proof; then per-component adoption (Surface, Button, TopBar .55, dock) with plan approvals.
- S4: Wave 3 component fixes/amendments — probable defects first: WebTemplate/SectionShell double 54px offset, Live archive card padding (#665.3); then Hero (glow, SÍGUEME, y-offset), tips rail bleed + dimmed sides, SectionNav dock, PhotoFrame caption dot + tilt, Discord single band, closing icon order, TerminalCard width, measure x=120.
- S5: Evidence bounce-back — reply on #665/#666/#667: triage verdict, items re-classified as approved-decision gaps now accepted, evidence noise to re-measure (font stack rows, #666 table mismatch, #613 selector mismatch, grafito-zone contamination) after the site's cleanup.

## Tasks

- T0 — feature doc + triage replies on #665/#666/#667 — inline — done (triage comment posted on all three issues, 2026-12-01)
- T1 — S1+S2 spec amendments (decision record, #612 re-base, geometry/focus addendum) — worker — done, approved L4 (docs/proposals/website-vi/pulso-parity-wave-1.md, 612 amendment, DECISIONES 2 Dec) — 1c980e76
- T2 — S2 Wave 1 token implementation — worker — done (93 token tests, 5088 suite, test:artifact 87/87; Grafito byte-identical)
- T2b — S2 focus utility: @theme --shadow-focus now `0 0 0 2px var(--color-bg-canvas), 0 0 0 4px var(--color-focus-ring)` (Grafito resolves identical; utility re-paints under pulso for all 32 shadow-focus users) — inline — done (RED/GREEN; tokens 94, artifact 87, system 50, suite 5088 with worker-budget passing under plain `pnpm test`, typecheck, lint)
- T3 — S2 independent verification — verify — done (S1 met, S2 met; Grafito 19,200 resolved comparisons with zero diffs; Chromium: Button/IconButton white ring + black gap under pulso; contrast recomputed; full checks green)
- T3b — S2 follow-ups: Foundations prose (docs/storybook/layout.mdx:16, typography.mdx:33, docs/tokens-reference.md:25); artifact drops @media rules so desktop Hero override is absent from system/MCP (scripts/build-artifact.mjs:519); packed fixture/loaded-font checks not run; stale pulso pins in non-CI suites: scripts/pilot-consumer.test.mjs:355 (pulso.nav === app.nav, now 68 vs 54.4) and the optional Hero browser probe scripts/package-consumption.test.mjs:13410 (pre-Wave-1 hero sizes) — pending
- T4 — S3 Wave 2 Material glass spec (owner approval gate) — pending
- T5 — S3 Wave 2 implementation + verify — pending
- T6 — S4 Wave 3 defect fixes — done (suite 5098, artifact 87, system 50, props, typecheck, lint green); browser geometry not yet measured
  - T6a — WebTemplate v0.4: under pulso the top-bar host reserves no clearance (sections own it) — worker — done (RED 2 fail → GREEN 6/6) — b984f6f2
  - T6b — LiveBand v0.3: under pulso the painted frame is the media only; body (title, date) sits below outside the frame — worker — done pending commit (RED 6 fail → GREEN 34/34; option A inert scoped utilities) — committed with system artifacts
  - T6c — Hero 96px vs 94.5px: website-side, use titleVariant='hero' (no DS change) — reply on #665 in T8/S5 — routed
- T7 — S4 Wave 3 per-component amendments — pending
- T8 — release + close #665/#666/#667 — slice 1 released (#679 → b21e4897, clean pack dirty:false; tokens 0.10.0, ui 0.16.0, effects 0.4.0, system 0.18.0, mcp 0.4.21); issues stay open until Waves 2–3

- T9 — #670 + #645/#610 glow: HomeTemplate v0.6 (startup retry next frame + window load, single console.warn, ambient and isotipo palette reads; isotipo glow = soft radial light sized to the isotipo slot replacing the full-viewport drop-shadow filter, independent of Wave 2 glass) + #645 budget re-check — worker A — done (RED 18 → GREEN 492; #645 needs site re-trace) — 738fb2d1
- T10 — warm ambient (--color-ambient-bg under pulso → #060103 base, no grain) + T3b — worker B — done pending integration (pulso ambient override removed so base #060103 applies; tokens RED 2 → GREEN 96; T3b a,c done; T3b b deferred as mediaOverrides schema proposal) — 95cc22c9
- T11 — Wave 2 glass spec (T4) + T7 per-component amendments, drafted from pulso.html now, one approval batch — worker C (docs only) — done; approved L18
- T13a — add all ~30 approved pulso-scoped tokens (wave 2 + t7) in one pass — worker — done (29 tokens; RED 2 → GREEN 97)
- T13 — Wave 2 glass implementation (Surface → Button → TopBar → SectionNav dock → cards/chips/search/rows) per docs/proposals/website-vi/pulso-parity-wave-2.md — pending (after A+B commit)
- T14 — T7 implementation: Carousel, SectionNav dock, PhotoFrame, CommunityCard, Closing, TerminalCard per docs/proposals/website-vi/t7-*.md; Think = site-owned — pending
- T12 — release + close #670 #645 #610, update #491 — pending

## Log

- L1: Triage verdict (explorer, 2026-12-01): most measured diffs trace to approved #608/#612 decisions, not defects; root classes A geometry, B type, C material glass, D focus, E component layout, F evidence noise. Probable true defects: WebTemplate/SectionShell double offset; #665.3 archive card padding; #610 silent engine failure on non-hex color.
- L2: Owner approved literal parity (four structured answers above).
- L3: References copied for workers to /tmp/pulso-ref (pulso.html, pulso-source.html from egdev-website egdev-foundation/reference-web; values.md from egdev-website origin/ds-references 2026-12-01).
- L4: Owner approved T1 amendments on 2026-12-02 ("Aprobado, seguí con T2"), including the theme.css token value changes they specify.
- L5: T2 worker returned partial: tokens done; IconButton/SearchTrigger focus still neon because Tailwind inlines @theme shadow literals (pre-existing, affects all shadow-focus users); artifact test pinned 35 pulso rows (now 60, 25 text) — fixed inline.
- L6: Owner approved T2b on 2026-12-02 ("Sí, arreglalo"): make @theme --shadow-focus var-based.
- L7: test-worker-budget fails only when the suite runs under `pnpm -s` (silent loglevel suppresses the `> vitest run` echo it asserts); passes under plain `pnpm test`. Not a regression.
- L8: T3 advisory: with var-based --shadow-focus, a runtime accent that sets --color-focus-ring now repaints IconButton (and all 34 shadow-focus users) too; on main only var(--shadow-focus) readers such as Button followed it. Consistent, arguably a fix; visible change for Grafito accent consumers only. Draft banners updated to approved.
- L9: Explorer root causes (2026-12-02): (1) TopBar fixed + WebTemplate in-flow host min-h-[var(--nav-height)] (templates/web-template/types.ts:32) + SectionShell viewport pt nav-height+space-8 (templates/section-shell/types.ts:48) = clearance twice; Pulso .hero padding 88px only. (2) useLiveBandVod paints whole anchor as Surface padding none (organisms/live-band/useLiveBand.ts:91), body consumer-owned; Pulso .thumb is the only framed part (pulso.html:369), .vod .meta margin-top 14px outside (pulso.html:378). (3) Hero show caps at --text-display-show 96px by v0.3 design; Pulso title = hero variant (94.5px + glow).
- L10: Owner decisions 2026-12-02: (1) "Sí, enmienda pulso-only"; (2) "Paridad literal en DS"; (3) "Sí, lado website".
- L11: T6b worker paused on ambiguity ('byte-for-byte'); parent clarified it means Grafito resolved rendering, inert pulso-scoped utilities OK (pattern hero/types.ts:86). Parent refreshed prop-naming source hashes for web-template and live-band types.ts (public props unchanged; useLiveBand internal). LiveBand adds a media wrapper div in all registers (unpainted outside pulso).
- L12: Slice 1 (T0–T3, T6) pushed; PR #678 opened 2026-12-03 (Refs #665 #666 #667, issues stay open).
- L13: PR #678 CI Verify failed at test:mcp (stale MCP README digest; fixed with `pnpm mcp:readme`). Local full Verify list then exposed 15 package-exports/consumption failures, all class (a) pins of approved changes (var-based focus, pulso ×1.25 geometry/type); worker re-pinned at equal strictness (scripts/lib/focus-shadow.mjs shared matcher); both suites also pass on main.
- L14: PR #678 merged (8d99694b, admin squash); release PR #679 merged by owner (b21e4897); clean pack verified; availability comments posted on #665/#666/#667 2026-12-03 (Hero → titleVariant='hero'; re-measure after site grafito cleanup).
- L15: Owner 2026-12-03: "terminemos con todo lo de website". Decisions: #670 "Reintentar y avisar"; glow "Luz radial tras el isotipo" (independent of glass); ambient "#060103 sin grano"; Wave 2 + T7 "Specs ya, con los valores de pulso.html" (accepts reversing approved promises such as Carousel v0.5 undimmed neighbours; batch approval).
- L16: Explorer map: #670 single color read useHomeTemplate.ts:203-211 (strict hex particleStreaks.ts:30, catch swallow :209, isotipo palette :808-822, useAmbientBackground.ts:60); #645 cause = home-template/types.ts:73 pulso filter drop-shadow(--shadow-pulso-glow) on fixed full-viewport canvas (types.ts:67), site trace: removing filter p95 83→33ms; budget docs/components/home-template/v0.5/decision-memo.md; ambient theme.css:614.
- L17: T10 note: #060103 is the base --color-ambient-bg; pulso override (var(--color-bg-canvas)=black) removed. test:package-pilot needs a fresh `pnpm storybook-build` (stale storybook-static eyebrow at scripts/pilot-consumer.test.mjs:183).
- L18: Owner 2026-12-03 approved the whole batch: Glass "Aprobado"; T7 Carousel, SectionNav dock, Think del lado website, PhotoFrame, CommunityCard, Closing, TerminalCard; tokens "Confirmo todos" (~30 pulso-scoped tokens listed in pulso-parity-wave-2.md and t7-*.md).
- L19: Owner 2026-12-03 waived separate per-component implementation-plan approval for T13/T14: "Planes en el commit, sin aprobación aparte" — workers write the plan beside the spec and proceed; owner reviews everything in the PR.
- L20: T14 worker (Carousel v0.6, PhotoFrame v0.7, Closing v0.3) done, uncommitted: RED 9 → GREEN 258. Deviation: Carousel dims only the decorative backing of side cards (no raster dimming / track mask) because TipCard artwork can hold readable text. Parent integration: registry hashes (11 Carousel, 6 PhotoFrame, 7 Closing; rows in implementation-evidence.md), scripts/catalog_data.py:81,97,120, regenerate catalog/naming/system. Website must pass iconPosition="start" on Closing CTAs and mount Carousel outside the content wrapper.
- L21: T13 glass core done, uncommitted: Surface v0.2, Button v0.5, TopBar v0.6, SectionNav v0.5 (incl. T7 dock), Chip v0.4, SearchTrigger v0.3, Badge v0.2, BlogGrid v0.3 (row paint on editorial anchor); RED → GREEN 266. Parent integration list: storybook-css.test.ts:830,860,887; cn.test.ts:36; storybook-docgen.test.ts:3789,3982,6727; 43 registry usages (fresh hashes in evidence files); scripts/package-exports.test.mjs:888; scripts/package-consumption.test.mjs:8523,14383,14399.
- L22: Integration worker re-pinned shared assertions (cn, storybook-css, storybook-docgen, packed suites, catalog 15 versions) and regenerated artifacts; package pilot WR-05 caught a real regression: opaque pulso TopBar hid the focused skip link. Fixed inline in WebTemplate (focus-within:relative focus-within:z-20 on the skip row, all registers; RED → GREEN; v0.4 spec amendment). Parent refreshed 90 + 4 registry hashes (no public prop changes).
