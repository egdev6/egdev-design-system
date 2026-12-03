# Carousel v0.6 — implementation evidence

## Scope and authority

[S4/T14, L18–L19](../../../../odd/tasks/pulso-parity.md#log), the [approved source delta](../../../proposals/website-vi/t7-carousel.md), [spec](spec.md) and [plan](implementation-plan.md). No public API, stylesheet, token or TipCard change.

| Row | Observed evidence |
| --- | --- |
| CR6-01 | Public rail owns the scoped basis and usable row without remounting the track or its accepted slide. Production UI CSS emits the bounded basis, compact/desktop tokens, compact gap and logical block padding. The original bookends and platform scrollbar still apply. |
| CR6-02 | Compiled CSS limits .65 brightness to the pointer-inert TipCard backing pseudo-element. It defaults to absent; the positive selector excludes current and focus-within and is preference-gated. No filter or mask is applied to the cover or to the slide. TipCard cover pixels can carry post text and therefore remain unfiltered. |
| CR6-03 | Public tests retain labels, focus, acceptance, empty state and the original classes outside rail. The original unscoped basis passed the CSS regression; all new appearance rules require the Pulso document. |

## Foreground checks

- **RED:** `pnpm exec vitest run packages/ui/src/molecules/carousel packages/ui/src/atoms/photo-frame packages/ui/src/organisms/closing --maxWorkers=2 --no-cache --configLoader runner` exited 1. Carousel had 3 failing tests: the public scoped row and the two compiled CSS checks. The combined run had 9 failures and 249 passes.
- **GREEN/PRESERVE:** Same command exited 0: Carousel **119/119**, combined **258/258** across six files. The initial candidate was corrected for emitted CSS selector serialization (`::before` and an unquoted attribute), without changing the selector requirements.
- `pnpm typecheck` exited 0 on retry after correcting an owned PhotoFrame test’s indexed lookup. `pnpm lint` exited 1 with 16 findings only in the concurrent Button, SectionNav, TopBar and Surface files. `pnpm test` exited 1: 5,131 passed, 7 failed (4 SectionNav, 2 TopBar expectations in the shared CSS test, 1 dock token inventory in `cn.test.ts`). No failures in the Carousel directory.

## Parent integration and remaining proof

- Registry source `packages/ui/src/molecules/carousel/types.ts`: refresh `CarouselProps` and `CarouselItem` usage rows to `sha256:40c35b497aa4b910f3f6e8902fc86c72cdaefc638a1065833f5a8ab0c1a65292`. IDs: `primary-value` and `accessible-name` for both symbols; `initial-uncontrolled-value`, `interactive-value-change`, `visual-treatment`, `collection-items`, `localized-messages`, `trailing-actions`, `carousel-track-layout` for Carousel only. No convention or approval changes.
- Catalog: `scripts/catalog_data.py:97`. Regenerate catalog, naming docs and system artifacts through their parent-owned generators. In the website, keep the rail unwrapped and the surrounding groups on the shared usable row.
- **Visual conformity: Not evaluated.** Match the real Tips art, labels, focus, RTL, scroll endpoints, preference variants and off-register footprint with shipped CSS. No live browser, visual capture, packed consumer or separately invoked artifact checks were run. The reference mask and raster-image dimming are not claimed.
