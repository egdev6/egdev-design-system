# ShortcutRecorder v0.2 — implementation plan

**Scope:** [#776 T1 / S3–S4](../../../../odd/tasks/quorb-776.md#tasks); [v0.2 delta](spec.md). Reuse Button, IconButton and the separately scoped [Kbd compact preset](../../kbd/v0.2/spec.md).

1. Test the public recorder with `sm` and a stored chord. Assert the record, clear and keycap recipes and that the chord and accessible description remain intact. Pin the earlier appearance when size is omitted or `md`.
2. Document `size` and the token-backed action gap in `types.ts`. Derive the child sizes in the hook and pass them through public props in JSX. Do not change the keyboard or value engine. Retain the six files and **No stylesheet**.
3. Add the `Small` story; verify the real select metadata and shipped rendering including the stacked Field relationships. Register the usage under `preset-dimensions` and regenerate reference artifacts.

**Evidence:** The new public test initially received the original large record control when requesting `sm`. See [T1 verification](../../../../odd/tasks/quorb-776.md#tasks) for the final test and build results.
