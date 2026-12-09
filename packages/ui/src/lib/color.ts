/** Accept only opaque six-digit sRGB hex. The length guard rejects trailing line terminators. */
export function isOpaqueHex6(value: unknown): value is string {
  return typeof value === 'string' && value.length === 7 && /^#[0-9a-fA-F]{6}$/.test(value);
}

/** Normalize only validated colors, for equality checks and approved paint. */
export function normalizeHex6(value: unknown): string | undefined {
  return isOpaqueHex6(value) ? value.toLowerCase() : undefined;
}
