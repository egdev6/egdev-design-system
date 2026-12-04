# Field v0.7 — implementation evidence

**Scope:** [#682](https://github.com/egdev6/egdev-design-system/issues/682) / [ODD T3, S7, L2](../../../../odd/tasks/quorb-requests-676-677-682.md#log). See the [spec](spec.md), [plan](implementation-plan.md) and [FieldMessage evidence](../../field-message/v0.3/implementation-evidence.md).

## Observed checks

- **RED:** `pnpm test packages/ui/src/atoms/field-message/FieldMessage.test.tsx packages/ui/src/molecules/field/Field.test.tsx` exited 1 before implementation: 6 failed, 73 passed. Field's four failures could not find the path or accessible link; the old root forwarded the new prop instead of rendering it.
- **GREEN:** The identical command exited 0 with 79 passed across two files (62 Field, 17 FieldMessage). The public tests verify the exact child-first, deduplicated description order with hint/counter/aside, then error/counter/aside, stable ids through the update and removal of the aside id when omitted. They also verify tab order and button activation after Input, Checkbox and Switch, using the published components without handwritten system classes.
- **PRESERVE:** `pnpm typecheck` exited 0, including the consumer type assertions for both string message props. The existing focus, validity, readout, counter, layout and disabled ownership tests pass. `pnpm lint` exited 0 on the final run (1,126 files). Earlier lint runs identified naming, keyed-fixture and formatting issues fixed in this slice, and temporary NavList and Sidebar diagnostics resolved in their separate slices.
- **Issue recovery:** `gh issue view 682 --comments` exited 0 without output. `gh issue view 682 --comments --json title,body,comments,url` retrieved the issue body and zero comments; the design decision is recovered from L2.

`WithAside` demonstrates a settings path, a documentation link and a supplemental reset. The user can also enter the default manually. Browser layout, computed disabled styling, real Controls, packed React 18/19 use, screen-reader speech and visual conformity are **Not evaluated** by these checks.

## S8 integration handoff

The shared files were not edited in this slice. Bind the following exact candidate convention to the owner's L2 scope during integration. The digest identifies the candidate content; it is not evidence of additional approval.

```json
{
  "id": "field-aside",
  "name": "aside",
  "meaning": "Consumer-supplied rich secondary description for one form control, independent of validation.",
  "whenToUse": "Field needs supplemental links, buttons or code that remain associated with the control and visible with a validation error.",
  "avoid": "Control labels, validation errors, a replacement for the text hint, or the only route to an action.",
  "status": "approved",
  "approval": {
    "reference": "odd/tasks/quorb-requests-676-677-682.md#log",
    "scope": "convention:field-aside",
    "contentHash": "sha256:1641ec4d22739ad9cba4201147cc1643c9b91b7a30f33f7c09b053cb292b6392"
  },
  "aliases": [],
  "exceptions": [],
  "usages": [
    {
      "component": "Field",
      "type": "ReactNode",
      "status": "existing",
      "source": {
        "path": "packages/ui/src/molecules/field/types.ts",
        "symbol": "FieldProps",
        "revision": "sha256:924f4a6d7980b4fbfa264b6fcb7e0eea81b4b1e8896a3e3bd2f736f3d08cd227"
      }
    }
  ]
}
```

- Repin the eight existing `FieldProps` usages (`accessible-name`, `field-hint`, `field-error`, `character-counter`, `value-readout`, `visually-hidden-label`, `label-layout`, `field-guidance-tone`) from `sha256:0ce990e29295759d780e9fb1712ccd25d08fff067c13b28d0eaa1ff2e52c540a` to the new revision above.
- In `packages/ui/src/lib/storybook-docgen.test.ts`, add `aside` with disabled Control, ReactNode reason, no default and optional requiredness; the owned Field declaration count becomes ten. Include `WithAside` and preserve the other native/default/tone checks. Verify that the static disabled rule compiles and does not include disabled descendants of the aside.
- Update the Field source catalog record in `scripts/catalog_data.py` to link v0.7 and describe the separate slot. Regenerate the registry reference, catalog and public artifacts during owner integration.
