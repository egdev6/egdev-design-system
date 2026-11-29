# Release — ui 0.13.0, effects 0.2.17, system 0.15.3, mcp 0.4.18

Local-tarball release on `chore/release-ui-0.13.0` for #598 (PR #600). Previous release: main 22d8c04 (PR #599). The
owner held versions until the remaining work was done ("no generes nuevas versiones hasta terminar lo que nos queda").

## Specs

- S1 — Owner choice, verbatim: "Sí: ui 0.13.0 + parches (Recomendado)": ui minor (Logo size presets change visibly),
  effects 0.2.17 for the ui peer, system 0.15.3 for the artifact, mcp 0.4.18 for the system pin. tokens 0.7.0 and cli
  0.7.0 unchanged.
- S2 — After the merge and a clean `release:pack`: comment on and close #598 (owner: "Sí (Recomendado)") and notify the
  egdev-website session that every Logo renders about 25% taller.

## Tasks

| ID | Specs | Task | Route | Commit |
|---|---|---|---|---|
| T1 | S1 | Bumps, changelogs, mcp pin, lockfile, artifact, system.md, mcp README, full Verify | inline | this branch |
| T2 | S2 | PR, owner merge, clean release:pack, close #598, notify the website | inline | pending |

Risk: item 5 (release and distribution artifacts).

## Log

- L1 — Owner merged #600 ("mergeada") and chose S1 and S2.
