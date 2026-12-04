# Icon v0.6 — implementation plan

**Scope:** [S9, L5](../../../../odd/tasks/quorb-requests-676-677-682.md#log) (task T7), consumer request [#676](https://github.com/egdev6/egdev-design-system/issues/676). Follow the owner decision to include plans in the implementation commit and review in the PR. [Contract](spec.md). No token, dependency, remote mutation or independent visual approval. Unit order: this change lands before [Sidebar v0.5](../../sidebar/v0.5/implementation-plan.md), whose toggle consumes the two names.

| File / unit | Change |
| --- | --- |
| `types.ts` | Add `'panel-left-close'` and `'panel-left-open'` to `IconName`; update the union comment and the `IconProps.name` description to say 54 names. `name` stays required, `@control select`, no default; CVA, props and defaults unchanged. |
| `icon-paths.ts` | Add the two descriptor arrays from the [contract](spec.md#6-appearance) to the exhaustive record. Update the header to 25 Foundation + 26 Lucide + 1 derived + 2 Quorb panel glyphs = 54, and record that the two are owner-supplied (S9/L5), not Lucide's `panel-left-*`. |
| `Icon.test.tsx` | Move the inventory from 52 to 54 names, including the public type equality and the Gallery. Add public render cases for the S9 strings, passive behavior, same-root swaps and no transform in LTR and RTL. Capture RED before implementation. |
| `Icon.stories.tsx` | Update the English count and note that directional glyphs, including the panel pair, are physical. The Gallery already iterates the descriptor record, so it shows both names; no story is added or renamed. |
| `useIcon.ts`, `Icon.tsx`, `index.ts` | Unchanged. The hook passes descriptor attributes as data. |

Keep the six meaningful files plus the spec-named `icon-paths.ts` module. No stylesheet.

**Test-first sequence.** Add the checks, run the focused Icon and Sidebar files and `pnpm typecheck` in RED (failures must be the missing glyphs and the 52-name inventory, not setup errors), add the union and data, then rerun the same commands in GREEN.

```sh
pnpm exec vitest run packages/ui/src/atoms/icon/Icon.test.tsx packages/ui/src/organisms/sidebar/Sidebar.test.tsx --maxWorkers=2 --no-cache --configLoader runner
pnpm typecheck
pnpm lint
```

**Parent-owned integration** (not edited here): `packages/ui/src/lib/storybook-docgen.test.ts` and `storybook-controls.test.ts` (52-name fixtures and the `IconProps.name` description), `scripts/design-system-artifact.test.mjs` (same description), `scripts/catalog_data.py` and the generated catalog files, `skills/_shared/prop-naming.json` and `docs/prop-naming.md` (Icon usage text and the four `IconProps` source revisions), regenerated system artifact and MCP examples, package SSR and consumer fixtures, and the Unreleased changelog entries. The [evidence](implementation-evidence.md#parent-owned-integration) lists the exact lines.
