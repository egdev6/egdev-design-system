// @vitest-environment node
import { build } from 'vite';
import { beforeAll, expect, it } from 'vitest';
import stylesConfig from '../../../vite.styles.config';
import { photoFrameLabelVariants } from './types';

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

function scopedRule(candidate: string) {
  const selector = `:root[data-eg-register=pulso] ${selectorFor(candidate)}`;
  const start = css.indexOf(selector);
  expect(start, `Missing compiled Pulso rule for ${candidate}`).toBeGreaterThanOrEqual(0);
  return css.slice(start + selector.length, css.indexOf('}', start) + 1).replace(/\s+/g, '');
}

function closingBrace(opening: number) {
  let depth = 1;
  let cursor = opening + 1;
  for (; depth > 0 && cursor < css.length; cursor++) {
    depth += css[cursor] === '{' ? 1 : css[cursor] === '}' ? -1 : 0;
  }
  return cursor - 1;
}

// At-rules that enclose the compiled rule, whitespace removed.
function conditionsOf(candidate: string) {
  const offset = css.indexOf(`:root[data-eg-register=pulso] ${selectorFor(candidate)}`);
  expect(offset, `Missing compiled Pulso rule for ${candidate}`).toBeGreaterThanOrEqual(0);
  const start = css.lastIndexOf('\n', offset) + 1;
  const opening = css.indexOf('{', offset);
  return [...css.slice(0, start).matchAll(/^[\t ]*(@(?:media|supports)[^{}]+)\{/gm)]
    .filter((rule) => closingBrace(rule.index + rule[0].length - 1) > opening)
    .map((rule) => (rule[1] ?? '').replace(/\s/g, ''));
}

it('emits a local un-bevelled alpha matte, opaque system fallback and the sized diamond', () => {
  // #698 S1: the matte applies by default behind its alpha-support gate; no preference wrapper.
  const matte = '[@supports(background-color:rgba(0,0,0,.62))]';
  const glass = `${matte}:${pulso}`;
  const fill = '[background:var(--color-bg-pulso-photo-caption,var(--color-surface-2))]';
  expect(scopedRule(`${glass}:${fill}`)).toBe(
    '{background:var(--color-bg-pulso-photo-caption,var(--color-surface-2));}'
  );
  expect(scopedRule(`${glass}:border-0`)).toMatch(/border-width:0/);
  expect(scopedRule(`${glass}:shadow-none`)).toMatch(/--tw-shadow:00#0000/);
  for (const utility of [fill, 'border-0', 'shadow-none']) {
    expect(conditionsOf(`${glass}:${utility}`)).toEqual(['@supports(background-color:rgba(0,0,0,.62))']);
  }
  expect(scopedRule(`forced-colors:${pulso}:[background:Canvas]`)).toMatch(/\{background:canvas;\}/i);
  expect(scopedRule(`forced-colors:${pulso}:text-[color:CanvasText]`)).toMatch(/\{color:canvastext;\}/i);
  expect(scopedRule(`${pulso}:before:size-2`)).toMatch(
    /:before\{[^}]*width:var\(--space-2\)[^}]*height:var\(--space-2\)/
  );
  expect(scopedRule(`${pulso}:before:rotate-45`)).toMatch(/:before\{[^}]*rotate:45deg/);
});

it('restores the Surface plate under reduced transparency and system paint under forced colors, on the matte selector', () => {
  const reduced = '[@media(prefers-reduced-transparency:reduce)]';
  const preferences = '[@media(prefers-reduced-transparency:reduce),(forced-colors:active)]';
  const glass = `[@supports(background-color:rgba(0,0,0,.62))]:${pulso}`;
  const plate = '[background:var(--gradient-sheen)_var(--color-surface-2)]';
  expect(scopedRule(`${reduced}:${glass}:${plate}`)).toBe('{background:var(--gradient-sheen)var(--color-surface-2);}');
  expect(conditionsOf(`${reduced}:${glass}:${plate}`)).toContain('@media(prefers-reduced-transparency:reduce)');
  expect(scopedRule(`forced-colors:${glass}:[background:Canvas]`)).toMatch(/\{background:canvas;\}/i);
  expect(scopedRule(`forced-colors:${reduced}:${glass}:[background:Canvas]`)).toMatch(/\{background:canvas;\}/i);
  expect(conditionsOf(`forced-colors:${glass}:[background:Canvas]`)).toContain('@media(forced-colors:active)');
  expect(scopedRule(`${preferences}:${glass}:border`)).toMatch(/border-width:1px/);
  expect(scopedRule(`${preferences}:${glass}:shadow-edge`)).toMatch(/--tw-shadow:inset01px0/);
  for (const utility of ['border', 'shadow-edge']) {
    expect(conditionsOf(`${preferences}:${glass}:${utility}`)).toContain(
      '@media(prefers-reduced-transparency:reduce),(forced-colors:active)'
    );
  }
});

it('emits the compact resting angle and hover scale only behind their no-preference motion guards', () => {
  const fine = '[@media(hover:hover)_and_(pointer:fine)_and_(prefers-reduced-motion:no-preference)]';
  const hover = '[:root[data-eg-register=pulso]_&:hover]';
  expect(
    scopedRule(
      `[@media(width<=860px)_and_(prefers-reduced-motion:no-preference)]:${pulso}:rotate-[calc(var(--tilt-max)/4)]`
    )
  ).toMatch(/rotate:calc\(var\(--tilt-max\)\/4\)/);
  expect(scopedRule(`${fine}:${hover}:rotate-none`)).toBe(':hover{rotate:none;}');
  expect(scopedRule(`${fine}:${hover}:[scale:var(--scale-pulso-photo-hover)]`)).toBe(
    ':hover{scale:var(--scale-pulso-photo-hover);}'
  );
  expect(scopedRule(`${fine}:${pulso}:transition-[rotate,scale]`)).toContain('transition-property:rotate,scale;');
});

// #698 S3. The legacy bundle already rotates `.eg-photo__label::before` with `transform: rotate(45deg)`; the
// `rotate-45` utility is the individual `rotate` property, and the two compose, so an unneutralized marker
// turned 90 degrees and read as a square. The Pulso marker must resolve to one 45 degree turn: a diamond.
it('turns the Pulso caption marker by one 45 degree diamond turn, not by the legacy transform plus the utility', () => {
  const legacy = css.slice(css.indexOf('.eg-photo__label::before'));
  const legacyTransform = /transform:\s*([^;]+);/.exec(legacy.slice(0, legacy.indexOf('}')))?.[1];
  const applied = photoFrameLabelVariants({ placement: 'overlay' })
    .split(/\s+/)
    .filter((candidate) => candidate.startsWith(`${pulso}:before:`));
  const declarations = applied.map((candidate) => scopedRule(candidate));
  const last = (property: string) =>
    declarations
      .map((rule) => new RegExp(`[;{]${property}:([^;]+);`).exec(rule)?.[1])
      .filter((value) => value !== undefined)
      .at(-1);
  // Both `transform: rotate(45deg)` and the individual `rotate: 45deg` count; `none` and absence count as zero.
  const degrees = (value: string | undefined) => {
    const angle = /(?:^|rotate\()(-?[\d.]+)deg/.exec(value ?? '');
    return angle ? Number(angle[1]) : 0;
  };
  // Utilities are emitted after the components layer that holds the legacy bundle, so they win the property.
  const transform = last('transform') ?? legacyTransform;
  expect(degrees(last('rotate'))).toBe(45);
  expect(degrees(transform) + degrees(last('rotate'))).toBe(45);
});
