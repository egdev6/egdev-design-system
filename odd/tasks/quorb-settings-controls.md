# Quorb Settings controls: row type scale + Switch sizes (#668, #669)

Consumer requests #668 and #669 (Quorb Settings; quorb#333, quorb#343, quorb#344). Specs and plans approved 2026-12-01.

## Specs

- S1: Field v0.5 row scale — docs/components/field/v0.5/row-scale-amendment.md (AC-01–AC-05, D1–D2; six owner-approved tokens), plan docs/components/field/v0.5/implementation-plan.md.
- S3: Field v0.6 readout scale — docs/components/field/v0.6/readout-scale-amendment.md (AC-01–AC-05, D1–D2), plan docs/components/field/v0.6/implementation-plan.md. Reopens #668 work for the readout extension.
- S2: Switch v0.2 size — docs/components/switch/v0.2/size-amendment.md (AC-01–AC-08, D3–D4; 'sm'|'md'|'lg' default md), plan docs/components/switch/v0.2/implementation-plan.md.

## Tasks

- T0 — specs + plans docs commit — inline — done (ac0aa48)
- T1 — S1 Field v0.5 + tokens implementation — worker — done (c49c455, 319 authored lines incl. approved cn.ts registry fix)
- T2 — S2 Switch v0.2 implementation — worker — done (1876df9, 440 authored lines accepted as one unit)
- T3 — independent verification (Risk: item 3, published tokens CSS + widened SwitchProps union/shared recipe) — verify — done (PASS; token diff exactly the six approved lines; default Switch class sets identical; UNVERIFIED browser items closed by packed consumption rerun 67/67)
- T4 — PR, required checks, merge — inline — done (#673 merged as 51f119b)
- T5 — S3 Field v0.6 implementation — worker — done (b978b94; packed AC-02 closed after parent rebuild)
- T6 — S3 independent verification (Risk: item 3, shared readout rendering) — verify — done (PASS; 18-case differential: only the marker class differs)
- T7 — S3 PR, required checks, merge — inline — in progress

## Log

- L1: Owner directive: "terminemos esas y desploqueamos a SrStamm". Decisions via structured questions: six row tokens approved; mechanism tokens+#411 scoping (no Field prop); Switch union 'sm'|'md'|'lg' (owner choice over md/lg recommendation); lg width w-11=35.2px. Specs approved "si"; plans approved "si". The 3.2px end-clearance note is informative, utilities normative.
- L2: T3 verification PASS (token diff exactly the six approved lines; default Switch class sets identical to base; cn.ts additive; browser items closed by packed consumption rerun 67/67). Owner granted push, PR and merge after required checks: "si". PR cites Refs #668/#669 so both issues stay open until a release ships them.
- L3 (scope extension, #668 comment 7322620659, relayed by the Quorb session): "the same type-scale need also covers `Field` rows that use `readout` with a `Slider` child, not only `layout=\"choice-trailing\"`" — label and readout 15px, message 13px; Quorb applies a scoped theme override with TODO(egdev-design-system#668) meanwhile.
- L4: Owner approved Field v0.6 (eg-field-readout marker + scoping clause generalized to eg-label/eg-field-message/eg-field-readout in any layout, typography-only, token-backed) and the full cycle: "si". Spec docs/components/field/v0.6/readout-scale-amendment.md; plan approved in the same grant.
