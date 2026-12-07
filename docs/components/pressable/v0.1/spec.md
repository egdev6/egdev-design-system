# Component contract — Pressable

- **Version / status:** v0.1; working snapshot of the owner-authorized scope.
- **Approval / recovery:** [#741](https://github.com/egdev6/egdev-design-system/issues/741) and [ODD S1–S2, L2–L3](../../../../odd/tasks/pressable-741.md#log). L2 authorizes the primitive; L3 selects `radius` under the approved `corner-radius` convention. The plan ships with the implementation; no separate plan approval was requested. These decisions do not approve the snapshot digest or a visual capture.
- **Snapshot identity:** `version: v0.1`; `contentSHA256: 6ca3439e99d1816bddc2531c4c258b2fb154132bcb673e8acbfe636f3c07387a`; `visualHashes: Pending`; `approvalReference: #741 / ODD L2–L3 (bounded scope)`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/741`; `latestPublishedComment: Pending`.
- **Hash definition:** SHA-256 of the UTF-8 payload from `## 1. Purpose and scope` through EOF, including its final LF.

## 1. Purpose and scope

Make caller-owned content a named, focusable action without adding a painted button. The first use is a circular Quorb widget with a compact GaugeGroup of up to three rings and a decorative center. The caller owns content size, expansion, toggle state and any drag/reorder behavior. Pressable does not draw the tile or orb, own a panel, or implement drag. See [cataloging decision](cataloging-decision.md) for reuse evidence.

## 2. Anatomy and composition

| Part | Responsibility | Element | Content |
| --- | --- | --- | --- |
| Root, `eg-pressable` | Native activation, naming, focus and press feedback | `button` by default; otherwise the one host passed through Radix Slot | Native button: phrasing content with no interactive or independently tabbable descendants. Slotted: respect the host's content model. |

Radix Slot adds no wrapper. Supply one keyboard-operable host such as a button or a link, with prop spreading and ref forwarding for custom children. Pressable does not assign a role or emulate keyboard behavior for a non-interactive element. Do not nest controls or pass a fragment. `eg-pressable` is the only public marker.

## 3. Public API

| Prop | Type | Required | Default or rule |
| --- | --- | --- | --- |
| `label` | `string` | Yes | Supply a meaningful non-blank accessible name. Render it as `aria-label` unless a non-blank native `aria-label` is supplied. Native `aria-labelledby` keeps its normal precedence. |
| `radius` | `PressableRadius = 'md' \| 'full'` | No | `md`; controls only the corner radius. |
| `asChild` | `boolean` | No | `false`; `true` requires one React element. |
| `children` | Native button content or one `ReactElement` when slotted | Slotted only | Content decides the dimensions. |
| `disabled` | Native button boolean | No | Enabled when omitted. On a slotted host see behavior below. |

The [canonical registry](../../../../skills/_shared/prop-naming.json) and [generated view](../../../prop-naming.md) supply `accessible-name` → `label: string`, `slot-composition` → `asChild: boolean` and `corner-radius` → `radius: PressableRadius`. L3 applies the same two presets as Surface, without a new convention, alias or exception.

Usage evidence for all three props: `source.path: packages/ui/src/primitives/pressable/types.ts`, `source.symbol: PressableProps`, `source.revision: sha256:bd5d80530be72550fda8929e8e22d2ca5923de7c46f89d6995a0078bd0247b2e`. Inherited `disabled`, `children`, other native attributes and `className` do not need new naming entries.

The default mode forwards native button attributes and handlers, including form attributes, pointer events, `aria-expanded`, `aria-pressed`, and the `HTMLButtonElement` ref. Default native `type` is `button`; explicit native `submit` and `reset` pass through. In slotted mode, shared HTML attributes, handlers and the `HTMLElement` ref go through Slot. The child owns its element-specific attributes; for example, put `type` on a slotted button. Slot merges child props last and runs child handlers first within each event phase. Do not override disabled attributes or the control name on the child. No managed pressed/expanded state.

Named exports from `@egdev/ui` are `Pressable`, `PressableProps` and `PressableRadius`. Ref wiring uses `forwardRef`; packed React 18/19 compatibility is a separate check.

## 4. Behavior

| Input or interaction | Result |
| --- | --- |
| Enabled native click, Enter or Space | The browser activates the button and dispatches `onClick`. No form submission unless the caller chooses submit. |
| Enabled pointer events | Forwarded unchanged. Pointer capture, drag thresholds and suppression of a click after a drag belong to the caller. |
| `disabled` on the default root | Native disabled button. It is not a tab stop and does not activate. |
| `disabled` with `asChild` | Mark the host `aria-disabled`, remove it from sequential focus and cancel click/auxiliary click in capture before bubbling activation handlers. The child must not override state or implement its own capture/keyboard activation. Prefer a native disabled button when the host does not need to be a link. |

Hover and momentary press use CSS pseudo-classes; they do not change `aria-pressed` or `aria-expanded`. Disabled styling dims the root and removes it from ordinary pointer hit testing.

## 5. Accessibility

Use a stable accessible name that includes any visible control label, and hide decorative content from assistive technology. TypeScript requires `label` even with fully decorative content; callers are responsible for its meaning and for any valid `aria-labelledby` reference. Do not hide the root. Native semantics provide Tab, Enter and Space; slotted links keep link semantics. No extra tab stops, key handlers or announcements. Use `aria-expanded` and `aria-controls` for a caller-owned disclosure; expose meaningful readings outside the hidden artwork.

`aria-hidden` alone does not make GaugeGroup's flow markup legal inside a button. The orb example puts GaugeGroup into an SVG `foreignObject` inside decorative inline SVG, so the button's HTML child is phrasing content. GaugeGroup remains passive and unchanged; a separate disclosure can expose the readings. Provide at least a 44 × 44 CSS px target for touch and keep the external ring clear of clipping and nearby targets. Pressable does not silently enlarge its box or hit area.

## 6. Appearance

- **Corner radius:** `md` uses `--radius-md` and fits rectangular content without assuming a square. `full` uses `--radius-full`; square content gives a circle and non-square content gives a pill. Neither imposes dimensions.
- **Material:** Neutralize browser button chrome (background and image transparent/none, zero border and padding, no resting shadow). The root sizes to the content and does not compose a Surface or add Material paint. Content can supply its own artwork or Material.
- **Feedback:** With motion allowed, hover raises the root by one `--border-width`; active presses it down by the same token. Use `--duration-fast` / `--ease-spring` for hover and return, `--duration-press` / `--ease-snappy` for press. This is Material's lift/short press cue without adding a fill, tint or shadow; it does not change layout dimensions. Reduced motion removes the movement and transition. Disabled feedback is the shared 45% opacity and no pointer targeting.
- **Focus:** Use Button's runtime `--shadow-focus` on `:focus-visible`. Follow [#553](https://github.com/egdev6/egdev-design-system/issues/553) with a solid `Highlight` outline using `--focus-width` / `--focus-offset` in forced colors. Feedback does not tint or animate the focus treatment.
- **Composition:** Static token-backed CVA in `types.ts`, composed with `cn()` in the hook. Root `className` supports base placement only (outer margins, self-alignment, order, flex/grid placement); recognized conflicts within the caller's classes merge last. It is not a paint or size override. Slot concatenates the child's classes; do not supply conflicting classes there. **No stylesheet.** No new token, dependency, inline appearance or dynamic utility.

### Expected-design visual reference

| Visual ID | Scenario | Source / status |
| --- | --- | --- |
| VIS-01 | Circle around the compact three-reading orb; rest, focus, hover and press | [#741](https://github.com/egdev6/egdev-design-system/issues/741) describes the intent; no approved comparable image. |
| VIS-02 | Rounded tile, reduced motion and system-color focus | No approved comparable image. |

Visual conformity: **Not evaluated**. See [implementation evidence](implementation-evidence.md) for observed checks.

## 7. Acceptance criteria

| ID | Observable promise | Check |
| --- | --- | --- |
| PR-01 (S1–S2) | The named native button activates by click and keyboard, defaults to non-submit, forwards native form and pointer props and connects its DOM ref. | Local-behavior and type tests. |
| PR-02 (S1–S2) | The name survives decorative content; native naming and disclosure/pressed ARIA pass through. The three compact readings can live inside a decorative orb without becoming descendants in the accessibility tree. | Role/name, composition and ARIA tests; CompactOrb story. |
| PR-03 (S2) | Slot preserves a single compatible host, semantics, props, ref and handler order. Disabled native and slotted controls do not activate or enter sequential focus. | Local-behavior tests; AsChildLink and Disabled stories. |
| PR-04 (S2) | The radius preset changes only the corner treatment. Rest and interaction do not supply surface paint. The focus recipe and token motion respect forced colors and reduced motion. | Root class and utility compilation tests; RoundedTile, CompactOrb and browser follow-up. |
