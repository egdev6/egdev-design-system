# Toast v0.2 — Implementation note

Issue #226 (T6, S8). Implements the owner-approved
[API and visual proposal](./api-visual-proposal.md) (OQ1–OQ9 approved: imperative `useToast()`,
single Material recipe per tone, no progress bar, four placements, `toast.promise()` + `loading`,
`pauseOnWindowBlur` default false, `title`/`description` renames, placement-derived swipe, danger
inner treatment using the T9 tokens). All work stays on the approved Radix engine; the new store owns
identity and ordering only.

## Public surface (breaking)

- `ToastProvider` — mount once near the root. New props: `placement` (`top|bottom × start|end`,
  default `bottom-end`), `defaultDuration` (5000), `maxVisible` (3), `pauseOnWindowBlur` (false).
- `useToast()` — the only consumer surface. Returns the stable `ToastApi`:
  `show`, `update`, `close`, `clear`, `info`, `success`, `warning`, `error` (danger), `loading`,
  `promise`. Calls before a provider mounts warn in development and no-op.
- Types: `ToastProps` (imperative call input), `ToastApi`, `ToastProviderProps`, `ToastTone`
  (`NoticeTone | 'loading'`), `ToastPlacement`, `ToastPromiseMessages`, `ToastCallOptions`,
  `ToastUpdateOptions`.
- Removed: consumer-mounted `<Toast>`, `open`/`defaultOpen`/`onOpenChange`, the `summary` /
  `children` names (→ `title` / `description`), and the public `Toast` component export. Native
  HTML `title` is replaced by the required message title on the call input.
- Kept: `actions` + required `actionAltText` (Radix validates blanks), `icon`, `duration`
  semantics (default 5000, `Infinity` persistent, `0` falls back through Radix), `dismissLabel`,
  Radix passthroughs (`forceMount`, `onEscapeKeyDown`, `onPause`, `onResume`, `onSwipe*`),
  `className` root-layout-only merged last, A1 viewport focus, F8, Escape, swipe, live regions
  with assertive danger.

## Architecture

- `toastStore.ts` (new private module, named by the proposal §2.2): module singleton with
  `useSyncExternalStore`. Records keep raw call options; defaults resolve at render time so
  `update` merges without baking values. The store never touches timers, swipe, focus or
  announcements. Because the store is a singleton, the most recently mounted provider claims the
  single active viewport (`claimProvider`/`releaseProvider`); records render in one provider only.
- The internal `Toast` root is controlled (`open={true}`); every Radix close path (timer, swipe,
  Escape, action, close button) flows through `onOpenChange(false)` → `store.close(id)` → unmount,
  exactly like the v0.1 consumer contract, so A1 and Radix validation are preserved unchanged.
- SSR: `useSyncExternalStore` receives a stable server snapshot (empty records, no active
  provider), so `renderToString(<ToastProvider>…app…</ToastProvider>)` renders only the app
  subtree; toasts are client-side content through the portal.
- `loading` and the promise phases are sugar over `show`/`update`. A loading toast omits
  `duration`, which the internal root resolves to `Infinity` (persistent until settled); the
  promise's settle update replaces tone/title so the resolved toast uses `defaultDuration`.

## Deliberate decisions and deviations

- **Loading duration (§2.1 says "duration 0")**: Radix resolves `duration: 0` to the provider
  fallback (5000 ms), which would drop the loading state mid-promise. Loading therefore omits the
  duration and persists (`Infinity`) until the settle update or `close`. The v0.1 protected
  behavior — explicit `duration: 0` falls back to 5000 — is unchanged and still tested.
- **Queue semantics (§3.4)**: Radix portals each toast into the viewport with `appendChild`, so
  mount order is DOM order. The visible set is therefore the oldest `maxVisible` records in
  insertion order (newest last, D9 preserved); newer overflow queues at store level and promotes
  FIFO on close. Visible-first would break the newest-last guarantee.
- **`pauseOnWindowBlur` (OQ6, default false)**: Radix already pauses every remaining timer on
  window blur. With the default `false`, the provider resumes through Radix's own viewport resume
  event (`toast.viewportResume`), deferred one tick so Radix's blur pause handler runs first — no
  timer math is reimplemented. Toasts shown while the window is hidden start counting on focus.
- **Swipe (OQ8)**: `swipeDirection` derives from placement — top → `up`, `bottom-start` → `down`,
  `bottom-end` keeps `right` for v0.1 compatibility. The recipe adds
  `translate-y-[var(--radix-toast-swipe-move-y)]` movement/cancel utilities so vertical swipes
  actually translate.
