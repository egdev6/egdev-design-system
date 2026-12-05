# #703 — Doctor: warn about hand-written values (DS053)

Status: **Approved** by the owner on 4 December 2026 with every recommendation except `z-index`, which is out until a layer scale exists ([`odd/tasks/tooling-702-705.md`](../../../odd/tasks/tooling-702-705.md) L3, "Aprobar, sin z-index por ahora"; follow-up [#708](https://github.com/egdev6/egdev-design-system/issues/708)). Implemented in T4; the [implementation record](#implementation-record-t4) lists what differs from the draft below.

[Issue #703](https://github.com/egdev6/egdev-design-system/issues/703), split from [#530](https://github.com/egdev6/egdev-design-system/issues/530) (layer 1) · contract it extends: [CLI manual §8](../../distribution/egdev-ds-cli.md#8-doctor-checks) and the [CLI README](../../../packages/cli/README.md#doctor-checks)

Labels follow the manual: **[E]** is evidence observed in a cited file or run; **[I]** is a proposal or inference.

## Proposal in short

- **DS053** (warning) reports a declaration in app CSS, under `sourceDirectory` and outside `themeDirectory`, whose value is a literal **where `@egdev/tokens` ships a token family for that property**: colors, `font-size`, `font-weight`, `padding`/`margin`/`gap` and `border-radius` in `px`/`rem`.
- A finding resolves by using the token, or by an allowlist entry tied to an issue, through the existing mechanism: `file` is the CSS file, `pattern` is the whitespace-normalized declaration.
- Warning first, as the issue asks. Exit codes do not change. A later `--fail-on-hand-written` flag and a default flip are separate approvals.
- Not in v1: `z-index` (no token family), shadow geometry, motion, breakpoints, sizes and positions, `line-height`, inline `style` objects and Tailwind arbitrary values. Each has a stated reason and a route to add it.
- A prototype of this rule found **16 declarations across the four real consumers, all of them `font-weight`**; a text search over the same files finds 44 hits, nearly all false.

## Evidence

### The check fits the existing engine [E]

- The guard walks `.tsx` and `.css` files (plus `.ts` for DS048 and barrels) under `sourceDirectory`, skipping `node_modules` and `exclude` (`packages/cli/src/doctor.mjs:373`). It parses CSS with the project's own `postcss`; CSS that does not parse is DS041 `Cannot parse CSS` and is dropped from the guard (`doctor.mjs:951-957`).
- `themeDirectory` is the exemption of DS041, DS046 and DS047, by path prefix (`packages/cli/src/guard.mjs:213`, `packages/cli/src/appearance-guard.mjs:845,899`). It is the app theme layer, `src/theme/` by default.
- The allowlist consumes one entry per violation on an exact `file` and `pattern` (`guard.mjs:303-312`). It validates the issue and reason (DS042), reports an unused entry as stale (`guard.mjs:469-471`) and counts `<localRepo>#TBD-*` placeholders for DS043 (`guard.mjs:480`). A new check inherits all of it.
- The next free code is DS053: the manual table ends at DS052 (`docs/distribution/egdev-ds-cli.md:518`), and DS053 appears nowhere in `docs/`, `odd/`, `packages/cli/` or `skills/`.
- The rule is already policy. The agent block `init` scaffolds says "Do not hand-write colors, spacing or fonts." (`packages/cli/src/init.mjs:76`), and the [consumer request flow](../../distribution/consumer-requests.md) lists hand-written colors, spacing, fonts, shadows and gradients under "Not allowed" (`consumer-requests.md:78`). Nothing enforces it today.

### Which properties have tokens [E]

`packages/tokens/src/theme.css` ships:

| Family | Variables | Lines |
| --- | --- | --- |
| Colors | `--color-*` | `:19` onward |
| Spacing | `--space-0` to `--space-24` in px, aliased as `--spacing-N`, with `--spacing` as the base | `:446-474`, `:579` |
| Radius | `--radius-none` to `--radius-full` | `:359-371` |
| Type recipes | `--text-<recipe>` with `--text-<recipe>--line-height`, `--text-<recipe>--font-weight` (26 definitions) and `--text-<recipe>--letter-spacing` | `:205` onward |
| Font families | `--font-display`, `--font-sans`, `--font-mono` | `:194-198` |
| Shadows | `--shadow-*` | `:373` onward |

There is **no `z-index` family** (no `z-index`, `--z-` or `--layer` anywhere in the file), **no standalone font-weight scale** (weights exist only as the per-recipe companions) and no motion-duration tokens. The documented way to use a recipe in native CSS is the longhand set, `font-weight: var(--text-<recipe>--font-weight)` included ([tokens-reference.md](../../tokens-reference.md#consumir-una-receta)).

### What a rule would flag on the real consumers [E]

A throwaway prototype of the rule below ran read-only on 2026-12-04. It parsed every `.css` file under `src` (`app/src` for Guasa) outside `src/theme/` with the consumer's own `postcss`, walked declarations and applied the exemptions in this document. The script is not committed; T4 re-runs the real implementation as its acceptance check.

| App | CSS files | Declarations | Findings | Class |
| --- | --- | --- | --- | --- |
| Nexo `apps/hub` | 7 | 566 | 15 | `font-weight` 15 |
| egdev-website | 4 | 6 | 0 | none |
| Recado | 2 | 66 | 1 | `font-weight` 1 |
| Guasa `app` | 1 | 45 | 0 | none |

- Of the 16, 14 are the shorthand `font: 700 var(--text-body-default)/1.2 var(--font-sans)`, which takes size and family from tokens and hand-writes the weight. Two are longhand: `first-run.css:4` and `settings.css:11` in Nexo. The recipe companion is the documented fix; where an app wants a weight the recipe does not carry, that is a design system gap to report through the [consumer request flow](../../distribution/consumer-requests.md), not a finding to hide.
- **Colors, font sizes, spacing and radii: zero findings in the fleet.** Nexo alone uses `var(--` 321 times. The rule is quiet on today's code and earns its value on the next code an agent writes.
- A plain text search (hex colors, color functions, `px`, numeric `z-index`, literal weights) reports 44 hits over the same files, and only two of them are among the 16 real findings. It counts `#566` and `#507`, which are issue references in comments, the nine `font-weight` lines of Nexo's nine `@font-face` blocks, `@media (max-width: 400px)` and `@supports (…)` conditions, and ten `1px` hairlines. It also misses the 14 `font:` shorthand cases. The rule must read **declarations**, not text.
- Nexo has four numeric `z-index` values (`-1`, `1`, `1`, `2`), all local stacking. The website has two Tailwind `z-[1]`/`z-[2]` (`egdev-website/src/effects/home-template/types.ts:90,104`).
- The bypass routes are not used yet: seven `style={{ … }}` occurrences in the four apps, none with a literal value, and four Tailwind arbitrary values, two of them `var()` and two `z-[…]` [E, crude greps].

## The rule

### Sources scanned

- `.css` files under `sourceDirectory`, which includes CSS modules (`*.module.css`), minus `themeDirectory`, `exclude` and `node_modules`: the files DS041, DS046 and DS047 already read.
- A file that does not parse is DS041 and produces no DS053 finding.
- Not scanned in v1: SCSS and Less (the guard reads `.css` only), CSS-in-JS template strings, JSX `style` objects and Tailwind arbitrary values. See [out of scope](#deliberately-not-in-v1).

### Declarations considered

Every declaration PostCSS reports below the root, including those in nested rules and in `@media`, `@supports`, `@layer`, `@container`, `@scope`, `@starting-style` and `@keyframes`. Declarations inside these at-rules are never considered: `@font-face`, `@property`, `@counter-style`, `@font-feature-values`, `@page`, `@theme` and `@media print`. `@theme` is where a Tailwind v4 app names its own tokens, which is the remedy this check asks for; the other descriptor blocks are not styles.

At-rule **conditions** (`@media (max-width: 400px)`, `@supports (…)`) are preludes, not declarations, and are never scanned.

### What counts, by property class

| Class | Properties | Counts as hand-written | Resolve with |
| --- | --- | --- | --- |
| color | `color`, `background`, `background-color`, `background-image`, `border` and the side and logical shorthands (`border-top`, `border-right`, `border-bottom`, `border-left`, `border-block`, `border-inline`, with `-start` or `-end`), each with or without `-color`; not `border-width`, `border-style` or `border-radius`; `outline`, `outline-color`, `fill`, `stroke`, `stop-color`, `flood-color`, `lighting-color`, `caret-color`, `accent-color`, `column-rule`, `column-rule-color`, `text-decoration`, `text-decoration-color`, `text-emphasis`, `text-emphasis-color`, `text-shadow`, `box-shadow`, `filter`, `scrollbar-color`, `-webkit-text-fill-color`, `-webkit-text-stroke`, `-webkit-text-stroke-color`, `-webkit-tap-highlight-color`; and **any custom property** (`--*`) | a literal color anywhere in the value, see below | `var(--color-*)` |
| font size | `font-size`; the size in the `font` shorthand | a `px` or `rem` length other than `0` and `±1px` | `var(--text-<recipe>)` |
| font weight | `font-weight`; the weight in the `font` shorthand | any number, or `bold`, `bolder`, `lighter` | `var(--text-<recipe>--font-weight)`, or the DS typography components |
| spacing | `padding`, `margin` and their side and logical longhands, `gap`, `row-gap`, `column-gap`, `grid-gap` | a `px` or `rem` length other than `0` and `±1px` | `var(--space-N)` or `var(--spacing-N)` |
| radius | `border-radius` and its corner and logical longhands | a `px` or `rem` length other than `0` and `±1px` | `var(--radius-*)` |

A custom property is checked for **colors only**. `--hub-blur: 12px` and `--qa-opacity: 0.8` are app parameters, not hand-picked styles; `--brand: #ff0036` is an app palette entry that belongs in `themeDirectory`.

A **literal color** is one of:

- `#` followed by 3, 4, 6 or 8 hex digits;
- a color function (`rgb()`, `rgba()`, `hsl()`, `hsla()`, `hwb()`, `lab()`, `lch()`, `oklab()`, `oklch()`, `color()`, `device-cmyk()`) whose arguments contain **no `var()` and no `from`**: relative color syntax and channels taken from a token derive from a token and are allowed;
- a CSS Color Level 4 named color (`red`, `rebeccapurple`, `gray`/`grey`, …), matched case-insensitively as a whole identifier outside function names;
- inside `color-mix()` and gradients, the literal colors among their arguments: `color-mix(in srgb, var(--color-surface-0) 40%, transparent)` has none.

### Values and contexts that never count

- `0` and `±1px`, in any unit position the classes above cover. `1px` is the hairline: ten of Nexo's nineteen `px` values.
- Keywords and wide-keywords: `inherit`, `initial`, `unset`, `revert`, `revert-layer`, `none`, `auto`, `normal`, `transparent`, `currentColor`, and the CSS **system colors** (`Canvas`, `CanvasText`, `Highlight`, `LinkText`, `ButtonFace`, `GrayText` …), which forced-colors styles need.
- Everything inside `var(…)`, **fallbacks included** (`var(--space-4, 16px)` passes), inside strings and inside `url(…)`. A data URI containing `#fff`, `content: "#fff"` and `url(#clip)` never match.
- `px` and `rem` are the only length units checked. `em`, `%`, `ch`, `ex`, viewport and container units, `fr`, angles and times are relations or other dimensions, not hand-picked sizes: `font-size: 90%`, `padding: 0.5em` and `border-radius: 50%` pass.
- Math functions are scanned, so `padding: calc(var(--space-2) + 3px)` is a finding for `3px` and `calc(var(--space-4) * 2)` is not.
- Files in `themeDirectory`, in `exclude`, or outside `sourceDirectory`.
- Comments: PostCSS exposes declaration values without them.

### Finding shape

One finding per declaration, severity `warning`, `file` and `line` of the declaration:

```text
DS053 warning src/first-run/first-run.css:4: font-weight: 700 uses hand-written font weight 700: use --text-*--font-weight tokens or add an allowlist entry with an issue.
```

The message is `<snippet> uses hand-written <kinds>: use <families> tokens or add an allowlist entry with an issue.`

- `<snippet>` is `<property>: <value>` as written, whitespace collapsed, without `!important` and the trailing semicolon.
- `<kinds>` is one entry per class present, in the order color, font size, font weight, spacing, radius, each `<kind> <literals joined by a space>`: `font size 12px, font weight 700`, `spacing 8px 16px`, `color #fff #000`.
- `<families>` are the families of those kinds, in the same order, joined by ` and `: `--color-*`, `--text-*`, `--text-*--font-weight`, `--space-*`, `--radius-*`.

`--json` needs no new field. The finding is an ordinary `{ code, severity, message, file, line }` object:

```json
{ "code": "DS053", "severity": "warning", "message": "font-weight: 700 uses hand-written font weight 700: use --text-*--font-weight tokens or add an allowlist entry with an issue.", "file": "src/first-run/first-run.css", "line": 4 }
```

Findings are sorted by code and then in the order the guard scans the files, like every other check.

### Allowlist mechanics

An exception reuses the guard allowlist, with no new key and no schema change:

```ts
{
  file: 'src/first-run/first-run.css',
  pattern: 'font-weight: 700',
  issue: 'egdev6/egdev-design-system#NNN',
  reason: 'Awaiting a bold body-default recipe.'
}
```

- `file` is the project-relative CSS file; `pattern` is the exact snippet the finding names, whitespace-normalized, property name as written, without `!important`.
- One entry consumes **one** occurrence, in source order. Two identical declarations need two entries, as duplicate DS048 calls do. The documented way to avoid a pile of entries is to name the value once in `themeDirectory` and use `var()` everywhere else.
- Issue shapes, empty reasons and stale entries behave as today: `egdev6/egdev-design-system#N`, `<localRepo>#N` or `<localRepo>#TBD-slug`; DS042 on an invalid or stale entry; DS043 for pending placeholders; DS052 for an entry whose DS issue a release resolves.
- A selector pattern and a declaration pattern cannot collide in practice: the declaration form always has `: ` after a property name, which no selector or tag pattern has.
- Severity and allowlist are independent. A DS053 warning that is allowlisted disappears; an entry whose declaration was fixed turns into a DS042 **error** (stale), exactly as DS046 and DS048 entries do. That is the nudge to remove it, and it keeps working unchanged when DS053 becomes an error.

### Severity path

| Phase | Behavior | Gate |
| --- | --- | --- |
| 1 (this proposal) | DS053 is a `warning`. No flag, no exit-code change. `--fail-on-pending` does not touch it | Owner approval of this document |
| 2 | `doctor --fail-on-hand-written` reports DS053 as an error with the same message, mirroring `--fail-on-pending` (amendment `odd/tasks/consumer-requests-flow.md` S13). `--json` reports the effective severity | Separate approval, after the burn-down below |
| 3 | The default becomes `error`; the flag is then redundant | Separate approval and a minor bump with a CHANGELOG notice |

The burn-down gate between 1 and 2 uses the fleet in the table above as its baseline: Nexo and Recado at zero warnings or with an issue-backed entry per remaining finding, and the owner recording that check. A combined `--strict` flag is a later decision and is not designed here.

### False-positive policy

1. **Scope by tokens.** A literal is a finding only where a token family exists for the property. No `width`, `height`, `top`, `inset`, `flex-basis` or `grid-template-columns` finding: layout geometry has no token, and Nexo's `400px`/`390px`/`380px` live in media conditions anyway.
2. **Read declarations, not text.** All the exemptions above exist because the text-search baseline was 44 hits for 16 real findings.
3. **Warning first and quiet by default.** Zero findings on three of four apps.
4. **One escape hatch.** An issue-backed entry (the DS046/DS048 flow) or `exclude` for generated CSS. No inline suppression comment: it would be an unreviewed bypass beside a reviewed one.
5. **Measure before promoting.** Phase 2 waits for the burn-down, and each new false-positive class found in a consumer becomes a test and an exemption before the severity moves.
6. **Known blind spots are documented, not hidden:** [the list below](#deliberately-not-in-v1) goes into the README next to DS046's "does not inspect Tailwind utilities, inline `style`".

## Deliberately not in v1

| Candidate | Why not | Route in |
| --- | --- | --- |
| `z-index` | No token family, so "use a token" is impossible and every finding would need an allowlist entry; the four in Nexo are local stacking (`-1`, `1`, `1`, `2`) | The owner decides whether `@egdev/tokens` gets a layer scale (a token addition needs owner confirmation per `AGENTS.md`). When it ships, DS053 gains a `z-index` class in a minor CLI bump, with the local-stacking threshold decided then (see D3) |
| Shadow geometry, gradients | `--shadow-*` exist, but the app-side contract is unsettled: [consumer-requests.md:78](../../distribution/consumer-requests.md) bans hand-written shadows and gradients, while v1 already flags the literal **colors** inside them | A follow-up once `--shadow-*` coverage for app use is confirmed |
| Durations, easing, breakpoints | No token family. `@media` conditions are preludes, and `--breakpoint-section-header-split` is the only breakpoint token | Needs tokens first |
| `width`, `height`, `top`, `inset`, `line-height`, `letter-spacing`, `opacity` | Layout or per-recipe values, not hand-picked styles | `line-height` is the nearest candidate: the same Nexo shorthand hand-writes `/1.2` and `/1.6`, whose recipe companion exists. Revisit with Phase 2 data |
| **JSX `style` objects** | The issue says app CSS; DS046 documents inline `style` as outside its contract; seven occurrences and no literals in the fleet. They need their own rules (camelCase properties, unitless numbers meaning `px` except `zIndex`/`fontWeight`/`opacity`/`lineHeight`/`flex`, dynamic values never evaluated) | **Recommended fast-follow under the same DS053 code** once Phase 1 data exists: object literals only, same classes, `snippet` in kebab-case CSS form, `file` the `.tsx` file, same collection rules DS046 uses for `className` (literals only, spreads and computed keys ignored) |
| Tailwind arbitrary values (`bg-[#fff]`, `p-[13px]`) | A different parser (class strings), mode-A only, and the fleet shows none that hand-write a value | Out of scope; revisit only if the fleet starts using them |
| SCSS, Less, CSS-in-JS templates | The guard reads `.css` and the project's `postcss`; no consumer uses them | Out of scope |

## Implementation sketch (T4, not part of this approval)

- **New internal module** `packages/cli/src/value-guard.mjs`, wired in `guard.mjs` the way `createDomGuard` is: it receives `postcss`, the source patterns and `normalize`, and returns `findValueViolations(source, themeDirectory, sourceDirectory)`. It masks strings, `url()` and `var()` (balanced) first, then classifies. It is hand-written because the CLI has no dependencies and `postcss-value-parser` is not a dependency of `postcss`, so the consumer is not guaranteed to have it.
- **Result type.** `GuardResult` gains an optional `valueViolations: { file, line, snippet, kinds, families }[]`, absent when empty, like `structuralViolations` (`packages/cli/src/guard.mjs:40`).
- **Doctor.** One loop in `doctor.mjs`, beside DS046 to DS049, adds `DS053` with severity `warning`. The release-dependent and pending logic is untouched.
- **Parse once.** Each CSS file outside `themeDirectory` is parsed up to four times today: the DS041 pre-check at `doctor.mjs:951`, `findViolations`, and, when the app renders `@egdev/ui` components, `findAppearanceViolations` and `findStructuralViolations`. DS053 would make it five. Cache the parsed root per source object inside `createGuard` (a `WeakMap`). It is not required for correctness; it is a few lines and cuts the cost of every CSS check.
- **Performance.** One declaration pass, linear in CSS size, no new process or file read. The largest consumer measured has 566 declarations. The cost of a doctor run is dominated by creating the TypeScript sources, not by CSS.
- **No new dependency, no token change, no new config key.** `sourceDirectory`, `themeDirectory` and `exclude` are the existing knobs.

## Tests (T4, test first)

Add `packages/cli/tests/ds053.test.mjs` beside `ds046.test.mjs` to `ds049.test.mjs`; `pnpm test:cli` picks it up. Each row is a case; "finding" names the literals reported.

| Declaration or context | Result |
| --- | --- |
| `color: #ff0036`, `background: #FFF`, `fill: rebeccapurple`, `--brand: #ff0036` | finding, color |
| `border: 1px solid #ccc` | finding, color `#ccc` only |
| `box-shadow: 0 1px 2px rgba(0, 0, 0, 0.4)` | finding, color `rgba(…)`; geometry ignored |
| `background: linear-gradient(red, blue)` | finding, colors `red blue` |
| `background-color: color-mix(in srgb, #fff 50%, transparent)` | finding, color `#fff` |
| `color: var(--color-fg-default)`, `currentColor`, `inherit`, `transparent`, `CanvasText`, `outline: 2px solid Highlight` | none |
| `background: color-mix(in srgb, var(--color-surface-0) 40%, transparent)`, `rgb(from var(--c) r g b / 50%)`, `color: var(--accent, #ff0036)` | none |
| `font-size: 14px`, `font-size: 0.875rem`, `font-size: calc(10px + 1vw)`, `font-size: clamp(12px, 1vw, 20px)` | finding, font size |
| `font-size: var(--text-body-large)`, `inherit`, `1em`, `90%`, `html { font-size: 100% }` | none |
| `font-weight: 700`, `bold`, `650` | finding, font weight |
| `font-weight: normal`, `var(--text-label-default--font-weight)` | none |
| `font: 700 var(--text-body-default)/1.2 var(--font-sans)` | finding, font weight `700` |
| `font: 700 12px/1.2 serif` | one finding, `font size 12px, font weight 700` |
| `font: var(--text-body-default) var(--font-sans)` | none |
| `padding: 8px 16px`, `margin: -4px`, `gap: 0.5rem`, `padding-inline: 12px`, `padding: calc(var(--space-2) + 3px)` | finding, spacing |
| `padding: 0`, `margin: 0 auto`, `padding: 1px`, `margin: -1px 0 0`, `padding: var(--space-4)`, `calc(var(--space-4) * 2)`, `gap: var(--space-1, 4px)`, `padding: 0.5em` | none |
| `border-radius: 4px`, `border-top-left-radius: 9999px` | finding, radius |
| `border-radius: var(--radius-md)`, `50%`, `0` | none |
| `width: 400px`, `height: 44.8px`, `top: 12px`, `inset: 8px`, `z-index: 50`, `line-height: 1.2`, `transition: 150ms`, `opacity: .8`, `border-width: 2px`, `--hub-blur: 12px` | none |
| `content: "#fff"`, `background: url("data:image/svg+xml,…fill='%23ff0036'…")`, `url(#clip)`, a comment holding `#fff` | none |
| `@font-face { font-weight: 400 700 }`, `@property --x { initial-value: #fff }`, `@page { margin: 20mm }`, `@theme { --color-brand: #ff0036 }`, `@media print { body { color: #000 } }` | none |
| `@media (max-width: 400px) { … }` and `@supports (background: color-mix(in srgb, black 50%, transparent))` conditions | none |
| a rule nested in `@media`, in `@layer` and in a nested style rule, a declaration in `@keyframes` | finding |
| a file in `src/theme/`, in `exclude`, or outside `sourceDirectory` | none |
| an unparseable CSS file | DS041 error only, no DS053 |

Allowlist and doctor cases:

- A matching entry silences exactly one occurrence; two identical declarations with one entry leave one finding.
- An entry for a fixed declaration is a DS042 stale **error** (exit 1). An invalid issue is DS042. A `#TBD-slug` issue counts for DS043, and `--fail-on-pending` turns only DS043 into an error.
- DS053 alone exits 0. `--json` carries the finding with `severity: "warning"`.
- Text and JSON output of a clean fixture are byte-identical to today's.

**PRESERVE** (the change touches `guard.mjs` and `doctor.mjs`, shared by every guard check): `guard.test.mjs`, `ds040` to `ds049` and `doctor.test.mjs` pass unchanged, which is AC18. The workspace and Nexo-like fixtures write no CSS with literal values, so their exact stdout stays the same.

**Differential check** before finishing, as one script: run every sibling check (DS040 to DS049) on a CSS and TSX corpus built from the ds040 to ds049 fixtures against the base commit in a `mktemp -d` copy and against the change; stdout, stderr and exit code must match once DS053 lines are removed.

## Documentation to change (T4)

| File | Change |
| --- | --- |
| `docs/distribution/egdev-ds-cli.md` | Add the row below to the §8 table. Add a bullet "Hand-written values (DS053)" after "DOM queries (DS048)" with the rule, exemptions and allowlist shape of this document. Append to the header's amendments list: "hand-written values in `doctor` (DS053, §8), amendment `odd/tasks/tooling-702-705.md` S2 ([#703](https://github.com/egdev6/egdev-design-system/issues/703))". Add AC26 to AC28 to §13 |
| `packages/cli/README.md` | A DS053 row in "Doctor checks", a "Hand-written values (DS053)" paragraph in "Guard allowlist" with the table of classes, and a list of what v1 does not inspect next to DS046's "does not inspect Tailwind utilities, inline `style`" |
| `packages/cli/types/index.d.ts` | Comment only: `pattern` may also be a CSS declaration. The shape is unchanged, so the drift test stays green |
| `docs/distribution/install.md` | In the `doctor` subsection, add "and warns about hand-written colors, type and spacing values in app CSS (DS053)". Keep the single `sh` fence: `scripts/package-release.test.mjs:1254-1256` counts fences whose info string is exactly `sh` |
| `docs/distribution/consumer-requests.md` | One sentence under "Not allowed": DS053 now reports hand-written colors, type and spacing values as a warning; allowlist entries follow the placeholders rule |
| `packages/cli/src/init.mjs` (optional, new scaffolds only) | Agent block line becomes `- Do not hand-write colors, font sizes or weights, spacing or radii (DS053).` Existing marked blocks are never rewritten. `agents-init.test.mjs` pins the block text, so its golden changes with it |
| `packages/cli/CHANGELOG.md` | `## Unreleased`: DS053. `@egdev/cli` takes a **minor** bump, `0.10.0` to `0.11.0`, because a doctor check is a minor change under 0.x (`docs/distribution/versioning.md:101-102`) |

Proposed §8 row:

| Code | Severity | Check | Basis |
| --- | --- | --- | --- |
| DS053 | warning | Guard: in app CSS under `sourceDirectory`, outside `themeDirectory` and `exclude`, a declaration uses a hand-written value where `@egdev/tokens` has a token family: a literal color (a hex color, a color function with no `var()` and no `from`, or a named color; `transparent`, `currentColor` and system colors are keywords, not literals) in a color property or a custom property; a `px` or `rem` length in `font-size`, `padding`, `margin`, `gap` or `border-radius`, or in the size of `font`; a number or `bold`, `bolder`, `lighter` in `font-weight` or in the weight of `font`. `0`, `±1px`, `var()` with its fallback, strings, `url()`, other units, every other property, `@font-face`, `@property`, `@counter-style`, `@page`, `@theme` and `@media print` are not findings. One finding per declaration. An exception is an allowlist entry whose `file` is the CSS file and whose `pattern` is the whitespace-normalized declaration without `!important`. `--fail-on-pending` does not change the severity | [I, amendment `odd/tasks/tooling-702-705.md` S2] |

Proposed acceptance criteria (numbers continue after AC25; the sibling proposals use AC29 and AC31 onward):

| AC | Criterion | Test |
| --- | --- | --- |
| AC26 | DS053 reports each literal class on its fixture and stays silent on every exemption in the matrix; one finding per declaration with the exact message; DS053 alone exits 0 | Unit `ds053.test.mjs` |
| AC27 | DS053 allowlist: one entry per occurrence, stale entry is a DS042 error, `#TBD-slug` counts for DS043, `themeDirectory`, `exclude`, `sourceDirectory` and unparseable CSS are skipped | Unit `ds053.test.mjs` |
| AC28 | PRESERVE: DS040 to DS049 results and the clean-fixture doctor output are unchanged | Existing `guard.test.mjs`, `ds040` to `ds049`, `doctor.test.mjs`; differential script |

## Owner decisions

- **D1 — Add DS053 as a warning that never changes exit codes?** Recommended: yes.
- **D2 — Which classes ship in v1?** Recommended: colors, `font-size`, `font-weight`, and `px`/`rem` in `padding`, `margin`, `gap` and `border-radius`: the properties that have token families. Everything else waits.
- **D3 — `z-index`?** Recommended: not in v1, because no token family exists and Nexo's four values are local stacking. Open a design system issue for a layer scale and add a `z-index` class when it ships. Alternative: flag `|n| >= 10` now and accept allowlist entries tied to a layer-scale issue.
- **D4 — Ship `font-weight` although it is the only class that fires today?** Recommended: yes. It is in the issue, it is the documented recipe contract, and the 16 findings are real deviations whose fix or consumer request is clear. Expect 15 warnings in Nexo and 1 in Recado on day one.
- **D5 — Which units count?** Recommended: `px` and `rem` only; `0` and `±1px` exempt; `em`, `%`, viewport and container units unchecked.
- **D6 — Allowlist unit?** Recommended: one entry per declaration (`file` plus the normalized `prop: value`), duplicates separate, no new allowlist key.
- **D7 — Sources?** Recommended: `.css` including CSS modules in v1; JSX `style` objects as a fast-follow under the same code; Tailwind arbitrary values, SCSS, Less and CSS-in-JS out of scope.
- **D8 — Custom properties?** Recommended: check literal colors in `--*` declarations outside `themeDirectory`, never lengths.
- **D9 — Exemptions?** Recommended: `themeDirectory`, `exclude`, `@font-face`, `@property`, `@page`, `@counter-style`, `@theme`, `@media print`, system colors, and everything inside `var()` including fallbacks. No inline suppression comment.
- **D10 — Severity path?** Recommended: warning now; `--fail-on-hand-written` after the Nexo and Recado burn-down; default error later; each step a separate approval.
- **D11 — Cache parsed CSS roots in the guard?** Recommended: yes, as part of the same change, with the PRESERVE tests above.
- **D12 — Name DS053 in the agent block that `init` scaffolds for new apps?** Recommended: yes, in new scaffolds only; existing blocks stay as they are.
- **D13 — Release?** Recommended: minor bump of `@egdev/cli` (`0.10.0` to `0.11.0`) with the CHANGELOG entry, no token and no dependency change.

## Implementation record (T4)

What shipped, against this proposal:

- **As proposed:** DS053 as a warning that never changes an exit code; the classes, exemptions, finding text and allowlist mechanics above; `value-guard.mjs` wired in `guard.mjs` and `doctor.mjs`; `valueViolations` absent when empty; parsed CSS roots cached per source object and content in `createGuard` (D11), shared by DS041, DS046, DS047 and DS053; the agent block `init` scaffolds for **new** apps names DS053 (D12), with one bullet naming `find_capability` and `draft_consumer_request` ([#702 D14](702-mcp-capability-and-request-tools.md)); `types/index.d.ts` and the `GuardAllowlistEntry` typedef got a comment only.
- **`z-index`:** not scanned in the original implementation, as approved in L3 (D3). The layer scale is [#708](https://github.com/egdev6/egdev-design-system/issues/708).
- **#708 follow-up:** DS053 now ships the [`z-index` class](708-z-index-layer-scale.md#ds053-z-index-class), warning on CSS integer literals of 10 or more outside `var()` and `themeDirectory`; local `0`–`9` and negative integers still pass.
- **PRESERVE was not literally "unchanged".** The proposal said `guard.test.mjs`, `ds040` to `ds049` and `doctor.test.mjs` pass unchanged. 26 existing tests in `barrels`, `ds046`, `ds047` and `doctor` wrote incidental literal values in their CSS fixtures (`color: red`, the Recado `font-size: 1rem; font-weight: 700`) and assert whole guard results or exact doctor output, so DS053 correctly reported them. Their **assertions are untouched**; only those incidental values became non-literal equivalents (`color: inherit`, `var(--text-body-default)`, `var(--text-label-default--font-weight)`), which DS046 and DS047 read the same way because they check property names. The differential check was run the other way round too: the original `HEAD` test files, literals included, pass 158 of 158 against the new source with only DS053's output suppressed.
- **Not done here:** no `packages/cli/CHANGELOG.md` entry and no version bump (the parent owns the release), and no burn-down of the Nexo and Recado findings.
- **Verified by a prototype run only:** the fleet figures in the evidence section (16 findings, all `font-weight`) come from the earlier throwaway run; T4 did not rerun the implementation on the four consumers.
