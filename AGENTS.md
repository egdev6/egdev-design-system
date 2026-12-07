# Contexto para agentes — egdev-design-system

Este archivo se inyecta como contexto a cualquier agente que trabaje en el repo. Es corto a propósito: los flujos detallados viven en `skills/`.

## Proyecto

**EGDEV Foundation** en código: sistema de diseño de egdev.es y de las herramientas egdev. Monorepo pnpm.

| Paquete | Ruta | Rol |
|---|---|---|
| `@egdev/tokens` | `packages/tokens` | Token CSS source (`theme.css`) and compiled native artifact (`tokens.css`) |
| `@egdev/ui` | `packages/ui` | Radix-based component library: primitives to templates |
| `@egdev/system` | `packages/system` | Data-only artifact: `design-system.json` and the generated `system.md` |
| `@egdev/mcp` | `packages/mcp` | Offline, read-only MCP server over the `@egdev/system` artifact |
| `@egdev/cli` | `packages/cli` | The `egdev-ds` command (`init`, `upgrade`, `upgrade --add`, `doctor`, `status`) for consumer apps |

**Stack:** React 19 · strict TypeScript · individual `@radix-ui/react-*` packages · CVA · Tailwind v4 appearance utilities backed by `@egdev/tokens` · `cn()` (`clsx` + `twMerge`) · Storybook 10 · Vitest · Biome · pnpm.

**Comandos:** `pnpm storybook`, `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm build`, `pnpm tokens`. Packaging and distribution: `pnpm release:pack` (tarballs plus `release/release.json`), `pnpm test:cli`, `pnpm test:cli:consumer`, `pnpm test:package-release`, `pnpm artifact`, `pnpm system:docs`; the full list is in the root `package.json` `scripts`.

**Distribution:** products consume the five-package release set as local tarballs, installed and upgraded with `egdev-ds`; see [docs/distribution/](docs/distribution/) ([install](docs/distribution/install.md), [egdev-ds](docs/distribution/egdev-ds-cli.md), [versioning](docs/distribution/versioning.md)).

