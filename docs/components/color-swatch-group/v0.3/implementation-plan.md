# ColorSwatchGroup v0.3 — implementation plan

**Scope and authorization:** [#710, owner triage](https://github.com/egdev6/egdev-design-system/issues/710#issuecomment-7435863337), [ODD T1 / S1–S2 and L2](../../../../odd/tasks/quorb-710.md#log). Keep this plan with the [spec snapshot](spec.md) and the implementation; no publication is implied.

## Component responsibilities

| File in `packages/ui/src/molecules/color-swatch-group/` | Plan |
| --- | --- |
| `types.ts` | Extend the existing public props with `size` and `hideValue`; document their real defaults with select and boolean metadata. Add static CVA maps for the existing row/group gaps, both targets, patch, ring, spectrum and output. |
| `useColorSwatchGroup.ts` | Consume both props before native forwarding, default them to `md` and `false`, and pass them to the owning CVA parts through `cn()`. Keep value filtering, accepted state, events and `aria-live` unchanged. |
| `ColorSwatchGroup.tsx` | Keep JSX, Radix structure and the same mounted native output unchanged. |
| `ColorSwatchGroup.test.tsx` | Exercise both props via the public barrel. Pin compact dimensions, gaps, ring and focus invariants; verify that a hidden output keeps the same polite status for accepted updates and that omitted props preserve the current look and semantics. |
| `ColorSwatchGroup.stories.tsx` | Document compact and hidden-value usage in English. Keep the existing default presentation unoverridden. |
| `index.ts` | Keep named exports unchanged; the exported props type gains both optional members. |

The default hit area is `size-14`, while the visible circle is `size-12`. Step both down together for `sm` so the ring follows the circle and both outline treatments keep their current clearance. Use the existing `sr-only` pattern on the output itself, not conditional mounting or a second live region. **No stylesheet** or additional internal module. No token, dependency, Radix behavior, theme, color-patch exception or root-class contract change.

## Verification and integration

1. **RED → GREEN:** run `pnpm test packages/ui/src/molecules/color-swatch-group/ColorSwatchGroup.test.tsx` with the contract tests before and after the component change. Then run `pnpm typecheck` and `pnpm lint`. Record counts, failures and limitations in [implementation evidence](implementation-evidence.md).
2. **Parent integration (T3):** record reviewed registry usages and refresh their source evidence, regenerate the shared registry view, catalog and system data, and update any shared test pins. Keep historical receipts and old spec versions intact. The naming proposal is separate from global convention approval.
3. **Separate evidence:** emitted CSS and the packed consumer without Tailwind, installed docgen/Controls behavior, browser layout and rings in Grafito and Pulso, and real assistive-technology output are not proved by the focused DOM tests. No browser, build, distribution or release work is part of this plan's delegated checks.
