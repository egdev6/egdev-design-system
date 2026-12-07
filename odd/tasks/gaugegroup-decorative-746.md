# Consumer request #746: decorative GaugeGroup valid inside Pressable

Quorb follow-up to #741, filed 2026-12-07; solution chosen by the owner in this session. Plans go in the commit.

## Specs

- S1 (#746): "The widget-strip orb from #741 needs a supported way to put a `GaugeGroup` (density=compact, up to 3 rings and center content) inside `Pressable`." Expected: "either a `GaugeGroup` form that is valid inside `Pressable`, such as a decorative or phrasing-only render that keeps the accessible name on the action, or a corrected contract and example that state the supported composition and how its gauge semantics should be exposed or hidden."
- S2 (owner, L2): `GaugeGroup decorative`: a phrasing-only, `aria-hidden` render (root and frame as `span`, no list, no meters) that is valid inside `Pressable`; the action owns the accessible name and summarizes values when they matter. Update the GaugeGroup spec, the Pressable composition example, and correct the #741 closing comment.
- S3 (owner, L3): reuse the prop name `decorative` by amending the `decorative-separation` convention to cover visual decoration hidden from assistive technology (amendment receipt, like the `leading-icon` precedent); GaugeGroup `decorative` renders `span` root and frame with no list; Pressable moves to spec v0.2 and its CompactOrb story drops the SVG `foreignObject` workaround.

## Tasks

- T1 — S1–S3 GaugeGroup `decorative`: spec v0.5, component, tests, stories — parent inline — done (RED 4 → GREEN 101)
- T2 — S3 registry amendment of `decorative-separation` + GaugeGroup usage re-pins — parent inline — done (test:props 158)
- T3 — S2–S3 Pressable spec v0.2, CompactOrb story/tests without foreignObject — parent inline — done
- T4 — integration: catalog, artifact, system.md, MCP README, storybook/artifact tests, changelogs — parent inline — done (5,083 tests; lint, typecheck, artifact/system/props checks)
- T5 — Verify, PR, release, correct #741 comment, close #746, notify Quorb — parent — done (PR #747, release #748; #746 closed; #741 comment corrected; Quorb notified)

## Log

- L1: Owner 2026-12-07: "hacemos 746?" Issue #746 (Quorb, consumer quorb#327): Pressable `children` says "Phrasing content without nested controls or tab stops; sizes the button." but the #741 note recommended `<Pressable aria-label="Open widget" radius="full" onClick={...}><GaugeGroup density="compact" ... /></Pressable>`, and GaugeGroup renders `div`, `ol`/`li`, `role="meter"`. Mitigation quorb#384: `<span aria-hidden="true" style="display: contents"><GaugeGroup density="compact" hideList … /></span>` inside Pressable.
- L2: Owner 2026-12-07 chose "GaugeGroup decorative (recomendado)": phrasing-only, aria-hidden mode (span, no list) valid inside Pressable, plus corrected spec, example and #741 comment.
- L3: Evidence: Pressable v0.1 spec.md:53 and the CompactOrb story already document a valid SVG `foreignObject` composition; the #741 closing comment (written by the DS session) contradicted it. The registry forbids a second convention named `decorative` (scripts/prop-naming.mjs:183,190). Owner 2026-12-07 chose "decorative, ampliando la convención (recomendado)": amend `decorative-separation`, GaugeGroup decorative with span and no list, Pressable spec v0.2 and story without foreignObject.
