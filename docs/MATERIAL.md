# Material

Desde octubre de 2026 (Material v2), EGDEV Foundation deja de ser plano: el rojo no cambia, cambia cómo están hechas las superficies. Desde Grafito (9 de octubre de 2026) la escalera de superficies es gris en lugar de negra. Este documento es la referencia para implementar componentes y pantallas con materia.

Origen: la versión 37 del artefacto *EGDEV Foundation* (Claude Design). Material v2 se aplicó a la web y a las seis apps; Grafito se validó en Quorb y se llevó a la web Pulso el 10 de octubre de 2026. Las decisiones están en [DECISIONES.md](DECISIONES.md).

## Principios

1. **Superficies tonales (Grafito).** Cuanto más arriba, más clara, y cada nivel es un escalón de gris visible a simple vista. En oscuro la elevación se ve por tono, no por sombra. El negro puro solo queda en el velo de los modales (`--color-bg-scrim`), el texto sobre neón y las piezas Show.
2. **Bandas.** Un panel se parte en bandas tonales en lugar de líneas: cabecera un tono por encima del cuerpo, pie un tono por debajo (ModuleCard `--banded`).
3. **Borde de luz.** Toda superficie elevada lleva 1px de luz en el canto superior y un brillo cenital que se apaga hacia abajo. La separación entre superficies es una hairline blanca, no el rojo.
4. **Sombras de dos capas.** Una pegada y otra amplia; nunca una sola sombra desplazada.
5. **Lo que se rellena se hunde, lo que se pulsa sobresale.** Inputs, buscador, casillas, pistas de progreso y el segmentado son pozos; botones, chips y lo seleccionado sobresalen.
6. **Solo flota lo que flota.** Menús, barra superior con scroll, paleta de comandos y paneles sobre el escritorio son overlays translúcidos, con alternativa sólida.
7. **Una firma por vista.** La tarjeta hot (ProjectCard `--feat`) es el único elemento con canto rojo y halo; todo lo demás se queda callado.
8. **Movimiento con intención.** Hover con muelle corto, pulsación seca. Con `prefers-reduced-motion`, sin desplazamientos.

## Tokens

| Token | Valor | Uso |
|---|---|---|
| `--color-surface-0` | #141518 | Canvas y pozos. `--color-bg-canvas` vale lo mismo |
| `--color-surface-1` | #1B1C20 | Tarjetas, paneles, barras laterales, tablas. `--color-bg-surface` es su alias |
| `--color-surface-2` | #232428 | Hover, cabeceras de tabla y de panel (`--banded`), diálogos |
| `--color-surface-3` | #2D2E33 | Lo seleccionado (nav activa, segmento, IconButton pulsado) y la cabecera de un panel flotante |
| `--color-surface-overlay` | 93% of `--color-surface-2` in Grafito; 93% of `--color-bg-canvas` in Pulso | Floating fill with `--blur-overlay` (20px) and `saturate(150%)`; without color mixing the token is solid level 2 in Grafito and solid canvas in Pulso |
| `--color-border-hairline` / `-strong` | blanco 8 % / 14 % | Separación de superficies; `-strong` en hover y overlays. Los controles siguen con `--color-border-control` (≥3:1) |
| `--gradient-sheen` | blanco 4,5 % → 0 | Brillo cenital, apilado sobre el color de la superficie |
| `--shadow-edge` / `-strong` | inset 1px blanco 7 % / 13 % | Borde de luz |
| `--shadow-elev-1` · `-2` · `-3` | dos capas | Tarjeta · hover y destacado · overlay |
| `--shadow-well` | inset negro suave | Pozos |
| `--color-bg-scrim` | #000 | Velo de modales y diálogos (con transparencia) |
| `--color-fg-muted` · `--color-border-control` | #A1A2A8 · #7A7B81 | Subidos con Grafito para mantener ≥4,5:1 y ≥3:1 en surface-3 |
| `--color-fg-brand-raised` | Register ink; red-250 on overlays | Use the raised role for brand text on floating surfaces. Do not use canvas-only neon text on overlays. |
| `--shadow-ring-brand` | 3px rojo 22 % | Foco suave de campos (no sustituye a `--shadow-focus`) |
| `--gradient-btn-primary` (+ `-hover`), `--shadow-btn-primary` (+ `-hover`, `-pressed`) | | Botón primario: degradado, bisel y halo. Texto negro ≥4,7:1 en todo el botón |
| `--gradient-btn-secondary` (+ `-hover`) | | Secundario, sobre surface-1 |
| `--gradient-chip-active`, `--gradient-post-new`, `--gradient-progress` | | Chip activo, lo que añade el agente, carga de ProgressBar |
| `--gradient-hot`, `--shadow-hot` | base #22121A | Tarjeta firma. La base subió de #0E0709 para no leerse como un agujero sobre gris |
| `--ease-spring`, `--ease-snappy`, `--duration-press` | | Hover con muelle; pulsación en 90ms |

