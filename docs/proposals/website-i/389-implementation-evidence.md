# #389 — Packed App Router implementation evidence

Scope: [approved option B](389-react-server-components.md) and the [implementation plan](389-implementation-plan.md). Package entries, React peers and component code are unchanged.

## Fixture and provenance

`node --test --test-name-pattern='Website #389' scripts/cli-consumer.test.mjs` uses two clean OS-temp apps and one verified local `packReleases` set, with `egdev-ds init` verifying the vendored installs. Both use native CSS (compiled tokens and UI styles in the layout's shared entry), no consumer Tailwind compiler, and no workspace aliases.

Observed: Node 24.22.2, pnpm 10.34.6, Next.js 16.4.5 (Turbopack), React/React DOM 19.3.0, TypeScript 6.0.3, React/React DOM types 19.3.0, Node types 24.19.2 and headless Chrome 148.0.7778.167. Release record: `6f2cd4fdf86ccd2bf1756637d16e9b26bd8eef8f`, `dirty: true`; the tarball hashes were the same in RED and GREEN.

| Tarball | Release SHA-256 |
| --- | --- |
| `egdev-tokens-0.7.0.tgz` | `b42d01a7b2efd0a07980cd8c56ade3e54e60ee87439e2a495c1c3cdb9ead0bfd` |
| `egdev-ui-0.13.0.tgz` | `76bf34e5be53fe056edf322c1baf514ad967a87bac04c25cc015c2d584f2c3d8` |
| `egdev-effects-0.2.17.tgz` | `b17f88585a7a1ac03292ded14ca851f7dbaf5cc6ad0959ea08db48ea999888ce` |
| `egdev-system-0.15.3.tgz` | `dce5b1d5058c05604053ca3a15d3e70625dd45f649ae4622c02c3659e82c57c8` |
| `egdev-mcp-0.4.18.tgz` | `ccd28cd50401624aaf352942759653befc8789c729a83b3facfb341ebd7eb15c` |
| `egdev-cli-0.7.0.tgz` | `4a11036d0eb23096edb671ab73e51e74bf76dc6bf987f1087af22b78546bf5b9` |

## Paired production result

- **RED (acceptance 1–2):** The focused runner exited 1 before the guide edit: `docs/distribution/install.md is missing the TSX example for src/app/ui-client.ts`. The direct-import control independently reproduced the failure. Its `pnpm exec next build` exited 1 after `Finished TypeScript` and `Collecting page data`. Stderr showed `TypeError: (0 , at.createContext) is not a function` at module evaluation (`src/app/page.tsx:6:1`) and `Error: Failed to collect page data for /`. The installed UI barrel imports `createContext` without a client directive; the installed React 19.3.0 `react-server` condition provides no `createContext`. The assertion does not depend on the minified alias.
- **GREEN (acceptance 1–2):** The same runner exited 0 (3 passed, none skipped), retaining the failing direct import as a negative control. It copied the two [install-guide](../../distribution/install.md#nextjs-app-router) snippets verbatim. The entry starts with `'use client'` and the server page imports `Badge` from `./ui-client`. `pnpm exec next build` exited 0, prerendering `/` and `/tabs`, with empty stderr. `pnpm exec next start --hostname 127.0.0.1 --port 33377` reported `Ready`, served the route and was stopped with SIGTERM in teardown; stderr was empty. The loopback port is assigned per run. The runner reports each command's stdout and stderr.
- **Initial HTML:** `GET /` returned HTTP 200. With `<script>` blocks discarded, the response contained this Badge element, not just a Flight payload:

  ```html
  <span class="eg-badge inline-flex items-center gap-1.5 py-1.5 px-2.5 rounded-full border whitespace-nowrap font-sans text-label-default shadow-edge text-fg-secondary border-fg-secondary/30 bg-fg-secondary/8" data-tone="neutral" data-variant="soft">Available</span>
  ```

- **Hydration:** The `/tabs` Server Component passes string data to the local wrapper, which owns selection state and its callback. After hydration in Chrome, `Queue` was selected and `Queued posts` was visible. `ArrowRight` moved focus and selection to `Drafts`, showed `Draft posts` and hid the previous panel. The browser error list was empty (console errors, hydration warnings and runtime exceptions).

## Preservation and owner walkthrough

Acceptance 3: `pnpm test:package-exports` (161 passed) and `pnpm test:package-consumption` (14 passed, no offline override) both exited 0 before and after the guide edit. The latter covered installed React 18.3.1 and 19.3.0, ordinary CSR/SSR, public entries/types and Vite native and Tailwind CSS modes. Baseline fixture warnings did not change those results. `pnpm test:cli:consumer` exited 0 (9 passed), including the existing npm/Vite and pinned Next native/Tailwind flows. The manual fallback's sole executable shell block and `packages/system/design-system.json` are byte-identical to HEAD.

1. Open `Atoms/Badge` → `Default` and `Molecules/Tabs` → `Controlled` in the built Storybook. Both unchanged stories are indexed. Check the passive Badge label and controlled keyboard selection.
2. Run the focused command above and inspect the direct-import diagnostic, the separate successful build, the initial Badge HTML and the hydrated `ArrowRight` result. The fixture shuts down its server and removes its temp files. Storybook does not exercise the React server package condition.

Risk item 6: keep prerendered HTML and hydration evidence separate from direct RSC support, which remains unsupported. Owner Storybook verification is pending; visual conformity was not evaluated.
