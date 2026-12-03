// @vitest-environment node
import { build } from 'vite';
import { beforeAll, expect, it } from 'vitest';
import stylesConfig from '../../../vite.styles.config';

let css: string;

beforeAll(async () => {
  const bundle = await build({
    ...stylesConfig,
    configFile: false,
    envDir: false,
    logLevel: 'warn',
    build: { ...stylesConfig.build, write: false }
  });
  const assets = (Array.isArray(bundle) ? bundle : [bundle]).flatMap((output) =>
    'output' in output ? output.output : []
  );
  const stylesheet = assets.find((asset) => asset.type === 'asset' && asset.fileName === 'styles.css');
  if (stylesheet?.type !== 'asset') {
    throw new Error('Missing production UI stylesheet');
  }
  css = String(stylesheet.source).replaceAll('data-eg-register="pulso"', 'data-eg-register=pulso');
}, 30_000);

const pulso = '[:root[data-eg-register=pulso]_&]';
const selectorFor = (candidate: string) => `.${candidate.replace(/[^\w-]/g, '\\$&')}`;

// Scope and declarations are checked against the real production source scan, not a test stylesheet.
function scopedRule(candidate: string, suffix = '') {
  const start = css.indexOf(`:root[data-eg-register=pulso] ${selectorFor(candidate)}`);
  expect(start, `Missing compiled Pulso rule for ${candidate}`).toBeGreaterThanOrEqual(0);
  const rule = css
    .slice(start, css.indexOf('}', start))
    .replace(/\s+/g, '')
    .replaceAll('::before', ':before')
    .replaceAll('aria-current="true"', 'aria-current=true');
  expect(rule).toContain(`${suffix}{`);
  return rule.slice(rule.indexOf('{') + 1);
}

it('emits all three capped Pulso sizes, reference spacing and a constrained header without replacing the base rail', () => {
  const basis =
    '[--eg-carousel-rail-basis:min(var(--eg-carousel-poster-width,var(--size-pulso-rail-poster)),calc(100%_-_min(50%,var(--space-4))))]';
  expect(scopedRule(`${pulso}:${basis}`)).toMatch(
    /--eg-carousel-rail-basis:min\(var\(--eg-carousel-poster-width,var\(--size-pulso-rail-poster\)\),calc\(100%-min\(50%,var\(--space-4\)\)\)\)/
  );
  for (const [condition, size] of [
    ['width<=700px', 'compact'],
    ['width>=961px', 'desktop']
  ]) {
    expect(
      scopedRule(`[@media(${condition})]:${pulso}:[--eg-carousel-poster-width:var(--size-pulso-rail-poster-${size})]`)
    ).toBe(`--eg-carousel-poster-width:var(--size-pulso-rail-poster-${size});`);
  }
  expect(scopedRule('[@media(width<=700px)]:[:root[data-eg-register=pulso]_&>*+*]:ms-4.5', '>*+*')).toBe(
    'margin-inline-start:calc(var(--space-1)*4.5);'
  );
  for (const [condition, start, end] of [
    ['width<961px', 7, 10],
    ['width>=961px', 5, 7]
  ]) {
    expect(
      scopedRule(`[@media(${condition})]:${pulso}:[padding-block:var(--space-${start})_var(--space-${end})]`)
    ).toBe(`padding-block:var(--space-${start})var(--space-${end});`);
  }
  expect(scopedRule(`${pulso}:max-w-(--content-max)`)).toBe('max-width:var(--content-max);');
  expect(css).toMatch(/--eg-carousel-rail-basis:\s*min\(calc\(4\s*\*\s*var\(--space-20\)/);
});

it('limits the dimming to decorative TipCard backing, with current, focus and preference guards', () => {
  const art = '[:root[data-eg-register=pulso]_&>article.eg-tip-card]';
  const neighbors = '[:root[data-eg-register=pulso]_&:not([aria-current=true]):not(:focus-within)>article.eg-tip-card]';
  const preferences = '[@media(prefers-reduced-motion:no-preference)_and_(forced-colors:none)]';
  const backing = '>article.eg-tip-card:before';
  expect(scopedRule(`${art}:before:content-none`, backing)).toContain('content:none;');
  expect(
    scopedRule(
      `${preferences}:${neighbors}:before:content-[""]`,
      `:not([aria-current=true]):not(:focus-within)${backing}`
    )
  ).toMatch(/--tw-content:"";content:var\(--tw-content\);/);
  expect(
    scopedRule(`${art}:before:[filter:brightness(calc(1_-_var(--number-pulso-rail-dim-strength)))]`, backing)
  ).toContain('filter:brightness(calc(1-var(--number-pulso-rail-dim-strength)));');
  expect(scopedRule(`${art}:before:pointer-events-none`, backing)).toContain('pointer-events:none;');
});
