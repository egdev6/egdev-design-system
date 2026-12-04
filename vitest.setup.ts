import '@testing-library/jest-dom/vitest';
import { readFileSync } from 'node:fs';
import { expect, vi } from 'vitest';
import { heavyTestTimeoutMs, isHeavyTestSource } from '@/test/timeouts';

// A test file that compiles (TypeScript programs, docgen, production CSS) or spawns a process gets the shared heavy
// budget for its tests and hooks, so a loaded machine cannot reject a correct result that arrived late. Vitest
// resets the config after each file. See docs/decisions/test-timeout-budget.md.
const testPath = expect.getState().testPath;
if (testPath && isHeavyTestSource(readFileSync(testPath, 'utf8'))) {
  vi.setConfig({ testTimeout: heavyTestTimeoutMs, hookTimeout: heavyTestTimeoutMs });
}
