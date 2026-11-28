# Release — ui 0.12.2, effects 0.2.15, system 0.15.0, mcp 0.4.15

Local-tarball release on `chore/release-ui-0.12.2` for #588 (PR #591, 58e9274), #585 phase 1 (PR #592, 97f9f81) and
#586 (PR #593, d4207ba). Previous release: main 4350877 (PR #589).

## Specs

- S1 — Owner request, verbatim: "591 y 592 merged. 593 conflcitos. resuelve y mergea", then "mergeada", after the plan
  "ui 0.12.2, effects 0.2.15, system 0.15.0 y mcp 0.4.15". ui patch (#586 data only), effects patch (#585 internals and the
  ui peer), system minor (#588 adds `--commit`), mcp patch for the system pin. tokens 0.7.0 and cli 0.7.0 unchanged.
- S2 — Changelogs cite #585, #586 and #588 under the new headings. After the merge and a clean `release:pack`: comment on
  and close #585 only after the website's Lighthouse rerun (phase 2 may follow), comment on and close #586 and #588 with
  an explicit grant, and notify the egdev-website session.

## Tasks

| ID | Specs | Task | Route | Commit |
|---|---|---|---|---|
| T1 | S1–S2 | Bumps, changelogs, mcp pin, lockfile, artifact, system.md, mcp README, checks | inline | this branch |
| T2 | S2 | PR, owner merge, clean release:pack, issues, notify the website | inline | pending |

Risk: item 5 (release and distribution artifacts).

## Log

- L1 — Owner merged #591, #592 and #593 (the last after a conflict in `packages/system/CHANGELOG.md`, resolved by
  merging main into the branch; a forced push was blocked by the safety policy and the base branch requires one review).
- L2 — Owner grant, verbatim: "si", to closing #586 and #588 after the release and keeping #585 open until the website's
  Lighthouse rerun.
