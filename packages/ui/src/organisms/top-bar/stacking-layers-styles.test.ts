// @vitest-environment node
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { toDeclarationMap } from '../../../../tokens/scripts/token-css.mjs';
import { buildProductionCss, declared, findEmitted } from '../../test/css-output';

let css: string;
beforeAll(async () => {
  css = await buildProductionCss();
});

describe('Stage 1 stacking in production CSS (#708)', () => {
  const zIndex = (candidate: string) => declared(findEmitted(css, candidate)?.declarations ?? '', 'z-index');

  it.each([
    ['z-raised', 'raised', 10],
    ['before:z-raised', 'raised', 10],
    ['*:focus-visible:z-raised', 'raised', 10],
    ['z-sticky', 'sticky', 100],
    ['z-fixed', 'fixed', 200],
    ['focus-within:z-skip-link', 'skip-link', 300],
    ['[:has(>_&)]:z-modal', 'modal', 400],
    ['z-modal', 'modal', 400]
  ])('%s reads the %s layer', (candidate, layer, value) => {
    // The production stylesheet uses @reference, so Tailwind emits the token default as a fallback.
    expect(zIndex(candidate)).toBe(`var(--z-index-${layer}, ${value})`);
  });

  it('puts the sheet layer on the direct overlay parent, not the sheet content', () => {
    expect(findEmitted(css, '[:has(>_&)]:z-modal')?.selector).toMatch(/:has\(\s*>\s*&\)/);
  });

  it('resolves raised < sticky < fixed < focused skip row < modal, with the sheet and palette tied', () => {
    const theme = readFileSync(new URL('../../../../tokens/src/theme.css', import.meta.url), 'utf8');
    const tokens = toDeclarationMap(theme);
    const resolved = (candidate: string) => {
      const [, name = ''] = /^var\((--z-index-[a-z-]+), \d+\)$/.exec(zIndex(candidate) ?? '') ?? [];
      return Number(tokens.get(name));
    };
    const order = ['z-raised', 'z-sticky', 'z-fixed', 'focus-within:z-skip-link', 'z-modal'].map(resolved);
    expect(order).toEqual([10, 100, 200, 300, 400]);
    expect(resolved('[:has(>_&)]:z-modal')).toBe(order.at(-1));
  });

  it('keeps negative local stacking and the caption reset, without any stage 1 numeric lifts', () => {
    const local = 'calc(10 * -1)';
    expect(zIndex('data-[state=active]:before:-z-10')).toBe(local);
    expect(zIndex('[:root[data-eg-register=pulso]_&>article.eg-tip-card]:before:-z-10')).toBe(local);
    expect(zIndex('z-auto')).toBe('auto');
    expect(css).not.toMatch(/(?:\.|\\:)z-(?:10|20|50)(?![\w-])/);
  });
});
