// @vitest-environment node
import { expect, it } from 'vitest';
import { heavyTestTimeoutMs } from '../test/timeouts';

// #513. A test file that does no heavy work keeps the strict Vitest default (5 s), or 30 s under the pre-push
// run, so a hung test still fails quickly. Nothing in this file compiles or spawns, which keeps it light.
it('keeps the strict default timeout for a test file that does no heavy work', ({ task }) => {
  expect(task.timeout).toBeLessThan(heavyTestTimeoutMs);
  expect([5_000, 30_000]).toContain(task.timeout);
});
