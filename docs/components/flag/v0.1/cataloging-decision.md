# Flag v0.1 cataloging decision

- **Decision:** New atom in `@egdev/ui`, at `packages/ui/src/atoms/flag/`. The owner selected the Flag atom in [ODD L2](../../../../odd/tasks/flag-740.md#log) for [#740](https://github.com/egdev6/egdev-design-system/issues/740).
- **Responsibility:** Draw one passive national flag from a closed artwork set. No independent slots, controls, state coordination, domain data or product layout. It is not a general geometry or Material primitive. No Radix base or prerequisite component.

| Gate | Public React evidence and reason |
| --- | --- |
| Reuse | `Icon` has a closed `name` set and draws one `currentColor` glyph; no national artwork is available. `Logo` is EGDEV identity only. Existing emoji fail on Chrome/Edge on Windows without a flag font. |
| Variant | Adding flags to `Icon` would change its monochrome stroke/fill contract; adding them to `Logo` would change its brand scope. Reuse Logo's internal artwork-data pattern, not its renderer or palette. |
| Compose | `LanguageSwitcherItem.icon` already accepts a decorative ReactNode; `hideLabel` retains full accessible language names. The slot cannot supply the missing artwork itself. Built-in artwork keyed by `lang` would equate a language tag with a country, replace the host's decision and prevent reuse elsewhere. App-authored SVG colors are outside the consumer contract. |
| Extract | Neither LanguageSwitcher nor Chip embeds flag artwork to extract. Chip supplies only the generic sized slot; LanguageSwitcher keeps the slot and the host still chooses the art. |
| New | Add one reusable Flag atom. The [web consumer amendment](../../../CATALOGACION.md#web-consumer-amendment-approved-2026-11-02) permits a generic web building block without waiting for a second app. |

**Inspected:** [package barrel](../../../../packages/ui/src/index.ts), [Icon props](../../../../packages/ui/src/atoms/icon/types.ts), [Logo precedent](../../logo/v0.1/implementation.md), [LanguageSwitcher props](../../../../packages/ui/src/molecules/language-switcher/types.ts), [Chip slot](../../../../packages/ui/src/atoms/chip/types.ts) and the [catalog](../../../CATALOGO.md). The [v0.1 contract](spec.md) records new named exports, the stable `eg-flag` root and the tests and stories; no existing import or component behavior changes.
