# Closing v0.4 — implementation evidence

**Scope:** [#737](https://github.com/egdev6/egdev-design-system/issues/737), [T1 / S1–S2](../../../../odd/tasks/closing-show-737.md#specs), and the [L1 owner request](../../../../odd/tasks/closing-show-737.md#log); [spec](spec.md) and [plan](implementation-plan.md).

## Render and CSS checks

- **RED:** `pnpm exec vitest run packages/ui/src/organisms/closing --maxWorkers=2 --no-cache --configLoader runner` exited 1: 39 passed and 1 failed. The only failure was the #737 show wrapper assertion; it received `mt-5 mb-7` without the scoped cap.
- **GREEN / PRESERVE:** Same command exited 0, **40/40** across two files. The explicit and omitted `hero` recipes match and have no cap class. The markup comparison permits only the known variant classes; heading identity, ID, and the existing accent behavior remain covered.
- `pnpm typecheck` and `pnpm lint` exited 0.

## Wide sizing

Chrome for Testing 159.0.8154.6 loaded Closing SSR markup with independently compiled production token and UI CSS, without a Tailwind compiler in the fixture. The split grid used a 1120px usable host (1200px content max minus two 40px gutters), matching the columns in #737. Production CSS emitted the Pulso-root/direct-child selector with only the token-backed `font-size` declaration. For the uncapped control, the probe removed that class. Grafito `show` matched the control, and explicit/default Pulso `hero` both matched the original hero token.

| Viewport (CSS px) | Pulso `show` without cap | With cap | Copy column |
| ---: | ---: | ---: | ---: |
| 1300 | 106.60px | 96px | 593.33px |
| 1440 | 118.08px | 96px | 590.22px |
| 1600 | 131.20px | 96px | 586.66px |
| 1920 | 132.00px | 96px | 586.66px |

For `¿CONSTRUIMOS`, the largest word-width-to-font-size ratio from #737's Chrome readings is `653 / 118`. At 96px this projects to 531.25px. The Pulso gap is at most 64px, so the copy track is at least `(1120 − 64) × 1.25 / 2.25` ≈ 586.67px throughout the range. The reported word therefore fits with about 55px of spare width at the narrowest measured column. This is a fit calculation using the consumer's font metrics, not a local measurement of the website's loaded font. The temporary fixture, browser profile, and caches were removed.

**Visual conformity: Not evaluated.** No live-site, approved-reference, or packed-consumer comparison was run.

## Parent integration

- Extend the existing Hero cap specificity/emission assertion in `packages/ui/src/lib/storybook-css.test.ts` and the Closing package CSS/SSR pin in `scripts/package-exports.test.mjs`. Hero and Closing now share the emitted selector; Closing alone gains it on its own `show` wrapper.
- Update the Closing catalog entry in `scripts/catalog_data.py` to link v0.4 and regenerate `docs/CATALOGO.md` and `docs/catalog.json`.
- Refresh the seven existing `ClosingProps` source revisions in `skills/_shared/prop-naming.json` to `sha256:44f16385aba7e55ad69c9738943b521233a92ff762a00b03ba03336853a2dc7a`; regenerate the naming reference. Re-pin the Hero-only allowlist in `scripts/design-system-artifact.test.mjs` to admit the same exact cap in `closingHeadingVariants`, and regenerate `packages/system/design-system.json` and `packages/system/system.md`. No shared file was changed for this unit.
