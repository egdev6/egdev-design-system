// #553: forced colors drops shadows, so hand off to a system-color outline.
export const forcedColorsFocusRing =
  'forced-colors:focus-visible:outline-solid forced-colors:focus-visible:outline-(length:--focus-width) forced-colors:focus-visible:outline-offset-(--focus-offset) forced-colors:focus-visible:outline-[color:Highlight]';

export const forcedColorsInsetFocusRing =
  'forced-colors:focus-visible:outline-solid forced-colors:focus-visible:outline-(length:--focus-width) forced-colors:focus-visible:-outline-offset-(--focus-width) forced-colors:focus-visible:outline-[color:Highlight]';
