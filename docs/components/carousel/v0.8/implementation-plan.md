# Carousel v0.8 — implementation plan

- **Authority:** [#736](https://github.com/egdev6/egdev-design-system/issues/736), [ODD S1–S2, T1 and L1](../../../../odd/tasks/carousel-smooth-736.md#log), and the [v0.8 delta](spec.md). This plan records the delegated implementation, not separate snapshot or native review approval.
- **Plan identity:** `contentSHA256: 62288f026330407e090d3769814de9216864f799ac76e262997c0e16130ece07`. SHA-256 of UTF-8 bytes from `## 1. Implementation` through EOF, with LF line endings and the final LF.

## 1. Implementation

1. **RED, public Carousel tests:** exercise previous/next and slide arrows/Home/End across layouts with mocked motion preferences and the scrollport obtained from the controls. Simulate synchronous host events, controlled acceptance, intermediate frames, completion and input takeover. Keep the existing DOM and production CSS tests; change only the prior assertion that expected an instant coverflow keyboard command.
2. **GREEN, `useCarousel.ts`:** carry navigation origin through the existing pending request. Apply motion only when a matching rail identity commits; pick the behavior at the scroll call. Preserve absolute centering, tolerance, direction and existing focus repair. Keep initial alignment, unrelated value changes and resize corrections instant.
3. **Settlement:** track the viewport, accepted slide and its absolute destination while the browser is moving. Reuse the native `scrollend` listener and 120 ms idle timer. Extend the fallback on scrolling or if the offset moved since the last sample. Ignore stale completion before reaching the target; never select the nearest intermediate slide during a programmatic trip. Reuse instant, tolerant alignment on completion and let new native input take over. Keep the existing rAF-coalesced coverflow listener separate from settlement and keep the JSX, styles and stories intact.
4. **Integration:** explain rail-only motion in the `trackLayout` JSDoc without changing its type, defaults or control tags. Re-pin the Carousel source-byte references and regenerate the prop-naming view, catalog, data artifact, system reference and MCP README. Add Unreleased notes to UI and system. No new props or conventions.

## 2. Verification and handoff

Run the focused Carousel tests before the delegated checks. In local Chromium, use a throwaway fixture with bundled Carousel/TipCard code, compiled UI CSS and native token CSS; measure `scrollLeft`, coverflow variables, focus and reduced motion. Report actual results in [implementation evidence](implementation-evidence.md). Parent T2 owns full Verify, review and delivery; no publication is implied.
