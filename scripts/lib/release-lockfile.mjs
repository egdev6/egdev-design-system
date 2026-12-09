import { DEPENDENCY_FIELDS } from './pack-packages.mjs';

const keyFor = (importer, dependency, specifier) => JSON.stringify([importer, dependency, specifier]);

// Edit only pnpm's generated importers, keyed by package folder and dependency, not version text
// alone. Explicit workspace pins still resolve to the same link: paths, so leave those untouched.
export function rewriteLockfile(text, pins) {
  const replacements = new Map(
    pins.map(({ importer, dependency, before, after }) => [keyFor(importer, dependency, before), after])
  );
  const matched = new Set();
  const path = [];
  let insideImporters = false;
  const lines = text.split('\n').map((line) => {
    if (/^[^\s#]/.test(line)) {
      insideImporters = line.trimEnd() === 'importers:';
      path.length = 0;
      return line;
    }
    const mapping = insideImporters && /^( {2,8})(?:(['"])([^'"]+)\2|([^:\s]+)):/.exec(line);
    if (!mapping) {
      return line;
    }
    const level = mapping[1].length / 2;
    if (!Number.isInteger(level)) {
      return line;
    }
    path[level - 1] = mapping[3] ?? mapping[4];
    path.length = level;
    const [importer, field, dependency, property] = path;
    if (level !== 4 || property !== 'specifier' || !DEPENDENCY_FIELDS.includes(field)) {
      return line;
    }
    const specifier = /^(['"]?)([^'"\s]+)\1(?=\s|$)/.exec(line.slice(mapping[0].length).trimStart())?.[2];
    const key = keyFor(importer, dependency, specifier);
    const next = replacements.get(key);
    if (next === undefined) {
      return line;
    }
    matched.add(key);
    return line.replace(specifier, next);
  });
  // A peer may not get its own lockfile entry (for example if there is also a devDependency).
  const missing = pins.find(
    ({ importer, dependency, before, field }) =>
      field !== 'peerDependencies' && !matched.has(keyFor(importer, dependency, before))
  );
  if (missing) {
    throw new Error(
      `pnpm-lock.yaml: ${missing.importer} ${missing.dependency} is missing specifier ${missing.before}.`
    );
  }
  return lines.join('\n');
}
