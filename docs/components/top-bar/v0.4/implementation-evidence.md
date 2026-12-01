# TopBar v0.4 — implementation evidence (#390)

Automated verification for website backlog T6 (S4–S5). L7 approved the text, L9 approved the implementation plan and names, and L10 approved first-destination focus. The previously committed Dialog prerequisite (`d221a16`) was not changed. No owner visual approval is implied.

## Acceptance checks

| ID | Observed RED before implementation | Observed GREEN |
| --- | --- | --- |
| TB-AC01 | Built-in launcher absent; unconsumed config reached the header; legacy conflict warning absent. | Config opts in without leaking to the DOM. Missing, blank, omitted and empty cases retain the prior layout. The supplied launcher keeps its own Dialog and End stays inline. |
| TB-AC02 | Closed SSR markup lacked the configured launcher. | Hydration reused its closed markup without errors. Mocked content-box observations at 899, 899.5 and 900 CSS px allowed opening; 900.5 and 901 closed or prevented opening. The portal and scroll lock cleared and narrowing did not reopen it. The actual shipped stylesheet emits both the strict less-than and exact-equality queries. |
| TB-AC03 | No launcher or sheet links to exercise. | Shared order, hrefs and current page (including none); original item and click event; primary and Enter dismissal, prevention, four modifiers, auxiliary click and context menu. Browser navigation itself was not measured. |
| TB-AC04 | No launcher to enter the focus scenario; no isolated pre-change first-focus assertion was reached. | Focus lands on the first link even when the second is current, is not reapplied on rerender, and stays in the modal through both Tab directions. Escape, dismiss and scrim restore the launcher. Widening, narrowing, loss of eligibility and unrelated focus exercised against the installed Radix Dialog. |
| TB-AC05 | The missing launcher blocked the End scenario before its move assertion; no isolated End RED was observed. | Default inline End, one moved End after and outside the compact nav, tab reachability, no End while compact and closed, wide restoration and invalid/conflicting config fallback. |
| TB-AC06 | No sheet/rows; emitted CSS lacked its current underline and overlay stacking rule. | Shipped and preview CSS contain the token-sized destinations, wrapping, current-page underline, independent focus outline, logical alignment and overlay stacking. RTL is propagated to the panel. The trigger and dismiss use the existing extended IconButton target. These are DOM and emitted-CSS assertions, not measured hit regions. |
| TB-AC07 | `pnpm typecheck` exited 2 for the missing public type/config; installed docgen/Controls had no `mobileNavigation` row. | Public type, localized config, optional nested placement and disabled structured Control; header backing, explicit state, width and markers preserved while open. Packed declaration, SSR, client focus and CSS checks ran with React 18.3.1 and 19.3.0. |

The focused TopBar RED run exited 1 (9 failed, 22 passed); GREEN ran 31 tests. The combined docgen/Controls/CSS RED run exited 1 (3 failed, 572 passed); GREEN ran 575. All 22 original TopBar tests and the 53 Dialog tests passed. Radix still owns the focus trap, dismissal and ordinary focus restoration. The one-time placement runs on the sheet's first focus entry. The TopBar-only overlay class targets its direct portal parent without using Dialog markers as styling selectors or changing shared Dialog CSS.

## Verification

All listed commands exited 0 on the delivered changes. The coverage below distinguishes compiled CSS and DOM behavior from browser or assistive-technology evidence.

| Command | Observed result |
| --- | --- |
| `pnpm exec vitest run packages/ui/src/molecules/dialog/Dialog.test.tsx --maxWorkers=2 --no-cache --configLoader runner` | 53 passed |
| `pnpm exec vitest run packages/ui/src/organisms/top-bar/TopBar.test.tsx --maxWorkers=2 --no-cache --configLoader runner` | 31 passed |
| `pnpm typecheck` | Workspace types passed |
| `pnpm exec vitest run packages/ui/src/lib/dialog-docgen.test.ts packages/ui/src/lib/storybook-docgen.test.ts packages/ui/src/lib/storybook-controls.test.ts packages/ui/src/lib/storybook-css.test.ts --maxWorkers=2 --no-cache --configLoader runner` | 575 passed |
| `pnpm props:docs`, `pnpm props:check`, `pnpm test:props` | Generated/fresh; 147 passed |
| `PYTHONDONTWRITEBYTECODE=1 python3 scripts/build_catalog.py` | 127 catalog rows; ran before artifact generation because the artifact reads the catalog |
| `pnpm artifact --write`, `pnpm system:docs`, `pnpm artifact --check`, `pnpm system:check` | Generated and current |
| `pnpm test:artifact`, `pnpm test:system` | 73 and 48 passed, respectively |
| `pnpm lint`, `pnpm test` | Lint clean; 4,805 tests in 168 files passed |
| `pnpm build`, `pnpm storybook-build` | Shipped styles/declarations and static Storybook built; Storybook reported bundling warnings |
| `pnpm test:package-exports` | 160 passed |
| `EGDEV_CONSUMER_OFFLINE=1 pnpm test:package-consumption` | 14 passed across React 18.3.1 and 19.3.0; native Vite output without a consumer Tailwind plugin and the separate Tailwind output compiled in documented import order |

## Owner verification still pending

- Visual conformity: **Not evaluated.** VIS-01–03 are not adopted. Static Storybook generation is not a browser or an owner review.
- In the actual browser, verify container visibility and focus at fractional boundaries, native destinations, outside interaction and release of the modal lock, and Docs/Controls. Check physical hit regions with adjacent controls, short-height scrolling and wrapping, RTL and zoom, forced colors, contrast, reduced motion and reduced transparency. Exercise an assistive technology and both registers, including where the portalled sheet inherits tokens and fonts.
- Repeat the distributed-cascade browser check after #392 (including the combined CSS and production consumer); compilation alone does not establish split/combined cascade parity. The #391 LanguageSwitcher integration can check the same End placements later.
- The independent risk-item-3 check, Storybook approval and any PR remain separate from this handoff.
