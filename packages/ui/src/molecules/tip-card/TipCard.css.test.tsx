import { resolve } from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import { render, screen, within } from '@testing-library/react';
import { build } from 'vite';
import { beforeAll, describe, expect, it } from 'vitest';
import { TipCard, type TipCardProps } from '../../index';

const pulso = ':root[data-eg-register=pulso]';
const gate = {
  base: '',
  // #698 S1: the scrim applies by default behind its color-mix support gate; no preference wrapper.
  scrim: '[@supports_(color:color-mix(in_srgb,currentColor,transparent))]:',
  // Reduced transparency and forced colors both restore the plain opaque caption.
  opaque:
    '[@media(prefers-reduced-transparency:reduce),(forced-colors:active)]:[@supports_(color:color-mix(in_srgb,currentColor,transparent))]:',
  system: 'forced-colors:'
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
  let cursor = opening + 1;
  for (; depth > 0 && cursor < css.length; cursor++) {
    depth += css[cursor] === '{' ? 1 : css[cursor] === '}' ? -1 : 0;
  }
  return cursor - 1;
}

function expectPaint(
  element: Element | null,
  utility: string,
  declaration: RegExp,
  condition: keyof typeof gate = 'base'
) {
  const candidate = `${gate[condition]}[${pulso}_&]:${utility}`;
  expect(element, candidate).toHaveClass(candidate);
  const escaped = `.${candidate.replace(/[^\w-]/g, '\\$&')}`;
  const offset = css.indexOf(escaped);
  expect(offset, `Missing production rule for ${candidate}`).toBeGreaterThanOrEqual(0);
  const start = css.lastIndexOf('\n', offset) + 1;
  const opening = css.indexOf('{', offset);
  const selector = css.slice(start, opening).trim().replace(escaped, '&').replaceAll('="pulso"', '=pulso');
  expect(selector).toBe(`${pulso} &${utility.startsWith('before:') ? '::before' : ''}`);
  const guards = [...css.slice(0, start).matchAll(/^[\t ]*@(?:media|supports)[^{}]+\{/gm)]
    .filter((rule) => closingBrace(rule.index + rule[0].length - 1) > opening)
    .map((rule) => rule[0].slice(0, -1).replace(/\s/g, '').toLowerCase());
  expect(guards.sort()).toEqual(
    condition === 'scrim'
      ? ['@supports(color:color-mix(insrgb,currentcolor,transparent))']
      : condition === 'opaque'
        ? [
            '@media(prefers-reduced-transparency:reduce),(forced-colors:active)',
            '@supports(color:color-mix(insrgb,currentcolor,transparent))'
          ]
        : condition === 'system'
          ? ['@media(forced-colors:active)']
          : []
  );
  expect(css.slice(opening + 1, closingBrace(opening))).toMatch(declaration);
}

const nearBlack = /background-color:\s*var\(--color-primitive-neutral-950[,)]/;
const noShadow = /--tw-shadow:\s*0 0 #0000/;
const content = { src: 'data:,', alt: 'Poster artwork', badge: 'Tip' } as const;

function overlay(title: string, src: string = content.src) {
  render(<TipCard {...content} title={title} variant='overlay' src={src} className='w-48' />);
  const article = screen.getByRole('article', { name: title });
  const heading = within(article).getByRole('heading', { name: title, level: 3 });
  const cover = within(article).getByRole('figure');
  return { article, heading, cover, stage: cover.parentElement, caption: heading.parentElement };
}

describe('TipCard production Pulso paint', () => {
  it('replaces only the overlay frame paint and keeps one rim and shadow (TC3-01)', () => {
    const { article, stage } = overlay('Short poster');
    expect(article).toHaveClass('eg-tip-card', 'bg-surface-1', 'border', 'border-solid', 'p-3', 'rounded-xl', 'w-48');
    expectPaint(article, 'bg-primitive-neutral-950', nearBlack);
    expectPaint(article, 'bg-none', /background-image:\s*none/);
    expectPaint(article, 'border-alpha-red-22', /border-color:\s*var\(--color-alpha-red-22[,)]/);
    expectPaint(article, 'shadow-[var(--shadow-pulso-tip-poster)]', /--tw-shadow:\s*var\(--shadow-pulso-tip-poster\)/);
    expect(stage).toHaveClass('bg-surface-0', 'shadow-[var(--shadow-well)]', 'isolate', 'overflow-hidden');
    expectPaint(stage, 'bg-primitive-neutral-950', nearBlack);
    expectPaint(stage, 'border-transparent', /border-color:\s*transparent/);
    expectPaint(stage, 'shadow-none', noShadow);
  });

  it('fades over the image but keeps full shade behind wrapped type and the solid category (TC3-02/03)', () => {
    const title = 'A long narrow poster title that must wrap without clipping or losing the category';
    const { article, heading, cover, stage, caption } = overlay(title, 'missing-poster.webp');
    expect(article).toHaveAttribute('aria-labelledby', heading.id);
    expect(article).not.toHaveAttribute('variant');
    expect(article.querySelector('a, button, [tabindex]')).toBeNull();
    expect([...(stage?.children ?? [])]).toEqual([cover, caption]);
    expect(cover).toHaveAttribute('data-ratio', String(2 / 3));
    expect(cover.querySelector('[data-radix-aspect-ratio-wrapper]')).toHaveStyle({ paddingBottom: '150%' });
    const image = within(cover).getByRole('img', { name: content.alt });
    expect(image).toHaveAttribute('src', 'missing-poster.webp');
    expect(image).toHaveClass('filter-none', 'object-cover');
    expect(heading).toHaveClass('wrap-anywhere');
    expect(caption).toHaveClass('relative', 'self-end', 'row-start-2', 'row-end-4', 'bg-surface-0', 'bg-none');
    expect(caption).not.toHaveAttribute('style');
    const badge = within(article).getByText(content.badge);
    expect(badge.nextElementSibling).toBe(heading);
    expect(badge).toHaveClass('bg-action-primary-solid-bg', 'text-action-primary-solid-fg');

    expectPaint(
      caption,
      'bg-[color:var(--eg-tip-caption-scrim,var(--color-primitive-neutral-950))]',
      /background-color:\s*var\(--eg-tip-caption-scrim,\s*var\(--color-primitive-neutral-950\)\)/
    );
    expectPaint(
      caption,
      '[--eg-tip-caption-scrim:color-mix(in_srgb,var(--color-primitive-black)_85%,transparent)]',
      /--eg-tip-caption-scrim:\s*color-mix\(in srgb,\s*var\(--color-primitive-black\) 85%,\s*transparent\)/,
      'scrim'
    );
    expectPaint(caption, 'before:absolute', /position:\s*absolute/);
    expectPaint(caption, 'before:bottom-full', /bottom:\s*100%/);
    expectPaint(caption, 'before:inset-x-0', /inset-inline:\s*var\(--space-0\)/);
    expectPaint(caption, 'before:h-10', /height:\s*var\(--space-10[,)]/);
    expectPaint(caption, 'before:pointer-events-none', /pointer-events:\s*none/);
    expectPaint(
      caption,
      'before:bg-[image:linear-gradient(transparent,var(--eg-tip-caption-scrim)_55%)]',
      /background-image:\s*linear-gradient\(transparent,\s*var\(--eg-tip-caption-scrim\) 55%\)/,
      'scrim'
    );
    // Reduced transparency or forced colors: the caption falls back to the plain near-black backing and no fade.
    expectPaint(caption, '[--eg-tip-caption-scrim:initial]', /--eg-tip-caption-scrim:\s*initial/, 'opaque');
    expectPaint(caption, 'before:bg-none', /background-image:\s*none/, 'opaque');
    expect(caption?.className).not.toContain('not_(prefers-reduced-transparency');
  });

  it('uses system colors with no poster shadow in forced colors (TC3-02)', () => {
    const { article, stage, caption } = overlay('System poster');
    for (const part of [article, stage, caption]) {
      expectPaint(part, 'bg-[color:Canvas]', /background-color:\s*Canvas/i, 'system');
    }
    expectPaint(article, 'text-[color:CanvasText]', /color:\s*CanvasText/i, 'system');
    expectPaint(article, 'border-[color:CanvasText]', /border-color:\s*CanvasText/i, 'system');
    expectPaint(article, 'shadow-none', noShadow, 'system');
  });

  const defaults = [undefined, 'default', 'unknown' as TipCardProps['variant']] as const;
  it.each(defaults)('leaves variant=%s on the base recipe', (variant) => {
    render(<TipCard {...content} title='Base poster' variant={variant} />);
    const article = screen.getByRole('article', { name: 'Base poster' });
    const figure = within(article).getByRole('figure');
    const caption = within(article).getByRole('heading').parentElement;
    expect([...article.children]).toEqual([figure, caption]);
    expect(article).toHaveClass('bg-surface-1', 'shadow-[var(--shadow-edge),var(--shadow-elev-1)]');
    expect(caption).toHaveClass('bg-none');
    for (const part of [article, caption]) {
      expect(part?.className).not.toContain('data-eg-register=pulso');
    }
  });
});
