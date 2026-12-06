# Tabs v0.7 — implementation evidence

[#732](https://github.com/egdev6/egdev-design-system/issues/732) · [ODD T1, S1–S2 and L1–L2](../../../../odd/tasks/tabs-actions-732.md#log) · [Specification](spec.md) · [Plan](implementation-plan.md)

## Observed behavior

Focused command: `pnpm test packages/ui/src/molecules/tabs/Tabs.test.tsx packages/ui/src/lib/tabs-docgen.test.ts packages/ui/src/lib/tabs-css.test.ts packages/ui/src/lib/storybook-controls.test.ts`.

- **RED:** exit 1; 14 failed, 409 passed. The baseline had no rendered actions or docgen/Controls row, and forwarded a supplied node as a root attribute. The tests captured the pre-change server markup digest before implementation.
- **GREEN:** exit 0; 423 passed across 4 files. The slot follows the tab strip and both scroll controls, outside the tablist and the scroll area. Scrollable strips flex while the slot does not shrink. The active panel retained its markup, width contract and root parent. The production stylesheet emitted the token-backed gap, alignment and flex sizing utilities. With actions mounted after the initial render, both overflow controls paged the measured list without changing selection.
- **PRESERVE:** Default rendering and option combinations produced the same pre-change SSR digest across 49 no-slot cases. The original Radix arrow, focus and `aria-controls` behavior passed. With actions present, arrows looped through tabs; Tab reached the named action, Enter activated it, and the next Tab reached the active panel. Docgen and the installed Storybook extraction/enhancer kept a documented optional `ReactNode` row with no controller, default or injected arg.

## Integration

`trailing-actions` gained one `TabsProps.actions` usage; all 11 existing Tabs usages were re-pinned to the reviewed `types.ts` bytes. No convention or approval hash changed. The catalog points to v0.7. The JSON artifact changes only Tabs and the trailing-actions usage; the system Markdown and MCP examples were regenerated. The package fixture now passes a button to the packed Tabs public API; its execution belongs to T2.

| Command | Observed result |
| --- | --- |
| `pnpm props:docs` | Exit 0; regenerated the registry view. |
| `PYTHONDONTWRITEBYTECODE=1 python3 scripts/build_catalog.py` | Exit 0; 125 rows, 117 for UI, without a Python cache. |
| `pnpm artifact --write` | Exit 0; regenerated the JSON artifact after the catalog. |
| `pnpm system:docs` | Exit 0; regenerated the system reference. |
| `pnpm mcp:readme` | Exit 0; rebuilt MCP and regenerated its README examples. |
| `pnpm lint` | Exit 0; 1,172 files checked. |
| `pnpm props:check` | Exit 0; registry valid and view current. |
| `pnpm test:props` | Exit 0; 157 passed. |
| `pnpm typecheck` | Exit 0; root TypeScript and CLI, tokens, MCP and UI checks passed. |
| `pnpm test` | Exit 0; 5,036 passed across 173 files. |
| `pnpm test:artifact` | Exit 0; 123 passed. |
| `pnpm test:system` | Exit 0; 54 passed. |
| `pnpm system:check` | Exit 0; system Markdown current. |
| `pnpm test:mcp` | Exit 0; 110 passed. |
| `pnpm audit:prepass` | Exit 0; 105 units, 170 public exports/parts, 0 mismatches, 121 candidates. Tabs candidates cite its existing approved mask stylesheet and legacy state selectors, not new findings from the slot. |

**S1:** Passed the delegated DOM, production CSS and paging checks. **S2:** Passed the Radix keyboard and no-actions byte-parity checks. Browser geometry and live Controls, visual conformity, and the packed consumer matrix were **not evaluated** in T1. No worker-created scratch directory was needed. No token or dependency changes; nothing was published.
