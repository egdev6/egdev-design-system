// Tailwind wraps the color of each layer of the @theme focus token in its shadow-color override.
export function emittedFocusShadow(shadow) {
  const value = shadow
    .split(/\s*,\s*/)
    .map((layer) =>
      layer.replace(/(#[0-9A-Fa-f]{3,8}|var\(--[\w-]+\))$/, (color) => `var(--tw-shadow-color, ${color})`)
    )
    .join(', ');
  return new RegExp(String.raw`--tw-shadow:\s*${value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\s*;`);
}

export const focusShadowDeclaration = emittedFocusShadow(
  '0 0 0 2px var(--color-bg-canvas), 0 0 0 4px var(--color-focus-ring)'
);
