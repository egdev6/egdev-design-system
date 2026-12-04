# ShortcutRecorder v0.1 — implementation evidence

**Scope:** [#686](https://github.com/egdev6/egdev-design-system/issues/686), [ODD T1 / S1–S7 / L2](../../../../odd/tasks/shortcut-recorder-686.md#log). See the [spec](spec.md), [plan](implementation-plan.md) and [Field v0.8 compatibility amendment](../../field/v0.8/spec.md).

## Observed behavior (S1–S7)

- **S1–S2:** Public keycaps/empty readout and keyboard activation through the native record button. Escape and forward/backward Tab blur preserve the value and do not emit.
- **S3–S4:** Captures the first usable key with fixed modifier order and normalized letter/space keys. Modifier-only, modifier-less and unidentified attempts keep recording and leave the value unchanged. Repeats and IME composition do not capture. Clear emits null, restores the record focus and does not submit the form.
- **S5–S6:** App errors remain inline and described by the record button; transient rejection does not replace them. The DOM exposes a stable atomic polite status for prompts, feedback and readout. The actual Field Slot labels the nested record button and delivers hint, replacing error and independent aside; existing description ids and the separate clear action are preserved.
- **S7:** Controlled null and subsequent consumer updates are not mistaken for uncontrolled state. User capture and clear emit independently of prop updates. Localized messages and keycap formatters do not change the normalized payload.

Field needed no runtime change. Its child documentation now admits ShortcutRecorder in stacked layout, and two new public composition tests exercise the promise. Storybook examples use the actual component and shared metadata tags; widget visibility was not tested.

## Validation

Focused command for every RED/GREEN run:

```sh
pnpm test --no-cache --configLoader runner packages/ui/src/molecules/shortcut-recorder/ShortcutRecorder.test.tsx packages/ui/src/molecules/field/Field.test.tsx
```

| Stage | Observed result |
| --- | --- |
| New-API RED | Exit 1: 17 failed, 62 passed. The new export did not exist, so the component and the two new Field compositions rendered an undefined element. All 62 existing Field tests passed. |
| Capture RED | Exit 1: 9 failed, 70 passed with the public readout, controls and Field wiring in place. Valid chords emitted nothing and rejected input lacked inline feedback. |
| Capture implemented | Exit 1: 78 passed, 1 failed. React reused the FieldMessage text node when replacing its hint with an error. The test now checks the public absence of the old text rather than node identity. |
| GREEN / PRESERVE | Exit 0: 79/79 passed, 15 ShortcutRecorder and 64 Field tests including the 62 pre-existing cases. Reran after lint formatting corrections. |
| `pnpm typecheck` | Exit 0: root and workspace checks passed. |
| `pnpm lint` | Exit 0: 1,133 files checked. Initial exit 1 listed two formatting issues in changed TSX files; corrected and reran. |

## T2 handoff

- Append five existing convention usages, all from `ShortcutRecorderProps` in `packages/ui/src/molecules/shortcut-recorder/types.ts`, revision `sha256:2261879735e356b6bfa217fc711bdc23fbb38f0fd820979af233e7ecc787f151`:
  - `primary-value`: `value`, `ShortcutRecorderValue | null` (optional controlled normalized chord).
  - `initial-uncontrolled-value`: `defaultValue`, `ShortcutRecorderValue | null` (optional initial chord).
  - `interactive-value-change`: `onValueChange`, `(value: ShortcutRecorderValue | null) => void`.
  - `field-error`: `error`, `string` (optional consumer validation).
  - `localized-messages`: `messages`, `Partial<ShortcutRecorderMessages>`.
- Re-pin the nine existing `FieldProps` usages in `skills/_shared/prop-naming.json` to `sha256:0543cf82826a4dce8380f97a26976d2d3bc305e5fe0fcd426c9211969e0a9e8d`: `accessible-name`, `field-hint`, `field-error`, `character-counter`, `value-readout`, `visually-hidden-label`, `label-layout`, `field-guidance-tone`, `field-aside`. Regenerate `docs/prop-naming.md`. No new convention or exception is needed.
- Add the ShortcutRecorder molecule row and Field v0.8 link to `scripts/catalog_data.py`; regenerate `docs/CATALOGO.md` and `docs/catalog.json`. Update `scripts/design-system-artifact.test.mjs` (component/API/spec/usage inventories), then regenerate the `packages/system` artifacts.
- Extend `packages/ui/src/lib/storybook-docgen.test.ts` and `packages/ui/src/lib/storybook-controls.test.ts` for the real component and inherited relationships. Check the native prop allowlist in `.storybook/main.ts` and retain the existing story glob.
- Add the static recipe source in `packages/ui/src/styles/compiled.css`. Check the package runtime and type/export inventories in `scripts/package-exports.test.mjs` and `scripts/package-consumption.test.mjs`, and the CSS build and packed-consumer gates. The hook and CVA recipes are private.

Build, package-consumer checks, docgen/Controls pipelines, browser focus and screen-reader output were not run in T1. No comparable approved visual reference; visual conformity is **Not evaluated**.