## Recipes — visual semantics, not a CSS mandate

These historical CSS recipes define binding Material semantics, not permission to hand-author per-component appearance or copy literal values into utilities. Use token-backed Tailwind/CVA; wells, overlays, solid/reduced-transparency fallbacks, reduced motion and focus remain mandatory. Compose Material paint through the exported Surface primitive (`surfaceVariants`) or a recipe approved in the component's spec. Gauge's approved transparent-frame exception is specified below; do not clone retired Surface classes. Public exports are listed in `packages/ui/src/index.ts` and cataloged in [CATALOGO.md](CATALOGO.md); availability does not establish catalog-wide M3 compliance or approve contract changes. Minimize justified global CSS; approve any recipe exception and any optional stylesheet role in spec/plan. No new hardcoded values, tokens or dependencies without explicit approval.

The following historical recipes illustrate Material semantics, not the Surface API contract. Surface is exported; Gauge's accepted 0px frame border does not change Surface's base hairline or every well recipe.

```css
/* Elevated surface: historical Material semantics. */
background: var(--gradient-sheen), var(--color-surface-1);
border: 1px solid var(--color-border-hairline);
box-shadow: var(--shadow-edge), var(--shadow-elev-1);

/* Overlay: historical Material semantics. */
background: var(--color-surface-overlay);
backdrop-filter: blur(var(--blur-overlay)) saturate(150%);
border: 1px solid var(--color-border-hairline-strong);
box-shadow: var(--shadow-edge-strong), var(--shadow-elev-3);
@media (prefers-reduced-transparency: reduce) { background: var(--color-surface-2); backdrop-filter: none; }

/* Well: existing Material semantics. */
background: var(--color-surface-0);
box-shadow: var(--shadow-well);

/* Panel en bandas (Grafito; hoy en legacy/bundle.css como ModuleCard --banded) */
cabecera: background: var(--gradient-sheen), var(--color-surface-2); border-bottom: 1px solid var(--color-border-hairline); box-shadow: var(--shadow-edge);
cuerpo:   background: var(--color-surface-1);
pie:      background: var(--color-surface-0); border-top: 1px solid var(--color-border-hairline);
/* Sobre --glass todo sube un tono: cabecera surface-3, pie surface-1. */

/* Pulsado */
.eg-x:active { transform: translateY(1px) scale(.97); transition-duration: var(--duration-press); transition-timing-function: var(--ease-snappy); }
```

### Overlay ink and contrast

