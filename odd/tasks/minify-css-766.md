# #766: Minify shipped CSS without changing computed values

Second attempt. Read `gh issue view 766 --comments` (first attempt findings). Plans go in the commit.

## Specs

- S1 (#766): "Identify the 39 changed values ... Pick a minifier configuration that keeps every computed value ... Ship minified `styles.css` (or an additive `styles.min.css`) once the computed-value probe reports zero differences, and record the size change in the changelog and `release.json`." Acceptance: "The computed-value probe reports 0 differences over the full sample, and the shipped CSS is measurably smaller."
- S2 (harness first): a stable computed-style probe in Chromium (existing Playwright 1.63 + cached browser): freeze animations and transitions, force reduced motion, no hover/focus states, fonts loaded, fixed viewport, deterministic fixture. The byte-identical control MUST report 0 differences on repeated runs before any candidate is judged.
- S3 (classification): for every difference a candidate produces, classify it as (a) equivalent by CSS spec (e.g. `background-position` 0% vs 0px, equivalent color serializations) or (b) a real rendering change; report both, with the source declaration and the transform responsible. Measure raw, gzip and brotli sizes of each candidate.
- S4: no new dependencies; do not ship anything that produces a class-(b) difference. Whether class-(a) differences are acceptable is an owner decision: report, do not decide.

## Tasks

- T1 — S1–S4 harness, candidates, classification, shipped output and regression gate — done

### T1 results

Chromium 153.0.8010.12 (Playwright 1.63) built a fixture for each of the 3,183 distinct style selectors at two fixed viewport sizes (1280×900 and 390×600), DPR 1. Fresh documents isolated Grafito, Pulso, and bounded Pulso root attributes. Each comparison sampled 6,668 elements and pseudo-element queries and compared 5,625,744 computed values, including enumerated custom properties. No selector lacked a fixture; 387 selectors per viewport could only match their structural shape at rest because they require hover, active, or focus. This is not a test of every media/supports condition, live state, or browser engine.

The first attempt's issue comment reported 1–317 differences with identical CSS. The shipped `.animate-spin` reproduces the time dependency: the same CSS computes `matrix(1, 0, 0, 1, 0, 0)` at 0 ms and `matrix(0, 1, -1, 0, 0, 0)` at 250 ms. The probe disables animations and transitions and makes the caret transparent in a first-priority layer, forces reduced motion, verifies no pointer/focus state or running animation, and waits for `document.fonts.ready`. The three fresh byte-identical comparisons returned **0, 0, 0** before any candidate was evaluated.

| Variant | Raw bytes | Gzip-9 bytes | Brotli-11 bytes | Differences (equivalent / rendering) |
| --- | ---: | ---: | ---: | ---: |
| Unminified `styles.css` (identity control) | 544,888 | 59,456 | 44,837 | 0 / 0 on all three runs |
| A — shipped, structural whitespace only | 478,928 | 56,868 | 43,790 | 0 / 0 |
| B — Vite 8.3.4's Lightning CSS 1.33.0 pass (default targets) | 467,898 | 56,883 | 44,269 | 180 / 10 |
| C — same pass, Chrome 153 target and every feature bit excluded (`0x1fffff`) | 453,870 | 55,990 | 43,639 | 180 / 10 |

A removes only structural whitespace through PostCSS; it preserves comments, raw strings, and declaration values. Esbuild with only `minifyWhitespace` enabled still rewrites `--tokens:  a  b  ` to `--tokens: a b ` and changes `'a  b'` to `"a  b"` in a `content` declaration. Lightning CSS has no whitespace-only switch. B uses Vite's normal in-memory minification path with Chrome 111, Edge 111, Firefox 114, Safari 16.4 and iOS 16.4 targets. Neither Lightning pass writes build output.

### Difference classification

B and C produced the same 190 differences each (95 before repeating the samples at the second viewport), with no unclassified rows. `node scripts/css-minify-probe.mjs --candidates` repeats that in-memory investigation and reports each selector, viewport, pseudo-element, before/after value, unminified declaration, emitted declaration, and transform. Counts below are per Lightning candidate.

| Class / rows | Source declaration(s) | Transform and effect |
| --- | --- | --- |
| (a) 172 | `background: transparent` or `background: none` at lines 44, 90, 160, 2089, 2140, 2250, 3600, 3707, 3849, 3948, 4056, 4114, 4345, 4412, 4428, 4802, 4833, 4936, 5137, 5206, 5539, 5770 | Lightning shortens the shorthand to `background: 0 0`. Its [position](https://www.w3.org/TR/css-backgrounds-3/#background-position) goes from `0% 0%` to `0px 0px`, the same used offset. |
| (a) 8 | `--tw-content: ''` at lines 9395, 9497, 9924 and 10157 | Quote normalization gives `--tw-content: ""`, the same [empty CSS string](https://www.w3.org/TR/css-values-4/#strings). |
| (b) 10 | `--tw-shadow` RGBA fallbacks in `.shadow-btn-primary`, `.shadow-edge`, `.shadow-edge-strong`, `.shadow-glow-hot` and `.shadow-well` at lines 8689, 8693, 8697, 8701 and 8709 | Hex shortening rounds the [alpha](https://www.w3.org/TR/css-color-4/#hex-notation) to a multiple of 1/255, e.g. `rgba(255,255,255,0.07)` → `#ffffff12` changes 0.07 to 18/255. These are unequal paint inputs, not equivalent color notation. Chromium quantizes the example to the same alpha and the probe did not observe a `box-shadow` value change; equivalence is not guaranteed by the CSS definition. |

With built tokens and Playwright's cached Chromium:

```sh
pnpm build
node scripts/css-minify-probe.mjs
node --test scripts/css-minify-probe.test.mjs
```

The gate checks three byte-identical comparisons against the in-memory unminified build, then compares it against the actual exported `packages/ui/dist/styles.css`. It asserts that the shipped file is smaller, preserves raw declaration text, and produces zero computed-value differences. `--check identity`, `--check whitespace` (the standalone candidate), and `--check shipped` are available separately. Neither build nor gate runs Lightning CSS; `--candidates` is only for the historical comparison.

A ships in place under the unchanged `@egdev/ui/styles.css` export per L2. It saves 65,960 raw bytes (12.11%), 2,588 gzip bytes (4.35%) and 1,047 Brotli bytes (2.34%). `packages/ui/CHANGELOG.md` records the size change; the release packer derives `release.json`'s `distBytes` and `tarballBytes` from the built files and packed archive, so the next pack reflects the smaller stylesheet without a manifest change.

## Log

- L1: Owner 2026-12-09: "vamos con la 766"
- L2: Owner 2026-12-09: "Publicar A (recomendado)"
