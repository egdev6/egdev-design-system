import { expect, expectTypeOf, it } from 'vitest';
import { isNonBlank, textOrUndefined } from './text';

const cases: [input: unknown, expected: string | undefined][] = [
  ['', undefined],
  [' \t\r\n\u00A0\u2003\uFEFF', undefined],
  [undefined, undefined],
  [null, undefined],
  [42, undefined],
  [{ trim: () => 'not a string' }, undefined],
  ['0', '0'],
  [' \tSome text\n', ' \tSome text\n']
];

it.each(cases)('checks whether %j is a non-blank string', (input, expected) => {
  expect(isNonBlank(input)).toBe(expected !== undefined);
  if (isNonBlank(input)) {
    expectTypeOf(input).toEqualTypeOf<string>();
  }
});

it.each(cases)('returns %j unmodified if non-blank, otherwise undefined', (input, expected) => {
  expect(textOrUndefined(input)).toBe(expected);
});
