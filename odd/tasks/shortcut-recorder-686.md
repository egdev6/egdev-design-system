# ShortcutRecorder molecule (#686)

Consumer request #686 (Nexo hub; same hand-built control in Quorb `src/settings/shortcuts.tsx`, allowlisted raw button). Owner decision L2: new DS molecule integrated with Field; the app converts the combination to its accelerator format.

## Specs

- S1: "show the current shortcut as keycaps, or an explicit "no shortcut" state" (Kbd per key).
- S2: "enter a recording state on request ("Press the keys…"), with a way to cancel" (Escape and blur cancel).
- S3: "capture the next combination of at least one modifier (Ctrl, Alt, Shift, Win/Super) plus one non-modifier key, and reject modifier-only or modifier-less input with an inline message".
- S4: "clear the shortcut".
- S5: "show an inline error when the app reports that the combination is unavailable (for example, another program already owns it)" (consumer-supplied error string).
- S6: "work with a keyboard and a screen reader (labelled control, announced state changes)"; works inside `Field` (label, hint, error, aside wiring through the published contract — "The DS `Field` slot does not accept this composite control" today).
- S7: The value is a normalized, platform-neutral combination (modifiers + key) emitted through a controlled/uncontrolled value API following existing prop-naming conventions; conversion to Tauri/Electron accelerators stays in the app. All copy through `messages` with English defaults. Tokens only; Radix where a primitive exists; custom key capture is the component's own behavior (no reimplemented focus management).

## Tasks

- T1 — cataloging + spec + implementation (S1–S7) — worker — done (RED → GREEN 79; Field v0.8 doc-only)
- T2 — integration (registry, shared tests, catalog new row, artifacts) + full Verify — worker + parent — done (5 usages, 9 Field re-pins, catalog 125 rows, Storybook allowlist for 5 inherited props; 21 checks green)
- T3 — PR, CI, merge, release, close #686, notify Nexo and Quorb — parent — pending

## Log

- L1: Owner 2026-12-04: "vamos con las de nexo".
- L2: Owner decisions 2026-12-04: #686 "Sí, molécula nueva integrada con Field"; #685 "Queda en Nexo, cerrar explicando" (closed as not planned with the criterion). Second consumer evidence: quorb/src/settings/shortcuts.tsx records shortcuts with an allowlisted raw button (quorb/src/design-system-allowlist.ts:281-294). Plans in the commit (pulso-parity L19 precedent).
