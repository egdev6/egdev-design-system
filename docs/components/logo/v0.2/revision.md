# Logo v0.2 revision: lighter wordmark path data

## Spec identity

- Issue: [egdev6/egdev-design-system#586](https://github.com/egdev6/egdev-design-system/issues/586), a request from the egdev website, which renders `Logo` in its TopBar and footer: a logo whose markup is small enough to render on every page, in more than one place, without dominating the document and the client bundle. Task notes: [odd/tasks/logo-weight-586.md](../../../../odd/tasks/logo-weight-586.md) (S1–S6).
- Owner choice (S1): keep the existing outline and only lower the precision and use relative commands. A new outline from Foundation and algorithmic simplification were not chosen.
- Scope: the wordmark `d` strings in `packages/ui/src/atoms/logo/logo-artwork.ts`, that file's header comment and `Logo.test.tsx`. This revises v0.1 D2 and LG-06 ([v0.1 notes](../v0.1/implementation.md)). No change to the mark, the public API, props, classes, stories, tokens, dependencies or stylesheets.

## Decisions revised

| v0.1 | v0.2 |
| --- | --- |
| D2 Wordmark: all eight paths of the V4 `egdev-logo-wordmark.svg`, "copied unchanged in file order". | The same eight paths in the same order, with the same kinds and inks. Their `d` strings are derived from the v0.1 copy by the rule below. The mark polygons stay the unchanged copy, and both viewBoxes (`0 0 638.45 612.37` and `0 0 653 258`) stay. |
| LG-06: the wordmark paths and their order match `logo-artwork.ts`. | The same assertions over the derived data, plus a pinned start, end, shape 7 and SHA-256, and per-path assertions that only relative commands follow the leading `M` and that every number has at most one decimal in its shortest text. |
| Notes: the inline wordmark adds about 100 kB (unminified) to `dist/index.js`. | It adds about 36 kB. See Weight. |

## Rule (S2)

Input: the eight v0.1 wordmark `d` strings. They hold only absolute `M`, `C`, `H`, `L`, `V` and `Z` commands with three or four decimals (no `S`, `Q`, `T`, `A`, relative commands or exponents). For each path, in file order:

1. Parse the numbers as exact decimals and resolve every point of every segment (end points and both Bézier control points) to its absolute position `P`. `H` and `V` keep the other coordinate of the current point.
2. Round each absolute coordinate to one decimal, half away from zero: `Q = round1(P)`. Rounding acts on absolute positions, never on an already-relative step.
3. Emit every point relative to the previous rounded point: the end of the previous segment, or the start of the subpath after `z`. As in SVG `c`, both control points are relative to the segment start. A relative value is the difference of two one-decimal numbers, so it is itself a one-decimal number, and a reader that adds the steps lands exactly on `Q`. Nothing accumulates along a path.
4. Commands: `M` stays `M` for the first subpath and becomes `m` for every later one (relative to the point the preceding `z` leaves the pen on). `L`, `H`, `V` and `C` become `l`, `h`, `v` and `c`, and `Z` becomes `z`. A line whose rounded target equals the current point is dropped. A curve is never dropped. No segment qualified: no line was dropped and no curve collapsed to a point.
5. Number text, shortest form: no trailing zero (`5`, not `5.0`), no `0` before the dot (`.5`, `-.5`) and `0` for zero. Consecutive segments with the same command share one letter, except `m` (an implicit repeat of `m` is a line). A command letter takes no separator. Two numbers take one space unless the second starts with `-`, or starts with `.` while the first already contains a dot (`1.4.5` reads as `1.4` and `.5`).
6. Untouched: polygon `points`, shape order, `kind`, `ink` and `viewBox`.

The transform ran once as a throwaway script outside the repository, in integer arithmetic only (no binary rounding ambiguity). It is not a repository script or dependency. The rule above is the reference: applying it to the v0.1 strings reproduces the v0.2 hash below.

Path 0 (the "egdev" name) has 2,717 segments in 165 subpaths: `M`×165, `C`×2,031, `H`×78, `L`×182, `V`×96 and `Z`×165. It keeps every one and writes them as one `M`, 164 `m`, 2,031 `c`, 78 `h`, 182 `l`, 96 `v` and 165 `z`. Repeated commands share a letter, so the text holds 246 `c`, 63 `h`, 147 `l` and 85 `v` letters.

### Provenance

Each list hash is SHA-256 over the strings in file order joined by a newline (UTF-8, no trailing newline). `Logo.test.tsx` pins the two list hashes of the current data.

| Data | SHA-256 |
| --- | --- |
| v0.1 wordmark `d` strings, eight paths (input) | `bed8f56476652d6f7a8209794a5948a34c782a9efe2fb9dd30ede7a760d094af` |
| v0.2 wordmark `d` strings, eight paths (output) | `412f2fca27217d78231cd20be0dd8784e70f211ca7120d35ff7f8a307b9fb293` |
| Mark `points` strings, seven polygons (v0.1 and v0.2, unchanged) | `e24c4ef108f66476b36428e91800eebfc9a05ff07f3db3ab439ab45c395522f8` |
| `logo-artwork.ts`, whole file, v0.1 | `c55852ddb10bad93f931640d9c9ed9438bc9a9e09f55081dd63405ab52c4281c` |
| `logo-artwork.ts`, whole file, v0.2 | `ef4e5c06e4e6d631755a154bbf3d65399e0ce73cb2716e49a7dc4957e218ad25` |

The Foundation source hashes recorded in v0.1 (`egdev-logo-wordmark.svg`, `egdev-mark.svg`) are unchanged and stay in the module header. The wordmark data is now derived from that copy.

### Transform checks

- A second tokenizer, written separately from the transform, re-read the emitted text and added up the relative steps. All 6,651 points (end points and control points of the eight paths) equal `round1(P)` exactly. The largest `|P − Q|` is 0.05 viewBox units per axis (a decimal tie rounded away from zero).
- Adding the emitted steps in single precision, as a renderer does, stays within 0.00063 viewBox units of `Q`.
- Chrome's own SVG engine reads the new strings: path 0 has a total length of 3,000.666 (v0.1) and 3,005.494 (v0.2), 0.16% longer because rounding adds jitter to the many sub-unit segments of the traced outline. The bounding boxes of the eight paths move by at most 0.08 viewBox units in position and size.

## Weight (S4)

`pnpm --filter @egdev/ui build` ran at the base commit `4350877` and again with this change. Rebuilding the base commit reproduced the existing `dist/index.js` byte for byte (SHA-256 `2735e423e9f255a0c94952daea2e86f5775359ca9ed8272f3252306e06a916e6`), so the build is deterministic. The markup is `renderToString` (React 19.3.0) of `Logo` imported from the built `dist/index.js`. gzip is Node zlib at level 9.

| Measure | v0.1 | v0.2 | Change |
| --- | ---: | ---: | ---: |
| Wordmark `d` data, eight strings | 102,740 B | 36,339 B | −66,401 B (−64.6%) |
| Path 0 `d` | 102,294 B | 36,036 B | −66,258 B |
| `<Logo variant="wordmark" />` markup | 103,314 B | 36,913 B | −66,401 B (−64.3%) |
| Same markup, gzip | 36,688 B | 10,799 B | −25,889 B |
| `<Logo variant="mark" />` markup | 1,077 B | 1,077 B | 0 |
| `packages/ui/dist/index.js` | 488,962 B | 422,561 B | −66,401 B (−13.6%) |
| Same file, gzip | 131,184 B | 105,286 B | −25,898 B (−19.7%) |
| `packages/ui/dist/styles.css` | 380.48 kB | 380.48 kB | identical file |

`dist/index.js` shrinks by exactly the data delta because the bundle holds each path once. Vite reports the gzip of `index.js` as 133.19 kB (v0.1) and 106.48 kB (v0.2) with its own method. A page that renders the wordmark more than once (TopBar and footer) repeats the markup saving each time.

## Visual parity (S3)

### Method

The real component markup (`renderToString` of the built bundle: v0.1 from the base commit, v0.2 from this change) is rendered in headless Google Chrome 148.0.7778.167 on Linux (`--headless=new --disable-gpu --force-device-scale-factor=1`, software raster, a fresh profile). The root height is set per size, the logo sits at the page origin and the viewport is 4 px larger than the logo on both axes. The PNG screenshots are decoded and compared per pixel on R, G and B. Two palettes:

- Inks: the shipped `tokens.css` and `styles.css` (`--logo-red` `#E91B35`, `--logo-red-shade` `#800C1D`, white name) over the canvas colour `#141518`.
- Worst case: every shape black on white, so channel values are the pure coverage difference.

"Max" is the largest per-channel difference in 0–255 units. "Mean (frame)" averages over every pixel of the frame and the three channels, and "Mean (ink px)" over the pixels that are not background in either render. "Differing" counts pixels where any channel differs, and "> 8" counts pixels where any channel differs by more than 8/255.

Two controls use the v0.1 markup: a repeat render in a separate browser launch (identical to the first, pixel for pixel, in all 16 palette and height combinations: 0 differing pixels), and a translation control, the same markup with the viewBox origin moved to (−0.05, −0.05). That moves the whole artwork 0.05 viewBox units right and down, which is the largest error any single point of the new data can have per axis (0.007 px at 36 px). The scratch harness is not part of the repository.

Sizes: 28, 32 and 36 px are the S3 sizes and 144 px is 4× the largest. At this commit's token scale the presets resolve to 22.4, 25.6 and 28.8 px (`h-7` is `--space-7`, `h-8` is `--space-8`, `h-9` is `--space-1` × 9 with `--space-1` = 3.2 px), not the 28, 32 and 36 px named in the `size` JSDoc and the v0.1 notes. This revision does not change that. The three resolved heights were measured too. 1032 px (4 px per viewBox unit) is a stress case outside the presets.

### Chrome raster, inks

| Height (px) | Frame (px) | Max | Mean (frame) | Mean (ink px) | Differing px | > 8 px | Translation control: max / > 8 px |
| ---: | --- | ---: | ---: | ---: | ---: | ---: | --- |
| 28 | 75×32 | 40 | 0.137 | 0.552 | 149 | 9 | 41 / 21 |
| 32 | 85×36 | 20 | 0.112 | 0.449 | 177 | 7 | 41 / 17 |
| 36 | 96×40 | 59 | 0.184 | 0.763 | 205 | 18 | 59 / 34 |
| 144 | 369×148 | 57 | 0.122 | 0.565 | 1,553 | 296 | 60 / 489 |
| 22.4 | 61×27 | 13 | 0.109 | 0.422 | 101 | 4 | 29 / 8 |
| 25.6 | 69×30 | 12 | 0.095 | 0.376 | 117 | 3 | 31 / 10 |
| 28.8 | 77×33 | 21 | 0.086 | 0.348 | 123 | 3 | 40 / 10 |
| 1032 | 2,616×1,036 | 116 | 0.096 | 0.465 | 17,387 | 11,573 | 235 / 18,378 |

### Chrome raster, worst case

| Height (px) | Frame (px) | Max | Mean (frame) | Mean (ink px) | Differing px | > 8 px | Translation control: max / > 8 px |
| ---: | --- | ---: | ---: | ---: | ---: | ---: | --- |
| 28 | 75×32 | 48 | 0.187 | 0.750 | 149 | 9 | 49 / 23 |
| 32 | 85×36 | 21 | 0.135 | 0.543 | 178 | 8 | 45 / 17 |
| 36 | 96×40 | 64 | 0.210 | 0.868 | 207 | 18 | 64 / 37 |
| 144 | 369×148 | 68 | 0.208 | 0.965 | 1,552 | 343 | 65 / 572 |
| 22.4 | 61×27 | 14 | 0.131 | 0.506 | 102 | 4 | 32 / 9 |
| 25.6 | 69×30 | 16 | 0.136 | 0.540 | 118 | 7 | 34 / 11 |
| 28.8 | 77×33 | 23 | 0.106 | 0.426 | 124 | 4 | 48 / 12 |
| 1032 | 2,616×1,036 | 126 | 0.134 | 0.653 | 16,877 | 12,236 | 255 / 18,884 |

The ink footprint at 28, 32, 36 and 144 px is 597, 760, 927 and 11,765 pixels.

### Exact-coverage comparison

To separate geometry from the rasterizer's own edge quantization, the worst-case palette was also rendered at 16× the size (8× at 144 px), box-filtered down to the final pixel grid and compared. Averaging that many samples approximates exact area coverage.

| Height (px) | Supersampling | Max | Mean | > 2 px | > 8 px | Translation control: max / > 8 px |
| ---: | ---: | ---: | ---: | ---: | ---: | --- |
| 28 | 16× | 2.9 | 0.075 | 11 | 0 | 4.2 / 0 |
| 32 | 16× | 3.7 | 0.092 | 27 | 0 | 4.9 / 0 |
| 36 | 16× | 3.7 | 0.088 | 23 | 0 | 5.4 / 0 |
| 144 | 8× | 10.3 | 0.093 | 928 | 30 | 16.4 / 902 |

### Reading

- A point moves at most 0.05 viewBox units per axis, and a curve stays within that of the original because each of its points is a weighted average of control points that each moved at most that much. At 28, 32, 36 and 144 px that is 0.005, 0.006, 0.007 and 0.028 px per axis. Where the two opposite edges of a thin feature both move, coverage changes by at most about 5/255 at 36 px and 20/255 at 144 px. The exact-coverage maxima (3.7 and 10.3) are inside that bound.
- In Chrome's own raster the largest differences are isolated edge pixels (up to 64/255 at 36 px and 68/255 at 144 px in the worst case). The translation control produces the same effect from moving identical geometry by 0.05 viewBox units (0.007 px at 36 px, 0.028 px at 144 px). Against the new data, the control has a higher mean (1.7 to 2.6 times), more differing pixels (1.2 to 1.7 times) and more pixels over 8 (1.5 to 3.3 times) in every one of the 16 rows. Its maximum is equal or higher in 15 of the 16 rows. The exception is the worst case at 144 px, where the new data reaches 68 and the control 65. The cause was not traced into Skia, and the control shows the effect without needing it.
- The shapes keep their structure: a visual check of a 3× crop of the 1032 px render shows only one-pixel edge fringes in the 8× amplified difference image.
- Verdict: at 28, 32, 36 and 144 px (and at the three resolved preset heights) the wordmark before and after differs by no more than antialiasing noise. At 1032 px the same bound is 0.2 px per axis (up to 116/255 with inks and 126/255 in the worst case in Chrome), so a consumer that sizes the Logo far beyond 4× the largest preset should check it.

Not evaluated: Firefox and Safari rasterization, GPU raster, device scale factors other than 1, and the website's own measurement (T3).

## Files

`logo-artwork.ts` carries the derived wordmark data and a header that states the derivation, the bound and both hashes. `Logo.test.tsx` updates the data-pinning test to the new start, end, shape 7 and hashes (mark polygons hashed as well), and adds the relative-commands and number-text assertions. The LG-02 and LG-06 rendering tests, the other tests, `types.ts`, `useLogo.ts`, `Logo.tsx` and the stories are unchanged.

## Downstream of the data

The `@egdev/system` artifact compiles the Logo source and embeds the rendered `mark` and `wordmark` SVGs. `packages/system/design-system.json` and the copyable SVG in `packages/system/system.md` therefore change whenever this data changes. They are regenerated with `node scripts/build-artifact.mjs --write` (`pnpm build` runs it through the `@egdev/system` build script) and `pnpm system:docs`. The drift fixture `scripts/fixtures/design-system-artifact/logo-drift.mjs` rewrites the first move `M381.632 89.944`, which no longer exists. It must target the new first move (`M381.6 89.9`). None of these files lives in the Logo folder.

## Size presets (#598)

The v0.1 notes and the `size` JSDoc promised 28, 32 and 36 px, but the presets `h-7`, `h-8` and `h-9` resolve on the
spacing scale (`--spacing` = `--space-1` = 3.2 px) to 22.4, 25.6 and 28.8 px. Owner decision, verbatim: "Los tamaños, a
lo más cercano". The presets are now `h-9`, `h-10` and `h-11`: 28.8, 32 and 35.2 px, the nearest heights the spacing scale
offers (28 and 36 px are not multiples of 3.2 px). `md` (the default) now matches its documented 32 px exactly. Every
consumer of `Logo` renders it about 25% taller than before; the width still follows the artwork ratio.

## Amendment (#553, 4 December 2026)

Logo keeps a visible keyboard focus indicator in forced colors ([#553](https://github.com/egdev6/egdev-design-system/issues/553)). When `href` is set the root is a native link whose ring is a box-shadow (`focus-visible:shadow-focus`), which `forced-colors: active` suppresses, and the link variant removes the outline (`focus-visible:outline-none`), so a focused Logo link drew nothing. Headless Chrome 148 with forced colors emulated resolved `box-shadow: none` and `outline-style: none` on the focused Logo link root, in both the Grafito and the Pulso registers, so nothing was drawn.

- **Change.** The `link: true` variant of `logoVariants` adds the four static utilities `forced-colors:focus-visible:outline-solid`, `forced-colors:focus-visible:outline-(length:--focus-width)`, `forced-colors:focus-visible:outline-offset-(--focus-offset)` and `forced-colors:focus-visible:outline-[color:Highlight]`, the set that Button, IconButton, Chip, Pagination and LiveBand already use. The image form is not focusable and gets none of them.
- **Cascade.** Each rule has the same specificity as the `focus-visible:outline-none` it stands in front of and is emitted after it in the utilities layer, so it wins. `outline-solid` must stay in the set: the width utility restates `outline-style` from `--tw-outline-style`, which an outline removal sets to `none`.
- **Normal mode is unchanged.** Every added rule sits inside `@media (forced-colors: active)`; the four rules were already in the production stylesheet (Chip, Pagination and LiveBand emit them), so for this component no rule is added. The ring, the outline removal and every other class stay as they were.
- **Scope.** No prop, default, export, registry convention, token, dependency or stylesheet changes.

Evidence: `packages/ui/src/atoms/logo/Logo.test.tsx` (`Logo forced-colors focus (#553)`): the public classes of the link root, the absence of the utilities on the image form, the absence of any normal-mode outline utility, and the compiled rules with their cascade over the outline removal. RED before the change: 1 of the 4 new tests failed (the public-class assertion failed, while the stylesheet assertions passed because the four compiled rules already existed); GREEN after it: all 24 tests of the file pass. A scratch real-browser comparison (Chrome 148, forced colors emulated over CDP, real keyboard focus; the real components rendered with the production stylesheet and tokens; the base is the previous commit) over 43 scenarios in Grafito and Pulso found every normal-mode state identical across up to 856 computed properties, focused and at rest, and in forced colors only outline properties changed, the focused link root resolved `solid`, 2px, offset 2px in the `Highlight` system color after the change. It is not a committed test. Real Windows High Contrast themes and visual conformity: **Not evaluated**.
