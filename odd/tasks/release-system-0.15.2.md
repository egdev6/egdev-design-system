# Release — system 0.15.2, mcp 0.4.17

Local-tarball release on `chore/release-system-0.15.2` for #590 (PR #597). Previous release: main a7530a4 (PR #596).

## Specs

- S1 — Owner request, verbatim: "mergeada", after the plan "release con dos patches: `@egdev/system` 0.15.2 y
  `@egdev/mcp` 0.4.17". tokens 0.7.0, ui 0.12.2, effects 0.2.16 and cli 0.7.0 unchanged.
- S2 — After the merge and a clean `release:pack`, notify the egdev-website and Nexo sessions that their arrow
  normalization can be dropped; close #590 only with an explicit grant.

## Tasks

| ID | Specs | Task | Route | Commit |
|---|---|---|---|---|
| T1 | S1 | Bumps, changelogs, mcp pin, lockfile, artifact, system.md, mcp README, checks | inline | this branch |
| T2 | S2 | PR, owner merge, clean release:pack, notify apps, close #590 | inline | 22d8c04; Nexo not notified (no open session) |

Risk: item 5 (release and distribution artifacts).

## Log

- L1 — Owner merged #597: "mergeada".
- L2 — Owner grant to close #590 ("Sí, cerrarla (Recomendado)"); #590 commented and closed. Website report on 22d8c04:
  upgrade and doctor 0/0/0; the ` → $` normalize removed from its three scripts with `design/system.md` byte-identical
  and no line ending in ` → `; typecheck, lint, vitest 1180 and its MCP check green (branch chore/ds-upgrade-22d8c04, not
  pushed). Nexo was not notified: no open session.
