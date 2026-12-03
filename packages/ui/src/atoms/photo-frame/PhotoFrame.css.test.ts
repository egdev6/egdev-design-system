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

function scopedRule(candidate: string) {
  const selector = `:root[data-eg-register=pulso] ${selectorFor(candidate)}`;
  const start = css.indexOf(selector);
  expect(start, `Missing compiled Pulso rule for ${candidate}`).toBeGreaterThanOrEqual(0);
  return css.slice(start + selector.length, css.indexOf('}', start) + 1).replace(/\s+/g, '');
}

it('emits a local un-bevelled alpha matte, opaque system fallback and the sized diamond', () => {
  const matte =
    '[@media_not_(forced-colors:active)]:[@media_not_(prefers-reduced-transparency:reduce)]:[@supports(background-color:rgba(0,0,0,.62))]';
  expect(scopedRule(`${matte}:${pulso}:[background:var(--color-bg-pulso-photo-caption,var(--color-surface-2))]`)).toBe(
    '{background:var(--color-bg-pulso-photo-caption,var(--color-surface-2));}'
  );
  expect(scopedRule(`forced-colors:${pulso}:[background:Canvas]`)).toMatch(/\{background:canvas;\}/i);
  expect(scopedRule(`forced-colors:${pulso}:text-[color:CanvasText]`)).toMatch(/\{color:canvastext;\}/i);
  expect(scopedRule(`${pulso}:before:size-2`)).toMatch(
    /:before\{[^}]*width:var\(--space-2\)[^}]*height:var\(--space-2\)/
  );
  expect(scopedRule(`${pulso}:before:rotate-45`)).toMatch(/:before\{[^}]*rotate:45deg/);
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
