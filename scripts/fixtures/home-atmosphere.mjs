import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { renderToString } from 'react-dom/server';
import { build, createServer } from 'vite';

// Runs inside the installed tarball consumer. The host art is compiled separately
// from the native path and is not taken from any package's published stylesheet.
writeFileSync(
  'home-entry.tsx',
  `import { HomeTemplate } from '@egdev/effects';
import { hydrateRoot } from 'react-dom/client';
import { ReadingSections, readingZones } from './reading-atmosphere';
export function scene(accent) {
  return <HomeTemplate zoneTable={readingZones}><ReadingSections accent={accent} /></HomeTemplate>;
}
if (typeof document !== 'undefined') {
  const host = document.querySelector('body > div');
  hydrateRoot(host, scene(host.dataset.accent === 'true'));
}`
);
const output = 'home-atmosphere';
const buildEntry = (input, file, plugins = []) =>
  build({
    configFile: false,
    logLevel: 'error',
    plugins,
    build: {
      outDir: output,
      emptyOutDir: false,
      rolldownOptions: { input, output: { assetFileNames: file, entryFileNames: file } }
    }
  });
await buildEntry('reading-atmosphere.css', 'host.css', [tailwindcss()]);
await buildEntry('home-entry.tsx', 'scene.js');

for (const [file, subpath] of [
  ['tokens.css', '@egdev/tokens/tokens.css'],
  ['ui.css', '@egdev/ui/styles.css'],
  ['effects.css', '@egdev/effects/styles.css']
]) {
  copyFileSync(fileURLToPath(import.meta.resolve(subpath)), `${output}/${file}`);
}
copyFileSync('dist-tw/tailwind.css', `${output}/tailwind.css`);
writeFileSync(`${output}/document.css`, 'body { margin: 0; background-color: var(--color-bg-canvas); }');

const vite = await createServer({ configFile: false, server: { middlewareMode: true, ws: false }, appType: 'custom' });
try {
  const { scene } = await vite.ssrLoadModule('/home-entry.tsx');
  for (const [mode, sheets] of [
    ['native', ['tokens.css', 'ui.css', 'effects.css']],
    ['tailwind', ['tailwind.css']]
  ]) {
    mkdirSync(`${output}/${mode}`);
    const css = [...sheets, 'host.css', 'document.css']
      .map((file) => `<link rel="stylesheet" href="/${file}">`)
      .join('');
    for (const [name, register, accent] of [
      ['default', '', false],
      ['grafito', 'grafito', true],
      ['missing-register', '', true],
      ['unknown', 'future', true],
      ['nested', '', true],
      ['baseline', 'pulso', false],
      ['baseline-no-js', 'pulso', false],
      ['reading', 'pulso', true],
      ['no-js', 'pulso', true]
    ]) {
      const root = register ? ` data-eg-register="${register}"` : '';
      const nested = name === 'nested' ? ' data-eg-register="pulso"' : '';
      const script = name.endsWith('no-js') ? '' : '<script type="module" src="/scene.js"></script>';
      writeFileSync(
        `${output}/${mode}/${name}.html`,
        `<!doctype html><html lang="en"${root}><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Reading atmosphere</title>${css}<body><div data-accent="${accent}"${nested}>${renderToString(scene(accent))}</div>${script}</body></html>`
      );
    }
  }
} finally {
  await vite.close();
}
