# GaugeGroup v0.2 — implementation evidence

**Scope:** [#677](https://github.com/egdev6/egdev-design-system/issues/677), [T2, S5–S6](../../../../odd/tasks/quorb-requests-676-677-682.md#specs) and [owner decision L2](../../../../odd/tasks/quorb-requests-676-677-682.md#log). See the [spec](spec.md) and [plan](implementation-plan.md). S5–S6 are implemented locally; shared integration (S8) and PR review are separate.

## Observed checks

| Check | Command | Result |
| --- | --- | --- |
| RED | `pnpm exec vitest run --no-cache --configLoader runner packages/ui/src/molecules/gauge-group/GaugeGroup.test.tsx` | Exit 1: 17 failed, 34 passed. v0.1 rejected one reading and all numeric sizes, did not visually hide the list, and reported the old tuple and size validation messages. |
| GREEN / PRESERVE | `pnpm exec vitest run --no-cache --configLoader runner packages/ui/src/molecules/gauge-group/GaugeGroup.test.tsx` | Exit 0: 51 passed, including after test-format fixes. Public roles, cue IDs/descriptions, unavailable slots, 1–3 readings, exact validation errors, diameter inputs and preset/32 px geometry inputs were exercised. |
| Existing emitted CSS regression | `pnpm exec vitest run --no-cache --configLoader runner packages/ui/src/lib/storybook-css.test.ts -t 'compiles GaugeGroup slot and shared-center geometry'` | Exit 0: 1 passed, 129 skipped by filter. In-memory Storybook preview compiled the shared arc recipe and the existing preset slot/center rules. This assertion does not inspect the new numeric declarations. |
| Types | `pnpm typecheck` | Exit 0 on rerun after an exit 2 during parallel work on Field, FieldMessage, NavList and Sidebar. No GaugeGroup type errors. |
| Lint | `pnpm lint` | Latest exit 1: three out-of-scope errors in `packages/ui/src/molecules/nav-list/NavList.tsx:53` and `packages/ui/src/molecules/nav-list/types.ts:302` (format), and `packages/ui/src/organisms/sidebar/Sidebar.test.tsx:1` (import order). Initial GaugeGroup test formatting and explicit-boolean errors were corrected. |

The DOM assertions check the static utility and custom-property contract and discover the hidden list and each reading through role/description queries. They do not prove browser-computed sizing, 32 px legibility, actual assistive-technology output or visual parity. Browser, screen reader, installed Storybook widget and packed React consumer checks are **Not evaluated**. No new expected-design capture or approval is claimed.

## Parent integration: registry and shared checks

The naming decision is recorded separately in L2. Proposed exact registry serialization for `hideList` below; the hash identifies the candidate convention text, not an additional approval receipt. Bind the exact payload to the recovered owner scope when recording it. It is not an alias of `hideLabel`.

```json
{
  "id": "visually-hidden-list",
  "name": "hideList",
  "meaning": "Visually hides a passive reading list while preserving it and its per-reading semantics in the accessibility tree.",
  "whenToUse": "A visible measurement diagram needs a compact presentation without a visible list of its independent readings.",
  "avoid": "Removing readings, hiding them from assistive technology or replacing them with an aggregate measurement.",
  "status": "approved",
  "aliases": [],
  "exceptions": [],
  "approval": {
    "reference": "odd/tasks/quorb-requests-676-677-682.md#log",
    "scope": "convention:visually-hidden-list",
    "contentHash": "sha256:b34df7baba128cbcca7eb90ff88805c3468252b06624601bf9bce48b4f7f5b3b"
  },
  "usages": [
    {
      "component": "GaugeGroup",
      "type": "boolean",
      "status": "existing",
      "source": {
        "path": "packages/ui/src/molecules/gauge-group/types.ts",
        "symbol": "GaugeGroupProps",
        "revision": "sha256:4d66990850b03a7fc6bdf88b541005c0876f68d803c8cba65790a3a285ba158e"
      }
    }
  ]
}
```

- `preset-dimensions`: update only GaugeGroup's usage type to `GaugeGroupSize | number`; this is finite positive CSS pixels with invalid numeric fallback to `md`, not scope expansion for any other component or a change to the convention hash. `collection-items`: update its GaugeGroup usage type to `GaugeGroupItems (readonly tuple of one, two or three readings)`.
- Re-pin all ten usages from `sha256:a7cb32f082fd1cf5f46a173656ad1e36f4636e14626501ee6648b4c9f4086dc9` to `sha256:4d66990850b03a7fc6bdf88b541005c0876f68d803c8cba65790a3a285ba158e` after reviewing the symbols in `packages/ui/src/molecules/gauge-group/types.ts`:
  - `GaugeGroupProps`: `accessible-name`, `collection-items`, `decorative-center-content`, `preset-dimensions`.
  - `GaugeGroupRing`: `accessible-name`, `primary-value`, `measurement-text-equivalent`, `consumer-selected-condition`, `condition-description`, `unavailable-measurement-message`.
- Extend the `GaugeGroupProps` source coverage in `scripts/prop-naming.test.mjs` with `visually-hidden-list`; regenerate `docs/prop-naming.md` from the registry.
- Re-pin `packages/ui/src/lib/storybook-docgen.test.ts` and `packages/ui/src/lib/storybook-controls.test.ts`: `size` has `control: false` with a mixed-union reason and default `md`; `hideList` has a boolean control and default `false`. Retain the native protections and other rows.
- Replace obsolete one-reading and numeric-size `@ts-expect-error` fixtures in `scripts/package-consumption.test.mjs` with positive coverage and invalid count/size type negatives. Extend package/CSS checks (`scripts/package-exports.test.mjs`, `packages/ui/src/lib/storybook-css.test.ts`) for the numeric diameter, proportional declarations and visually hidden utility; keep the preset assertions.
- Re-pin the GaugeGroup entry in `scripts/catalog_data.py` to this v0.2 spec and regenerate `docs/CATALOGO.md`, `docs/catalog.json` and the `packages/system` artifacts. No additional public export, stylesheet import or static-source inventory line is needed.
