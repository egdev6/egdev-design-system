# #392 — Combined stylesheet implementation evidence

Base: `2f4d3ca719322205a690854409e9d95cbf637b0c`. This implements option C under the approvals
in [L7 and L9](../../../odd/tasks/website-backlog-v2.md#log). The browser check used installed
packages, not workspace source aliases. No versions, dependencies, token values or component
contracts changed. Scratch packing did not publish a release.

## Acceptance

| Row | RED or preservation baseline | GREEN |
| --- | --- | --- |
| 1 — Cascade | The old import order built and served successfully in Vite native, Vite Tailwind and Next Tailwind. The compact-visible assertion failed at 899 and 900 px, not 901 px. Fresh dual init still emitted the old pair. An early Next native probe ran before its stylesheets loaded; that probe was not counted as RED. | Combined passed at all three widths on Vite and pinned Next, in native and Tailwind mode. The old-order negative fixture still fails the compact-visible assertion in each mode. |
| 2 — Output and compatibility | The focused Vitest run failed only the export contract (72 passed, 1 failed); the artifact suite failed only the missing combined export (160 passed, 1 failed). The UI-only native browser fixture passed at all widths. | One ordered utility stream and one base `.hidden`; both query forms, canonical layers, legacy components and StatusDot keyframes are present without tokens, preflight or the story-only width utility. UI-only and split consumers still build and the split CSS is byte-identical to base. The React 18.3.1/19.3.0 tarball fixtures also build combined in both CSS modes. |
| 3 — CLI | The focused CLI run returned 1 (84 passed, 7 failed, including the parent of failed subtests): dual init chose split, doctor rejected combined or missed a mix, and add-effects wrote split CSS or gave split instructions. The legacy init, add and doctor fixtures passed. | The same focused suite passed 91/91. Capable dual init selects combined without mixing or rewriting a prewired layout. Add-effects leaves CSS and module bytes unchanged, names the manual switch in text, and plans no CSS write in dry-run JSON. Doctor accepts a complete split pair or combined with tokens, rejects a mix with DS030, and preserves DS031. An added regression verified that explicit `--css-entry` does not add combined over a split pair already loaded by the detected entry. |
| 4 — Delivery | The release suite built and packed successfully, then failed the missing export and the executable guide's split import list (23 passed, 3 failed including the parent subtest). Both guide CSS artifacts existed before the import assertion failed. | The guide ran verbatim in both modes; the new packed asset appears exactly once. The packed CLI bootstrap, real installs, doctor, served production assets and ordinary upgrade passed. The browser results below distinguish build success from cascade correctness. |

The unaffected CLI differential used a scratch copy of the base CLI and the same fixture inputs
for both revisions. All 10 comparisons matched stdout, stderr, exit code and file effects: UI-only
init against a capable release; old-release dual init and add-effects (CSS and module); plain
upgrade to a capable set; valid split doctor in both orders; DS030 and DS031 errors; and status.
The existing refusal/rollback tests also passed in the full CLI suite.

## Packed browser readings

Chrome `148.0.7778.167` on Linux, headless with SwiftShader, 1280 px viewport, DPR 1, computed
dark color scheme and reduced motion off. The fixture changed the header width and measured the
actual inline-size query container. It used native Tab key events starting from the brand link.
Next `16.4.5` / React `19.3.0` used `pnpm exec next build` and `pnpm exec next start --hostname
127.0.0.1 --port "$port"` in separate mode fixtures; the served HTML referenced production
`/_next/static/` assets (Vite preview served `/assets/`).

| Bundler and mode | Measured query widths | Legacy: compact / desktop | Combined: compact / desktop |
| --- | --- | --- | --- |
| Vite 8.3.4 native | 899 / 900 / 901 | hidden/hidden, hidden/hidden, hidden/visible | visible/hidden, visible/hidden, hidden/visible |
| Vite 8.3.4 Tailwind | 899 / 900 / 901 | hidden/hidden, hidden/hidden, hidden/visible | visible/hidden, visible/hidden, hidden/visible |
| Next 16.4.5 native | 899 / 900 / 901 | hidden/hidden, hidden/hidden, hidden/visible | visible/hidden, visible/hidden, hidden/visible |
| Next 16.4.5 Tailwind | 899 / 900 / 901 | hidden/hidden, hidden/hidden, hidden/visible | visible/hidden, visible/hidden, hidden/visible |

The CSS entries used `@egdev/tokens/tokens.css` in native mode and `tailwindcss` followed by
`@egdev/tokens/theme.css` in Tailwind mode. After tokens, the negative entry imported
`@egdev/ui/styles.css` then `@egdev/effects/styles.css`; the positive entry imported only
`@egdev/effects/combined.css`. The UI-only control imported `@egdev/ui/styles.css` after native tokens.

At 899/900, both combined slots computed `display: block`: search was 152.61 × 38.39 CSS px and
menu was 156.16 × 38.39 px. Tab visited Compact search → Open navigation → After header. With
the legacy order both slots and controls measured 0 × 0, and the first Tab went straight to
After header. At 901, both entries hid the compact controls and Tab visited Desktop destination
→ After header. In all setups the utility reset kept the header's computed container name `none`
over the legacy component rule.

For both split and combined, the real `Isotipo3D` canvas displayed at 180 × 180 px. Induced WebGL
context loss hid it and exposed its 180 × 180 SVG. CDP `forced-colors: active` kept that fallback
visible, hid the `AmbientBackground` canvas through its existing forced-colors rule, and left the
wide navigation reachable by Tab. These are layout and behavior readings, not visual approval.

## Verification

| Command | Result |
| --- | --- |
| `pnpm exec vitest run packages/effects/src/package-contract.test.ts packages/effects/src/atoms/isotipo3d/Isotipo3D.test.tsx packages/ui/src/organisms/top-bar/TopBar.test.tsx --maxWorkers=2 --no-cache --configLoader runner` | 0; 73 passed |
| `node --test packages/cli/tests/init.test.mjs packages/cli/tests/upgrade-add.test.mjs packages/cli/tests/doctor.test.mjs` | 0; 91 passed |
| `pnpm build` | 0 |
| `pnpm test:package-exports` | 0; 161 passed |
| `pnpm test:cli` | 0; 295 passed |
| `pnpm test:package-release` | 0; 26 passed |
| `EGDEV_CONSUMER_OFFLINE=1 pnpm test:package-consumption` | 0; 14 passed, after seeding the scratch store with the pinned React and type dependencies |
| `pnpm test:cli:consumer` | 0; 6 passed, none skipped |
| `pnpm release:pack --out-dir "$scratch/release"` | 0; 6 members; `release.json` records the base SHA with `dirty: true` |
| `PYTHONDONTWRITEBYTECODE=1 python3 scripts/build_catalog.py` | 0; 127 rows; only the TopBar note changed |
| `pnpm artifact --check` | 0; no component artifact changes |
| `pnpm typecheck` | 0 |
| `pnpm lint` | 0 |
| `pnpm test` | 0; 4792 passed in 168 files |
| `pnpm storybook-build` | 0; static index includes TopBar Composed Controls and Compact, and Isotipo3D Hero and Paused |

The pack checks verified SHA-256 for all six archives, internal tarball overrides, install
containment, exact peers and no workspace links. The effects archive from the scratch pack had
SHA-256 `b17f88585a7a1ac03292ded14ca851f7dbaf5cc6ad0959ea08db48ea999888ce`. Its single
`dist/combined.css` was 383,477 bytes, SHA-256
`bdd99dd460a87d0322d71c51bcea7b55eb519424253da85b06e045b5c3170d5d`.

**Delivery gates:** Risk items 3 (CLI), 5 (packing) and 6 (browser cascade) have focused worker
evidence. The owner Storybook walkthrough and independent packed-release verification remain
separate gates before delivery. No captures were taken or adopted. Visual conformity: **Not evaluated**.
