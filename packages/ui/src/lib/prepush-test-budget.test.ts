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
  it('runs tests changed against origin/main through pnpm test with the 30 s default timeouts', () => {
    const result = spawnSync('pnpm', ['run', 'test:prepush', '--help'], { cwd: root, encoding: 'utf8' });
    expect(result.error).toBeUndefined();
    expect(result.status).toBe(0);
    expect(result.stderr).toBe('');
    const args = '--changed=origin/main --passWithNoTests --testTimeout=30000 --hookTimeout=30000 --help';
    const lines = result.stdout.split(/\r?\n/);
    expect(lines).toContain(`> pnpm test ${args}`);
    expect(lines).toContain(`> vitest run ${args}`);
    expect(result.stdout).toContain('Usage:');
  });

  it('is the command the pre-push hook runs', () => {
    expect(read('lefthook.yml')).toMatch(/^pre-push:\n {2}commands:\n {4}test:\n {6}run: pnpm test:prepush$/m);
  });

  it('leaves the plain command and CI on the strict defaults', () => {
    expect(JSON.parse(read('package.json')).scripts.test).toBe('vitest run');
    expect(read('vitest.config.ts')).not.toMatch(/testTimeout|hookTimeout/);
    const workflow = read('.github/workflows/build-and-test.yml');
    expect(workflow).toMatch(/^ {8}run: pnpm test$/m);
    expect(workflow).not.toContain('test:prepush');
    expect(workflow).not.toContain('--testTimeout');
  });
});
