# PhotoFrame v0.6 — Implementation plan

Status: Approved by the owner on 2026-11-30 (spec and implementation plan, odd/tasks/website-backlog-v2.md, L14).

- **Target:** [#614](https://github.com/egdev6/egdev-design-system/issues/614), [v0.6 spec](spec.md). `specContentSHA256: 40ac9ea689d838e2919660d6a92992ecbd9ceaa74550fe094c4f4dd8eb6a0c4f`; spec, named visuals, conventions and plan approvals are pending. This is a conditional planning draft for the recommended option, not a contributor plan submitted for approval.
- **Plan identity:** `contentSHA256: 8c333cf81853105854935925e2620597be4deba7456398044981b1b16bd3bcfe`. SHA-256 of UTF-8 from the exact `## 1. Authority and gates` heading through EOF, LF line endings and final LF.

## 1. Authority and gates

1. Recover approval of cataloging and the exact v0.6 spec, including caption fallback/reflow policy, permitted Material recipes, the existing `framed` pose, and visual evidence disposition. Obtain independent naming approval for `convention:image-caption-placement`; `variant` reuses the existing convention and still needs approval of the new PhotoFrame value.
2. Pin the approved #608 dependency when authorizing implementation. The inspected `feat/608-web-register` tip `dc2e2dcd4f02fb370f3bf1c09d32b6795ca36382` defines `--shadow-pulso-glow` under the Pulso root with `color-mix` support; it is not supplied by this worktree's baseline. Validate a compatible integrated token/UI release and the neutral fallbacks. No #612 type recipe change is needed for this issue.
3. Obtain separate plan and exact-surface approval before code. No new token, dependency, stylesheet, image effect, runtime module or legacy CSS migration. If static layouts cannot keep captions readable for the agreed ordinary and constrained cases, stop for an approved narrower policy rather than introduce measurement, raw values or arbitrary geometry. No other consumer issue or external action is authorized by this draft.

## 2. Intended future edit surfaces

| Surface | Change |
| --- | --- |
| `packages/ui/src/atoms/photo-frame/{types.ts,usePhotoFrame.ts,PhotoFrame.tsx,index.ts}` | Define named type and enum value, resolve optional inputs, add per-part recipes, keep native image/figcaption anatomy and one additive type export. Existing UI barrel already re-exports the atom. |
| `packages/ui/src/atoms/photo-frame/{PhotoFrame.test.tsx,PhotoFrame.stories.tsx}` | Add placement/finish and preservation checks, and document portrait, framed overlay, reflow and preferences. |
| `packages/ui/src/lib/{storybook-docgen,storybook-controls,storybook-css}.test.ts`, `scripts/{package-exports,package-consumption,design-system-artifact}.test.mjs` | Extend owned metadata/selector/declaration checks, built CSS and public export/consumer fixtures to cover the new options. No Storybook adapter or configuration changes. |
| Parent integration, separately authorized | `skills/_shared/prop-naming.json`, scoped naming receipt and generated `docs/prop-naming.md`; regenerate `packages/system/{design-system.json,system.md}`. Record the existing catalog row's delta through `scripts/catalog_data.py` and the generator only if explicitly approved; record visual evidence under this version only after capture approval. |

Untouched: existing tokens/build inputs, legacy CSS, AttachmentField, TipCard, LiveBand (including VOD) and the website source. A follow-on consumer may choose the new treatment; no package or consumer changes belong to the drafting task.

## 3. Implementation and test-first sequence

1. **Caption opt-in (PF6-01/02).** RED: use public rendering to check one last-child native `figcaption`, unchanged text and alt, default/`below`/unknown/blank behavior, explicit overlay vs below, `auto` fallback and transition without remount or prop leakage. Add layout probes with shipped CSS: ordinary short label on photo; long localized caption, shallow reservation and narrow/zoom width must not clip, cover the whole image or change its reservation. GREEN: normalize the new enum next to fit/variant; keep a single media/image and caption; compose overlap at the logical lower edge with bounded token layout in flow and a solid Surface label. Drop the old vertical gap only for overlay; let excess captions reflow or use the agreed below fallback. Do not use an absolute fixed-height caption, viewport measurement or inline appearance. Keep the caption level when the reserved media is tilted.
2. **Accent and tilt (PF6-03/04).** RED: same opted-in markup in unregistered, Pulso, unsupported-glow and preference modes; require the new red edge and glow only in the approved mode, no image filter, and unchanged light edge and paired shadows everywhere. Retain the framed motion/hover and caption readability checks. GREEN: compose the neutral default `surfaceVariants` first and a separate scoped decorative rim/glow on the media frame only. Prefer a non-hit-testing pseudo-element for the additive `var(--shadow-pulso-glow, none)` so an unresolved glow cannot invalidate the Surface's shadow stack; paint it on the media frame outside the clipped image viewport, without tinting the photo. Preserve `framed`'s existing pose and reduced-motion resets; do not add touch or hover behavior. Respect forced colors and reduced transparency; the caption has solid paint and never needs a halo for legibility. Verify in real CSS rather than infer geometry from JSDOM.
3. **PRESERVE.** Keep the existing v0.5 output fingerprints and ratio/fit/focal-point checks; targeted cases: the preset and numeric reservation, host-sized `auto`, center/default and selected crop, `contain` mounting and letterbox, framed legacy opt-in, below and blank captions, and loading/error/native attributes. Verify the actual AttachmentField contain fixture and LiveBand framed figure still behave as before. Guard old roots, part markers and layout merge precedence; no full new class-string snapshots beyond existing preservation fingerprints. No change to shared AspectRatio or Surface contracts.

## 4. Documentation and integration

Add English `@control select` metadata for `captionPlacement` (`@default below`) and verify the widened `variant` enum with its existing `@default default`; describe `auto` and off-register resolution as derived rules. Test real docgen, the installed metadata enhancer, no owned diagnostics and actual Controls. `Default` keeps only existing required/example args; add stories for a Pulso portrait, neutral caption overlay, a framed overlay, long/RTL caption and the below fallback. Use real `Meta<typeof PhotoFrame>`, no manual `argTypes` or `play`. Exercise Pulso in an isolated document, not via a global Storybook preview change.

After approval, register the new concept and approved usage using a fresh reviewed `PhotoFrameProps` whole-file hash; explicitly refresh the five other PhotoFrame usages pointing to this `types.ts`, including the `visual-treatment` type string. Do not edit convention hashes for usage-only updates. Run `pnpm props:docs` before checks; use existing artifact generators and verify additive types/props, scoped recipe facts and unchanged export maps/peers. If the catalog note is authorized, update only the existing atom row and regenerate; do not hand-edit generated files.

## 5. Planned validation and owner review

Future checks, focused first, in the approved implementation worktree:

```sh
pnpm exec vitest run packages/ui/src/atoms/photo-frame/PhotoFrame.test.tsx --maxWorkers=2 --no-cache --configLoader runner
pnpm exec vitest run packages/ui/src/lib/storybook-docgen.test.ts packages/ui/src/lib/storybook-controls.test.ts packages/ui/src/lib/storybook-css.test.ts --maxWorkers=2 --no-cache --configLoader runner
```

Then as authorized: `pnpm props:check`, `pnpm test:props`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm artifact --write`, `pnpm system:docs`, `pnpm artifact --check`, `pnpm system:check`, `pnpm test:artifact`, `pnpm test:system`, `pnpm build`, `pnpm test:package-exports`, `pnpm test:package-consumption`, `pnpm storybook-build`. Prove new static CVA utilities actually emit in the built UI CSS; pack and check React 18.3.1 and 19.3.0 SSR/client with native CSS and no consumer Tailwind compiler, then verify Tailwind import/cascade parity. Fixture install, asset handling and capture each need authorization.

Compare full paint, caption selection/contrast and bounds over bright, dark, failed and letterboxed fixtures, including 200/400% zoom, RTL, reduced motion/transparency and forced colors. Check ordinary portrait/Live/Community and representative long captions, including legacy alongside React. Follow the [capture guide](../../../design/README.md) after authorized reference selection; until then visual conformity is **Not evaluated**. Owner Storybook review precedes the #614 PR. None of these implementation checks ran for this draft.

## 6. Size and risks

Estimate **330–470 authored changed lines**, excluding generated artifacts: 65–95 component, 100–140 public behavior and CSS checks, 85–120 stories/metadata and packed fixtures, 80–115 registry/integration/evidence. Suggested slices: API and layout; accent and preservation; verification and owner review.

Risks: photo brightness invalidates a translucent caption; a tilted/shallow viewport can collide with long copy or with nearby layout; the existing `eg-photo*` rules can reintroduce image filters or caption misplacement; an unresolved glow variable can clear required shadows if not kept additive. The expanded `PhotoFrameVariant` is a type-level compatibility risk for exhaustive consumers. Escalate geometry, Material and visual choices before implementation so a portrait adjustment does not turn into a new token, shared frame rewrite or product-specific workaround.
