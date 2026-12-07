# Pressable v0.1 implementation evidence

**Scope:** [#741](https://github.com/egdev6/egdev-design-system/issues/741), [ODD T1–T2, S1–S2 and L1–L3](../../../../odd/tasks/pressable-741.md#log), [contract](spec.md), and [plan](implementation-plan.md).

## T1 local component evidence

T1 implemented the component at its local entry. The package barrel, production CSS entry, catalog, registry and generated assets were unchanged at that point.

| Criterion | Observed result |
| --- | --- |
| PR-01 / S1–S2 | A named native button receives its DOM ref and activates by click, Enter and Space without implicit submission. Explicit submit participates in a named form. Pointer down, move, up and cancel preserve the target and pointer ID. |
| PR-02 / S1–S2 | A required label names decorative content. Native naming and ARIA props pass through, including the precedence of `aria-labelledby`. A three-reading compact GaugeGroup renders inside decorative SVG without exposing meters to role queries. |
| PR-03 / S2 | Radix Slot keeps one link, its semantics, class composition, child-first handler order and both refs. Disabled native buttons leave Tab order and do not activate; disabled slotted links leave Tab order and cancel bubbling click and auxiliary click. |
| PR-04 / S2 | Both outlines keep the content-fit, surface-free class recipe. In-memory Tailwind compilation with the token source emits the runtime focus shadow, the four forced-color outline utilities and motion-safe translation. The test does not compile the package's production entry or prove browser behavior. |

**RED:** The focused run exited 1; all 11 tests reported the absent local Pressable export. The first implementation run exposed that the CSS compiler places media rules outside each candidate block. The test now checks the enclosing media conditions separately from the declarations. **GREEN:** The final focused run passed all 11 tests.

| Exact command | Final observed result |
| --- | --- |
| `pnpm test packages/ui/src/primitives/pressable/Pressable.test.tsx --no-cache` | Exit 0; 1 file, 11 tests passed. |
| `pnpm typecheck` | Exit 0; root and workspace type checks passed. |
| `pnpm lint` | Exit 0; 1,185 files checked, no fixes applied. |

No shared runtime code changed in T1, and no browser or packed-consumer proof was collected.

## T2 integration after the 0.28.0 release merge

L3 uses `radius?: PressableRadius`, default `md`, with `full` for square orb content. Both presets match Surface's token-backed utilities. The reviewed `label`, `asChild` and `radius` usages reuse approved conventions without changing their approval receipts. `@egdev/ui` exposes the component and the two public types only. Production CSS scans the recipe and Storybook scans the story layout separately.

**RED → GREEN:** `pnpm test packages/ui/src/primitives/pressable/Pressable.test.tsx --no-cache` exited 1 with two expected failures: `radius="full"` still rendered the default rounded class and `radius="md"` leaked to the DOM. After the rename it exited 0 with all 11 tests passing, including native activation, Slot and refs, disabled behavior and focus utilities.

The catalog was regenerated before the artifact. The published artifact contains 194 components, 119 UI catalog rows, 218 naming conventions, 175 enums and 96 enum-backed recipe axes. The MCP invariants cover 833 enum values. Docgen and the registered Controls pipeline recognize the required text label, `asChild` boolean default, `md`/`full` select and non-editable children without diagnostics. In-memory compilation of the **production** CSS entry emits the runtime focus shadow, all four forced-color outline utilities and both guarded feedback translations.

| Exact command | Final observed result |
| --- | --- |
| `pnpm props:docs` | Exit 0; generated view refreshed. |
| `PYTHONDONTWRITEBYTECODE=1 python3 scripts/build_catalog.py` | Exit 0; 127 rows across all packages. |
| `pnpm artifact --write` | Exit 0. |
| `pnpm system:docs` | Exit 0. |
| `pnpm mcp:readme` | Exit 0; examples and response digests refreshed. |
| `pnpm lint` | Exit 0; 1,185 files checked. |
| `pnpm props:check` | Exit 0; registry valid and view current. |
| `pnpm test:props` | Exit 0; 157 tests passed. |
| `pnpm typecheck` | Exit 0; root and workspace types checked. |
| `pnpm test` | Exit 0; 175 files, 5,077 tests passed. |
| `pnpm test:artifact` | Exit 0; 125 tests passed. |
| `pnpm test:system` | Exit 0; 54 tests passed. |
| `pnpm system:check` | Exit 0; generated reference current. |
| `pnpm test:mcp` | Exit 0; 110 tests passed. |
| `pnpm audit:prepass` | Exit 0; 107 units, 172 React exports/parts, 0 mismatches and 122 candidates. |

An earlier plain suite run hit the Tabs production CSS test's 30-second timeout. The same test passed in isolation and the final plain suite passed without changing Tabs or the timeout.

**Browser:** The portable `CompactOrb` story and real preview CSS rendered in Chromium 159 on Pulso (56 × 56 CSS px) and Grafito (about 44.8 × 44.8 CSS px). Both showed three arcs and a visible keyboard focus ring, toggled the separate readings on press, and showed the forced-colors outline. Press translated the root when motion was allowed and stayed still when reduced motion was set before loading the story. The headless browser did not match `(hover: hover)`; the hover rule was checked in emitted CSS only. Rest, focus-visible and forced-colors focus-visible captures are in `/var/tmp/pressable-741-shots/`; the fixture removed its other scratch directories. The captures are evidence, not an approved visual reference.

**Still for T3:** Packed React 18/19 consumer execution and the live Storybook manager Controls are separate checks. The package inventories and packed ref assertions are updated but their full suites were not run in T2.
