# Closing v0.3 — implementation evidence

## Scope and authority

[S4/T14, L18–L19](../../../../odd/tasks/pulso-parity.md#log), the [approved source delta](../../../proposals/website-vi/t7-closing.md), [spec](spec.md) and [plan](implementation-plan.md). No CTA cloning or Button, Link, SectionShell or JSX change.

| Row | Observed evidence |
| --- | --- |
| CL3-01 | Three named native/Slot CTAs with explicitly leading icons appear once and in the supplied Tab order. The anchor keeps its destination; changing the media slot preserves CTA DOM identity. A supplied Button with no `iconPosition` still renders its icon last. |
| CL3-02 | Production CSS emits the wide Pulso gap and retains the unscoped wide and flex-wrap rules. Public rendering retains the narrow stack/gap and the no-media case. The tests do not infer actual line wrapping from CSS classes. |
| CL3-03 | `PulsoThreeActions` composes medium Buttons and a single-gutter host. Grafito keeps the previous grid/CTA recipes; the new gap rule requires the Pulso root and the wide condition. |

## Foreground checks

- **RED:** `pnpm exec vitest run packages/ui/src/molecules/carousel packages/ui/src/atoms/photo-frame packages/ui/src/organisms/closing --maxWorkers=2 --no-cache --configLoader runner` exited 1. Closing had 2 failing tests, public wide-gap selection and production CSS emission. Existing leading icon composition and default trailing Button icon remained available. The combined run had 9 failures and 249 passes.
- **GREEN/PRESERVE:** Same command exited 0: Closing **39/39**, combined **258/258** across six files.
- `pnpm typecheck` exited 0. `pnpm lint` and `pnpm test` exited 1 (concurrent lint diagnostics and TopBar/SectionNav/dock inventory test failures); no final diagnostics or test failures in Closing.

## Parent integration and remaining proof

- Registry source `packages/ui/src/organisms/closing/types.ts`: refresh `ClosingProps` usage rows `scene-media`, `heading-title`, `heading-level`, `heading-eyebrow`, `trailing-text-accent`, `section-lede`, `heading-title-variant` to `sha256:8b96e63e931b304af3a99450c9bcbfe7be75ae6e11f996d28da973175ea64f2a`. Do not change `icon-placement` or Button’s defaults for this component.
- Catalog: `scripts/catalog_data.py:120`. Regenerate catalog, naming docs and system artifacts through their parent-owned generators. The website must pass the leading icons on its actual CTA nodes and give Closing one usable-width wrapper.
- **Visual conformity: Not evaluated.** Match the real media/copy column, localized CTAs and fonts to measure wrapping, hit areas and the desktop gap. No browser, capture, packed consumer or separately invoked artifact checks were run.
