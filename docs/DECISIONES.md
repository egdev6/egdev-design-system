# Decisiones

> Copia del registro de decisiones del artefacto *EGDEV Foundation* (Claude Design, versión 37). Se actualiza en cada traspaso; la fuente es el artefacto.

Registro de lo que se aprobó, se descartó o sigue pendiente mientras se diseñaba la web EGDEV Pulso (1 de octubre de 2026).

## Aprobado

- **Tipografía:** Barlow Condensed para titulares y Barlow para texto, en sustitución de Space Grotesk. Se compararon dos alternativas más, Big Shoulders Display + IBM Plex Sans y Archivo variable, y se descartaron.
- **CTA principal:** neón con texto negro, que sustituye al blanco sobre red-dark de la primera propuesta.
- **Rojos:** tres roles (energía, acción y profundidad). El crimson #DB143C de Agent Teams queda fuera.
- **Tokens que dejan de ser propuesta:**
  - `color-border-control`, `color-border-brand-strong`, `color-fg-brand-raised`
  - `color-focus-ring-inverse` y `shadow-focus`
  - `color-status-*`, `color-bg-flood`, `color-bg-deep`, `color-alpha-red-22`
  - `shadow-card`, `shadow-glow-hot`, `blur-glass`
  - las familias de timing y layout
- **Registros Pro/Show:** una base y como máximo dos acentos por pieza.
- **Fondo de partículas:** el motor y la configuración de Particle Studio, con multiplicadores por tramo.
- **Isotipo 3D:** la silueta extruida, con dos caras recortadas para evitar solapes.
- **Efectos:** progresivos según el porcentaje de scroll. En cada tramo manda una sola capa, sin solapes entre 3D y fondo.
- **Fotos:** reales a color, sin tinte rojo.
- **Secciones:** cada una mide al menos 100dvh y centra su contenido.
- **Navegación:**
  - La barra superior enlaza a páginas (Proyectos, Blog, Notas, Lab, Directos, Sobre mí) e incluye el menú de usuario.
  - Las redes van en el hero, solo con icono.
  - Las secciones de la página se recorren con el botón flotante de abajo a la derecha (SectionNav).

### Producto (prototipo de Mando, 7 de octubre de 2026)

- **Identidad:** las herramientas de producto usan EGDEV Foundation en registro Pro.
- **Componentes nuevos:** PermissionLevel, StatusDot, ToolCallChip, ConfirmCard, ChatMessage, Composer, ModuleCard, ModuleRail, AgentPanel y TabBar.
- **Confirmaciones:** tarjeta en el hilo, no modal. En turnos con contenido externo, Deny es el botón destacado.
- **Niveles de permiso:** solo `irreversible` va en rojo.

### Producto (rediseño de Cadencia, 7 de octubre de 2026)

- **Regla de crecimiento:** primero se reutiliza un componente; si casi sirve, se le añade una variante; solo si no hay nada parecido se crea uno nuevo.
- **Componentes nuevos:** Tabs, Field, Notice, PostCard, Dropzone, Dialog y CalendarGrid.
- **Variantes nuevas:** StatusBadge `--neutral`, Avatar `--sm`/`--xl`/`__badge`/`.is-paused`, Chip `--avatar`, Button `--icon` y `--join-start`/`--join-end`, MenuList `--nav` (+ `__label`, `__count`, `__end`, `__group`, `__item--danger`) y ModuleCard `--error`.
- **Iconos de red:** monocromos en blanco sobre negro dentro del Avatar, sin los colores de cada red.
- **Marca de Cadencia:** «C» sobre neón, igual que la «M» de Mando, hasta decidir logos de producto.
- **Idioma:** la interfaz de Cadencia sigue en español.

### Producto (rediseño de egdev-live, 7 de octubre de 2026)

