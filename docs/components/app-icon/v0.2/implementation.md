# AppIcon v0.2 — implementation plan and evidence

## Scope and plan

Apply only the changes authorized in [T1 / S1–S4](../../../../odd/tasks/quorb-752.md) and documented in the [v0.2 delta](spec.md). The [#752 owner decision](https://github.com/egdev6/egdev-design-system/issues/752) approves the token and component scope; the [size convention receipt](../../../decisions/prop-naming-size-scale-752-approval.json) separately records L3 and pins the #761 predecessor. Neither is approval of new expected-design captures.

1. Publish one micro type recipe through the existing static theme and native build. Register the size in `cn()` so `text-micro` and foreground ink can coexist. Carry the #218 scale in the final 10px value, not as a second transform.
2. Add the spacing-backed `xs` CVA geometry and fallback type in `types.ts`. Select compact tracking in the hook only for a three-grapheme `xs` monogram. Keep the existing Surface, Radix image lifecycle, accessible names and JSX; no stylesheet, inline appearance or dependency. Show `ExtraSmall` and the four presets in `Sizes`.
3. Amend only the shared preset policy and AppIcon usage records. Rebase all four source pins from the reviewed `AppIconProps` file. Regenerate the catalog, prop reference, system artifact and MCP README; update Unreleased notes without changing versions.
4. Check the public component, installed Controls extraction and compiled CSS. Measure both registers in Chromium using the built UI styles and native tokens, without a consumer Tailwind compiler. Keep provider migration and visual approval out of scope.

## Observed evidence

- **RED:** The token suite failed 2 of 106 tests: no micro declarations and no `text-micro` output. The UI suite failed 7 of 5,152: missing `xs` frame classes for five monograms and missing `xs` in both metadata layers. The naming suite failed 1 of 178: the live policy still started at `sm`.
- **GREEN (tokens):** The rebuilt native stylesheet and Tailwind utility passed all 106 token tests. All 334 declarations were accounted for, with the original unscoped byte and token-value baselines preserved.
- **GREEN (UI):** All 5,152 unit tests and 1,124 Chromium Storybook tests passed. The AppIcon fallback uses the same spelling for the zero-tracking utility as NavList: the shorthand duplicate caused the optimized preview to group the selectors and fail NavList's existing CSS guard. Reusing the existing utility restored the guard without changing NavList or its test.
- **GREEN (built packages):** Chrome 148.0.7778.167 measured a 20×20px frame, 10px type, 12px leading and weight 600 for `AB` and `TVE` in Grafito and Pulso. Tracking resolved to 0px and −0.8px respectively. The fixture used only the built styles and native tokens.
- **GREEN (naming and artifacts):** All 178 naming and 128 artifact tests passed. The #761 precedent and its approval remain intact; the generated references incorporate #752. See [T1 verification](../../../../odd/tasks/quorb-752.md#tasks) for the full gate results.

The `md` default, existing sizes and image behavior retain their public test coverage. Visual conformity, manual assistive-technology behavior and Quorb migration are not established by these checks.
