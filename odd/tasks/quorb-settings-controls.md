# Quorb Settings controls: row type scale + Switch sizes (#668, #669)

Consumer requests #668 and #669 (Quorb Settings; quorb#333, quorb#343, quorb#344). Specs and plans approved 2026-12-01.

## Specs

- S1: Field v0.5 row scale — docs/components/field/v0.5/row-scale-amendment.md (AC-01–AC-05, D1–D2; six owner-approved tokens), plan docs/components/field/v0.5/implementation-plan.md.
- S2: Switch v0.2 size — docs/components/switch/v0.2/size-amendment.md (AC-01–AC-08, D3–D4; 'sm'|'md'|'lg' default md), plan docs/components/switch/v0.2/implementation-plan.md.

## Tasks

- T0 — specs + plans docs commit — inline — done (ac0aa48)
- T1 — S1 Field v0.5 + tokens implementation — worker — done (c49c455, 319 authored lines incl. approved cn.ts registry fix)
- T2 — S2 Switch v0.2 implementation — worker — done (1876df9, 440 authored lines accepted as one unit)
- T3 — independent verification (Risk: item 3, published tokens CSS + widened SwitchProps union/shared recipe) — verify — done (PASS; token diff exactly the six approved lines; default Switch class sets identical; UNVERIFIED browser items closed by packed consumption rerun 67/67)
- T4 — PR, required checks, merge — inline — in progress (owner granted)

## Log

- L1: Owner directive: "terminemos esas y desploqueamos a SrStamm". Decisions via structured questions: six row tokens approved; mechanism tokens+#411 scoping (no Field prop); Switch union 'sm'|'md'|'lg' (owner choice over md/lg recommendation); lg width w-11=35.2px. Specs approved "si"; plans approved "si". The 3.2px end-clearance note is informative, utilities normative.
- L2: T3 verification PASS (token diff exactly the six approved lines; default Switch class sets identical to base; cn.ts additive; browser items closed by packed consumption rerun 67/67). Owner granted push, PR and merge after required checks: "si". PR cites Refs #668/#669 so both issues stay open until a release ships them.
