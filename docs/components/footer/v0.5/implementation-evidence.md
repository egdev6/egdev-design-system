# Footer v0.5 — implementation evidence

Base: `9adf02c` on the #608/#612 stack. ODD T8, S3–S5, L14 approved the recipe and token. Parent decision B authorized a synthetic fixture for functional checks; actual website copy, accent, loaded reference fonts, three-line fit, and VIS-01/02 remain for the owner's separately authorized Storybook gate. **Visual conformity: Not evaluated.** No screenshot or consumer code was added.

## RED → GREEN

| Row | Observed RED before the recipe/token | Observed GREEN |
| --- | --- | --- |
| FT5-01 | The source/native measure was absent. Both packed modes measured 1136px and two lines at the existing 64px step. | Both modes measured an 18ch cap (640.6875px) and three lines at 64px; the padded stage stayed 1136px and the root stayed in flow. |
| FT5-02 | Compiled preview and packed browser lacked the available-width constraint. | In Chrome at 320, 390, 860 and 861 CSS px, both wrapped and unwrapped fixtures (including longer text) fit without horizontal overflow. Root hairlines and full width held; grid changed from two to three tracks at 861. The token-absent fallback filled the stage at 390. |
| FT5-03 | Public paragraph composition passed, but the stage lacked the scoped recipe and opting in did not narrow the text. | One native paragraph directly in the stage; no injected wrapper, copy or heading. Identical unopted geometry and paint with or without the inert utility class. Unknown and nested-only opt-ins were also identical to app defaults. Non-stage and indirect Text remained uncapped under Pulso. |
| FT5-04 | Compiled/packed output lacked the scoped rule and token; the packed inventory was 34 rather than 35. | Exact root-qualified direct-child selector ships with the scoped token in native and Tailwind consumers on React 18.3.1 and 19.3.0. Chrome Tab focus and hit-testing worked at 390 CSS px; the native link retained its name, quiet ink, `aria-current`, and at least 44 CSS px in both dimensions. Docgen/Controls pipeline passed; live widget inspection is not claimed. |

Fixture: “We build tools that make room for better ideas.” (47 characters including spaces and punctuation), no manual breaks. Chrome 148.0.7778.167, 1440 × 900 CSS px, DPR 1; `document.fonts.ready` and Chrome's platform-font report confirmed **Liberation Sans**, the locally available fallback for `"Barlow Condensed", "Arial Narrow", sans-serif`, at 64px/800. This is not a measurement with the website's real fonts/copy. Narrow checks used a height of 844 CSS px; zoom and approved reference comparison were not evaluated.

### App preservation

Removing just the new declaration **in memory** from source and regenerated native CSS reproduced the #612 base bytes (SHA-256 `666edbde0a25c9a8d45ef710aad7bee94f703629fb863f8783fe189f59128380` and `a47600cdfb1c76be075858d57e8d49852d14501385824bc788d857d62b901243`, respectively). All 314 serialized default `tokens[]` facts matched `HEAD` byte-for-byte (`09ab008a8820168cce48a31d42cd377322dfbbcfa410e875a22b08fb50f89922`). The existing unscoped byte-baseline assertions also passed. Footer stage HTML gains one inert selector class in app documents; raw markup including that class is not claimed byte-identical. No changes to app paint, wrapping, typography, public props, or the Default, Wrapped and Grafito story arguments.

## Commands observed

| Command | Final exit and result |
| --- | --- |
| `pnpm exec vitest run packages/ui/src/organisms/footer/Footer.test.tsx --maxWorkers=2 --no-cache --configLoader runner` | 0; 51/51 (RED exit 1, 50/51) |
| `pnpm tokens` | 0; regenerated native CSS |
| `node --test packages/tokens/tests/pulso-typography.test.mjs packages/tokens/tests/token-contract.test.mjs` | 0; 30/30 (RED exit 1, 28/30) |
| `pnpm exec vitest run packages/ui/src/lib/storybook-docgen.test.ts packages/ui/src/lib/storybook-controls.test.ts packages/ui/src/lib/storybook-css.test.ts --maxWorkers=2 --no-cache --configLoader runner` | 0; 570/570 (RED exit 1, 569/570) |
| `pnpm test:tokens` | 0; 87/87 |
| `PYTHONDONTWRITEBYTECODE=1 python3 scripts/build_catalog.py` | 0; 127 rows |
| `pnpm props:docs`, `pnpm props:check`, `pnpm test:props` | 0 each; generated view current, 145/145 |
| `pnpm artifact --write`, `pnpm artifact --check` | 0 each; idempotent after build |
| `pnpm system:docs`, `pnpm system:check` | 0 each; current after build |
| `pnpm mcp:readme`, `pnpm test:mcp` | 0 each; examples regenerated, 21/21 |
| `pnpm test:artifact`, `pnpm test:system` | 0 each; 74/74 and 50/50 |
| `pnpm typecheck`, `pnpm lint`, `pnpm build`, `pnpm storybook-build` | 0 each |
| `pnpm test` | 0; 4797/4797 in 169 files |
| `pnpm test:package-exports` | 0; 160/160 |
| `pnpm test:package-consumption` | 0; 28/28, no offline flag (RED exit 1, 10/28) |

The first post-change export/consumer runs caught the legacy Text/Heading marker guard matching the exact approved selector; the guards now permit only that selector. The artifact inventory guard was updated from 34 to 35 scoped entries and still excludes the new measure from app defaults. The initial artifact test invocation timed out at 30 seconds; the final run completed with a longer tool timeout. The packed consumer still reports unrelated NowCard/ProjectCard key and ProgressBar HTML nesting warnings observed on the base. No app, consumer dependency, or legacy stylesheet was changed.
