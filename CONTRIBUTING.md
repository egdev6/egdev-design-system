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

## CI and local hooks

[Build and test](.github/workflows/build-and-test.yml) runs the following jobs:

| Job | Checks |
|---|---|
| `Verify static` | `pnpm lint`, `pnpm generate:check`, `pnpm props:check`, `pnpm test:props`, `pnpm typecheck` |
| `Verify artifacts` | `pnpm test:artifact` and an advisory growth summary on PRs that change the artifact |
| `Verify unit` | `pnpm tokens` and the full `pnpm test` jsdom suite |
| `Build packages` | `pnpm build` once; uploads the package build output for this workflow run |
| `Verify packaging` | Downloads the build output; runs CLI, MCP and its README examples, compiled token contract, release dry-run, package exports and packed React 18/19 consumption tests |
| `Verify` | Required by branch protection; fails unless all five jobs above succeed |
| `egdev-ds end to end` | Downloads the same build output; runs `pnpm test:cli:consumer` with npm + Vite and pnpm + Next.js |
| `Storybook accessibility (Chromium)` | Builds preview tokens and runs `pnpm test:storybook` |

Jobs that install dependencies cache the pnpm store by `pnpm-lock.yaml` and still install with `--frozen-lockfile --ignore-scripts`. The Storybook browser job caches Chromium by Playwright version, OS and architecture; system dependencies are installed even on cache hits. The unit suite uses all available workers in CI and two locally. The separate Chromium suite keeps two workers; neither suite changes its timeouts.

Install the local hooks with `pnpm hooks:install` once per clone. Pre-commit runs Biome on staged files it supports and runs `pnpm typecheck` only when a `.ts`, `.tsx` or `.mts` file is staged. Pre-push runs `pnpm generate:check` and `pnpm test:prepush`, which selects Vitest tests affected by changes against `origin/main`, accepts an empty selection and keeps the 30 s default test and hook budgets. Keep the local `origin/main` ref up to date. No repository check needs to run exclusively in a local hook; CI still runs the full suites and packaging gates.

## Tests and releases

- Run `pnpm generate` after changing inputs to the generated artifacts, then run `pnpm generate:check` to check for drift without rewriting files. Python 3 is required for the catalog.
- To run the Storybook gate locally, build the preview tokens with `pnpm tokens` and, if not already installed, fetch the matching browser with `pnpm exec playwright install chromium`. Run `pnpm test:storybook` to render and axe-check all stories headlessly. This uses a separate Vitest config; `pnpm test` remains the jsdom suite and does not require Chromium. Violations fail the browser gate unless that specific story has a documented, temporary `a11y.test: 'todo'`; leave the global rules enabled.
- With tokens and Chromium available, `node scripts/overlay-contrast.mjs` reproduces the [#728](https://github.com/egdev6/egdev-design-system/issues/728) contrast measurements over white. It reports ratios and candidate thresholds without changing tokens or gating CI.
- Locally, `pnpm test:cli` runs the `egdev-ds` unit tests; `pnpm test:cli:consumer` needs the network and skips when the registry does not resolve or `EGDEV_SKIP_CLI_CONSUMER=1` is set.
- `pnpm test:release` tests preparation and the GitHub publishing dry run with isolated fixtures and no packing or upload.
- Use `pnpm release:prepare` for version bumps and changelog promotion. Pack for local use or follow the owner-only GitHub Release procedure in [versioning.md](docs/distribution/versioning.md).
