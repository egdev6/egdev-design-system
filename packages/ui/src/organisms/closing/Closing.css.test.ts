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

it('emits the token as a Pulso-only wide grid gap and retains the narrow and wrapping rules', () => {
  const candidate = `[@media(width>860px)]:${pulso}:gap-(--gap-pulso-closing-grid)`;
  const selector = `:root[data-eg-register=pulso] ${selectorFor(candidate)}`;
  const start = css.indexOf(selector);
  expect(start, 'Missing the compiled wide Pulso grid gap').toBeGreaterThanOrEqual(0);
  const block = css.slice(start + selector.length, css.indexOf('}', start) + 1);
  expect(block).toMatch(/^\s*\{\s*gap:\s*var\(--gap-pulso-closing-grid\);\s*\}$/);
  expect(css).toMatch(/\.gap-10\s*\{\s*gap:\s*var\(--space-10\)/);
  expect(css).toMatch(/\.flex-wrap\s*\{\s*flex-wrap:\s*wrap/);
});
