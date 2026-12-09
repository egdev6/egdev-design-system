import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';
import { minifyWhitespace } from '../../scripts/lib/css-minify-whitespace.mjs';

const stylesheet = 'styles.css';

// Bundle CSS separately so the JavaScript entry remains usable in Node SSR.
export default defineConfig({
  plugins: [
    tailwindcss({ optimize: false }),
    {
      name: 'egdev:compact-shipped-css',
      generateBundle: {
        order: 'post',
        handler(_options, bundle) {
          const asset = bundle[stylesheet];
          if (asset?.type !== 'asset') {
            throw new Error(`Missing compiled ${stylesheet}`);
          }
          const css = typeof asset.source === 'string' ? asset.source : Buffer.from(asset.source).toString('utf8');
          asset.source = minifyWhitespace(css);
        }
      }
    }
  ],
  build: {
    minify: false,
    cssMinify: false,
    // The library build already emitted JavaScript and declarations into dist.
    emptyOutDir: false,
    outDir: 'dist',
    rolldownOptions: {
      input: fileURLToPath(new URL('./src/styles/compiled.css', import.meta.url)),
      output: { assetFileNames: stylesheet }
    }
  }
});
