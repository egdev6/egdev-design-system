# #755: Single release:prepare command and GitHub Release distribution

Part of the DS improvements roadmap (#762). Specs reference the issue as filed; read it with `gh issue view 755` before work. Plans go in the commit.

## Specs

- S1 (#755): implement the issue's Proposal and meet its Acceptance as filed in https://github.com/egdev6/egdev-design-system/issues/755.
- S2 (repo rules): follow AGENTS.md (English artifacts, tokens only, no new dependencies or token values without owner confirmation, Conventional Commits). Keep behavior for existing consumers unless the issue says otherwise.
- S3: `pnpm release:prepare` reuses `pnpm generate` (#753). No new dependency, no automated version commits (keep docs/distribution/versioning.md policy); the GitHub Release step is a documented, owner-run command or workflow_dispatch, never automatic on merge. egdev-ds support for `--from gh:<tag>` must verify the release manifest checksums before installing.

## Tasks

- T1 — S1–S3 implementation, tests and docs — worker — done
  - RED: 17 focused failures before implementation (release commands absent; `gh:<tag>` treated as a local path).
  - GREEN: 17 focused checks passed with isolated fixtures and injected commands; `pnpm test:release` passed 9 and `pnpm test:cli` passed 395. `pnpm lint` and `pnpm typecheck` passed.
  - PRESERVE: `init` and `doctor` return identical exit codes and streams for `--from gh:<tag>` on HEAD and the worktree.
  - Real packing and `pnpm test:package-release` were left to the parent. No publish, tag, commit, push or PR.
  - Verification follow-up on `624a1ce7`: RED confirmed 19 invalid tags reached the downloader; 6 existing rejection cases passed. GREEN: all 25 input tests passed, including missing/malformed manifests and unsafe file names, with no install or consumer writes and downloads cleaned up.
  - Follow-up checks: `pnpm test:cli` passed 420, the existing focused release tests passed 17, and lint and typecheck passed. A comparison with `624a1ce7` showed unchanged exit codes and streams for `init`, `doctor`, and the publisher dry run. Restored the versioning guide's drift-check and mismatch details.

## Log

- L1: Owner 2026-12-09: "armalo y empieza. abre hasta 3 subagentes que paralelicen trabajo hasts terminar. la de diseño dejala prndiente psra el final" — after approving the audit issues ("Crear issues agrupadas (recomendado)"). Roadmap: #762.

