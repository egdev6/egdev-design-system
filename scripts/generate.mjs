import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkCatalog, checkMcp, checkTokens } from './lib/generate-checks.mjs';

const defaultRoot = fileURLToPath(new URL('../', import.meta.url));
// Catalog data feeds the artifact; the reference and the README examples use that artifact in turn.
const steps = [
  ['packages/tokens/dist/tokens.css', ['tokens'], checkTokens],
  ['docs/catalog.json and docs/CATALOGO.md', ['catalog'], checkCatalog],
  ['docs/prop-naming.md', ['props:docs'], ['props:check']],
  ['packages/system/design-system.json', ['artifact', '--write'], ['artifact', '--check']],
  ['packages/system/system.md', ['system:docs'], ['system:check']],
  ['packages/mcp/README.md', ['mcp:readme'], checkMcp]
];

export async function runCli(
  args,
  {
    root = defaultRoot,
    spawn = spawnSync,
    buildTokens,
    checkMcpReadme,
    stdout = (text) => process.stdout.write(text),
    stderr = (text) => process.stderr.write(text)
  } = {}
) {
  const checking = args.length === 1 && args[0] === '--check';
  if (!checking && args.length !== 0) {
    stderr('Usage: pnpm generate | pnpm generate:check\n');
    return 1;
  }

  let scratch;
  try {
    if (checking) {
      scratch = mkdtempSync(join(tmpdir(), 'egdev-generate-'));
    }
    for (const [artifact, write, check] of steps) {
      const exec = (command, argv) => {
        const result = spawn(command, argv, { cwd: root, encoding: 'utf8' });
        if (result.error || result.status !== 0) {
          const details = [result.error?.message, result.stdout?.trim(), result.stderr?.trim()].filter(Boolean);
          const failure = result.signal ? `signal ${result.signal}` : `exit ${result.status}`;
          throw new Error(`${artifact}: ${details.join('\n') || `${command} failed (${failure}).`}`);
        }
        if (!checking) {
          if (result.stdout) {
            stdout(result.stdout);
          }
          if (result.stderr) {
            stderr(result.stderr);
          }
        }
      };
      if (checking && typeof check === 'function') {
        await check({ root, scratch, exec, buildTokens, checkMcpReadme });
      } else {
        exec('pnpm', checking ? check : write);
      }
    }
    stdout(checking ? 'Generated artifacts are up to date.\n' : 'Generated all artifacts.\n');
    return 0;
  } catch (error) {
    stderr(`${error.message}\n`);
    return 1;
  } finally {
    if (scratch) {
      rmSync(scratch, { recursive: true, force: true });
    }
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = await runCli(process.argv.slice(2));
}
