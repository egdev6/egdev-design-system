# NavList action entries + Icon section glyphs (#605)

Consumer request #605 (Quorb Settings). Specs: NavList v0.4, Icon v0.5 (approved 2026-12-01). Plans approved 2026-12-01 with the `entry-action-select` convention.

## Specs

- S1: Icon v0.5 — docs/components/icon/v0.5/section-glyphs-amendment.md (I1–I5), plan docs/components/icon/v0.5/implementation-plan.md.
- S2: NavList v0.4 — docs/components/nav-list/v0.4/action-entries-amendment.md (A1–A8), plan docs/components/nav-list/v0.4/implementation-plan.md, including the `entry-action-select` registry entry (approved) and NavList `count` left unregistered.

## Tasks

- T0 — specs + plans docs commit — inline — done (d21c0eb)
- T1 — S1 Icon v0.5 implementation — worker — done (63d00d0)
- T2 — S2 NavList v0.4 implementation — worker — done (5898284, fix 117769b after independent verification)
- T3 — PR, required checks, merge — inline — in progress (owner granted)

## Log

- L1: "y adaptar la navegación de navList para el uso con a y como lo usa quorb?" → "si, los iconos o buscamos un equivalente existente o los incorporamos al set" → specs approved "si".
- L2: Plans and convention approved: "Sí, todo; `count` queda pendiente (Recomendado)".
- L3: Independent verification (Risk: item 3) found unrequested ' ' separators in shared row text (links changed from 'DocsNew3Stale' to 'Docs New 3 Stale'); fixed in 117769b with a regression test; re-verification PASS.
- L4: Owner granted push, PR and merge after required checks: "si".
