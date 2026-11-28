# Release — effects 0.2.16, system 0.15.1, mcp 0.4.16

Local-tarball release on `chore/release-effects-0.2.16` for #585 phase 2 (PR #595, 91f7e4b). Previous release: main
273c600 (PR #594).

## Specs

- S1 — Owner request, verbatim: "mergeada", after the plan "release de `@egdev/effects` 0.2.16". The `@egdev/system`
  artifact records the effects version (`build-artifact --check` reports it stale after the bump), so system 0.15.1 and
  mcp 0.4.16 follow as data-only patches. ui 0.12.2, tokens 0.7.0 and cli 0.7.0 are unchanged.
- S2 — The effects changelog cites (#585) under `## 0.2.16`. After the merge and a clean `release:pack`, the egdev-website
  session upgrades and reruns its Lighthouse presets; #585 is closed or continued from that report.

## Tasks

| ID | Specs | Task | Route | Commit |
|---|---|---|---|---|
| T1 | S1–S2 | Bumps, changelogs, mcp pin, lockfile, artifact, system.md, mcp README, checks | inline | this branch |
| T2 | S2 | PR, owner merge, clean release:pack, notify the website | inline | pending |

Risk: item 5 (release and distribution artifacts).

## Log

- L1 — Owner merged #595 (91f7e4b): "mergeada".
