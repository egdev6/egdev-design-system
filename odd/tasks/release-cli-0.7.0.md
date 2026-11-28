# Release — cli 0.7.0

Local-tarball release on `chore/release-cli-0.7.0` for DS046/DS047 barrel following and DS049 (#582, PR #587, 6020af7).
Previous release: main 7c28fef (PR #584).

## Specs

- S1 — `@egdev/cli` minor 0.7.0, approved as S6 of `odd/tasks/doctor-barrels-582.md` (L4, "Aprobar (Recomendado)"). No
  other package has unreleased changes; tokens 0.7.0, ui 0.12.1, effects 0.2.14, system 0.14.1 and mcp 0.4.14 are unchanged.
- S2 — The cli changelog cites `(#582)` under `## 0.7.0`. After the merge and a clean `release:pack`, #582 is commented on
  and closed, and the egdev-website session is notified.

## Tasks

| ID | Specs | Task | Route | Commit |
|---|---|---|---|---|
| T1 | S1–S2 | Bump, changelog heading, CLI version pins in tests, checks | inline | this branch |
| T2 | S2 | PR, owner merge, clean release:pack, close #582, notify the website | inline | pending |

Risk: item 5 (release and distribution artifacts).

## Log

- L1 — Owner merged #587 (6020af7): "587 mergeada".
