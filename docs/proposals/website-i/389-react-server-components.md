# #389 — Using `@egdev/ui` in Next.js App Router

Status: Approved by the owner on 2026-11-30 with the recommended options (odd/tasks/website-backlog-v2.md, L7). Implementation plan pending separate approval.

[Issue #389](https://github.com/egdev6/egdev-design-system/issues/389) · [Roadmap #491](https://github.com/egdev6/egdev-design-system/issues/491), Milestone I

## Confirmed cause

The issue reports Next.js 16.4.5 / React 19.3.0 failing to build a Server Component route that imports `{ Badge }` from `@egdev/ui` 0.1.0 (`TypeError: (0 , aw.createContext) is not a function`; [consumer report #14](https://github.com/egdev6/egdev-website/issues/14)). The current checkout still has the delivery shape that causes it:

- `Badge` itself renders a passive `span` and its hook only derives props/classes (`packages/ui/src/atoms/badge/Badge.tsx:5–13`, `packages/ui/src/atoms/badge/useBadge.ts:13–33`). The root barrel exports it **and** context-backed modules such as Dialog and NotesBoard (`packages/ui/src/index.ts:4,67,185–186`). Those modules call `createContext(false)` at module scope (`packages/ui/src/molecules/dialog/useDialog.ts:1,25`, `packages/ui/src/organisms/notes-board/useNotesBoard.ts:1–6`).
- The library builds from one ESM entry with React external (`packages/ui/vite.config.ts:18–28`); the public package root resolves to `dist/index.js` (`packages/ui/package.json:6–13`). In the existing local build, `packages/ui/dist/index.js:1–8` starts with imports, not a `"use client"` prologue, and line 6 imports `createContext as d` from React. There are module-scope `d(!1)` calls at `:3149`, `:5540`, and `:10231`. Picking a passive named export does not give it a separate module at this boundary.
- The installed React 19.3.0 manifest maps the `react-server` condition to a different entry (`packages/ui/node_modules/react/package.json:23–28`). Its server builds do not export `createContext`, unlike ordinary React (`cjs/react.production.js:437` and `cjs/react.development.js:1063` under that installation). With no client boundary, the RSC toolchain sees the whole bundle and can fail resolving or evaluating that import. This is not a failure of ordinary React SSR, and successful SSR does not prove RSC support.

This confirms the mechanism from source and the pre-existing local artifact. No fresh Next.js build or published tarball has been retested here. The [install guide](../../distribution/install.md) names Next.js for CSS entry detection (`docs/distribution/install.md:44–45`), but does not describe an App Router boundary.

## Owner decision: first-class server imports or a documented client entry?

| Option | Concrete contract | Tradeoff |
| --- | --- | --- |
| **A — Preserve module boundaries in package output** | Keep public named imports from `@egdev/ui`. Deliver separate ESM modules for server-safe code and client boundaries, preserving `"use client"` prologues on emitted client modules through bundling/minification. Classify transitive dependencies, not just modules that spell `useState`; keep passive exports such as `Badge` out of the client graph unless used there. Put interactive components such as `Tabs` behind their own client boundary, with plain props from the server and event handlers owned by client code. | Makes passive imports real Server Components and avoids handing their code to the client for a server-only use. Changes the delivery contract and needs release, module-graph and framework tests. A root-wide directive or merely adding directives to source files and flattening them back into one bundle does not meet this option. |
| **B — Document the consumer-local client entry (recommended)** | Keep today's package exports and bundle. In App Router, use a local `"use client"` file that explicitly re-exports the UI symbols the route needs, or import UI from a client wrapper. Server routes import the wrapper or that entry, not `@egdev/ui` directly. No new `@egdev/ui/client` export. | Matches the reported workaround and avoids a delivery change. Components can still produce initial server-rendered HTML, but even passive components used here are client components with client JavaScript. Direct server imports remain unsupported. |

**Recommendation:** B for Milestone I. Document the limit rather than changing how all 0.x consumers load the library. Choose A instead if making direct, passive RSC imports work is a requirement for closing this issue. A is a new capability/delivery contract to version under `docs/distribution/versioning.md:110–118`, not a documentation-only fix.

### Example for option B (proposed install-guide content)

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

Leave stylesheet imports in the application's shared CSS entry. Keep callbacks and other non-serializable client state inside a client component; pass supported serializable props across the boundary. A client entry does not imply disabling SSR or requiring `dynamic(..., { ssr: false })`. This proposal does not extend any RSC promise to `@egdev/effects`, change a React peer range, or teach apps to import internal `dist/` files.

## Acceptance (planned, not run)

1. Use real release-set tarballs, not workspace aliases, in a minimal Next.js App Router fixture pinned to the reported Next/React combination. Reproduce the old direct import failure there, then require a successful production build and request for the documented route. Assert the passive badge text exists in initial HTML. On a route with `Tabs`, assert that changing selection works after hydration without console hydration errors; callbacks stay client-side.
2. For A, the route must import `Badge` directly from the root **without** a local client facade, and the emitted client manifest/graph must not include it for that server-only route. Inspect client directive prologues in the packed artifacts and prove that the client-only context module/toplevel initializer is not evaluated on the RSC route. Preserve public JS names, CSS exports, type resolution and callable pure recipes; a `"use client"` label on the whole barrel is not a substitute. For B, use the exact guide example and state explicitly that the unsupported direct import has not been fixed.
3. Preserve the existing React 18.3.1 and React 19.3.0 packed client/SSR checks and Vite consumption (`scripts/package-consumption.test.mjs:15–16,7259–7263`); these are not the added App Router check. Keep the integration fixture separate from component unit tests. If new test tooling is required, ask for separate dependency approval before altering the workspace. Present the focused Storybook evidence alongside the packed Next.js result at the owner gate; Storybook alone cannot exercise RSC resolution.

**Gate:** Choose A or B before drafting the implementation plan. No package, dependency, test fixture, or install-guide edit is authorized by this draft.
