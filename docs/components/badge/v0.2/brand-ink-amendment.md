# Brand ink amendment and contrast evidence

The owner selected `--color-primitive-red-250` (`#FF7A93`) in [L6 and approved the full rollout in L7](../../../../odd/tasks/requests-724-725.md#log), following [#726](https://github.com/egdev6/egdev-design-system/issues/726) (Pulso, L3–L4) and [#727](https://github.com/egdev6/egdev-design-system/issues/727) (Grafito, L5). This color-only amendment supersedes the red-200 ink in [Badge v0.2](spec.md), the [NowCard status band](../../now-card/v0.4/brand-ink-amendment.md), and the [ArticleFeature cover tag](../../article-feature/v0.4/brand-ink-amendment.md). It does not replace the approved snapshots or change any other treatment or backdrop gate.

| Use | Before | After |
| --- | --- | --- |
| Badge, `tone="brand"` with soft treatment in both registers, including NowCard's badge slot | `text-primitive-red-200` | `text-primitive-red-250` |
| NowCard status band in both registers | `text-primitive-red-200` | `text-primitive-red-250` |
| ArticleFeature featured tag, Pulso only | Scoped `text-primitive-red-200` | Scoped `text-primitive-red-250` |
| Pulso `--color-fg-brand-raised`, including `--color-link-default` | `var(--color-primitive-red-200)` | `var(--color-primitive-red-250)` |

Grafito's raised role remains neon. The solid brand Badge, Grafito's ArticleFeature tag, TipCard's category, legacy CSS, the exported Link hover token, and status/danger and Gauge colors are unchanged. Forced-colors paths still use system paint where already provided.

## AA method

Resolve the [token source](../../../../packages/tokens/src/theme.css) independently for each document register. Composite each alpha layer from back to front in sRGB channels (`alpha * foreground + (1 - alpha) * background`). Linearize with the WCAG sRGB transfer function and calculate relative luminance with weights 0.2126, 0.7152 and 0.0722. The ratio is `(Lighter + 0.05) / (Darker + 0.05)`; judge **4.5:1 for small text** before display rounding. The [Wave 2 bound](../../../proposals/website-vi/pulso-parity-wave-2.md#contrast-proof-and-safety-gate) applies to named glass recipes, not to ordinary overlays over light content. Use the maximum 4.5% white stop for Material sheen and the full red inset bound for resting card glass. These are computed comparisons, not a new browser or visual-conformity result.

### Direct ink and reference paint

The four-value rows are surfaces 0 / 1 / 2 / 3. Ratios use red-250 unless marked unchanged. Bare and raised surfaces serve as reference paint for transparent role users; this table does not change Grafito's raised role.

| Backdrop | Grafito | Pulso |
| --- | ---: | ---: |
| Bare tonal surfaces | 7.35 / 6.86 / 6.24 / 5.46 | 7.96 / 7.53 / 7.04 / 6.40 |
| Tonal surfaces at maximum sheen | 6.60 / 6.07 / 5.47 / 4.75 | 7.34 / 6.83 / 6.30 / 5.66 |
| Badge red .12 on bare tonal surfaces, including a selected Table row | 6.86 / 6.41 / 5.88 / 5.22 | 7.31 / 6.81 / 6.31 / 5.74 |
| Badge red .12 on tonal surfaces at maximum sheen, including a current NavList row on surface-2 | 6.19 / 5.74 / 5.23 / 4.63 | 6.71 / 6.20 / 5.70 / 5.16 |
| Badge on surface-3, 12.5% down the sheen | 4.80 | At least 5.16 at maximum sheen |
| Badge on the document canvas | 6.86 | 7.98 |
| Badge on generic overlay over black | 6.27 | 6.49 |
| Badge on generic overlay over white | 3.75 — known gap, tracked in [#728](https://github.com/egdev6/egdev-design-system/issues/728) | 4.95 |
| Badge on generic overlay over `#CCCCCC` | 4.19 — known gap, tracked in [#728](https://github.com/egdev6/egdev-design-system/issues/728) | At least 4.95, bounded by the white case |
| Badge over ListItem's strongest `new` tint | 5.83 | 6.04 |
| NowCard soft Badge on surface-1 + sheen / bounded glass rest and hover / opaque fallback | 5.74 minimum | 5.37 / 5.70 / 7.97 |
| NowCard band on surface-1 + sheen / bounded glass rest and hover / opaque fallback with red .12 | 5.74 minimum | 5.37 / 5.70 / 7.46 |
| ArticleFeature tag on media or opaque fallback | 5.31, black on neon (unchanged) | 7.97; 7.46 if tint applies but the generated plate gradient is unsupported |
| ArticleFeature tag on the tinted generated cover | Solid black on neon (unchanged) | At least 4.62 on the gradient alone; see label-box samples below |

The strongest Grafito surface-3 sheen under the Badge tint produces `rgb(78.516 48.7564 59.4384)`. Pulso card glass at rest is bounded by `rgb(56.096 35.696 40.016)`; with the red .12 fill, the result is `rgb(79.96448 31.41248 41.69408)`. NowCard hover drops the inset and retains its fill. The NowCard Badge fallback is opaque near-black; the band still composites its tint over the opaque card.

**Known gap, tracked in #728:** Grafito's generic overlay is `rgba(35, 36, 40, .84)` and does not bound its backdrop. Over uniform `#CCCCCC` the Badge's red .12 yields `rgb(85.1952 55.3344 64.7712)`, **4.83 → 4.19:1**. The failing regression range for uniform neutral backdrops is `#ABABAB` through `#ECECEC`. Over white the pre-existing gap is **4.32 → 3.75:1**. L7 accepts these gaps for this rollout and directs the follow-up to the overlay recipe; **neither is an AA pass**.

### Generated ArticleFeature label box

The featured tag is positioned 16px from the top and left of the 2:1 plate (`top-4 left-4`). Its 1px border, 10px inline padding, 6px block padding, and 14px/1.2 label make the text line start at **(27, 23)** and end at **y = 39.8**. For the default **Featured** label, scale the archived 61px Grafito Badge width after subtracting its two 8px pads and two 1px borders; the 43px text advance at 11.2px becomes 53.75px at 14px in the same face. This puts the text box at `x=27–80.75, y=23–39.8` and the outer box at `x=16–91.75, y=16–46.8`. Source: [archived browser width](../../article-feature/v0.1/observed/browser-finding-diagnostics.json) and the [current cover recipe](../../../../packages/ui/src/molecules/article-feature/types.ts), not a new glyph measurement.

Sample the 160° linear stops and the radial red .35 at 85%/0% with its existing 60% fade, then composite the Badge's red .12. The paint height excludes the plate's 1px bottom border. The last column also allows full .07 white coverage where the decorative word's line could overlap the label. The previous `(527, 30)` sample on a 620px plate is outside this label box. The gradient-only 4.62:1 lower bound comes from bounding each color channel over cells in the normalized plate (including the larger area outside the label), before linearizing. Caller-provided artwork is not covered by the gradient calculation.

| Plate width (CSS px) | Worst gradient sample under outer box | Worst case allowing the decorative word under text |
| --- | ---: | ---: |
| 199.625 | 6.73 | 5.82 |
| 286 | 6.70 | 5.72 |
| 317.625 | 6.68 | 5.70 |
| 419.625 | 6.65 | 6.70 |
| 620 | 6.61 | 6.65 |
| 1207.625 | 6.58 | 6.60 |

### Pulso raised-role class inventory

A source scan under `packages/ui/src` found 21 production `text-fg-brand-raised` class occurrences, one story occurrence, and three `text-link-default` occurrences that use the same role. The table excludes test assertions and the legacy stylesheet's variable references. Paths are relative to that source root. An unpainted part uses its host paint: black / warm ambient **8.46 / 8.35**, tonal surfaces as above, generic overlay over black / white **7.22 / 5.34**, bounded card glass **5.84**, or opaque near-black **7.97**. The earlier 92% card recipe with sheen over black / white gives **6.93 / 5.45** as a reference, separate from the named glass card.

| Class source | Backdrop and red-250 ratio |
| --- | --- |
| `atoms/link/types.ts:92,94` — plain and deprecated underlined alias | Host paint. Bounded TopBar transparent **7.42**, scrolled glass **7.75**, or opaque **7.97**. Quiet does not use this role. |
| `primitives/prose/types.ts:64,94` — links and raised inline code | Host paint, or table header surface-2 **7.04**. |
| `primitives/text/types.ts:99` — Text/Heading accent, including SectionHeader | Host paint; the inverse recipe uses a different role. |
| `atoms/pull-quote/types.ts:82` — raised accent | Host paint, including raised surface-1 / 2 / 3 with sheen **6.83 / 6.30 / 5.66**. |
| `atoms/toggle/types.ts:97` — on-state icon | Surface-3 with maximum sheen **5.66**. |
| `atoms/stat/types.ts:88` — highlighted delta | Surface-1 with maximum sheen **6.83**. |
| `atoms/spinner/Spinner.stories.tsx:60` — inherited spinner ink | Surface-1 with maximum sheen **6.83**; story only. |
| `molecules/project-card/types.ts:272` — code prompt glyph | Recessed surface-0 **7.96**. |
| `molecules/terminal-card/useTerminalCard.ts:22` and `types.ts:153` — glyph and terms | Inside card: bounded glass **5.84**, opaque **7.97**. Standalone bar: surface-2 with sheen **6.30**. |
| `molecules/article-feature/types.ts:265,278` — eyebrow and action | Bounded card glass **5.84**, opaque **7.97**, not the generated plate. |
| `molecules/table/types.ts:189` — body code | Normal raised surface-1 **6.83**, hover white .03 **6.32**, current red .10 **6.32**, selected surface-3 **6.40**. |
| `molecules/list-item/types.ts:161,162` — editorial and editorial-divided trailing on hover | Bounded editorial hover **7.14**, opaque **7.97**, divided default hover surface-2 **7.04**. Transparent states depend on host paint. |
| `molecules/list-item/types.ts:165,264` — new row and emphasized metadata | New: red .11 over surface-1 **6.88** minimum. Metadata follows its row paint, including bounded editorial rest **7.77**. |
| `molecules/timeline/types.ts:201,215` — highlighted brand type and command | Highlight red .10 / command white .03: on surface-1 + sheen **6.32 / 6.32**; surface-3 + sheen **5.25 / 5.19**; generic overlay over white **5.03 / 4.89**. |
| `organisms/calendar-grid/types.ts:123,135,145` — weekday, Today, new-entry metadata | Today red .07 over canvas **8.23**, raised surface-1 **6.49**, or generic overlay over white **5.13**. New metadata **6.88**. |
| `organisms/section-nav/types.ts:198` — list numbers and shared pill base | Bounded list plain/current **7.94 / 7.42**; opaque equivalents **7.97 / 7.46**. The pill's scoped override at line 211 keeps neon (**4.96 / 5.00** on bounded/opaque paint); red-250 would be **7.91 / 7.97** there but does not replace that override. |
