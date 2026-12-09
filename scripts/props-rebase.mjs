import { readFileSync, writeFileSync } from 'node:fs';
import { defaultRoot, evidencePath, jsonFile, requireValid, sha256 } from './lib/repo-files.mjs';
import { readRegistryForUpdate, validateRegistryForUpdate } from './prop-naming.mjs';

const usage = 'Usage: pnpm props:rebase <path…>';

function rebase(paths) {
  requireValid(paths.length > 0 && paths.every((path) => !path.startsWith('-')), usage);
  const { path: registryPath, registry } = readRegistryForUpdate();
  validateRegistryForUpdate(registry);
  const cited = new Set(registry.flatMap(({ usages }) => usages.map(({ source }) => source.path)));
  const revisions = new Map();
  for (const path of new Set(paths)) {
    let sourceFile;
    try {
      sourceFile = evidencePath(defaultRoot, path);
    } catch (error) {
      if (error.code === 'ENOENT') {
        throw new Error(`Unknown source file: ${path}`);
      }
      throw error;
    }
    requireValid(cited.has(path), `No usage cites source file: ${path}`);
    revisions.set(path, sha256(readFileSync(sourceFile)));
  }
  const changes = [];
  for (const { id, usages } of registry) {
    for (const { component, source } of usages) {
      const current = revisions.get(source.path);
      if (current && current !== source.revision) {
        changes.push(`${id} ${component}/${source.symbol} (${source.path}): ${source.revision} → ${current}`);
        source.revision = current;
      }
    }
  }
  if (changes.length === 0) {
    console.log('Named source pins are already current.');
    return;
  }
  writeFileSync(registryPath, jsonFile(registry));
  console.log(changes.join('\n'));
}

try {
  const args = process.argv.slice(2);
  if (args.length === 1 && args[0] === '--help') {
    console.log(usage);
  } else {
    rebase(args);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
