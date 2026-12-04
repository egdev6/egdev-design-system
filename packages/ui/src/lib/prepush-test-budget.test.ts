// @vitest-environment node
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// #513. The pre-push hook runs on a developer machine that may be loaded, so it relaxes the default test and
// hook timeouts. CI and the plain command keep Vitest's strict defaults (docs/decisions/test-timeout-budget.md).
const root = fileURLToPath(new URL('../../../../', import.meta.url));
const read = (path: string) => readFileSync(join(root, path), 'utf8');

describe('pre-push test run', () => {
  it('runs the full suite through pnpm test with a 30 s default test and hook timeout', () => {
    const result = spawnSync('pnpm', ['run', 'test:prepush', '--help'], { cwd: root, encoding: 'utf8' });
    expect(result.error).toBeUndefined();
    expect(result.status).toBe(0);
    expect(result.stderr).toBe('');
    expect(result.stdout).toMatch(/^> pnpm test --testTimeout=30000 --hookTimeout=30000 --help$/m);
    // The worker cap is inherited from `pnpm test`, not repeated.
    expect(result.stdout).toMatch(/^> vitest run --maxWorkers=2 --testTimeout=30000 --hookTimeout=30000 --help$/m);
    expect(result.stdout).toContain('Usage:');
  });

  it('is the command the pre-push hook runs', () => {
    expect(read('lefthook.yml')).toMatch(/^pre-push:\n {2}commands:\n {4}test:\n {6}run: pnpm test:prepush$/m);
  });

  it('leaves the plain command and CI on the strict defaults', () => {
    expect(JSON.parse(read('package.json')).scripts.test).toBe('vitest run --maxWorkers=2');
    expect(read('vitest.config.ts')).not.toMatch(/testTimeout|hookTimeout/);
    const workflow = read('.github/workflows/build-and-test.yml');
    expect(workflow).toMatch(/^ {8}run: pnpm test$/m);
    expect(workflow).not.toContain('test:prepush');
    expect(workflow).not.toContain('--testTimeout');
  });
});
