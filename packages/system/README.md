# @egdev/system

This data-only package carries `design-system.json`, the generated description of the exact `@egdev/tokens` and `@egdev/ui` versions. Import `@egdev/system/design-system.json` with the JSON support of your runtime or bundler.

The generated JSON is compact and retains schema `1.0.0` and the same import path. The repository's `pnpm test:artifact` requires each shipped JSON file to stay strictly below 1 MiB. Pretty-print locally for inspection.

The artifact and generated `system.md` give enum values from the declared props, one-line component summaries, catalog statuses for unavailable rows (including retirement replacements and records), and prop-naming meanings. The JSON also retains renamed catalog labels and lists naming aliases when the registry defines any; neither is an exported API name.

The additive `assets` array contains the real Logo `mark` and `wordmark` as losslessly gzip/base64-encoded SVG (`svgGzipBase64`), with source paths and color token names. Copy either SVG from the Logo section of the generated `system.md`, or decode it from `@egdev/system/design-system.json` in an installed consumer. Define its CSS custom properties from the reference token tables; use the wordmark on canvas or surface backgrounds. The SVG is a named image, not the Logo's interactive link mode; adjust its accessible name or provide an appropriately named link as needed.

The additive `components[].parts` entries expose source-derived compound part names, descriptions and documented children. The generated `system.md` places them beneath each catalog parent. For example, TopBar accepts its named parts, not an arbitrary direct CTA; its account, search and mobile controls belong in their respective parts. A general CTA has no dedicated TopBar slot and must be composed outside it.

The reference starts with organisms-first composition and proposal guidance, then orders catalog components by level. Source-derived `composedOf` entries identify public JSX components used in an implementation; props, parts and catalog descriptions document available slots. Static extraction is not exhaustive.

The `compositionRecipes` field carries reviewed card and Hero supplementary-content examples, checked against public UI exports. Recipes cite their evidence and do not add component slots or replace source contracts.

Use `pnpm exec egdev-system-md --write --surface app` or `--surface web` for the selected surface plus common components. Omit the option for the full reference.

See [the artifact reference](../../docs/distribution/design-system-artifact.md) and [renderer guide](../../docs/distribution/system-md.md) for generation and limitations.

Run `pnpm exec egdev-artboard-check design/example/01-artboard.html --system design/system.md` to record a static token trace for an artboard, or use `--artifact` for the installed artifact. See the [artboard check guide](../../docs/distribution/artboard-check.md) for coverage, interpretation and limitations.

The additive `typographyRoles` lists representative Heading, eyebrow, lede and code recipes with their source-derived font and size tokens. Missing token mappings are unresolved; these examples are not a universal cascade. Card headings may use sans rather than display.

The artifact includes source-derived CVA visual anatomy and Surface usage, with unresolved classes explicitly identified. The generated `system.md` renders those facts for gentle-design; they are not a computed cascade.
The artifact includes template and section source layout facts and slots as well as source-derived CVA visual anatomy and Surface usage, with unresolved classes explicitly identified. The generated `system.md` renders those facts for gentle-design; they are not a computed cascade.

## Upgrading from a local `design/system.md` script

Since 0.15.0, `egdev-system-md --write` starts `design/system.md` with the header line and one empty line itself:

```html
<!-- Generated from EGDEV design system <commit>; regenerate: `egdev-system-md --write`. -->
```

If a local script of your app also prepends that header (typically one that runs `egdev-system-md --write` and then adds the line), delete the prepend step. Left in place, the file carries the header twice, and `egdev-system-md --check` fails with `Stale: <path>; run --write.` because the file no longer matches what `--write` produces. `egdev-ds doctor` (DS051) reads only the first line, so it does not report the duplicate.

1. Remove the code that writes or prepends the header. The script can shrink to `pnpm exec egdev-system-md --write`, or go away. Since 0.15.2 the reference has no trailing whitespace either, so a step that normalizes it is no longer needed.
2. Run `pnpm exec egdev-system-md --write` once, so the file is rewritten with a single header.
3. Run `pnpm exec egdev-system-md --check`, which must exit 0, and `pnpm exec egdev-ds doctor`.

The commit in the header is the one in the vendored tarball name (`egdev-system-<version>-<commit>.tgz`) that your `package.json` lists in `dependencies` or `devDependencies`. If it lists none, pass `--commit <sha>` (7 to 40 lowercase hex digits). Without a commit, `--write` writes no header and prints a notice on stderr. See the [renderer guide](../../docs/distribution/system-md.md) for every option.
