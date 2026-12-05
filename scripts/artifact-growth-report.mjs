import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const systemDir = 'packages/system';
const manifestFile = 'package.json';
const artifactFile = 'design-system.json';
const referenceFile = 'system.md';
const moverLimit = 10;
const usage = 'Usage: pnpm artifact:growth [--base <ref>]';

const union = (base, working) => [...new Set([...base, ...working])].sort();
const jsonBytes = (value) => Buffer.byteLength(JSON.stringify(value));
const delta = (label, base = 0, working = 0) => ({ label, base, working, delta: working - base });

function indexExports(artifact) {
  return new Map(
    (artifact.components ?? []).map((row) => [
      JSON.stringify([row.package, row.name]),
      { label: `${row.package}/${row.name}`, bytes: jsonBytes(row) }
    ])
  );
}

export function compareArtifact(base, working) {
  const keys = union(Object.keys(base), Object.keys(working)).map((key) =>
    delta(
      key,
      Object.hasOwn(base, key) ? jsonBytes(base[key]) : 0,
      Object.hasOwn(working, key) ? jsonBytes(working[key]) : 0
    )
  );
  const before = indexExports(base);
  const after = indexExports(working);
  const ranked = union(before.keys(), after.keys())
    .map((key) => {
      const left = before.get(key);
      const right = after.get(key);
      return {
        ...delta(left?.label ?? right.label, left?.bytes, right?.bytes),
        status: !left ? 'added' : !right ? 'removed' : 'changed'
      };
    })
    .filter((row) => row.delta !== 0)
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
  const movers = new Set(ranked.filter((row) => row.status === 'changed').slice(0, moverLimit));
  return { keys, exports: ranked.filter((row) => row.status !== 'changed' || movers.has(row)) };
}

export function measureFileChanges(base, working) {
  const total = (files) => [...files.values()].reduce((sum, bytes) => sum + bytes.length, 0);
  const gzip = (bytes) => (bytes === undefined ? 0 : gzipSync(bytes).length);
  return [
    delta('Total shipped JSON', total(base.shippedJson), total(working.shippedJson)),
    delta(artifactFile, base.artifact?.length, working.artifact?.length),
    ...union(base.shippedJson.keys(), working.shippedJson.keys())
      .filter((path) => path !== artifactFile)
      .map((path) => delta(path, base.shippedJson.get(path)?.length, working.shippedJson.get(path)?.length)),
    delta(`${artifactFile} (gzip proxy)`, gzip(base.artifact), gzip(working.artifact)),
    delta(referenceFile, base.markdown?.length, working.markdown?.length)
  ];
}

function readSystem(paths, read) {
  const manifest = paths.has(manifestFile) ? read(manifestFile) : undefined;
  const shippedJson = new Map();
  if (manifest !== undefined) {
    shippedJson.set(manifestFile, manifest);
    const files = JSON.parse(manifest).files ?? [];
    for (const path of paths) {
      if (
        path !== manifestFile &&
        path.endsWith('.json') &&
        files.some((entry) => path === entry || path.startsWith(`${entry}/`))
      ) {
        shippedJson.set(path, read(path));
      }
    }
  }
  return {
    shippedJson,
    artifact: shippedJson.get(artifactFile) ?? (paths.has(artifactFile) ? read(artifactFile) : undefined),
    markdown: paths.has(referenceFile) ? read(referenceFile) : undefined
  };
}

function worktreePaths(root, prefix = '') {
  return readdirSync(join(root, prefix), { withFileTypes: true }).flatMap((entry) => {
    const path = `${prefix}${entry.name}`;
    if (entry.isFile()) {
      return [path];
    }
    if (entry.isDirectory() && !['.git', 'node_modules', 'vendor'].includes(entry.name)) {
      return worktreePaths(root, `${path}/`);
    }
    return [];
  });
}

function readWorkingSystem() {
  const root = resolve(systemDir);
  return readSystem(new Set(existsSync(root) ? worktreePaths(root) : []), (path) => readFileSync(join(root, path)));
}

function git(args) {
  return execFileSync('git', args, { maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
}

function readBaseSystem(ref) {
  let tree;
  try {
    tree = git(['rev-parse', '--verify', '--quiet', '--end-of-options', `${ref}^{tree}`])
      .toString()
      .trim();
  } catch (error) {
    if (error.status === 1) {
      throw new Error(`cannot resolve Git base ${JSON.stringify(ref)}.`, { cause: error });
    }
    throw error;
  }
  const prefix = `${systemDir}/`;
  const paths = git(['ls-tree', '-r', '--name-only', '-z', '--full-tree', tree, '--', prefix])
    .toString()
    .split('\0')
    .filter(Boolean)
    .map((path) => path.slice(prefix.length));
  return readSystem(new Set(paths), (path) => git(['show', `${tree}:${prefix}${path}`]));
}

const singleLine = (text) => text.replaceAll('\r', ' ').replaceAll('\n', ' ');

function table(heading, rows) {
  return [
    `| ${heading} | Base (B) | Working tree (B) | Delta (B) |`,
    '| --- | ---: | ---: | ---: |',
    ...rows.map(({ label, base, working, delta, status }) => {
      const name = singleLine(label).replaceAll('|', '\\|');
      const change = status && status !== 'changed' ? ` (${status})` : '';
      return `| ${name}${change} | ${base} | ${working} | ${delta > 0 ? '+' : ''}${delta} |`;
    })
  ].join('\n');
}

function parseArtifact(bytes) {
  const parsed = bytes === undefined ? {} : JSON.parse(bytes);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error(`${artifactFile} must contain a JSON object.`);
  }
  return parsed;
}

function report(ref, base, working) {
  const changes = compareArtifact(parseArtifact(base.artifact), parseArtifact(working.artifact));
  return [
    '## Artifact growth',
    `Base: \`${singleLine(ref).replaceAll('`', '’')}\`. Comparison: working tree.`,
    table('File or metric', measureFileChanges(base, working)),
    `Gzip measures only ${artifactFile}, as a proxy for tarball growth.`,
    '### Top-level keys (compact JSON values)',
    changes.keys.length ? table('Key', changes.keys) : 'No top-level keys.',
    `### Exports (top ${moverLimit} movers plus all additions and removals)`,
    changes.exports.length ? table('Export', changes.exports) : 'No export byte changes.'
  ].join('\n\n');
}

function main(args) {
  if (args.length === 1 && args[0] === '--help') {
    console.log(usage);
    return;
  }
  if (args.length && !(args.length === 2 && args[0] === '--base' && args[1].trim() && !args[1].startsWith('-'))) {
    console.error(usage);
    process.exitCode = 2;
    return;
  }
  const ref = args[1] ?? 'origin/main';
  try {
    console.log(report(ref, readBaseSystem(ref), readWorkingSystem()));
  } catch (error) {
    console.warn(`Artifact growth report unavailable: ${singleLine(error.message)}`);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2));
}
