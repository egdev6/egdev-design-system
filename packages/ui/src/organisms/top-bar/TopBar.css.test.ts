// @vitest-environment node
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { beats, buildProductionCss, declared, findEmitted } from '../../test/css-output';
import { topBarLinkVariants, topBarSheetLinkVariants } from './types';

// #698 S4. Pulso nav links are 15px / 600 (pulso.html:96); the shipped TopBar link was text-body-large (20px / 500
// under Pulso). The Pulso register supplies the metrics from its own token pair, approved by the owner (L3 of
// odd/tasks/pulso-698.md): --text-pulso-nav-link for the size and --text-pulso-nav-link--font-weight for the weight.
// Grafito and the compact sheet are unchanged.
const size = '[:root[data-eg-register=pulso]_&]:text-[length:var(--text-pulso-nav-link)]';
const weight = '[:root[data-eg-register=pulso]_&]:[font-weight:var(--text-pulso-nav-link--font-weight)]';

const theme = readFileSync(join(import.meta.dirname, '..', '..', '..', '..', 'tokens', 'src', 'theme.css'), 'utf8');
const pulsoBlocks = [...theme.matchAll(/:root\[data-eg-register="pulso"\][^{]*\{([^{}]*)\}/g)].map(
  (block) => block[1] ?? ''
);
const baseTheme = pulsoBlocks.reduce((text, block) => text.replace(block, ''), theme);
const pulsoTheme = pulsoBlocks.join('\n');
const declaredIn = (scope: string, name: string) =>
  new RegExp(`(?:^|[\\s;{])${name}:\\s*([^;]+);`).exec(scope)?.[1]?.trim();

let css: string;
beforeAll(async () => {
  css = await buildProductionCss();
}, 60_000);

function rule(candidate: string) {
  const emitted = findEmitted(css, candidate);
  expect(emitted, `Missing compiled production rule ${candidate}`).toBeDefined();
  return emitted ?? { offset: 0, selector: '', conditions: [], declarations: '' };
}

describe('TopBar navigation links under the Pulso register (#698 S4)', () => {
  it('resolves the Pulso nav metrics from the Pulso-scoped token pair: 15px and weight 600', () => {
    expect(pulsoBlocks.length).toBeGreaterThan(0);
    expect(declaredIn(pulsoTheme, '--text-pulso-nav-link')).toBe('15px');
    expect(declaredIn(pulsoTheme, '--text-pulso-nav-link--font-weight')).toBe('600');
    // The pair exists only in the Pulso scope: Grafito never resolves it, and its link keeps text-body-large.
    expect(declaredIn(baseTheme, '--text-pulso-nav-link')).toBeUndefined();
    expect(declaredIn(baseTheme, '--text-pulso-nav-link--font-weight')).toBeUndefined();
  });

  it('applies that size and weight to the desktop link only inside the Pulso document root', () => {
    const applied = topBarLinkVariants().split(/\s+/);
    for (const candidate of [size, weight]) {
      expect(applied, candidate).toContain(candidate);
      expect(rule(candidate).selector.startsWith(':root[data-eg-register=pulso] &'), candidate).toBe(true);
      expect(rule(candidate).conditions, candidate).toEqual([]);
    }
    expect(declared(rule(size).declarations, 'font-size')).toBe('var(--text-pulso-nav-link)');
    expect(declared(rule(weight).declarations, 'font-weight')).toBe('var(--text-pulso-nav-link--font-weight)');
    // The Pulso rules out-rank the Grafito body-large utility they replace.
    expect(beats(css, size, 'text-body-large')).toBe(true);
    expect(beats(css, weight, 'text-body-large')).toBe(true);
  });

  it('keeps the Grafito link recipe and the compact sheet links on text-body-large', () => {
    expect(topBarLinkVariants().split(/\s+/)).toContain('text-body-large');
    // The Pulso rules read the dedicated pair, not the row-label tokens the dock rows use.
    const scoped = topBarLinkVariants()
      .split(/\s+/)
      .filter((candidate) => candidate.includes('data-eg-register=pulso'));
    expect(scoped.join(' ')).not.toContain('--text-row-label');
    expect(scoped.join(' ')).not.toContain('--text-label-default--font-weight');
    const sheet = topBarSheetLinkVariants().split(/\s+/);
    expect(sheet).toContain('text-body-large');
    expect(sheet.filter((candidate) => candidate.includes('data-eg-register'))).toEqual([]);
    expect(declared(rule('text-body-large').declarations, 'font-size')).toContain('var(--text-body-large');
  });
});
