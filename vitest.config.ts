import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react-swc';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./packages/ui/src', import.meta.url)) }
  },
  test: {
    maxWorkers: process.env.CI ? '100%' : 2,
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./vitest.setup.ts'],
    include: ['packages/*/src/**/*.test.{ts,tsx}'],
    css: false,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      include: ['packages/ui/src/**/*.{ts,tsx}'],
      exclude: ['**/*.stories.*', '**/*.test.*', '**/index.ts']
    }
  }
});
