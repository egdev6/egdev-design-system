# Closing v0.3 — implementation plan

- **Authority:** [v0.3 spec](spec.md), [T7 Closing](../../../proposals/website-vi/t7-closing.md), [S4/T14, L18–L19](../../../../odd/tasks/pulso-parity.md#log).
- **Plan identity:** `contentSHA256: a0692b1f431bb12b440adaff17ca5ba5794abfa73e11d4c6617333ce04a5015a`. SHA-256 of UTF-8 from `## 1. Authority and gates` through EOF, with LF line endings and the final LF.

## 1. Authority and gates

Change only the wide media-grid gap in the component. Demonstrate explicit leading icons and natural wrapping through supplied children; do not change Button, rewrite its default, force a breakpoint for the third control or reorder children. The website separately applies the correct usable wrapper and supplied CTAs. No new token, stylesheet, API or dependency.

## 2. Implementation surfaces

| Path | Responsibility |
| --- | --- |
| `packages/ui/src/organisms/closing/types.ts` | Put the token-backed gap in the existing media CVA and document the supplied composition. |
| `packages/ui/src/organisms/closing/{Closing.test.tsx,Closing.css.test.ts}` | Check scope, native/Slot action order and focus in the public component, and actual production CSS. Pin the default trailing icon behavior with an unconfigured supplied Button. |
| `packages/ui/src/organisms/closing/Closing.stories.tsx` | Show three medium Button anchors with explicit start icons in an isolated Pulso document and single-gutter host. Preserve the other examples. |

## 3. Sequence and checks

1. **RED:** Assert only the wide split-grid case emits the scoped gap, and the actual production scan emits that rule. The CTA composition and its visual wrapping rule already exist.
2. **GREEN:** Extend the existing media CVA with the wide gap; retain the old classes outside the scope. Add the Pulso composition story using the existing Button API.
3. **PRESERVE:** Verify no-media and narrow recipes, title variants, supplied child order and default Button icon side. Run focused, typecheck, lint and plain test suite. Parent integrates hashes/artifacts and measures x=120, actual wrap, touch targets and Grafito in the matched browser and packed consumer.
