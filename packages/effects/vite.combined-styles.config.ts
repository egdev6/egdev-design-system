import { fileURLToPath } from 'node:url';
import { mergeConfig } from 'vite';
import splitStyles from './vite.styles.config.ts';

export default mergeConfig(splitStyles, {
  build: {
    rolldownOptions: {
      input: fileURLToPath(new URL('./src/styles/combined.css', import.meta.url)),
      output: { assetFileNames: 'combined.css' }
    }
  }
});
