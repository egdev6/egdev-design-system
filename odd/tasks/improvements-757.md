# #757: CI caching, parallel Verify and lighter local hooks

Part of the DS improvements roadmap (#762). Specs reference the issue as filed; read it with `gh issue view 757` before work. Plans go in the commit.

## Specs

- S1 (#757): implement the issue's Proposal and meet its Acceptance as filed in https://github.com/egdev6/egdev-design-system/issues/757.
- S2 (repo rules): follow AGENTS.md (English artifacts, no new dependencies, Conventional Commits).
- S3: every check that runs today must still run in CI (including generate:check from #753 and the Storybook accessibility job from #759); only structure, caching and parallelism change. Local hooks may get lighter, but CI must stay the full gate. Measure before/after durations.

## Tasks

- T1 — S1–S3 implementation and docs — worker — implemented and locally verified; hosted after timing pending.

### T1 — CI step mapping

| Old job → step | New job → step |
|---|---|
| `Verify`, `egdev-ds end to end`, `Storybook accessibility (Chromium)` → checkout, set up Node and pnpm, frozen install without lifecycle scripts | The same setup in every job that runs project commands; pnpm store cache keyed by `pnpm-lock.yaml`. Full history stays with the PR growth report. `Build Storybook` in the Pages workflow uses the same cache policy. |
| `Verify` → `pnpm lint`, `pnpm generate:check`, `pnpm props:check`, `pnpm test:props`, `pnpm typecheck` | `Verify static` → same commands |
| `Verify` → `pnpm test:artifact`; detect artifact changes and summarize growth on PRs | `Verify artifacts` → same test and advisory PR steps |
| `Verify` → build packages; unit tests | `Verify unit` → build just the tokens needed by the full `pnpm test` suite; the workspace build runs separately |
| `Verify` and `egdev-ds end to end` → `pnpm build` in each job | `Build packages` → one `pnpm build`; upload MCP, token and UI `dist/` plus the generated system JSON. `Verify packaging` and `egdev-ds end to end` download the same run's output. |
| `Verify` → `pnpm test:cli`, `pnpm test:mcp` (including README examples), `pnpm --filter @egdev/tokens run test`, `pnpm test:package-exports`, `pnpm test:package-consumption` | `Verify packaging` → same commands and the release preparation/publish dry-run suite (`pnpm test:release`). The standalone packer is not invoked as a job step. |
| `egdev-ds end to end` → `pnpm test:cli:consumer` | Same job and test (npm + Vite and pnpm + Next.js), after restoring the workspace build |
| `Storybook accessibility (Chromium)` → `pnpm tokens`, `pnpm exec playwright install --with-deps chromium`, `pnpm test:storybook` | Same job and steps, with Chromium cached by the locked Playwright version, runner OS and architecture. System libraries still install on cache hits. |

`main` protection lists `Verify`, `CodeQL (javascript-typescript)`, `CodeQL (actions)` and `Gitleaks advisory`. The aggregate job keeps the exact `Verify` name and runs even when a dependency fails or is skipped; any non-success result fails it. It gates the split checks from the old `Verify`. The CLI end-to-end and Chromium jobs stay separate; CodeQL and Gitleaks are unchanged.

### T1 — Verification and timing

- The revised budget tests failed as intended before implementation (5 failures, 1 pass), then passed (6/6). The tests pin the complete suite and strict timeouts, exactly two local workers, all available CI workers and the changed-test arguments. A focused `pnpm test:prepush` passed 6/6; an empty selection exited 0. The watch and coverage commands matched their base results on an isolated jsdom fixture.
- A docs-only Lefthook invocation previously spent **27.96 s** in typecheck. The new whole-hook invocation skipped both commands, exited 0 and took **0.439 s** wall time (Lefthook reported 0.00 s). A simulated staged set containing `.ts`, `.tsx` and `.mts` ran both Biome and typecheck. Neither invocation staged files or installed hooks.
- The installed `yaml` parser accepted four workflows and `lefthook.yml`; structural checks preserved previous job commands and exercised aggregate outcomes for success, failure, skipped and cancelled. `pnpm lint`, `pnpm typecheck`, `pnpm generate:check`, `pnpm props:check` and the artifact growth command all exited 0. `pnpm test:props` passed 170/170 and `pnpm test:artifact` passed 125/125.
- The full unit suite with `CI=true` and a four-CPU affinity passed **5,092/5,092** in **132.08 s**. The unchanged two-worker Chromium suite passed **1,123/1,123** in **109.59 s**. An initial four-worker browser run missed the iframe navigation in two SectionNav stories, so the browser job retains its original worker cap and timeouts.
- Packaging checks: token and UI builds passed; the MCP build and suite passed **110/110** in a system-temp fixture. CLI passed **420/420**, the release dry run **9/9**, compiled tokens **102/102**, and exports **198 passed, 4 skipped** (optional built-Storybook and Carousel browser checks). `pnpm generate:check` verified the tracked system artifact without rewriting it. The frozen install, full workspace build (which writes the tracked artifact), browser installer, and tests that call the packer or perform consumer registry installs were not run locally.
- Hosted baseline: [main run 48269528061](https://github.com/egdev6/egdev-design-system/actions/runs/48269528061) took **8m18s** for Verify, **2m31s** for CLI end-to-end and **2m09s** for Chromium; [PR run 48267948184](https://github.com/egdev6/egdev-design-system/actions/runs/48267948184) took **8m56s**, **2m45s** and **1m58s**, respectively. Based on those step times and the new job graph, expect **about 3–3.5 min** for required Verify (roughly **60–65% less wall time**), not including runner queues. Packaging and artifact validation are the likely critical paths. Hosted after timings and cache-hit savings need the first authorized CI run; no branch was pushed for this comparison.

## Log

- L1: Owner 2026-12-09: "armalo y empieza. abre hasta 3 subagentes que paralelicen trabajo hasts terminar. la de diseño dejala prndiente psra el final" — after approving the audit issues ("Crear issues agrupadas (recomendado)"). Roadmap: #762.
