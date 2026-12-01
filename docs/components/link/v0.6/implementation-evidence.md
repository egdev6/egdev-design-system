# Link v0.6 implementation evidence — #607

The Link v0.6 motion-only legacy exception and the bounded implementation plan were approved in
[Website backlog v2, L7 and L9](../../../../odd/tasks/website-backlog-v2.md#log) (T6 / S4–S5).
The payload bytes match the wave draft `743818a`, the approved snapshot `cc4477d` and the
recorded SHA-256 `4c169f18ca8e0be0151ec37dbbd664056bf5c31163be728b8dabfd0f9569ea12`.
The approved spec and plan are unchanged.

## Test-first evidence

- **LK6-01:** Before changing the CSS, `pnpm test:package-exports` exited 1 (160/161 passed) on the
  missing guard, and `pnpm test:package-consumption` exited 1 on the packed and emitted CSS checks
  for both React versions. The packed browser check exited 1 with 54 displacements: both positions
  moved during normal-motion entry, settled hover and exit, with `matrix(1, 0, 0, 1, 2, -2)` at
  settled hover. Forced `.is-hover` moved them `(2, −2)` px in both motion preferences. On the
  candidate there were no displacements. For example, the start SVG and wrapper retained
  `(18.594, 11.188, 16, 16)` px relative to the root, with `transform` and `translate` both `none`
  throughout hover. Its root stayed `(8, 29, 210.094, 38.391)` px.
- **LK6-02 (preservation):** The new start/end Link composition, keyboard and disabled/loading unit
  checks passed before the guard and after it (83/83 focused tests). Packed SSR and client/ref
  checks passed on both sides. In the browser, Tab/Shift+Tab traversed one stop per example, Enter
  and click dispatched activation, and Space did not. Native and Slot Link fixtures navigated to
  their local destinations. External examples checked the new-tab attributes and notice and
  canceled navigation after observing activation, to keep the browser inside the fixture.
- **LK6-03 (preservation):** In one browser comparison of base `4dee97b` and candidate packs, default
  and quiet Link kept their `(3.2, 0)` px normal-motion arrow nudge and removed their text underline
  on hover without changing ink. A separate Link-owned arrow on the composed root also kept its
  nudge. Those arrows stayed still with reduced motion. The plain legacy Link retained `(2, −2)` px
  for real hover in normal motion and forced `.is-hover` in both preferences; reduced-motion real
  hover stayed still. Root paint, border, ink, dimensions, focus ring, press feedback and slot/glyph
  dimensions matched base. Packed UI CSS was byte-identical outside the approved selector pair.

## Verification

The disposable native consumer used six-package release-set tarballs and installed React 18.3.1
and 19.3.0. It imported the shipped split tokens and UI CSS with no Tailwind compiler. The temporary
Chrome 148.0.7778.167 runner used a 1280×800 viewport, DPR 1, fine pointer, the shipped default theme
and no added font assets. It sampled three rendered frames after each pointer entry and exit,
settled states, forced hover, keyboard focus and pointer press. `node "$SCRATCH/verify-hover.mjs" base`
exited 1 on LK6-01; `node "$SCRATCH/verify-hover.mjs" compare` exited 0 on all rows.

| Candidate command | Observed exit and result |
| --- | --- |
| `pnpm exec vitest run packages/ui/src/atoms/button/Button.test.tsx packages/ui/src/atoms/link/Link.test.tsx --maxWorkers=2 --no-cache --configLoader runner` | 0 — 83 tests |
| `pnpm build` | 0 — split UI styles rebuilt |
| `pnpm test:package-exports` | 0 — 161 tests |
| `pnpm test:package-consumption` | 0 — 14 checks, both React versions; offline flag unset |
| `PYTHONDONTWRITEBYTECODE=1 python3 scripts/build_catalog.py` | 0 — 127 rows |
| `pnpm artifact --check` | 0 — system artifact unchanged |
| `pnpm typecheck` / `pnpm lint` | 0 / 0 |
| `pnpm test` | 0 — 4,796 tests in 168 files |
| `pnpm storybook-build` | 0 — static Storybook built |

**Owner gate pending:** Walk `Atoms/Button` → `ExternalButtonLink`, `AsChildLink`, `WithIcon` and
`Atoms/Link` → `External`, `WithoutArrow`, `Quiet` before PR. VIS-01 and VIS-02 have no adopted
captures. Visual conformity: **Not evaluated**. Size and hover ink remain outside this fix.
