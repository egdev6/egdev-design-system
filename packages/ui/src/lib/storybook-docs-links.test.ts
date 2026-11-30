import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';

// Storybook is published under a GitHub Pages project subpath (/egdev-design-system/).
// Internal docs links leave the preview iframe with target="_top", so they must stay
// relative to the Storybook root: "./?path=…" works locally and under the subpath,
// while a root-absolute "/?path=…" escapes to the Pages host root and returns 404.
const docsDir = resolve(import.meta.dirname, '../../../../docs/storybook');
const pages = readdirSync(docsDir)
  .filter((file) => file.endsWith('.mdx'))
  .map((file) => [file, readFileSync(resolve(docsDir, file), 'utf8')] as const);

it('finds the Storybook docs pages', () => {
  expect(pages.length).toBeGreaterThan(0);
});

it.each(pages)('%s uses subpath-safe internal links', (_file, source) => {
  const hrefs = [...source.matchAll(/href=["']([^"']*\?path=[^"']*)["']/g)].map((match) => match[1]);
  expect(hrefs.filter((href) => !href?.startsWith('./?path=/'))).toEqual([]);
});

// Static assets (staticDirs) resolve the same way: "./brand/…" is safe, "/brand/…" is not.
it.each(pages)('%s uses no root-absolute src or href', (_file, source) => {
  const rootAbsolute = [...source.matchAll(/\b(?:src|href)=["'](\/(?!\/)[^"']*)["']/g)].map((match) => match[1]);
  expect(rootAbsolute).toEqual([]);
});
