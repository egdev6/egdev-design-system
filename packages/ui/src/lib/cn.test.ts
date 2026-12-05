// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { extractGroupedDeclarations, PULSO_SELECTOR, toDeclarationMap } from '../../../tokens/scripts/token-css.mjs';
import { cn } from './cn';

const theme = readFileSync(new URL('../../../tokens/src/theme.css', import.meta.url), 'utf8');
// Tailwind's --text-shadow-* namespace and the double-hyphen companions are not font sizes.
const sizeNames = (names: Iterable<string>) =>
  [...names].flatMap((name) => /^--text-(?!shadow-)([a-z0-9]+(?:-[a-z0-9]+)*)$/.exec(name)?.slice(1) ?? []);
const themeNames = extractGroupedDeclarations(theme).map(({ name }) => name);
const typographySizes = sizeNames(themeNames);
const source = readFileSync(new URL('./cn.ts', import.meta.url), 'utf8');

describe('cn', () => {
  it('resolves conflicting Tailwind utilities in favor of the caller', () => {
    expect(cn('w-full px-4', 'w-auto px-6')).toBe('w-auto px-6');
  });

  it('preserves public EGDEV classes and conditional inputs', () => {
    expect(cn('eg-surface', { 'eg-surface--well': true }, false, undefined)).toBe('eg-surface eg-surface--well');
  });

  it('keeps responsive utilities distinct from base utilities', () => {
    expect(cn('w-full md:w-auto', 'w-1/2')).toBe('md:w-auto w-1/2');
  });
});

describe('cn token stacking layer merging', () => {
  it('registers exactly the layer names from theme.css and treats each as a z-index utility', () => {
    const layers = themeNames.flatMap((name) => /^--z-index-([a-z-]+)$/.exec(name)?.slice(1) ?? []);
    const declaration = source.match(/const tokenStackingLayers = \[([\s\S]*?)\];/);
    const registered = [...(declaration?.[1] ?? '').matchAll(/'([^']+)'/g)].map((match) => match[1]);
    expect(registered).toEqual(layers);
    expect(layers.length).toBeGreaterThan(0);
    for (const layer of layers) {
      expect(cn(`z-${layer}`, 'z-auto')).toBe('z-auto');
    }
  });

  it('resolves layer, numeric and same-variant conflicts in favor of the caller', () => {
    expect(cn('z-fixed', 'z-modal')).toBe('z-modal');
    expect(cn('z-fixed', 'z-50')).toBe('z-50');
    expect(cn('z-10', 'z-raised')).toBe('z-raised');
    expect(cn('z-fixed focus-within:z-skip-link', 'focus-within:z-modal')).toBe('z-fixed focus-within:z-modal');
  });

  it('preserves numeric, negative and arbitrary z-index merging', () => {
    expect(cn('z-10 md:-z-10', 'z-[3]')).toBe('md:-z-10 z-[3]');
  });
});

describe('cn token typography merging', () => {
  it('registers exactly the token typography sizes, excluding companion properties', () => {
    const declaration = source.match(/const tokenTypographySizes = \[([\s\S]*?)\];/);
    expect(declaration, 'Keep the registered typography scale explicit and auditable').not.toBeNull();
    const registered = [...(declaration?.[1] ?? '').matchAll(/'([^']+)'/g)].map((match) => match[1]);
    expect(typographySizes.length).toBeGreaterThan(0);
    expect(registered).toEqual(typographySizes);
    expect(new Set(registered).size).toBe(registered.length);
    const pulso = toDeclarationMap(theme, { selector: PULSO_SELECTOR });
    // These local sizes are used through length-qualified nav and dock utilities, not public `text-*` aliases.
    expect(sizeNames(pulso.keys())).toEqual([...registered, 'pulso-nav-link', 'pulso-dock-number', 'pulso-dock-name']);
    expect(pulso.get('--text-pulso-nav-link')).toBe('15px');
    expect(pulso.get('--text-pulso-dock-number')).toBe('18px');
    expect(pulso.get('--text-pulso-dock-name')).toBe('19px');
  });

  it('keeps each typography size alongside foreground color and a token-backed weight', () => {
    const weight = 'font-[var(--text-body-default--font-weight)]';
    for (const size of typographySizes) {
      for (const color of ['text-fg-default', 'text-fg-secondary', 'text-fg-muted']) {
        expect(cn('eg-label', 'font-sans', `text-${size}`, color, weight).split(' ')).toEqual([
          'eg-label',
          'font-sans',
          `text-${size}`,
          color,
          weight
        ]);
      }
    }
  });

  it.each(['nav-row', 'nav-group'])('treats text-%s as a size alongside color and weight', (name) => {
    const size = `text-${name}`;
    const other = name === 'nav-row' ? 'text-nav-group' : 'text-nav-row';
    const weight = 'font-[var(--text-body-muted--font-weight)]';
    expect(cn('eg-nav-list', 'font-sans', size, 'text-fg-muted', weight, 'text-fg-default')).toBe(
      `eg-nav-list font-sans ${size} ${weight} text-fg-default`
    );
    expect(cn('text-fg-secondary', size)).toBe(`text-fg-secondary ${size}`);
    expect(cn(size, 'text-label-default')).toBe('text-label-default');
    expect(cn('text-label-default', size)).toBe(size);
    expect(cn(size, 'text-sm')).toBe('text-sm');
    expect(cn('text-sm', size)).toBe(size);
    expect(cn(size, other)).toBe(other);
    expect(cn(size, `md:${size}`, 'md:text-label-default')).toBe(`${size} md:text-label-default`);
  });

  it('treats the navigation count as a size alongside muted color and the reused weight', () => {
    const weight = 'font-[var(--text-label-default--font-weight)]';
    expect(cn('eg-nav-list', 'text-nav-count', 'text-fg-muted', weight)).toBe(
      `eg-nav-list text-nav-count text-fg-muted ${weight}`
    );
    expect(cn('text-nav-count', 'text-nav-row')).toBe('text-nav-row');
    expect(cn('text-nav-row', 'text-nav-count')).toBe('text-nav-count');
  });

  it('preserves existing size, color and weight conflicts with public markers', () => {
    expect(
      cn(
        'eg-label font-sans text-label-default text-fg-secondary font-[var(--text-body-default--font-weight)]',
        'text-body-default text-fg-muted font-[var(--text-body-muted--font-weight)]'
      )
    ).toBe('eg-label font-sans text-body-default text-fg-muted font-[var(--text-body-muted--font-weight)]');
  });

  it('still resolves typography, foreground-color and layout conflicts last', () => {
    for (const first of typographySizes) {
      for (const last of typographySizes) {
        expect(cn(`text-${first}`, `text-${last}`)).toBe(`text-${last}`);
      }
      expect(cn(`text-${first}`, 'text-sm')).toBe('text-sm');
      expect(cn('text-sm', `text-${first}`)).toBe(`text-${first}`);
      expect(cn(`text-${first}`, 'text-fg-secondary', 'text-fg-default')).toBe(`text-${first} text-fg-default`);
    }
    expect(cn('eg-label', 'mt-2', 'mt-4')).toBe('eg-label mt-4');
  });
});
