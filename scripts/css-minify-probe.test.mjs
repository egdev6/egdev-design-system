import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const probe = fileURLToPath(new URL('./css-minify-probe.mjs', import.meta.url));

function check(candidate, stdout) {
  const result = spawnSync(process.execPath, [probe, '--check', candidate], { encoding: 'utf8', timeout: 120_000 });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.equal(result.stderr, '');
  assert.equal(result.stdout, stdout);
}

test('byte-identical unminified CSS has zero computed-value differences on three independent comparisons', () => {
  check('identity', 'identity: 0 differences on each of 3 comparisons\n');
});

test('structural whitespace compaction preserves every sampled computed value', () => {
  check('whitespace', 'whitespace: 0 differences\n');
});

test('shipped styles.css is smaller than the unminified build and preserves every sampled computed value', () => {
  check('shipped', 'shipped: 0 differences\n');
});
