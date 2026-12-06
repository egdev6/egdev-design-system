# #724 follow-up: series color in GaugeGroup and state precedence

Quorb widened #724 (owner-approved comment https://github.com/egdev6/egdev-design-system/issues/724#issuecomment-7455988024, copy at /var/tmp/issue-724-quorb.md). ProgressBar `color` already shipped to main in #730 (validated `#rrggbb`, fill only). Joins the held batch. Plans go in the commit.

## Specs

- S1 (Quorb, shared rules): "component keeps owning track, stroke, radius, well, gradients/sheen, states and semantics; consumer only supplies the color. Non-normal state (warning/critical/muted) keeps its own treatment over the series color. Without color, today's paint is unchanged. Color stays decorative, never the only cue (names/value texts carry meaning). No raw internal hook (no --eg-progress-fill on internals): color is a prop."
- S2 (GaugeGroup): "the same optional color per reading (GaugeGroupRing), applied to that reading's arc." Owner (L2): yes, with the same limited exception (validated `#rrggbb`, arc only).
- S3 (ProgressBar): owner (L2) — non-normal state wins: with `variant="muted"` the muted treatment applies and `color` is ignored for paint.
- S4: owner (L2) — keep hex-only validation (no arbitrary CSS colors).

## Tasks

- T1 — S1–S4 GaugeGroup ring `color` + ProgressBar state precedence + exception text draft — worker — done (128 tests)
- T2 — integration (AGENTS/contract exception, registry, re-pins, artifacts) — worker — done (5,025 tests; prepass 0 mismatches)
- T3 — full Verify with #729/#731, PR, merge; release held — parent — pending

## Log

- L1: Quorb session relay 2026-12-06 (correlation 456db3245e543b1d6f9b4f24da08f786): "#724 is triaged and APPROVED (owner decision 2026-12-06) ... Scope widened from the original request: one shared capability, consumer series colors, in two components" (ProgressBar and GaugeGroup per reading).
- L2: Owner 2026-12-06 in this session: keep hex-only validation; add GaugeGroup per-reading `color` with the same limited exception; non-normal state wins over the series color.
