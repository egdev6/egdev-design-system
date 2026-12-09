import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react-swc';
import { defineConfig, type Plugin } from 'vite';
import dts from 'vite-plugin-dts';

function preserveClientDirectives(): Plugin {
  const clientModules = new Set<string>();
  return {
    name: 'egdev:preserve-client-directives',
    apply: 'build',
    enforce: 'pre',
    transform(code, id) {
      const directive = /^(?:'use client'|"use client");/.exec(code);
      if (!directive) {
        clientModules.delete(id);
        return;
      }
      clientModules.add(id);
      // Rolldown drops module directives while bundling. Re-emit this one on its own chunk.
      return code.slice(directive[0].length);
    },
    banner(chunk) {
      return chunk.moduleIds.some((id) => clientModules.has(id)) ? "'use client';" : '';
    }
  };
}

export default defineConfig({
  plugins: [
    preserveClientDirectives(),
    react(),
    dts({
      // Align TypeScript 6's emit root with the plugin's source root and public exports.
      compilerOptions: { rootDir: fileURLToPath(new URL('./src', import.meta.url)) },
      include: ['src'],
      // src/test holds shared test helpers (not test files); they must not ship as declarations.
      exclude: ['src/**/*.test.{ts,tsx}', 'src/**/*.stories.{ts,tsx}', 'src/test/**'],
      tsconfigPath: './tsconfig.json'
    })
  ],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  build: {
    lib: { entry: 'src/index.ts', formats: ['es'], fileName: 'index' },
    rolldownOptions: {
      external: [
        /^react($|\/)/,
        /^react-dom($|\/)/,
        /^@radix-ui\//,
        'class-variance-authority',
        'clsx',
        'tailwind-merge'
      ],
      output: {
        preserveModules: true,
        preserveModulesRoot: 'src',
        entryFileNames: '[name].js',
        chunkFileNames: '[name].js'
      }
    }
  }
});