- **Componentes nuevos:** Stat, Timeline, SelectTile y StageFrame.
- **Variantes nuevas:** MenuList `__group--toggle` y `__tag`, Field `--code` y `--range`, `.eg-check--switch`, ProgressBar `--lg`, PostCard `--row` y `.is-off`, Stat `--sm`.
- **Reutilización:** la alerta en pantalla es un ModuleCard `--wide`; las preguntas, variaciones y capas son PostCard `--row`; las partes del editor de alertas van en Tabs en lugar de una página larga.
- **Marca de egdev-live:** «L» sobre neón, como Mando y Cadencia.
- **Overlays:** fuera de este rediseño; comparten tokens pero no componentes.

### Producto (diseño de Criterio, 7 de octubre de 2026)

- **Criterio pasa a tener interfaz:** redactar y revisar, analítica con recomendaciones y experimentos, y reglas anti-slop. El MCP sigue siendo la vía principal; la interfaz enseña lo mismo que las tools.
- **Componentes nuevos:** Mark y Table.
- **Variantes nuevas:** Field `--prose` y ProgressBar `--muted`.
- **Marca de Criterio:** «Cr» sobre neón, porque la «C» ya es de Cadencia.

### Producto (rediseño de egdev-media-tool, 7 de octubre de 2026)

- **Sin componentes nuevos:** todo sale de lo que ya había, con variantes.
- **Variantes nuevas:** SelectTile `--portrait`/`--story`/`--square`/`--wide`/`--banner`, StageFrame `__zone`/`__zone--tight`/`--fit`, Dropzone `--inline` y cabeceras de fila en Table.
- **Navegación:** las plantillas pasan de pestañas a una barra lateral (MenuList `--nav`), y los formatos (miniatura, post, short) a Tabs.
- **Generados:** galería nueva con el detalle de cada archivo y «Enviar a Cadencia».
- **Marca del media-tool:** «Mt» sobre neón.

### Material v2 (7 de octubre de 2026)

