import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const packArguments = (directory) => ['release:pack', '--out-dir', directory];

export function withPackDirectory(use) {
  const directory = mkdtempSync(join(tmpdir(), 'egdev-release-pack-'));
  try {
    return use(directory);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

export function runChecked(spawn, command, args, { root, stdout, stderr }) {
  const result = spawn(command, args, { cwd: root, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
  if (result.stdout) {
    stdout(result.stdout);
  }
  if (result.stderr) {
    stderr(result.stderr);
  }
  if (result.error || result.status !== 0) {
    const reason = result.error?.message ?? (result.signal ? `signal ${result.signal}` : `exit ${result.status}`);
    const words = args.slice(0, command === 'gh' ? 2 : 1);
    throw new Error(`${command} ${words.join(' ')} failed (${reason}).`);
  }
}
