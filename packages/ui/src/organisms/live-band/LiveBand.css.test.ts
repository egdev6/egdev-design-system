// @vitest-environment node
import { build } from 'vite';
import { beforeAll, expect, it } from 'vitest';
import stylesConfig from '../../../vite.styles.config';

let css: string;

const pulso = '[:root[data-eg-register=pulso]_&]';
const root = ':root[data-eg-register=pulso]';
const classSelector = (candidate: string) => `.${candidate.replace(/[^\w-]/g, (character) => `\\${character}`)}`;

function declarations(selector: string) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|[{}])\\s*${escaped}\\s*\\{([^}]*)}`).exec(css)?.[1]?.replace(/\s+/g, '');
}

function rule(candidate: string) {
  const body = declarations(classSelector(candidate));
  expect(body, `Missing compiled UI rule for ${candidate}`).toBeDefined();
  return body;
}

function scopedRule(candidate: string, state = '') {
  const flat = declarations(`${root} ${classSelector(candidate)}${state}`);
  if (flat) {
    return flat;
  }
  const nested = declarations(classSelector(candidate));
  const prefix = `${root}&${state}{`;
  if (nested?.startsWith(prefix)) {
    return nested.slice(prefix.length);
  }
  throw new Error(`Missing compiled Pulso rule for ${candidate}`);
}

beforeAll(async () => {
  const result = await build({
    ...stylesConfig,
    configFile: false,
    envDir: false,
    logLevel: 'warn',
    build: { ...stylesConfig.build, write: false }
  });
  const assets = (Array.isArray(result) ? result : [result]).flatMap((bundle) =>
    'output' in bundle ? bundle.output : []
  );
  const stylesheet = assets.find((asset) => asset.type === 'asset' && asset.fileName === 'styles.css');
  if (stylesheet?.type !== 'asset') {
    throw new Error('Missing production UI stylesheet');
  }
  css = String(stylesheet.source).replaceAll('data-eg-register="pulso"', 'data-eg-register=pulso');
}, 30_000);

it('LV3-01 emits only document-scoped VOD root paint resets and excludes focus from the shadow reset', () => {
  expect(scopedRule(`${pulso}:bg-transparent`)).toBe('background-color:transparent;');
  expect(scopedRule(`${pulso}:bg-none`)).toBe('background-image:none;');
  expect(scopedRule(`${pulso}:border-0`)).toMatch(/border-width:0(?:px)?;/);
  expect(
    scopedRule('[:root[data-eg-register=pulso]_&:not(:focus-visible)]:[box-shadow:none]', ':not(:focus-visible)')
  ).toBe('box-shadow:none;');
});

it('LV3-02/03 emits the box and token gap only in Pulso, with no Grafito media box', () => {
  expect(scopedRule(`${pulso}:block`)).toBe('display:block;');
  expect(scopedRule(`${pulso}:border-alpha-red-22`)).toMatch(/^border-color:var\(--color-alpha-red-22[,)]/);
  expect(scopedRule(`${pulso}:mb-3.5`)).toBe('margin-bottom:calc(var(--space-1)*3.5);');
  expect(rule('contents')).toBe('display:contents;');
});

it('LV3-04 keeps the unscoped Surface and layout declarations used by the Grafito link', () => {
  expect(rule('block')).toBe('display:block;');
  expect(rule('p-0')).toBe('padding:var(--space-0);');
  expect(rule('rounded-xl')).toMatch(/^border-radius:var\(--radius-xl(?:,17\.6px)?\);$/);
  expect(rule('bg-surface-1')).toMatch(/^background-color:var\(--color-surface-1[,)]/);
  expect(rule('bg-[image:var(--gradient-sheen)]')).toBe('background-image:var(--gradient-sheen);');
  expect(rule('border')).toContain('border-width:1px;');
  expect(rule('border-border-hairline')).toMatch(/^border-color:var\(--color-border-hairline[,)]/);
  expect(rule('shadow-[var(--shadow-edge),var(--shadow-elev-1)]')).toContain('--shadow-edge),var(--shadow-elev-1)');
});
