# Test timeout budget and the pre-push hook

[#513](https://github.com/egdev6/egdev-design-system/issues/513): the pre-push hook originally ran the full Vitest suite. On a loaded machine, tests that built a TypeScript program, ran react-docgen-typescript or compiled production CSS exceeded their timeouts and blocked a correct push. They passed alone and in CI, so pushes had to bypass the hook with `--no-verify`. The owner left the choice of direction to triage (`odd/tasks/backlog-553-604-513.md`, S3). Earlier pushes hit the same timeouts and used `--no-verify` (`odd/tasks/organisms-build.md` L33, `odd/tasks/molecules-build.md` L26, `odd/tasks/agent-fidelity.md` L9).

## Decision

Direction 1 of the issue, a shared and larger timeout for the heavy tests, applied by classification instead of test by test:

- `packages/ui/src/test/timeouts.ts` exports `heavyTestTimeoutMs` (120 s) and `isHeavyTestSource`. A test file is heavy when its source builds a TypeScript program (`createProgram`), runs react-docgen-typescript, uses the Tailwind compiler, the Tailwind Vite plugin, a Vite build or the `css-output` helper, or spawns a process.
- `vitest.setup.ts` gives every heavy test file `heavyTestTimeoutMs` as its default test and hook timeout through `vi.setConfig`, which Vitest resets after each file. A new heavy test is covered without declaring anything, wherever it lives.
- A literal timeout in a heavy file overrides that default, so the literal timeouts of 15 s or more in `packages/ui/src/lib`, `packages/ui/src/test` and `Heading.test.tsx` were deleted. A few multi-line `timeout:` options reference `heavyTestTimeoutMs` instead, because deleting them would re-indent whole test bodies. `heavy-test-budget.test.ts` fails if a literal of 10 s or more comes back in `lib` or `test`.
- The pre-push hook runs `pnpm test:prepush`. It raises the default test and hook timeouts to 30 s for tests that do not use the heavy-file budget.

Update, #757: `pnpm test:prepush` runs `pnpm test --changed=origin/main --passWithNoTests --testTimeout=30000 --hookTimeout=30000`. The hook now selects affected tests and succeeds if there are none. Neither the 30 s default nor the 120 s heavy-file budget changes. CI still runs the complete `pnpm test` command with Vitest's strict defaults and the existing heavy-file override, not `test:prepush`. `prepush-test-budget.test.ts` pins these distinctions. See [test-worker-budget.md](./test-worker-budget.md) for worker counts.

## Why

- The failing tests are CPU-bound and mostly synchronous (a TypeScript program or a docgen parse runs to completion on the thread), so Vitest cannot interrupt them: its timer only runs after the test returns and then rejects a result that is already correct. A larger budget gives up no hang detection for them; a tight one only discards good results.
- Per-test numbers keep failing: the Heading fixture went from 15 s to 30 s in #494 and failed again. Measured under load the slowdown was 4x median and up to 10x (1 s tests took 5 to 8 s, the 9 s Heading typecheck took 48 s). 120 s is more than ten times the slowest idle test.
- A global default raised in `vitest.config.ts` would also relax hang detection in CI for about 4,700 tests that never needed it. Only the hook runs on a machine that may be loaded, so only the hook relaxes the default.
- Not taken: sharing one TypeScript program or docgen parse (every test file runs in its own process, and the named failing tests parse once, so nothing is saved); fewer workers (the cap is already 2, the load comes from outside and a starved test is slow whatever the worker count, while one worker doubles the suite time); retries (they hide flakiness and the earlier worker-budget decision excluded them).

## Reproducing the load

Pin the run and N busy loops to the same two CPUs (any two of the machine), so the contention is controlled and the rest of the machine is untouched:

```sh
for i in $(seq 8); do taskset -c 14,15 timeout 900 bash -c 'while :; do :; done' & done
taskset -c 14,15 pnpm test notice-css sidebar-docgen tab-bar-docgen timeline-docgen Heading.test chip-group-docgen section-header-consumer
```

Before, with 8 busy loops on the old code: Heading (8.9 s idle, 30 s limit) took 48.9 s, the ChipGroup fixture typecheck (5.4 s, 30 s) 39.0 s, the SectionHeader fixture typecheck (5.0 s, 30 s) 32.8 s, TabBar docgen (1.0 s, 5 s) 5.3 s and Timeline docgen (1.1 s, 5 s) 5.1 s. The Panel typed-consumer test (2.7 s, 15 s) took 16.7 s, so that is six timeouts, of which the issue listed only three. Sidebar docgen (0.9 s) passed with 4,999 ms of 5,000, and Notice CSS (0.5 s) took 3.2 s.

After, with 16 busy loops (twice the contention): Heading took 48.4 s, the SectionHeader fixture 41.5 s, the ChipGroup fixture 37.3 s, Sidebar 8.0 s, TabBar 7.7 s, Timeline 7.5 s and Notice CSS 3.9 s, and all passed. Only the Panel typed-consumer test failed (28.1 s against its own 15 s literal, see Consequences). With 8 busy loops all 147 tests of those files passed. The full suite through `pnpm test:prepush` with 8 busy loops, at a load average above 60, had no timeout failure.

## Consequences

- A heavy test file that keeps its own literal timeout opts out of the budget. Outside `packages/ui/src/lib` and `packages/ui/src/test` nothing enforces this, so delete the literal; a typed-consumer test that keeps 15 s is the likeliest to fail again.
- The hook can pass a test that takes between 5 s and 30 s, and CI would then fail it at 5 s. CI stays the strict arbiter.
- The classification is a regular expression. A heavy test that uses none of those tools keeps the default until `isHeavyTestSource` learns the new one.

Risk: this changes the shared pre-push verification environment (`lefthook.yml`, `vitest.setup.ts`, a root script).
