// Read-only helpers to validate the manual token source (src/theme.css) and its
// compiled artifact (dist/tokens.css). This module carries no token values: the
// single source of truth is src/theme.css and the baseline fixture is test-only.

export const PULSO_SELECTOR = ':root[data-eg-register="pulso"]';
// The authored mix declarations use a positive feature guard so Tailwind cannot bind their
// references to default colors. A negative branch is a runtime fallback, not a canonical value.
export const COLOR_MIX_SUPPORT = '@supports (color: color-mix(in srgb, black, transparent))';

const COMMENT = /\/\*[\s\S]*?\*\//g;
const BOUNDARY = /"(?:[^"\\]|\\[\s\S])*"|'(?:[^'\\]|\\[\s\S])*'|\\[\s\S]|[(){};]/g;
const DECLARATION = /^(--[\w-]+)\s*:\s*([\s\S]+)$/;
const VAR_REFERENCE = /var\(\s*(--[\w-]+)/g;
// A fallback can intentionally refer to a variable defined by a local consumer.
// Required nested references inside that fallback are still checked separately.
const REQUIRED_REFERENCE = /var\(\s*(--[\w-]+)\s*\)/g;

function blockContext(header, parent) {
  if (!parent) {
    return undefined;
  }
  if (/^@(?:media|supports)\b/.test(header)) {
    return { ...parent, conditions: [...parent.conditions, header] };
  }
  if (/^@layer\b/.test(header)) {
    return parent;
  }
  // Lightning CSS can omit the attribute value's quotes after optimization.
  if (/^:root\[data-eg-register=(?:"pulso"|'pulso'|pulso)\]$/.test(header)) {
    return { ...parent, group: 'root', selector: PULSO_SELECTOR };
  }
  const group = /^@theme\s+static$/.test(header)
    ? 'theme'
    : /^@theme\s+inline\s+static$/.test(header)
      ? 'inline'
      : header === ':root'
        ? 'root'
        : /^:root\s*,\s*:host$/.test(header)
          ? 'compiled'
          : undefined;
  return group && { ...parent, group, selector: null };
}

/** Read token rules in source or emitted CSS, not custom properties inside utility selectors. */
export function extractTokenDeclarations(css) {
  const clean = css.replace(COMMENT, '');
  const entries = [];
  const stack = [{ group: 'root', selector: null, conditions: [] }];
  let start = 0;
  let parens = 0;
  const add = (statement, context) => {
    const match = context && DECLARATION.exec(statement);
    if (match) {
      entries.push({ name: match[1], value: match[2].trim(), ...context });
    }
  };
  for (const { 0: token, index } of clean.matchAll(BOUNDARY)) {
    if (token === '(') {
      parens++;
    } else if (token === ')') {
      parens--;
    } else if (parens === 0 && (token === '{' || token === '}' || token === ';')) {
      const statement = clean.slice(start, index).trim();
      const parent = stack.at(-1);
      if (token === '{') {
        stack.push(blockContext(statement, parent));
      } else {
        add(statement, parent);
        if (token === '}') {
          stack.pop();
        }
      }
      start = index + 1;
    }
  }
  add(clean.slice(start).trim(), stack.at(-1));
  return entries;
}

export function extractDeclarations(css) {
  return extractTokenDeclarations(css).map(({ name, value }) => ({ name, value }));
}

export function extractGroupedDeclarations(css) {
  return extractTokenDeclarations(css)
    .filter(({ selector, conditions }) => selector === null && conditions.length === 0)
    .map(({ name, value, group }) => ({ name, value, group }));
}

export function effectiveDeclarations(declarations, { selector = null, conditions = [] } = {}) {
  const effective = new Map();
  for (const scope of selector === null ? [null] : [null, selector]) {
    for (const entry of declarations) {
      if (entry.selector === scope && entry.conditions.every((condition) => conditions.includes(condition))) {
        effective.set(entry.name, entry);
      }
    }
  }
  return [...effective.values()];
}

export function toDeclarationMap(css, branch) {
  return new Map(effectiveDeclarations(extractTokenDeclarations(css), branch).map(({ name, value }) => [name, value]));
}

export function findDuplicates(declarations) {
  const seen = new Set();
  const duplicates = new Set();
  for (const { name, selector, conditions = [] } of declarations) {
    const key = JSON.stringify([selector, [...conditions].sort(), name]);
    if (seen.has(key)) {
      duplicates.add(name);
    }
    seen.add(key);
  }
  return [...duplicates];
}

export function findUnresolvedAliases(declarations) {
  const defined = new Set(declarations.map(({ name }) => name));
  const unresolved = new Set();
  for (const { name, value } of declarations) {
    for (const [, target] of value.matchAll(REQUIRED_REFERENCE)) {
      if (!defined.has(target)) {
        unresolved.add(`${name} -> ${target}`);
      }
    }
  }
  return [...unresolved];
}

export function findAliasCycles(declarations) {
  const edges = new Map();
  for (const { name, value } of declarations) {
    edges.set(
      name,
      [...value.matchAll(VAR_REFERENCE)].map(([, target]) => target)
    );
  }
  const visiting = new Set();
  const settled = new Set();
  const cycles = new Set();
  const walk = (name, path) => {
    if (settled.has(name)) {
      return;
    }
    if (visiting.has(name)) {
      const start = path.indexOf(name);
      cycles.add([...path.slice(start), name].join(' -> '));
      return;
    }
    visiting.add(name);
    for (const target of edges.get(name) ?? []) {
      if (edges.has(target)) {
        walk(target, [...path, name]);
      }
    }
    visiting.delete(name);
    settled.add(name);
  };
  for (const name of edges.keys()) {
    walk(name, []);
  }
  return [...cycles];
}

export function compareParity(actualCss, baselineCss, branch) {
  const actual = toDeclarationMap(actualCss, branch);
  const expected = toDeclarationMap(baselineCss, branch);
  const missing = [...expected.keys()].filter((name) => !actual.has(name));
  const extra = [...actual.keys()].filter((name) => !expected.has(name));
  const changed = [...expected.entries()]
    .filter(([name, value]) => actual.has(name) && actual.get(name) !== value)
    .map(([name, value]) => `${name}: ${value} -> ${actual.get(name)}`);
  return { ok: missing.length === 0 && extra.length === 0 && changed.length === 0, missing, extra, changed };
}
