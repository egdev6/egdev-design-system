# HomeTemplate v0.6 — implementation plan

Status: Bounded implementation under [ODD T9 / S4 and L15](../../../../odd/tasks/pulso-parity.md#log); site verification and any issue publication remain separate.

- **Contract authority:** [v0.6](spec.md), [#670](https://github.com/egdev6/egdev-design-system/issues/670), [#645](https://github.com/egdev6/egdev-design-system/issues/645) and [#610](https://github.com/egdev6/egdev-design-system/issues/610).
- **Plan identity:** `contentSHA256: beece4583eb187a4770cb40c3d3a95aa3811b2f389c7f459cddbbbe38b291819`; SHA-256 of UTF-8 LF bytes from the `## 1. Authority and gates` line through EOF, including final LF; header metadata excluded.

## 1. Authority and gates

1. Recover L15's retry-and-warn and slot-local radial decisions and L16's source anchors. No change to token values, register semantics, Wave 2 glass, #585 budgets or previous HomeTemplate placement/atmosphere.
2. Use the existing decorative token only. If a new token is needed, stop the glow item for separate confirmation. Do not edit scripts, the prop-naming registry or packed artifacts. Report stale pins/registry usage hashes for their owners.
3. No new approval, release, site rollout or visual conformity is inferred from this plan or from passing source tests.

## 2. Edit surfaces

| Path | Responsibility |
| --- | --- |
| `packages/effects/src/ambient-background/tokenStartup.ts` and `useAmbientBackground.ts` | Private shared bounded scheduler and warning; defer particle construction until tokens are readable and preserve live props, motion, and disposal. |
| `packages/effects/src/home-template/useHomeTemplate.ts` | Reuse that scheduler for both palettes. Keep existing construction/render paths; update the light only with current successful projection and opacity. |
| `packages/effects/src/home-template/types.ts` and `HomeTemplate.tsx` | Remove the viewport filter; add the static register/preference-scoped radial recipe and one inert decorative SVG host within the existing vignette. |
| Existing focused HomeTemplate/AmbientBackground tests | Fail the mount-only read, silent exception and full-viewport glow before implementation; verify preservation. |
| `docs/components/home-template/v0.6/` | Contract, plan and observed verification; leave historical versions intact. |

No stylesheet, public React changes or edits to standalone Isotipo3D.

## 3. Design of the change

- Reuse the ambient parser and keep the isotipo hex check unchanged. One initial attempt, then two independent bounded opportunities. Stop scheduling after success or exhaustion. Subscribe to the owning window only while needed. Catch construction separately from style readiness so construction errors never trigger a token retry. Keep existing dev-only diagnostics separate from the new runtime startup warnings.
- Make the SVG an unpainted coordinate frame; its slot-sized rectangular child paints the existing decorative ink with a transparent radial falloff. Use native SVG geometry for the finite signed projection already used to draw the mark. Write only changed attributes on successful paint; zero the light with the mark. Do not measure the DOM again, add a render loop, add a filter, or change pointer/focus behavior.
- Keep the existing Pulso scene configuration that omits the legacy halo; reject descendant-only scope. Forced colors and reduced transparency hide the SVG; scope is inert in Grafito. Reduced motion uses the existing static draw path.

## 4. Test-first sequence

- **RED:** mock late/invalid computed values, stage frame/load and cleanup, force startup exceptions, and observe the absent retries/warnings and the still-filtered canvas with no slot light.
- **GREEN:** verify recovery on either trigger, load already complete, exact warning count and text, no resurrection after unmount, successful slot geometry, transparency/forced-colors rules in emitted utilities and no filter.
- **PRESERVE:** run the existing effects choreography/lifecycle, standalone halo and #585 suites and check the Grafito legacy scene arguments, mark and fallback. Keep four top-level layers and no behavior change from an inert SVG.

## 5. Checks and delivery

```sh
pnpm test packages/effects/src/home-template packages/effects/src/ambient-background packages/effects/src/atoms/isotipo3d
pnpm typecheck
pnpm lint
pnpm test
```

Record CSS utility emission from the focused glow case separately from packed/browser paint. Recheck the [v0.5 gate](../v0.5/decision-memo.md) only with a probe that measures presented scroll frames and long tasks under the approved scenario; otherwise request a fresh site trace. No RAF-only, static CSS or Lighthouse proxy passes that gate.
