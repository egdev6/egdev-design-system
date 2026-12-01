# CommunityCard v0.3 — implementation evidence (#397)

Scope: [approved contract](spec.md) and [implementation plan](implementation-plan.md), backlog T6/S4–S5 (L7 and L9). The local spec payload matches SHA-256 `5198fdb09c2f08e88e66f5ce808651495c4436389673ccd60ec8a9f275e53b7e`. The part adds no card paint or layout changes; #609 and website adoption remain separate.

## Test-first evidence

The public component suite failed as intended on the base (exit 1; 30 failed, 28 passed): the image part export was absent. After implementation all 58 passed. The typecheck went from missing public type/value (exit 2) to exit 0. The real metadata/Controls/CSS suite went from 6 missing-part failures and 565 passes (exit 1) to 571 passes. The built-package export suite went from 159 passes and 2 missing image exports (exit 1) to 161 passes after compilation.

| Row | Observed RED or preservation baseline | Observed GREEN and limits |
| --- | --- | --- |
| CCM-01 | Three public render cases failed at the missing export; typecheck also reported the missing props type. | Native `img` only, exact attributes, trailing slot with/without eyebrow through a fragment, no hoisting of an unwrapped part, no unsupported forwarding. |
| CCM-02 | The valid control fixture was absent in 23 invalid-input cases and the native-error case. | Invalid fields suppress only the image. The mark, band, heading, copy and action persist. A dispatched native error preserves the source and alternative. No browser request timing or layout stability measured. |
| CCM-03 | Named/decorative render and focus case failed at the missing part. | DOM roles/name linkage and user-event tabs confirm native alt semantics and a sole action tab stop. Browser accessibility tree and AT checks are pending. |
| CCM-04 | No rendered part for the recipe or emitted CSS checks. | The image owns auto dimensions, shrink, containment and the slot-relative width cap; shipped CSS emits those rules and the token caps. The fixed band, eyebrow clamp, Surface and action recipes are unchanged in the DOM. Measured fit/overlap and matched geometry are pending. |
| CCM-05 | Four raw-image, named/decorative-wordmark and no-mark cases passed on the base. | The same cases passed with composition order, article/heading semantics, layout merges and keyboard activation preserved. Shared rendering was not changed. |
| CCM-06 | Extraction, Controls and built-package export checks failed for the missing public part. | Four required scalar rows and zero owned-metadata diagnostics; packed React 18.3.1 and 19.3.0 strict types, SSR, JSDOM client and native CSS passed. Browser widgets require a separate story-host check. |
| CCM-07 | The square decorative diagnostic fixture failed at the missing part. | The fixture renders one decorative image in the original slot with the heading and action unchanged. No website markup, real artwork or owner verification is claimed. |

## Commands observed

| Command | Result |
| --- | --- |
| `pnpm exec vitest run packages/ui/src/molecules/community-card/CommunityCard.test.tsx --maxWorkers=2 --no-cache --configLoader runner` | Exit 0, 58/58 |
| `pnpm typecheck` | Exit 0 |
| `pnpm exec vitest run packages/ui/src/lib/storybook-docgen.test.ts packages/ui/src/lib/storybook-controls.test.ts packages/ui/src/lib/storybook-css.test.ts --maxWorkers=2 --no-cache --configLoader runner` | Exit 0, 571/571 |
| `pnpm props:docs` | Exit 0, regenerated the view from the three refreshed heading usage hashes |
| `pnpm props:check` | Exit 0, registry valid and current |
| `pnpm test:props` | Exit 0, 145/145 |
| `PYTHONDONTWRITEBYTECODE=1 python3 scripts/build_catalog.py` | Exit 0, 127 rows |
| `pnpm artifact --write` | Exit 0, regenerated JSON |
| `pnpm system:docs` | Exit 0, regenerated the reference |
| `pnpm artifact --check` | Exit 0, fresh after build |
| `pnpm system:check` | Exit 0, fresh after build |
| `pnpm test:artifact` | Exit 0, 73/73 |
| `pnpm test:system` | Exit 0, 48/48 |
| `pnpm lint` | Exit 0 |
| `pnpm test` | Exit 0, 168 files and 4829 tests |
| `pnpm build` | Exit 0, package declarations and production CSS emitted |
| `pnpm test:package-exports` | Exit 0, 161/161 |
| `pnpm test:package-consumption` | Exit 0, 14/14; both React versions, online fixture stores and caches in system temp |
| `pnpm storybook-build` | Exit 0; built Docs and all three added stories |
| `git diff --check` | Exit 0, no whitespace errors |
| `git status --short` | Exit 0; only task files and the pre-existing untracked backlog record, no generated outputs in the change |

The installed Storybook extraction/enhancer pipeline passed independently of the build. Rolldown module-directive/chunk-size warnings and unrelated React/jsdom diagnostics did not fail the checks. The naming test already verifies all three current source revisions; no naming entries, approvals, dependencies, tokens, assets or stylesheet were added.

## Owner handoff — pending

With separate browser/hosting permission, open `WithMarkImagePart`, `WithDecorativeMarkImagePart`, `MarkImageFit`, `WithImageMark`, `WithWordmarkMark`, `LongEyebrow` and `Widths`. Check the square, wide and tall fixtures at 390/767/768/1280 CSS px with a 16 px initial font. Compare fixed band/body/action positions across absent, delayed, loaded and failed images; check eyebrow clearance, image aspect ratio, keyboard target and accessibility tree. Check text and number widgets with the real part as the CSF component in an authorized scratch Storybook setup. Those checks were not run here.

Visual conformity: **Not evaluated**. VIS-01/02 have no adopted comparison assets. The website keeps its existing wordmark until the owner confirms rights, source and intrinsic dimensions for the black-backed square art and approves the separate deployment step. Owner Storybook disposition and PR remain pending.
