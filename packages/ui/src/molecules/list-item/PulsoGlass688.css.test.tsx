import { resolve } from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import { render, screen, within } from '@testing-library/react';
import { build } from 'vite';
import { beforeAll, describe, expect, it } from 'vitest';
import { BlogGridRow, Chip, LanguageSwitcher, ListItem, Surface } from '../../index';

const pulso = ':root[data-eg-register=pulso]';
const editorial = `${pulso} &.eg-list-item[data-variant=editorial][data-state=default]`;
const bound = ':is([data-eg-pulso-glass=bounded],[data-eg-pulso-glass=bounded] *)';
const switcher = `${pulso} &`;
const localeLink = `${pulso} .eg-language-switcher &`;
const current = `${localeLink}[aria-current=true]`;
// #698 S1: glass applies by default inside the support gate (no preference wrapper). Reduced transparency
// restores the opaque value on the same selector; forced colors restore system paint, alone or with it.
const supports = '[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:';
const reducedMedia = '[@media(prefers-reduced-transparency:reduce)]:';
const gate = {
  base: '',
  glass: supports,
  reduced: `${reducedMedia}${supports}`,
  either: `[@media(prefers-reduced-transparency:reduce),(forced-colors:active)]:${supports}`,
  systemGlass: `forced-colors:${supports}`,
  systemBoth: `forced-colors:${reducedMedia}${supports}`,
  normal: '[@media_(not_(forced-colors:active))]:',
  system: 'forced-colors:'
};
const supportGuard = '@supports((backdrop-filter:blur(0px))or(-webkit-backdrop-filter:blur(0px)))';
const guardsFor: Record<keyof typeof gate, string[]> = {
  base: [],
  glass: [supportGuard],
  reduced: ['@media(prefers-reduced-transparency:reduce)', supportGuard],
  either: ['@media(prefers-reduced-transparency:reduce),(forced-colors:active)', supportGuard],
  systemGlass: ['@media(forced-colors:active)', supportGuard],
  systemBoth: ['@media(forced-colors:active)', '@media(prefers-reduced-transparency:reduce)', supportGuard],
  normal: ['@media(not(forced-colors:active))'],
  system: ['@media(forced-colors:active)']
};
let css: string;

beforeAll(async () => {
  const result = await build({
    configFile: false,
    envDir: false,
    plugins: [tailwindcss({ optimize: false })],
    logLevel: 'warn',
    build: {
      write: false,
      minify: false,
      cssMinify: false,
      rolldownOptions: { input: resolve('packages/ui/src/styles/compiled.css') }
    }
  });
  const assets = (Array.isArray(result) ? result : [result]).flatMap((output) =>
    'output' in output ? output.output : []
  );
  const stylesheet = assets.find((asset) => asset.type === 'asset' && asset.fileName.endsWith('.css'));
  if (stylesheet?.type !== 'asset') {
    throw new Error('Production UI CSS did not emit a stylesheet');
  }
  css = stylesheet.source.toString();
}, 30_000);

function closingBrace(opening: number) {
  let depth = 1;
  let end = opening;
  while (depth > 0 && ++end < css.length) {
    if (css[end] === '{') {
      depth += 1;
    } else if (css[end] === '}') {
      depth -= 1;
    }
  }
  return end;
}

