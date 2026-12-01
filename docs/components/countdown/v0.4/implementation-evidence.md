# Countdown v0.4 implementation evidence (#622)

The [v0.4 contract](spec.md) and [implementation plan](implementation-plan.md) match the approvals in
[website backlog v2, L7 and L9](../../../../odd/tasks/website-backlog-v2.md#log), T6/S4–S5. The approved spec payload
hash is `f97cbb4a4c9f5030a1cfa6f15a2d6fd2d1d2ed49e51480a36f0dc4428f81c825`.

## Acceptance results

| ID | RED against the base | GREEN against the candidate |
| --- | --- | --- |
| CD4-01 | A non-element string became an `actions` DOM attribute on both the expired and unavailable roots; omitted and null matched. | Null and non-elements match omitted on client and server, including the expired blank-date fallback and the unavailable tree. Against the built base, eight no-slot SSR/client renders and all 31 matched shipped CSS rules are byte-identical (default, small canvas, invalid and protected native props). |
| CD4-02 | No named Button in either localized or blank-date case. | One action-first row and exactly one owned `time` with the original ISO `dateTime`; blank text still falls back to that ISO string. Chrome lays the action and date at opposite edges at 620 px and wraps action-first at 160 px, with two text lines for the normal date and five for the long date, without clipping. |
| CD4-03 | No action in valid or invalid SSR output. | Server never samples the clock. Valid and invalid delayed hydration retain the action and focus without a recoverable error. Ticks, expiry and valid→invalid→valid keep action identity; the date ID is stable when present and absent from descriptions when invalid. Expiration notifies once per valid episode. Packed React 18 and 19 also retain the hydrated action. |
| CD4-04 | No named Button or Link outside the timer. | Native props and placement stay on the neutral outer shell; the inner timer is still named, described and quiet. Button and Link each add one Tab stop with native keyboard activation. Chrome observes a focus-visible ring and trusted Enter activation; text contrast is 5.31:1 for the date on flood and 21:1 for the dark Button. |
| CD4-05 | The prop is missing from real docgen and Controls. | Eleven owned rows; `actions` is optional, has no fixed default and is documented without a widget. The installed pipeline has no owned-metadata diagnostics. Public packed types accept omission, null and one element and reject non-elements. Static CSS ships for React 18.3.1 and 19.3.0 without an app Tailwind compiler. |

The base no-slot markup and CSS matched SHA-256 `86773e86fd7fc9447c144f018b8669032f2dc2478f5dfae25438c85c3c037c95`
and `2e4c267ee3f1b8a8e7be27294e7f6135965e8c270d45402de71f0f6b40aab3d4`, respectively, after rebuilding.
The native fixture used Chrome 148.0.7778.167 headless, reduced motion, shipped token and UI CSS, and an isolated
profile. It checks function and geometry, not conformity with an approved visual reference.

## Verification

All commands below succeeded (exit 0) on the candidate:

- `pnpm exec vitest run packages/ui/src/atoms/countdown/Countdown.test.tsx packages/ui/src/lib/storybook-docgen.test.ts packages/ui/src/lib/storybook-controls.test.ts packages/ui/src/lib/storybook-css.test.ts --maxWorkers=2 --no-cache --configLoader runner`: 619 passed after RED (608 passed, 11 intended failures) and the core-only run (618 passed, only the not-yet-added story failed).
- `pnpm props:docs`, `pnpm props:check`, `pnpm test:props`: regenerated/checked, 146 passed. One `trailing-actions` usage was added and all ten prior Countdown source revisions refreshed without changing the approval or aliases.
- `PYTHONDONTWRITEBYTECODE=1 python3 scripts/build_catalog.py`: 127 rows; Countdown stays an atom.
- `pnpm artifact --write`, `pnpm system:docs`, `pnpm mcp:readme`, `pnpm artifact --check` (also after build), `pnpm system:check`. The artifact is 619,756 bytes (+709), below the 768 KiB budget. Decoding shared recipe indices leaves only Countdown and its naming usage changed semantically. The system reference adds 514 bytes; the MCP change refreshes the reference digest.
- `pnpm test:artifact`: 73 passed; `pnpm test:system`: 48 passed; `pnpm test:mcp`: 20 passed.
- `pnpm typecheck`, `pnpm lint`, `pnpm test` (4,801 passed), `pnpm build`.
- `pnpm test:package-exports`: 160 passed. `pnpm test:package-consumption` (online, isolated temporary stores): 16 passed including the Chrome check for each React version.
- `pnpm storybook-build`: built `Atoms/Countdown`, including `WithFooterAction` and the four comparison stories. The extracted Controls option order is `sm`, `md` for size and `canvas`, `inherit` for tone. This is cosmetic; `.storybook/main.ts` was not changed.

## Delivery gates

Public timer semantics and compatibility (risk item 3) and hydration/timing/browser layout (item 6) need independent
verification before delivery. Owner Storybook verification is pending, including the rendered Docs row and wide/narrow
comparison. VIS-01 is pending separate capture approval; visual conformity is **Not evaluated**. No spec snapshot, token
value, stylesheet, dependency, version, consumer or remote state changed.
