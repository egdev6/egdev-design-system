# Website backlog v2 — roadmap #491 (`egdev-ds-website-backlog-v2`)

Delivers the egdev-website (egdev.es) backlog indexed in #491: milestones I–III (#389 #392 #394 #390 #391 #397 #398) and IV–VI (#607–#622). Up to three subagents work in parallel; every issue passes the owner gates below, so waves stop at each approval.

## Specs

- S1 — Scope and parallelism (owner, L1): "arranquemos con ello. puedes levantar hasta 3 subagentes que realicen trabajo en paralelo hasta terminar con las tareas de la web".
- S2 — Order: the approved #491 v2 order. Milestones I–III first; then IV (#608 root) and V (#612 root) in parallel; VI is independent.
- S3 — Registers (owner, L2/L3, recorded in docs/DECISIONES.md via #623): "c, la idea es mantener el grafito en apps y negro en webs"; type scale: "b" = ×0.8 for apps, full scale for the website.
- S4 — Gates (AGENTS.md, component skills, CONTRIBUTING): cataloging → spec (component-spec-proposer) → implementation plan (component-contributor) → implementation → owner Storybook verification → PR per issue. Approving one gate never approves the next or authorizes code. New or changed token values and dependencies need owner confirmation; no hand-written colors, spacing or fonts.
- S5 — Drafts are saved as files marked "Draft — pending owner approval" in English; no GitHub writes, token edits or code before the matching approval.

## Tasks

| ID | Specs | Task | Route | Commit |
|---|---|---|---|---|
| T1 | S1–S5 | Wave 1A: Milestone I proposals/spec drafts — #392, #394, #389 → docs/proposals/website-i/392-utility-cascade.md, docs/components/web-template/v0.3/spec.md, docs/proposals/website-i/389-react-server-components.md | parallel writer | 7bf6de2 |
| T2 | S1–S5 | Wave 1B: Milestone II spec drafts — #390, #391 → docs/components/top-bar/v0.4/spec.md, docs/components/language-switcher/v0.1/spec.md | parallel writer | 7bf6de2 |
| T3 | S1–S5 | Wave 1C: Milestone III spec drafts — #397, #398 → docs/components/community-card/v0.3/spec.md, docs/components/text/v0.4/spec.md | parallel writer | 7bf6de2 |
| T4 | S4 | Owner approval round for wave 1 and 2 specs | ask | done (L7) |
| T5 | S1–S5 | Wave 2: #608, #612 root specs; #607, #619, #621, #622 → docs/proposals/website-iv/608-web-register.md, docs/proposals/website-v/612-web-type-scale.md, docs/components/{link/v0.6,article-feature/v0.3,section-shell/v0.2,countdown/v0.4}/spec.md | parallel writers | 743818a |
| T6a | S4 | Implementation plans for the 13 approved specs (component-contributor), `implementation-plan.md` beside each spec/proposal | parallel writers | 1993675 |
| T6b | S4 | Owner approval round for implementation plans | ask | done (L9) |
| T6 | S4 | Implementation of approved items, one PR per issue | workers | — |
| T7 | S1–S5 | Wave 3: dependents #609 #610 (after split) #611 #613 #614 #615 #616 #617 #618 #620 | parallel writers | — |

## Log

- L1 — 2026-11-30, owner: "arranquemos con ello. puedes levantar hasta 3 subagentes que realicen trabajo en paralelo hasta terminar con las tareas de la web"
- L2 — 2026-11-30, owner: "c, la idea es mantener el grafito en apps y negro en webs"
- L3 — 2026-11-30, owner: "b" (×0.8 type scale for apps, full scale for the website)
- L4 — Availability checked 2026-11-30: no assignees on #389–#398 or #607–#622; no open PRs. Authenticated login: egdev6.
- L5 — Wave 1 drafts committed in 7bf6de2 (693 lines, docs only; slice boundary: one drafts commit, delivery shape decided at publication). Owner decisions requested: #392 A/B/C (rec. C), #394 A/B (rec. A), #389 A/B (rec. B); TopBar v0.4 options; LanguageSwitcher composition; #397 image part; #398 tone="flood".
- L6 — Wave 2 drafts committed in 743818a. Recommendations: #608 root scope `data-eg-register="pulso"` with scoped token overrides (values pending owner confirmation); #612 same root scope, website type values pending confirmation, 1200px inside gutters; #607 motion-only legacy guard; #619 `coverMark`; #621 `height: 'viewport' | 'content'`; #622 `actions` slot or consumer composition.
- L7 — 2026-11-30, owner approved all wave 1 and wave 2 specs with the recommended options: "Recomendado: 392 C · 394 A · 389 B"; "Aprobar las recomendadas" (TopBar v0.4, LanguageSwitcher v0.1, CommunityCard v0.3, Text v0.4; captures pending); "Mecanismo y valores propuestos" (#608 and #612: `data-eg-register="pulso"` root scope and the proposed website token values); "Aprobar todas" (#607 motion-only guard, #619 `coverMark`, #621 `height`, #622 `actions`). Implementation plans need separate approval.
- L8 — Plans committed in 1993675. Estimates (authored lines): #392 ~930 (risk 3,5,6), #394 ~185, #389 ~215, #607 ~220, #619 ~475, #621 ~410, #622 ~535, #390 ~755 (Dialog hook first, risk 3), #391 ~645, #397 ~385, #398 ~325, #608 1200–1550 (risk 3,5), #612 580–790 (risk 3,5). Naming approvals pending: #619, #621, TopBar `mobileNavigation`/`endPlacement`/Dialog `close-auto-focus`.
- L9 — 2026-11-30, owner: "Aprobar todos, con los nombres" (all 13 implementation plans plus the new prop names: coverMark, SectionShell height, TopBar mobileNavigation/endPlacement, Dialog close-auto-focus) and delivery "Un PR por issue, yo abro" (one PR per issue opened by the agent; owner verifies in Storybook and merges). Implementation runs in isolated worktrees under .worktrees/, one branch per issue, carrying that issue's approved spec and plan.
- L10 — 2026-11-30, owner on #390 initial focus (Radix FocusScope skips anchors on mount autofocus, so the sheet focused Dismiss): "A: foco en el primer enlace" — TopBar places focus once on the first destination when the sheet opens; Radix keeps trapping and dismissal; no new Dialog prop. Amends docs/components/top-bar/v0.4/spec.md and its plan.
- L11 — Implementation progress (2026-11-30): #392 PR #625 (feat/392-combined-stylesheet: 20d3a4e, 20770bd, 68f224b, 75ad7f0; independent verify PASS, risk 3/5); #398 PR #626 (feat/398-eyebrow-flood: f79df4c, 8b33a0c; verify met, risk 3); #390 (feat/390-topbar-mobile-nav: d221a16, 5b7c13d, 71f0f76; verify pass, risk 3) and #397 (feat/397-community-card-mark-image: 85fc080, 0c56aaa) PRs opening; in progress: #608 (w608), #391 (w391, stacked on #390), #394 (w394, stacked on #392); next: #389 (w389, stacked on #392), #612 after #608, VI items.
- L12 — 2026-11-30, owner: "termina todo y luego mergeamos en orden" — finish all remaining website work (implementation, then wave 3 specs/plans for approval), then merge PRs in dependency order together.
