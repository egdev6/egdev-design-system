import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { matchesGlob, posix, relative, resolve, sep } from 'node:path';
import ts from 'typescript';
import { createValueGuard, NAMED_COLORS } from '../packages/cli/src/value-guard.mjs';

// Use the parser already installed by the locked Vite toolchain, not pnpm's private store layout.
const { parse: parseCss } = createRequire(import.meta.resolve('vite/package.json'))('postcss');
const src = 'packages/ui/src';
const barrel = `${src}/index.ts`;
const cssEntry = `${src}/styles/compiled.css`;
const legacyCss = `${src}/styles/legacy/bundle.css`;
const exceptionFile = 'scripts/m3-audit-prepass.exceptions.json';
const artifactFile = 'packages/system/design-system.json';
const levels = ['primitives', 'atoms', 'molecules', 'organisms', 'templates', 'unassigned'];
const unassigned = { name: 'Public barrel', path: barrel, level: 'unassigned', parts: [] };
const ruleIds = [
  'artifact-export',
  'cn-composition',
  'css-empty',
  'css-important',
  'css-layer',
  'css-parse',
  'css-role',
  'cva-location',
  'cva-source',
  'dynamic-class',
  'extra-file',
  'file-role',
  'id-selector',
  'inline-style',
  'prop-control',
  'public-export',
  'radix-import',
  'raw-color',
  'raw-font',
  'raw-spacing',
  'raw-z-index',
  'stable-root',
  'state-mirror',
  'story-coverage',
  'ts-any',
  'ts-interface'
];
const usage = 'Usage: node scripts/m3-audit-prepass.mjs [--json] [--unit <Name>]\n';
const codeFile = /\.[cm]?tsx?$/;
const storyFile = /\.stories\.tsx?$/;
const auxiliaryFile = /\.(?:stories|test|spec)(?:\.[\w-]+)?\.tsx?$/;
const compare = (a, b) => (a < b ? -1 : Number(a > b));
const slash = (path) => path.split(sep).join('/');
const list = (items) => [...items].sort(compare);
const radixPackage = /^@radix-ui\/react-[\w-]+$/;
const isRadix = (name) => name === 'radix-ui' || name.startsWith('@radix-ui/');
const kebab = (name) =>
  name
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/([A-Z])([A-Z][a-z])/g, '$1-$2')
    .toLowerCase();
const pascal = (slug) => slug.replace(/(?:^|-)([a-z0-9])/g, (_, letter) => letter.toUpperCase());
const position = (node) => node.getSourceFile().getLineAndCharacterOfPosition(node.getStart()).line + 1;

function projectFiles(root) {
  const files = [];
  if (existsSync(resolve(root, '.git'))) {
    // Include non-ignored additions, but not deleted tracked files, symlinks or ignored build products.
    const listed = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', src], {
      cwd: root,
      encoding: 'utf8'
    });
    return list(
      new Set(
        listed.split('\0').filter((file) => file && lstatSync(resolve(root, file), { throwIfNoEntry: false })?.isFile())
      )
    );
  }
  function visit(directory) {
    for (const entry of readdirSync(resolve(root, directory), { withFileTypes: true })) {
      if (entry.name.startsWith('.') || ['node_modules', 'dist', 'coverage'].includes(entry.name)) {
        continue;
      }
      const file = `${directory}/${entry.name}`;
      if (entry.isDirectory()) {
        visit(file);
      } else if (entry.isFile()) {
        files.push(file);
      }
    }
  }
  visit(src);
  return list(files);
}

function readExceptions(read) {
  const input = JSON.parse(read(exceptionFile) ?? '[]');
  if (!Array.isArray(input)) {
    throw new Error(`${exceptionFile}: expected an array`);
  }
  const entries = new Map();
  for (const entry of input) {
    const fields = ['rule', 'file', 'subject', 'spec', 'reason'];
    if (
      !fields.every((field) => typeof entry?.[field] === 'string' && entry[field].trim()) ||
      !ruleIds.includes(entry.rule) ||
      !entry.file.startsWith(`${src}/`) ||
      /[*?{}\[\]\\]/.test(entry.file) ||
      posix.normalize(entry.file) !== entry.file ||
      (entry.effect !== undefined && entry.effect !== 'review')
    ) {
      throw new Error(`${exceptionFile}: each exception needs an exact source path, rule, subject, spec, and reason`);
    }
    const key = JSON.stringify([entry.rule, entry.file, entry.subject]);
    if (entries.has(key)) {
      throw new Error(`${exceptionFile}: duplicate exception for ${entry.rule} at ${entry.file}`);
    }
    entries.set(key, entry);
  }
  return entries;
}

function unitPath(file) {
  if (!file.startsWith(`${src}/`)) {
    return undefined;
  }
  const [level, slug, first] = file.slice(src.length + 1).split('/');
  if (first && levels.slice(0, -1).includes(level)) {
    return { level, slug, path: `${src}/${level}/${slug}` };
  }
  return undefined;
}

function moduleName(node) {
  const expression = node.moduleSpecifier;
  return expression && ts.isStringLiteral(expression) ? expression.text : '';
}

function findOrigin(symbol, checker, repoPath) {
  let current = symbol;
  const seen = new Set();
  let unit;
  let node;
  let upstream = false;
  while (current && !seen.has(current)) {
    seen.add(current);
    const declaration = current.valueDeclaration ?? current.declarations?.[0];
    if (declaration && unitPath(repoPath(declaration.getSourceFile().fileName))) {
      node = declaration;
      unit = unitPath(repoPath(node.getSourceFile().fileName));
      upstream = ts.isExportSpecifier(node) && radixPackage.test(moduleName(node.parent.parent));
    }
    current = current.flags & ts.SymbolFlags.Alias ? checker.getImmediateAliasedSymbol(current) : undefined;
  }
  return { unit, node, upstream };
}

function unalias(checker, symbol) {
  return symbol?.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
}

function binding(checker, node) {
  const parent = node.parent;
  return parent && ts.isShorthandPropertyAssignment(parent) && node === parent.name
    ? checker.getShorthandAssignmentValueSymbol(parent)
    : checker.getSymbolAtLocation(node);
}

// The checker includes type-only star exports in getExportsOfModule. Check whether
// there is a value path from this module before using the resolved component symbol.
function hasValuePath(checker, module, name, seen = new Set()) {
  const key = ts.escapeLeadingUnderscores(name);
  const here = module?.declarations?.[0];
  if (!here) {
    return true; // An unresolved external named re-export has no source to trace.
  }
  const step = `${here.getSourceFile().fileName}:${here.pos}:${name}`;
  if (seen.has(step)) {
    return false;
  }
  seen.add(step);
  const explicit = module.exports?.get(key);
  if (explicit) {
    if (checker.getTypeOnlyAliasDeclaration(explicit)) {
      return false;
    }
    const alias = explicit.declarations?.find(ts.isExportSpecifier);
    const specifier = alias?.parent.parent.moduleSpecifier;
    return (
      !specifier ||
      hasValuePath(checker, checker.getSymbolAtLocation(specifier), (alias.propertyName ?? alias.name).text, seen)
    );
  }
  return (
    name !== 'default' &&
    ts.isSourceFile(here) &&
    here.statements.some((statement) => {
      if (
        !ts.isExportDeclaration(statement) ||
        statement.isTypeOnly ||
        statement.exportClause ||
        !statement.moduleSpecifier
      ) {
        return false;
      }
      const target = checker.getSymbolAtLocation(statement.moduleSpecifier);
      return target && hasValuePath(checker, target, name, seen);
    })
  );
}

