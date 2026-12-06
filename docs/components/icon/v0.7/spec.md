# Icon v0.7 — TikTok and Discord glyphs

- **Authority:** [#725](https://github.com/egdev6/egdev-design-system/issues/725) and the [S2 / L2 owner decision](../../../../odd/tasks/requests-724-725.md#log): “Dibujar los dos glifos”. Plans go in the implementation commit. This snapshot records that direction and its delegated geometry, not separate approval of this content digest or of a visual reference.
- **Amends:** [v0.6](../v0.6/spec.md). Anything not stated here is unchanged.
- **Snapshot identity:** `version: 0.7`; `contentSHA256: d0d43e389c3f4092377125d44e4ca82847535aff8f7b01246f953971d0ee4dd9`; `visualHashes: Pending`; `approvalReference: odd/tasks/requests-724-725.md S2/L2`; `canonicalIssue: https://github.com/egdev6/egdev-design-system/issues/58`; `consumerRequest: #725`; `latestPublishedComment: Pending`.
- **Hash:** SHA-256 of the UTF-8 payload from the purpose heading through EOF, including the final LF.

## 1. Purpose and scope

Give the website two network glyphs for its existing social controls. Extend the exported Icon atom's glyph selection; the consumer's generic `play` and `users` workarounds do not identify the networks. No new component, social profile data or link behavior.

## 2. Anatomy and composition

Each addition is one `path` with only a `d` attribute inside the existing inline `svg.eg-icon`. The current hook, SVG root and Radix AccessibleIcon composition are unchanged.

## 3. Public API

`IconName` grows from 54 to 56 literals: `'tiktok'` and `'discord'` join the existing brand group. `name` stays required with no default and uses the existing `@control select` metadata. All other props, defaults and exports stay unchanged. Consumers with exhaustive `Record<IconName, …>` maps need two new entries.

**Prop naming:** Reuses [`icon-glyph-name`](../../../prop-naming.md#conventions-and-observed-usages) from the [canonical registry](../../../../skills/_shared/prop-naming.json). No new prop or convention exception. T3 refreshes the usage count and the four `IconProps` source hashes.

## 4. Behavior

Icons remain passive. The glyphs do not add state, events or direction-dependent transforms.

## 5. Accessibility

Omitted or empty `label` leaves the SVG hidden and non-focusable. With a non-empty `label`, Radix AccessibleIcon exposes the name while the SVG itself stays hidden. For social links, pass the accessible name to the containing control and leave its glyph decorative; the new names do not automatically label the control.

## 6. Appearance

- **TikTok:** A closed note outline with a round, hollow bowl left of the stem and a short flag offset to its right.
- **Discord:** A rounded controller-face outline with paired upper notches, lower grips and two short rounded eye strokes.
- Both inherit the same 24 × 24 viewBox, 1.75 currentColor stroke, round caps and joins, and no default fill as the existing brand glyphs. No child paint overrides; the painted outlines stay at least 1 viewBox unit from every edge. The existing `filled` option is unchanged.
- **Provenance:** Hand-drawn from recognizable shapes for this stroke set; neither path copies a trademarked asset file. The data-module count is 25 Foundation + 26 Lucide + 3 derived (including the reflected arrow) + 2 Quorb panel glyphs = 56.
- No stylesheet, tokens or dependencies. No approved comparable expected-design image; visual conformity is **Not evaluated**.

| Name | Path `d` |
| --- | --- |
| `tiktok` | `M11.5 3H16C16.5 5.8 18.3 7.3 21.5 7.6V11.5C19.5 11.4 17.6 10.7 16 9.5V15.5C16 19 13 22 9.25 22 5.5 22 2.5 19.2 2.5 15.5 2.5 11.9 5.2 9.2 8.5 9V12.8C7.2 13 6.25 14 6.25 15.5 6.25 17 7.4 18.2 8.9 18.2 10.4 18.2 11.5 17 11.5 15.5Z` |
| `discord` | `M8.5 6.5 7.5 4.5C5.7 4.8 4.5 5.4 3.8 6.4 2.8 8.4 2.25 11.4 2.25 16.3 3.4 17.6 5.05 18.6 6.9 19L8.25 16.8C10.6 17.5 13.4 17.5 15.75 16.8L17.1 19C18.95 18.6 20.6 17.6 21.75 16.3 21.75 11.4 21.2 8.4 20.2 6.4 19.5 5.4 18.3 4.8 16.5 4.5L15.5 6.5C13.25 5.9 10.75 5.9 8.5 6.5ZM8.75 11.5V13M15.25 11.5V13` |

## 7. Acceptance criteria

| ID | Promise → check |
| --- | --- |
| I1 | Exactly 56 unique names across the public type, path record and Gallery → focused inventory tests. |
| I2 | Each name renders its outlined path on the existing SVG grid with the existing stroke treatment → literal path and root assertions; parse bounds including stroke and inspect a raster preview. |
| I3 | Omitted, empty and explicit labels retain existing accessibility behavior → public render tests. |
| I4 | Source describes both glyphs as derived and accounts for all 56 → provenance header check. |
| I5 | Shared catalog, Storybook metadata, registry, artifact and MCP projections match the widened API → T3. |

See the [implementation plan](implementation-plan.md) and [observed evidence](implementation-evidence.md).
