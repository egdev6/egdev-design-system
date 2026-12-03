# WebTemplate v0.4 — Implementation evidence (#665)

**Scope:** [T6a/S4](../../../../odd/tasks/pulso-parity.md#tasks), [v0.4 amendment](spec.md), and its [implementation plan](implementation-plan.md). The host CVA retains the default utility and adds a zero minimum that matches only the Pulso document root. The prop JSDoc and `CatalogPage` document and demonstrate the first-section clearance guard.

## Observed checks

| Command | Result |
| --- | --- |
| `pnpm test packages/ui/src/templates/web-template --no-cache --configLoader runner` (RED) | Exit 1; 4 passed, 2 failed. The rendered host had only the existing `--nav-height` utility, and the production CSS lacked the Pulso reset. |
| Same focused command (GREEN) | Exit 0; 6 passed across 2 files. The DOM pins preserve the unscoped class, slot presence, landmark order, skip focus and native prop protection. The in-memory production stylesheet emits the unchanged base declaration and the zero minimum under the exact document-root selector. The CSS assertion uses the build's flattened selector form. |
| `pnpm typecheck` | Exit 0. |
| `pnpm lint` | Exit 0; 1,197 files checked. |
| `pnpm test` | First run: exit 1, with 4 failures during the separate T6b LiveBand RED phase (5,091 passed). Rerun after T6b production changes appeared: exit 0; 5,098 tests passed across 174 files. |

## Grafito and remaining evidence

The extra class token is present in all registers, but its rule cannot match in default or Grafito documents. The base `min-height: var(--nav-height)` declaration, slot semantics and paint are unchanged. `CatalogPage` now places the example heading inside the first viewport section so it does not depend on the host's reservation.

No packed consumer or browser comparison was run for v0.4; the stylesheet check verifies emission and scope, not computed layout measurements or visual conformity. Visual conformity is **Not evaluated**. The parent owns registry source-revision refreshes and shared artifact regeneration.
