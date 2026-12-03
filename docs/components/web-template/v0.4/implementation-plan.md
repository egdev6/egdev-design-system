# WebTemplate v0.4 — Pulso clearance implementation plan (#665)

**Authority:** The [v0.4 amendment](spec.md) records the [L10 contract decision](../../../../odd/tasks/pulso-parity.md#log). The separate T6a implementation handoff authorizes a bounded test-first CVA change, documentation and the checks below. The v0.3 document-canvas contract remains in effect.

## 1. Scope and responsibilities

Keep the existing host, slot-presence rule, main and skip behavior. Add one statically scanned root-register variant to the host CVA in `types.ts`, leaving the existing unscoped utility intact. Only Pulso drops the minimum; there is no register read or state in React. The consumer owns clearance after a fixed TopBar in Pulso. Demonstrate that guard in `CatalogPage` by starting with the viewport SectionShell and placing the page heading inside it.

## 2. Edit surfaces

| Path | Responsibility |
| --- | --- |
| `packages/ui/src/templates/web-template/types.ts` | Add the scoped CVA utility and document the first-content guard in English JSDoc. |
| `packages/ui/src/templates/web-template/WebTemplate.test.tsx` | Extend the existing host-class pin without weakening slot, landmark or skip checks. |
| `packages/ui/src/templates/web-template/WebTemplate.css.test.ts` | Use the production stylesheet build in memory to pin the emitted scope and default declaration. |
| `packages/ui/src/templates/web-template/WebTemplate.stories.tsx` | Document and illustrate who owns clearance in each register. |
| `docs/components/web-template/v0.4/` | Record the amendment, plan and observed validation; preserve the prior versions. |

No changes to TopBar, SectionShell, imports/exports, tokens, dependencies, scanners, shared artifacts or legacy CSS. No stylesheet. Refresh the shared source-revision receipts and generated artifacts in the parent handoff, not in this component slice.

## 3. Test-first verification

1. **RED:** Add the public render pin and emitted-CSS check. Preserve the unscoped class/declaration and confirm the new assertions fail on the absent Pulso reset.
2. **GREEN / preserve:** Add the root-scoped utility and rerun the same checks. Keep nullish and render-empty slot behavior, order, native props and skip focus.
3. **Required checks:** `pnpm test packages/ui/src/templates/web-template --no-cache --configLoader runner`, `pnpm typecheck`, `pnpm lint`, and plain `pnpm test`. Record only observed results in [implementation evidence](implementation-evidence.md).
4. **Separate browser follow-up:** In an authorized packed consumer without a Tailwind compiler, check a fixed TopBar followed by a viewport SectionShell with and without the Pulso root attribute. Verify the Pulso host contributes zero height and the section retains its own clearance, and compare the non-Pulso result against the baseline. This is not a new capture, bake-in, release or website change.
