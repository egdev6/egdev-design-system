# Flag v0.1 implementation plan

**Scope:** [ODD T1, S1–S2 and L2](../../../../odd/tasks/flag-740.md#log), [Flag v0.1](spec.md). The owner authorized the new atom and limited artwork exception and waived separate plan approval for this change. The plan ships with the implementation; it authorizes no token/dependency change, new public behavior in LanguageSwitcher, or release.

| File | Responsibility |
| --- | --- |
| `types.ts` | `FlagCode`, `FlagProps`, code select metadata, static frame and SVG CVA recipes. |
| `useFlag.ts` | Check the closed artwork set, select its paths and derive decorative attributes and composed classes. |
| `Flag.tsx` | Render the span and its one inline SVG from the hook. |
| `Flag.test.tsx` | Public artwork, unsupported input, passivity, sizing, hidden-label composition and compiled CSS. Test behavior before implementing it. |
| `Flag.stories.tsx` | Required-code stories for Spain and the United Kingdom. |
| `index.ts` | Named component and type exports only; re-export in the package barrel. |
| `flag-artwork.ts` | Internal, hand-authored path and fill data keyed by code. No JSX and no public export. |

**No stylesheet.** Add only the static Flag source to the production CSS entry. Use the existing spacing, radius and hairline tokens; keep forced-color adjustment local to the SVG and use the system outline on the frame. The DOM remains predictable for SSR: no measuring, external resources or IDs.

Replace the emoji in the existing LanguageSwitcher FlagsOnly story with Flag, without changing LanguageSwitcher or Chip runtime code. Add the scoped policy in `AGENTS.md` and the shared contract; add a file/subject-specific scanner exception only if the existing scanner flags the artwork.

Record the proposed naming usage against the final source bytes and generate the registry view. Update the catalog source and generate the catalog before regenerating the system artifact, Markdown and MCP README. Update the export, metadata and downstream pins only where the new public API affects them. Add Unreleased notes to UI and System, and MCP if the generated README changes.

Run the delegated unit, lint, type, registry, artifact, system, MCP and prepass checks; record actual results in [implementation evidence](implementation-evidence.md). If available, inspect the real artwork with the production stylesheet in Chromium at native Chip size on Grafito and Pulso; keep observed captures separate from any approved expected design. Full Verify (including the package/consumer matrix and live Storybook) stays with T2.
