import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { render, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ColorInventory, parseColorTokens } from '../../../../.storybook/color-inventory';
import { extractGroupedDeclarations } from '../../../tokens/scripts/token-css.mjs';

const read = (path: string) => readFileSync(resolve(import.meta.dirname, '../../../../', path), 'utf8');
const source = read('packages/tokens/src/theme.css');
// Default cards show unconditional declarations; the supported overlay fill is not another token.
const declarations = extractGroupedDeclarations(source)
  .filter(({ name }) => (name.startsWith('--color-') && name !== '--color-*') || /^--logo-red(?:-shade)?$/.test(name))
  .map(({ name, value }) => [name, value]);

afterEach(() => vi.restoreAllMocks());

it('integrates every source color once, rather than a curated MDX subset', () => {
  const mdx = read('docs/storybook/color.mdx');
  expect(mdx, 'Color MDX must import the canonical theme as raw source for the complete inventory').toMatch(
    /import tokenSource from ['"]\.\.\/\.\.\/packages\/tokens\/src\/theme\.css\?raw['"]/
  );
  expect(mdx).toMatch(/import \{ ColorInventory \} from ['"]\.\.\/\.\.\/\.storybook\/color-inventory['"]/);
  expect(mdx).toContain('<ColorInventory source={tokenSource} register={register} />');
  expect(mdx).not.toContain('data-color=');
  const { container } = render(<ColorInventory source={source} />);
  const names = [...container.querySelectorAll('[data-token]')].map((card) => card.getAttribute('data-token'));
  // #219 option A adds --color-status-danger-bg, derived from the existing status-danger primitive.
  // #425 adds 11 color aliases (82 + 11 = 93); #726 adds the red-250 primitive.
  expect(names).toHaveLength(94);
  expect(new Set(names).size).toBe(names.length);
  expect(names.sort()).toEqual(declarations.map(([name]) => name).sort());
  expect(container.querySelectorAll('[data-token] .eg-docs-swatch')).toHaveLength(names.length * 2);
  const overlay = '--color-surface-overlay';
  const defaults = parseColorTokens(source);
  expect(defaults.map(({ name, declaration }) => [name, declaration])).toEqual(declarations);
  expect(defaults.filter(({ name }) => name === overlay)).toEqual([
    { name: overlay, declaration: 'var(--color-surface-2)', canonical: '#232428' }
  ]);
  // #780: the Pulso card describes the supported canvas mix, not the level-2 fill or solid fallback.
  expect(parseColorTokens(source, 'pulso').filter(({ name }) => name === overlay)).toEqual([
    {
      name: overlay,
      declaration: 'color-mix(in srgb, var(--color-bg-canvas) 93%, transparent)',
      canonical: 'color-mix(in srgb, #000000 93%, transparent)'
    }
  ]);
});

it('preserves literals and references while resolving forward aliases and logo colors', () => {
  const fixture = `@theme static {
    --color-*: initial;
    /* --color-not-a-token: #FF0036; */
    --color-status-danger: var(--color-fg-brand-raised);
    --color-fg-brand-raised: var(--color-primitive-red-300);
    --color-bg-deep: var(--logo-red-shade);
    --color-primitive-red-300: #FF6680;
    --color-alpha-red-12: rgba(255, 0, 54, 0.12);
    --space-1: 4px;
  }
  :root { --logo-red: #E91B35; --logo-red-shade: #800C1D; }`;
  expect(parseColorTokens(fixture).map(({ name, declaration, canonical }) => [name, declaration, canonical])).toEqual([
    ['--color-status-danger', 'var(--color-fg-brand-raised)', '#FF6680'],
    ['--color-fg-brand-raised', 'var(--color-primitive-red-300)', '#FF6680'],
    ['--color-bg-deep', 'var(--logo-red-shade)', '#800C1D'],
    ['--color-primitive-red-300', '#FF6680', '#FF6680'],
    ['--color-alpha-red-12', 'rgba(255, 0, 54, 0.12)', 'rgba(255, 0, 54, 0.12)'],
    ['--logo-red', '#E91B35', '#E91B35'],
    ['--logo-red-shade', '#800C1D', '#800C1D']
  ]);
});

it('keeps default color cards scoped to Grafito despite authored Pulso overrides', () => {
  const fixture = `:root { --color-a: #141518; --color-b: var(--color-a); }
    :root[data-eg-register="pulso"] { --color-a: #000000; --color-scoped: var(--color-b); }`;
  expect(parseColorTokens(fixture).map(({ name, canonical }) => [name, canonical])).toEqual([
    ['--color-a', '#141518'],
    ['--color-b', '#141518']
  ]);
  expect(parseColorTokens(fixture, 'pulso').map(({ name, canonical }) => [name, canonical])).toEqual([
    ['--color-a', '#000000'],
    ['--color-b', '#000000'],
    ['--color-scoped', '#000000']
  ]);
  const { container } = render(<ColorInventory source={fixture} register='pulso' />);
  expect(container.querySelector('[data-token="--color-a"]')).toHaveTextContent('Grafito default: #141518');
  expect(container.querySelector('[data-token="--color-scoped"]')).toHaveTextContent('Grafito default: No default');
});

it('rejects missing references and cycles explicitly instead of inventing canonical colors', () => {
  expect(() => parseColorTokens('--color-bg-deep: var(--logo-red-shade);')).toThrow(
    'Missing color reference: --logo-red-shade'
  );
  expect(() => parseColorTokens('--color-a: var(--color-b); --color-b: var(--color-a);')).toThrow(
    'Circular color reference: --color-a → --color-b → --color-a'
  );
});

it('emits one card per name when a declaration is repeated', () => {
  expect(parseColorTokens('--color-primitive-red-300: #FF6680; --color-primitive-red-300: #FF0036;')).toEqual([
    expect.objectContaining({ name: '--color-primitive-red-300', declaration: '#FF0036', canonical: '#FF0036' })
  ]);
});

it('shows seven distinct brand red primitives and all seven navigable inventory groups', () => {
  const { container, getAllByRole } = render(<ColorInventory source={source} />);
  expect(getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual([
    'Brand reds',
    'Graphite',
    'Neutrals',
    'Alpha colors',
    'Semantic roles',
    'Ambient colors',
    'Logo colors'
  ]);
  const reds = [...container.querySelectorAll('[data-token^="--color-primitive-red-"]')];
  expect(reds).toHaveLength(7);
  expect(
    new Set(reds.map((card) => card.querySelector<HTMLElement>('[data-view="original"]')?.style.backgroundColor)).size
  ).toBe(7);
  expect(container.querySelector('[data-token="--color-primitive-red-250"]')).toHaveTextContent('#FF7A93');
  for (const card of reds) {
    expect(within(card as HTMLElement).getByText('Original token')).toBeInTheDocument();
    expect(within(card as HTMLElement).getByText('Storybook preview')).toBeInTheDocument();
  }
});

it('reads effective preview paint, shows no substituted aliases, and never overrides token variables', () => {
  // JSDOM is not the browser acceptance gate: simulate computed CSS, not an override in the renderer.
  const tokens = parseColorTokens(source);
  // Issue #219: the Storybook red-300 → red-neon alias is gone, so every red previews with its
  // published value and no card may disclose a substitution. Owner decision (visual review):
  // brand text on raised surfaces is neon; errors keep red-300.
  const formerAliases: [string, string][] = [
    ['--color-primitive-red-300', '#FF6680'],
    ['--color-status-danger', '#FF6680'],
    ['--color-fg-brand-raised', '#FF0036']
  ];
  const nativeComputedStyle = window.getComputedStyle.bind(window);
  vi.spyOn(window, 'getComputedStyle').mockImplementation((element) => {
    const name = element.closest('[data-token]')?.getAttribute('data-token');
    // JSDOM's cssstyle cannot resolve color-mix() painted swatches, so the derived
    // --color-status-danger-bg figures are compared from their canonical declaration;
    // substitution stays guarded by the literal tokens and the published var() preview.
    const canonical = tokens.find((token) => token.name === name)?.canonical ?? '';
    const derivedMix = element.getAttribute('data-view') === 'original' && canonical.includes('color-mix');
    if (name && (element.getAttribute('data-view') === 'preview' || derivedMix)) {
      const style = document.createElement('span').style;
      style.backgroundColor = canonical;
      return style;
    }
    return nativeComputedStyle(element);
  });
  const rootStyle = document.documentElement.getAttribute('style');
  const { container } = render(<ColorInventory source={source} />);
  expect(document.documentElement.getAttribute('style')).toBe(rootStyle);
  expect(container.querySelectorAll('[data-different="true"]')).toHaveLength(0);
  expect(container.querySelectorAll('[data-different="false"]')).toHaveLength(94);
  for (const [name, value] of formerAliases) {
    const card = container.querySelector(`[data-token="${name}"]`) as HTMLElement;
    const figures = within(card).getAllByRole('figure');
    expect(figures[0]).toHaveTextContent(`Original token${value}`);
    expect(figures[1]).toHaveTextContent(`Storybook preview${value}`);
    expect(within(card).queryByText('Differs from original')).not.toBeInTheDocument();
    expect(card.querySelector<HTMLElement>('[data-view="preview"]')?.style.backgroundColor).toBe(`var(${name})`);
  }
  expect(container.querySelector('[data-token="--color-bg-deep"]')).toHaveTextContent('#800C1D');
  expect(container.querySelector('[data-token="--color-fg-brand-raised"]')).toHaveTextContent(
    'var(--color-primitive-red-neon)'
  );
  const alpha = container.querySelector('[data-token="--color-alpha-red-12"]') as HTMLElement;
  expect(within(alpha).getAllByRole('figure')[1]).toHaveTextContent('rgba(255, 0, 54, 0.12)');
});
