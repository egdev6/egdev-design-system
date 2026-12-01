# WebTemplate v0.3 — Host canvas implementation plan (#394)

Status: Approved by the owner on 2026-11-30 together with the new prop names it proposes (odd/tasks/website-backlog-v2.md, L9).

**Authority:** [WebTemplate v0.3](spec.md), option A only, approved in [Website backlog v2, L7](../../../../odd/tasks/website-backlog-v2.md#log). Snapshot: `cc4477d`; recovered spec payload SHA-256 `1d0de4fef192e4224b54b34002a6f63df5811ff27d76843f889f4e2905d61815` (purpose heading through final LF). Pin this digest at the plan gate; the frozen spec metadata is not a claim that the owner quoted it. VIS-01/02 hashes are pending. T6a/S4–S5, Milestone I (S2); the distinction between the existing canvas and the future website register preserves S3. All verification below is planned.

## 1. Scope and responsibilities

Reuse the transparent, passive WebTemplate. Its `div.eg-web-template` keeps root placement composition and native prop protection. The existing Button `asChild` skip anchor goes to the owned, uniquely identified `main`; the optional top-bar host reserves `--nav-height` only for non-nullish values, and the supplied footer is untouched. Preserve slots/defaults, focus, named exports, AppShell and effects. No new Radix dependency, component state, canvas element, background, isolation, height floor or register prop. The six existing component files (types, hook, JSX, test, story and barrel) stay as they are; **no stylesheet**. This is an installation clarification, not a component or CLI change.

Add this host example to the install guide after the CSS mode recipes, with the selected tokens in scope on the paint element or an ancestor (a register applied below the body cannot paint the body):

```css
body {
  background-color: var(--color-bg-canvas);
  color: var(--color-fg-default);
  font-family: var(--font-sans);
}
```

Show both packed setups and explain the separation: tokens plus UI CSS for UI-only; follow the supported dual-package instructions when effects are installed. The host owns the document canvas, fonts and decorative layers; `pro` and transparent areas of `show` reveal its backdrop. Current tokens resolve to Grafito, not the approved website black. After #608, inherit the website's active `--color-bg-canvas` value when it is in scope and verify black website vs. Grafito app separately. Do not use a scrim, an effects color, hard-coded values, or #612 typography overrides as substitutes.

## 2. Intended future edit surfaces

| Exact paths | Work |
| --- | --- |
| `docs/distribution/install.md` | Add the host-canvas example, scope rule and default-vs-website distinction. Keep exactly one executable `sh` block; no extra app CSS written by `egdev-ds`. |
| `scripts/package-release.test.mjs` | Extend the manual install fixture to verify the documented host example with both packed CSS modes. Run the pre-paint and painted cases using the same public WebTemplate composition in a temporary consumer. Keep release pack format, commands and versions unchanged. |
| `scripts/catalog_data.py`, `docs/CATALOGO.md`, `docs/catalog.json` | In the existing WebTemplate row link the host setup; describe transparency, not a new template or Material recipe. Regenerate both outputs from the source row. |
| `docs/components/web-template/v0.3/implementation-evidence.md` (new) | Record baseline/candidate results, install modes, packed provenance, owner walkthrough and the deferred #608 result. |

`packages/ui/src/templates/web-template/WebTemplate.stories.tsx` and `WebTemplate.test.tsx` are exercised unchanged, not rollout targets. No app, token, dependency, JS barrel, registry, changelog or legacy CSS edit. The catalog note alone should not change `@egdev/system` output.

## 3. Test-first checks

Use public exports, accessible roles/names, actual keyboard traversal, and CSS shipped from tarballs. Only AC10 should produce a meaningful new RED: do not change a working template merely to make preservation checks fail. Record command, exit status and intended diagnostic or failed browser assertion before changing the guide.

| Spec acceptance | Baseline / RED | GREEN or preservation |
| --- | --- | --- |
| WT-AC1/3/5 | Preserve existing unit tests for one `main`, header/content/footer order, no footer wrapper and both nullish and render-empty top bar. Add them to the packed fixture matrix rather than changing the component. | Browser: fixed header clearance with content, in-flow header can grow past the minimum, `false` still reserves the minimum while `null`/omitted do not. Verify no duplicate landmarks or extra padding. |
| WT-AC4/8 | Preserve default/localized skip names, distinct main IDs and click behavior. Run keyboard and click in the baseline and candidate fixtures. | Tab reveals the skip link, Enter and click focus the correct main without default hash navigation, target is not an extra regular tab stop, and supplied regions do not add a wrapper landmark. |
| WT-AC2/6/7/9 | Preserve export/type/native-attribute tests, including protected `role`, `style`, `children` and raw HTML and placement-only merge. | Compare unchanged packed React 18.3.1 and 19.3.0 client/SSR outputs, supported props and roots; no injected canvas/effects or forbidden attrs. AppShell paint and HomeTemplate effects remain at baseline. |
| WT-AC10 | Capture the original with packed CSS and no host rule, outside Storybook's global body styling. A positive check that the body itself has the resolved canvas/foreground/family should fail there; a guide check should also fail for a missing snippet. Use short and scrolling pages. | Run exactly the guide's rule in each CSS mode. In a real browser compare computed body paint and plain text inheritance with resolved tokens, and WebTemplate root paint, stacking, scroll and header clearance with the baseline. Backdrop shows through `pro` and `show` without hiding host decorative layers. Check readable text and visible keyboard focus. |
| WT-AC11 | Baseline measures only the current alias; no valid black-register RED before #608. | Verify scope/inheritance now. After #608 repeat with root-scoped website tokens and a Grafito app control; record black vs. Grafito under the same paint rule without code changes. |

**GREEN order:** add the fixture/checks first; update installation guidance; rerun the same published-surface checks; regenerate the catalog. The old no-host case remains a negative control, not a package failure. Compare both modes at 390 and 1280 px with agreed viewport heights. The native fixture has no Tailwind compiler. Use the existing release pack harness in system temp space and assert the installed packages are from one set. Keep test-only preparation separate from shipped code.

## 4. Verification and owner gate

Future commands only, after approval of the plan and the applicable runners, scratch pack/install and local server/browser permissions. From the repo root:

```text
pnpm exec vitest run packages/ui/src/templates/web-template/WebTemplate.test.tsx packages/ui/src/templates/section-shell/SectionShell.test.tsx --maxWorkers=2 --no-cache --configLoader runner
pnpm build
pnpm test:package-release
pnpm test:package-exports
EGDEV_CONSUMER_OFFLINE=1 pnpm test:package-consumption
PYTHONDONTWRITEBYTECODE=1 python3 scripts/build_catalog.py
pnpm artifact --check
pnpm typecheck
pnpm lint
pnpm storybook-build
git diff --check
```

For the browser part, serve the Vite production build from each separately built scratch mode with the fixture's existing Vite (`pnpm exec vite preview --host 127.0.0.1 --outDir "$mode_out" --port "$port"`, `mode_out` is that mode's build directory). Do not use Storybook global paint for AC10. If packed dependencies are not available in the authorized cache or environment, report the unavailable matrix rather than using workspace links.

