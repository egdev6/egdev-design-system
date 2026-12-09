// @vitest-environment node
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';

const root = fileURLToPath(new URL('../../../../', import.meta.url));

it('keeps the public command running the full Vitest suite', () => {
  const result = spawnSync('pnpm', ['run', 'test', '--help'], {
    cwd: root,
    encoding: 'utf8'
  });
  expect(result.error).toBeUndefined();
  expect(result.status).toBe(0);
  expect(result.stderr).toBe('');
  expect(result.stdout).toMatch(/^> vitest run --help$/m);
  expect(result.stdout).toContain('Usage:');
});

it.each([
  { name: 'local', ci: '', workers: 2 },
  { name: 'CI', ci: 'true', workers: 4 }
])('uses $workers Vitest workers in a four-core $name environment', ({ ci, workers }) => {
  // Fix the simulated core count so the CI expectation also detects a two-worker cap on small machines.
  const probe = `
    import os from 'node:os';
    import { syncBuiltinESMExports } from 'node:module';
    os.availableParallelism = () => 4;
    syncBuiltinESMExports();
    const { resolveConfig } = await import('vitest/node');
    const { vitestConfig } = await resolveConfig(
      { watch: false },
      { configLoader: 'native', envDir: false, logLevel: 'silent' }
    );
    console.log(vitestConfig.maxWorkers);
  `;
  const env = { ...process.env };
  if (ci) {
    env.CI = ci;
  } else {
    delete env.CI;
  }
  delete env.VITEST_MAX_WORKERS;
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', probe], {
    cwd: root,
    env,
    encoding: 'utf8'
  });
  expect(result.error).toBeUndefined();
  expect(result.status).toBe(0);
  expect(result.stderr).toBe('');
  expect(result.stdout).toBe(`${workers}\n`);
});
