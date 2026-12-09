# Default test worker budget

The original decision capped `pnpm test` at two workers with `--maxWorkers=2`. At the time, the pre-push hook still invoked `pnpm test`, and test assertions, timeouts, watch and coverage were unchanged.

Owner authorization, verbatim: **"Limitar pnpm test a 2 workers (Recomendado)"**. This separately authorizes runner-budget maintenance, verification and resuming the already-authorized ScrollReveal tracker integration; it does not grant extra retries or hook bypasses.

The original direct two-worker suite passed, while unrestricted pre-push extraction checks intermittently exceeded five seconds. Limiting concurrency aligns the standard command with the verified path; the full public command must pass before delivery, rather than assuming this observation proves the cause.

Risk: item 5 — the root test command also governs the shared pre-push verification environment. One independent verifier is required. The public command regression first failed on the missing worker argument; focused/full checks and independent verification results are recorded at delivery, not predicted here.

Update, #513: the pre-push hook moved to `pnpm test:prepush`, which raised only the default test and hook timeouts. See [test-timeout-budget.md](./test-timeout-budget.md).

Update, #757: the root Vitest config sets two workers locally and `100%` of the available workers when `CI` is set. The watch and coverage scripts also inherit the root config. The separate Storybook Chromium suite retains two workers to avoid competing with iframe story loads. `pnpm test` still runs the complete jsdom suite and leaves its timeout policy unchanged. `pnpm test:prepush` inherits the same worker policy and now selects tests affected by changes against `origin/main` instead of always running the complete suite.
