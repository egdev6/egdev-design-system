import { resolve } from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import { render, screen, within } from '@testing-library/react';
import { build } from 'vite';
import { beforeAll, describe, expect, it } from 'vitest';
import { LanguageSwitcher } from '../../index';

// #698 S5: under Pulso the current link reads as the secondary style (red .12 fill, red .45 border, white text);
// the group and the other option keep the chip finish. Each check reads the public DOM and the production scan.
const pulso = ':root[data-eg-register=pulso]';
const switcher = `${pulso} &`;
const localeLink = `${pulso} .eg-language-switcher &`;
const current = `${localeLink}[aria-current=true]`;
const bound = ':is([data-eg-pulso-glass=bounded],[data-eg-pulso-glass=bounded] *)';
const supports = '[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:';
const supportGuard = '@supports((backdrop-filter:blur(0px))or(-webkit-backdrop-filter:blur(0px)))';
const forcedGuard = '@media(forced-colors:active)';
const solid = /background-color:\s*var\(--color-primitive-neutral-950[,)]/;
const subtle = /border-color:\s*var\(--color-border-subtle[,)]/;
const chipFill = /background-color:\s*var\(--color-bg-pulso-chip[,)]/;
const redFill = /background-color:\s*var\(--color-alpha-red-12[,)]/;
const brandBorder = /border-color:\s*var\(--color-border-brand[,)]/;
const pair = [
  { href: '#english', label: 'English', lang: 'en', 'aria-current': 'true' },
  { href: '#french', label: 'French', lang: 'en', hrefLang: 'fr' }
] as const;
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
      rolldownOptions: { input: resolve(import.meta.dirname, '../../styles/compiled.css') }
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
  let cursor = opening + 1;
  for (; depth > 0 && cursor < css.length; cursor++) {
    depth += css[cursor] === '{' ? 1 : css[cursor] === '}' ? -1 : 0;
  }
  return cursor - 1;
}

type Options = { prefix?: string; guards?: string[]; variant?: string };

