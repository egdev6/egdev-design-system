// @vitest-environment node
import { build } from 'vite';
import { expect, it } from 'vitest';
import stylesConfig from '../../../vite.styles.config';

it('compiles WebTemplate host clearance with a Pulso-only reset from production sources', async () => {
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

  const css = String(stylesheet.source);
  expect(css).toMatch(
    /(?:^|[{}])\s*\.min-h-\\\[var\\\(--nav-height\\\)\\\]\s*\{\s*min-height:\s*var\(--nav-height\);\s*\}/
  );
  const scopedClass = String.raw`.\[\:root\[data-eg-register\=pulso\]_\&\]\:min-h-0`;
  const start = css.indexOf(scopedClass);
  expect(start, 'Missing the compiled Pulso clearance reset').toBeGreaterThanOrEqual(0);
  const boundary = Math.max(css.lastIndexOf('{', start), css.lastIndexOf('}', start));
  expect(css.slice(boundary + 1, start)).toMatch(/^\s*:root\[data-eg-register=(?:"pulso"|pulso)\]\s+$/);
  expect(css.slice(start + scopedClass.length, css.indexOf('}', start) + 1)).toMatch(
    /^\s*\{\s*min-height:\s*(?:var\(--space-0\)|0(?:px)?)\s*;\s*\}$/
  );
}, 30_000);
