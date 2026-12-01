# HomeTemplate — scroll smoothness decision memo (#645)

Status: Measurable criterion approved by the owner on 2026-11-30 (L17); waiting for a consumer-side trace before any spec.

[ODD T9, S1–S5](../../../../odd/tasks/website-backlog-v2.md#specs) · [Consumer request #645](https://github.com/egdev6/egdev-design-system/issues/645). The `v0.5` folder archives this decision draft; it does not change the HomeTemplate contract.

**Cataloging draft — reuse; investigate on the consumer side first.** The reported outcome is smoother *visible scrolling* on egdev.es, not another Lighthouse target. [HomeTemplate](../../../../packages/effects/src/index.ts) already owns the effects director, with [#585 phases 1 and 2](../../../../odd/tasks/effects-main-thread-585.md) covering cached geometry, pause/stop, backing size and adaptive frame cost. Those results are not a trace of this site's current scroll interaction. Neither the public API nor the issue indicates a missing DS variant or new component. Leave all props, tokens, motion policy and dependencies unchanged; attribution is not established.

## Proposed measurable outcome

**Scenario:** On a production build of the website with the shipped Pulso register and both effects enabled, scroll from the top of Hero through About, Chapter and Lab to Closing, then reverse to the top. Use the same scripted native wheel stream at roughly 800 CSS px/s each way through the same anchors; do not smooth or drive `scrollTop` yourself. Run foreground hardware-accelerated Chromium at 1920×1080 CSS px, DPR 1 and 60 Hz, `prefers-reduced-motion: no-preference`, on an agreed representative desktop. Pin revisions, browser/GPU/refresh and fixture data; warm assets and fonts, wait for the page to settle and keep external data and host load stable. Note any startup-only issue separately. Run five comparable warm passes per condition; don't count turns or dwell periods as stalls.

| Measure per active scroll leg | Proposed budget |
| --- | --- |
| Presentation of frames with scrolling updates, from Chromium scroll/compositor tracing | p95 inter-presentation interval **≤25 ms** and **no interval >50 ms**, including gaps while input continues. Do not count duplicate unchanged presentations as scroll progress. |
| Main-thread long tasks in the same window | **At most one task ≥50 ms** and total blocking above the 50 ms threshold **≤25 ms**. |

Proposed pass: both legs meet both budgets in **at least four of five** valid passes. Report per-leg counts, p95, longest gap and long-task attribution. Keep rAF cadence and #585 quality steps as diagnostics, not substitutes for presented scroll frames. If the browser cannot provide presentation evidence, the primary budget remains unevaluated. Neither Lighthouse TBT/TTI nor #585's five-in-a-row step-down threshold is this acceptance gate. Narrow/mobile and reduced-motion checks are useful follow-ups, not a way to pass the desktop scenario.

## Evidence and route decision

1. Record a trace and a visible witness at the reported jump on the current site. Note any simultaneous layout shift, sticky changes, stage handoff, links/scroll restoration or CPU/GPU work; compare presentation with what the owner experiences. Keep #641–#644 fixed within each comparison.
2. Interleave matched site runs with and without effects work in a diagnostic fixture, preserving markup, fallbacks and scroll extent. Keep unrelated app work, assets and inputs the same; then repeat with the same effects in a minimal packed HomeTemplate fixture without site-specific work. Compare traces, not just averages or on/off visual impressions.
3. **Keep consumer-side** if it reproduces only on the website or is driven by composition, input handling, layout, assets or host work. **Return a bounded DS-side spec** only if a reproducible effects-attributed overrun survives in the isolated fixture. If frames meet budget but the same boundary still jumps, isolate its visual discontinuity (including possible #641 travel or #643 presentation) before proposing a performance fix. If neither condition is reproducible, defer and ask for an observed scenario rather than changing the ladder or scrolling policy.

**Owner decision:** approve the named desktop scenario and budget and authorize a consumer-first trace (recommended), select a mobile-first baseline if the visible report is device-specific, or defer. Capture access, scope and any later implementation each need separate approval. Estimated diagnosis: **0.5–1 engineering day** once the bench is available. The representative trace, agreed device and ownership decision are missing; no implementable spec or plan yet. No runtime, preview or browser check was performed for this memo.