function unwrap(node) {
  while (
    node &&
    (ts.isParenthesizedExpression(node) ||
      ts.isAsExpression(node) ||
      ts.isTypeAssertionExpression(node) ||
      ts.isSatisfiesExpression(node) ||
      ts.isNonNullExpression(node) ||
      ts.isExpressionWithTypeArguments(node))
  ) {
    node = node.expression;
  }
  return node;
}

function propertyName(node) {
  if (node && (ts.isIdentifier(node) || ts.isStringLiteralLike(node))) {
    return node.text;
  }
  if (node && ts.isComputedPropertyName(node) && ts.isStringLiteralLike(node.expression)) {
    return node.expression.text;
  }
  return undefined;
}

function walk(node, visit) {
  if (node) {
    visit(node);
    ts.forEachChild(node, (child) => walk(child, visit));
  }
}

function authoredBindings(source) {
  const bindings = { cva: new Set(), cn: new Set() };
  for (const statement of source.statements) {
    if (!ts.isImportDeclaration(statement) || statement.importClause?.isTypeOnly) {
      continue;
    }
    const imported = moduleName(statement);
    const name = ['class-variance-authority', 'cva'].includes(imported)
      ? 'cva'
      : /(?:^|\/)cn(?:\.js)?$/.test(imported)
        ? 'cn'
        : undefined;
    const named = statement.importClause?.namedBindings;
    if (name && named && ts.isNamespaceImport(named)) {
      bindings[name].add(`${named.name.text}.${name}`);
    } else if (name && named && ts.isNamedImports(named)) {
      for (const specifier of named.elements) {
        if (!specifier.isTypeOnly && (specifier.propertyName ?? specifier.name).text === name) {
          bindings[name].add(specifier.name.text);
        }
      }
    }
  }
  return bindings;
}

function returnValues(fn) {
  if (!fn.body) {
    return [];
  }
  if (!ts.isBlock(fn.body)) {
    return [fn.body];
  }
  const results = [];
  function visit(node) {
    if (ts.isReturnStatement(node) && node.expression) {
      results.push(node.expression);
    } else if (!ts.isFunctionLike(node)) {
      ts.forEachChild(node, visit);
    }
  }
  visit(fn.body);
  return results;
}

function functionFor(node, checker, seen = new Set()) {
  const value = unwrap(ts.isVariableDeclaration(node) ? node.initializer : node);
  if (!value || seen.has(value)) {
    return undefined;
  }
  seen.add(value);
  if (ts.isFunctionLike(value)) {
    return value;
  }
  if (ts.isCallExpression(value) && /(?:^|\.)(?:forwardRef|memo)$/.test(value.expression.getText())) {
    return value.arguments.length > 0 ? functionFor(value.arguments[0], checker, seen) : undefined;
  }
  if (ts.isIdentifier(value)) {
    const declaration = checker.getSymbolAtLocation(value)?.valueDeclaration;
    if (declaration?.getSourceFile() === value.getSourceFile()) {
      return functionFor(declaration, checker, seen);
    }
  }
  return undefined;
}

// Resolve only local value shapes: hook returns, property access/destructuring, and simple branches.
// This is evidence for a candidate, not an evaluator for arbitrary React or JavaScript.
function trackExpressions(checker, inUnit, visit) {
  const seen = new Map();
  function read(expression, keys = []) {
    const node = unwrap(expression);
    if (!node || !inUnit(node)) {
      return;
    }
    const key = keys.join('.');
    const paths = seen.get(node) ?? new Set();
    if (paths.has(key) || keys.length > 8) {
      return;
    }
    paths.add(key);
    seen.set(node, paths);
    if (keys.length === 0 && visit(node, read)) {
      return;
    }
    if (ts.isObjectLiteralExpression(node) && keys.length > 0) {
      for (const prop of node.properties) {
        if (propertyName(prop.name) === keys[0] && ts.isPropertyAssignment(prop)) {
          read(prop.initializer, keys.slice(1));
        } else if (propertyName(prop.name) === keys[0] && ts.isShorthandPropertyAssignment(prop)) {
          read(checker.getShorthandAssignmentValueSymbol(prop)?.valueDeclaration?.initializer, keys.slice(1));
        } else if (ts.isSpreadAssignment(prop)) {
          read(prop.expression, keys);
        }
      }
    } else if (ts.isConditionalExpression(node)) {
      read(node.whenTrue, keys);
      read(node.whenFalse, keys);
    } else if (ts.isBinaryExpression(node)) {
      if ([ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken].includes(node.operatorToken.kind)) {
        read(node.left, keys);
        read(node.right, keys);
      } else if (node.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken) {
        read(node.right, keys);
      }
    } else if (ts.isPropertyAccessExpression(node)) {
      read(node.expression, [node.name.text, ...keys]);
    } else if (ts.isIdentifier(node)) {
      const declaration = unalias(checker, binding(checker, node))?.valueDeclaration;
      if (declaration && ts.isVariableDeclaration(declaration)) {
        read(declaration.initializer, keys);
      } else if (declaration && ts.isBindingElement(declaration) && ts.isObjectBindingPattern(declaration.parent)) {
        const object = declaration.parent;
        if (declaration.dotDotDotToken) {
          if (
            keys.length > 0 &&
            !object.elements.some(
              (field) => !field.dotDotDotToken && propertyName(field.propertyName ?? field.name) === keys[0]
            )
          ) {
            read(object.parent.initializer, keys);
          }
        } else {
          const name = propertyName(declaration.propertyName ?? declaration.name);
          if (name) {
            read(object.parent.initializer, [name, ...keys]);
          }
        }
      }
    } else if (ts.isCallExpression(node)) {
      const declaration = unalias(checker, checker.getSymbolAtLocation(node.expression))?.valueDeclaration;
      const fn = declaration && inUnit(declaration) && functionFor(declaration, checker);
      if (fn) {
        for (const value of returnValues(fn)) {
          read(value, keys);
        }
      }
    }
  }
  return read;
}

// A CVA whose only argument is a literal of stable eg-* markers emits no utilities, so it needs no @source.
function isMarkerOnlyCva(node) {
  const [first, ...rest] = node.arguments;
  if (!first || rest.length > 0 || !ts.isStringLiteralLike(first)) {
    return false;
  }
  const tokens = first.text.trim().split(/\s+/).filter(Boolean);
  return tokens.length > 0 && tokens.every((token) => /^eg-[a-z0-9-]+$/.test(token));
}

