# ProgressBar v0.4 — muted fill precedence

- **Version / scope:** v0.4, a bounded amendment to [ProgressBar v0.3](../v0.3/spec.md) as implemented in [#730](https://github.com/egdev6/egdev-design-system/pull/730). All other promises carry forward; the [v0.2 scale-conversion draft](../v0.2/spec.md) remains unadopted.
- **Approval / recovery:** [#724 Quorb follow-up](https://github.com/egdev6/egdev-design-system/issues/724#issuecomment-7455988024), [ODD T1 / S1, S3–S4](../../../../odd/tasks/series-color-724b.md#specs) and [Quorb relay L1 / owner decision L2](../../../../odd/tasks/series-color-724b.md#log). L2 authorizes scoped work with the plan alongside it; there is no separate digest-bound approval of this publication snapshot.
- **Snapshot identity:** `contentSHA256: sha256:7977b603b9515c614ee86deaac68062a266035ec965bf9c07ad10f2d19b27163`, SHA-256 of UTF-8 bytes from `## 1. Purpose and scope` through EOF, including the final LF. Retain the [visual identities and approval scopes](../v0.3/spec.md#expected-design-visual-reference) from the prior contract. Canonical component issue [#65](https://github.com/egdev6/egdev-design-system/issues/65); latest v0.4 snapshot comment: Pending.

## 1. Purpose and scope

Preserve the comparison treatment even when Quorb supplies the corresponding series color to every bar. Reuse the public `@egdev/ui` ProgressBar atom and give its existing `muted` variant precedence over `color`. This is a precedence amendment, not a new variant or a change to the progress scale or semantics.

## 2. Anatomy and composition

Keep the existing `eg-progress` Radix root and internal fill indicator. No new parts, stylesheets, refs, events, or composition API.

## 3. Public API

| Prop | Type | Updated rule |
| --- | --- | --- |
| `color` | Optional `string` | An opaque six-digit sRGB hex (`#rrggbb`, case-insensitive) can paint only the fill in `variant="default"`. Omitted or invalid colors preserve preset paint without warnings. |
| `variant` | `'default' \| 'muted'` | `default` remains the default. `muted` ignores `color` for paint in either size. |

No type, default or native forwarding boundary changes. The [registry](../../../../skills/_shared/prop-naming.json) still maps `ProgressBarProps.color` to proposed `progress-fill-color` and `variant` to `visual-treatment`; T2 should refresh the reviewed source revisions and consider the [GaugeGroup extension](../../gauge-group/v0.4/implementation-evidence.md#registry-and-shared-re-pins-t2). No alias, naming exception or registry approval is inferred.

## 4. Behavior

- Omitted `variant` and explicit `default` retain the v0.3 color validator, lowercasing and fill-only behavior. Do not trim, coerce or forward the color. Radix `loading`, `complete` and `indeterminate` still describe progress, independently of `variant`.
- With `variant="muted"`, render exactly as if `color` were absent, including when switching from a custom default fill. Switching back to `default` can apply the current valid color again. No color state persists.
- Preserve clamping, indeterminate empty fill, motion, and the sm-only edge treatment.

## 5. Accessibility

Progressbar name, range, value text and decorative unnamed behavior are unchanged. Series color conveys no state or progress value on its own. Consumers remain responsible for contrast and for text alternatives to decorative progress.

## 6. Appearance

- In `default` only, the [v0.3 limited exception](../v0.3/spec.md#6-appearance) sets `--eg-progress-fill` on the fill for the single static custom background utility. The custom forced-colors treatment is unchanged. With no valid color, `sm` retains brand paint and `lg` retains its gradient.
- `muted` uses its pre-existing `fg-muted` treatment without the custom property, utility, or custom forced-colors branch. The track, radius, well, bevel and fixed scale input stay unchanged. No other paint input or raw CSS hook is added. **No stylesheet.**

**Visual references:** the historical references retain their capture versions and scopes. `MutedWithColor` illustrates the precedence; it and `FillColors` are implementation examples, not new expected-design captures. Visual conformity is **Not evaluated**.

## 7. Acceptance criteria

| ID | Promise | Check |
| --- | --- | --- |
| S3 A | `muted` with a valid color produces the exact no-color muted markup and drops a prior override in either size. | Public render and rerender, including sm edge and lg well; `MutedWithColor`. |
| S1/S4 A | Default custom fill, invalid-color fallback, geometry and semantics still match v0.3. | Preserve v0.3 default and validation cases; `FillColors`. |
| S3 B | The existing packaged custom-fill CSS remains available only to eligible renders. | T2/T3 emitted CSS and packed consumer plus browser checks, separate from DOM tests. |

See the [implementation plan](implementation-plan.md) and [observed evidence](implementation-evidence.md).
