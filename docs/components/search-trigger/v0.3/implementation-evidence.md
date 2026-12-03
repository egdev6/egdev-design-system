# SearchTrigger v0.3 implementation evidence

## Authority and scope

[Wave 2](../../../proposals/website-vi/pulso-parity-wave-2.md) and [L18–L19](../../../../odd/tasks/pulso-parity.md#log); see the [amendment](spec.md) and [plan](implementation-plan.md). The root CVA uses the existing TopBar marker and its document-only capability, without changing the SearchTrigger API, hook, JSX or Kbd.

## Observed checks

- RED: `pnpm test packages/ui/src/atoms/search-trigger` — exit 1; two assertions failed for missing full and compact launcher paint; 14 passed.
- GREEN: `pnpm test packages/ui/src/atoms/search-trigger packages/ui/src/organisms/top-bar` — exit 0; 53/53 tests in two files. The full launcher keeps its Kbd; compact keeps the name. The scoped optical fallback and focus coexist with the preserved native disabled well outside TopBar.
- Grafito and standalone recipes are unchanged. The selector does not follow TopBar's moved content into its portal.

## Naming and remaining verification

Refresh the existing three source usages in [v0.2 evidence](../v0.2/implementation.md#naming-and-metadata); no registry additions. Story: `Atoms/SearchTrigger` → `PulsoTopBar`. Packed, browser, actual contrast and visual conformity: **Not evaluated**.

## Parent registry integration

Refresh the existing usage source revisions below. Reviewed file: `packages/ui/src/atoms/search-trigger/types.ts` → `sha256:37ef349f9a62b1672a23eeccce91e9089582f155e8938783c55c57679559386b`.

- SearchTrigger / SearchTriggerProps: `accessible-name`, `keyboard-shortcut-hint`, `compact-presentation`.

Regenerate the registry view; do not change convention text, approvals or historical receipts.
