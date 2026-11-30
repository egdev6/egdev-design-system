# @egdev/effects

Capas de efecto de la web: el fondo de partículas (AmbientBackground), el isotipo 3D (Isotipo3D), la revelación al hacer scroll (ScrollReveal) y la plantilla de la home con coreografía de scroll (HomeTemplate).

Van en un paquete aparte porque usan canvas a pantalla completa y three.js, y ninguna app de producto (Mando, Cadencia, egdev-live…) debería cargarlos.

## Estado

El paquete exporta cuatro componentes desde `src/index.ts`: AmbientBackground, Isotipo3D, ScrollReveal y HomeTemplate (con HomeTemplateAnchor). `three` es peerDependency exacta (`0.160.0`), igual que `react` y `react-dom` (`^18.3.1 || ^19.3.0`) y `@egdev/tokens`.

Como referencia histórica, `reference/` guarda el código aprobado tal cual salió del prototipo de la web (EGDEV Pulso, 1 de octubre de 2026):

| Archivo | Qué es | Componente destino |
|---|---|---|
| `particle-streaks.js` | Motor de partículas (port de Particle Studio) con API `set/start/stop/renderOnce` | AmbientBackground |
| `pulso-director.js` | Director de efectos por porcentaje de scroll | AmbientBackground + HomeTemplate (web) |
| `pulso-iso3d.mjs` | Isotipo extruido en three.js con fallback SVG | Isotipo3D |

Reglas del port: respetar la API y los valores de configuración y parar el bucle con `prefers-reduced-motion` y cuando la capa está a opacidad 0. Cualquier dependencia nueva sigue requiriendo confirmación.

## HomeTemplate

`HomeTemplate` coordinates an ambient canvas and one traveling 3D isotipo across consumer-defined page sections. Install `@egdev/effects`, `@egdev/tokens`, React and the package's peer dependencies, including `three`, then load both stylesheets:

```tsx
import '@egdev/tokens/tokens.css';
import '@egdev/effects/styles.css';
import { HomeTemplate, HomeTemplateAnchor } from '@egdev/effects';

const zoneTable = [
  { id: 'introduction', isotipo: true, scene: 'hero' as const },
  { id: 'reading', profile: 'read' as const }
];

export function Page() {
  return (
    <HomeTemplate zoneTable={zoneTable} onZoneChange={({ zone, previous }) => console.log(zone, previous)}>
      <main>
        <section data-zone="introduction">
          <h1>Introduction</h1>
          <HomeTemplateAnchor zone="introduction" className="h-48 w-48">
            <span aria-hidden="true">Decorative fallback</span>
          </HomeTemplateAnchor>
        </section>
        <section data-zone="reading"><h2>Reading</h2></section>
      </main>
    </HomeTemplate>
  );
}
```

`zoneTable` is required and ordered; `children` supplies the page. Each zone has an `id` matching `data-zone`, optional `isotipo` (default false), `scene` (`hero`, `chapter`, `lab`, `outro`; required for 3D), `ambient` (clamped 0–1, defaults to 0 for 3D and 1 otherwise), `profile` (`base`, `read`, `live`; default `base`) and `mobileIsotipo` (default true). `onZoneChange` receives `{ zone, previous }` for the first valid identity and subsequent identity changes, not per-frame progress. `previous` is initially null. The first matching section and first live anchor for a zone win.

Size each `HomeTemplateAnchor` using consumer geometry utilities and provide a decorative, non-interactive fallback. It remains visible until eligible 3D paint and returns if rendering fails. The consumer owns headings, landmarks, navigation, section heights, sticky layout and any scroll padding for fixed navigation. No scene automatically supplies sticky behavior. Avoid transformed, filtered or contained ancestors that make fixed layers use a non-viewport containing block.

Unfit transition bands fail open: effects stop, the active identity is removed, content and fallbacks remain visible, and valid remeasurement recovers automatically. No JavaScript or unavailable WebGL also leaves content and decorative fallbacks visible. Reduced motion snaps to static targets rather than running continuous animation.

Root `className` supports outer placement such as margins and self-alignment; Anchor additionally accepts box geometry: `width`, `height`, their minimum and maximum constraints, the logical sizes (`inline-size`, `block-size`) and `aspect-ratio`. That geometry is published as the `@classNameAllows` tag of `HomeTemplateAnchorProps`, and `egdev-ds doctor` (DS046) honors it from `@egdev/cli` 0.5.0. Appearance overrides are unsupported and invariant classes take precedence. Safe native attributes are forwarded; `style`, `role`, `dangerouslySetInnerHTML`, public refs and `asChild` are not supported.

### Pulso reading atmosphere

Set `data-eg-register="pulso"` on the initial `<html>` and paint the body with `--color-bg-canvas`. Keep the reading frame transparent with `SectionShell register="pro"` from `@egdev/ui`, and use the existing `read` profile in `zoneTable`. HomeTemplate already paints the vignette below content, even without JavaScript. Do not add a second veil or grain.

If the current streaks do not give the reading scene a steady accent, use one local, decorative SVG as in [the host example](examples/reading-atmosphere.tsx). Only supply it in the chosen reading section (About on Pulso). The section's isolation contains the SVG beneath content; clip the SVG, not the section. The hairline uses `--color-alpha-red-22` and `--border-width`; neither it nor its visibility communicates a state.

Compile the [example utilities](examples/reading-atmosphere.css) in the host. A native consumer can serve that compiled host stylesheet alongside the published token, UI and effects CSS; the accent and its styles are not package exports. The SVG stays still with reduced motion and works in server-rendered markup without hydration. It is omitted from paint off the Pulso document root, in forced colors, when transparency is reduced or its preference cannot be detected, and when its paint tokens are missing.

See **Templates / HomeTemplate / Reading Atmosphere** in its own Storybook preview. The example is not website adoption; placement, visual balance and comparison against the real About section remain for the owner Storybook gate.
