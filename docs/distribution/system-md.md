# Generate a design system for gentle-design

After running `pnpm release:pack` in the design-system repository, install its versioned `egdev-system-<version>.tgz` in the consumer using your package manager. The tarball contains the artifact, renderer, CLI and generated reference. Then run in the consumer root:

```sh
pnpm exec egdev-system-md --write
pnpm exec egdev-system-md --check
```

The command writes a regular `design/system.md` and reports the package version set. It refuses targets outside `design/`, symlinks and hard-linked targets. Re-run `--write` after changing consumer design sources: gentle-design checks file modification times, not artifact versions or hashes. A write always refreshes the timestamp even when the bytes are unchanged.

The options follow `--write` or `--check`, in any order and at most once each:

- `--file <path>` targets that file instead of `design/system.md`. It must still resolve inside `design/`.
- `--commit <sha>` sets the design system commit written in the header below, 7 to 40 lowercase hex digits.
- `--surface web|app` keeps the selected surface and common components. Omit it for the unchanged full guide. For example, run `pnpm exec egdev-system-md --write --surface app` and check that file with `pnpm exec egdev-system-md --check --surface app`. Use `--file` for a separate copy. MCP accepts the same option as `get_design_system_md({ "surface": "app" })`.

Invalid options or values print `Usage: egdev-system-md --write|--check [--file <path>] [--commit <sha>] [--surface web|app]` to stderr, exit 1 and leave the file unchanged.

When a design system commit is known, `--write` starts the file with the DS051 header line below, then one empty line, then the reference, which is the same text as without a header:

```html
<!-- Generated from EGDEV design system <commit>; regenerate: `egdev-system-md --write`. -->
```

A scoped guide adds `--surface web` or `--surface app` to the regenerate command in the header. Shared token tables remain in both guides; the website's Pulso token-scope section is omitted from the app guide.

`egdev-ds doctor` reads that first line (DS051, see [`egdev-ds`](egdev-ds-cli.md)) and warns when its commit differs from the vendored one, so an app does not need a local sync script to keep that freshness check working.

The commit is the `--commit` value or, without it, the commit in the file name of the vendored `@egdev/system` tarball that `<cwd>/package.json` lists in `dependencies` or `devDependencies`. A specifier counts when it is a `file:` path whose file name is `egdev-system-<version>-<commit>.tgz` with 7 to 40 lowercase hex digits, the name `egdev-ds init` and `egdev-ds upgrade` give it: `"@egdev/system": "file:vendor/egdev-system-0.14.1-abc1234.tgz"` gives `abc1234`. A version range, `workspace:*` or a name without a commit gives none. A missing, unreadable or invalid `package.json` is not an error: it gives no commit.

Without a commit, `--write` still writes the reference without a header, exits 0 and prints its usual line to stdout. It also prints this notice to stderr, with the absolute path of the written file in place of `design/system.md`:

```text
egdev-system-md: no vendored @egdev/system commit found; wrote design/system.md without the DS051 header (pass --commit <sha>).
```

`--check` builds the content `--write` would write, with or without the header, and compares it byte for byte with the file. After the vendored commit changes, the file is therefore stale until `--write` runs again. Its exit codes and messages are unchanged, and it never prints the notice. This repository's own reference, `packages/system/system.md`, written by `pnpm system:docs`, never has the header.

The composition guide appears first: reuse an organism, then a molecule, otherwise compose molecules/atoms and propose an organism; propose potential or repeated atoms. Follow `docs/CATALOGACION.md` (reuse → variant → compose → extract → new); the agent proposes and the owner decides. Mark component approximations including WebTemplate and WebSection with `data-component`, and missing pieces with `data-proposal` plus a note and rationale. Markers do not render React. Templates and organisms precede molecules and atoms; catalog composition, source-derived JSX uses, props and parts describe composition and slots without promising exhaustiveness.

The composition guide includes reviewed, source-cited examples for session previews, list rows, media cards and a Hero supporting count. References are validated against UI exports when the artifact is built; the examples do not invent slots or replace component contracts.

The Typography roles block links representative source recipes to family and size/line-height/weight/tracking tokens. Display Heading and eyebrow recipes differ from sans ledes and mono code; not every heading is display. Unresolved entries and component-specific overrides require source inspection, not guesses.

The Logo section includes copyable inline SVG for the real `mark` and `wordmark`, rendered from the versioned Logo source and listed with provenance and color tokens. Define the referenced custom properties using the token tables in the self-contained artboard. Use the wordmark on canvas or surface backgrounds. Each SVG is a named image; when used as a link, provide an appropriate accessible link name and behavior. The same markup is available as gzip/base64 in `assets[].svgGzipBase64` from installed `@egdev/system/design-system.json`; base64-decode, gunzip and decode UTF-8 to recover it.

The component section lists source-derived compound parts beneath each exported catalog parent, including their descriptions and documented children when available. For TopBar, use its named parts directly (fragments are supported), including the required brand. Account, search and mobile controls belong in their respective parts; there is no general CTA slot, so place a general CTA outside TopBar rather than as a direct child. Part discovery follows naming and source-file conventions, so an omitted part or empty children description is not proof of absence or unrestricted composition.

The generated reference does not currently render `components[].classNameAllows`; inspect the installed `design-system.json` for these machine-readable additions to the base placement list and the source contract for their limitations. See the [artifact reference](design-system-artifact.md).

Every public value export includes a visual anatomy block, including exports outside the catalog; a block explicitly reports when no anatomy was statically extracted. Blocks contain source CVA base, variant and compound facts. Class modifiers and conditions remain visible: these facts are not a computed cascade. Token names refer to the token tables; `unresolved` means the source expression or utility could not be mapped to a token, not that the component has no styling. Surface calls point to their source and the Surface recipe; dynamic expressions and component styles outside the extracted recipes need source inspection.

For templates and section organisms, anatomy also includes source JSX child/slot expressions and static layout utility facts, including SectionShell register backgrounds and its optional wrapper. Slot expressions are source observations, not evaluated markup. WebSection is a passive slot wrapper; the host owns its section layout. Unevaluated class expressions and dynamic custom-property values are marked unresolved; component CSS layout declarations retain their source, selectors and token references. These facts are not a computed cascade.

The optional **Pulso token scope** section copies the opted-in website declarations from `tokenScopes[]` and shows the selector, source and Grafito counterpart (or **No default**). These rows are separate from the default token tables used to trace an artboard. They describe an authored CSS scope, not resolved colors or feature-dependent fallbacks. The installed CLI and `get_design_system_md` use the same renderer; older artifacts without scopes omit the section.

The package does not generate `design/system.html`; gentle-design may report no system board. To update this repository's committed reference together with its source artifact, run `pnpm generate`, then `pnpm generate:check` to verify it. Use `pnpm system:docs` and `pnpm system:check` to regenerate or check only `system.md`.

For a manual gentle-design observation after packing the release, run `EGDEV_SYSTEM_MD_KEEP_CONSUMER=1 pnpm test:system:consumer`. The test prints the temporary consumer and renderer output paths and retains the consumer only on success. Run gentle-design `list` in that consumer, record the result, then remove the printed temporary directory. Without this opt-in the test cleans up automatically, including on failure.