// Check the public DOM and the actual production scan, not utilities supplied to the compiler by the test.
function expectPaint(
  element: HTMLElement,
  scope: string,
  utility: string,
  declaration: RegExp,
  condition: keyof typeof gate = 'base'
) {
  const candidate = `${gate[condition]}[${scope.replaceAll(' ', '_')}]:${utility}`;
  expect(element, candidate).toHaveClass(candidate);
  const escaped = `.${candidate.replace(/[^\w-]/g, '\\$&')}`;
  const match = css.indexOf(escaped);
  expect(match, `Missing compiled production rule ${candidate}`).toBeGreaterThanOrEqual(0);
  const start = css.lastIndexOf('\n', match) + 1;
  const opening = css.indexOf('{', match);
  const selector = css.slice(start, opening).trim().replace(escaped, '&').replaceAll('"', '').replaceAll(', ', ',');
  expect(selector).toBe(scope);
  expect(css.slice(opening + 1, closingBrace(opening))).toMatch(declaration);
  const guards = [...css.slice(0, start).matchAll(/^[\t ]*(@(?:media|supports)[^{}]+)\{/gm)]
    .filter((rule) => closingBrace(rule.index + rule[0].length - 1) > opening)
    .map((rule) => rule[1]?.replace(/\s/g, ''));
  expect(guards).toEqual(guardsFor[condition]);
}

const solid = /background-color:\s*var\(--color-primitive-neutral-950[,)]/;
const subtle = /border-color:\s*var\(--color-border-subtle[,)]/;
const noShadow = /--tw-shadow:\s*0 0 #0000/;
const chipFill = /background-color:\s*var\(--color-bg-pulso-chip[,)]/;
const redFill = /background-color:\s*var\(--color-alpha-red-12[,)]/;
const pair = [
  { href: '#english', label: 'English', lang: 'en', 'aria-current': 'true' },
  { href: '#french', label: 'French', lang: 'en', hrefLang: 'fr' }
] as const;

function renderPair() {
  render(<LanguageSwitcher label='Locale choices' items={pair} />);
  const group = screen.getByRole('group', { name: 'Locale choices' });
  return {
    group,
    active: within(group).getByRole('link', { name: 'English' }),
    other: within(group).getByRole('link', { name: 'French' })
  };
}

describe('#688 production Pulso paint', () => {
  it('S1: emits bounded editorial glass and a .22 hover rim on the linked row, including in BlogGrid', () => {
    render(
      <>
        <ListItem variant='editorial'>Static note</ListItem>
        <ul>
          <BlogGridRow>
            <ListItem asChild={true} variant='editorial'>
              <a href='#article'>Read article</a>
            </ListItem>
          </BlogGridRow>
        </ul>
      </>
    );
    const link = screen.getByRole('link', { name: 'Read article' });
    const staticRow = screen.getByText('Static note');
    expect(screen.getByRole('listitem').firstElementChild).toBe(link);
    expect(link).toHaveAttribute('href', '#article');
    expect(staticRow).not.toHaveAttribute('tabindex');
    for (const row of [link, staticRow]) {
      expectPaint(
        row,
        `${editorial}${bound}`,
        'bg-[color:var(--color-surface-pulso-row)]',
        /background-color:\s*var\(--color-surface-pulso-row\)/,
        'glass'
      );
      for (const property of ['backdrop-filter', '-webkit-backdrop-filter']) {
        expectPaint(
          row,
          `${editorial}${bound}`,
          `[${property}:blur(var(--blur-glass))]`,
          new RegExp(`^\\s*${property}: blur\\(var\\(--blur-glass\\)\\)`, 'm'),
          'glass'
        );
        expectPaint(
          row,
          `${editorial}${bound}`,
          `[${property}:none]`,
          new RegExp(`^\\s*${property}: none`, 'm'),
          'either'
        );
      }
      // Reduced transparency restores the opaque fill; forced colors, alone or with it, restore system paint.
      expectPaint(row, `${editorial}${bound}`, 'bg-primitive-neutral-950', solid, 'reduced');
      expectPaint(row, `${editorial}${bound}`, 'bg-[color:Canvas]', /background-color:\s*Canvas/i, 'systemGlass');
      expectPaint(row, `${editorial}${bound}`, 'bg-[color:Canvas]', /background-color:\s*Canvas/i, 'systemBoth');
    }
    expectPaint(
      link,
      `${editorial}:is(a):hover`,
      'border-alpha-red-22',
      /border-color:\s*var\(--color-alpha-red-22[,)]/
    );
    expectPaint(
      link,
      `${editorial}${bound}:is(a):hover`,
      'bg-[color:var(--color-surface-pulso-row-hover)]',
      /background-color:\s*var\(--color-surface-pulso-row-hover\)/,
      'glass'
    );
    const hover = `${editorial}${bound}:is(a):hover`;
    expectPaint(link, hover, 'bg-primitive-neutral-950', solid, 'reduced');
    expectPaint(link, hover, 'bg-[color:Canvas]', /background-color:\s*Canvas/i, 'systemGlass');
    expectPaint(link, hover, 'bg-[color:Canvas]', /background-color:\s*Canvas/i, 'systemBoth');
  });

  it('S6: uses opaque, no-filter editorial fallback and independent system focus', () => {
    render(
      <ListItem asChild={true} variant='editorial'>
        <a href='#note'>Read note</a>
      </ListItem>
    );
    const link = screen.getByRole('link', { name: 'Read note' });
    expectPaint(link, editorial, 'bg-primitive-neutral-950', solid);
    expectPaint(link, editorial, 'bg-none', /background-image:\s*none/);
    expectPaint(link, editorial, 'border-border-subtle', subtle);
    expectPaint(link, editorial, 'shadow-none', noShadow);
    expectPaint(link, editorial, 'backdrop-filter-none', /backdrop-filter:\s*none/);
    expectPaint(link, editorial, '[-webkit-backdrop-filter:none]', /-webkit-backdrop-filter:\s*none/);
    expectPaint(link, editorial, 'bg-[color:Canvas]', /background-color:\s*Canvas/i, 'system');
    expectPaint(link, `${editorial}:is(a)`, 'text-[color:LinkText]', /color:\s*LinkText/i, 'system');
    expectPaint(link, `${editorial}:is(a):hover`, 'border-[color:CanvasText]', /border-color:\s*CanvasText/i, 'system');
    const focus = `${editorial}:is(a):focus-visible`;
    expectPaint(link, focus, 'shadow-[var(--shadow-focus)]', /var\(--shadow-focus\)/, 'normal');
    expectPaint(link, focus, 'outline-solid', /outline-style:\s*solid/, 'system');
    expectPaint(link, focus, 'outline-[color:Highlight]', /outline-color:\s*Highlight/i, 'system');
  });

  it('S5: replaces the warm well and current gradient with the qualified chip group tint, the red .12 current fill and subtle rims', () => {
    const { group, active, other } = renderPair();
    expect(active).toHaveAttribute('aria-current', 'true');
    expect(other).not.toHaveAttribute('aria-current');
    expect(active.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expectPaint(group, `${switcher}${bound}`, 'bg-[color:var(--color-bg-pulso-chip)]', chipFill, 'glass');
    // #698 S5: the current language reads as the Pulso secondary style, so its fill is red .12, not the chip tint.
    expectPaint(active, `${current}${bound}`, 'bg-alpha-red-12', redFill, 'glass');
    expect(active.className).not.toContain('--color-bg-pulso-chip');
    // Reduced transparency restores the opaque fill; forced colors, alone or with it, restore system paint.
    for (const [element, scope] of [
      [group, `${switcher}${bound}`],
      [active, `${current}${bound}`]
    ] as const) {
      expectPaint(element, scope, 'bg-primitive-neutral-950', solid, 'reduced');
      expectPaint(element, scope, 'bg-[color:Canvas]', /background-color:\s*Canvas/i, 'systemGlass');
      expectPaint(element, scope, 'bg-[color:Canvas]', /background-color:\s*Canvas/i, 'systemBoth');
    }
    expectPaint(group, switcher, 'border-border-subtle', subtle);
    expectPaint(active, localeLink, 'border-border-subtle', subtle);
    for (const link of [active, other]) {
      expectPaint(link, localeLink, 'bg-transparent', /background-color:\s*transparent/);
      expectPaint(link, localeLink, 'bg-none', /background-image:\s*none/);
      expectPaint(link, localeLink, 'shadow-none', noShadow);
    }
  });

  it('S6: uses opaque or system switcher paint without taking over link focus', () => {
    const { group, active } = renderPair();
    expectPaint(group, switcher, 'bg-primitive-neutral-950', solid);
    expectPaint(group, switcher, 'shadow-none', noShadow);
    expectPaint(active, current, 'bg-primitive-neutral-950', solid);
    expectPaint(group, switcher, 'bg-[color:Canvas]', /background-color:\s*Canvas/i, 'system');
    expectPaint(active, current, 'bg-[color:Canvas]', /background-color:\s*Canvas/i, 'system');
    expectPaint(active, localeLink, 'text-[color:LinkText]', /color:\s*LinkText/i, 'system');
    expectPaint(active, localeLink, 'border-[color:CanvasText]', /border-color:\s*CanvasText/i, 'system');
    expectPaint(
      active,
      `${localeLink}:focus-visible`,
      'shadow-[var(--shadow-focus)]',
      /var\(--shadow-focus\)/,
      'normal'
    );
    expect(active).toHaveClass('forced-colors:focus-visible:outline-[color:Highlight]');
    expect(within(active).getByText('English')).toHaveClass(
      'forced-colors:group-focus-visible/language-link:underline'
    );
  });

  it('S6: retains tonal utilities and leaves generic Surface, standalone Chip and divided rows outside the recipes', () => {
    const { group, active } = renderPair();
    render(
      <>
        <Surface>Ordinary surface</Surface>
        <Chip mode='link' href='#topics' aria-current='true'>
          Topics
        </Chip>
        <ListItem variant='editorial-divided'>Divided row</ListItem>
        <ListItem>Ordinary card</ListItem>
        <ListItem variant='editorial' status='new'>
          New note
        </ListItem>
      </>
    );
    expect(group).toHaveClass('bg-surface-0', 'shadow-[var(--shadow-well)]');
    expect(active).toHaveClass('aria-[current=true]:[background:var(--gradient-chip-active),var(--color-surface-1)]');
    expect(screen.getByText('Ordinary surface')).toHaveClass('bg-surface-1');
    expect(screen.getByRole('link', { name: 'Topics' })).toHaveClass('aria-[current=true]:border-state-selected');
    expect(screen.getByText('Divided row')).toHaveClass(
      'data-[variant=editorial-divided]:data-[state=default]:bg-transparent'
    );
    expect(screen.getByText('Ordinary card')).toHaveClass('bg-surface-1');
    expect(screen.getByText('New note')).toHaveAttribute('data-state', 'new');
    expect(screen.getByText('New note')).toHaveClass('data-[state=new]:bg-[image:var(--gradient-post-new)]');
    for (const element of [
      screen.getByText('Ordinary surface'),
      screen.getByRole('link', { name: 'Topics' }),
      screen.getByText('Divided row'),
      screen.getByText('Ordinary card')
    ]) {
      expect(element.className).not.toContain('data-eg-register=pulso');
    }
  });
});
