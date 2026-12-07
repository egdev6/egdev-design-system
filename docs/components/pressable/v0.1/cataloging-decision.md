# Pressable v0.1 cataloging decision

- **Decision:** New primitive in `@egdev/ui`, at `packages/ui/src/primitives/pressable/`. The owner selected Pressable in [ODD L2](../../../../odd/tasks/pressable-741.md#log) for [#741](https://github.com/egdev6/egdev-design-system/issues/741).
- **Responsibility:** Add native activation, an accessible name and a focus boundary to caller-owned content without supplying the content, Material paint, a control size or a product interaction. It does not coordinate controls. The native button supplies interaction; the existing Radix Slot package supplies optional composition.

| Gate | Public React evidence and reason |
| --- | --- |
| Reuse | Button offers Material treatments, preset geometry, visible content and optional icon/loading parts. IconButton's required name is a useful precedent, but its icon slot, fixed control sizes, expanded hit area and hover/press paint do not fit arbitrary artwork. Slot alone supplies no host, focus or feedback recipe; Surface is passive. |
| Variant | A Button or IconButton variant would still bring its sizing and content contract. Removing those contracts as well as the resting and interactive paint would introduce a second kind of control behind an appearance prop. |
| Compose | GaugeGroup already supplies the passive artwork. A Button composition still needs the consumer's out-of-contract paint and sizing overrides ([ODD L1](../../../../odd/tasks/pressable-741.md#log)); Slot or Surface plus a consumer button leaves each app to recreate the control recipe. Keep the widget, readings and disclosure in the app rather than adding a composite to the system. |
| Extract | The Button and IconButton implementations do not have a separable content-sized, paint-free control. Slot and the DS focus recipe are the pieces to reuse; no existing component needs to be changed. |
| New | Pressable is a general interaction primitive, not a GaugeGroup-specific atom or disclosure molecule. Its new API and `eg-pressable` marker do not replace any existing component. |

**Name:** The [catalog](../../../CATALOGO.md) and [package barrel](../../../../packages/ui/src/index.ts) contain no Pressable or equivalent bare activation primitive. `Pressable` distinguishes the responsibility from the painted Button atom and does not imply a toggle or disclosure. See the [API naming record](spec.md#3-public-api) for props and scoped conventions.

**Inspected:** [Slot](../../../../packages/ui/src/primitives/slot/index.ts), [Surface](../../../../packages/ui/src/primitives/surface/types.ts), [Button](../../../../packages/ui/src/atoms/button/types.ts), [IconButton](../../../../packages/ui/src/atoms/icon-button/types.ts) and [GaugeGroup](../../../../packages/ui/src/molecules/gauge-group/types.ts). T1 adds only local component exports, tests, stories and records. Package imports and catalog changes belong to T2.
