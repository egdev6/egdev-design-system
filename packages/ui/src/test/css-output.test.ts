// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { declared, specificityOf } from './css-output';

describe('CSS output helpers', () => {
  it.each([
    ['&', [0, 1, 0]],
    [':root[data-eg-register=pulso] &', [0, 3, 0]],
    [':root[data-eg-register=pulso] &:not([data-disabled]):hover:not(:active)', [0, 6, 0]],
    [':root[data-eg-register=pulso] &:is([data-eg-pulso-glass=bounded],[data-eg-pulso-glass=bounded] *)', [0, 4, 0]],
    [':root[data-eg-register=pulso] &:where(.eg-notes>:first-child *)', [0, 3, 0]],
    [':root[data-eg-register=pulso] &::before', [0, 3, 1]],
    ['&:focus-visible', [0, 2, 0]],
    ['.a#b', [1, 1, 0]],
    ['button:not(.a, #b)', [1, 0, 1]]
  ] as const)('computes the specificity of %s', (selector, expected) => {
    expect(specificityOf(selector)).toEqual(expected);
  });

  it('reads one declaration from a compiled block', () => {
    const block = '\n    content: var(--tw-content);\n    rotate: 45deg;\n';
    expect(declared(block, 'rotate')).toBe('45deg');
    expect(declared(block, 'content')).toBe('var(--tw-content)');
    expect(declared(block, 'transform')).toBeUndefined();
  });
});
