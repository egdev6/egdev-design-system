# SectionShell v0.2 implementation evidence (#621)

T6 / S4–S5. L7 approved the component contract; L9 approved the implementation plan and the new name. The [scoped naming receipt](prop-naming-approval.json) is separate from the v0.1 approvals and is not native review evidence.

## Acceptance

| Row | RED / preservation | GREEN |
| --- | --- | --- |
| SS2-01 | With the original built package, both viewport baselines passed. Explicit and invalid `height` values leaked to the native section. | Omitted, explicit `viewport` and invalid input produce the same layout without emitting `height`. The compact sibling does not change the first frame. At 390×700 and 1280×900 the original floor and 80px/25.6px top/bottom padding remain; long viewport content grows beyond the floor. |
| SS2-02 | The archive kept a 700px/900px minimum on the original build, and the emitted utilities lacked the `.pt-8` recipe. | The packed CSS retains legacy in `components` and emits the resets in `utilities`. Chromium measured a zero minimum and 25.6px ordinary padding on both edges. Short content fits its wrapper plus padding at both widths; long content grows in flow with no internal scroller. Wrapper measure and gutters match the viewport counterpart. |
| SS2-03 | Existing native naming, wrapping, register and tab-order checks passed. The content-mode width/register combinations did not get the sizing reset. | Both wraps and all five computed paints match across heights; Grafito changes to the opaque surface under reduced transparency. Named native sections retain host IDs and `data-zone`. With a fixed host bar, real Tab input reaches the link and buttons in order, and fragment navigation and focus keep the archive heading and control below the bar. |
| SS2-04 | The installed extractor did not publish `height`, and both packed React version fixtures rejected the two new positive type cases. Packed SSR leaked the attribute. | Real docgen and composed Controls retain the optional select, documented `viewport` default, no injected optional arg, protected/native rows and zero owned diagnostics. React 18.3.1 and 19.3.0 accept both literals and omission and reject arbitrary strings and numbers. Packed SSR, native CSS consumption, artifact anatomy and naming usage pass. |

**Approved deviation:** The parent accepted the extractor's presentation order `content`, `viewport` in the docgen and Controls listing. Its TypeScript union order is not the declaration order. Both values and the `viewport` runtime and documented defaults are unchanged. No Storybook configuration, manual `argTypes` or enhancer change was made.

## Worker verification

Branch `feat/621-section-shell-height`, base `fa2990dc74651845814fadae94c17991e1328bd5`, dirty implementation worktree. The browser used Chrome 148.0.7778.167, DPR 1, with default and emulated reduced transparency. No server or Tailwind compiler ran in that browser fixture. It used CSS read from the local `@egdev/tokens@0.7.0` and `@egdev/ui@0.13.0` tarballs; both stylesheets and the UI JS entry matched the build bytes. The consumer matrix packed the same local release set with isolated OS-temp stores and online installs. No release was published or version bumped.

| Command | Observed final result |
| --- | --- |
| `pnpm exec vitest run packages/ui/src/templates/section-shell/SectionShell.test.tsx packages/ui/src/lib/storybook-docgen.test.ts packages/ui/src/lib/storybook-controls.test.ts packages/ui/src/lib/storybook-css.test.ts --maxWorkers=2 --no-cache --configLoader runner` | Exit 0; 578/578. |
| `pnpm props:docs`, `pnpm props:check`, `pnpm test:props` | Exit 0 each; 146/146 registry tests. |
| `PYTHONDONTWRITEBYTECODE=1 python3 scripts/build_catalog.py` | Exit 0; 127 rows. |
| `pnpm artifact --write`, `pnpm system:docs`, `pnpm mcp:readme` | Exit 0 each; data, reference and MCP response digest regenerated. |
| `pnpm artifact --check`, `pnpm system:check` | Exit 0 each; artifact rechecked after the build. |
| `pnpm test:artifact`, `pnpm test:system`, `pnpm test:mcp` | Exit 0 each; 73/73, 48/48 and 20/20. |
| `pnpm typecheck`, `pnpm lint` | Exit 0 each. |
| `pnpm test` | Exit 0; 4,797/4,797. |
| `pnpm build`, `pnpm storybook-build` | Exit 0 each; Storybook indexed `templates-sectionshell--viewport-then-content`. |
| `pnpm test:package-exports` | Exit 0; 170/170, including both packed-CSS browser viewports. |
| `pnpm test:package-consumption` | Exit 0; 14/14 across both React versions. |
| `git diff --check` | Exit 0. |

The first post-build browser run reused the fragment from the narrow test in the wide test, shifting its first Tab stop. Giving each viewport a fresh page fixed the fixture; all focus assertions were retained.

## Pending owner verification

Compare `ViewportThenContent` with `Default`, `WithoutWrap`, `FiveRegisters` and `HostFixedBar` in Storybook. Check the actual height control and untouched first sibling. The composed Controls test does not establish what the browser widget looks like. VIS-01 still needs comparable approved Live references and capture conditions. Visual conformity: **Not evaluated**. Independent review of risk items 3 (public layout and registry) and 6 (shipped cascade and focus) remains parent-owned.
