import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import test from 'node:test';
import { runCli } from './generate.mjs';

const success = { status: 0, stdout: '', stderr: '' };
const catalogMd = '# Catalog\n';
const catalogJson = '[]\n';
const tokensCss = ':root { --example: 1; }\n';

function fixture(t, markdown = catalogMd) {
  const root = mkdtempSync(join(tmpdir(), 'egdev-generate-test-'));
  t.after(() => rmSync(root, { force: true, recursive: true }));
  const files = {
    'scripts/build_catalog.py': '# Catalog builder fixture\n',
    'scripts/catalog_data.py': '# Catalog data fixture\n',
    'docs/catalog.json': catalogJson,
    'docs/CATALOGO.md': markdown,
    'docs/prop-naming.md': '# Prop naming\n',
    'packages/system/design-system.json': '{}\n',
    'packages/system/system.md': '# Design system\n',
    'packages/tokens/dist/tokens.css': tokensCss,
    'packages/mcp/package.json': '{"type":"module"}\n',
    'packages/mcp/README.md': '# MCP\n'
  };
  for (const [path, content] of Object.entries(files)) {
    const target = join(root, path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, content);
  }
  mkdirSync(join(root, 'packages/mcp/node_modules'));
  return {
    root,
    snapshot: () => ({
      paths: readdirSync(root, { recursive: true }).sort(),
      files: Object.keys(files).map((path) => readFileSync(join(root, path), 'utf8'))
    })
  };
}

async function invoke(args, options) {
  let stdout = '';
  let stderr = '';
  const status = await runCli(args, {
    ...options,
    stdout: (text) => {
      stdout += text;
    },
    stderr: (text) => {
      stderr += text;
    }
  });
  return { status, stdout, stderr };
}

function checkDrivers(root, calls) {
  return {
    root,
    buildTokens(config) {
      calls.push(['tokens.css', 'compile']);
      assert.equal(config.envFile, false);
      assert.notEqual(config.build.outDir, join(root, 'packages/tokens/dist'));
      mkdirSync(config.build.outDir, { recursive: true });
      writeFileSync(join(config.build.outDir, 'tokens.css'), tokensCss);
    },
    spawn(command, args) {
      if (command === 'python3') {
        const [flag, builder] = args;
        const scratch = dirname(dirname(builder));
        assert.notEqual(scratch, root);
        calls.push([command, flag, basename(builder)]);
        writeFileSync(join(scratch, 'docs/catalog.json'), catalogJson);
        writeFileSync(join(scratch, 'docs/CATALOGO.md'), catalogMd);
      } else if (args.at(-2) === '--outDir') {
        assert.notEqual(args.at(-1), join(root, 'packages/mcp/dist'));
        calls.push([command, ...args.slice(0, -1)]);
      } else {
        calls.push([command, ...args]);
      }
      return success;
    },
    checkMcpReadme(args, options) {
      assert.notEqual(options.root, root);
      assert.equal(options.readmePath, join(root, 'packages/mcp/README.md'));
      calls.push(['MCP README', ...args]);
      return 0;
    }
  };
}

test('runs the six generators in dependency order', async (t) => {
  const { root } = fixture(t);
  const calls = [];
  const result = await invoke([], {
    root,
    spawn(command, args, { cwd }) {
      assert.equal(cwd, root);
      calls.push([command, ...args]);
      return success;
    }
  });
  assert.deepEqual(calls, [
    ['pnpm', 'tokens'],
    ['pnpm', 'catalog'],
    ['pnpm', 'props:docs'],
    ['pnpm', 'artifact', '--write'],
    ['pnpm', 'system:docs'],
    ['pnpm', 'mcp:readme']
  ]);
  assert.deepEqual(result, { status: 0, stdout: 'Generated all artifacts.\n', stderr: '' });
});

test('--check names the stale artifact, stops and leaves the checkout unchanged', async (t) => {
  const { root, snapshot } = fixture(t, '# Old catalog\n');
  const before = snapshot();
  const calls = [];
  assert.deepEqual(await invoke(['--check'], checkDrivers(root, calls)), {
    status: 1,
    stdout: '',
    stderr: 'docs/CATALOGO.md is stale; run pnpm generate.\n'
  });
  assert.deepEqual(calls, [
    ['tokens.css', 'compile'],
    ['python3', '-B', 'build_catalog.py']
  ]);
  assert.deepEqual(snapshot(), before);
});

test('--check succeeds after checking every fresh artifact without updating the checkout', async (t) => {
  const { root, snapshot } = fixture(t);
  const before = snapshot();
  const calls = [];
  assert.deepEqual(await invoke(['--check'], checkDrivers(root, calls)), {
    status: 0,
    stdout: 'Generated artifacts are up to date.\n',
    stderr: ''
  });
  assert.deepEqual(calls, [
    ['tokens.css', 'compile'],
    ['python3', '-B', 'build_catalog.py'],
    ['pnpm', 'props:check'],
    ['pnpm', 'artifact', '--check'],
    ['pnpm', 'system:check'],
    ['pnpm', '--filter', '@egdev/mcp', 'run', 'build', '--outDir'],
    ['MCP README', '--check']
  ]);
  assert.deepEqual(snapshot(), before);
});