function classPieces(expression, literal, dynamic, isCall, checker, seen = new Set()) {
  const node = unwrap(expression);
  if (!node || seen.has(node)) {
    return;
  }
  seen.add(node);
  const read = (child) => classPieces(child, literal, dynamic, isCall, checker, seen);
  if (ts.isStringLiteralLike(node)) {
    literal(node.text, node);
  } else if (ts.isIdentifier(node)) {
    const declaration = binding(checker, node)?.valueDeclaration;
    if (declaration && declaration.getSourceFile() === node.getSourceFile()) {
      read(declaration.initializer);
    }
  } else if (ts.isTemplateExpression(node)) {
    // Joining complete classes is not the same as constructing a utility token like bg-${tone}.
    let previous = node.head.text;
    for (const [index, span] of node.templateSpans.entries()) {
      const next = span.literal.text;
      if (/\S$/.test(previous) || /^\S/.test(next) || (!next && index < node.templateSpans.length - 1)) {
        dynamic(node);
        break;
      }
      previous = next;
    }
  } else if (ts.isConditionalExpression(node)) {
    read(node.whenTrue);
    read(node.whenFalse);
  } else if (ts.isBinaryExpression(node)) {
    if (node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
      const left = unwrap(node.left);
      const right = unwrap(node.right);
      if (
        (ts.isStringLiteralLike(left) && /\S$/.test(left.text)) ||
        (ts.isStringLiteralLike(right) && /^\S/.test(right.text))
      ) {
        dynamic(node);
      }
    } else if (
      [ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken].includes(
        node.operatorToken.kind
      )
    ) {
      if (node.operatorToken.kind !== ts.SyntaxKind.AmpersandAmpersandToken) {
        read(node.left);
      }
      read(node.right);
    }
  } else if (ts.isArrayLiteralExpression(node)) {
    for (const element of node.elements) {
      read(element);
    }
  } else if (ts.isObjectLiteralExpression(node)) {
    for (const prop of node.properties) {
      const name = propertyName(prop.name);
      if (name) {
        literal(name, prop.name);
      } else if (prop.name && ts.isComputedPropertyName(prop.name)) {
        read(prop.name.expression);
      }
    }
  } else if (ts.isCallExpression(node) && isCall(node, 'cn')) {
    for (const arg of node.arguments) {
      read(arg);
    }
  }
}

function cvaClasses(call) {
  const config = unwrap(call.arguments[1]);
  const classes = [call.arguments[0]];
  if (config && ts.isObjectLiteralExpression(config)) {
    for (const prop of config.properties) {
      if (!ts.isPropertyAssignment(prop)) {
        continue;
      }
      const initializer = unwrap(prop.initializer);
      if (propertyName(prop.name) === 'variants' && ts.isObjectLiteralExpression(initializer)) {
        for (const dimension of initializer.properties) {
          if (ts.isPropertyAssignment(dimension) && ts.isObjectLiteralExpression(dimension.initializer)) {
            for (const variant of dimension.initializer.properties) {
              if (ts.isPropertyAssignment(variant)) {
                classes.push(variant.initializer);
              }
            }
          }
        }
      } else if (propertyName(prop.name) === 'compoundVariants' && ts.isArrayLiteralExpression(initializer)) {
        for (const variant of initializer.elements) {
          if (ts.isObjectLiteralExpression(variant)) {
            for (const field of variant.properties) {
              if (ts.isPropertyAssignment(field) && ['class', 'className'].includes(propertyName(field.name))) {
                classes.push(field.initializer);
              }
            }
          }
        }
      }
    }
  }
  return classes;
}

const rawValueGuard = createValueGuard(
  () => ({ css: /./ }),
  (value) => value.replace(/\s+/g, ' '),
  (source) => source.css
);
const rawRules = {
  '--color-*': 'raw-color',
  '--text-*': 'raw-font',
  '--text-*--font-weight': 'raw-font',
  '--radius-*': 'raw-spacing',
  '--space-*': 'raw-spacing',
  '--z-index-*': 'raw-z-index'
};

function literalValues(declaration) {
  const found = rawValueGuard.findValueViolations(
    {
      file: 'values.css',
      content: '',
      css: { walkDecls: (visit) => visit(declaration) }
    },
    '\0',
    ''
  );
  const byRule = new Map();
  for (const { kinds, families } of found) {
    for (const [index, family] of families.entries()) {
      const rule = rawRules[family];
      byRule.set(rule, [...(byRule.get(rule) ?? []), kinds[index]]);
    }
  }
  if (declaration.prop.toLowerCase() === 'font-family') {
    // A generic fallback by itself is not a hard-coded typeface. Keep token-based fallback stacks intact.
    const value = declaration.value.trim();
    const generic =
      /^(?:inherit|initial|revert(?:-layer)?|unset|serif|sans-serif|monospace|system-ui|ui-(?:serif|sans-serif|monospace|rounded)|cursive|fantasy|math|emoji|fangsong)$/i;
    if (value && !/\bvar\(/i.test(value) && value.split(',').some((family) => !generic.test(family.trim()))) {
      byRule.set('raw-font', [`font family ${value}`]);
    }
  }
  return byRule;
}

function selectorSignals(selector) {
  const text = selector.replace(/\\.|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '');
  return {
    id: /\[\s*id(?:\s*\]|\s*[~|^$*]?=)/i.test(text) || /#[\w-]+/.test(text.replace(/\[[^\]]*\]/g, '')),
    mirrors: list(new Set([...text.replace(/\[[^\]]*\]/g, '').matchAll(/\.is-[\w-]+/g)].map(([name]) => name)))
  };
}

function utilityParts(token) {
  // ':' is a variant separator only outside arbitrary selectors/values.
  const parts = [];
  let depth = 0;
  let start = 0;
  for (let index = 0; index < token.length; index++) {
    if (token[index] === '\\') {
      index++;
    } else if (token[index] === '[' || token[index] === '(') {
      depth++;
    } else if (token[index] === ']' || token[index] === ')') {
      depth--;
    } else if (token[index] === ':' && depth === 0) {
      parts.push(token.slice(start, index));
      start = index + 1;
    }
  }
  return [...parts, token.slice(start)];
}

