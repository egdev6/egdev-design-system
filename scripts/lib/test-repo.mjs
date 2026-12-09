import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

export function testRepo(t, scripts) {
  const root = mkdtempSync(join(tmpdir(), 'egdev-tool-test-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const withParent = (path) => {
    const target = join(root, path);
    mkdirSync(dirname(target), { recursive: true });
    return target;
  };
  for (const script of scripts) {
    const source = new URL(`../${script}`, import.meta.url);
    if (existsSync(source)) {
      copyFileSync(source, withParent(`scripts/${script}`));
    }
  }
  return {
    root,
    path: (path) => join(root, path),
    write: (path, data) => writeFileSync(withParent(path), data),
    read: (path) => readFileSync(join(root, path), 'utf8'),
    exists: (path) => existsSync(join(root, path)),
    run(script, ...args) {
      const result = spawnSync(process.execPath, [`scripts/${script}`, ...args], { cwd: root, encoding: 'utf8' });
      if (result.error) {
        throw result.error;
      }
      return { status: result.status, stdout: result.stdout, stderr: result.stderr };
    }
  };
}