**Owner verification before the PR:** walk `Templates/WebTemplate` → `Default`, `Full`, `Localized` and `CatalogPage`, then the packed short page with `pro` and fixed TopBar (VIS-01) and the long page with `show`, decorative backdrop and visible skip focus (VIS-02). Record source/commit, browser/version, CSS mode, dimensions/DPR, loaded fonts, scope, motion/transparency, and crop for any authorized capture. The pending references require separate permission and adoption of exact PNG hashes under the [capture guide](../../../design/README.md). Visual conformity is **Not evaluated**. A future register check is not a prerequisite for the documentation change to be usable with current tokens.

## 5. Risks, order and slices

- **High-risk item 6 — browser-only inheritance and contrast:** Storybook already supplies body paint and can mask the gap. Real packed, preview-independent browser comparisons are the evidence; the parent arranges independent verification for that risk. Contrast and knockout of ambient layers cannot be inferred from token names. No build/delivery contract change (item 5 does not apply).
- Milestone I alongside #392/#389. Integrate the canvas paragraph after the agreed import recipes to avoid conflicting edits to `docs/distribution/install.md`; #392 is not needed for the UI-only recipe. #608 is a later prerequisite only for the website-black check, not for A. No new token or dependency approval is requested.
- Planned commits: `docs(distribution): document host-owned canvas paint` (~140 authored lines with fixture assertions and catalog source); `docs(web-template): record host canvas verification` (~45 with browser method/results). **Estimate: ~185 authored lines**, generated output separate, no failing RED commit. Approve this plan at T6b before any implementation; no pack, command, capture, release, Git or site change is authorized here.
