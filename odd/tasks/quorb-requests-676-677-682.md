# Quorb consumer requests #676, #677, #682

Three independent Quorb requests (egdev6/quorb#333, #336, #343, #351). Full text with the Quorb maintainer reviews: issues #676, #677, #682. Owner decisions in L2.

## Specs

- S1 (#676): Sidebar v0.4 collapses to an icon rail and expands back: "The collapsed/expanded state is consumer-controlled. Quorb persists the user's choice." "The toggle is part of the component." Animated transition that respects `prefers-reduced-motion`. Props `collapsed` / `defaultCollapsed` / `onCollapsedChange`; toggle labels through `messages`.
- S2 (#676): NavList v0.5 compact presentation driven by the collapsed Sidebar: "Each section's name is knowable from its icon-only entry (accessible name kept, plus a visible cue such as a tooltip)." "The `count` stays visible and meaningful ... a compact representation of a number, like a dot, is enough." Both counts (pending providers; shortcut errors plus warnings) stay perceivable (dot + visually hidden text). Link and action entries. In compact mode, section/group names render as divider lines (as in ModuleRail), with the group name kept for assistive technology (L3).
- S3 (#676): Narrow windows: composition, not a new NavList mode — AppShell `bottomNavigation` with TabBar; Quorb uses link entries there (owner decision). Document it in AppShell/Sidebar docs; TabBar unchanged.
- S4 (#676): Retire ModuleRail: deprecate now (`@deprecated` JSDoc, CHANGELOG Unreleased/Deprecated note pointing to the collapsible Sidebar, catalog note); removal in the next minor after Sidebar v0.4 ships (separate task). Notify Mando/Antena at removal.
- S5 (#677): GaugeGroup v0.2: "Quorb's widget orb shows 1–3 independent provider readings in one circular diagram at a user-chosen diameter (32–80 px), without a visible readings list, and the Appearance preview reuses the same diagram." `size: GaugeGroupSize | number` validated like Gauge (finite positive; no app-specific cap); 1–3 readings; `hideList` keeps the readings list in the accessibility tree (visually hidden), never an aggregate meter; ring inset and stroke scale with the diameter in numeric mode; defined position wording for one reading.
- S6 (#677): Extend the numeric-geometry exception from Gauge to GaugeGroup in AGENTS.md and skills/_shared/component-contract.md (static `--eg-gauge-group-size` utilities + validated numeric CSS-pixel custom property only; no dynamic class interpolation or inline appearance).
- S7 (#682): Field v0.7 optional `aside?: ReactNode` rich secondary content (links, buttons, code) rendered with the description treatment via FieldMessage v0.3 (ReactNode children for the description tone), own id appended to the control's `aria-describedby`, stays visible when an error shows; `hint` and `error` remain strings. Document that interactive content stays separately focusable after the control and is never the only route to an action.
- S9 (owner L5): the collapse toggle uses the icon Quorb uses (panel with a left divider and a chevron pointing in/out: `M3 4h18v16H3zM9 4v16` + `m15 10-2 2 2 2` expanded / `m13 10 2 2-2 2` collapsed) and moves from beside the title to the bottom, always above the Sidebar footer with spacing, icon-only in both states (tooltip + accessible name), so collapsing causes less visual jump. Owner L6: every element in the rail column (product mark, NavList entries incl. dividers and count dots, the toggle, footer items) keeps the same left-anchored position in both states; collapsing only narrows the width (no recentering, no horizontal shift), with the rail width sized so the icons read as centered. Owner L8: (a) a small token gap between NavList items so hover backgrounds do not touch (both states); (b) in the collapsed rail the section divider occupies exactly the same block size as the expanded section caption (padding compensates), so entries never move vertically when collapsing.
- S8: Prop-naming registry gets the owner-approved conventions: `collapsed`/`defaultCollapsed`/`onCollapsedChange` (Sidebar), `hideList` (GaugeGroup, like `hideLabel`), `aside` (Field rich secondary content). Parent integrates registry, shared tests, catalog, artifacts.

## Tasks

- T1 — S1–S4 (Sidebar v0.4, NavList v0.5, AppShell docs, ModuleRail deprecation) — worker A — done (RED 5 → GREEN 75; compact via private Sidebar context; dividers L3)
- T2 — S5–S6 (GaugeGroup v0.2 + exception wording) — worker B — done (RED 17 → GREEN 51)
- T3 — S7 (Field v0.7, FieldMessage v0.3) — worker C — done (RED 6 → GREEN 79)
- T4 — S8 integration + full Verify — worker + parent — done (5 conventions + approval record, 38 hashes; Verify green)
- T5 — PR, CI, merge, release, comment/close #676 #677 #682, notify quorb — parent — pending
- T6 — ModuleRail removal — in progress (owner 2026-12-04: "borra"; ui 0.20.0 shipped without it, removal goes in ui 0.21.0)

- T7 — S9 Sidebar toggle at the bottom with the Quorb panel icon (Icon glyphs panel-left-close/open; Sidebar v0.5) — worker — worker part done through L8 (focused RED 19 → GREEN 118, L6 RED 10 → GREEN 174, L8 RED 6 → GREEN 178; Icon v0.6, NavList v0.6 and Sidebar v0.5 plans and evidence; every rail part start-anchored on one column, rail width `--space-16` + borders, one-step entry gap, divider blocks equal to the captions; tab order changed); parent integration pending (Icon inventories, shared CSS and packed pins, registry re-pins for Sidebar, NavList and Icon, catalog, artifacts, changelogs, CSS and package gates, browser check)

## Log

- L1: Owner 2026-12-04: "vamos con los pendientes de quorb".
- L2: Owner decisions 2026-12-04: #676 "Sí, y Quorb usa links en angosto"; #677 "Sí, misma validación que Gauge" (extend the numeric exception to GaugeGroup, rings and stroke scaled); #682 "Slot aparte de descripción enriquecida"; prop names "Aprobar las propuestas" (collapsed/defaultCollapsed/onCollapsedChange, hideList, aside). Plans in the commit, review in the PR (pulso-parity L19 precedent).
- L3: Owner 2026-12-04: "en sidebar, al estar colapsado, los nombres de las secciones se combierten en lineas fivisoriss (como en moduleRail)".
- L4: Owner 2026-12-04: "borra" (remove ModuleRail now in ui 0.21.0; the planned next minor 0.20.0 shipped without the removal).
- L5: Owner 2026-12-04: "hay un ajuste que haría en sidebar. El colapsable cambiaría el icono por el que usa quorb y lo pondría abajo en vez de al lado del título. Siempre por encima del footer del sidebar con distancia. De esa manera no pegaría tanto salto visual al colapsar." Follow-up choice: "Solo ícono en los dos estados".
- L6: Owner 2026-12-04: "un ajuste, al colapsar mejor si los elementos están alineados ya a la izquierda no?"
- L7: Owner 2026-12-04, on the two open decisions: RTL mirroring of the panel glyphs "no" (keep them physical, not mirrored); icon provenance "es nuestro" (owner-supplied, no THIRD_PARTY_NOTICES entry).
- L8: Owner 2026-12-04: "yo le daría un pequeño margin entre items (quedan muy pegados). Los efectos de hover quedan muy juntos. Podríamos mantener el mismo espacio entre secciones al contraer? habría que aumentar el padding de la barra separatoria para que el resto de iconos no se muevan en vertical"
- L9: Owner 2026-12-04: "perfecto, validado" (S9 incl. L5-L8 approved after Storybook review).
