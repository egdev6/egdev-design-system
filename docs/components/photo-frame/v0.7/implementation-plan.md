# PhotoFrame v0.7 — implementation plan

- **Authority:** [v0.7 spec](spec.md), [T7 PhotoFrame](../../../proposals/website-vi/t7-photo-frame.md), [S4/T14, L18–L19](../../../../odd/tasks/pulso-parity.md#log).
- **Plan identity:** `contentSHA256: 8dc591b921970e84b11f1fc167870d7f865decc352c80abc15c07d16600d8ae8`. SHA-256 of UTF-8 from `## 1. Authority and gates` through EOF, with LF line endings and the final LF.

## 1. Authority and gates

Use the existing caption normalization, single figcaption and Surface fallback. Do not add a stylesheet, inline appearance, measurement, token, variant, marker or public prop. Keep the Grafito recipes and passive semantics. Real contrast/frame geometry and visual approval are separate from compiled CSS.

## 2. Implementation surfaces

| Path | Responsibility |
| --- | --- |
| `packages/ui/src/atoms/photo-frame/types.ts` | Add scoped CVA for in-flow overlap and matte/diamond, guarded framed rest/hover and fallback behavior; document existing options. |
| `packages/ui/src/atoms/photo-frame/{PhotoFrame.test.tsx,PhotoFrame.css.test.ts}` | Assert public label/pose scope, native preservation and real CSS emission. Extend only the two existing framed HTML fingerprints with the exact inert Pulso utility suffix. |
| `packages/ui/src/atoms/photo-frame/PhotoFrame.stories.tsx` | Reuse the document preview for a framed Pulso caption and keep the existing portrait example. |

## 3. Sequence and checks

1. **RED:** Render valid overlay and framed examples through public props and assert constrained part placement, matte/marker and framed hover. Compile the production UI stylesheet and require the guarded declarations.
2. **GREEN:** Bound overlap by the existing width fraction and one-line budget; use the approved local matte and a CSS diamond while leaving the opaque Surface available. Set rotation/scale only on framed media, with the existing spring/300ms tokens and the responsive, fine-pointer and motion guards.
3. **PRESERVE:** Run all existing ratio/fit, caption, render identity and image/ARIA tests, including no extra focus target. Run focused, typecheck, lint and plain test suite. Parent refreshes usage hashes and generated outputs. Compare pose/crop, reflow, matte over white/failed photos and the unregistered baseline before visual adoption.