// The utility must be on the public element and emitted by the production scan, on the expected selector.
function paint(element: HTMLElement, scope: string, utility: string, declaration: RegExp, options: Options = {}) {
  const { prefix = '', guards = [], variant = `[${scope.replaceAll(' ', '_')}]:` } = options;
  const candidate = `${prefix}${variant}${utility}`;
  expect(element, candidate).toHaveClass(candidate);
  const escaped = `.${candidate.replace(/[^\w-]/g, '\\$&')}`;
  const offset = css.indexOf(escaped);
  expect(offset, `Missing compiled production rule ${candidate}`).toBeGreaterThanOrEqual(0);
  const start = css.lastIndexOf('\n', offset) + 1;
  const opening = css.indexOf('{', offset);
  const selector = css.slice(start, opening).trim().replace(escaped, '&').replaceAll('"', '').replaceAll(', ', ',');
  expect(selector).toBe(scope);
  const declarations = css.slice(opening + 1, closingBrace(opening));
  expect(declarations).toMatch(declaration);
  const emittedGuards = [...css.slice(0, start).matchAll(/^[\t ]*(@(?:media|supports)[^{}]+)\{/gm)]
    .filter((rule) => closingBrace(rule.index + rule[0].length - 1) > opening)
    .map((rule) => rule[1]?.replace(/\s/g, ''));
  expect(emittedGuards).toEqual(guards);
  return { offset, selector };
}

function renderPair(props: { hideLabel?: boolean } = {}) {
  render(<LanguageSwitcher label='Locale choices' items={pair} {...props} />);
  const group = screen.getByRole('group', { name: 'Locale choices' });
  return {
    group,
    active: within(group).getByRole('link', { name: 'English' }),
    other: within(group).getByRole('link', { name: 'French' })
  };
}

describe('LanguageSwitcher current link as the Pulso secondary style (#698 S5)', () => {
  it('LS2-03 paints the current link with the red .12 fill, the red .45 border and white text', () => {
    const { active } = renderPair();
    expect(active).toHaveAttribute('aria-current', 'true');
    paint(active, current, 'border-border-brand', brandBorder);
    paint(active, `${current}${bound}`, 'bg-alpha-red-12', redFill, { prefix: supports, guards: [supportGuard] });
    // The chip tint no longer paints the current link in a certified host.
    expect(active).not.toHaveClass(
      `${supports}[${`${current}${bound}`.replaceAll(' ', '_')}]:bg-[color:var(--color-bg-pulso-chip)]`
    );
    // White text comes from Chip's current recipe; Pulso adds no ink override outside forced colors.
    expect(active).toHaveClass('aria-[current=true]:text-fg-default');
    const inkOverrides = [...active.classList].filter(
      (utility) => utility.includes('data-eg-register=pulso') && /:text-/.test(utility) && !utility.startsWith('forced')
    );
    expect(inkOverrides).toEqual([]);
    // The check still supplements the paint, and no new utility escapes the Pulso register.
    expect(active.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    for (const utility of [...active.classList].filter((name) => /border-border-brand|bg-alpha-red-12/.test(name))) {
      expect(utility, utility).toContain(pulso);
    }
  });

  it('LS2-03 keeps the opaque fill for the current link outside a certified host', () => {
    const { active } = renderPair();
    paint(active, current, 'bg-primitive-neutral-950', solid);
  });

  it('LS2-03 keeps the chip finish on the group and the other option, and the red rules select only the current link', () => {
    const { group, active, other } = renderPair();
    expect(other).not.toHaveAttribute('aria-current');
    paint(group, `${switcher}${bound}`, 'bg-[color:var(--color-bg-pulso-chip)]', chipFill, {
      prefix: supports,
      guards: [supportGuard]
    });
    paint(group, switcher, 'border-border-subtle', subtle);
    paint(other, localeLink, 'border-border-subtle', subtle);
    paint(other, localeLink, 'bg-transparent', /background-color:\s*transparent/);
    expect(other).toHaveClass(
      `[${localeLink.replaceAll(' ', '_')}:not([aria-current=true])]:hover:border-border-hairline-strong`
    );
    // Both links share one class string, so the native current marker in the emitted selector is what scopes them.
    const brand = paint(active, current, 'border-border-brand', brandBorder);
    const fill = paint(active, `${current}${bound}`, 'bg-alpha-red-12', redFill, {
      prefix: supports,
      guards: [supportGuard]
    });
    for (const { selector } of [brand, fill]) {
      expect(selector).toContain('[aria-current=true]');
      expect(selector).not.toContain(':not(');
    }
  });

  it('LS2-04 keeps system paint for the current link border in forced colors', () => {
    const { active } = renderPair();
    const brand = paint(active, current, 'border-border-brand', brandBorder);
    const system = paint(active, current, 'border-[color:CanvasText]', /border-color:\s*CanvasText/i, {
      prefix: 'forced-colors:',
      guards: [forcedGuard]
    });
    // Same selector, emitted later: the system value wins the tie.
    expect(system.selector).toBe(brand.selector);
    expect(system.offset).toBeGreaterThan(brand.offset);
  });
});

describe('LanguageSwitcher flags-only paint and layout (#729)', () => {
  it('LS3-03 emits the hidden text and keeps centered links with minimum touch dimensions', () => {
    const { active, other } = renderPair({ hideLabel: true });
    const base = { variant: '' };
    for (const [link, name] of [
      [active, 'English'],
      [other, 'French']
    ] as const) {
      paint(within(link).getByText(name), '&', 'sr-only', /position:\s*absolute;[^}]*clip-path:\s*inset\(50%\)/, base);
      paint(link, '&', 'justify-center', /justify-content:\s*center/, base);
      paint(link, '&', 'min-w-14', /min-width:\s*var\(--space-14[,)]/, base);
      paint(link, '&', 'min-h-14', /min-height:\s*var\(--space-14[,)]/, {
        ...base,
        prefix: 'pointer-coarse:',
        guards: ['@media(pointer:coarse)']
      });
    }
  });

  it('LS3-03 retains native current paint in both registers, including the forced-colors outline', () => {
    const { active, other } = renderPair({ hideLabel: true });
    expect(active).toHaveAttribute('aria-current', 'true');
    expect(other).not.toHaveAttribute('aria-current');
    const nativeCurrent = '&[aria-current=true]';
    const grafito = { variant: 'aria-[current=true]:' };
    paint(active, nativeCurrent, 'border-state-selected', /border-color:\s*var\(--color-state-selected[,)]/, grafito);
    paint(
      active,
      nativeCurrent,
      '[background:var(--gradient-chip-active),var(--color-surface-1)]',
      /background:\s*var\(--gradient-chip-active\),\s*var\(--color-surface-1\)/,
      grafito
    );
    paint(active, nativeCurrent, 'outline-[color:Highlight]', /outline-color:\s*Highlight/i, {
      ...grafito,
      prefix: 'forced-colors:',
      guards: [forcedGuard]
    });
    paint(active, current, 'border-border-brand', brandBorder);
    paint(active, current, 'bg-primitive-neutral-950', solid);
    paint(active, `${current}${bound}`, 'bg-alpha-red-12', redFill, { prefix: supports, guards: [supportGuard] });
  });
});
