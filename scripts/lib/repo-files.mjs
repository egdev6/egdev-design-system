import { createHash } from 'node:crypto';
import * as fs from 'node:fs';
import { dirname, isAbsolute, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const defaultRoot = fileURLToPath(new URL('../../', import.meta.url));
export const sha256 = (bytes) => `sha256:${createHash('sha256').update(bytes).digest('hex')}`;
export const jsonFile = (data) => `${JSON.stringify(data, null, 2)}\n`;

export function requireValid(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

// Check lexical containment and real ancestors, including symlinks and absent output leaves.
function safePath(root, path, io) {
  requireValid(
    typeof path === 'string' &&
      path.trim().length > 0 &&
      !isAbsolute(path) &&
      !path.includes('\\') &&
      path.split('/').every((part) => part && part !== '.' && part !== '..'),
    `Invalid relative path: ${path}`
  );
  const base = io.realpathSync(root);
  const target = resolve(base, path);
  const inside = (candidate) => {
    const rel = relative(base, candidate);
    return !isAbsolute(rel) && rel !== '..' && !rel.startsWith('../');
  };
  requireValid(inside(target), `Path outside root: ${path}`);
  let ancestor = target;
  while (true) {
    try {
      io.lstatSync(ancestor);
      break;
    } catch (error) {
      if (error.code !== 'ENOENT' || ancestor === base) {
        throw error;
      }
      ancestor = dirname(ancestor);
    }
  }
  const realAncestor = io.realpathSync(ancestor);
  requireValid(inside(realAncestor), `Path outside root: ${path}`);
  return { target, ancestor, realAncestor };
}

export function evidencePath(root, path, io = fs) {
  const { target } = safePath(root, path, io);
  requireValid(io.statSync(target).isFile(), `Evidence must be a file: ${path}`);
  return target;
}

export function generatedPath(root, path, io = fs) {
  const { target, ancestor, realAncestor } = safePath(root, path, io);
  requireValid(realAncestor === ancestor, 'Generated output must not follow symlinks');
  return target;
}
