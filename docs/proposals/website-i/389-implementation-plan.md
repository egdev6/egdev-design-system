# #389 — Next.js App Router consumer entry implementation plan

Status: Approved by the owner on 2026-11-30 together with the new prop names it proposes (odd/tasks/website-backlog-v2.md, L9).

**Authority:** [#389 proposal](389-react-server-components.md), option B only, approved in [Website backlog v2, L7](../../../odd/tasks/website-backlog-v2.md#log). Snapshot: `cc4477d`, whole-file SHA-256 `a30ead2c9f019385fbb9b84f960e20871e59b401f0bd5d71e3260aba7c3ba257`. T6a/S4–S5, Milestone I (S2). No build, install, browser, capture or package verification has run for this plan.

## 1. Document the supported boundary

Add a **Next.js App Router** section to the distribution install guide using the approved example verbatim:

```tsx
// src/app/ui-client.ts
'use client';

export { Badge } from '@egdev/ui';
```

```tsx
// src/app/page.tsx — a Server Component
import { Badge } from './ui-client';

export default function Page() {
  return <Badge>Available</Badge>;
}
```

Keep global stylesheet imports in the app layout's shared CSS entry. Only explicitly re-export the UI symbols needed, or import UI from an app-local client wrapper. Pass supported serializable props from a server route; keep callbacks and client state inside the wrapper. The resulting Badge is a client component that can produce initial server-rendered HTML; the pattern neither disables SSR nor requires `dynamic(..., { ssr: false })`. Direct imports from the `@egdev/ui` barrel in Server Components remain unsupported even for passive widgets. Do not promise a new `@egdev/ui/client` export, alternate module graph, internal `dist/` import, changed React peer or RSC support for effects.

This is consumer documentation plus evidence: component anatomy, APIs/defaults, Radix behavior, theme/CSS exports, styles and package layout stay unchanged. The existing Badge and Tabs files and stylesheets are not migration targets.

## 2. Intended future edit surfaces

| Exact paths | Work |
| --- | --- |
| `docs/distribution/install.md` | Exact public guide example, client-only callbacks, SSR distinction and unsupported direct import. Retain the single executable `sh` block; use separate TypeScript/TSX code fences for the example. |
| `scripts/cli-consumer.test.mjs` | Reuse its Next 16.4.5/React 19.3.0 scaffolding, verified release tarballs and temp staging. Add a focused `Website #389` test; consume the guide snippets in a typed App Router fixture with the existing React/Node type pins in that scratch app. The negative direct-import variant uses a separate clean fixture or clean test-owned build output. No workspace dependencies, aliases, lockfile or CI edits. |
| `scripts/catalog_data.py`, `docs/CATALOGO.md`, `docs/catalog.json` | Add an install-guide link to the Badge row for App Router readers; clarify it is an integration note for the UI package, not a new capability on Badge or a classification change. Regenerate both outputs. |
| `docs/proposals/website-i/389-implementation-evidence.md` (new) | Record the paired production test, browser hydration evidence and owner walkthrough, with versions and tarball provenance. |

Use existing `packages/ui/src/atoms/badge/Badge.stories.tsx` and `packages/ui/src/molecules/tabs/Tabs.stories.tsx` unchanged for Storybook review; no per-story client directive or test addon. Keep JS/CSS builds, component/public barrels and release-set contents intact. No package or changelog update is needed for B; a catalog note does not change the system artifact's public component data.

## 3. Test-first plan

Use one real verified local release set in disposable `mkdtemp` fixtures outside the worktree. Capture exact commands, exit codes and stdout/stderr, initial HTML and focused browser results. A registry/cache failure, type setup issue, unrelated Next error or skipped test does not demonstrate the reported failure.

| Proposal acceptance | RED or preservation baseline | GREEN evidence |
| --- | --- | --- |
| 1 — App Router reproduction | Start with the required typed page and the direct `@egdev/ui` import instead of `./ui-client`. Pin the reported Next 16.4.5/React 19.3.0 production failure to the packed barrel's React server/context boundary (record the actual error, not just a nonzero exit or a particular minified identifier). Before the guide edit the fixture check for the documented recipe should also fail because the example is absent. | With identical tarballs and peers, run the production build of the exact guide files, start on loopback and request the Server Component route. Assert HTTP success and a rendered Badge with text `Available` in initial HTML (not just a string in the flight payload). Add a Server Component route with a local `'use client'` wrapper for public Tabs, with client-owned selection state/callback and serializable inputs. After hydration the named tabs change selection and visible panel by keyboard, with no hydration console errors, recoverable errors or page errors. |
| 2 — Approved option B, not A | The failing direct import is the negative control, not a goal for GREEN. The missing guide recipe is the docs RED. | Retain that negative control; prove `page.tsx` imports the local entry and the directive is the first statement of `ui-client.ts`. No `ssr: false` workaround or change to package `exports`/build. Guide says this does not add direct RSC imports. |
| 3 — Existing client/SSR and Vite | Run the unchanged packed React 18.3.1 and 19.3.0 client/SSR and Vite contract and existing public CSS/type resolution checks as preservation evidence; no artificial RED. | Re-run them unchanged, using installed tarballs and native/no-Tailwind consumption as well as the existing Tailwind mode. Keep Next results separate from ordinary SSR, hoisting and React-major compatibility. |

**GREEN order:** establish the boundary failure and baseline first; add written instructions, then pass the same guide/fixture runner. Framework scaffolding and tarball preparation are test infrastructure only. Record the exact repro if the pinned platform behaves differently; do not change the bundle, versions or scope to manufacture a match.

## 4. Verification and owner gate

Future commands only, from the repository root unless noted. The focused Next test requires prebuilt pack inputs and explicit authorization for isolated installs, network/cache, server and browser. Use the existing `packReleases` flow, not live consumer files. `pnpm build` is preparation, not RSC evidence.

```text
pnpm build
node --test --test-name-pattern='Website #389' scripts/cli-consumer.test.mjs
pnpm test:cli:consumer
pnpm test:package-exports
EGDEV_CONSUMER_OFFLINE=1 pnpm test:package-consumption
PYTHONDONTWRITEBYTECODE=1 python3 scripts/build_catalog.py
pnpm artifact --check
pnpm lint
pnpm storybook-build
git diff --check
```

In the prepared scratch apps use `pnpm exec next build`, then `pnpm exec next start --hostname 127.0.0.1 --port "$port"` for the successful production fixture only. Use a bounded HTTP readiness check, assert initial HTML and inspect the hydrated route in the authorized browser, then let the fixture tear down its server and temp state. Note mode, browser/versions and exact build diagnostics. A skipped `test:cli:consumer` or missing cache leaves the packed framework check pending; no installers or new tooling are implied.

**Owner verification before the PR:** review `Atoms/Badge` → `Default` and `Molecules/Tabs` → `Controlled` in Storybook for unchanged examples, then the packed Next route result, loaded initial HTML and actually hydrated Tabs selection. Storybook cannot exercise the React server package condition. No design-change or capture is required; if requested, authorize it separately and record it as observed, not an approved visual baseline.

## 5. Risks, order and slices

- **High-risk item 6 — framework behavior not covered by ordinary unit tests:** initial HTML is not direct RSC support, and a bundle build alone does not prove hydration. Parent arranges independent review of the two production paths and preservation evidence. No packaging/release or tooling contract change (item 5 not triggered by testing a local pack).
- Milestone I. Coordinate `docs/distribution/install.md` with #392/#394 and the pinned Next fixture with #392; this client boundary works independently of the chosen stylesheet recipe or either register root. Prefer integrate after any change to the shared CSS/fixture baseline.
- Planned commits: `docs(distribution): document the App Router client entry` (~170 authored lines, guide, paired regression fixture and catalog source); `docs(distribution): record packed App Router evidence` (~45). **Estimate: ~215 authored lines**, generated output separate; no failing RED commit.
- Separate prerequisites: T6b plan approval and permission to exercise the pinned scratch Next/React install and browser. Reuse existing tooling; if additional tooling or dependencies are necessary, stop for specific permission. No release, app change, GitHub write or source change is authorized here.
