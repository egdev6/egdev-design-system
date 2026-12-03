# LiveBand v0.3 — implementation evidence

[S4/T6b](../../../../odd/tasks/pulso-parity.md#tasks) implements the [scoped archive layout](spec.md). The previous body remains caller-owned and is not cloned or wrapped. `PulsoArchive` shows the title and date without a padded child wrapper; `WithRecordingPreview` retains the Grafito card example.

| Criterion | Observed evidence |
| --- | --- |
| LV3-01 | Public VOD assertions retain the native link and focus candidates. The compiled document selector resets background color, background image, border width and non-focus shadow. |
| LV3-02 | The thumbnail and play share a private `surfaceVariants` wrapper. Production CSS emits the Pulso box and red rim and the default `display: contents`. |
| LV3-03 | Public child order and invalid-thumbnail fallback pass. The compiled scoped margin is `calc(var(--space-1) * 3.5)`; the approved Pulso step is 4px. |
| LV3-04 | Original unscoped anchor paint and focus, media-grid and play layout assertions pass, as do the pinned unscoped Surface declarations in production CSS. The added wrapper generates no Grafito box. |

**RED:** `pnpm exec vitest run packages/ui/src/organisms/live-band --maxWorkers=2 --no-cache --configLoader runner` exited 1: 6 failed, 28 passed after correcting the CSS test's handling of emitted selector serialization. The public root resets, media frame and body gap were missing; production CSS lacked the root and gap rules. Grafito preservation already passed.

**GREEN:** The same focused command exited 0: 34 passed across two files. `pnpm typecheck` and `pnpm lint` exited 0; plain `pnpm test` exited 0 with 5,098 tests across 174 files in the combined T6 worktree. No shared Storybook CSS test change was needed.

**Pending registry integration:** `pnpm props:check` exited 1 with `Stale evidence revision: packages/ui/src/templates/web-template/types.ts` and stopped at that first mismatch. Both LiveBand usage records (`recording-thumbnail` and `recording-duration-text`) also still point at the v0.2 source bytes. The parent owns both source refreshes and regeneration; no convention, prop or approval changed.

**Visual conformity: Not evaluated.** The compiled CSS was checked without a browser. Matched captures, computed geometry and focus visibility, and packed-consumer verification were not run.
