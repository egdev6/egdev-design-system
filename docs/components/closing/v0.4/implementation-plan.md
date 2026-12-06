# Closing v0.4 — implementation plan

- **Authority:** [#737](https://github.com/egdev6/egdev-design-system/issues/737), [T1 / S1–S2](../../../../odd/tasks/closing-show-737.md#specs), and the [L1 owner request](../../../../odd/tasks/closing-show-737.md#log).
- **Plan identity:** `contentSHA256: 8ffb289642d9edcb9651b2ee7354c12a19855a7448e9744518429b5cc92f2335`. SHA-256 of UTF-8 from `## 1. Authority and scope` through EOF, including the final LF.

## 1. Authority and scope

Apply the bounded Pulso typography fix recorded in the request, following the [spec delta](spec.md). Keep the existing heading wrapper and Heading, accessible rank and name, CTA/media composition, and copy layout. No new Radix behavior, Material recipe, stylesheet, token, or dependency.

## 2. Implementation surfaces

| Path (under `packages/ui/src/organisms/closing/`) | Responsibility |
| --- | --- |
| `types.ts`, `useClosing.ts` | Select Hero's static wrapper utility using the recipe Closing already normalizes. Keep base wrapper classes and the existing per-part `cn()`. |
| `Closing.test.tsx` | Assert the selector is present on the wrapper of the public `show` Heading. Preserve default/explicit `hero`, rank, ID, accent, markup, and rerender behavior. |
| `Closing.stories.tsx` | Document the Pulso limit without changing story fixtures. |

`Closing.tsx`, `index.ts`, and the colocated `Closing.css.test.ts` stay unchanged. These roles remain in place; **no stylesheet**.

## 3. Sequence and checks

1. **RED:** Run the focused Closing suite with the scoped class assertion before changing the recipe.
2. **GREEN / PRESERVE:** Set the utility on `show` and rerun the focused suite. Verify the emitted rule and browser font size with production CSS, compare it with the original Pulso and Grafito recipes, and check fit against the consumer's measured word widths at 1300–1920 CSS px.
3. Run `pnpm typecheck` and `pnpm lint`. Leave shared CSS assertions, catalog and artifact refreshes, and the packed consumer and release checks to parent integration.
