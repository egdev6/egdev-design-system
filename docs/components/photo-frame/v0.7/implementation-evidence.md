# PhotoFrame v0.7 — implementation evidence

## Scope and authority

[S4/T14, L18–L19](../../../../odd/tasks/pulso-parity.md#log), the [approved source delta](../../../proposals/website-vi/t7-photo-frame.md), [spec](spec.md) and [plan](implementation-plan.md). This changes the scoped label and framed media recipes only; no PhotoFrame hook, JSX, API, stylesheet or token change.

| Row | Observed evidence |
| --- | --- |
| PF7-01 | The valid overlay keeps the same native figure and caption label, and the production UI CSS emits the 8px CSS diamond, local alpha matte and system colors. Invalid ratio/auto and blank-caption paths keep their fallback. The contrast calculation is analytical, not a sampled browser result. |
| PF7-02 | Production CSS emits the compact rotation and guarded framed hover settle; the caption is untouched by transforms. The only framed fingerprint difference is the exact list of inert Pulso-scoped classes. |
| PF7-03 | Native image, alternative text, ratio, fit, focal point and event tests pass; the level default and accented media do not get the framed motion recipe. |

## Foreground checks

- **RED:** `pnpm exec vitest run packages/ui/src/molecules/carousel packages/ui/src/atoms/photo-frame packages/ui/src/organisms/closing --maxWorkers=2 --no-cache --configLoader runner` exited 1. PhotoFrame had 4 failing tests, two public (matte/diamond, framed pose) and two compiled CSS. The combined run had 9 failures and 249 passes.
- **GREEN/PRESERVE:** Same command exited 0: PhotoFrame **100/100**, combined **258/258** across six files. The existing exact fingerprints for the framed cases now expect only the versioned scoped utility suffix, preserving all other bytes.
- `pnpm typecheck` exited 0 on retry after an indexed lookup in the fingerprint test was made explicit. `pnpm lint` and `pnpm test` exited 1 (concurrent lint diagnostics and TopBar/SectionNav/dock inventory test failures); no final diagnostics or test failures in PhotoFrame.

## Parent integration and remaining proof

- Registry source `packages/ui/src/atoms/photo-frame/types.ts`: refresh `PhotoFrameProps` usage rows `visual-treatment`, `aspect-ratio`, `image-caption`, `image-focal-point`, `image-fit`, `image-caption-placement` to `sha256:4cfaa6b028c6b7102eed0a3416093b101a4019d62710313478356ddfcd251125`. No convention or approval changes.
- Catalog: `scripts/catalog_data.py:81`. Regenerate catalog, naming docs and system artifacts through their parent-owned generators. The site still supplies a reserved ratio for a PhotoFrame overlay.
- **Visual conformity: Not evaluated.** Check actual matte and fallback, long and bright image captions, RTL/zoom, framed responsive bounds, prefers-reduced-motion and the Grafito baseline in the packed browser. No browser, capture, packed consumer or separately invoked artifact checks were run.
