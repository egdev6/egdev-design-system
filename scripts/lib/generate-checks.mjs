import { copyFileSync, mkdirSync, readFileSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { runCli as mcpReadmeCli } from '../mcp-readme-examples.mjs';

const tokensCss = 'packages/tokens/dist/tokens.css';

function compareFile(root, scratch, path, optional = false) {
  const generated = readFileSync(join(scratch, path));
  let current;
  try {
    current = readFileSync(join(root, path));
  } catch (error) {
    if (error.code !== 'ENOENT') {
      throw error;
    }
    if (optional) {
      return;
    }
  }
  if (!current?.equals(generated)) {
    throw new Error(`${path} is ${current ? 'stale' : 'missing'}; run pnpm generate.`);
  }
}

async function viteBuild(config) {
  const { build } = await import('vite');
  await build(config);
}

export async function checkTokens({ root, scratch, buildTokens = viteBuild }) {
  const packageRoot = join(root, 'packages/tokens');
  try {
    await buildTokens({
      root: packageRoot,
      configFile: join(packageRoot, 'vite.config.ts'),
      // The native loader does not write a bundled config to node_modules/.vite-temp.
      configLoader: 'native',
      envFile: false,
      cacheDir: join(scratch, 'vite-cache'),
      logLevel: 'silent',
      build: { outDir: join(scratch, 'packages/tokens/dist') }
    });
  } catch (error) {
    throw new Error(`${tokensCss}: ${error.message}`, { cause: error });
  }
  // The compiled CSS is gitignored. Compare it only when a local build exists.
  compareFile(root, scratch, tokensCss, true);
}

export function checkCatalog({ root, scratch, exec }) {
  // The legacy Python builder locates its inputs and outputs relative to its own file.
  mkdirSync(join(scratch, 'scripts'));
  mkdirSync(join(scratch, 'docs'));
  for (const file of ['scripts/build_catalog.py', 'scripts/catalog_data.py']) {
    copyFileSync(join(root, file), join(scratch, file));
  }
  exec('python3', ['-B', join(scratch, 'scripts/build_catalog.py')]);
  for (const file of ['docs/catalog.json', 'docs/CATALOGO.md']) {
    compareFile(root, scratch, file);
  }
}

export async function checkMcp({ root, scratch, exec, checkMcpReadme = mcpReadmeCli }) {
  const mcp = 'packages/mcp';
  const mirror = join(scratch, mcp);
  mkdirSync(mirror, { recursive: true });
  copyFileSync(join(root, mcp, 'package.json'), join(mirror, 'package.json'));
  symlinkSync(join(root, mcp, 'node_modules'), join(mirror, 'node_modules'), 'junction');
  exec('pnpm', ['--filter', '@egdev/mcp', 'run', 'build', '--outDir', join(mirror, 'dist')]);

  let message;
  const readme = `${mcp}/README.md`;
  const status = await checkMcpReadme(['--check'], {
    root: scratch,
    readmePath: join(root, readme),
    log: (line) => {
      message = line;
    }
  });
  if (status !== 0) {
    throw new Error(`${readme}: ${message ?? 'README check failed.'}`);
  }
}
