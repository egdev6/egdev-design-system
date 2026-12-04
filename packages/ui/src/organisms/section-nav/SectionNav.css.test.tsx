import { resolve } from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import { render, screen, within } from '@testing-library/react';
import { build } from 'vite';
import { beforeAll, describe, expect, it } from 'vitest';
import { SectionNav } from '../../index';

// #698 S6: the open index shows the Pixel and the zone number with the Pulso row finish. Each check reads the
// public DOM and the production scan, so a utility that Tailwind does not emit, or emits on another selector,
// fails here even when the class string looks right.
const pulso = '[:root[data-eg-register=pulso]_&]';
const pulsoSelector = ':root[data-eg-register=pulso] &';
const props = {
  label: 'Sections',
  disclosureLabel: 'Open sections',
  nextLabel: 'Go to Gamma',
  items: [
    { id: 'a', label: 'Alpha', href: '#alpha' },
    { id: 'b', label: 'Beta', href: '#beta' },
    { id: 'c', label: 'Gamma', href: '#gamma' }
  ],
  activeId: 'b',
  value: 50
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
      rolldownOptions: { input: resolve(import.meta.dirname, '../../styles/compiled.css') }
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

function emitted(candidate: string) {
  const escaped = `.${candidate.replace(/[^\w-]/g, '\\$&')}`;
  const offset = css.indexOf(escaped);
  expect(offset, `Missing compiled production rule ${candidate}`).toBeGreaterThanOrEqual(0);
  const start = css.lastIndexOf('\n', offset) + 1;
  const opening = css.indexOf('{', offset);
  const selector = css.slice(start, opening).trim().replace(escaped, '&').replaceAll('"', '').replaceAll(', ', ',');
  const guards = [...css.slice(0, start).matchAll(/^[\t ]*(@(?:media|supports)[^{}]+)\{/gm)]
    .filter((rule) => closingBrace(rule.index + rule[0].length - 1) > opening)
    .map((rule) => rule[1]?.replace(/\s/g, ''));
  return { offset, selector, guards, declarations: css.slice(opening + 1, closingBrace(opening)) };
}

async function openIndex() {
  render(<SectionNav {...props} defaultOpen={true} />);
  const index = within(await screen.findByRole('dialog', { name: props.label }));
  return { rows: index.getAllByRole('link'), current: index.getByRole('link', { name: '02 Beta' }) };
}

describe('SectionNav Pulso index rows production CSS (#698 S6)', () => {
  it('SN5-04 emits the row radius, inset and ink for the Pulso register only', async () => {
    const { current: row } = await openIndex();
    for (const [utility, declaration] of [
      [`${pulso}:rounded-md`, /border-radius:\s*var\(--radius-md[,)]/],
      [`${pulso}:px-3`, /padding-inline:\s*var\(--space-3[,)]/],
      [`${pulso}:py-2`, /padding-block:\s*var\(--space-2[,)]/],
      [`${pulso}:text-fg-secondary`, /(?:^|[\s;])color:\s*var\(--color-fg-secondary[,)]/]
    ] as const) {
      expect(row, utility).toHaveClass(utility);
      const rule = emitted(utility);
      expect(rule.selector, utility).toBe(pulsoSelector);
      expect(rule.guards, utility).toEqual([]);
      expect(rule.declarations, utility).toMatch(declaration);
    }
  });

  it('SN5-04 keeps the current row white, with a system twin that is emitted later on the same selector', async () => {
    const { current: row } = await openIndex();
    const white = `${pulso}:aria-[current=location]:text-fg-default`;
    const system = `forced-colors:${pulso}:aria-[current=location]:text-[color:LinkText]`;
    const ink = `${pulso}:text-fg-secondary`;
    expect(row).toHaveClass(white, system);
    const base = emitted(white);
    expect(base.selector).toBe(`${pulsoSelector}[aria-current=location]`);
    expect(base.guards).toEqual([]);
    expect(base.declarations).toMatch(/(?:^|[\s;])color:\s*var\(--color-fg-default[,)]/);
    const forced = emitted(system);
    expect(forced.selector).toBe(base.selector);
    expect(forced.guards).toEqual(['@media(forced-colors:active)']);
    expect(forced.declarations).toMatch(/color:\s*LinkText/i);
    expect(forced.offset).toBeGreaterThan(base.offset);
    // The current rule is more specific than the resting ink, which it must beat.
    expect(emitted(ink).selector).toBe(pulsoSelector);
  });

  it('SN5-04 emits the row name without the 0.08em tracking', async () => {
    const { current: row } = await openIndex();
    const utility = `${pulso}:tracking-(--text-label-default--letter-spacing)`;
    expect(within(row).getByText('Beta')).toHaveClass(utility);
    const rule = emitted(utility);
    expect(rule.selector).toBe(pulsoSelector);
    expect(rule.guards).toEqual([]);
    expect(rule.declarations).toMatch(/letter-spacing:\s*var\(--text-label-default--letter-spacing[,)]/);
  });

  it('SN5-05 emits the 41px row minimum only inside @media (pointer: fine), above the 56px minimum', async () => {
    const { rows } = await openIndex();
    const utility = `${pulso}:pointer-fine:min-h-(--size-pulso-dock-row-min)`;
    for (const row of rows) {
      expect(row, utility).toHaveClass('min-h-14', utility);
    }
    const border = `${pulso}:box-border`;
    for (const row of rows) {
      expect(row, border).toHaveClass(border);
    }
    // The inset lives inside the minimum, so the rendered row is 41px (fine) or 56px (touch) in a document
    // without a border-box reset; the library ships no preflight.
    const sizing = emitted(border);
    expect(sizing.selector).toBe(pulsoSelector);
    expect(sizing.guards).toEqual([]);
    expect(sizing.declarations).toMatch(/box-sizing:\s*border-box/);
    const fine = emitted(utility);
    expect(fine.selector).toBe(pulsoSelector);
    expect(fine.guards).toEqual(['@media(pointer:fine)']);
    expect(fine.declarations).toMatch(/min-height:\s*var\(--size-pulso-dock-row-min[,)]/);
    // Touch keeps the 56px minimum: the base utility is not scoped to a pointer type, and the Pulso rule
    // is more specific, so it wins only where the media query matches.
    const touch = emitted('min-h-14');
    expect(touch.guards).toEqual([]);
    expect(touch.declarations).toMatch(/min-height:\s*var\(--space-14[,)]/);
    expect(fine.selector.startsWith(':root[data-eg-register=pulso] ')).toBe(true);
    expect(touch.selector).toBe('&');
  });

  it('SN5-04 emits no hiding rule for the Pixel or the zone number of any row', async () => {
    const { rows } = await openIndex();
    const parts = rows.flatMap((row) => [row.querySelector('.eg-pixel'), within(row).getByText(/^\d+$/)]);
    expect(parts).toHaveLength(6);
    for (const part of parts) {
      for (const utility of [...(part?.classList ?? [])].filter((name) => name.includes('data-eg-register=pulso'))) {
        const { declarations } = emitted(utility);
        expect(declarations, utility).not.toMatch(/display:\s*none/);
        expect(declarations, utility).not.toMatch(/position:\s*absolute/);
        expect(declarations, utility).not.toMatch(/clip(?:-path)?:\s*(?:rect|inset)/);
      }
    }
  });
});