function utilityDeclaration(base, tokens) {
  const custom = /^\[([\w-]+):(.+)\](?:\/[^\s]+)?$/.exec(base);
  if (custom) {
    return { prop: custom[1], value: custom[2].replace(/(?<!\\)_/g, ' ') };
  }
  const arbitrary = /^-?([\w-]+)-\[(.+)\](?:\/[^\s]+)?$/.exec(base);
  if (arbitrary) {
    const [, prefix, raw] = arbitrary;
    const [hint, value] = /^(color|length|size|family-name|number):/.test(raw)
      ? [raw.slice(0, raw.indexOf(':')), raw.slice(raw.indexOf(':') + 1)]
      : ['', raw];
    const prop = /^(?:p[xysetrbl]?|m[xysetrbl]?|gap(?:-[xy])?)$/.test(prefix)
      ? 'padding'
      : /^rounded(?:-|$)/.test(prefix)
        ? 'border-radius'
        : prefix === 'z'
          ? 'z-index'
          : prefix === 'font'
            ? /^[+-]?\d/.test(value) || hint === 'number'
              ? 'font-weight'
              : 'font-family'
            : prefix === 'text' && (['length', 'size'].includes(hint) || /^(?:[.\d]|calc\(|clamp\()/.test(value))
              ? 'font-size'
              : /^(?:text|bg|border(?:-\w+)?|outline|ring(?:-offset)?|fill|stroke|decoration|accent|caret|shadow|divide(?:-[xy])?|from|via|to)$/.test(
                    prefix
                  )
                ? 'color'
                : undefined;
    return prop ? { prop, value: `${base.startsWith('-z-') ? '-' : ''}${value.replace(/(?<!\\)_/g, ' ')}` } : undefined;
  }
  const rawZ = /^(-?)z-(\d+)$/.exec(base);
  if (rawZ) {
    return { prop: 'z-index', value: `${rawZ[1]}${rawZ[2]}` };
  }
  const color =
    /^(?:text|bg|border(?:-[xysetrbl])?|outline|ring(?:-offset)?|fill|stroke|from|via|to)-([\w-]+)(?:\/[^\s]+)?$/.exec(
      base
    )?.[1];
  if (color && !tokens.has(`--color-${color}`)) {
    if (NAMED_COLORS.has(color)) {
      return { prop: 'color', value: color };
    }
    if (
      /^(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-(?:50|[1-9]00|950)$/.test(
        color
      )
    ) {
      return { rule: 'raw-color', detail: 'default palette color without a matching theme token' };
    }
  }
  const typography = /^(text|font)-([\w-]+)$/.exec(base);
  if (typography) {
    const [, kind, value] = typography;
    if (
      (kind === 'text' && /^(?:xs|sm|base|lg|xl|[2-9]xl)$/.test(value) && !tokens.has(`--text-${value}`)) ||
      (kind === 'font' &&
        /^(?:thin|extralight|light|normal|medium|semibold|bold|extrabold|black)$/.test(value) &&
        !tokens.has(`--font-weight-${value}`)) ||
      (kind === 'font' && /^(?:mono|sans|serif)$/.test(value) && !tokens.has(`--font-${value}`))
    ) {
      return { rule: 'raw-font', detail: 'default typography utility without a matching theme token' };
    }
  }
  return undefined;
}

function layoutRoles(unit) {
  const stem = unit.name;
  return ['types.ts', `use${stem}.ts`, `${stem}.tsx`, `${stem}.test.tsx`, `${stem}.stories.tsx`, 'index.ts'];
}

function meaningful(source) {
  return source.statements.some(
    (statement) =>
      !ts.isEmptyStatement(statement) &&
      !(
        ts.isExportDeclaration(statement) &&
        !statement.moduleSpecifier &&
        statement.exportClause &&
        ts.isNamedExports(statement.exportClause) &&
        statement.exportClause.elements.length === 0
      )
  );
}

function storyCoverage(program, checker, stories) {
  const symbols = new Set();
  function note(node) {
    const symbol = unalias(checker, binding(checker, node));
    if (symbol) {
      symbols.add(symbol);
    }
  }
  for (const file of stories) {
    const source = program.getSourceFile(file);
    const exported = source?.statements.find(ts.isExportAssignment);
    if (!exported || exported.isExportEquals) {
      continue;
    }
    function initializer(node) {
      const value = unwrap(node);
      if (ts.isIdentifier(value)) {
        return binding(checker, value)?.valueDeclaration?.initializer;
      }
      return value;
    }
    const meta = unwrap(initializer(exported.expression));
    if (!meta || !ts.isObjectLiteralExpression(meta)) {
      continue;
    }
    const propertyValue = (property) =>
      ts.isShorthandPropertyAssignment(property) ? property.name : unwrap(property.initializer);
    for (const prop of meta.properties) {
      const name = propertyName(prop.name);
      const value = propertyValue(prop);
      if (name === 'component' && value) {
        note(value);
      } else if (name === 'subcomponents' && value) {
        const parts = unwrap(initializer(value));
        if (parts && ts.isObjectLiteralExpression(parts)) {
          for (const part of parts.properties) {
            const component = propertyValue(part);
            if (component) {
              note(component);
            }
          }
        }
      }
    }
    const seen = new Set();
    function visit(node) {
      if (!node || seen.has(node) || ts.isTypeNode(node)) {
        return;
      }
      seen.add(node);
      if (ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) {
        note(node.tagName);
      } else if (ts.isIdentifier(node)) {
        const declaration = checker.getSymbolAtLocation(node)?.valueDeclaration;
        if (declaration?.getSourceFile() === source) {
          visit(declaration.initializer);
        }
      } else if (ts.isSpreadAssignment(node)) {
        visit(node.expression);
      }
      ts.forEachChild(node, visit);
    }
    for (const statement of source.statements) {
      if (
        (ts.isVariableStatement(statement) || ts.isFunctionDeclaration(statement)) &&
        statement.modifiers?.some(({ kind }) => kind === ts.SyntaxKind.ExportKeyword)
      ) {
        visit(statement);
      }
    }
  }
  return symbols;
}

function audit(root, selected) {
  const repoPath = (file) => slash(relative(root, resolve(root, file)));
  const read = (file) => {
    const path = resolve(root, file);
    return lstatSync(path, { throwIfNoEntry: false })?.isFile() ? readFileSync(path, 'utf8') : undefined;
  };
  if (read(barrel) === undefined) {
    throw new Error(`Cannot read ${barrel}; run from the workspace root`);
  }
  const files = projectFiles(root);
  const stories = files.filter((file) => storyFile.test(file)).map((file) => resolve(root, file));
  const config = ts.readConfigFile(resolve(root, 'tsconfig.json'), ts.sys.readFile).config ?? {};
  const { options } = ts.parseJsonConfigFileContent(config, { ...ts.sys, readDirectory: () => [] }, root);
  const program = ts.createProgram([resolve(root, barrel), ...stories], {
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    jsx: ts.JsxEmit.Preserve,
    ...options,
    noLib: true,
    types: []
  });
  const checker = program.getTypeChecker();
  const source = program.getSourceFile(resolve(root, barrel));
  const exported = checker.getSymbolAtLocation(source);
  const exports = exported ? checker.getExportsOfModule(exported) : [];
  const exceptions = readExceptions(read);
  const bindings = new Map();
  const isCall = (call, name) => {
    const source = call.getSourceFile();
    if (!bindings.has(source)) {
      bindings.set(source, authoredBindings(source));
    }
    return bindings.get(source)[name].has(call.expression.getText(source));
  };
  const inventory = new Map();
  const runtime = new Map();
  for (const symbol of exports) {
    const target = unalias(checker, symbol);
    const origin = findOrigin(symbol, checker, repoPath);
    if ((!(target.flags & ts.SymbolFlags.Value) && !origin.upstream) || !hasValuePath(checker, exported, symbol.name)) {
      continue;
    }
    const node = origin.node ?? target.valueDeclaration ?? symbol.declarations?.[0];
    const file = node ? repoPath(node.getSourceFile().fileName) : barrel;
    const name = symbol.name;
    const ownName = target.valueDeclaration?.name?.getText() ?? name;
    const isPart =
      /^[A-Z]/.test(name) &&
      (origin.upstream ||
        (origin.unit &&
          /\.tsx$/.test(file) &&
          (functionFor(node, checker) ||
            (ts.isVariableDeclaration(node) &&
              node.initializer &&
              (ts.isPropertyAccessExpression(unwrap(node.initializer)) ||
                ts.isCallExpression(unwrap(node.initializer)))))));
    const entry = {
      name,
      ownName,
      node,
      file: file.startsWith(`${src}/`) ? file : barrel,
      symbol: target,
      origin,
      isPart
    };
    runtime.set(name, entry);
    if (isPart) {
      const unit = inventory.get(origin.unit.path) ?? { ...origin.unit, parts: [] };
      unit.parts.push(entry);
      inventory.set(unit.path, unit);
    }
  }
  const units = [...inventory.values()];
  for (const unit of units) {
    const stem = unit.parts.find((part) => kebab(part.ownName) === unit.slug)?.ownName;
    unit.name = stem ?? pascal(unit.slug);
    unit.parts.sort((a, b) => compare(a.name, b.name));
    unit.upstream = unit.parts.every((part) => part.origin.upstream);
  }
  units.sort(
    (a, b) => levels.indexOf(a.level) - levels.indexOf(b.level) || compare(a.name, b.name) || compare(a.path, b.path)
  );
  const matches =
    selected === undefined
      ? units
      : units.filter((unit) => unit.name === selected || unit.parts.some((part) => part.name === selected));
  if (matches.length === 0 && selected !== undefined) {
    throw new UsageError(`Unknown unit: ${selected}`);
  }
  const included = new Set(matches.map((unit) => unit.path));
  const findings = new Map();
  const applied = new Map();
  function note(unit, file, line, rule, severity, reason, { part = null, subject = reason } = {}) {
    if (selected !== undefined && !included.has(unit.path)) {
      return;
    }
    const exception = exceptions.get(JSON.stringify([rule, file, subject]));
    if (exception) {
      const key = JSON.stringify([unit.path, rule, file, line, subject]);
      applied.set(key, { unit: unit.name, line, ...exception });
      if (exception.effect !== 'review') {
        return;
      }
      severity = 'candidate';
      reason = `${reason} ${exception.reason}`;
    }
    const finding = { unit: unit.name, level: unit.level, part, rule, file, line, severity, reason };
    findings.set(JSON.stringify(finding), finding);
  }
  const noteNode = (unit, node, rule, severity, reason, details) =>
    note(unit, repoPath(node.getSourceFile().fileName), position(node), rule, severity, reason, details);
  const tokens = new Set();
  const theme = read('packages/tokens/src/theme.css');
  if (theme) {
    parseCss(theme).walkDecls(/^--/, ({ prop }) => {
      tokens.add(prop);
    });
  }
  const production = read(cssEntry);
  const patterns = [];
  let explicitSources = false;
  if (production) {
    const css = parseCss(production);
    css.walkAtRules('source', ({ params }) => {
      const match = /^(not\s+)?['"]([^'"]+)['"]$/.exec(params);
      if (match) {
        patterns.push({ exclude: Boolean(match[1]), pattern: posix.join(posix.dirname(cssEntry), match[2]) });
      }
    });
    css.walkAtRules('tailwind', ({ params }) => {
      explicitSources ||= /\bsource\(none\)/.test(params);
    });
  }
  const registered = (file) =>
    patterns.some(({ exclude, pattern }) => !exclude && matchesGlob(file, pattern)) &&
    !patterns.some(({ exclude, pattern }) => exclude && matchesGlob(file, pattern));
  const markerOwners = new Map();
  const documented = storyCoverage(program, checker, stories);

  function noteValues(unit, file, line, declaration, context = `${declaration.prop}: ${declaration.value}`) {
    for (const [rule, values] of literalValues(declaration)) {
      note(
        unit,
        file,
        line,
        rule,
        rule === 'raw-z-index' ? 'mismatch' : 'candidate',
        `${context} writes ${values.join(' and ')} instead of a token.`
      );
    }
  }

  function scanClasses(unit, expression) {
    classPieces(
      expression,
      (text, node) => {
        const file = repoPath(node.getSourceFile().fileName);
        const line = position(node);
        for (const token of text.trim().split(/\s+/)) {
          const parts = utilityParts(token);
          const base = parts.pop().replace(/^!|!$/g, '');
          if (/^is-[\w-]+$/.test(base)) {
            note(
              unit,
              file,
              line,
              'state-mirror',
              'candidate',
              `Class .${base} may mirror state; check legacy parity before migration.`
            );
          }
          for (const variant of parts.filter((value) => value.startsWith('[') && value.endsWith(']'))) {
            const { id, mirrors } = selectorSignals(variant.slice(1, -1));
            if (id) {
              note(unit, file, line, 'id-selector', 'mismatch', `Arbitrary variant ${variant} styles by ID.`);
            }
            for (const mirror of mirrors) {
              note(
                unit,
                file,
                line,
                'state-mirror',
                'candidate',
                `Arbitrary variant ${variant} selects ${mirror}; check legacy parity.`
              );
            }
          }
          const value = utilityDeclaration(base, tokens);
          if (value?.rule && theme) {
            note(unit, file, line, value.rule, 'candidate', `${token} uses a ${value.detail}.`);
          } else if (value?.prop) {
            noteValues(unit, file, line, value, token);
          }
        }
      },
      (node) =>
        noteNode(
          unit,
          node,
          'dynamic-class',
          'mismatch',
          'Class interpolation constructs a utility token that source scanning cannot see.'
        ),
      isCall,
      checker
    );
  }

  function scanTypeScript(unit, source) {
    const file = repoPath(source.fileName);
    const local = (node) => repoPath(node.getSourceFile().fileName).startsWith(`${unit.path}/`);
    const inspectStyle = trackExpressions(checker, local, (node) => {
      if (!ts.isObjectLiteralExpression(node)) {
        return false;
      }
      for (const property of node.properties) {
        if (!(ts.isPropertyAssignment(property) || ts.isShorthandPropertyAssignment(property))) {
          continue;
        }
        const name = propertyName(property.name);
        const value = unwrap(property.initializer);
        if (!name || value?.kind === ts.SyntaxKind.UndefinedKeyword || value?.getText() === 'undefined') {
          continue;
        }
        const custom = name.startsWith('--');
        noteNode(
          unit,
          property,
          'inline-style',
          custom ? 'candidate' : 'mismatch',
          custom
            ? `Inline custom property ${name}; verify its bounded geometry or appearance role.`
            : `Inline style sets ${name}.`,
          { subject: property.getText() }
        );
        if (value && (ts.isStringLiteralLike(value) || ts.isNumericLiteral(value))) {
          const prop = custom ? name : name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
          const cssValue =
            !custom &&
            ts.isNumericLiteral(value) &&
            /^(?:margin|padding|gap|(?:row|column)-gap|font-size|border.*radius)/.test(prop)
              ? `${value.text}px`
              : value.text;
          noteValues(unit, repoPath(property.getSourceFile().fileName), position(property), { prop, value: cssValue });
        }
      }
      return true;
    });
    walk(source, (node) => {
      if (ts.isInterfaceDeclaration(node)) {
        noteNode(unit, node, 'ts-interface', 'mismatch', 'Use a type alias instead of an interface declaration.');
      } else if (node.kind === ts.SyntaxKind.AnyKeyword) {
        noteNode(unit, node, 'ts-any', 'mismatch', 'Explicit any type.');
      } else if (ts.isImportDeclaration(node) || ts.isImportEqualsDeclaration(node) || ts.isCallExpression(node)) {
        const module = ts.isImportDeclaration(node)
          ? moduleName(node)
          : ts.isImportEqualsDeclaration(node) &&
              ts.isExternalModuleReference(node.moduleReference) &&
              ts.isStringLiteral(node.moduleReference.expression)
            ? node.moduleReference.expression.text
            : ts.isCallExpression(node) &&
                (node.expression.kind === ts.SyntaxKind.ImportKeyword || node.expression.getText() === 'require') &&
                node.arguments[0] &&
                ts.isStringLiteral(node.arguments[0])
              ? node.arguments[0].text
              : '';
        const clause = ts.isImportDeclaration(node) && node.importClause;
        if (
          isRadix(module) &&
          !(
            radixPackage.test(module) &&
            clause &&
            !clause.name &&
            clause.namedBindings &&
            ts.isNamespaceImport(clause.namedBindings)
          )
        ) {
          noteNode(
            unit,
            node,
            'radix-import',
            'mismatch',
            `Use an individual Radix namespace import instead of this ${module} import.`
          );
        }
        if (
          module.endsWith('.css') &&
          (!module.startsWith('.') ||
            !posix.join(posix.dirname(file), module).startsWith(`${unit.path}/`) ||
            !files.includes(posix.join(posix.dirname(file), module)))
        ) {
          noteNode(
            unit,
            node,
            'css-role',
            'candidate',
            `Stylesheet import ${module} is external to this unit or missing; verify its role.`
          );
        }
        if (ts.isCallExpression(node) && isCall(node, 'cva')) {
          if (posix.basename(file) !== 'types.ts') {
            noteNode(unit, node, 'cva-location', 'mismatch', 'CVA declaration is outside types.ts.');
          }
          if (explicitSources && !registered(file) && !isMarkerOnlyCva(node)) {
            noteNode(
              unit,
              node,
              'cva-source',
              'candidate',
              `No production @source registration in ${cssEntry} covers this CVA.`
            );
          }
          for (const expression of cvaClasses(node)) {
            scanClasses(unit, expression);
          }
        } else if (ts.isCallExpression(node) && isCall(node, 'cn')) {
          scanClasses(unit, node);
        }
      } else if (ts.isJsxAttribute(node) || ts.isPropertyAssignment(node) || ts.isVariableDeclaration(node)) {
        const name = propertyName(node.name);
        const initializer =
          node.initializer && ts.isJsxExpression(node.initializer) ? node.initializer.expression : node.initializer;
        if (name && /(?:^className$|ClassName$)/.test(name)) {
          scanClasses(unit, initializer);
        }
        if (name && /(?:^style$|Style$)/.test(name)) {
          inspectStyle(initializer);
        }
      } else if (ts.isJsxSpreadAttribute(node)) {
        inspectStyle(node.expression, ['style']);
      }
    });
  }

  function checkPart(unit, part) {
    const details = { part: part.name };
    const line = part.node ? position(part.node) : 1;
    if (!documented.has(part.symbol)) {
      note(
        unit,
        part.file,
        line,
        'story-coverage',
        'candidate',
        'No story meta, subcomponent, or reachable story JSX for this public export.',
        details
      );
    }
    if (part.origin.upstream) {
      return;
    }
    const fn = functionFor(part.node, checker);
    if (!fn) {
      return;
    }
    let composed = false;
    let surface = false;
    const markers = new Set();
    const readClass = trackExpressions(
      checker,
      (node) => repoPath(node.getSourceFile().fileName).startsWith(`${unit.path}/`),
      (node, read) => {
        if (ts.isCallExpression(node)) {
          if (isCall(node, 'cn')) {
            composed = true;
            for (const argument of node.arguments) {
              read(argument);
            }
            return true;
          }
          if (isCall(node, 'cva')) {
            for (const expression of cvaClasses(node)) {
              read(expression);
            }
            return true;
          }
          const declaration = unalias(checker, binding(checker, node.expression))?.valueDeclaration;
          read(
            declaration && ts.isShorthandPropertyAssignment(declaration) ? declaration.name : declaration?.initializer
          );
        }
        if (ts.isArrayLiteralExpression(node)) {
          for (const element of node.elements) {
            read(element);
          }
          return true;
        }
        if (ts.isStringLiteralLike(node)) {
          for (const token of node.text.split(/\s+/)) {
            if (/^eg-[a-z\d]+(?:-[a-z\d]+)*$/.test(token)) {
              markers.add(token);
            }
          }
          return true;
        }
        return false;
      }
    );
    function rootOpening(opening) {
      surface ||= /^[a-z]/.test(opening.tagName.getText());
      for (const attribute of opening.attributes.properties) {
        if (ts.isJsxAttribute(attribute) && propertyName(attribute.name) === 'className') {
          surface = true;
          const value = attribute.initializer;
          readClass(value && ts.isJsxExpression(value) ? value.expression : value);
        } else if (ts.isJsxSpreadAttribute(attribute)) {
          readClass(attribute.expression, ['className']);
        }
      }
      surface ||= composed || markers.size > 0;
    }
    const readRoot = trackExpressions(
      checker,
      (node) => repoPath(node.getSourceFile().fileName).startsWith(`${unit.path}/`),
      (node, read) => {
        if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) {
          rootOpening(ts.isJsxElement(node) ? node.openingElement : node);
          return true;
        }
        if (ts.isJsxFragment(node)) {
          for (const child of node.children) {
            read(ts.isJsxExpression(child) ? child.expression : child);
          }
          return true;
        }
        return false;
      }
    );
    for (const node of returnValues(fn)) {
      readRoot(node);
    }
    if (surface && !composed) {
      note(
        unit,
        part.file,
        line,
        'cn-composition',
        'candidate',
        'No cn() composition traced to the rendered className surface.',
        details
      );
    }
    if (part.ownName === unit.name) {
      const expected = unit.name === 'IconButton' ? 'eg-icon-btn' : undefined;
      if (surface && !(expected ? markers.has(expected) : markers.size)) {
        note(
          unit,
          part.file,
          line,
          'stable-root',
          'candidate',
          `No stable ${expected ?? 'eg-*'} marker traced to a rendered root.`,
          details
        );
      }
      for (const marker of markers) {
        const owners = markerOwners.get(marker) ?? new Set();
        owners.add(unit);
        markerOwners.set(marker, owners);
      }
    }
  }

  function checkCss(unit, file, text) {
    note(
      unit,
      file,
      1,
      'css-role',
      'candidate',
      'Verify this stylesheet has a named, approved role that utilities cannot express.',
      { subject: 'stylesheet' }
    );
    let css;
    try {
      css = parseCss(text, { from: file });
    } catch (error) {
      note(
        unit,
        file,
        error.line ?? 1,
        'css-parse',
        'candidate',
        `Cannot parse stylesheet: ${error.reason ?? 'unknown CSS syntax'}.`
      );
      return;
    }
    let content = false;
    let layerLine;
    css.walkAtRules('import', () => {
      content = true;
    });
    css.walkRules((rule) => {
      const line = rule.source.start.line;
      const { id, mirrors } = selectorSignals(rule.selector);
      if (id) {
        note(unit, file, line, 'id-selector', 'mismatch', `Selector ${rule.selector} styles by ID.`);
      }
      for (const mirror of mirrors) {
        note(
          unit,
          file,
          line,
          'state-mirror',
          'candidate',
          `Selector uses ${mirror}; verify parity before migrating legacy state classes.`
        );
      }
      if (rule.nodes.some((node) => node.type === 'decl')) {
        let layered = false;
        for (let parent = rule.parent; parent; parent = parent.parent) {
          if (
            parent.type === 'atrule' &&
            ((parent.name === 'layer' && parent.params === 'components') || /keyframes$/i.test(parent.name))
          ) {
            layered = true;
            break;
          }
        }
        if (!layered) {
          layerLine ??= line;
        }
      }
    });
    css.walkDecls((decl) => {
      content = true;
      const line = decl.source.start.line;
      if (decl.important) {
        note(unit, file, line, 'css-important', 'mismatch', `!important on ${decl.prop}.`);
      }
      noteValues(unit, file, line, decl);
    });
    if (!content) {
      note(unit, file, 1, 'css-empty', 'mismatch', 'Stylesheet has no declarations or imports.');
    }
    if (layerLine) {
      note(
        unit,
        file,
        layerLine,
        'css-layer',
        'candidate',
        'Hand-authored rule is outside @layer components; check the import layer and approved role.'
      );
    }
  }

  for (const unit of matches) {
    const roles = layoutRoles(unit);
    const expected = new Set(roles);
    for (const part of unit.parts) {
      for (const file of [
        `${part.ownName}.tsx`,
        `${part.ownName}.test.tsx`,
        `${part.ownName}.stories.tsx`,
        `use${part.ownName}.ts`
      ]) {
        expected.add(file);
      }
      checkPart(unit, part);
    }
    const memberFiles = files.filter((file) => file.startsWith(`${unit.path}/`));
    const readSource = (file) =>
      program.getSourceFile(resolve(root, file)) ?? ts.createSourceFile(file, read(file), ts.ScriptTarget.Latest, true);
    for (const role of unit.upstream ? ['index.ts'] : roles) {
      const file = `${unit.path}/${role}`;
      if (!memberFiles.includes(file)) {
        note(unit, file, 1, 'file-role', 'mismatch', `Missing required file ${role}.`);
      } else if (!meaningful(readSource(file))) {
        note(unit, file, 1, 'file-role', 'mismatch', `Required file ${role} has no substantive statements.`);
      }
    }
    for (const file of memberFiles) {
      if (file.endsWith('.css')) {
        checkCss(unit, file, read(file));
        continue;
      }
      if (!expected.has(file.slice(unit.path.length + 1))) {
        note(
          unit,
          file,
          1,
          'extra-file',
          'candidate',
          'Not one of the expected unit or public-part file roles; verify explicit spec approval.'
        );
      }
      if (codeFile.test(file) && !auxiliaryFile.test(file)) {
        scanTypeScript(unit, readSource(file));
      }
    }
  }
  // This frozen compatibility bundle is not a component stylesheet. Only attribute state
  // mirrors that can be linked to a known root, keeping the parity warning visible.
  const legacy = read(legacyCss);
  if (legacy && markerOwners.size) {
    parseCss(legacy).walkRules(({ selector, source }) => {
      const { mirrors } = selectorSignals(selector);
      if (!mirrors.length) {
        return;
      }
      for (const group of selector.split(',').filter((group) => selectorSignals(group).mirrors.length)) {
        const roots = new Set([...group.matchAll(/\.(eg-[\w-]+)/g)].map(([, marker]) => marker.split(/__|--/)[0]));
        for (const marker of roots) {
          for (const unit of markerOwners.get(marker) ?? []) {
            note(
              unit,
              legacyCss,
              source.start.line,
              'state-mirror',
              'candidate',
              `Legacy selector uses ${selectorSignals(group).mirrors.join(', ')}.`,
              { subject: 'legacy .is-* selector' }
            );
          }
        }
      }
    });
  }

  const artifact = read(artifactFile);
  const published = artifact
    ? new Set(
        JSON.parse(artifact)
          .components.filter((entry) => entry.package === '@egdev/ui')
          .flatMap((entry) => [entry.name, ...(entry.parts ?? []).map((part) => part.name)])
      )
    : undefined;
  function isRecipe(expression, source, seen = new Set()) {
    const node = unwrap(expression);
    if (!node || node.getSourceFile() !== source || seen.has(node)) {
      return false;
    }
    const check = (child) => isRecipe(child, source, new Set(seen).add(node));
    if (ts.isCallExpression(node)) {
      return isCall(node, 'cva') || (isCall(node, 'cn') ? node.arguments.some(check) : check(node.expression));
    }
    if (ts.isIdentifier(node) || ts.isPropertyAccessExpression(node)) {
      const declaration = binding(checker, node)?.valueDeclaration;
      if (declaration && ts.isFunctionDeclaration(declaration)) {
        return check(declaration);
      }
      return check(
        declaration && ts.isShorthandPropertyAssignment(declaration) ? declaration.name : declaration?.initializer
      );
    }
    if (ts.isObjectLiteralExpression(node)) {
      return (
        node.properties.length > 0 &&
        node.properties.every((field) => {
          if (ts.isPropertyAssignment(field)) {
            return check(field.initializer);
          }
          return ts.isShorthandPropertyAssignment(field) && check(field.name);
        })
      );
    }
    return ts.isFunctionDeclaration(node) && returnValues(node).some(check);
  }
  for (const entry of runtime.values()) {
    const { file, name, node, origin, isPart } = entry;
    const unit = inventory.get(origin.unit?.path) ?? unassigned;
    const line = file === barrel ? 1 : position(node);
    const recipe =
      posix.basename(file) === 'types.ts' &&
      node &&
      isRecipe(ts.isVariableDeclaration(node) ? node.initializer : node, node.getSourceFile());
    if (!isPart && name !== 'cn' && !recipe) {
      note(
        unit,
        file,
        line,
        'public-export',
        'candidate',
        `Runtime export ${name} is not a React part or a CVA recipe in types.ts; verify its public role.`
      );
    }
    if (published && !published.has(name)) {
      note(
        unit,
        file,
        line,
        'artifact-export',
        'candidate',
        `Public export ${name} has no entry or part in ${artifactFile}.`,
        { part: isPart ? name : null }
      );
    }
  }
  for (const name of published ?? []) {
    if (!runtime.has(name)) {
      note(
        unassigned,
        artifactFile,
        1,
        'artifact-export',
        'candidate',
        `Artifact entry ${name} has no runtime export in ${barrel}.`
      );
    }
  }
  for (const symbol of exports.filter(({ name }) => /Props$/.test(name))) {
    const { node, unit: origin } = findOrigin(symbol, checker, repoPath);
    const unit = inventory.get(origin?.path);
    if (!unit || !node || !(ts.isTypeAliasDeclaration(node) || ts.isInterfaceDeclaration(node))) {
      continue;
    }
    const name = symbol.name.slice(0, -5);
    const part = unit.parts.find((part) => part.name === name || part.ownName === name)?.name ?? null;
    function inspectType(type) {
      if (ts.isUnionTypeNode(type) || ts.isIntersectionTypeNode(type)) {
        type.types.forEach(inspectType);
      } else if (ts.isParenthesizedTypeNode(type)) {
        inspectType(type.type);
      } else if (ts.isTypeLiteralNode(type) || ts.isInterfaceDeclaration(type)) {
        for (const member of type.members.filter(ts.isPropertySignature)) {
          const tags = ts.getJSDocTags(member);
          const control = tags.find(({ tagName }) => tagName.text === 'control')?.comment;
          if (
            !['text', 'number', 'boolean', 'select', 'false'].includes(control) ||
            (control === 'false' && !tags.some(({ tagName, comment }) => tagName.text === 'controlReason' && comment))
          ) {
            noteNode(
              unit,
              member,
              'prop-control',
              'candidate',
              `${symbol.name}.${member.name.getText()} has no supported @control metadata (including a reason for false).`,
              { part }
            );
          }
        }
      }
    }
    inspectType(ts.isTypeAliasDeclaration(node) ? node.type : node);
  }
  return summarize(matches, [...findings.values()], [...applied.values()]);
}

function summarize(units, findings, exceptions) {
  const tally = () => ({ mismatch: 0, candidate: 0 });
  const bySeverity = tally();
  const byRule = Object.fromEntries(ruleIds.map((rule) => [rule, tally()]));
  const byLevel = Object.fromEntries(levels.map((level) => [level, { units: 0, parts: 0, ...tally() }]));
  for (const unit of units) {
    byLevel[unit.level].units++;
    byLevel[unit.level].parts += unit.parts.length;
  }
  for (const finding of findings) {
    bySeverity[finding.severity]++;
    byLevel[finding.level][finding.severity]++;
    byRule[finding.rule][finding.severity]++;
  }
  if (Object.values(byLevel.unassigned).every((count) => count === 0)) {
    delete byLevel.unassigned;
  }
  findings.sort(
    (a, b) =>
      levels.indexOf(a.level) - levels.indexOf(b.level) ||
      compare(a.unit, b.unit) ||
      compare(a.file, b.file) ||
      a.line - b.line ||
      compare(a.part ?? '', b.part ?? '') ||
      compare(a.rule, b.rule) ||
      compare(a.reason, b.reason)
  );
  exceptions.sort(
    (a, b) =>
      compare(a.unit, b.unit) ||
      compare(a.file, b.file) ||
      a.line - b.line ||
      compare(a.rule, b.rule) ||
      compare(a.subject, b.subject)
  );
  return {
    summary: {
      units: units.length,
      parts: units.reduce((total, unit) => total + unit.parts.length, 0),
      findings: findings.length,
      bySeverity,
      byRule,
      byLevel
    },
    units: units.map(({ name, path, level, parts }) => ({ name, path, level, parts: parts.map((part) => part.name) })),
    findings,
    exceptions
  };
}

function markdown({ summary, units, findings, exceptions }) {
  const { bySeverity, byLevel, byRule } = summary;
  const lines = [
    '# M3 audit pre-pass',
    '',
    'Advisory source observations only; no compliance verdict, fixes, or CI threshold.',
    '',
    '## Summary',
    '',
    `${summary.units} units, ${summary.parts} public React exports/parts, ${summary.findings} findings: ${bySeverity.mismatch} mismatch, ${bySeverity.candidate} candidate.`,
    `${exceptions.length} observations matched a scoped exception (see JSON for scope and reasons).`,
    '',
    '| Rule | Mismatch | Candidate |',
    '| --- | ---: | ---: |',
    ...Object.entries(byRule).map(([rule, counts]) => `| ${rule} | ${counts.mismatch} | ${counts.candidate} |`),
    '',
    '| Level | Units | Parts | Mismatch | Candidate |',
    '| --- | ---: | ---: | ---: | ---: |',
    ...Object.entries(byLevel).map(
      ([level, counts]) => `| ${level} | ${counts.units} | ${counts.parts} | ${counts.mismatch} | ${counts.candidate} |`
    ),
    '',
    '## Findings by unit',
    ''
  ];
  const groups = [...units];
  if (findings.some(({ level }) => level === 'unassigned')) {
    groups.push(unassigned);
  }
  for (const unit of groups) {
    lines.push(`### ${unit.name} (${unit.level})`, '');
    const rows = findings.filter(({ unit: name, level }) => name === unit.name && level === unit.level);
    if (rows.length === 0) {
      lines.push('No source flags.', '');
      continue;
    }
    for (const { part, rule, file, line, severity, reason } of rows) {
      lines.push(
        `- ${severity} **${rule}**${part ? ` (${part})` : ''} \`${file}:${line}\` — ${reason.replace(/\s+/g, ' ')}`
      );
    }
    lines.push('');
  }
  return lines.join('\n');
}

class UsageError extends Error {}

function parseArgs(args) {
  const seen = new Set();
  let unit;
  for (let index = 0; index < args.length; index++) {
    const arg = args[index];
    if (!['--unit', '--json'].includes(arg)) {
      throw new UsageError(`Unknown argument: ${arg}`);
    }
    if (seen.has(arg)) {
      throw new UsageError(`Duplicate option: ${arg}`);
    }
    seen.add(arg);
    if (arg === '--unit') {
      unit = args[++index];
      if (!unit?.trim() || unit.startsWith('-')) {
        throw new UsageError('--unit requires a name');
      }
    }
  }
  return { unit, json: seen.has('--json') };
}

try {
  const args = process.argv.slice(2);
  if (args.length === 1 && args[0] === '--help') {
    process.stdout.write(usage);
  } else {
    const { unit, json } = parseArgs(args);
    const report = audit(process.cwd(), unit);
    process.stdout.write(json ? `${JSON.stringify(report, null, 2)}\n` : markdown(report));
  }
} catch (error) {
  if (error instanceof UsageError) {
    process.stderr.write(`${error.message}\n${usage}`);
    process.exitCode = 2;
  } else {
    process.stderr.write(`M3 audit pre-pass: ${error.message}\n`);
    process.exitCode = 1;
  }
}
