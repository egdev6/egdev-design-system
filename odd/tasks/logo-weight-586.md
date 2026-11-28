# #586 — lighter Logo path data (precision and relative commands)

Branch `perf/logo-weight-586`. Consumer request egdev6/egdev-design-system#586 from egdev-website. Logo v0.2 revision of
the artwork-data decision (v0.1 D2, LG-06); no public API, prop, class or visual change.

## Specs

- S1 — #586, verbatim: "The brand logo in the TopBar and the footer costs a few kilobytes per page instead of most of
  the document." … "The need is a logo whose markup is small enough to render on every page, in more than one place,
  without dominating the document and the client bundle." Owner choice, verbatim: "Solo precisión y comandos relativos"
  (instead of a new outline from Foundation or algorithmic simplification).
- S2 — Data transform. Every `path` `d` in `packages/ui/src/atoms/logo/logo-artwork.ts` is rewritten with relative
  commands and coordinates rounded to 1 decimal, emitting the shortest equivalent number text (no trailing zeros, no
  leading `0` before `.`, separators only where needed). Rounding accumulates against the absolute positions, never against
  already-rounded relative steps, so no drift builds up along a path. Polygon `points`, shape order, inks, kinds and both
  viewBoxes are unchanged. The transform is deterministic and documented (input sha256, output sha256, rule) in the v0.2
  notes; it is not added as a repository script or dependency.
- S3 — Visual parity. Rendered at 28, 32 and 36 px height and at 4× (144 px), the wordmark before and after differs by no
  more than antialiasing noise; the measured per-pixel difference and method are recorded in the v0.2 notes.
- S4 — Weight. The rendered `wordmark` markup size and the `@egdev/ui` `dist/index.js` size, before and after, are
  recorded in the v0.2 notes and the PR.
- S5 — Tests. The data-pinning test (`Logo.test.tsx` ~:84-119) pins the new start, end and shape-7 data and the new
  provenance hash; LG-02 and LG-06 counts and viewBoxes stay. Stories are unchanged.
- S6 — Docs: `docs/components/logo/v0.2/` (revision of D2 and LG-06 recording S2–S4, provenance: derived from the v0.1
  Foundation data by the S2 rule); `packages/ui/CHANGELOG.md` `## Unreleased` citing `(#586)`. Release: ui patch.

## Tasks

| ID | Specs | Task | Route | Status | Commit |
|---|---|---|---|---|---|
| T1 | S1 | Mechanism choice | owner | Done (L3) | this branch |
| T2 | S2–S6 | Transform, tests, parity and weight evidence, docs | worker + verifier | Done (L4–L5) | this branch |
| T3 | S6 | PR, owner merge, release, website measurement | inline | pending | pending |

Risk: item 6 — visual parity of hand-unreadable path data is not caught by unit tests; verification adds a pixel diff.

## Log

- L1 — Owner request, verbatim: "vamos con los pendientes por orden".
- L2 — Read-only exploration (task mx0mn8hp-b-u69p): `packages/ui/src/atoms/logo/logo-artwork.ts:43` (wordmark path 0,
  ink `name`, the "egdev" text) is about 99.9 KB of absolute M/C/H/L commands with 3–4 decimals and degenerate segments
  (auto-traced); the other paths are 60–90 bytes and the mark is a few hundred bytes. Sample estimate: 1 decimal relative
  ≈ 36% of the original. v0.1 (`docs/components/logo/v0.1/implementation.md`) D2 copies the artwork unchanged with a
  recorded sha256; `Logo.test.tsx:84-119` pins the data. Website renders Logo in `site-chrome.tsx:60,134` ('use client').
- L3 — Owner choice recorded in S1.
- L4 — T2 worker (mx0n5kij-c-87l9). Wordmark `d` data 102,740 → 36,339 B; data hash (sha256 of the 8 `d` strings joined
  by `\n`) `bed8f564…` → `412f2fca…`; polygons, order, inks, kinds and viewBoxes byte-identical; max point deviation 0.05
  viewBox units per axis (0.007 px at 36 px). Logo tests RED 2/20 failing, GREEN 20/20; `pnpm test` 4613, typecheck,
  lint and build exit 0. S3 (headless Chrome, software raster, DPR 1, 28/32/36/144 px): differences below a 0.05-unit
  translation control; exact-coverage comparison 0/0/0/30 pixels over 8/255. S4: wordmark markup 103,314 → 36,913 B
  (gzip 36,688 → 10,799); `packages/ui/dist/index.js` 488,962 → 422,561 B (gzip 131,184 → 105,286). The Logo SVGs are
  embedded in the `@egdev/system` artifact, so the parent kept the regenerated `design-system.json`, regenerated
  `system.md`, moved the drift fixture `scripts/fixtures/design-system-artifact/logo-drift.mjs` to the new data and added
  a system changelog entry. Side finding: the size presets render at 22.4/25.6/28.8 px because `--space-1` is 3.2 px,
  not the 28/32/36 px the JSDoc and the v0.1 notes state.
- L5 — Parent: `pnpm mcp:readme` refreshed one Logo-dependent digest in `packages/mcp/README.md`; artifact, system, MCP,
  typecheck and lint checks pass. Independent verification (mx0ohrvh-d-b4du): S2, S3, S5, S6 pass and S4 after-values
  match; an independent re-implementation of the S2 rule reproduces the 8 `d` strings byte for byte (hash `412f2fca…`),
  max deviation 0.05 units over 6,651 points; Chrome pixel diff at 22.4/25.6/28.8/28/32/36/144 px within antialiasing
  noise, old-vs-old control 0 px; `design-system.json` diff is only the Logo asset; the old drift fixture would have gone
  silent. The before-size of `dist/index.js` is derived (after + data delta), not rebuilt. Its regression test
  (the drift fixture targets text present in the artwork) was added: passes with the new fixture, fails with the old one.
