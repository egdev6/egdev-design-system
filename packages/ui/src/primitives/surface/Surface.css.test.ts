// @vitest-environment node
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { build } from 'vite';
import { beforeAll, describe, expect, it } from 'vitest';

const pulso = '[:root[data-eg-register=pulso]_&]';
const backdrop = '[:root[data-eg-register=pulso]_&:is([data-eg-pulso-glass=bounded],[data-eg-pulso-glass=bounded]_*)]';
const support = '[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]';
// #698 S1: glass applies by default inside the support and bound gates; preference overrides mirror this chain.
const glass = `${support}:${backdrop}`;
const reduced = '[@media(prefers-reduced-transparency:reduce)]';
const reducedOrForced = '[@media(prefers-reduced-transparency:reduce),(forced-colors:active)]';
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
      rolldownOptions: {
        input: fileURLToPath(new URL('../../styles/compiled.css', import.meta.url))
      }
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
  let end = opening + 1;
  while (depth > 0 && end < css.length) {
    if (css[end] === '{') {
      depth += 1;
    }
    if (css[end] === '}') {
      depth -= 1;
    }
    end += 1;
  }
  return end - 1;
}

function emitted(candidate: string) {
  const escaped = `.${candidate.replace(/[^\w-]/g, '\\$&')}`;
  const match = css.indexOf(escaped);
  expect(match, `Missing compiled production rule ${candidate}`).toBeGreaterThanOrEqual(0);
  const start = css.lastIndexOf('\n', match) + 1;
  const opening = css.indexOf('{', match);
  const selector = css
    .slice(start, opening)
    .trim()
    .replace(escaped, '&')
    .replaceAll('="pulso"', '=pulso')
    .replaceAll('="bounded"', '=bounded');
  const conditions = [...css.slice(0, start).matchAll(/^[\t ]*(@(?:media|supports)[^{}]+)\{/gm)]
    .filter((rule) => closingBrace(rule.index + rule[0].length - 1) > opening)
    .map((rule) => rule[1])
    .join(' ');
  return { selector, conditions, declarations: css.slice(opening + 1, closingBrace(opening)) };
}

describe('Pulso Glass card stylesheet', () => {
  it('emits the near-black, rimmed fallback with no inherited image, shadow or filter', () => {
    for (const [utility, declaration] of [
      ['bg-primitive-neutral-950', /background-color:\s*var\(--color-primitive-neutral-950[,)]/],
      ['bg-none', /background-image:\s*none/],
      ['border-alpha-red-22', /border-color:\s*var\(--color-alpha-red-22[,)]/],
      ['rounded-xl', /border-radius:\s*var\(--radius-xl[,)]/],
      ['shadow-none', /--tw-shadow:\s*0 0 #0000/],
      ['backdrop-filter-none', /backdrop-filter:\s*none/]
    ] as const) {
      const rule = emitted(`${pulso}:${utility}`);
      expect(rule.selector).toBe(':root[data-eg-register=pulso] &');
      expect(rule.declarations).toMatch(declaration);
    }
  });

  it('gates translucent fill, blur and both shadows by support and a certified Pulso host, with no preference wrapper', () => {
    for (const [utility, declaration] of [
      ['bg-bg-glass', /background-color:\s*var\(--color-bg-glass[,)]/],
      ['backdrop-blur-[var(--blur-glass)]', /blur\(var\(--blur-glass\)\)/],
      ['shadow-[var(--shadow-card)]', /--shadow-card/],
      ['hover:shadow-[var(--shadow-glow-active)]', /--shadow-glow-active/]
    ] as const) {
      const rule = emitted(`${glass}:${utility}`);
      const conditions = rule.conditions.replace(/\s/g, '');
      expect(rule.selector).toMatch(
        /^:root\[data-eg-register=pulso\] &:is\(\[data-eg-pulso-glass=bounded\],\s*\[data-eg-pulso-glass=bounded\] \*\)/
      );
      expect(conditions).not.toContain('prefers-reduced-transparency');
      expect(conditions).not.toContain('forced-colors');
      expect(conditions).toContain('@supports((backdrop-filter:blur(0px))or(-webkit-backdrop-filter:blur(0px)))');
      expect(rule.declarations).toMatch(declaration);
      if (utility.startsWith('hover:')) {
        expect(rule.selector).toContain(':hover');
        expect(rule.declarations).not.toContain('var(--shadow-card)');
      }
    }
    expect(emitted(`${pulso}:hover:border-border-brand`).declarations).toMatch(
      /border-color:\s*var\(--color-border-brand[,)]/
    );
  });

  it('restores the opaque fill, no filter and no glow under reduced transparency, on the glass selector', () => {
    for (const [override, glassUtility, declaration] of [
      [
        `${reduced}:${glass}:bg-primitive-neutral-950`,
        'bg-bg-glass',
        /background-color:\s*var\(--color-primitive-neutral-950[,)]/
      ],
      [
        `${reducedOrForced}:${glass}:backdrop-filter-none`,
        'backdrop-blur-[var(--blur-glass)]',
        /backdrop-filter:\s*none/
      ],
      [`${reducedOrForced}:${glass}:shadow-none`, 'shadow-[var(--shadow-card)]', /--tw-shadow:\s*0 0 #0000/],
      [
        `${reducedOrForced}:${glass}:hover:shadow-none`,
        'hover:shadow-[var(--shadow-glow-active)]',
        /--tw-shadow:\s*0 0 #0000/
      ]
    ] as const) {
      const rule = emitted(override);
      expect(rule.selector).toBe(emitted(`${glass}:${glassUtility}`).selector);
      expect(rule.conditions.replace(/\s/g, '')).toContain('@media(prefers-reduced-transparency:reduce)');
      expect(rule.declarations).toMatch(declaration);
    }
  });

  it('restores system paint on the glass selector in forced colors, including with reduced transparency', () => {
    for (const [override, declaration] of [
      [`forced-colors:${glass}:bg-[color:Canvas]`, /background-color:\s*Canvas/i],
      [`forced-colors:${reduced}:${glass}:bg-[color:Canvas]`, /background-color:\s*Canvas/i]
    ] as const) {
      const rule = emitted(override);
      expect(rule.selector).toBe(emitted(`${glass}:bg-bg-glass`).selector);
      expect(rule.conditions).toContain('@media (forced-colors: active)');
      expect(rule.declarations).toMatch(declaration);
    }
  });

  it('emits independent system paint in forced colors', () => {
    for (const [utility, declaration] of [
      ['bg-[color:Canvas]', /background-color:\s*Canvas/i],
      ['text-[color:CanvasText]', /color:\s*CanvasText/i],
      ['border-[color:CanvasText]', /border-color:\s*CanvasText/i]
    ] as const) {
      const rule = emitted(`forced-colors:${pulso}:${utility}`);
      expect(rule.conditions).toContain('@media (forced-colors: active)');
      expect(rule.selector).toBe(':root[data-eg-register=pulso] &');
      expect(rule.declarations).toMatch(declaration);
    }
  });
});
