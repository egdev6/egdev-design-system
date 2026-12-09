import { expect, it } from 'vitest';
import { cn } from './cn';
import { forcedColorsFocusRing, forcedColorsInsetFocusRing } from './focus-ring';

it('preserves the exact forced-colors outline for an outside focus ring', () => {
  expect(forcedColorsFocusRing).toBe(
    'forced-colors:focus-visible:outline-solid forced-colors:focus-visible:outline-(length:--focus-width) forced-colors:focus-visible:outline-offset-(--focus-offset) forced-colors:focus-visible:outline-[color:Highlight]'
  );
});

it('preserves the exact forced-colors outline for an inset focus ring', () => {
  expect(forcedColorsInsetFocusRing).toBe(
    'forced-colors:focus-visible:outline-solid forced-colors:focus-visible:outline-(length:--focus-width) forced-colors:focus-visible:-outline-offset-(--focus-width) forced-colors:focus-visible:outline-[color:Highlight]'
  );
});

it.each([forcedColorsFocusRing, forcedColorsInsetFocusRing])('composes the ring in the original order', (ring) => {
  const override = 'forced-colors:focus-visible:outline-offset-2';
  expect(cn('focus-visible:shadow-focus', ring, override)).toBe(
    `focus-visible:shadow-focus forced-colors:focus-visible:outline-solid forced-colors:focus-visible:outline-(length:--focus-width) forced-colors:focus-visible:outline-[color:Highlight] ${override}`
  );
});