Grafito uses `color-mix(in srgb, var(--color-surface-2) 93%, transparent)`. Pulso mixes its
black `--color-bg-canvas` at the same percentage ([#780](https://github.com/egdev6/egdev-design-system/issues/780)).
Without color mixing the token falls back to its register's solid base. The shared Surface recipe
still uses solid level 2 and no backdrop filter when reduced transparency is requested. Pulso's
existing Surface fallback when mixing or blur is unavailable also stays solid level 2 with no
filter. These Surface fallbacks keep the strong edge and elevation.

The token stylesheet scopes the existing brand and default Link ink roles to the shared overlay
class pair (`.eg-surface.bg-surface-overlay`). They resolve to red-250 for small text. A plain
Link (including the deprecated `underlined` alias) uses red-200 on hover while keeping its
underline at rest. Quiet Links stay neutral. Do not carry canvas-only neon text onto the overlay.
This does not change ink outside the overlay, the soft brand Badge's red-250, or the focus
and primary-action tokens.

The [contrast check](../scripts/overlay-contrast.mjs) measures the painted overlay over a
uniform white underlay, including local tints and gradient stops. It requires at least
4.5:1 for ordinary text and 3:1 for the measured focus-ring ink.

## En la web (Pulso)

- **Pro sobre gris, Show sobre negro.** Las secciones de lectura llevan SectionShell `--grafito`: `--color-surface-0` al 50 % sobre el fondo de partículas, que el director baja a 0.6 en perfil `read`. Las escenas (hero, capítulo, Lab, Live, Comunidad, cierre) siguen en negro con el 3D.
- **Fundidos solo en los bordes del grupo** (`--fade-top`, `--fade-bottom`): about + build, think + blog, discord y footer. Entre dos secciones grises seguidas no hay fundido.
- **Tarjetas sólidas en gris.** Dentro de `--grafito`, las tarjetas de la web pierden el cristal y pasan a `surface-1` (hover `surface-2`); la ProjectCard `--feat` sigue siendo la tarjeta hot.
- **Bandas.** Cabecera de TerminalCard y CommunityCard en `surface-2`; pie de NowCard en `surface-0`.
- Historical location: `legacy/bundle.css`. Preserve these styles and consumers until visual parity and an explicitly approved migration; porting does not automatically authorize moving/deleting rules.

## App-controlled surface opacity

Grafito's shared overlay uses level 2 at 93% opacity. When an app lets the user scale a level-2 floating surface's opacity at runtime ([#750](https://github.com/egdev6/egdev-design-system/issues/750)), derive the fill from the level-2 token instead of re-declaring its RGB value. This example does not change the shared Pulso overlay. No extra token is needed:

```css
/* --panel-alpha: app-owned number from 0 to 1 */
background-color: color-mix(in srgb, var(--color-surface-2) calc(var(--panel-alpha) * 100%), transparent);
```

The equivalent Tailwind v4 utility is `bg-surface-2/[calc(var(--panel-alpha)*100%)]`; `bg-surface-2/(--panel-alpha)` works only when the property holds a percentage. Both fall back to solid level 2 without `color-mix`. The fill follows the register, because Pulso redefines level 2.

- At 1 the result is solid level 2. Keep the floating-surface edge, elevation and blur; this replaces only the fill.
- Keep the overlay ink rules when changing the fill. The shared recipe's white-underlay results do not carry over to a lower alpha. Text and controls must keep 4.5:1 and 3:1 against the actual composite, so clamp the app's minimum or ensure a dark, controlled backdrop.
- Use solid level 2 when the user requests reduced transparency, and in forced colors.

## Pulso website register

The old grey reading wash above is historical for the website; Grafito apps and legacy styles are unchanged. The Pulso host sets `data-eg-register="pulso"` on `<html>` before first paint and paints the body from the document tokens. Keep `WebTemplate`, `SectionShell register="pro"`, and `Footer register="none"` transparent in reading groups. Put scenic effects behind content; do not add washes or masks at reading seams.

- Raise a level-1 body with the same neutral hairline, top sheen, light edge and two-layer elevation as Grafito. Level 2 remains the existing hover/upper band; level 3 remains the highest or selected band. Wells use solid level 0 and the inset shadow without sheen.
- Shared floating overlays, including CommandPalette and the TopBar mobile menu, use the 93% black canvas fill and retain the ink, blur, saturation, strong edge, elevation 3 and Surface fallbacks above. The [SectionNav popover](components/section-nav/v0.5/spec.md#6-appearance) keeps its separate near-black fill: opaque by default and 92% on a bounded backdrop with filter support.
- The scoped 92% card finish can replace only the fill of an explicitly approved body over a controlled backdrop. Keep its bands, sheen and shadows. Do not add blur, whole-element opacity or hover to passive cards; fall back to solid level 1 outside that contract or when transparency is unavailable.
- Reserve `--shadow-pulso-glow` for one signature per view (including a featured ProjectCard). It is a decorative `drop-shadow()` tuple or `box-shadow` layer, not elevation, focus, or text shadow; omit it in forced colors.
- Use red-250 raised ink or neutral ink for small text on tint (see the [contrast evidence](components/badge/v0.2/brand-ink-amendment.md)); keep link underlines and status cues. Neon is not a substitute for raised ink. The runtime `--shadow-focus` has a black gap and neon ring in Pulso; retain inverse focus on red. A precompiled shadow utility that embeds Grafito colors does not follow the scoped variable. Keep non-text boundaries at 3:1 and ordinary text at 4.5:1 against actual adjacent paint, not decorative hairlines or glow.

## Proposed Pulso Glass amendment

**Draft — not binding until approved.** The [Wave 2 proposal](proposals/website-vi/pulso-parity-wave-2.md) records the exact values, scope, contrast calculation and adoption approvals. Its citations use `P` for `pulso.html` and `M` for `values.md`. This amends only specifically adopted parts of the Pulso website register. The shipped #608 treatment above, including the tonal ladder, wells and generic overlays, stays in force elsewhere. Grafito and legacy consumers are unchanged.

- **Cards:** compose the named **Pulso Glass** recipe with Surface structure or a specifically approved component recipe. The reference is white `.08` fill, `16px` backdrop blur, a `1px` red `.22` rim and the resting `--shadow-card` tuple, without tonal sheen or a second elevation stack (P:6,10,16,80–81; M:14–19). Evidenced hover uses the same fill/blur, red `.45` rim and `--shadow-glow-active` **instead of** the resting shadow (P:10,13,199,212,289). Resting card glows are decorative, not a second signature token; passive cards do not acquire interactive semantics.
- **Primary CTA:** flat `#FF0036` with black text and no gradient, bevel or glow at rest; enabled hover uses `#FF335E` and `--shadow-cta-hover` (P:9,15,66–68; M:658–662,683–686). Keep focus separate. This exception is not the Grafito primary recipe.
- **Fixed glass:** TopBar in its existing glass state uses `rgba(10,10,10,.55)`, `blur(16px) saturate(140%)`, a bottom-only red `.22` line and no shadow (P:90–91; M:1022–1026). SectionNav uses a near-black `.86` pill and separate `.92` list, `16px` blur and red `.22` rim; the pill uses the base glow at rest and active glow with a `.45` rim on hover/open (P:622–623,641). No new state or layout policy follows from the glass.
- **Safety:** an unbounded backdrop, reduced transparency or missing filter support requires opaque fill and no blur/glass glow; forced colors use visible system ink, borders and focus without shadows. The [contrast gate](proposals/website-vi/pulso-parity-wave-2.md#contrast-proof-and-safety-gate) requires ordinary text at 4.5:1 and required boundaries/focus at 3:1. Even white fails on TopBar `.55` over white; the decorative rim and glow never substitute for focus or a control boundary.
- **Gate form ([#698](https://github.com/egdev6/egdev-design-system/issues/698)):** glass applies by default inside its bound and support gates. A `not (prefers-reduced-transparency)` wrapper is false in browsers without the feature (Firefox), so it is never used. `(prefers-reduced-transparency: reduce)` restores the opaque fallback, `(forced-colors: active)` restores system paint and both together keep system paint; each override repeats the glass selector, so it ties on specificity and wins by being emitted later.
- Use only token-backed static CVA and `cn()`; each new value and each component adoption needs explicit approval, then a separate implementation plan. Do not edit the existing register mechanism, extend this exception to unrelated surfaces or reinterpret the independent warm ambient (T10) and isotipo glow (T9) work.

## Gauge-only transparent-frame exception

The current Gauge contract is the [immutable v0.8 base](specs/gauge.md), [v0.9 composition amendment](components/gauge/v0.9/composition-amendment.md) and [v0.10 transparent-interior amendment](components/gauge/v0.10/transparent-interior-amendment.md), with a [bounded plan](components/gauge/v0.10/implementation-plan.md) and [separate approval](components/gauge/v0.10/approval.json). The v0.10 finish supersedes only Gauge's opaque background and recessed shadow; frozen v0.9 proposal wording is historical, interpreted through its approval record:

- Gauge owns a transparent native geometry-frame `div` (`eg-gauge-well`, retained internal marker only), hidden from accessibility APIs. No Surface import, private React replacement or public part-override API.
- Static token-backed CVA utilities in `types.ts`, composed through the hook with per-part `cn()`, own border-box sizing, padding 0, solid **0px border**, full radius via `--radius-full` and `--color-fg-default`, with transparent background, no image and explicit `box-shadow: none`. The actual host remains visible; the unchanged 10% alpha track blends with it, without an opaque annular backing. Decorative center content may still paint its own content. Do not copy Surface's conceptual base 1px border.
- `gauge.css` remains geometry-only: conic arc, radial mask and supporting alignment/clipping, including **+0.5px inner-edge smoothing**. The seven meaningful file roles, passive API, numeric policy and root outer-margin/alignment-only `className` contract remain unchanged.
- This bounded exception grants no global appearance permission, handwritten Material recipe, generic Surface-class cloning, new tokens/dependencies or automatic reuse for future components. A changed promise or broader stylesheet role requires separate approval.

Approval and the accepted pilot are not evidence that all retirement/test/build/consumer gates have completed; report those separately.

## En el código

- **Public composition:** Surface and Tabs are exported from `@egdev/ui`; inspect their current contracts for supported treatments and variants. Compose Material paint through Surface or a spec-approved recipe, not a hidden helper or cloned classes. Gauge's transparent frame is the bounded exception above, not a general substitute.
- **Overlay paint is not stacking:** Surface's `tone='overlay'` controls paint, not the [stacking layer](tokens-reference.md#stacking-layers). Choose the layer by role. A viewport modal's scrim and panel use `z-modal`; a container-scoped modal leaves stacking to its host.
- **Product branding:** use Logo for egdev artwork or [AppIcon](components/app-icon/v0.2/spec.md) for a consumer-owned application image with a monogram fallback. Use `--text-micro` (`text-micro`, 10px in Grafito and Pulso) only for decorative monograms, never for labels or body copy.
- **Foco** sigue siendo `--shadow-focus` y gana siempre a las sombras de material.
- **Deshabilitado** sigue siendo opacidad `.45`.
- Legacy Material v2 remains evidence, not proof of target compliance. Preserve its visual semantics and public markers; do not silently migrate consumers/styles.
