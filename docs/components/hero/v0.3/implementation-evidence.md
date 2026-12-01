# Hero v0.3 — implementation evidence

The approved spec and plan are unchanged. This record covers technical verification, not adoption of VIS-01 or VIS-02.

| Criterion | Observed result |
| --- | --- |
| HE3-01 | At 1440 × 900 CSS px, the packed baseline measured 118.08px; Hero `show` now measures 96px (line height 82.56px), and measures 56px at 390 × 844. Rank, name, ID, accent treatment, invalid fallback and heading identity are covered by render tests. |
| HE3-02 | The baseline copy sat 38.17px below the start of the row. With the new size held constant, the centered control sat 57.17px below row start in native CSS and 54.67px in the Tailwind build; the opted-in copy starts at 0px in both. The control changed only copy alignment and kept the host, tracks and media geometry unchanged. The probes include the 860px and 961px boundaries, short height, longer copy and no media. |
| HE3-03 | The existing `SocialLinks` composition passed without any component amendment: one named list, six links in order after the CTAs, focus retained on rerender, a 9.6px desktop gap and independent extended hit targets. The constrained 320px fixture wrapped to two rows. |
| HE3-04 | Absent, unknown and nested-only opt-ins retained the app heading steps and centered split. ChapterBreak, Closing and LabStage retained their full Pulso steps, including 118.08px for `show` at 1440px. The default Hero recipe and glow are covered separately. |

## Reproduction

Run `pnpm build` before `pnpm test:package-consumption`. To include the local browser probes, set `EGDEV_CONSUMER_CHROME` to an installed Chrome or Chromium executable; no browser is installed by the tests. The consumer suite uses fresh OS-temporary stores and profiles and runs with React 18.3.1 and 19.3.0. It always checks emitted CSS from both the native and Tailwind imports; the browser probes measure that CSS in isolated documents with first-paint root opt-in.

**Visual conformity: Not evaluated.** The packed probes use neutral copy, decorative fixture content and system font fallback. Actual reference copy, media, fonts, zoom and preference modes, live Storybook Controls and captures remain for separately authorized owner review.