- **El sistema deja de ser plano.** Se integra en la base de los componentes, no como capa opcional: superficies tonales (`color-surface-0…3`, `color-surface-overlay`), hairlines, borde de luz (`shadow-edge`), sombras de dos capas (`shadow-elev-1…3`), pozos (`shadow-well`), degradados (familia nueva `gradient`) y curvas `ease-spring`, `ease-snappy` y `duration-press`.
- **`color-bg-surface` pasa a ser alias de `color-surface-1`** (#0C0C0E, antes #0A0A0A).
- **Botones:** primario con degradado, bisel y halo; secundario con canto sobre `surface-1`; estado pulsado en todos (`.is-pressed` para documentar).
- **Tarjetas glass de la web** (NowCard, ProjectCard, ArticleFeature, CommunityCard, TerminalCard): borde hairline en reposo y rojo solo en hover.
- **Overlays:** solo lo que flota es translúcido (blur 20 + saturate 150 %), con alternativa sólida en `prefers-reduced-transparency`. Los menús pierden el borde rojo: flotan por luz.
- **Variante nueva:** Tabs `--segmented` (pozo con la opción activa elevada; radios concéntricos 12 → 9) para filtros cortos.
- **Firma:** ProjectCard `--feat` es la tarjeta hot (`gradient-hot`, `shadow-hot`). Una por vista.
- **Ampliado tras aplicarlo a las apps** (web, Mando, egdev-live, Criterio, Cadencia, Quorb, media-tool): marca de ModuleRail con degradado y bisel; AgentPanel en surface-1 con hairline, sombra lateral y cabecera en surface-2; divisores del rail en hairline; SelectTile con materia (miniatura en pozo, seleccionado en surface-3); `.eg-post__media` en pozo; Gauge strip, SectionNav, MobileMenu y CommandPalette como overlay; botón de UserMenu con canto. Las marcas de producto (letra sobre neón) usan `gradient-btn-primary` + `shadow-btn-primary`.
- **Origen:** criterios de las skills frontend-design (Anthropic), ckw-design y claude-design-skill: un elemento firma, estados que ganan contraste, radios concéntricos, sombra de dos capas, elevación tonal en oscuro y alternativa sólida a las transparencias.

### Grafito (9 de octubre de 2026)

- **El canvas deja de ser negro.** La escalera de superficies pasa a grises, inspirada en apps de escritorio como OBSBOT Center: `surface-0` #141518, `-1` #1B1C20, `-2` #232428 y `-3` #2D2E33 (primitivos `color-primitive-graphite-*`). `color-bg-canvas` es igual que `surface-0`.
- **Se validó en Quorb** (lienzo «Quorb — Rediseño», fila «Propuesta · elevación tonal en grafito»): ajustes, escritorio y comparativa de escalas.
- **Tokens que cambian para mantener el contraste:** `color-fg-muted` → #A1A2A8 (≥5.32:1), `color-border-default` → #2A2B30, `color-border-control` → #7A7B81 (≥3.21:1), `color-fg-brand-raised` y `color-status-danger` → `color-primitive-red-300` #FF6680 (≥4.82:1), hueco de `shadow-focus` en #141518 y `shadow-well` más suave.
- **Token nuevo:** `color-bg-scrim` (negro) para el velo de modales y diálogos.
- **Neón como texto, solo sobre `surface-0`.** Sobre `surface-1…3` el texto de marca es `color-fg-brand-raised`. El neón sigue en rellenos, anillos, subrayados y gráficas.
- **Variante nueva:** ModuleCard `--banded` (+ parte `__foot`): cabecera un tono por encima, pie un tono por debajo.
- **No cambia:** el rojo, la tipografía, las sombras de dos capas y las piezas Show (flood, deep, negro). La web Pulso se adaptó después (ver *Pulso en Grafito*).

### Pulso en Grafito (10 de octubre de 2026)

- **Pro sobre gris, Show sobre negro.** Las secciones de lectura de la web (Sobre mí, Build, Think, Blog, Discord y el footer) llevan SectionShell `--grafito`: `surface-0` al 50 % sobre el fondo de partículas, con fundido en los bordes de cada grupo (`--fade-top` / `--fade-bottom`). Hero, capítulo, Lab, Live, Comunidad y cierre siguen en negro con el 3D.
- **Partículas detrás del gris:** en las zonas Pro el director baja el fondo a 0.6 en perfil `read`. Se probó el gris al 92 % y al 72 %: tapaba las partículas; al 50 % se ven y el gris sigue separando lectura y escena.
- **Tarjetas sólidas en gris:** dentro de `--grafito`, NowCard, ProjectCard (salvo `--feat`), ArticleFeature, CommunityCard, TerminalCard, NoteItem y ArticleItem pierden el cristal y pasan a `surface-1` (hover `surface-2`).
- **Bandas en la web:** cabecera de TerminalCard y de CommunityCard un tono por encima (`surface-2`), pie de NowCard un tono por debajo (`surface-0`).
- **Tarjeta hot:** `gradient-hot` termina en #22121A (antes #0E0709), para que sobre gris no se lea como un agujero.
- **Neón como texto en overlays:** el número de SectionNav y el enlace activo de MobileMenu pasan a `color-fg-brand-raised`.
- **Foco:** anillo neón con hueco del tono de fondo; blanco sobre el campo rojo.
- **Grano fuera:** la web quitó la capa de grano (estaba en Descartado); HomeTemplate ya no la incluye.
- **Directo:** los miércoles a las 19:00 (Madrid), no a las 18:00. Cambia la cuenta atrás del director y los textos por defecto de LiveBand y NowCard.

### Web and app registers (30 November 2026)

Recorded in this repository by the owner while triaging the egdev-website requests #607–#622; it does not come from the EGDEV Foundation artifact.

- **Two coexisting registers, not a replacement.** Apps keep Grafito (above) and the global ×0.8 type scale (#218). The website (egdev.es, the Pulso reference) gets its own register: black canvas, red-tinted surfaces and the full, unscaled type scale.
- **Website canvas and surfaces:** black canvas with red-tinted surfaces (#608). This supersedes the grey reading sections of *Pulso en Grafito* on the website only; apps are unchanged.
- **Website type scale:** the large display and section steps and the wider content row of the reference (#612, #616) apply to the website only; apps keep ×0.8.
- **Still to decide in each spec:** how a product selects its register, the token values (new tokens need owner confirmation in `packages/tokens/src/theme.css`), the Material v2 recipe for a red-tinted tonal surface (none exists today), and which approved non-goals reopen (SectionNav v0.3, Hero v0.2, NowCard v0.4, Carousel v0.4). Grain stays discarded unless a request reopens it (#610).

#### 2 December 2026 amendment

- **Pulso now targets literal parity with `pulso.html`:** reference geometry and type at their measured values, Material glass on the black canvas, and a white keyboard focus ring with a contrast check. This follows the owner decision of 1 December on [#665](https://github.com/egdev6/egdev-design-system/issues/665), [#666](https://github.com/egdev6/egdev-design-system/issues/666) and [#667](https://github.com/egdev6/egdev-design-system/issues/667).
- **Superseded for Pulso only:** the 30 November record above is historical wherever its restored type scale, still-scaled geometry, or tonal surface direction differs from the reference. The #608 tonal treatment and neon focus recipe remain the shipped baseline until their scoped amendments land. Grafito apps keep their palette, geometry, ×0.8 scale and existing focus recipes.
- **Owner choices (verbatim):** "Sí, paridad"; "Sí, valores reales"; "Sí, con prueba de contraste"; "Sí, blanco".
- **Approval boundary:** the direction is decided. The exact [#612 type amendment](proposals/website-v/612-web-type-scale.md#7-pulso-parity-amendment) and [Wave 1 geometry/focus addendum](proposals/website-vi/pulso-parity-wave-1.md) require owner approval before changing tokens. Material glass and component adoption require their own later approvals.

### @egdev/effects moves to egdev-website (3 December 2026)

Recorded by the owner, approved from the egdev-website session after the #645/#670 measurements.

- **Decision:** `@egdev/effects` (HomeTemplate, HomeTemplateAnchor, ScrollReveal, AmbientBackground and Isotipo3D) leaves the design system and moves into egdev-website, its only consumer. Tokens, the Pulso register, the glass recipes and `@egdev/ui` stay here.
- **Why:** the effects are home-page composition. Each measure → issue → release → upgrade loop (#645, #670) becomes one site commit, and the DS drops its `three` dependency. `@egdev/ui` never imports effects, and effects imports only the public `@egdev/ui` barrel, so the move needs no API change.
- **Path:** (1) 0.5.x is the last `@egdev/effects` release and is deprecated; no new features. (2) The site vendors `packages/effects/src` from DS `f82137d7` with provenance, tests, specs and probes, and keeps it under `egdev-ds doctor`. (3) After the site confirms it no longer depends on `@egdev/effects`, one DS PR removes `packages/effects` and adapts the CLI (six → five packages), the system artifact and MCP, the catalog, release scripts and docs. #645 and #670 transfer to egdev-website when the site asks.
- **Owner choices:** Isotipo3D moves too; the site does not run `egdev-ds upgrade` until the CLI drops effects.
- **After extraction:** egdev-website maintains the component specs, examples and probes. Earlier hash-bound plans and receipts remain historical; their original local paths are archival citations, not current links. The naming registry uses the byte-identical [initial choreography receipt](decisions/prop-naming-approval.json), [placement receipt](decisions/home-template-prop-naming-approval.json) and [entrance receipt](decisions/scroll-reveal-prop-naming-approval.json).

### Stacking layer scale (5 December 2026)

- **Decision:** the owner approved both stages of [#708](https://github.com/egdev6/egdev-design-system/issues/708)
  ([L2](../odd/tasks/followups-708-711.md#log)): add the nine register-independent
  [stacking tokens](tokens-reference.md#stacking-layers), migrate existing stacking, and assign named layers
  to floating components. Container-scoped modals keep host-owned stacking.
- **App policy:** use a named layer for cross-component stacking. Keep `0`–`9` and negative integers
  local. DS053 warns on hand-written `z-index` integers of 10 or more in app CSS outside `themeDirectory`
  and outside `var()`, subject to the existing exemptions.

## Descartado

- El degradado del CTA (#FF1A4B → #CC0030): da 3.82:1 con texto blanco. (Material v2 sí usa un degradado, #FF2D57 → #FF0036 → #EE0031, porque el texto es negro: ≥4,7:1 en todo el botón.)
- Grano y malla de degradados como «acabado premium»: es la media de las tendencias, no materia.
- El tracking negativo de los titulares: con una condensada no hace falta.
- Duotono y tintes rojos sobre fotos.
- Mascota 3D como pegatina en la web.
- Logo 3D como marco de paredes: se vuelve a la silueta extruida.
- Raíl lateral de píxeles y dock central como navegación de secciones.
- Contadores en el hero y franja inferior «Frontend / IA / Developer tools».

## Pendiente

- **Grafito en los lienzos de las apps:** Mando, Cadencia, egdev-live, Criterio, media-tool y Quorb llevan una copia de los tokens anteriores; hay que reinstalar EGDEV Foundation en cada lienzo para verlos en grafito.
- **Grafito en Penpot:** dar de alta `color-primitive-graphite-*`, `color-primitive-red-300` y `color-bg-scrim`, y actualizar las superficies.

- **Penpot:** sincronizar `font.family.sans` y crear `font.family.display`, y dar de alta los tokens nuevos de esta versión y los de Material v2 (familias `gradient`, `shadow-elev-*`, `color-surface-*`).
- **Logo de Stack & Flow:** falta el archivo.
- **Cifra real de miembros** de Stack & Flow: en la maqueta original aparecen «50+» y «+1,2k».
- **URLs reales:** de cada post de los Tips y de las páginas Proyectos, Blog, Notas, Lab, Directos y Sobre mí.
- **Texto de cuerpo:** decidir si se mantiene blanco o pasa a #E3E3E3, el valor que usa Agent Teams.
- **Emotes de Twitch:** revisar su rojo-naranja antes de incorporarlos.
- **Isotipo 3D:** el render real (encuadres e intensidad de luz) solo se ha validado en navegador por el usuario.
- **Iconos que faltan en Icon:** `calendar`, `inbox`, `lightbulb`, `shuffle`, `pause`, `pencil`, `send`, `grip`, `upload`, `flask`, `plug`, `bot`, `trash`, `copy` se usan en Cadencia pero aún no están en el catálogo de Icon.
- **Vista Mes** de CalendarGrid: definida en la guía, sin prototipo.
- **PostCard como nombre:** ya se usa para preguntas y capas; valorar renombrarlo a algo genérico (p.ej. ItemCard) antes del Storybook.
- **Rediseño de overlays y widgets** de egdev-live en registro Show.
- **Marcas de producto:** Mando, Cadencia, egdev-live, Criterio, el media-tool y Quorb usan letras sobre neón («M», «C», «L», «Cr», «Mt», «Q»); con seis productos conviene decidir un sistema de marcas propio.
- **Marca de Mando:** de momento es una «M» sobre neón en ModuleRail; falta decidir si Mando tiene logo propio.
  - **2026-12-04:** [ModuleRail was removed from `@egdev/ui`](components/module-rail/RETIRED.md) by owner decision (#676). The supported replacement is the collapsible Sidebar with NavList; this does not change legacy CSS or Mando's branding.
- **Logos de terceros en Gauge:** Quorb enseña los logos reales de Claude, ChatGPT, Gemini, Cursor y NaN Builders en blanco; los proveedores sin logo (Copilot, OpenRouter, APIs) llevan iniciales. Decidir si se tratan todos igual (monocromo) y revisar las condiciones de uso de cada marca.
- **Historial de Quorb:** la gráfica del panel es un SVG dibujado a mano; si aparece en otro producto, merece un componente Sparkline.
