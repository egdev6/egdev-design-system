# Contributing

## ODD contributions

Planned work follows ODD. The active roadmap index is issue [#491](https://github.com/egdev6/egdev-design-system/issues/491) (website backlog) in `egdev6/egdev-design-system`; [#366](https://github.com/egdev6/egdev-design-system/issues/366) (agent design fidelity) is still open. Earlier indexes such as #8 and #427 are closed history. GitHub is the source of truth for its current revision, acceptance, dependencies and assignees. An open index or a closed issue does not mean work is ready: confirm the current approved scope and delivery chain with the maintainer before starting.

- Agents use the [odd-contribute skill](.agents/skills/odd-contribute/SKILL.md) and its [workflow](.agents/skills/odd-contribute/references/workflow.md).
- Component rules stay in [AGENTS.md](AGENTS.md) and the [component contract](skills/_shared/component-contract.md).
- The [Storybook MCP guide](docs/MCP.md) documents the local docs endpoint agents query instead of guessing props.
- Start work only on an explicit request; assignment is added, read back and rechecked, and is not a lock.
- Scope changes, commits, pushes, PRs, merges and releases need separate maintainer authorization.

## Requests from consumer apps

When a consumer app (Nexo, egdev-website or any other) needs a DS change, follow [consumer-requests.md](docs/distribution/consumer-requests.md): request issue, optional allowlisted mitigation, release-time closing and the consumer upgrade. It also explains how to try an unreleased DS change inside a consumer locally.

## Reviewed hashes and inventories

- After reviewing edited prop sources, run `pnpm props:rebase <path…>`. Record a separately approved semantic change with `pnpm props:receipt <conventionId> --reference <new-receipt.json> --owner-choice "<exact quote>" --channel "odd/tasks/<task>.md#log" [--date YYYY-MM-DD]`. Review the diff, then run `pnpm props:docs`, `pnpm props:check` and `pnpm test:props`. See the [prop-naming registry workflow](skills/_shared/component-contract.md#prop-naming-registry).
- Use `pnpm docs:hash [paths…]` or `pnpm docs:hash --check [paths…]` to compute or verify declared spec/plan hashes. Use `pnpm docs:hash --write <path…>` only for explicitly named files you may edit.
- After reviewing an own-prop inventory change, update its snapshot with `pnpm exec vitest run packages/ui/src/lib/storybook-controls.test.ts -u` and inspect the snapshot diff.

## Tests and releases

- Run `pnpm generate` after changing inputs to the generated artifacts, then run `pnpm generate:check` to check for drift without rewriting files. Python 3 is required for the catalog. CI Verify and the pre-push hook also run the drift check.
- CI (`.github/workflows/build-and-test.yml`) runs three jobs: `Verify` (lint, artifact drift, prop naming, typecheck, build, `pnpm test`, `pnpm test:cli`, `pnpm test:mcp` (the MCP server and its README examples), token contract, package exports and packed consumption), `egdev-ds end to end` (`pnpm test:cli:consumer`, real npm + Vite and pnpm + Next.js installs), and `Storybook accessibility (Chromium)` (`pnpm test:storybook`).
- To run the Storybook gate locally, build the preview tokens with `pnpm tokens` and, if not already installed, fetch the matching browser with `pnpm exec playwright install chromium`. Run `pnpm test:storybook` to render and axe-check all stories headlessly. This uses a separate Vitest config; `pnpm test` remains the jsdom suite and does not require Chromium. Violations fail the browser gate unless that specific story has a documented, temporary `a11y.test: 'todo'`; leave the global rules enabled.
- With tokens and Chromium available, `node scripts/overlay-contrast.mjs` reproduces the [#728](https://github.com/egdev6/egdev-design-system/issues/728) contrast measurements over white. It reports ratios and candidate thresholds without changing tokens or gating CI.
- Locally, `pnpm test:cli` runs the `egdev-ds` unit tests; `pnpm test:cli:consumer` needs the network and skips when the registry does not resolve or `EGDEV_SKIP_CLI_CONSUMER=1` is set.
- `pnpm test:release` tests preparation and the GitHub publishing dry run with isolated fixtures and no packing or upload.
- Use `pnpm release:prepare` for version bumps and changelog promotion. Pack for local use or follow the owner-only GitHub Release procedure in [versioning.md](docs/distribution/versioning.md).
