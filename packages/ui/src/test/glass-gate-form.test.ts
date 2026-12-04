// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// #698 S1. A negated or `no-preference` reduced-transparency gate evaluates to false in browsers that do not
// implement the feature (Firefox), so glass never applied there. Shipped recipes use the positive form only:
// glass by default, `(prefers-reduced-transparency: reduce)` restores the opaque fallback.
const src = fileURLToPath(new URL('..', import.meta.url));
const sourceExtensions = /\.(?:ts|tsx|css|mdx)$/;
const testFile = /\.test\.(?:ts|tsx)$/;
const negatedGate = /\bnot\b[\s(]*prefers-reduced-transparency/;
const assumedValueGate = /prefers-reduced-transparency:\s*no-preference/;

function walk(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      return walk(path);
    }
    return sourceExtensions.test(entry.name) && !testFile.test(entry.name) ? [path] : [];
  });
}

// Tailwind class strings spell spaces as underscores: `not_(prefers-reduced-transparency:reduce)`.
const offending = (text: string) => {
  const normalized = text.replaceAll('_', ' ');
  return negatedGate.test(normalized) || assumedValueGate.test(normalized);
};

describe('Pulso glass gate form (#698 S1)', () => {
  it('recognizes the negated and no-preference forms in class strings and CSS, but not the positive form', () => {
    for (const bad of [
      '[@media_(not_(prefers-reduced-transparency:reduce))_and_(not_(forced-colors:active))]:bg-bg-glass',
      '[@media_not_(prefers-reduced-transparency:reduce)]:[@supports(background-color:rgba(0,0,0,.62))]:border-0',
      '@media (not (prefers-reduced-transparency: reduce)) and (not (forced-colors: active)) {',
      '@media not (prefers-reduced-transparency: reduce) {',
      '[@media(prefers-reduced-transparency:no-preference)]:bg-bg-glass'
    ]) {
      expect(offending(bad), bad).toBe(true);
    }
    for (const good of [
      '[@media(prefers-reduced-transparency:reduce)]:bg-surface-2',
      '@media (prefers-reduced-transparency: reduce) {',
      '[@media(prefers-reduced-transparency:reduce),(forced-colors:active)]:backdrop-filter-none',
      '[@media_not_(forced-colors:active)]:[:root[data-eg-register=pulso]_&]:shadow-[var(--shadow-focus)]'
    ]) {
      expect(offending(good), good).toBe(false);
    }
  });

  it('scans the shipped UI sources', () => {
    const files = walk(src);
    expect(files.length).toBeGreaterThan(100);
    expect(files.some((file) => file.endsWith(join('primitives', 'surface', 'types.ts')))).toBe(true);
  });

  it('keeps every shipped recipe free of a negated or no-preference reduced-transparency gate', () => {
    const offenders = walk(src).flatMap((file) =>
      readFileSync(file, 'utf8')
        .split('\n')
        .flatMap((line, index) => (offending(line) ? [`${relative(src, file)}:${index + 1}`] : []))
    );
    expect(offenders).toEqual([]);
  });
});
