// What a tool module hands back to the server: a value to serialize, or a message for an `isError` result.
export type ToolOutcome = { ok: true; value: unknown } | { ok: false; message: string };
