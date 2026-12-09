/** Reject non-strings and strings containing only whitespace without modifying the input. */
export function isNonBlank(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

/** Preserve the original spacing of readable text. */
export function textOrUndefined(value: unknown): string | undefined {
  return isNonBlank(value) ? value : undefined;
}
