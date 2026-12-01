# WebTemplate v0.3 — Implementation evidence (#394)

**Status:** Host-paint and packed header-clearance checks passed. Option A and its
[plan](implementation-plan.md) were approved in [L7/L9](../../../../odd/tasks/website-backlog-v2.md#log).
The reviewed [spec](spec.md) payload hashes to `1d0de4fef192e4224b54b34002a6f63df5811ff27d76843f889f4e2905d61815`.
The separately approved scanner fix ships the existing utility; component code, stories, changelogs,
token values and CLI are unchanged.

## Packed comparison

`pnpm test:package-release` used one set from `aba39b3ccf049cb969695b078092c9e54a0dcaba` (dirty);
consumer tarballs matched the `release.json` hashes and installed inside the scratch project, not as
workspace links. Each production Vite build was served through loopback `vite preview`. Native mode
used compiled tokens with no Tailwind plugin; Tailwind used the theme source. Both modes covered
UI-only and combined UI/effects CSS with React 18.3.1 and 19.3.0. Build outputs were outside the
consumer's scan root. The same pages were loaded without the rule and with the exact CSS from the guide.

Chrome 148.0.7778.167, headless at 390×844 and 1280×900 CSS px, DPR 1. No web font faces were loaded;
the font-family check measures inheritance, not whether the host loaded Barlow. Reduced motion and
reduced transparency were not selected. No Storybook styles were loaded, and no screenshots or
visual crops were retained.

| Acceptance | Observed evidence |
| --- | --- |
| WT-AC1/3/5 | The packed browser confirmed one main, ordered regions, unwrapped footer, and no extra main padding. Fixed and `false` slots reserve the token minimum in both modes; omitted and null slots reserve nothing. The in-flow header can grow beyond the minimum. |
| WT-AC4/8 | Default/localized links and unique target IDs passed. Tab revealed the skip row and its focus shadow; Enter and the in-flow page's pointer click focused main without hash navigation. The next Tab went to content, not an extra main tab stop. |
| WT-AC2/6/7/9 | Both React versions had equivalent packed SSR/client landmarks, native attributes, protected inputs and placement merge. No template canvas/effects. AppShell still paints its root; HomeTemplate retained its independent effect-layer contract in the packed checks. |
| WT-AC10 | **RED** before guide edit: command exit 1; the snippet was absent and the positive body assertion failed on 32 pages. Native example: transparent body and `Times New Roman`, rather than the resolved canvas and sans family. **GREEN for this row**: snippet and 32 browser comparisons passed. Body resolved to `rgb(20, 21, 24)` / `rgb(255, 255, 255)` / `Barlow, system-ui, sans-serif`; plain text inherited color and family. Root stayed transparent, frame geometry and scrolling matched the control, and rendered samples confirmed the canvas beneath the short footer and decoration through `pro` and `show`. Sample text contrast was 17.97–18.26:1, not a visual conformity claim. |
| WT-AC11 | Current alias matched Grafito. Moving a fixture-only override using the existing surface token from the descendant to `:root` changed body paint only when in scope. Website black versus app Grafito remains deferred to [#608](https://github.com/egdev6/egdev-design-system/issues/608). |

**Clearance follow-up:** The original package did not emit the existing WebTemplate clearance
utility. The approved entry in `packages/ui/src/styles/compiled.css` now emits it in both UI and
combined CSS. After that fix, `pnpm test:package-release` still exited 1 (27 passed, 3 failed): the
native fixture measured 70.39 px from the template root to main even though the slot was 54.39 px
(`min-height: 54.4px`). The first plain paragraph's 16 px user-agent margin collapsed through
`main`. Temporarily zeroing that margin alone measured 54.39 px. Tailwind Preflight resets it
already. The fixture now clears only that paragraph's `margin-block-start`; the clearance assertion
is unchanged. `pnpm test:package-release` then exited 0 with all 30 tests passing.

## Verification and owner walkthrough

The focused WebTemplate/SectionShell run passed 9 tests; `pnpm test` passed 4,792. `pnpm build`,
`pnpm test:package-exports` (161), `pnpm test:package-consumption` (14, without offline mode as directed),
`PYTHONDONTWRITEBYTECODE=1 python3 scripts/build_catalog.py` (127 rows), `pnpm artifact --check`,
`pnpm typecheck`, and `pnpm lint` exited 0. The catalog note did not change the system artifact.
`pnpm storybook-build` exited 0; `Default`, `Full`, `Localized`, and `CatalogPage` are in the static index.

Owner walkthrough is pending: review those stories, then repeat the packed short fixed-TopBar `pro`
page (VIS-01) and long `show` page with decoration and skip focus (VIS-02). Check focus and readability
on the actual chosen backdrop and fonts. Capture only with separate permission and record the source,
viewport/DPR, loaded fonts, preferences, scope, crop and adopted hashes. Visual conformity: **Not evaluated**.
