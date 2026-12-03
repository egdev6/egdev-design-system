# Carousel v0.6 — implementation plan

- **Authority:** [v0.6 spec](spec.md), [T7 Carousel](../../../proposals/website-vi/t7-carousel.md), [S4/T14, L18–L19](../../../../odd/tasks/pulso-parity.md#log).
- **Plan identity:** `contentSHA256: 0c03d0f9c7e52a082c85f14032f59a4c1cf7a907ed6f6bdd6841e00b929a64b1`. SHA-256 of UTF-8 from `## 1. Authority and gates` through EOF, with LF line endings and the final LF.

## 1. Authority and gates

Keep v0.5’s native engine, motion limits, accepted identity, existing public types, markers and controls. Use the already delivered Pulso tokens. No new stylesheet, application selector, legacy edit or changes to TipCard. In a TipCard even the cover may carry readable text. Apply the authorized decorative-only strength to its backing, not the cover, and omit the track mask rather than clip content or focus. Record this safety limit and leave real browser/packed comparison separate.

## 2. Implementation surfaces

| Path | Responsibility |
| --- | --- |
| `packages/ui/src/molecules/carousel/types.ts` | Keep the existing rail's bookends and lookups; add root-scoped CSS basis, padding, compact margin, header/progress measure and paint-only TipCard backing. |
| `packages/ui/src/molecules/carousel/useCarousel.ts` | Feed the existing layout to header/progress CVA; leave all selection and scrolling unchanged. |
| `packages/ui/src/molecules/carousel/{Carousel.test.tsx,Carousel.css.test.ts}` | Public layout/accepted identity and compiled production selectors; regress default, full-width and non-emphasized rail. |
| `packages/ui/src/molecules/carousel/Carousel.stories.tsx` | Full-width Pulso story in its own document alongside the existing rail stories. |

## 3. Sequence and checks

1. **RED:** Assert the constrained rows and rail geometry in public markup; expect the production scan to lack the scoped basis and preference/acceptance-guarded backing rules.
2. **GREEN:** Override the existing private basis using the approved responsive tokens, reserving room for focus. Keep the same flex bookends and scrollbar; use the settled-neighbor value on a pointer-inert pseudo-element behind TipCard’s contents, never on a slide or its media/caption.
3. **PRESERVE:** Run the existing public Carousel cases, including controlled rejection, keyboard, drag, focus, empty/terminal cases and action independence. Run the focused directories, typecheck, lint and plain test suite. Parent refreshes registry hashes and generated artifacts. Verify viewport geometry and paint in a matched browser/packed consumer before claiming visual parity.
