# Pressable v0.1 implementation plan

**Scope:** [ODD T1–T2, S1–S2 and L2–L3](../../../../odd/tasks/pressable-741.md#log), [Pressable v0.1](spec.md). L2 selected a new primitive and L3 aligned its `radius` prop with `corner-radius`. The plan ships alongside the implementation; no token or dependency changes.

| File (under `packages/ui/src/primitives/pressable/`) | Responsibility |
| --- | --- |
| `types.ts` | Native/slotted props and ref contracts, owned prop control metadata, static CVA for neutral chrome, Surface's `md`/`full` radius utilities, focus and motion. |
| `usePressable.ts` | Resolve default native type, naming fallback and root classes; derive disabled activation prevention for Slot. |
| `Pressable.tsx` | Render the native button or Slot with the model and forwarded ref. |
| `Pressable.test.tsx` | Test public behavior before implementation: naming, keyboard/form/pointer, Slot, disabled, refs, radius and non-paint utilities. Compile isolated candidates against the token theme; check the production stylesheet separately. |
| `Pressable.stories.tsx` | Default, disabled and slotted examples, a circular three-reading GaugeGroup disclosure and a rounded tile whose content supplies its own Material. |
| `index.ts` | Named component and type exports for the local unit. |

**No stylesheet.** Use the existing radius, focus and motion tokens. Do not touch the GaugeGroup rendering or Button/IconButton behavior. No new runtime module is needed.

T2 exposes the primitive from `@egdev/ui`, scans its recipe in the production stylesheet and its example layout in Storybook, records reviewed naming usages, and publishes the catalog row in the generated system references. Regenerate the catalog before the system artifact. Keep the recipe and model private.

Verify the focused Pressable tests, docgen and Controls metadata, package inventories and emitted CSS. Check the registry and generated references, and inspect the orb in both themes with keyboard focus. See [implementation evidence](implementation-evidence.md) for observed results and the remaining T3 checks.
