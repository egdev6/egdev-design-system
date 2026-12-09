import { expect, expectTypeOf, it } from 'vitest';
import { isOpaqueHex6, normalizeHex6 } from './color';

const cases: [input: unknown, expected: string | undefined][] = [
  ['#000000', '#000000'],
  ['#AaBbFf', '#aabbff'],
  ['#abc', undefined],
  ['#abcd', undefined],
  ['#abcdef00', undefined],
  ['abcdef', undefined],
  ['#abcdeg', undefined],
  [' #abcdef', undefined],
  ['#abcdef\n', undefined],
  ['#abcdef\u2028', undefined],
  ['rgb(0 0 0)', undefined],
  [123456, undefined],
  [{ toString: () => '#abcdef' }, undefined],
  [null, undefined]
];

it.each(cases)('checks whether %j is an opaque six-digit hex color', (input, expected) => {
  expect(isOpaqueHex6(input)).toBe(expected !== undefined);
  if (isOpaqueHex6(input)) {
    expectTypeOf(input).toEqualTypeOf<string>();
  }
});

it.each(cases)('normalizes %j only if it is valid', (input, expected) => {
  expect(normalizeHex6(input)).toBe(expected);
});
