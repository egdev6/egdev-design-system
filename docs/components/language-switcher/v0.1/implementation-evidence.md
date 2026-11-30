# LanguageSwitcher v0.1 — implementation evidence (#391)

The [v0.1 text contract](spec.md) and [plan](implementation-plan.md) are covered by the owner decisions in [L7 and L9](../../../../odd/tasks/website-backlog-v2.md#log). The TopBar integration uses the #390 L10 focus amendment without changing TopBar or Dialog. No token values, dependencies, component stylesheet, product artwork or GitHub changes were needed.

## RED and GREEN

| Acceptance row | Observed RED | Observed GREEN or preservation |
| --- | --- | --- |
| LS-AC01 | The public component was missing. | Named group and ordered native anchors; visible names, exact `lang`/`href`, derived and explicit `hreflang`. |
| LS-AC02 | No valid pair rendered. | Exactly one host marker and a decorative check; handoff, absent artwork, zero/conflicting markers, invalid fields/counts and duplicate URLs/effective target tags. Changing only the marker preserves focus. |
| LS-AC03 | No native anchors. | Tab and Shift+Tab, Enter and click including on the current link; same-document navigation, uncancelled modifier/middle/context events and no local selection or storage changes in jsdom. |
| LS-AC04 | `TopBarEnd` had no language group. | DOM resize observer at 899/900/901px and packed client fixtures: one group inline or after and outside the open sheet nav, none in the closed compact state. The first destination gets initial focus, Tab reaches the pair in order, and Escape returns focus. |
| LS-AC05 | Three cases failed because the supplied native attributes were absent; no-metadata case already passed. | All four metadata cases pass for standalone, static and collapsible rows; omitted/root/other-row attributes, paint, item identity, cancellation and disclosure preserved. |
| LS-AC06 | The group recipe and compiled current cue were absent. | Well/inset, wrapping and width utilities, protected group props and layout merge; compiled CSS includes the coarse-pointer height, native current selector and distinct forced-colors focus underline. This does not measure rendered hit rectangles. |
| LS-AC07 | Public export and built inventory were missing; docgen had no switcher. | Public readonly pair and native prop boundaries, named exports, real docgen/registered Controls with zero diagnostics, shipped CSS, and both packed React versions. |

The focused NavList run went from 3 failed / 33 passed to 36 passed. The switcher and TopBar run went from 23 failed / 31 passed to 54 passed. Metadata/CSS RED had 3 failed / 570 passed (missing switcher export/current cue and localized NavList story); GREEN had 575 passed. The built export RED against the pre-change build had 3 failed / 158 passed (language attributes and switcher export/inventory absent); GREEN had 161 passed.

For risk item 3 (shared `NavListLink`), a one-off comparison loaded the public base build copied to a system-temp directory. Its NavList view/type/hook sourcemap contents matched HEAD `e76fe8d`. Normalized SSR and closed/open/reclosed client markup, click cancellation and original entry delivery for rows without metadata matched the working implementation (37 passing tests on that run). The temporary comparison was removed from the test file; the repeatable no-metadata case remains.

## Verification

| Command | Final observed result |
| --- | --- |
| `pnpm exec vitest run packages/ui/src/molecules/nav-list/NavList.test.tsx --maxWorkers=2 --no-cache --configLoader runner` | Exit 0; 36 tests passed. |
| `pnpm exec vitest run packages/ui/src/molecules/language-switcher/LanguageSwitcher.test.tsx packages/ui/src/organisms/top-bar/TopBar.test.tsx --maxWorkers=2 --no-cache --configLoader runner` | Exit 0; 54 tests passed. |
| `pnpm typecheck` | Exit 0. |
| `pnpm exec vitest run packages/ui/src/lib/nav-list-docgen.test.ts packages/ui/src/lib/storybook-docgen.test.ts packages/ui/src/lib/storybook-controls.test.ts packages/ui/src/lib/storybook-css.test.ts --maxWorkers=2 --no-cache --configLoader runner` | Exit 0; 575 tests passed. |
| `pnpm props:docs`, `pnpm props:check` | Exit 0 each; approved usage mappings and refreshed NavList source hashes. |
| `pnpm test:props` | Exit 0; 147 tests passed. |
| `PYTHONDONTWRITEBYTECODE=1 python3 scripts/build_catalog.py` | Exit 0; 128 catalog rows. |
| `pnpm artifact --write`, `pnpm system:docs`, `pnpm artifact --check`, `pnpm system:check` | Exit 0 each; generated files match their sources. |
| `pnpm test:artifact`, `pnpm test:system` | Exit 0 each; 74 and 48 tests passed respectively. |
| `pnpm lint`, `pnpm test`, `pnpm build` | Exit 0 each; 4,836 tests in 169 files. The UI built its JS, declarations and 381.13 kB compiled stylesheet. |
| `pnpm test:package-exports` | Exit 0; 161 tests, 316 reachable declarations. |
| `pnpm test:package-consumption` | Exit 0; 14 tests. React 18.3.1 and 19.3.0 each passed strict consumer types, entries, SSR, client and CSS, without a consumer Tailwind compiler for the native case. Vite emitted one native CSS asset (403,802 bytes) with 314 native token variables and one instance of each React package per build. Online install/store/cache stayed in a fresh OS-temp fixture for each major. |
| `pnpm storybook-build` | Exit 0; the static index contains Docs and all four LanguageSwitcher stories plus NavList `LocalizedDestinations`. |

## Owner verification pending

Use **Bilingual**, **DistinctLabelAndTargetLanguage**, **TextOnly**, **InTopBar** and NavList **LocalizedDestinations**. After separate authorization, check real Controls widgets, pronunciation with assistive technology, native link operations in a browser, and single placement and focus return at measured container widths. Compare both register surroundings and the portal scope. Measure ≥44 × 44 CSS-px targets at 320/390px with and without artwork and check narrow wrapping, RTL, zoom, focus, contrast, forced colors and reduced motion. The build and jsdom tests do not establish these facts.

VIS-01/02 have no adopted visual references or artwork. **Visual conformity: Not evaluated.** Owner Storybook acceptance and the PR remain separate from implementation and command verification.
