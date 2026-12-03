# Pulso parity — T11 approval batch

**Draft, docs only.** [ODD S3/S4, T11](../../../odd/tasks/pulso-parity.md#specs). This batch covers Wave 2 glass and the requested T7 amendments. It does not replace [Wave 1](pulso-parity-wave-1.md), reopen its focus/type/geometry decisions, change the T6 fixes, or redefine warm ambient (T10) or isotipo glow (T9). For the Hero, keep the already routed site use of `titleVariant="hero"`; no additional Hero delta here.

## Decisions for the owner

1. **Pulso Glass recipe:** Approve the [Wave 2 recipe and scoped tokens](pulso-parity-wave-2.md#new-scoped-tokens), including the explicit bounded-backdrop opt-in and opaque and forced-colors fallbacks; leave Grafito and non-adopters unchanged.
2. **Wave 2 adoption:** Approve the [named parts](pulso-parity-wave-2.md#adoption-one-component-contract-at-a-time), including flat primary with hover-only glow and TopBar’s `.55` fill and `.22` line; keep unproven glass opaque and approve implementation plans separately.
3. **Carousel:** Approve [Pulso full bleed and decorative side dimming](t7-carousel.md) with its scoped tokens; reverse v0.5’s host-track sizing and undimmed neighbors only there, without 3D coverflow or loss of readable text or focus.
4. **SectionNav:** Approve the [reference dock label, typography, geometry and progress](t7-section-nav.md) with dedicated scoped tokens and Wave 2 pill/list glass; keep explicit Popover disclosure and native next navigation.
5. **PhotoFrame:** Approve the [caption diamond, contrast-safe local matte and framed tilt](t7-photo-frame.md) with the two scoped tokens; keep the existing overlay/variant API and reduced-motion behavior.
6. **CommunityCard:** Approve [one glass plane per Discord card, reference title and 44ch copy](t7-community-card.md) with its scoped tokens; keep the mark and action, without a separate painted band or extra signature glow.
7. **Closing:** Approve [leading icons in the supplied CTAs, natural third-action wrapping and the Pulso grid gap](t7-closing.md); do not change Button’s global icon default or add a forced wrap breakpoint.
8. **TerminalCard:** Approve the [420px Pulso default with narrow shrink and host layout overrides](t7-terminal-card.md), including its scoped width token; leave Grafito uncapped.
9. **Think:** Approve the [site-owned zone composition and remeasurement](t7-think-zone.md) after the rail amendment; do not add a DS height mode or force content into a fixed viewport.

Approval is of these bounded deltas and exact token values only. Record the approved snapshot and keep existing component versions and approvals intact until the approved amendments are promoted. Separate implementation plan approval, real-browser contrast and visual adoption remain gates. No token, code, test, legacy, release or GitHub change is authorized by this index.

## Evidence

- `P:n` is a line of the supplied `pulso.html` (authored target); `M:n` is a line of the supplied `values.md` (computed comparison). M:1–3 records 2026-12-01, Chromium 1243, 1440×900 CSS px @2x, DS `3b333c0` and site `4d18cfe`. Use the Pulso column and source CSS; do not adopt the older DS counterpart as a current baseline.
- See [#665](https://github.com/egdev6/egdev-design-system/issues/665) and [#667](https://github.com/egdev6/egdev-design-system/issues/667), with supplied comparison comments on [#607](https://github.com/egdev6/egdev-design-system/issues/607), [#608](https://github.com/egdev6/egdev-design-system/issues/608), [#609](https://github.com/egdev6/egdev-design-system/issues/609), [#613](https://github.com/egdev6/egdev-design-system/issues/613), [#614](https://github.com/egdev6/egdev-design-system/issues/614), [#615](https://github.com/egdev6/egdev-design-system/issues/615), [#616](https://github.com/egdev6/egdev-design-system/issues/616) and [#617](https://github.com/egdev6/egdev-design-system/issues/617). Ignore font fallback names, zero-width border style differences, unmatched selectors and Grafito-contaminated zones.
- [Material amendment](../../MATERIAL.md#proposed-pulso-glass-amendment) · [Capture and approval workflow](../../design/README.md). These are sourced drafts, not approved screenshots or fresh browser verification. Unmeasured outcomes are called out in each proposal.
