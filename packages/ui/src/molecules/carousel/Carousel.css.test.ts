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

function utilityRule(candidate: string, suffix = '', prefix = '') {
  const selector = selectorFor(candidate);
  const start = css.indexOf(selector);
  expect(start, `Missing compiled utility for ${candidate}`).toBeGreaterThanOrEqual(0);
  const opening = css.indexOf('{', start);
  const actual = css
    .slice(css.lastIndexOf('\n', start) + 1, opening)
    .trim()
    .replaceAll('aria-current="true"', 'aria-current=true')
    .replace(/\s*>\s*/g, '>');
  expect(actual).toBe(`${prefix}${selector}${suffix}`);
  const declarations = css.slice(opening + 1, css.indexOf('}', opening)).replace(/\s+/g, '');
  return { declarations, start };
}

function mediaFor(start: number) {
  const at = css.lastIndexOf('@media ', start);
  if (at === -1) {
    return undefined;
  }
  const opening = css.indexOf('{', at);
  let depth = 1;
  for (const token of css.slice(opening + 1, start)) {
    depth += token === '{' ? 1 : token === '}' ? -1 : 0;
    if (depth === 0) {
      return undefined;
    }
  }
  return css.slice(at, opening).replace(/\s+/g, '');
}

it('compiles the same alpha-mask profile in both registers, with focus and preference overrides', () => {
  const mask = utilityRule(
    'mask-[var(--mask-pulso-rail-edge,linear-gradient(90deg,transparent,var(--color-primitive-black)_12%,var(--color-primitive-black)_88%,transparent))]'
  );
  expect(mask.declarations).toContain(
    'mask-image:var(--mask-pulso-rail-edge,linear-gradient(90deg,transparent,var(--color-primitive-black)12%,var(--color-primitive-black)88%,transparent));'
  );
  expect(utilityRule('focus-within:mask-none', ':focus-within').declarations).toContain('mask-image:none;');
  const media = '[@media(prefers-reduced-transparency:reduce),(forced-colors:active)]';
  const fallback = utilityRule(`${media}:mask-none`);
  expect(fallback.declarations).toContain('mask-image:none;');
  expect(fallback.start).toBeGreaterThan(mask.start);
  expect(mediaFor(fallback.start)).toBe('@media(prefers-reduced-transparency:reduce),(forced-colors:active)');
});

it('emits both native scrollbar hiding forms without replacing overflow scrolling', () => {
  expect(utilityRule('[scrollbar-width:none]').declarations).toBe('scrollbar-width:none;');
  expect(utilityRule('[&::-webkit-scrollbar]:hidden', '::-webkit-scrollbar').declarations).toBe('display:none;');
  expect(utilityRule('overflow-x-auto').declarations).toBe('overflow-x:auto;');
});

it('projects only inactive, unfocused posters and their images from a centered 3D perspective', () => {
  expect(utilityRule('perspective-[1400px]').declarations).toBe('perspective:1400px;');
  expect(utilityRule('perspective-origin-center').declarations).toMatch(/^perspective-origin:(?:center|50%50%);$/);
  expect(utilityRule('transform-3d').declarations).toBe('transform-style:preserve-3d;');
  expect(utilityRule('backface-hidden').declarations).toContain('backface-visibility:hidden;');

  const side = ':where(:not([aria-current=true]):not(:focus-within))>';
  const enabled = [
    [
      'transform-[translateZ(calc(var(--eg-rail-ad)*-120px))_rotateY(calc(var(--eg-rail-d)*-14deg))_scale(calc(1_-_var(--eg-rail-ad)*.1))]',
      /transform:translateZ\(calc\(var\(--eg-rail-ad\)\*-120px\)\)rotateY\(calc\(var\(--eg-rail-d\)\*-14deg\)\)scale\(calc\(1-var\(--eg-rail-ad\)\*0?\.1\)\);/,
      ''
    ],
    ['opacity-[calc(1_-_var(--eg-rail-ad)*.45)]', /opacity:calc\(1-var\(--eg-rail-ad\)\*0?\.45\);/, ''],
    [
      '[filter:brightness(calc(1_-_var(--eg-rail-ad)*.35))]',
      /filter:brightness\(calc\(1-var\(--eg-rail-ad\)\*0?\.35\)\);/,
      ' img'
    ]
  ] as const;
  const rules = enabled.map(([utility, declaration, suffix]) => {
    const rule = utilityRule(`[${side}&${suffix.replace(' ', '_')}]:${utility}`, suffix, side);
    expect(rule.declarations).toMatch(declaration);
    return rule;
  });
  const motionOrColors = '[@media(prefers-reduced-motion:reduce),(forced-colors:active)]';
  for (const [utility, declaration, suffix] of [
    ['perspective-none', 'perspective:none;', ''],
    ['transform-none', 'transform:none;', ''],
    ['opacity-100', 'opacity:100%;', ''],
    ['[&_img]:filter-none', 'filter:none;', ' img']
  ] as const) {
    const fallback = utilityRule(`${motionOrColors}:${utility}`, suffix);
    expect(fallback.declarations).toContain(declaration);
    expect(fallback.start).toBeGreaterThan(Math.max(...rules.map(({ start }) => start)));
    expect(mediaFor(fallback.start)).toBe('@media(prefers-reduced-motion:reduce),(forced-colors:active)');
  }
});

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
