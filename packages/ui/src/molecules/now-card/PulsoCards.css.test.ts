// @vitest-environment node
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { build } from 'vite';
import { beforeAll, describe, expect, it } from 'vitest';

const pulso = ':root[data-eg-register=pulso]';
const scoped = `[:root[data-eg-register=pulso]_&]`;
const wide = `[@media(width>760px)]:${scoped}`;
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
  css = stylesheet.source.toString().replaceAll('data-eg-register="pulso"', 'data-eg-register=pulso');
}, 30_000);

function emitted(candidate: string, selector: string, declaration: RegExp) {
  const escaped = `.${candidate.replace(/[^\w-]/g, '\\$&')}`;
  const fullSelector = selector.replaceAll('&', () => escaped);
  const offset = css.indexOf(`${fullSelector} {`);
  expect(offset, `Missing production rule for ${candidate}`).toBeGreaterThanOrEqual(0);
  const opening = css.indexOf('{', offset);
  const closing = css.indexOf('}', opening);
  expect(css.slice(opening + 1, closing)).toMatch(declaration);
  return offset;
}

function isWideRule(offset: number) {
  for (const match of css.matchAll(/@media\s*\(width\s*>\s*760px\)\s*\{/g)) {
    if (match.index >= offset) {
      continue;
    }
    let depth = 1;
    let cursor = match.index + match[0].length;
    for (; depth > 0 && cursor < offset; cursor++) {
      depth += css[cursor] === '{' ? 1 : css[cursor] === '}' ? -1 : 0;
    }
    if (depth > 0 && cursor === offset) {
      return true;
    }
  }
  return false;
}

describe('Pulso card production CSS', () => {
  it('emits a transparent NowCard footer with only a white separator on the glass body', () => {
    const foot = '[:root[data-eg-register=pulso]_.eg-now-card_&]';
    const selector = `${pulso} .eg-now-card &`;
    emitted(`${foot}:bg-transparent`, selector, /background-color:\s*transparent/);
    emitted(`${foot}:border-t-border-subtle`, selector, /border-top-color:\s*var\(--color-border-subtle[,)]/);
  });

  it('emits the TerminalCard width as a scoped default, not a host-overriding ceiling', () => {
    emitted(
      '[:where(:root[data-eg-register=pulso]_&)]:w-[min(100%,var(--container-pulso-terminal))]',
      `:where(${pulso} &)`,
      /(?:^|;)\s*width:\s*min\(100%,\s*var\(--container-pulso-terminal\)\)\s*;/
    );
  });

  it('flattens the TerminalCard bar and leaves only its bottom line', () => {
    const bar = '[:root[data-eg-register=pulso]_.eg-terminal-card_&]';
    const selector = `${pulso} .eg-terminal-card &`;
    emitted(`${bar}:bg-transparent`, selector, /background-color:\s*transparent/);
    emitted(`${bar}:bg-none`, selector, /background-image:\s*none/);
    emitted(`${bar}:shadow-none`, selector, /--tw-shadow:\s*0 0 #0000/);
    emitted(`${bar}:border-x-0`, selector, /border-inline-width:\s*0/);
    emitted(`${bar}:border-t-0`, selector, /border-top-width:\s*0/);
    emitted(`${bar}:border-b-border-subtle`, selector, /border-bottom-color:\s*var\(--color-border-subtle[,)]/);
  });

  it('flattens the CommunityCard band and applies its wide sizing only above 760px', () => {
    const selector = `${pulso} &`;
    emitted(`${scoped}:bg-transparent`, selector, /background-color:\s*transparent/);
    emitted(`${scoped}:border-0`, selector, /border-width:\s*0/);
    emitted(`${scoped}:h-auto`, selector, /height:\s*auto/);
    emitted('[:root[data-eg-register=pulso]_&:empty]:hidden', `${selector}:empty`, /display:\s*none/);
    const narrowPadding = emitted(`${scoped}:p-6`, selector, /padding:\s*var\(--space-6[,)]/);
    const padding = emitted(`${wide}:p-8`, selector, /padding:\s*var\(--space-8[,)]/);
    const minimum = emitted(
      `${wide}:min-h-[calc(var(--space-16)+var(--space-2))]`,
      selector,
      /min-height:\s*calc\(var\(--space-16\)\s*\+\s*var\(--space-2\)\)/
    );
    expect(isWideRule(padding)).toBe(true);
    expect(padding).toBeGreaterThan(narrowPadding);
    expect(isWideRule(minimum)).toBe(true);
  });

  it('emits the CommunityCard title leading and limits copy styles to direct paragraphs', () => {
    const paragraph = '[:root[data-eg-register=pulso]_&>p]';
    const selector = `${pulso} & > p`;
    emitted(
      `${scoped}:leading-(--leading-pulso-community-title)`,
      `${pulso} &`,
      /var\(--leading-pulso-community-title\)/
    );
    emitted(
      `${paragraph}:max-w-(--measure-pulso-community-copy)`,
      selector,
      /max-width:\s*var\(--measure-pulso-community-copy\)/
    );
    emitted(`${paragraph}:font-sans`, selector, /font-family:\s*var\(--font-sans[,)]/);
    emitted(
      `${paragraph}:font-(weight:--text-body-muted--font-weight)`,
      selector,
      /font-weight:\s*var\(--text-body-muted--font-weight\)/
    );
    emitted(`${paragraph}:leading-(--leading-pulso-community-copy)`, selector, /var\(--leading-pulso-community-copy\)/);
  });
});
