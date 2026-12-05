import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { compile } from 'tailwindcss';
import { extractTokenDeclarations } from '../scripts/token-css.mjs';

const theme = readFileSync(new URL('../src/theme.css', import.meta.url), 'utf8');
const layers = [
  ['base', '0'],
  ['raised', '10'],
  ['sticky', '100'],
  ['fixed', '200'],
  ['skip-link', '300'],
  ['modal', '400'],
  ['popover', '500'],
  ['toast', '600'],
  ['tooltip', '700']
];
const layerProperties = layers.map(([layer]) => `--z-index-${layer}`);

test('ZL-01 declares the approved layers in order in the existing static theme', () => {
  const declarations = extractTokenDeclarations(theme).filter(({ name }) => name.startsWith('--z-index-'));
  assert.deepEqual(
    declarations,
    layers.map(([layer, value]) => ({
      name: `--z-index-${layer}`,
      value,
      group: 'theme',
      selector: null,
      conditions: []
    }))
  );
});

test('ZL-02 no selector, register or at-rule sets a second layer value, z-index, or a short alias', () => {
  // Unlike the token parser, this also sees declarations in arbitrary selectors and at-rules.
  const source = theme.replace(/\/\*[\s\S]*?\*\//g, '');
  const declarations = source.matchAll(/(?:^|[;{}])\s*(z-index|--z-[\w*-]+)\s*:/gi);
  assert.deepEqual(
    Array.from(declarations, ([, name]) => name),
    layerProperties
  );
});

test('ZL-02 Tailwind emits named z-index utilities and still accepts bare integers', async () => {
  const utilities = [
    ...layers.map(([layer]) => [`z-${layer}`, `var(--z-index-${layer})`]),
    ['z-10', '10'],
    ['z-50', '50']
  ];
  const compiler = await compile(`${theme}\n@tailwind utilities;`);
  const css = compiler.build(utilities.map(([candidate]) => candidate));
  for (const [candidate, value] of utilities) {
    const rule = css.split(`.${candidate} {`)[1]?.split('}')[0]?.trim();
    assert.equal(rule, `z-index: ${value};`, candidate);
  }
});

test('ZL-01 the native CSS exposes all nine layers without utilities or scoped overrides', () => {
  const native = readFileSync(new URL('../dist/tokens.css', import.meta.url), 'utf8');
  const declarations = extractTokenDeclarations(native).filter(({ name }) => name.startsWith('--z-index-'));
  assert.deepEqual(
    declarations.map(({ name, value, selector, conditions }) => [name, value, selector, conditions]),
    layers.map(([layer, value]) => [`--z-index-${layer}`, value, null, []])
  );
  assert.doesNotMatch(native, /(?:^|[;{}])\s*z-index\s*:/im);
});
