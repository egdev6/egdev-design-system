// @vitest-environment node
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { build } from 'vite';
import { beforeAll, describe, expect, it } from 'vitest';

const pulso = '[:root[data-eg-register=pulso]_&]';
const regular = '[@media_(not_(forced-colors:active))]';
const mix = '[@supports_(color:color-mix(in_srgb,currentColor,transparent))]';
// #698 S1: glass applies by default inside the support and bound gates; overrides mirror this chain.
const glass =
  '[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso]_&:is([data-eg-pulso-glass=bounded],[data-eg-pulso-glass=bounded]_*)]';
const reduced = '[@media(prefers-reduced-transparency:reduce)]';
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
      rolldownOptions: { input: fileURLToPath(new URL('../../styles/compiled.css', import.meta.url)) }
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

function emitted(candidate: string, declaration: RegExp) {
  const escaped = `.${candidate.replace(/[^\w-]/g, '\\$&')}`;
  const offset = css.indexOf(escaped);
  expect(offset, `Missing production rule for ${candidate}`).toBeGreaterThanOrEqual(0);
  const start = css.lastIndexOf('\n', offset) + 1;
  const opening = css.indexOf('{', offset);
  const selector = css
    .slice(start, opening)
    .trim()
    .replace(escaped, '&')
    .replaceAll('="pulso"', '=pulso')
    .replaceAll('="bounded"', '=bounded');
  expect(selector).toMatch(/^:root\[data-eg-register=pulso\] &/);
  const conditions = [...css.slice(0, start).matchAll(/^[\t ]*@(?:media|supports)[^{}]+\{/gm)]
    .filter((rule) => closingBrace(rule.index + rule[0].length - 1) > opening)
    .map((rule) => rule[0].slice(0, -1).replace(/\s/g, ''))
    .join(' ');
  expect(css.slice(opening + 1, closingBrace(opening))).toMatch(declaration);
  return { selector, conditions };
}

describe('ArticleFeature production CSS', () => {
  it('keeps focus separate from the shell shadow and hover rim (AF4-01, AF4-04)', () => {
    const focus = emitted(
      `${pulso}:focus-visible:outline-(length:--focus-width)`,
      /outline-width:\s*var\(--focus-width[,)]/
    );
    expect(focus.selector).toBe(':root[data-eg-register=pulso] &:focus-visible');
    emitted(`${pulso}:focus-visible:outline-focus-ring`, /outline-color:\s*var\(--color-focus-ring[,)]/);
    emitted(`${pulso}:focus-visible:outline-solid`, /outline-style:\s*solid/);
    const forced = emitted(
      `forced-colors:${pulso}:focus-visible:outline-[color:Highlight]`,
      /outline-color:\s*Highlight/i
    );
    expect(forced.conditions).toContain('@media(forced-colors:active)');
    const hover = emitted(
      `${regular}:${pulso}:hover:border-border-brand`,
      /border-color:\s*var\(--color-border-brand[,)]/
    );
    expect(hover.selector).toContain(':hover');
    expect(hover.conditions).toContain('@media(not(forced-colors:active))');
  });

  it('emits the exact tokenized layered cover with a bottom-only rim and an opaque fallback (AF4-02)', () => {
    const gradient =
      'bg-[image:radial-gradient(80%_120%_at_85%_0%,color-mix(in_srgb,var(--color-primitive-red-neon)_35%,transparent),transparent_60%),linear-gradient(160deg,var(--color-primitive-neutral-900),var(--color-primitive-neutral-950)_55%,var(--color-bg-deep)_140%)]';
    const rule = emitted(
      `${regular}:${mix}:${pulso}:${gradient}`,
      /background-image:\s*radial-gradient\(80% 120% at 85% 0%,\s*color-mix\(in srgb,\s*var\(--color-primitive-red-neon\) 35%,\s*transparent\),\s*transparent 60%\),\s*linear-gradient\(160deg,\s*var\(--color-primitive-neutral-900\),\s*var\(--color-primitive-neutral-950\) 55%,\s*var\(--color-bg-deep\) 140%\)/
    );
    expect(rule.conditions).toContain('@media(not(forced-colors:active))');
    expect(rule.conditions).toMatch(/@supports\(color:color-mix\(insrgb,currentcolor,transparent\)\)/i);
    emitted(`${pulso}:bg-primitive-neutral-950`, /background-color:\s*var\(--color-primitive-neutral-950[,)]/);
    emitted(`${pulso}:border-b-(length:--border-width)`, /border-bottom-width:\s*var\(--border-width\)/);
    emitted(`${pulso}:border-b-alpha-red-22`, /border-bottom-color:\s*var\(--color-alpha-red-22[,)]/);
    emitted(`${pulso}:border-x-0`, /border-inline-width:\s*0px;/);
    emitted(`${pulso}:border-t-0`, /border-top-width:\s*0px;/);
    const forced = emitted(`forced-colors:${pulso}:border-b-[color:CanvasText]`, /border-bottom-color:\s*CanvasText/i);
    expect(forced.conditions).toContain('@media(forced-colors:active)');
  });

  it('emits gated soft tag paint and independent system colors (AF4-03)', () => {
    const tint = emitted(`${glass}:bg-alpha-red-12`, /background-color:\s*var\(--color-alpha-red-12[,)]/);
    expect(tint.selector).toMatch(/&:is\(\[data-eg-pulso-glass=bounded\],\s*\[data-eg-pulso-glass=bounded\] \*\)/);
    expect(tint.conditions).not.toContain('prefers-reduced-transparency');
    expect(tint.conditions).not.toContain('forced-colors');
    expect(tint.conditions).toContain('@supports((backdrop-filter:blur(0px))or(-webkit-backdrop-filter:blur(0px)))');
    const opaque = emitted(
      `${reduced}:${glass}:bg-primitive-neutral-950`,
      /background-color:\s*var\(--color-primitive-neutral-950[,)]/
    );
    expect(opaque.selector).toBe(tint.selector);
    expect(opaque.conditions).toContain('@media(prefers-reduced-transparency:reduce)');
    for (const override of [
      `forced-colors:${glass}:bg-[color:Canvas]`,
      `forced-colors:${reduced}:${glass}:bg-[color:Canvas]`
    ]) {
      const system = emitted(override, /background-color:\s*Canvas/i);
      expect(system.selector).toBe(tint.selector);
      expect(system.conditions).toContain('@media(forced-colors:active)');
    }
    emitted(`${pulso}:border-alpha-red-22`, /border-color:\s*var\(--color-alpha-red-22[,)]/);
    emitted(`${pulso}:text-primitive-red-200`, /color:\s*var\(--color-primitive-red-200[,)]/);
    for (const [utility, declaration] of [
      ['bg-[color:Canvas]', /background-color:\s*Canvas/i],
      ['text-[color:CanvasText]', /color:\s*CanvasText/i],
      ['border-[color:CanvasText]', /border-color:\s*CanvasText/i]
    ] as const) {
      expect(emitted(`forced-colors:${pulso}:${utility}`, declaration).conditions).toContain(
        '@media(forced-colors:active)'
      );
    }
  });
});
