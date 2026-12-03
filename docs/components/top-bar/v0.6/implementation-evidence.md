# TopBar v0.6 implementation evidence

## Authority and scope

[Wave 2](../../../proposals/website-vi/pulso-parity-wave-2.md) and [L18–L19](../../../../odd/tasks/pulso-parity.md#log); see the [amendment](spec.md) and [plan](implementation-plan.md). The hook only assembles a conditional search/navigation backing; the resolved state, viewport row, native links, sheet and public API are unchanged.

## Observed checks

- RED: `pnpm test packages/ui/src/organisms/top-bar` — exit 1; three public assertions failed for the old glass recipe and missing safe initial backing; 34 passed.
- GREEN: `pnpm test packages/ui/src/organisms/top-bar packages/ui/src/molecules/dialog` — exit 0; 103/103 tests in four files. The resolved-state assertions include root-only .55 optics, the near-black and forced-colors routes, and both initial choices. Existing compact sheet focus/navigation and row tests passed.
- Grafito continues to resolve the unchanged generic overlay and initial recipes. The new fallback is inert there.

## Remaining verification

Stories: `PulsoScrollGlass`, `PulsoBoundedGlass`, `PulsoCompact`. Verify actual browser focus, composited contrast and packed consumers. Visual conformity: **Not evaluated**. Parent owns the revised shared stylesheet pins for the retired 90%/red .45 overlay (`storybook-css.test.ts:860` and `:887`) and packed fixture pins (`scripts/package-exports.test.mjs:888` and `scripts/package-consumption.test.mjs:8523`). No packed command was run in this work unit.

## Parent registry integration

Refresh the existing usage source revisions below. Reviewed file: `packages/ui/src/organisms/top-bar/types.ts` → `sha256:51b5321801ce8d3a948a427cb0bb0611bc5c498263589e2ed576c20fe5077d2e`.

- TopBar / TopBarProps: `accessible-name`, `collection-items`, `navigation-intent`, `top-bar-initial-background`, `top-bar-content-width`, `top-bar-mobile-navigation`.
- TopBarMobileNavigation / TopBarMobileNavigation: `accessible-name`, `heading-title`, `dismiss-label`, `top-bar-end-mobile-placement`.

Regenerate the registry view; do not change convention text, approvals or historical receipts.