**Current React availability:** the public exports of `packages/ui/src/index.ts` are authoritative; [the catalog](docs/CATALOGO.md) lists them by level. They include primitives such as Surface, atoms such as IconButton, molecules such as Tabs, and the web-catalog organisms and templates (e.g. WebSection, WebTemplate). `cn` is a utility, not a component. Never infer availability from CSS, stories or the catalog alone; check the barrel. Gauge keeps its [effective v0.10 contract and separate plan approval](skills/_shared/component-contract.md#current-gauge-contract); being exported does not establish catalog-wide M3 compliance for any component.

## Documentos que mandan

- `docs/ARQUITECTURA.md` — paquetes, niveles, Radix y estilos.
- `docs/MATERIAL.md` — Material v2: superficies tonales, borde de luz, sombras de dos capas, pozos y overlays.
- `docs/CATALOGACION.md` — reutilizar → variante → componer → extraer → nuevo.
- `docs/CATALOGO.md` — nivel, paquete y base Radix de cada componente (se genera desde `scripts/catalog_data.py`).
- `skills/_shared/component-contract.md` — contrato de componente.
- [Prop naming source](skills/_shared/prop-naming.json) and [generated reference](docs/prop-naming.md): before new/changed own props, follow the [shared lookup/review workflow](skills/_shared/component-contract.md#prop-naming-registry); record exact conventions in specs/issues, never infer global approval or migrate APIs automatically.

## Reglas que no se negocian

- Antes de crear un componente, se intenta reutilizar o añadir una variante (`docs/CATALOGACION.md`).
- Comportamiento interactivo siempre con Radix si existe la primitiva. Nunca reimplementar teclado, foco ni ARIA.
- Radix se importa por paquetes individuales: `import * as TabsPrimitive from '@radix-ui/react-tabs'`. La actualización M1 mantiene la API y el CSS legado; M2 fija las normas y M3 adapta los componentes al contrato.
- `type`, nunca `interface`. Nunca `any`.
- Ni colores, ni espaciados, ni fuentes a mano: solo variables de `@egdev/tokens`. Si falta un token, se propone en `packages/tokens/src/theme.css` y se pide confirmación.
- Limited Gauge numeric-geometry exception: static `w-[var(--eg-gauge-size)]` / `h-[var(--eg-gauge-size)]` and a numeric CSS-pixel custom property only; presets use approved token utilities. No dynamic class interpolation or inline appearance; see the shared contract. API/validation and stylesheet-role approval remain separate.
- Limited GaugeGroup numeric-geometry exception ([#677](https://github.com/egdev6/egdev-design-system/issues/677), [owner decision L2](odd/tasks/quorb-requests-676-677-682.md#log)): the same numeric-diameter limits apply. Static `w-[var(--eg-gauge-group-size)]` / `h-[var(--eg-gauge-group-size)]` read only a validated numeric CSS-pixel custom property; presets use approved token utilities. No dynamic class interpolation or inline appearance. API/validation and stylesheet-role approval remain separate.
- Limited PreviewFrame zone geometry exception: exactly the static `left-[var(--eg-zone-x)]`, `top-[var(--eg-zone-y)]`, `w-[var(--eg-zone-w)]`, `h-[var(--eg-zone-h)]` utilities read validated, clamped, unit-bearing percentage custom properties set per zone. No other inline geometry or appearance is authorized.
- Limited Carousel rail coverflow exception ([#731](https://github.com/egdev6/egdev-design-system/issues/731), [owner decision L4](odd/tasks/carousel-rail-731.md#log)): only Carousel with `trackLayout="rail"` and opt-in `coverflow` may set the validated, unitless `--eg-rail-d` (−2.5 to 2.5) and `--eg-rail-ad` (0 to 1.6) inline on each slide. Static utilities read those values only for the [v0.7](docs/components/carousel/v0.7/spec.md#6-appearance) poster projection, opacity and image brightness. Preserve native snap, visible focus, and flat, opaque, unfiltered posters in reduced motion and forced colors. No interpolated classes, color values, other inline geometry or appearance, or extension to another component.
- Excepción limitada de color para ColorSwatchGroup: solo el parche decorativo `aria-hidden` de cada muestra predefinida puede usar la única utilidad estática `bg-[color:var(--eg-swatch-color)]`, con `--eg-swatch-color` inline únicamente tras validar un color sRGB hexadecimal opaco de seis dígitos. No se autoriza ninguna otra apariencia inline, expresión CSS ni interpolación dinámica de utilidades, ni aplicar esta excepción a otras partes o componentes.
- Limited color exception for ProgressBar: only the fill element of the `default` variant (including omission of `variant`) may use the single static `bg-[color:var(--eg-progress-fill)]` utility, with `--eg-progress-fill` set inline only after validating an opaque six-digit hexadecimal sRGB color (`#rrggbb`, case-insensitive). No other inline appearance, CSS expression or dynamic utility interpolation is authorized, nor may this exception be applied to other parts or components.
- Limited color exception for GaugeGroup ([#724 Quorb follow-up](https://github.com/egdev6/egdev-design-system/issues/724#issuecomment-7455988024), [owner decision L2](odd/tasks/series-color-724b.md#log)): only the arc element of an available normal reading may use the single static `[--eg-gauge-fill:var(--eg-gauge-ring-color)]` utility, with `--eg-gauge-ring-color` set inline only after validating an opaque six-digit hexadecimal sRGB color (`#rrggbb`, case-insensitive). Warning, critical and muted keep their existing paint. No other inline appearance, CSS expression or dynamic utility interpolation is authorized, nor may this exception be applied to the track, list, another part or another component.
- Limited Flag artwork-color exception ([#740](https://github.com/egdev6/egdev-design-system/issues/740), [owner decision L2](odd/tasks/flag-740.md#log)): only `packages/ui/src/atoms/flag/flag-artwork.ts` may contain the fixed national flag colors for the closed `es`/`gb` set, used only as SVG fills on Flag's decorative artwork. The frame remains token-backed, with a system-color outline in forced colors. No caller-supplied paint, inline styles, dynamic utility interpolation, or token bypass elsewhere or in another component is authorized.
- Use a named `z-<layer>` utility or `var(--z-index-<layer>)` for role-based stacking. Bare `0` to `9` and negative integers are reserved for local stacking in a context the component or app owns. A layer does not escape its stacking context. Floating components follow the layer assigned by their approved spec.
- No flat replacements: background, border and shadow must follow [Material](docs/MATERIAL.md). Compose Material paint through the exported Surface primitive (`surfaceVariants`) or a recipe approved in the component's spec (e.g. Gauge's transparent native-frame recipe, ProjectCard's well + single scrim); any other Material composition needs an approved recipe. No handwritten shadows/gradients or generic Surface-class cloning.
- Declare utility variants with CVA in `types.ts`; compose each supported part with `cn()`. Six meaningful files are mandatory; `component-name.css` is optional and exists only when the spec/plan approves a meaningful compliant role. Without one, the spec states “No stylesheet”: no dummy CSS or invented replacement. Extra internal, non-exported modules (e.g. an engine port) only when the spec names them (see the shared contract).
- Style Radix/ARIA/`data-state` attributes through Tailwind data/aria variants; never mirror states into classes.
- Cada componente tiene su clase raíz estable `eg-<nombre>` (API pública). Nunca se estila por `id`; los `id` solo para accesibilidad, con `useId()`. Estados propios en `data-state`.
- Stable `eg-*` roots (including `eg-icon-btn`) are public markers, not a required BEM visual engine. Preserve legacy styles/consumers until parity and migration approval. Use minimal justified global CSS; approved hand-authored component recipes use `@layer components`, utilities their natural layer. `className` is not blanket appearance-override permission; document and test supported merge precedence.
- No añadir ni cambiar valores de tokens en `packages/tokens/src/theme.css`, ni añadir dependencias, sin confirmación del usuario. `tokens.css` es un artefacto compilado: no se edita.
- Código, tests y toda documentación nueva o actualizada en inglés: fichas, READMEs, JSDoc y stories (incluidos textos visibles y ejemplos). No traducir contenido heredado fuera del alcance autorizado.
- Commits en Conventional Commits: `<tipo>(<ámbito>): <descripción>`.

## Skills

| Cuándo | Skill |
|---|---|
| Se propone un componente nuevo o se duda de su nivel | `skills/component-cataloging/SKILL.md` |
| Se define o cambia la ficha individual de un componente | `skills/component-spec-proposer/SKILL.md` |
| Se implementa o porta un componente desde EGDEV Foundation | `skills/component-contributor/SKILL.md` |
| Se revisa un componente existente | `skills/components-auditor/SKILL.md` |