- **Danger treatment (OQ9, §3.2)**: Toast replaces the inherited Notice danger edge with the
  `--border-width-invalid` danger border and layers `--color-status-danger-bg` over the opaque
  surface inside it. The glyph and assertive announcement remain unchanged. Focus remains outside
  on the viewport and controls; Notice retains its own danger recipe.
- **`onAction`**: runs after the action element's own `onClick` (which may still `preventDefault`
  to cancel dismissal, preserved) and before Radix closes.
- **Storybook**: stories are store-driven (`Default`, `Tones`, `WithAction`, `Persistent`,
  `Loading`, `PromiseLifecycle`, `Placement`, `Stack`, `CustomIcon`); the docs page mounts one
  provider per story, so the single-active-viewport rule shows interaction toasts in the most
  recently mounted story's viewport. The `Placement` story remounts its provider on selection so
  the demo's viewport re-anchors.

## Prop-naming registry

Updated usages on `ToastProps` for `surface-material-tone` (now `ToastTone` with `loading`),
`message-summary` (`title`), `auto-dismiss-duration` (Radix 0 fallback note) and
`accessible-name`; removed the `open-state` / `initial-uncontrolled-open` / `open-change` usages
(the declarative visibility API is gone; those conventions remain sourced from `CollapsibleProps`).
New call-input/provider props that need conventions before they can be recorded as approved
usages — listed here as candidates only, not approved: `title`/`description` lead/detail naming
beyond `message-summary`, `id` dedupe identity, `onAction`, `placement` (viewport anchor),
`defaultDuration`, `maxVisible` (visible cap), `pauseOnWindowBlur`.

## Migration

Replace consumer-mounted toasts and list state with `toast.show(...)` calls under one provider;
rename `summary` → `title` and `children` → `description`; use `duration: Infinity` for
persistent messages; import only `ToastProvider`, `useToast` and the types.

## Amendment (#553, 4 December 2026)

Toast keeps a visible keyboard focus indicator in forced colors ([#553](https://github.com/egdev6/egdev-design-system/issues/553)). The viewport (`ol`, `tabindex=-1`, focused with the F8 hotkey) draws its ring as a box-shadow (`focus-visible:shadow-[var(--shadow-focus)]`), which `forced-colors: active` suppresses, and removes the outline unconditionally (`outline-none`), so a focused viewport drew nothing. Headless Chrome 148 with forced colors emulated resolved `box-shadow: none` and `outline-style: none` on the focused viewport, in both the Grafito and the Pulso registers, so nothing was drawn.

- **Change.** `toastViewportVariants` adds the four static utilities `forced-colors:focus-visible:outline-solid`, `forced-colors:focus-visible:outline-(length:--focus-width)`, `forced-colors:focus-visible:outline-offset-(--focus-offset)` and `forced-colors:focus-visible:outline-[color:Highlight]`, the set that Button, IconButton, Chip, Pagination and LiveBand already use.
- **Cascade.** The recipe removes the outline unconditionally (`outline-none`, one class of specificity); each forced-colors rule is a class plus `:focus-visible`, so it wins by specificity. `outline-solid` must stay in the set: the width utility restates `outline-style` from `--tw-outline-style`, which `outline-none` sets to `none`.
- **Normal mode is unchanged.** Every added rule sits inside `@media (forced-colors: active)`; the four rules were already in the production stylesheet (Chip, Pagination and LiveBand emit them), so for this component no rule is added. The ring, the outline removal and every other class stay as they were.
- **Scope.** No prop, default, export, registry convention, token, dependency or stylesheet changes.

Evidence: `packages/ui/src/molecules/toast/Toast.test.tsx` (`Toast forced-colors focus (#553)`): the public classes of the viewport, the absence of any normal-mode outline utility, and the compiled rules with their cascade over the unconditional outline removal. RED before the change: 1 of the 4 new tests failed (the public-class assertion failed, while the stylesheet assertions passed because the four compiled rules already existed); GREEN after it: all 43 tests of the file pass. A scratch real-browser comparison (Chrome 148, forced colors emulated over CDP, real keyboard focus; the real components rendered with the production stylesheet and tokens; the base is the previous commit) over 43 scenarios in Grafito and Pulso found every normal-mode state identical across up to 856 computed properties, focused and at rest, and in forced colors only outline properties changed, the viewport focused with a real F8 key press resolved `solid`, 2px, offset 2px in the `Highlight` system color after the change. It is not a committed test. Real Windows High Contrast themes and visual conformity: **Not evaluated**.
