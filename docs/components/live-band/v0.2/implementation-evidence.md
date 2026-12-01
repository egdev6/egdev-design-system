# LiveBand v0.2 — implementation evidence

The candidate is based on the [approved spec](spec.md), [plan](implementation-plan.md) and [L14 naming receipt](prop-naming-approval.json). `LiveBandVod` still renders one anchor. Consumers opting into managed media should remove their own cover, play glyph and duration, and avoid using image alt that repeats the visible title.

| Criterion | Observed automated evidence | Still to check in browser |
| --- | --- | --- |
| LV-01 | Children-only baseline passed before and after the change. The same direct children, Material, native props, Field/Streams breakpoints and sibling row/archive links pass the public DOM and package checks. | Standalone and archive layout around the existing Streams boundary. |
| LV-02 | Missing media, duration and accessible name failed before implementation. The green tests cover both inputs, each alone, non-string and blank values, informative and decorative alt, exact text order and no leaked attributes. | The bright thumbnail with short duration in `WithRecordingPreview`. |
| LV-03 | Image-event and emitted-grid checks failed before implementation. The green tests retain the 16:9 reservation after image events and find the compiled bounded intersection and wrapping rules. | Broken/busy media, `LongDuration`, RTL, constrained hosts and 200% zoom in both registers. |
| LV-04 | Managed activation and forced-color rules failed before implementation. The green tests reach one VOD tab stop and follow the local fragment once on Enter or thumbnail click. Built CSS provides solid Surface paint and the managed outline fallback. | Focus clipping, contrast (4.5:1 duration and 3:1 play/indicators), forced colors and reduced preferences in the actual cascade. |
| LV-05 | Docgen and registered Controls lacked both optional props in RED. GREEN retains the thumbnail API row without an editable control, has a text mapping for duration, and verifies strict types, packed SSR/client rendering and native CSS in React 18.3.1 and 19.3.0. The static Storybook contains all three VOD stories and Docs. | The actual duration widget and thumbnail Docs row in the owner’s Storybook review. |

Focused LiveBand: 26 tests passed. Focused Storybook metadata/CSS: 571 passed. Full Vitest: 4,813 passed. Artifact, system, MCP, naming and package tests, typecheck, lint, workspace build and static Storybook build also passed. The bundled extractor preserves the `"src" | "alt"` order. The existing artifact generator reports composition and Surface calls at file/part-directory scope; the new JSX and Surface calls are confined to VOD, even where sibling summaries show them.

**Visual conformity: Not evaluated.** No preview server or capture was authorized for this implementation pass. VIS-01/02 are pending; the combined Pulso review must pin the #608 and #612 revisions before comparison. Static CSS and jsdom results do not establish rendered geometry, contrast or focus visibility. Owner Storybook review precedes the PR.
