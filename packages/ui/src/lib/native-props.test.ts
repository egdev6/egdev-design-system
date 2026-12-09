import { expect, expectTypeOf, it } from 'vitest';
import { stripProps } from './native-props';

it('copies native props and assigns undefined to every blocked key without deleting or moving keys', () => {
  const rest = Object.freeze({ role: 'button', tabIndex: 0, 'data-extra': 'keep', title: 'Reading' });
  const result = stripProps(rest, ['role', 'tabIndex', 'aria-labelledby']);

  expect(result).toStrictEqual({
    role: undefined,
    tabIndex: undefined,
    'data-extra': 'keep',
    title: 'Reading',
    'aria-labelledby': undefined
  });
  expect(Object.keys(result)).toEqual(['role', 'tabIndex', 'data-extra', 'title', 'aria-labelledby']);
  expect(rest).toStrictEqual({ role: 'button', tabIndex: 0, 'data-extra': 'keep', title: 'Reading' });
  expectTypeOf(result.role).toEqualTypeOf<undefined>();
  expectTypeOf(result['aria-labelledby']).toEqualTypeOf<undefined>();
  expectTypeOf(result.title).toEqualTypeOf<'Reading'>();
});
