# T7 — TerminalCard: 420px Pulso About measure

**Draft amendment, not a new spec version** · [Approval batch](README.md) · [#665](https://github.com/egdev6/egdev-design-system/issues/665) / [#609](https://github.com/egdev6/egdev-design-system/issues/609). `P` and `M` use the [batch evidence key](README.md#evidence).

## Current contract and reversal

[TerminalCard v0.2](../../components/terminal-card/v0.2/spec.md), approved in [L17](../../../odd/tasks/website-backlog-v2.md#log), explicitly has **no built-in column cap**: the host governs width and may use root `className` for width. Reopen that exclusion only for the Pulso *default* measure. The exported [TerminalCard molecule and parts](../../../packages/ui/src/molecules/terminal-card/types.ts) and [existing hook](../../../packages/ui/src/molecules/terminal-card/useTerminalCard.ts) already render the named passive group and its bar/list; width belongs to its outer frame, not the two definition-list columns or the About grid. Reuse those parts; no width prop, new wrapper, variant, or container query.

## Target and proposed class delta

- Source `.term` is exactly `width: min(100%, 420px)` (P:172) inside the start-aligned About copy stack (P:167–169,858–863). It measured `420px` at 1440×900 (M:286); the old comparison's `649.344px` was the rendered card width, not an independent host-column measurement or a recommendation.
- In Pulso, give the root this default inline size using static token-backed CVA; size the border box, remain start-aligned in the existing host, shrink to its available width and retain `min-w-0` and term/value wrapping. At a narrow column the width is the column, not a forced 420px; an explicit supported root layout override remains an override. Resolve the default through a token-backed default width and preserve the existing `cn()` layout contract; do not put a higher-specificity ceiling across supported overrides. No arbitrary paint or width via inline style, no changes to term grid or typography. The bar/root receive paint only through [Wave 2](pulso-parity-wave-2.md#adoption-one-component-contract-at-a-time).
- Reuse the same scope and protected native attributes. No change to own props or [naming conventions](../../../skills/_shared/prop-naming.json); `className` remains outer layout only, with existing width/max-width/inline-size allowances. No stylesheet.

**New token — needs owner confirmation:** `--container-pulso-terminal: 420px` (P:172; M:286).

**Grafito / unavailable evidence.** The app/no-register/unknown-register card keeps host-determined width with no cap; legacy is unchanged. The updated site's actual post-Wave-1 frame width, including any consumer override, and pixel-exact heights of long wrapped terminal rows are **undeterminable** from the old comparison.

## Planned acceptance

- `TerminalCard.test.tsx`: retain root layout override forwarding, name/group, definition order and optional shell/status, long or malformed content and decorative reduced-motion caret; no new props or headless terminal interactivity.
- Built/packed browser: in a wide Pulso column measure the 420px border box; with less room measure the column instead. Check a supported host width override, split/stacked About, long strings and zoom without horizontal overflow, and unchanged wider width in Grafito. Measure the painted frame with the Wave 2 contrast and preference cases. Request a matching About component-zone crop. Visual conformity: **Not evaluated**.
