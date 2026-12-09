import { storybookTest } from '@storybook/addon-vitest/vitest-plugin';
import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';

process.env.STORYBOOK_DISABLE_TELEMETRY = '1';

// Keep the Chromium story gate separate from the jsdom unit suite.
export default defineConfig({
  plugins: [storybookTest()],
  test: {
    name: 'storybook',
    browser: {
      enabled: true,
      headless: true,
      provider: playwright(),
      instances: [{ browser: 'chromium' }]
    }
  }
});
