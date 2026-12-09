# release:prepare: keep the tokens contract version pin in sync

Found while shipping ui-v0.31.0 (#779): `pnpm release:prepare --tokens <bump>` does not update `packages/tokens/tests/token-contract.test.mjs` (`assert.equal(manifest.version, '<x>')`), so the tokens suite fails after a tokens bump. Plans go in the commit.

## Specs

- S1: after `release:prepare` bumps @egdev/tokens, the tokens test suite passes without manual edits. Prefer making the test read the expected version from packages/tokens/package.json if the test's intent (catch an unbumped or mismatched manifest) is preserved; otherwise make release:prepare rewrite the pin. Decide from the test's history/intent and explain.
- S2: test-first in scripts/release-prepare.test.mjs (isolated temp repo) and the tokens test; no new dependencies.

## Tasks

- T1 — S1–S2 — worker — implemented and verified
  - S1: `d3626326` pinned the breaking CSS release at `0.3.0`; `846c0d6d` changed only the expected version to `0.4.0`. The assertion already reads the actual version from `package.json`, so deriving its expected value there would lose the independent check. `release:prepare` now plans the test pin with the tokens manifest and changelog, and rejects a missing, stale or duplicate assertion before writing. The other version assertions found by the package/script test audit are dynamic or fixture values, not own-version pins.
  - S2 RED: `node --test scripts/release-prepare.test.mjs` exited 1 (7/9 passed). The copied tokens suite failed only on `0.17.0` actual versus `0.16.0` expected (105/106 passed). The command also accepted a missing assertion instead of stopping before writes.
  - S2 GREEN: `node --test scripts/release-prepare.test.mjs` (9/9) verified the full copied tokens suite after `--tokens minor`, unchanged pin on `--tokens none`, and exact errors with no writes for missing, stale or duplicate assertions. The copied suite builds to temporary storage and uses installed dependencies; no dependencies were added.
  - Additional checks exited 0: `pnpm --filter @egdev/tokens run test` (106/106), `pnpm test:release` (11/11), `pnpm test:cli` (420/420), `pnpm lint`, and `pnpm typecheck`.

## Log

- L1: Owner 2026-12-09: "haz la issue de website y luego seguimos con las otras. Puedes abrir hasta 3 subagentes en paralelo hasta terminar"
