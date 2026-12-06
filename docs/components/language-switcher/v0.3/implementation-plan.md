# LanguageSwitcher v0.3 — implementation plan

**Scope:** [#729](https://github.com/egdev6/egdev-design-system/issues/729) · [ODD T1 / S1–S2 and L1–L3](../../../../odd/tasks/language-switcher-729.md#log) · [specification](spec.md). This records the plan delegated with T1; it grants no new release, token, or dependency authority.

1. Add public tests for the visible default and opt-in links. Pin the names, native language and current attributes, decorative artwork, absent check and target utilities. Compile the production stylesheet in the focused check for both existing current-link recipes and the hidden label/target rules.
2. Declare the optional boolean and static layout variants in `types.ts`. Consume it in `useLanguageSwitcher.ts` before native prop passthrough. In `LanguageSwitcher.tsx`, retain the existing labelled branch and use a clipped text span instead of the label/check box only when requested. Reuse Chip's decorative slot, current paint and focus path. No stylesheet, new export or change to Chip, Surface, or TopBar.
3. Add the English `FlagsOnly` story with register selection. Refresh the installed docgen and controls assertions, reviewed registry usages and source revisions, catalog row and generated consumer reference artifacts. Preserve existing approval hashes and add Unreleased changelog entries.
4. Run the focused and delegated integration checks. Record observed evidence and leave full build, packaged consumers, Storybook build, browser visual review and delivery to the parent.
