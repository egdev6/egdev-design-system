# NowCard v0.6 — implementation evidence

## Authority and scope

[S3 / T13 and L18–L19](../../../../odd/tasks/pulso-parity.md#log), the [Wave 2 adoption](../../../proposals/website-vi/pulso-parity-wave-2.md#adoption-one-component-contract-at-a-time), [spec](spec.md) and [implementation plan](implementation-plan.md). No public props, parts, markers, runtime modules or stylesheets added.

## Test-first evidence

Focused command: `pnpm exec vitest run packages/ui/src/molecules/now-card packages/ui/src/molecules/project-card packages/ui/src/molecules/terminal-card packages/ui/src/molecules/community-card packages/ui/src/primitives/surface --maxWorkers=2 --no-cache --configLoader runner`.

- **RED (exit 1):** both densities lacked the scoped frame/hover adoption; the production CSS lacked the now-card-only transparent footer and separator (3 failures: 2 public, 1 CSS).
- **GREEN (exit 0):** 54/54 public tests and the NowCard production rule check pass. Both densities carry bounded rest/hover selection. The footer has one scoped transparent fill and a `--color-border-subtle` top line; the badge stays before the heading and the one supplied action keeps both its name and its sole tab stop.
- **PRESERVE:** original Surface frame and low footer utilities remain effective in Grafito; the new utilities do not match absent, unknown or descendant-only registers. Existing status presentation, StepMeter and date/action cases pass. Story: `PulsoGlass` compares a dark bounded scope and an uncertified peer.

The RED run had **12 failures and 216 passes**. The GREEN run and the post-format rerun both passed **228/228 across seven files**, including the **20 Surface tests** for the shared bounded, support, reduced-transparency and forced-color rules. `pnpm typecheck` exited 0; final `pnpm lint` exited 0 after correcting the initial formatting diagnostics.

## Parent integration and remaining proof

Update the existing [registry source](../../../../skills/_shared/prop-naming.json) usages of `packages/ui/src/molecules/now-card/types.ts`: stale `sha256:cb4f5e4ccf91666842b318fea264723dd64753a5e0bbef392c4f21c4ca49873a` → reviewed `sha256:f6ff28ce7952d7080d02d6828c25cf78e36cba9eee01009fd8995a633fdd725e`.

- `NowCard / NowCardProps` (5): `preset-dimensions`, `heading-title`, `heading-level`, `leading-status-badge`, `leading-status-presentation`.

- `scripts/catalog_data.py:89`: link v0.6 and distinguish the Grafito band from the transparent Pulso footer.
- `packages/ui/src/lib/storybook-docgen.test.ts:1970`: include `PulsoGlass` in the exact story list.
- `scripts/package-exports.test.mjs:8541`: keep the no-new-marker-rule guard, but distinguish a bare marker rule from the scoped scanned utility with `.eg-now-card` as its ancestor. Add the expected transparent foot and top-line declarations to the packed CSS coverage.
- `scripts/package-consumption.test.mjs:13697–13737`: the existing role values are token/attachment checks (not computed paint). Keep the density and Grafito pins; add scoped fallback, bounded hover and transparent footer checks rather than treating the old Pulso token values as the resolved paint.
- Regenerate the registry view, catalog and system artifacts from their canonical sources, without changing any convention approval or historical receipt. This change did not edit shared files.

The in-memory build tests the production CSS entry, not computed browser styles. Packed React 18/19, actual scene bounds/contrast and matching captures were not run. Visual conformity: **Not evaluated**.
