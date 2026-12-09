import assert from 'node:assert/strict';
import childProcess, { spawn } from 'node:child_process';
import { EventEmitter, once } from 'node:events';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { PassThrough } from 'node:stream';
import test from 'node:test';
import { setImmediate as flush } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { readPackedFile } from '../packages/cli/src/release.mjs';
import { composite, contrast } from '../packages/tokens/tests/fixtures/contrast.mjs';
import { createUiLibLiteralResolver } from './lib/artifact-static-literals.mjs';
import { emittedFocusShadow, focusShadowDeclaration } from './lib/focus-shadow.mjs';
import { packReleaseSet, releaseMembers } from './lib/pack-packages.mjs';
import { chromePath, withBuiltDocs, withPilotBrowser } from './lib/pilot-browser.mjs';

// Build first: the export and browser checks use built artifacts. The React version matrix runs separately.
const root = fileURLToPath(new URL('../', import.meta.url));
const manifest = (name) => JSON.parse(readFileSync(resolve(root, `packages/${name}/package.json`), 'utf8'));
const ui = manifest('ui');
const tokens = manifest('tokens');

let cvaSources;

function uiCvaProgram() {
  if (!cvaSources) {
    const tsconfig = resolve(root, 'packages/ui/tsconfig.json');
    const { config, error } = ts.readConfigFile(tsconfig, ts.sys.readFile);
    assert.equal(error, undefined, 'UI tsconfig must be readable');
    const { options, errors } = ts.parseJsonConfigFileContent(config, ts.sys, dirname(tsconfig));
    assert.deepEqual(errors, [], 'UI tsconfig must be valid');
    const program = ts.createProgram([resolve(root, 'packages/ui/src/index.ts')], options);
    const pathOf = (path) => relative(root, path).replaceAll('\\', '/');
    const { classListFromLib } = createUiLibLiteralResolver(program.getTypeChecker(), pathOf);
    cvaSources = { program, classListFromLib };
  }
  return cvaSources;
}

function uiCvaSource(path) {
  const source = uiCvaProgram().program.getSourceFile(resolve(root, path));
  assert.ok(source, `Missing UI source: ${path}`);
  return source;
}

function isCvaCall(node) {
  return ts.isCallExpression(node) && node.expression.getText() === 'cva';
}

function cvaClassText(node) {
  if (ts.isStringLiteralLike(node)) {
    return node.text;
  }
  if (!ts.isIdentifier(node)) {
    return undefined;
  }
  let value = node;
  while (value.parent && ts.isArrayLiteralExpression(value.parent)) {
    value = value.parent;
  }
  const owner = value.parent;
  // Include direct class values, not identifiers nested in expressions such as String(value).
  if (
    owner &&
    ((isCvaCall(owner) && owner.arguments[0] === value) ||
      (ts.isPropertyAssignment(owner) && owner.initializer === value))
  ) {
    return uiCvaProgram().classListFromLib(node);
  }
  return undefined;
}

function staticCvaTokens(node, required) {
  if (node && ts.isArrayLiteralExpression(node)) {
    return node.elements.flatMap((item) => staticCvaTokens(item, required));
  }
  const text = node ? cvaClassText(node) : undefined;
  if (required) {
    assert.notEqual(
      text,
      undefined,
      `${required} must resolve to static classes: ${node?.getText() ?? 'missing value'}`
    );
  }
  return text?.split(/\s+/).filter(Boolean) ?? [];
}

function recipeProperties(object) {
  return object && ts.isObjectLiteralExpression(object) ? object.properties.filter(ts.isPropertyAssignment) : [];
}

function recipeProperty(object, name) {
  return recipeProperties(object).find((property) => property.name.getText() === name)?.initializer;
}

function cvaClassValues(call) {
  const [base, config] = call.arguments;
  const values = [base];
  for (const axis of recipeProperties(recipeProperty(config, 'variants'))) {
    values.push(...recipeProperties(axis.initializer).map((variant) => variant.initializer));
  }
  const compounds = recipeProperty(config, 'compoundVariants');
  if (compounds && ts.isArrayLiteralExpression(compounds)) {
    for (const compound of compounds.elements) {
      values.push(
        ...recipeProperties(compound)
          .filter((entry) => ['class', 'className'].includes(entry.name.getText()))
          .map((entry) => entry.initializer)
      );
    }
  }
  return values;
}

function artifact(name, target) {
  assert.equal(typeof target, 'string', `${name} export must have a file target`);
  assert.ok(target.startsWith('./'), `${name} export must be package-relative`);
  const path = resolve(root, `packages/${name}`, target);
  assert.ok(existsSync(path), `Missing exported artifact: ${path}. Run pnpm build before this test.`);
  assert.ok(statSync(path).isFile() && statSync(path).size > 0, `Export must be a nonempty file: ${path}`);
  return path;
}

function focusShadowFromTheme() {
  const theme = readFileSync(artifact('tokens', tokens.exports['./theme.css']), 'utf8');
  const ring = /--shadow-focus:\s*([^;]+);/.exec(theme)?.[1]?.trim();
  assert.ok(ring, '--shadow-focus must exist in theme.css');
  return emittedFocusShadow(ring);
}

function assertIncludesForcedColorsFocusRing(classes) {
  for (const utility of [
    'forced-colors:focus-visible:outline-solid',
    'forced-colors:focus-visible:outline-(length:--focus-width)',
    'forced-colors:focus-visible:outline-offset-(--focus-offset)',
    'forced-colors:focus-visible:outline-[color:Highlight]'
  ]) {
    assert.ok(classes.has(utility), `The static CVA scan must include ${utility}`);
  }
}

test('UI delivery preserves server-safe exports and client module prologues (#756)', async () => {
  const entry = artifact('ui', ui.exports['.'].import);
  const sources = (file) => readFileSync(artifact('ui', `./dist/${file}.js`), 'utf8');
  const clientDirective = /^['"]use client['"];\s*/;
  const barrel = readFileSync(entry, 'utf8');
  assert.doesNotMatch(barrel, clientDirective);
  assert.ok(/from\s*["']\.\/atoms\/badge\/Badge\.js["']/.test(barrel), 'Badge has its own ESM module');
  assert.ok(/from\s*["']\.\/molecules\/tabs\/Tabs\.js["']/.test(barrel), 'Tabs has its own ESM module');
  assert.doesNotMatch(sources('atoms/badge/Badge'), clientDirective);
  assert.doesNotMatch(sources('molecules/tabs/types'), clientDirective);
  for (const file of [
    'molecules/tabs/Tabs',
    'molecules/dialog/Dialog',
    'molecules/dialog/useDialog',
    'molecules/toast/useToast'
  ]) {
    assert.ok(clientDirective.test(sources(file)), `${file} must start with the client directive`);
  }
  const { Badge, Dialog, Tabs, tabsVariants } = await import(entry);
  const { createElement } = await import('react');
  const { renderToString } = await import('react-dom/server');
  assert.match(renderToString(createElement(Badge, null, 'Available')), /<span[^>]*>Available<\/span>/);
  assert.equal(typeof Dialog, 'function');
  assert.equal(typeof Tabs, 'function');
  assert.match(tabsVariants({}), /\beg-tabs\b/);
});

test('UI delivery declaration and runtime exports match the source barrel (#756)', async (t) => {
  const authored = resolve(root, 'packages/ui/src/index.ts');
  const declaration = artifact('ui', ui.exports['.'].types);
  const tsconfig = resolve(root, 'packages/ui/tsconfig.json');
  const { config, error } = ts.readConfigFile(tsconfig, ts.sys.readFile);
  assert.equal(error, undefined, 'UI tsconfig must be readable');
  const { options, errors } = ts.parseJsonConfigFileContent(config, ts.sys, dirname(tsconfig));
  assert.deepEqual(errors, [], 'UI tsconfig must be valid');

  const program = ts.createProgram([authored, declaration], options);
  const checker = program.getTypeChecker();
  function moduleAt(path) {
    const source = program.getSourceFile(path);
    const module = source && checker.getSymbolAtLocation(source);
    assert.ok(module, `Missing TypeScript module: ${path}`);
    return module;
  }

  // The checker includes type-only star exports in getExportsOfModule. Follow the
  // re-export route as well as resolving aliases to distinguish real runtime values.
  function hasValuePath(module, name, seen = new Set()) {
    const source = module?.declarations?.[0];
    if (!source) {
      return false;
    }
    const step = `${source.getSourceFile().fileName}:${source.pos}:${name}`;
    if (seen.has(step)) {
      return false;
    }
    seen.add(step);
    const direct = module.exports?.get(ts.escapeLeadingUnderscores(name));
    if (direct) {
      if (checker.getTypeOnlyAliasDeclaration(direct, ts.SymbolFlags.Value)) {
        return false;
      }
      const alias = direct.declarations?.find(ts.isExportSpecifier);
      const specifier = alias?.parent.parent.moduleSpecifier;
      return (
        !specifier ||
        hasValuePath(checker.getSymbolAtLocation(specifier), (alias.propertyName ?? alias.name).text, seen)
      );
    }
    return (
      name !== 'default' &&
      ts.isSourceFile(source) &&
      source.statements.some(
        (statement) =>
          ts.isExportDeclaration(statement) &&
          !statement.isTypeOnly &&
          !statement.exportClause &&
          statement.moduleSpecifier &&
          hasValuePath(checker.getSymbolAtLocation(statement.moduleSpecifier), name, seen)
      )
    );
  }

  const names = (symbols) => symbols.map(({ name }) => name).sort();
  const values = (module, symbols) =>
    names(
      symbols.filter((symbol) => {
        const target = symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
        return Boolean(target.flags & ts.SymbolFlags.Value) && hasValuePath(module, symbol.name);
      })
    );
  const sourceModule = moduleAt(authored);
  const declarationModule = moduleAt(declaration);
  const sourceExports = checker.getExportsOfModule(sourceModule);
  const declarationExports = checker.getExportsOfModule(declarationModule);
  const expectedValues = values(sourceModule, sourceExports);
  assert.ok(expectedValues.length > 0, 'The source barrel must have runtime exports');
  assert.deepEqual(names(declarationExports), names(sourceExports), 'Declaration names must match the source barrel');
  assert.deepEqual(
    values(declarationModule, declarationExports),
    expectedValues,
    'Declarations must retain value exports'
  );
  assert.deepEqual(
    Object.keys(await import(artifact('ui', ui.exports['.'].import))).sort(),
    expectedValues,
    'The runtime namespace must contain all and only the source value exports'
  );
  t.diagnostic(`Checked ${sourceExports.length} declaration names and ${expectedValues.length} runtime exports`);
});

test('UI delivery lets a Vite consumer bundle only Badge from the root (#756)', async (t) => {
  // Vite sets NODE_ENV during builds; keep the SSR development-warning tests isolated.
  const previousNodeEnv = process.env.NODE_ENV;
  t.after(() => {
    if (previousNodeEnv === undefined) {
      delete process.env.NODE_ENV;
    } else {
      process.env.NODE_ENV = previousNodeEnv;
    }
  });
  process.env.NODE_ENV = 'production';
  const { build } = await import('vite');
  const input = 'virtual:egdev-badge';
  const resolvedId = `\0${input}`;
  const result = await build({
    configFile: false,
    envDir: false,
    logLevel: 'silent',
    resolve: { alias: { '@egdev/ui': artifact('ui', ui.exports['.'].import) } },
    plugins: [
      {
        name: 'badge-consumer',
        resolveId: (id) => (id === input ? resolvedId : undefined),
        load: (id) => (id === resolvedId ? `export { Badge } from '@egdev/ui';` : undefined)
      }
    ],
    build: {
      write: false,
      modulePreload: false,
      rolldownOptions: {
        input,
        external: [/^react($|\/)/, /^react-dom($|\/)/],
        preserveEntrySignatures: 'strict'
      }
    }
  });
  const chunks = result.output.filter((entry) => entry.type === 'chunk');
  const bytes = chunks.reduce((sum, chunk) => sum + Buffer.byteLength(chunk.code), 0);
  t.diagnostic(`Badge-only client JavaScript (React external): ${bytes} bytes`);
  assert.ok(
    chunks.some((chunk) => chunk.exports.includes('Badge')),
    'The consumer keeps its requested export'
  );
  assert.ok(bytes < 50_000, `A Badge-only bundle must stay below 50,000 bytes, got ${bytes}`);
  assert.ok(chunks.every((chunk) => !/\bcreateContext\b|\baria-selected\b/.test(chunk.code)));
});

test('SectionPanel ships a named native section and its band utilities without private exports (#624)', async () => {
  const uiModule = await import(artifact('ui', ui.exports['.'].import));
  const { createElement } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const { JSDOM } = await import('jsdom');
  for (const name of [
    'useSectionPanel',
    'useModuleCard',
    'sectionPanelVariants',
    'sectionPanelHeadVariants',
    'sectionPanelBodyVariants',
    'bandHeadVariants',
    'bandBodyVariants',
    'moduleCardBandOverlayVariants'
  ]) {
    assert.equal(uiModule[name], undefined, name);
  }
  const dom = new JSDOM(
    renderToString(createElement(uiModule.SectionPanel, { title: 'Settings', level: 3, variant: 'banded' }, 'Body'))
  );
  try {
    const section = dom.window.document.querySelector('section.eg-section-panel');
    const heading = section.querySelector('h3');
    assert.ok(heading.id);
    assert.equal(section.getAttribute('aria-labelledby'), heading.id);
    assert.equal(heading.textContent, 'Settings');
    assert.equal(section.getAttribute('data-variant'), 'banded');
    assert.ok(section.querySelector('.eg-section-panel__head').classList.contains('bg-surface-2'));
    assert.equal(section.querySelector('.eg-section-panel__body').textContent, 'Body');
  } finally {
    dom.window.close();
  }
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  assert.match(css, /\.bg-surface-2\s*\{[^}]*background-color:\s*var\(--color-surface-2/);
  assert.match(css, /\.rounded-t-xl\s*\{[^}]*border-top-left-radius:\s*var\(--radius-xl/);
  assert.match(css, /\.py-3\\\.5\s*\{[^}]*padding-block:\s*calc\(var\(--(?:space-1|spacing)\)\s*\*\s*3\.5\)/);
  assert.match(css, /\.text-heading-small\s*\{[^}]*font-size:\s*var\(--text-heading-small/);
});

test('ColorSwatchGroup exports named controls and ships its scanned utilities', async () => {
  const exported = await import(artifact('ui', ui.exports['.'].import));
  const { createElement } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const { JSDOM } = await import('jsdom');
  assert.equal(typeof exported.ColorSwatchGroup, 'function');
  assert.equal(exported.useColorSwatchGroup, undefined);
  const html = renderToString(
    createElement(exported.ColorSwatchGroup, {
      label: 'Accent',
      options: [
        { value: '#Aa00BB', label: 'Purple' },
        { value: '#001122', label: 'Dark' },
        { value: 'var(--unsafe)', label: 'Unsafe' },
        { value: '#aa00bb', label: 'Duplicate' }
      ],
      value: '#aa00bb',
      customLabel: 'Custom color',
      onValueChange: () => undefined
    })
  );
  const dom = new JSDOM(html);
  try {
    const doc = dom.window.document;
    const fieldset = doc.querySelector('fieldset.eg-color-swatch-group');
    assert.ok(fieldset);
    const legend = fieldset.querySelector('legend');
    const group = fieldset.querySelector('[role="radiogroup"]');
    assert.equal(legend?.textContent, 'Accent');
    assert.equal(group?.getAttribute('aria-labelledby'), legend?.id);
    const radios = [...group.querySelectorAll('[role="radio"]')];
    assert.equal(radios.length, 2);
    assert.deepEqual(
      radios.map((radio) => radio.getAttribute('aria-checked')),
      ['true', 'false']
    );
    assert.equal(group.getAttribute('aria-orientation'), 'horizontal');
    const input = fieldset.querySelector('input[type="color"]');
    assert.ok(input);
    assert.equal(group.contains(input), false);
    assert.equal(doc.querySelector(`label[for="${input.id}"]`)?.textContent, 'Custom color');
    assert.equal(input.value, '#aa00bb');
    assert.match(fieldset.querySelector('output')?.textContent ?? '', /Accent.*#aa00bb/);
    assert.equal(fieldset.querySelector('output')?.getAttribute('aria-live'), 'polite');
    const patches = [...fieldset.querySelectorAll('[style]')].filter((node) =>
      node.style.getPropertyValue('--eg-swatch-color')
    );
    assert.deepEqual(
      patches.map((node) => node.style.getPropertyValue('--eg-swatch-color')),
      ['#aa00bb', '#001122']
    );
    for (const patch of patches) {
      assert.equal(patch.getAttribute('aria-hidden'), 'true');
      assert.ok(patch.classList.contains('bg-[color:var(--eg-swatch-color)]'));
      assert.equal(patch.textContent, '');
    }
    assert.doesNotMatch(html, /var\(--unsafe\)|Unsafe|Duplicate/);
  } finally {
    dom.window.close();
  }

  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const source = uiCvaSource('packages/ui/src/molecules/color-swatch-group/types.ts');
  const classes = new Set();
  function collect(node) {
    const text = cvaClassText(node);
    if (ts.isPropertyAssignment(node)) {
      collect(node.initializer);
    } else if (text !== undefined) {
      text
        .split(/\s+/)
        .filter(Boolean)
        .forEach((name) => classes.add(name));
    } else {
      ts.forEachChild(node, collect);
    }
  }
  function visit(node) {
    if (isCvaCall(node)) {
      if (node.arguments[0]) {
        collect(node.arguments[0]);
      }
      const config = node.arguments[1];
      if (config && ts.isObjectLiteralExpression(config)) {
        for (const property of config.properties) {
          if (!ts.isPropertyAssignment(property)) {
            continue;
          }
          const name = property.name.getText(source);
          if (name === 'variants') {
            collect(property.initializer);
          }
          if (name === 'compoundVariants' && ts.isArrayLiteralExpression(property.initializer)) {
            for (const compound of property.initializer.elements) {
              if (!ts.isObjectLiteralExpression(compound)) {
                continue;
              }
              for (const field of compound.properties) {
                if (ts.isPropertyAssignment(field) && ['class', 'className'].includes(field.name.getText(source))) {
                  collect(field.initializer);
                }
              }
            }
          }
        }
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  assert.ok(classes.size > 10, 'ColorSwatchGroup must declare meaningful static CVA utilities');
  assert.ok(classes.has('bg-[color:var(--eg-swatch-color)]'));
  for (const name of classes) {
    if (
      name.startsWith('eg-') ||
      name === 'group' ||
      name.startsWith('group/') ||
      name === 'peer' ||
      name.startsWith('peer/')
    ) {
      continue;
    }
    const selector = '.' + name.replace(/[^\w-]/g, '\\$&');
    assert.ok(utilities.includes(selector), `Missing ColorSwatchGroup utility ${name}`);
  }
  assert.match(utilities, /background-color:\s*var\(--eg-swatch-color\)/);
  assert.doesNotMatch(utilities, /\.eg-color-swatch-group\s*[,{]/);
});

test('SectionShell ships scanned utilities and named section SSR (SS-07)', async () => {
  const exported = await import(artifact('ui', ui.exports['.'].import));
  const { createElement } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const recipes = {
    pro: 'bg-transparent',
    show: 'bg-[image:var(--gradient-section-show)]',
    flood: 'bg-bg-flood',
    deep: 'bg-bg-deep',
    grafito: 'bg-surface-0/50'
  };
  for (const [register, recipe] of Object.entries(recipes)) {
    for (const wrap of [true, false]) {
      const html = renderToString(
        createElement(exported.SectionShell, { 'aria-label': register, register, wrap, children: 'Content' })
      );
      assert.match(html, /<section[^>]*aria-label=/);
      assert.match(html, /eg-section/);
      assert.ok(html.includes(recipe), `Missing ${register} recipe`);
      assert.equal(html.includes('eg-section__wrap'), wrap);
      assert.match(html, /Content/);
    }
  }
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const source = uiCvaSource('packages/ui/src/templates/section-shell/types.ts');
  const classes = new Set();
  function visit(node) {
    if (ts.isPropertyAssignment(node) && node.name.getText(source) === 'defaultVariants') {
      return;
    }
    if (isCvaCall(node)) {
      function collect(child) {
        const text = cvaClassText(child);
        if (ts.isPropertyAssignment(child) && child.name.getText(source) === 'defaultVariants') {
          return;
        }
        if (text !== undefined) {
          for (const name of text.split(/\s+/).filter(Boolean)) {
            classes.add(name);
          }
        } else {
          ts.forEachChild(child, collect);
        }
      }
      node.arguments.forEach(collect);
    } else {
      ts.forEachChild(node, visit);
    }
  }
  visit(source);
  assert.ok(classes.size > 20);
  for (const name of classes) {
    if (!name.startsWith('eg-')) {
      assert.ok(utilities.includes('.' + name.replace(/[^\w-]/g, '\\$&')), `Missing SectionShell utility ${name}`);
    }
  }
  for (const declaration of [
    /min-height:\s*var\(--section-min-height[,)]/,
    /--gradient-section-show/,
    /prefers-reduced-transparency:\s*reduce/,
    /--color-bg-flood/,
    /--color-bg-deep/,
    /--content-max/,
    /--gutter/
  ]) {
    assert.match(utilities, declaration);
  }
  assert.doesNotMatch(utilities, /\.eg-section(?:__wrap)?\s*\{/);
  assert.match(cssBlock(css, /@layer components\s*\{/), /\.eg-section/);
});

test('SectionShell opt-in emits a real utility reset without moving the legacy rule (SS2-02)', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  assert.match(css, /@layer theme,\s*base,\s*components,\s*utilities;/);
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const legacy = cssBlock(cssBlock(css, /@layer components\s*\{/), /\.eg-section\s*\{/);
  assert.match(legacy, /min-height:\s*var\(--section-min-height\)/);
  assert.match(legacy, /padding-block:\s*calc\(var\(--nav-height\) \+ var\(--space-8\)\)/);
  assert.match(cssBlock(utilities, /\.min-h-0\s*\{/), /min-height:\s*(?:var\(--space-0\)|0(?:px)?)\s*;/);
  assert.match(cssBlock(utilities, /\.pt-8\s*\{/), /padding-top:\s*var\(--space-8\)/);
});

const CHROMIUM_STARTUP_TIMEOUT = 60_000;
const CHROMIUM_STARTUP_ATTEMPTS = 2;
class ChromiumCommandTimeout extends Error {}

// Use Chromium's DevTools pipe so this fixture needs no server, browser driver or Tailwind compiler.
function chromeCommands(browser) {
  const [, , , commands, replies] = browser.stdio;
  let id = 0;
  let buffer = '';
  let receive;
  replies.setEncoding('utf8');
  replies.on('data', (chunk) => {
    buffer += chunk;
    const messages = buffer.split('\0');
    buffer = messages.pop();
    for (const message of messages) {
      const reply = JSON.parse(message);
      if (reply.id === id) {
        receive?.(reply);
      }
    }
  });
  commands.on('error', (error) => receive?.({ error }));
  return (method, params = {}, sessionId, timeout = 5_000) =>
    new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        receive = undefined;
        reject(new ChromiumCommandTimeout(`Chromium did not respond to ${method}`));
      }, timeout);
      receive = ({ result, error }) => {
        clearTimeout(timer);
        receive = undefined;
        if (error) {
          reject(new Error(`${method}: ${error.message}`));
        } else {
          resolve(result);
        }
      };
      commands.write(`${JSON.stringify({ id: ++id, method, params, sessionId })}\0`);
    });
}

// Runs inside the real browser, across repeated SSR renders of the public package export.
function measureSectionShell() {
  const section = (id) => document.getElementById(id);
  const measure = (element) => {
    const style = getComputedStyle(element);
    const box = element.getBoundingClientRect();
    const wrap = element.querySelector(':scope > .eg-section__wrap');
    const gutter = wrap && getComputedStyle(wrap).paddingInlineStart;
    return {
      size: [box.width, box.height],
      pad: [style.paddingTop, style.paddingBottom],
      min: style.minHeight,
      wrap: wrap && [wrap.offsetWidth, gutter, getComputedStyle(wrap).maxWidth],
      childHeight: element.firstElementChild.getBoundingClientRect().height,
      paint: [style.backgroundColor, style.backgroundImage, style.color],
      inFlow:
        style.position === 'relative' && style.overflowY === 'visible' && element.scrollHeight === element.clientHeight,
      forwardedHeight: element.hasAttribute('height')
    };
  };
  const bar = document.querySelector('nav');
  const tokens = getComputedStyle(document.documentElement);
  const first = section('broadcast');
  const following = section('archive');
  const rect = (element) => element.getBoundingClientRect();
  const named = following.matches('section[data-zone=recordings][aria-labelledby=recordings-title]');
  const adjacent = rect(first).bottom === rect(following).top;
  const view = { first: measure(first), archive: measure(following), adjacent, named };
  const registers = [...document.querySelectorAll('[data-register]')].map(measure);
  return {
    view,
    registers,
    width: innerWidth,
    height: innerHeight,
    space: parseFloat(tokens.getPropertyValue('--space-8')),
    nav: parseFloat(tokens.getPropertyValue('--nav-height')),
    surface: getComputedStyle(bar).backgroundColor,
    reduced: matchMedia('(prefers-reduced-transparency: reduce)').matches
  };
}

function sectionShellScenes(SectionShell, createElement, renderToString) {
  const h = createElement;
  const section = (props, content) => h(SectionShell, props, content);
  const content = (long) =>
    h(
      'div',
      null,
      h('h2', { id: 'recordings-title' }, 'Archive'),
      h('button', { id: 'browse', type: 'button' }, 'Browse recordings'),
      long &&
        h(
          'p',
          null,
          Array.from({ length: 90 }, (_, index) => h('span', { key: index }, 'Recording details', h('br')))
        )
    );
  const registerFixtures = ['pro', 'show', 'flood', 'deep', 'grafito'].flatMap((register) =>
    [true, false].flatMap((wrap) =>
      [undefined, 'content'].map((height) =>
        section(
          { key: `${register}-${wrap}-${height}`, register, wrap, height, 'data-register': register },
          h('div', null, 'Sample')
        )
      )
    )
  );
  return Object.fromEntries(
    [
      ['omitted', undefined, false],
      ['viewport', 'viewport', false],
      ['invalid', 123, false],
      ['compact', 'content', false],
      ['viewportLong', undefined, true],
      ['compactLong', 'content', true]
    ].map(([name, height, long]) => [
      name,
      renderToString(
        h(
          'main',
          null,
          section(
            { id: 'broadcast', 'aria-label': 'Broadcast', register: 'flood' },
            h('button', { id: 'watch', type: 'button' }, 'Watch live')
          ),
          section(
            { id: 'archive', 'aria-labelledby': 'recordings-title', 'data-zone': 'recordings', height },
            content(long)
          ),
          ...registerFixtures
        )
      )
    ])
  );
}

async function startSectionShellBrowser(scratch, context, spawnChrome = spawn) {
  for (let attempt = 1; attempt <= CHROMIUM_STARTUP_ATTEMPTS; attempt++) {
    const browser = spawnChrome(
      'google-chrome',
      [
        '--headless',
        '--no-first-run',
        '--disable-gpu',
        '--disable-dev-shm-usage',
        '--disable-background-networking',
        '--disable-component-update',
        `--user-data-dir=${join(scratch, `chrome-${attempt}`)}`,
        '--remote-debugging-pipe',
        'about:blank'
      ],
      { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'] }
    );
    let errors = '';
    browser.stderr.on('data', (chunk) => {
      errors = (errors + chunk).slice(-3000);
    });
    const exited = new Promise((resolve) => browser.once('close', resolve));
    const stop = async () => {
      browser.kill();
      await exited;
    };
    try {
      await once(browser, 'spawn');
      const command = chromeCommands(browser);
      const startup = (method, params) => command(method, params, undefined, CHROMIUM_STARTUP_TIMEOUT);
      const { product } = await startup('Browser.getVersion');
      const { targetId } = await startup('Target.createTarget', { url: 'about:blank' });
      return { command, product, targetId, stop, stderr: () => errors };
    } catch (error) {
      await stop();
      if (attempt === 1 && error.code === 'ENOENT') {
        context.skip('google-chrome unavailable; real-browser evidence is pending');
        return;
      }
      if (errors && error instanceof ChromiumCommandTimeout) {
        context.diagnostic(errors);
      }
      if (!(error instanceof ChromiumCommandTimeout) || attempt === CHROMIUM_STARTUP_ATTEMPTS) {
        throw error;
      }
      context.diagnostic(`${error.message}; retrying with a fresh Chromium profile`);
    }
  }
}

test('SectionShell Chromium startup tolerates slow probes and retries at most once', async (context) => {
  context.mock.timers.enable({ apis: ['setTimeout'] });
  const simulate = (delay) => {
    const launches = [];
    const stopped = [];
    const diagnostics = [];
    const startupContext = {
      diagnostic: (message) => diagnostics.push(message),
      skip: (message) => assert.fail(message)
    };
    const spawnChrome = (_file, args) => {
      const attempt = launches.push(args);
      const commands = new PassThrough();
      const replies = new PassThrough();
      const stderr = new PassThrough();
      const browser = Object.assign(new EventEmitter(), {
        stdio: [null, null, stderr, commands, replies],
        stderr,
        kill() {
          stopped.push(attempt);
          this.emit('close');
        }
      });
      commands.on('data', (message) => {
        const { id, method } = JSON.parse(message.toString().slice(0, -1));
        context.mock.timers.tick(delay(attempt, method));
        const result = method === 'Browser.getVersion' ? { product: 'Chrome/test' } : { targetId: 'fixture' };
        replies.write(`${JSON.stringify({ id, result })}\0`);
      });
      queueMicrotask(() => browser.emit('spawn'));
      return browser;
    };
    return {
      launches,
      stopped,
      diagnostics,
      start: () => startSectionShellBrowser(tmpdir(), startupContext, spawnChrome)
    };
  };

  const slow = simulate((attempt, method) => {
    if (attempt === 2) {
      return 6_000;
    }
    return method === 'Target.createTarget' ? 60_000 : 0;
  });
  const browser = await slow.start();
  try {
    assert.deepEqual([browser.product, browser.targetId], ['Chrome/test', 'fixture']);
    assert.deepEqual(slow.stopped, [1]);
    const profiles = slow.launches.map((args) => {
      assert.ok(args.includes('--disable-gpu'));
      assert.ok(args.includes('--disable-dev-shm-usage'));
      const profile = args.find((arg) => arg.startsWith('--user-data-dir='));
      assert.ok(profile);
      return profile;
    });
    assert.equal(profiles.length, 2);
    assert.notEqual(profiles[0], profiles[1]);
    await assert.rejects(browser.command('Target.createTarget', { url: 'about:blank' }), {
      message: 'Chromium did not respond to Target.createTarget'
    });
    assert.equal(slow.launches.length, 2);
  } finally {
    await browser.stop();
  }
  assert.deepEqual(slow.stopped, [1, 2]);
  assert.deepEqual(slow.diagnostics, [
    'Chromium did not respond to Target.createTarget; retrying with a fresh Chromium profile'
  ]);

  const stalled = simulate(() => 60_000);
  await assert.rejects(stalled.start(), { message: 'Chromium did not respond to Browser.getVersion' });
  assert.equal(stalled.launches.length, 2);
  assert.deepEqual(stalled.stopped, [1, 2]);
  assert.deepEqual(stalled.diagnostics, [
    'Chromium did not respond to Browser.getVersion; retrying with a fresh Chromium profile'
  ]);
});

test('SectionShell packed CSS preserves viewport layout and fits the archive in a real browser (SS2-01–03)', {
  // Allow both startup probes per launch without consuming the fixture's original budget.
  timeout: 2 * CHROMIUM_STARTUP_TIMEOUT * CHROMIUM_STARTUP_ATTEMPTS + 60_000
}, async (context) => {
  const { SectionShell } = await import(artifact('ui', ui.exports['.'].import));
  const { createElement } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const scenes = sectionShellScenes(SectionShell, createElement, renderToString);
  const scratch = mkdtempSync(join(tmpdir(), 'egdev-section-shell-browser-'));
  let browser;
  try {
    browser = await startSectionShellBrowser(scratch, context);
    if (!browser) {
      return;
    }
    const packed = packReleaseSet({
      root,
      destination: scratch,
      members: releaseMembers(root).filter(({ name }) => ['@egdev/tokens', '@egdev/ui'].includes(name))
    });
    const packedFile = (name, target) => {
      const member = packed.find((entry) => entry.name === `@egdev/${name}`);
      assert.ok(member, `Missing packed ${name} package`);
      const content = readPackedFile(member.path, `package/${target.slice(2)}`);
      assert.ok(content, `Missing packed ${name} export ${target}`);
      assert.ok(content.equals(readFileSync(artifact(name, target))), `Packed ${name} export differs from the build`);
      return content;
    };
    // The SSR fixture uses the built JS, byte-identical to the packed entry, and consumes the packed CSS directly.
    packedFile('ui', ui.exports['.'].import);
    const tokenCSS = packedFile('tokens', tokens.exports['./tokens.css']).toString('utf8');
    const uiCSS = packedFile('ui', ui.exports['./styles.css']).toString('utf8');
    const { command, product } = browser;
    context.diagnostic(product);
    context.diagnostic(packed.map(({ name, version }) => `${name}@${version}`).join(', '));
    for (const [index, [width, height]] of [
      [390, 700],
      [1280, 900]
    ].entries()) {
      // A fresh page prevents the previous viewport's fragment from selecting the initial tab position.
      const targetId =
        index === 0 ? browser.targetId : (await command('Target.createTarget', { url: 'about:blank' })).targetId;
      const { sessionId } = await command('Target.attachToTarget', { targetId, flatten: true });
      const send = (method, params) => command(method, params, sessionId);
      const evaluate = async (expression) => {
        const result = await send('Runtime.evaluate', { expression, returnByValue: true });
        assert.equal(result.exceptionDetails, undefined, result.exceptionDetails?.exception?.description);
        return result.result.value;
      };
      const {
        frameTree: {
          frame: { id: frameId }
        }
      } = await send('Page.getFrameTree');
      const readScene = async (name) => {
        await send('Page.setDocumentContent', {
          frameId,
          html: `<!doctype html><style>
${tokenCSS}\n${uiCSS}
html { scroll-padding-top: var(--nav-height); }
body { margin: 0; }
nav { position: fixed; inset: 0 0 auto; z-index: 1; height: var(--nav-height); background: var(--color-surface-0); }
</style><nav><a id="skip" href="#archive">Go to archive</a></nav>${scenes[name]}`
        });
        return evaluate(`(${measureSectionShell.toString()})()`);
      };
      await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
      const baseline = await readScene('omitted');
      const { first, archive } = baseline.view;
      assert.deepEqual(
        [baseline.width, baseline.height, first.min, first.size[1]],
        [width, height, `${height}px`, height]
      );
      assert.deepEqual(first.pad.map(parseFloat), [baseline.nav + baseline.space, baseline.space]);
      assert.ok(first.wrap[0] <= first.size[0] && parseFloat(first.wrap[1]) > 0);
      assert.ok(first.inFlow && baseline.view.adjacent && baseline.view.named);
      assert.ok((await readScene('viewportLong')).view.archive.size[1] > height);
      await context.test(`viewport baseline ${width}×${height}`, () => {
        assert.equal(archive.min, first.min);
        assert.deepEqual(archive.pad, first.pad);
        assert.equal(first.forwardedHeight || archive.forwardedHeight, false);
      });
      await context.test(`viewport fallback ${width}×${height}`, async () => {
        for (const mode of ['viewport', 'invalid']) {
          assert.deepEqual((await readScene(mode)).view, baseline.view);
        }
      });
      await context.test(`content layout and focus ${width}×${height}`, async () => {
        const compact = await readScene('compact');
        const frame = compact.view.archive;
        assert.equal(frame.min, '0px');
        assert.deepEqual(frame.pad.map(parseFloat), [baseline.space, baseline.space]);
        assert.ok(frame.size[1] < height && Math.abs(frame.size[1] - frame.childHeight - 2 * baseline.space) < 0.1);
        assert.deepEqual(frame.wrap, archive.wrap);
        assert.deepEqual(compact.view.first, first);
        assert.ok(frame.inFlow && compact.view.adjacent && compact.view.named && !frame.forwardedHeight);
        for (const active of ['skip', 'watch', 'browse']) {
          for (const type of ['keyDown', 'keyUp']) {
            await send('Input.dispatchKeyEvent', { type, key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
          }
          assert.equal(await evaluate('document.activeElement.id'), active);
        }
        assert.equal(await evaluate('document.getElementById("skip").click(); location.hash'), '#archive');
        const [top, heading, focusTop, focusBottom, barBottom, focused] = await evaluate(`(() => {
          const button = document.getElementById('browse');
          button.focus({ preventScroll: true });
          return [document.getElementById('archive').getBoundingClientRect().top,
            document.getElementById('recordings-title').getBoundingClientRect().top,
            button.getBoundingClientRect().top, button.getBoundingClientRect().bottom,
            document.querySelector('nav').getBoundingClientRect().bottom, document.activeElement === button];
        })()`);
        assert.ok(
          Math.abs(top - barBottom) < 1 &&
            heading >= barBottom &&
            focusTop >= barBottom &&
            focusBottom < height &&
            focused
        );
        const long = (await readScene('compactLong')).view.archive;
        assert.ok(long.inFlow && long.size[1] > height && long.min === '0px');
      });
      await context.test(`paint and wrap parity ${width}×${height}`, async () => {
        for (const value of ['no-preference', 'reduce']) {
          await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-transparency', value }] });
          const { registers, surface, reduced } = await readScene('compact');
          assert.equal(reduced, value === 'reduce');
          for (let index = 0; index < registers.length; index += 2) {
            assert.deepEqual(registers[index + 1].paint, registers[index].paint);
            assert.deepEqual(registers[index + 1].wrap, registers[index].wrap);
          }
          assert.equal(registers[16].paint[0] === surface, reduced, 'grafito switches to the opaque surface');
        }
      });
      await command('Target.closeTarget', { targetId });
    }
  } catch (error) {
    const errors = browser?.stderr();
    if (errors && error instanceof ChromiumCommandTimeout) {
      context.diagnostic(errors);
    }
    throw error;
  } finally {
    await browser?.stop();
    rmSync(scratch, { recursive: true, force: true });
  }
});

test('TopBar ships ordered native navigation and every scanned utility', async () => {
  const exported = await import(artifact('ui', ui.exports['.'].import));
  const { createElement } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const { JSDOM } = await import('jsdom');
  const html = renderToString(
    createElement(exported.TopBar, {
      label: 'Main',
      items: [{ id: 'home', label: 'Home', href: '#home', 'aria-current': 'page' }],
      children: [
        createElement(exported.TopBarUserMenu, { key: 'user', children: createElement('button', null, 'Account') }),
        createElement(exported.TopBarBrand, { key: 'brand', children: createElement('a', { href: '/' }, 'Brand') }),
        createElement(exported.TopBarSearchFull, { key: 'full', children: createElement('button', null, 'Full') }),
        createElement(exported.TopBarSearchCompact, {
          key: 'compact',
          children: createElement('button', null, 'Compact')
        }),
        createElement(exported.TopBarEnd, { key: 'end', children: createElement('span', null, 'Online') }),
        createElement(exported.TopBarMobileTrigger, { key: 'mobile', children: createElement('button', null, 'Menu') })
      ]
    })
  );
  const dom = new JSDOM(html);
  try {
    const header = dom.window.document.querySelector('header.eg-topbar');
    assert.ok(header);
    const nav = header.querySelector('nav[aria-label="Main"]');
    assert.equal(nav.querySelector('a[href="#home"]').getAttribute('aria-current'), 'page');
    assert.deepEqual(
      [...header.querySelectorAll('a,button,span')].map((node) => node.textContent),
      ['Brand', 'Home', 'Full', 'Compact', 'Online', 'Account', 'Menu']
    );
  } finally {
    dom.window.close();
  }
  const mobile = new JSDOM(
    renderToString(
      createElement(exported.TopBar, {
        label: 'Main',
        items: [{ id: 'home', label: 'Home', href: '#home' }],
        mobileNavigation: { label: 'Open site menu', title: 'Site menu', dismissLabel: 'Close site menu' },
        children: createElement(exported.TopBarBrand, null, 'Brand')
      })
    )
  );
  try {
    const doc = mobile.window.document;
    const trigger = doc.querySelector('header.eg-topbar button[aria-haspopup="dialog"]');
    assert.ok(trigger);
    assert.equal(trigger.textContent, 'Open site menu');
    assert.equal(trigger.getAttribute('aria-expanded'), 'false');
    assert.equal(trigger.querySelector('button'), null);
    assert.equal(doc.querySelector('[role="dialog"], [mobilenavigation]'), null);
  } finally {
    mobile.window.close();
  }
  for (const name of [
    'useTopBar',
    'useTopBarPart',
    'topBarVariants',
    'topBarSheetLinkVariants',
    'TopBarMobileNavigation'
  ]) {
    assert.equal(exported[name], undefined);
  }
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const source = uiCvaSource('packages/ui/src/organisms/top-bar/types.ts');
  const classes = new Set();
  function collect(node) {
    const text = cvaClassText(node);
    if (ts.isPropertyAssignment(node) && node.name.getText(source) === 'defaultVariants') {
      return;
    }
    if (text !== undefined) {
      for (const name of text.split(/\s+/).filter(Boolean)) {
        classes.add(name);
      }
    } else {
      ts.forEachChild(node, collect);
    }
  }
  function visit(node) {
    if (isCvaCall(node)) {
      node.arguments.forEach(collect);
    } else {
      ts.forEachChild(node, visit);
    }
  }
  visit(source);
  assert.ok(classes.size > 30);
  for (const name of classes) {
    if (name.startsWith('eg-')) {
      continue;
    }
    assert.ok(utilities.includes('.' + name.replace(/[^\w-]/g, '\\$&')), `Missing TopBar utility ${name}`);
  }
  const rule = (name) => {
    const selector = '.' + name.replace(/[^\w-]/g, '\\$&');
    return cssBlock(utilities, new RegExp(selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[^{]*\\{'));
  };
  // Container queries wrap their rules, so look for each selector inside its emitted @container block.
  for (const [name, condition, display] of [
    ['@max-[900px]:hidden', /@container\s*\(width\s*<\s*900px\)\s*\{/, /display:\s*none/],
    ['@max-[900px]:block', /@container\s*\(width\s*<\s*900px\)\s*\{/, /display:\s*block/],
    ['[@container_(width=900px)]:hidden', /@container\s*\(width\s*=\s*900px\)\s*\{/, /display:\s*none/],
    ['[@container_(width=900px)]:block', /@container\s*\(width\s*=\s*900px\)\s*\{/, /display:\s*block/]
  ]) {
    const selector = '.' + name.replace(/[^\w-]/g, '\\$&');
    assert.ok(cssBlock(utilities, condition).includes(selector), `${name} must sit inside its @container condition`);
    assert.match(rule(name), display);
  }
  // The reduced-transparency media query wraps the glass fallback rule, as the container queries do.
  const reducedName = '[@media(prefers-reduced-transparency:reduce)]:data-[state=glass]:bg-surface-2';
  const reducedOpen = /@media\s*\(prefers-reduced-transparency:\s*reduce\)\s*\{/g;
  const reducedBlocks = [...utilities.matchAll(reducedOpen)].map((match) =>
    cssBlock(utilities.slice(match.index), /@media\s*\(prefers-reduced-transparency:\s*reduce\)\s*\{/)
  );
  assert.ok(
    reducedBlocks.some((block) => block.includes('.' + reducedName.replace(/[^\w-]/g, '\\$&'))),
    'Glass fallback must sit inside a prefers-reduced-transparency block'
  );
  assert.match(rule('min-h-14'), /min-height:\s*var\(--space-14[,)]/);
  assert.match(rule('min-w-14'), /min-width:\s*var\(--space-14[,)]/);
  assert.match(rule('aria-[current=page]:underline'), /\[aria-current=["']?page["']?\]/);
  assert.match(rule('aria-[current=page]:underline'), /text-decoration-line:\s*underline/);
  assert.match(rule('focus-visible:outline-focus-ring'), /outline-color:\s*var\(--color-focus-ring/);
  const logicalEnd = 'supports-[justify-self:self-end]:[justify-self:self-end]';
  const supported = cssBlock(utilities, /@supports\s*\(justify-self:\s*self-end\)\s*\{/);
  assert.ok(supported.includes('.' + logicalEnd.replace(/[^\w-]/g, '\\$&')));
  assert.match(rule(logicalEnd), /justify-self:\s*self-end\s*;/);
  const overlay = '[:has(>_&)]:z-modal';
  const panelSelector = ('.' + overlay.replace(/[^\w-]/g, '\\$&')).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  assert.match(utilities, new RegExp(String.raw`^\s*\*?:has\(\s*>\s*${panelSelector}\)\s*\{`, 'm'));
  assert.match(rule(overlay), /z-index:\s*var\(--z-index-modal,\s*400\)\s*;/);
  const reduced = rule(reducedName);
  assert.match(reduced, /\[data-state[=\s]+["']?glass/);
  assert.match(reduced, /background-color:\s*var\(--color-surface-2[,)]/);
  assert.match(utilities, /var\(--color-surface-overlay[,)]/);
  assert.match(utilities, /var\(--color-surface-2[,)]/);

  // Match shipped selectors to real markup; jsdom does not measure layout or evaluate glass paint.
  const scoped = new JSDOM(html);
  try {
    const { document } = scoped.window;
    const header = document.querySelector('header.eg-topbar');
    const row = header.querySelector('nav').parentElement;
    const recipe = (node, token) => {
      assert.ok(node.classList.contains(token), `Missing scoped ${token} on packed TopBar`);
      const declaration = rule(token);
      const position = utilities.indexOf(declaration);
      const start = Math.max(utilities.lastIndexOf('{', position), utilities.lastIndexOf('}', position)) + 1;
      const selector = utilities.slice(start, position + declaration.indexOf('{')).trim();
      const escapedClass = '.' + token.replace(/[^\w-]/g, '\\$&');
      // Match the exact class through DOMTokenList; jsdom does not match these long escaped classes reliably.
      assert.ok(selector.includes(escapedClass));
      const context = selector.replace(escapedClass, '*');
      return {
        declaration,
        matches: () => node.classList.contains(token) && node.matches(context),
        conditions: enclosingBlocks(utilities, position)
      };
    };
    const scope = '[:root[data-eg-register=pulso]_&]';
    const state = `${scope}:data-[state=glass]:`;
    // #698 S1: glass applies by default inside the support gate; reduced transparency and forced colors override it.
    const reduced = '[@media(prefers-reduced-transparency:reduce)]';
    const either = '[@media(prefers-reduced-transparency:reduce),(forced-colors:active)]';
    const support = '[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]';
    const bounded = `${support}:[:root[data-eg-register=pulso][data-eg-pulso-glass=bounded]_&]:data-[state=glass]:`;
    const cap = recipe(row, `${scope}:max-w-[calc(var(--content-max)+2*var(--gutter))]`);
    assert.match(cap.declaration, /max-width:\s*calc\(var\(--content-max\) \+ 2 \* var\(--gutter\)\)/);
    const alpha = recipe(header, `${bounded}bg-[color:var(--color-surface-pulso-topbar)]`);
    assert.match(alpha.declaration, /background-color:\s*var\(--color-surface-pulso-topbar\)/);
    const edge = recipe(header, `${state}border-b-alpha-red-22`);
    assert.match(edge.declaration, /border-bottom-color:\s*var\(--color-alpha-red-22[,)]/);
    const opaque = recipe(header, `${state}bg-primitive-neutral-950`);
    assert.match(opaque.declaration, /background-color:\s*var\(--color-primitive-neutral-950[,)]/);
    const shadow = recipe(header, `${state}shadow-none`);
    assert.match(shadow.declaration, /--tw-shadow:\s*0 0 #0000/);
    const optics = [];
    for (const property of ['backdrop-filter', '-webkit-backdrop-filter']) {
      const filter = recipe(
        header,
        `${bounded}[${property}:blur(var(--blur-glass))_saturate(var(--saturation-pulso-topbar))]`
      );
      assert.ok(
        filter.declaration.includes(`${property}: blur(var(--blur-glass)) saturate(var(--saturation-pulso-topbar));`)
      );
      optics.push(filter);
      const unblurred = recipe(header, `${state}[${property}:none]`);
      assert.ok(unblurred.declaration.includes(`${property}: none;`));
    }
    const supports = '@supports((backdrop-filter:blur(0px))or(-webkit-backdrop-filter:blur(0px)))';
    const guards = (recipeRule) =>
      recipeRule.conditions
        .filter((value) => /^@(?:media|supports)\b/.test(value))
        .map((value) => value.replace(/\s/g, ''));
    for (const guarded of [alpha, ...optics]) {
      assert.deepEqual(guards(guarded), [supports]);
    }
    // Reduced transparency restores the opaque fill and drops the filter; forced colors, alone or with it, restore
    // system paint. Each override repeats the glass chain, so it is emitted after the glass rule it replaces.
    const reducedFill = recipe(header, `${reduced}:${bounded}bg-primitive-neutral-950`);
    assert.match(reducedFill.declaration, /background-color:\s*var\(--color-primitive-neutral-950[,)]/);
    assert.deepEqual(guards(reducedFill), ['@media(prefers-reduced-transparency:reduce)', supports]);
    const systemFill = recipe(header, `forced-colors:${bounded}bg-[color:Canvas]`);
    const bothFill = recipe(header, `forced-colors:${reduced}:${bounded}bg-[color:Canvas]`);
    for (const forcedFill of [systemFill, bothFill]) {
      assert.match(forcedFill.declaration, /background-color:\s*Canvas/i);
    }
    assert.deepEqual(guards(systemFill), ['@media(forced-colors:active)', supports]);
    assert.deepEqual(guards(bothFill), [
      '@media(forced-colors:active)',
      '@media(prefers-reduced-transparency:reduce)',
      supports
    ]);
    assert.ok(utilities.indexOf(reducedFill.declaration) > utilities.indexOf(alpha.declaration));
    assert.ok(utilities.indexOf(bothFill.declaration) > utilities.indexOf(systemFill.declaration));
    assert.ok(utilities.indexOf(bothFill.declaration) > utilities.indexOf(reducedFill.declaration));
    for (const property of ['backdrop-filter', '-webkit-backdrop-filter']) {
      const unfiltered = recipe(header, `${either}:${bounded}[${property}:none]`);
      assert.ok(unfiltered.declaration.includes(`${property}: none;`));
      assert.deepEqual(guards(unfiltered), [
        '@media(prefers-reduced-transparency:reduce),(forced-colors:active)',
        supports
      ]);
    }
    assert.doesNotMatch(utilities, /not\s*\(\s*prefers-reduced-transparency/);
    const matchesPaint = () => [alpha.matches(), edge.matches(), opaque.matches()];
    header.dataset.state = 'glass';
    assert.deepEqual([cap.matches(), ...matchesPaint()], [false, false, false, false]);
    // Neither an ordinary ancestor nor an unknown register can opt a fixed surface into glass.
    document.body.dataset.egRegister = 'pulso';
    document.body.dataset.egPulsoGlass = 'bounded';
    for (const register of [null, 'unknown', 'pulso']) {
      if (register !== null) {
        document.documentElement.dataset.egRegister = register;
      }
      const inPulso = register === 'pulso';
      assert.equal(cap.matches(), inPulso);
      assert.deepEqual(matchesPaint(), [false, inPulso, inPulso]);
    }
    document.documentElement.dataset.egPulsoGlass = 'bounded';
    assert.deepEqual(matchesPaint(), [true, true, true]);
    header.dataset.state = 'transparent';
    assert.deepEqual(matchesPaint(), [false, false, false]);
  } finally {
    scoped.window.close();
  }
  assert.doesNotMatch(utilities, /\.eg-topbar(?:__[\w-]+)?\s*[{,]/);
  assert.match(cssBlock(css, /@layer components\s*\{/), /\.eg-topbar/);
});

test('tab-bar exports native navigation and its public recipe', async () => {
  const exported = await import(artifact('ui', ui.exports['.'].import));
  const { createElement } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const html = renderToString(
    createElement(exported.TabBar, {
      label: 'Main',
      items: [{ id: 'inbox', label: 'Inbox', href: '#inbox', icon: 'compass', count: 250, 'aria-current': 'page' }]
    })
  );
  assert.match(html, /<nav[^>]*aria-label="Main"/);
  assert.match(html, /aria-current="page"/);
  assert.match(html, /99\+/);
  assert.match(html, /250 pending/);
  assert.match(exported.tabBarVariants(), /eg-tabbar/);
  assert.equal(exported.useTabBar, undefined);
});

test('calendar-grid SSR renders named day lanes, add controls and move triggers', async () => {
  const exported = await import(artifact('ui', ui.exports['.'].import));
  const { createElement } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const days = [
    {
      date: '2026-10-05',
      label: 'Monday, October 5',
      weekday: 'Mon',
      dayNumber: '5',
      entries: [{ id: 'clips', label: 'Clips', meta: '10:00 · Done', href: '#clips', status: 'done' }]
    },
    { date: '2026-10-06', label: 'Tuesday, October 6', weekday: 'Tue', dayNumber: '6', entries: [] }
  ];
  const html = renderToString(
    createElement(exported.CalendarGrid, {
      label: 'Week of October 5',
      items: days,
      onAdd: () => undefined,
      onMove: () => undefined
    })
  );
  assert.match(html, /<section[^>]*aria-label="Week of October 5"/);
  assert.match(html, /<ol[^>]*>/);
  assert.match(html, /<h3[^>]*>/);
  assert.match(html, /Monday, October 5/);
  assert.match(html, /No entries/);
  assert.match(html, /Add entry on Tuesday, October 6/);
  assert.match(html, /Move Clips/);
  assert.match(html, /role="status"/);
  assert.doesNotMatch(html, /role="grid"|role="gridcell"/);
  assert.equal(exported.useCalendarGrid, undefined);
  assert.match(exported.calendarGridVariants(), /eg-calendar-grid/);
});

test('command-palette closed SSR renders only its optional launcher', async () => {
  const exported = await import(artifact('ui', ui.exports['.'].import));
  const { createElement } = await import('react');
  const { renderToString } = await import('react-dom/server');
  assert.equal(typeof exported.CommandPalette, 'function');
  const items = [{ id: 'find', label: 'Find', onSelect: () => undefined }];
  assert.equal(renderToString(createElement(exported.CommandPalette, { items })), '');
  const html = renderToString(
    createElement(exported.CommandPalette, {
      items,
      children: createElement('button', { type: 'button' }, 'Open commands')
    })
  );
  assert.match(html, /<button[^>]*>Open commands<\/button>/);
  assert.match(html, /aria-expanded="false"/);
  assert.doesNotMatch(html, /role="(?:dialog|combobox|listbox|option)"|Find|eg-palette/);
  for (const name of ['useCommandPalette', 'paletteOverlay', 'paletteRow']) {
    assert.equal(Object.hasOwn(exported, name), false, `${name} is private`);
  }
});

test('dialog exports its public compound API and keeps shared recipes internal', async () => {
  const dialogExports = await import(artifact('ui', ui.exports['.'].import));
  for (const dialogName of ['Dialog', 'DialogTrigger', 'DialogContent', 'DialogClose']) {
    assert.ok(dialogExports[dialogName], `Missing ${dialogName}`);
  }
  for (const dialogName of [
    'dialogScrimVariants',
    'dialogPanelVariants',
    'dialogSheetClampTitleVariants',
    'dialogSheetFullVariants',
    'dialogSheetBodyMinimumVariants',
    'dialogSheetHeadVariants',
    'dialogSheetOverflowVariants',
    'dialogHeaderActionsVariants',
    'dialogCloseVariants',
    'DialogPendingContext',
    'useDialogCloseButton',
    'useDialogContent'
  ]) {
    assert.equal(Object.hasOwn(dialogExports, dialogName), false, `${dialogName} is internal`);
  }
  const dialogCss = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  for (const dialogSelector of [
    String.raw`.bg-bg-scrim\/72`,
    String.raw`.backdrop-blur-none`,
    String.raw`.border-b-0`,
    '.absolute',
    String.raw`.p-\[var\(--space-3\)\]`
  ]) {
    assert.ok(dialogCss.includes(dialogSelector), `Missing Dialog utility ${dialogSelector}`);
  }
});

test('AlertDialog declarations expose placement and pending without private helpers', async () => {
  const declaration = artifact('ui', ui.exports['.'].types);
  const program = ts.createProgram([declaration], {
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    strictNullChecks: true,
    skipLibCheck: true
  });
  const checker = program.getTypeChecker();
  const source = program.getSourceFile(declaration);
  const moduleSymbol = checker.getSymbolAtLocation(source);
  const exports = checker.getExportsOfModule(moduleSymbol);
  function declared(name) {
    const exported = exports.find((entry) => entry.name === name);
    assert.ok(exported, name);
    const symbol = exported.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(exported) : exported;
    return checker.getDeclaredTypeOfSymbol(symbol);
  }
  const pending = checker.getPropertyOfType(declared('AlertDialogProps'), 'pending');
  assert.ok(pending.flags & ts.SymbolFlags.Optional);
  assert.equal(checker.typeToString(checker.getTypeOfSymbolAtLocation(pending, source)), 'boolean | undefined');
  const dialogPending = checker.getPropertyOfType(declared('DialogProps'), 'pending');
  assert.ok(dialogPending.flags & ts.SymbolFlags.Optional);
  assert.equal(checker.typeToString(checker.getTypeOfSymbolAtLocation(dialogPending, source)), 'boolean | undefined');
  const content = declared('AlertDialogContentProps');
  for (const name of ['container', 'overlayScope']) {
    const property = checker.getPropertyOfType(content, name);
    assert.ok(property, name);
    assert.ok(property.flags & ts.SymbolFlags.Optional, name);
  }
  const scope = checker.getTypeOfSymbolAtLocation(checker.getPropertyOfType(content, 'overlayScope'), source);
  assert.deepEqual(
    scope.types
      .filter((part) => part.isStringLiteral())
      .map((part) => part.value)
      .sort(),
    ['container', 'viewport']
  );
  const exported = await import(artifact('ui', ui.exports['.'].import));
  for (const name of ['AlertDialogPendingContext', 'useAlertDialogContent', 'dialogOverlayVariants']) {
    assert.equal(Object.hasOwn(exported, name), false, name);
  }
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const pendingSelector = String.raw`.aria-disabled\:\[\&\:not\(\:disabled\)\]\:pointer-events-auto`;
  const pendingPosition = utilities.indexOf(pendingSelector);
  assert.ok(pendingPosition >= 0, 'Pending close hit-test utility is shipped');
  assert.match(utilities.slice(pendingPosition, pendingPosition + 250), /pointer-events:\s*auto/);
  for (const [selector, declaration] of [
    [/\.absolute\s*\{/, /position:\s*absolute/],
    [/\.fixed\s*\{/, /position:\s*fixed/],
    [/\.inset-0\s*\{/, /inset:\s*(?:var\(--space-0\)|0)/]
  ]) {
    assert.match(cssBlock(utilities, selector), declaration);
  }
  for (const path of [
    'packages/ui/src/molecules/alert-dialog/types.ts',
    'packages/ui/src/molecules/alert-dialog/useAlertDialog.ts'
  ]) {
    assert.doesNotMatch(readFileSync(resolve(root, path), 'utf8'), /\[&[^\]]*\.eg-/);
  }
});

test('Dialog and AlertDialog export closed header-layout props and shipped layout utilities', () => {
  const declaration = artifact('ui', ui.exports['.'].types);
  const program = ts.createProgram([declaration], {
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    strictNullChecks: true,
    skipLibCheck: true
  });
  const checker = program.getTypeChecker();
  const source = program.getSourceFile(declaration);
  assert.ok(source);
  const moduleSymbol = checker.getSymbolAtLocation(source);
  assert.ok(moduleSymbol);
  const exports = checker.getExportsOfModule(moduleSymbol);
  for (const name of ['DialogContentProps', 'AlertDialogContentProps']) {
    const exported = exports.find((entry) => entry.name === name);
    assert.ok(exported, `Missing ${name}`);
    const symbol = exported.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(exported) : exported;
    const prop = checker.getPropertyOfType(checker.getDeclaredTypeOfSymbol(symbol), 'headerLayout');
    assert.ok(prop, `${name}.headerLayout must be public`);
    assert.ok(prop.flags & ts.SymbolFlags.Optional, `${name}.headerLayout must be optional`);
    const type = checker.getTypeOfSymbolAtLocation(prop, source);
    assert.ok(type.isUnion(), `${name}.headerLayout must be a closed union`);
    assert.deepEqual(
      type.types
        .filter((part) => part.isStringLiteral())
        .map((part) => part.value)
        .sort(),
      ['inline', 'stacked']
    );
    assert.equal(type.types.length, 3, `${name}.headerLayout accepts only the two strings or undefined`);
    assert.ok(type.types.some((part) => part.flags & ts.TypeFlags.Undefined));
  }

  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  for (const [selector, declaration] of [
    [/\.flex\s*\{/, /display:\s*flex/],
    [/\.flex-col\s*\{/, /flex-direction:\s*column/],
    [/\.flex-row\s*\{/, /flex-direction:\s*row/],
    [/\.items-center\s*\{/, /align-items:\s*center/],
    [/\.items-start\s*\{/, /align-items:\s*flex-start/],
    [/\.self-start\s*\{/, /align-self:\s*flex-start/],
    [/\.max-w-full\s*\{/, /max-width:\s*100%/],
    [/\.min-w-0\s*\{/, /min-width:\s*var\(--space-0\)/],
    [/\.gap-\\\[var\\\(--space-3\\\)\\\]\s*\{/, /gap:\s*var\(--space-3\)/]
  ]) {
    assert.match(cssBlock(utilities, selector), declaration);
  }
  assert.match(cssBlock(css, /@layer components\s*\{/), /\.eg-dialog__head\s*\{[^}]*display:\s*flex/);
});

test('Dialog sheet-only choices and their marker-free utilities ship in the public package', () => {
  const file = resolve(root, '__dialog_sheet_type_fixture__.ts');
  const fixture = `
import type { DialogContentProps } from './packages/ui/dist/index';
const base = { title: 'Complete title', children: 'Body' };
const centered: DialogContentProps = { ...base, size: 'full' };
const sheet: DialogContentProps = { ...base, variant: 'sheet', size: 'full' };
const clamp: DialogContentProps = { ...base, variant: 'sheet', titleOverflow: 'clamp' };
const actions: DialogContentProps = { ...base, variant: 'sheet', actionsPlacement: 'header' };
const combined: DialogContentProps = { ...base, variant: 'sheet', size: 'full', titleOverflow: 'clamp', actionsPlacement: 'header' };
// @ts-expect-error Sheets reject centered presets.
const small: DialogContentProps = { ...base, variant: 'sheet', size: 'sm' };
// @ts-expect-error Sheets reject centered presets.
const medium: DialogContentProps = { ...base, variant: 'sheet', size: 'md' };
// @ts-expect-error Sheets reject centered presets.
const large: DialogContentProps = { ...base, variant: 'sheet', size: 'lg' };
// @ts-expect-error The centered branch rejects title clamping.
const invalidTitle: DialogContentProps = { ...base, titleOverflow: 'clamp' };
// @ts-expect-error The centered branch rejects header actions.
const invalidActions: DialogContentProps = { ...base, actionsPlacement: 'header' };
void [centered, sheet, clamp, actions, combined, small, medium, large, invalidTitle, invalidActions];
`;
  const options = {
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    strict: true,
    skipLibCheck: true,
    noEmit: true
  };
  const host = ts.createCompilerHost(options);
  const original = host.getSourceFile.bind(host);
  host.getSourceFile = (name, ...args) =>
    name === file ? ts.createSourceFile(file, fixture, ts.ScriptTarget.Latest, true) : original(name, ...args);
  const program = ts.createProgram([file], options, host);
  assert.deepEqual(
    ts.getPreEmitDiagnostics(program).map((item) => ts.flattenDiagnosticMessageText(item.messageText, '\n')),
    []
  );

  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  for (const [selector, declaration] of [
    [/\.line-clamp-2\s*\{/, /-webkit-line-clamp:\s*2/],
    [/\.wrap-anywhere\s*\{/, /overflow-wrap:\s*anywhere/],
    [/\.basis-0\s*\{/, /flex-basis:/],
    [/\.min-h-min\s*\{/, /min-height:\s*min-content/],
    [/\.max-w-none\s*\{/, /max-width:\s*none/],
    [/\.box-border\s*\{/, /box-sizing:\s*border-box/]
  ]) {
    assert.match(cssBlock(utilities, selector), declaration);
  }
  assert.doesNotMatch(utilities, /\.eg-dialog(?:__|--|\b)/, 'Dialog markers are not new styling selectors');
  assert.match(cssBlock(css, /@layer components\s*\{/), /\.eg-dialog__foot\s*\{/);
});

test('UI CSS ships one utility stream with TopBar variants after the shared hidden rule', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  assert.equal([...css.matchAll(/@layer theme, base, components, utilities;/g)].length, 1);
  assert.equal([...css.matchAll(/@keyframes eg-status-dot-pulse\s*\{/g)].length, 1);
  assert.doesNotMatch(
    css,
    /@(import|reference|source|tailwind|theme|apply)\b|@layer base\s*\{|--color-primitive-red-neon\s*:/
  );

  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  assert.equal([...css.matchAll(/^\s*\.hidden\s*\{/gm)].length, 1);
  assert.equal([...css.matchAll(/@layer utilities\s*\{/g)].length, 1);
  const hidden = cssBlock(utilities, /\.hidden\s*\{/);
  assert.match(hidden, /display:\s*none/);
  for (const [condition, prefix] of [
    [/@container\s*\(width\s*<\s*900px\)\s*\{/, '@max-[900px]:'],
    [/@container\s*\(width\s*=\s*900px\)\s*\{/, '[@container_(width=900px)]:']
  ]) {
    const block = cssBlock(utilities, condition);
    assert.ok(utilities.indexOf(block) > utilities.indexOf(hidden));
    for (const name of ['block', 'hidden']) {
      const selector = '.' + (prefix + name).replace(/[^\w-]/g, '\\$&');
      const declaration = name === 'block' ? 'display: block' : 'display: none';
      assert.ok(block.includes(selector), 'Missing ' + selector);
      assert.ok(block.slice(block.indexOf(selector)).split('}')[0].includes(declaration), selector);
    }
  }
  assert.ok(!utilities.includes(String.raw`.w-\[900px\]`), 'Story-only width is not compiled');
});

// Read a complete emitted block, including nested supports/media rules and quoted values.
function cssBlock(css, opening) {
  const match = opening.exec(css);
  assert.ok(match, `Missing emitted CSS block ${opening}`);
  let depth = 1;
  let quote = '';
  for (let index = match.index + match[0].length; index < css.length; index++) {
    const char = css[index];
    if (char === '\\') {
      index++;
    } else if (quote) {
      if (char === quote) {
        quote = '';
      }
    } else if (char === '"' || char === "'") {
      quote = char;
    } else if (char === '{') {
      depth++;
    } else if (char === '}' && --depth === 0) {
      return css.slice(match.index, index + 1);
    }
  }
  assert.fail(`Unclosed emitted CSS block ${opening}`);
}

// Headers of the blocks that enclose a position in emitted CSS, outermost first (quote- and escape-aware).
function enclosingBlocks(css, position) {
  const headers = [];
  let start = 0;
  let quote = '';
  for (let index = 0; index < position; index++) {
    const char = css[index];
    if (char === '\\') {
      index++;
    } else if (quote) {
      if (char === quote) {
        quote = '';
      }
    } else if (char === '"' || char === "'") {
      quote = char;
    } else if (char === '{') {
      headers.push(css.slice(start, index).trim());
      start = index + 1;
    } else if (char === '}') {
      headers.pop();
      start = index + 1;
    } else if (char === ';') {
      start = index + 1;
    }
  }
  return headers;
}

// Allow only the named Pulso utility selector shape; the marker alone must never supply a new rule.
const scannedSelector = String.raw`\.(?:[\w-]|\\\S)*\\\[\\:root\\\[data-eg-register\\=pulso\\\](?:[\w-]|\\\S)+`;
const boundedCardContext = String.raw`:is\(\[data-eg-pulso-glass=bounded\], \[data-eg-pulso-glass=bounded\] \*\)`;
const actualPulsoScope = String.raw`:root\[data-eg-register=pulso\](?:\[data-eg-pulso-glass=bounded\])?`;

function assertNoStandaloneMarker(css, marker, allowed) {
  const scoped = new RegExp(String.raw`(?<=^|[{}])\s*${actualPulsoScope} ${allowed}\s*(?=\{)`, 'g');
  const markerRule = new RegExp(String.raw`(?<!\\)\.${marker}(?:__[\w-]+)?(?![\w-])[^{}]*\{`);
  assert.equal(css.replaceAll(scoped, '').match(markerRule)?.[0], undefined, `Unexpected ${marker} selector`);
}

const pulsoShowCap =
  '[:root[data-eg-register=pulso]_&>.eg-heading]:[font-size:min(var(--text-title-show),var(--text-display-show))]';
const heroPulsoStart = '[@media(width>860px)]:[:root[data-eg-register=pulso]_&]:[align-self:start]';
const htmlClass = (literal) => literal.replaceAll('&', '&amp;').replaceAll('>', '&gt;');
const pulsoSelector = (utility) => `:root[data-eg-register=pulso] .${utility.replace(/[^\w-]/g, '\\$&')}`;
const pulsoShowCapSelector = `${pulsoSelector(pulsoShowCap)} > .eg-heading`;

test('The shared heading cap and Hero copy alignment ship under the Pulso root', async () => {
  const { Hero } = await import(artifact('ui', ui.exports['.'].import));
  const { createElement: h } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const title = { title: 'Build ', accent: 'together', level: 2, id: 'hero-title' };
  const split = renderToString(h(Hero, { ...title, titleVariant: 'show', media: h('span', null, 'Art') }));
  assert.match(split, /<h2 id="hero-title" class="eg-heading [^"]*text-title-show[^"]*">Build /);
  assert.ok(split.includes(htmlClass(heroPulsoStart)));
  assert.ok(split.includes(htmlClass(pulsoShowCap)));
  const single = renderToString(h(Hero, title));
  assert.match(single, /<h2 id="hero-title" class="eg-heading [^"]*text-title-hero/);
  assert.doesNotMatch(single, /data-eg-register|\[align-self:start\]|\[font-size:min\(/);

  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/).replaceAll(
    'data-eg-register="pulso"',
    'data-eg-register=pulso'
  );
  const declarations = (selector) => {
    const escapePattern = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const rule = cssBlock(utilities, new RegExp(`${escapePattern}\\s*\\{`));
    return rule.slice(rule.indexOf('{') + 1, -1).trim();
  };
  assert.equal(
    declarations(pulsoShowCapSelector).replace(/\s+/g, ''),
    'font-size:min(var(--text-title-show),var(--text-display-show));'
  );
  const startSelector = pulsoSelector(heroPulsoStart);
  const position = utilities.indexOf(startSelector);
  assert.ok(position >= 0);
  assert.ok(
    enclosingBlocks(utilities, position).some((header) =>
      /^@media \((?:width\s*>\s*860px|860px\s*<\s*width|min-width:\s*860\.00\d+px)\)$/.test(header)
    ),
    'Copy alignment must be gated strictly above 860px'
  );
  assert.equal(declarations(startSelector), 'align-self: start;');
});

// Match escaped emitted selectors, not unescaped CVA class names; allow only complete approved utilities.
const unapprovedTransitionUtility =
  /\.transition-(?!(?:none|colors|opacity|transform|shadow|\\\[color\\,background-color\\,border-color\\\]|\\\[background-color\\,border-color\\\]|\\\[border-color\\,box-shadow\\\]|\\\[border-color\\,color\\\]|\\\[translate\\\]|\\\[translate\\,background-color\\\]|\\\[opacity\\,translate\\\]|\\\[color\\,background-color\\,border-color\\,box-shadow\\,scale\\\]|\\\[opacity\\,transform\\\]|\\\[width\\,margin\\,opacity\\,transform\\\]|\\\[color\\,transform\\\]|\\\[width\\\])(?=\s*\{))[\w\\]/;

const footerMottoUtility =
  '[:root[data-eg-register=pulso]_&>.eg-text]:[max-inline-size:min(100%,var(--container-footer-motto,100%))]';
const footerMottoSelector = `:root[data-eg-register=pulso] .${footerMottoUtility.replace(/[^\w-]/g, '\\$&')} > .eg-text`;

test('Footer ships every scanned recipe utility and retains legacy component CSS', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const source = uiCvaSource('packages/ui/src/organisms/footer/types.ts');
  const classes = new Set();
  // The options object (the register axis) carries utilities too; defaultVariants only names variants.
  function collectOptions(node) {
    const text = cvaClassText(node);
    if (ts.isPropertyAssignment(node) && node.name.getText(source) === 'defaultVariants') {
      return;
    }
    if (text !== undefined) {
      for (const name of text.split(/\s+/).filter(Boolean)) {
        classes.add(name);
      }
    } else {
      ts.forEachChild(node, collectOptions);
    }
  }
  function visit(node) {
    if (isCvaCall(node)) {
      for (const argument of node.arguments) {
        const text = cvaClassText(argument);
        if (text !== undefined) {
          for (const name of text.split(/\s+/).filter(Boolean)) {
            classes.add(name);
          }
        } else {
          collectOptions(argument);
        }
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  assert.ok(classes.size > 30);
  for (const name of [
    footerMottoUtility,
    'bg-surface-0/50',
    'bg-none',
    '[@media(prefers-reduced-transparency:reduce)]:bg-surface-0',
    'eg-footer__wrap',
    'max-w-[var(--content-max)]',
    'mx-auto',
    'px-[var(--gutter)]'
  ]) {
    assert.ok(classes.has(name), `The Footer recipes must declare ${name}`);
  }
  for (const name of classes) {
    if (name.startsWith('eg-') || name === 'footer-brand') {
      continue;
    }
    const selector = '.' + name.replace(/[^\w-]/g, '\\$&');
    assert.ok(utilities.includes(selector), `Missing Footer utility ${name}`);
  }
  assert.match(utilities, /@media\s*\(\s*width\s*<=\s*860px\s*\)/);
  assert.match(utilities, /border-top-style:\s*solid/);
  assert.match(utilities, /border-bottom-style:\s*solid/);
  assert.match(utilities, /border-(?:top|bottom)-width:\s*var\(--border-width[,)]/);
  assert.doesNotMatch(utilities, /\.eg-footer(?:__[\w-]+)?\s*\{/);
  assert.match(cssBlock(css, /@layer components\s*\{/), /\.eg-footer/);
  const native = readFileSync(artifact('tokens', tokens.exports['./tokens.css']), 'utf8');
  assert.match(native, /:root\[data-eg-register="pulso"\]\s*\{[^}]*--container-footer-motto:\s*18ch\s*;/);
  assert.ok(utilities.includes(footerMottoSelector), 'Only a Pulso stage direct Text should get the short measure');
  // v0.4 (#561, #565): the Grafito wash, its solid reduced-transparency fallback and the content wrapper. The sheet
  // may already carry these selectors through SectionShell, so this proves what the packed sheet contains.
  const emitted = (name) => '.' + name.replace(/[^\w-]/g, '\\$&');
  const rule = (name) =>
    cssBlock(utilities, new RegExp(`${emitted(name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\{`));
  const wash = rule('bg-surface-0/50');
  assert.match(wash, /--color-surface-0/);
  assert.match(wash, /50%/);
  assert.match(rule('bg-none'), /background-image:\s*none/);
  for (const [name, declaration] of [
    ['box-border', /box-sizing:\s*border-box/],
    ['w-full', /width:\s*100%/],
    ['max-w-[var(--content-max)]', /max-width:\s*var\(--content-max\)/],
    ['mx-auto', /margin-inline:\s*auto/],
    ['px-[var(--gutter)]', /padding-inline:\s*var\(--gutter\)/]
  ]) {
    assert.match(rule(name), declaration, `Footer wrapper utility ${name}`);
  }
  const fallback = '[@media(prefers-reduced-transparency:reduce)]:bg-surface-0';
  assert.match(rule(fallback), /background-color:\s*var\(--color-surface-0[,)]/);
  assert.ok(
    enclosingBlocks(utilities, utilities.indexOf(emitted(fallback))).some((header) =>
      /^@media\s*\(\s*prefers-reduced-transparency\s*:\s*reduce\s*\)$/.test(header)
    ),
    'The solid Grafito fallback must sit inside a prefers-reduced-transparency block'
  );
});

test('Footer package SSR renders the wrapped Grafito footer with quiet navigation links', async () => {
  const uiExports = await import(artifact('ui', ui.exports['.'].import));
  const { createElement: h } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const { JSDOM } = await import('jsdom');
  const html = renderToString(
    h(uiExports.Footer, {
      wrap: true,
      register: 'grafito',
      children: [
        h(uiExports.FooterMotto, { key: 'motto', children: h('p', null, 'Motto') }),
        h(uiExports.FooterNavigation, {
          key: 'nav',
          label: 'Explore',
          items: [
            { href: '#one', label: 'One' },
            { href: '#two', label: 'Two', 'aria-current': 'page' }
          ]
        }),
        h(uiExports.FooterLegal, { key: 'legal', children: h('a', { href: '#legal' }, 'Legal') })
      ]
    })
  );
  const dom = new JSDOM(html);
  try {
    const footer = dom.window.document.querySelector('footer');
    assert.equal(footer.children.length, 1);
    const wrapper = footer.firstElementChild;
    assert.equal(wrapper.tagName, 'DIV');
    for (const name of [
      'eg-footer__wrap',
      'box-border',
      'w-full',
      'max-w-[var(--content-max)]',
      'mx-auto',
      'px-[var(--gutter)]'
    ]) {
      assert.ok(wrapper.classList.contains(name), `Missing wrapper class ${name}`);
    }
    assert.ok(![...wrapper.classList].some((name) => name.includes('bg-')), 'The wash belongs to the root');
    assert.deepEqual(
      [...wrapper.children].map((child) => child.className.match(/eg-footer__(stage|grid|legal)/)?.[1]),
      ['stage', 'grid', 'legal']
    );
    for (const name of [
      'bg-surface-0/50',
      'bg-none',
      '[@media(prefers-reduced-transparency:reduce)]:bg-surface-0',
      'text-fg-default'
    ]) {
      assert.ok(footer.classList.contains(name), `Missing root class ${name}`);
    }
    assert.equal(footer.hasAttribute('wrap'), false);
    assert.equal(footer.hasAttribute('register'), false);
    assert.equal(footer.hasAttribute('role'), false);
    const anchors = [...footer.querySelectorAll('nav a')];
    assert.equal(anchors.length, 2);
    for (const anchor of anchors) {
      assert.ok(anchor.classList.contains('text-fg-default'), 'Footer links ship the quiet ink');
      assert.ok(anchor.classList.contains('decoration-fg-brand-default'));
      assert.ok(!anchor.classList.contains('text-link-default'));
    }
  } finally {
    dom.window.close();
  }
});

test('Footer package SSR keeps navigation and social list separately named', async () => {
  const uiExports = await import(artifact('ui', ui.exports['.'].import));
  const { createElement: h } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const { JSDOM } = await import('jsdom');
  const html = renderToString(
    h(uiExports.Footer, {
      children: [
        h(uiExports.FooterMotto, { key: 'motto', children: h('p', null, 'Motto') }),
        h(uiExports.FooterBrand, { key: 'brand', children: h(uiExports.Logo, { href: '/', label: 'Home' }) }),
        h(uiExports.FooterNavigation, {
          key: 'nav',
          label: 'Explore',
          items: [
            { href: '#one', label: 'One' },
            { href: '#two', label: 'Two', 'aria-current': 'page' }
          ]
        }),
        h(uiExports.FooterSocial, {
          key: 'social',
          children: h(uiExports.SocialLinks, {
            label: 'Profiles',
            caption: null,
            items: [
              {
                id: 'github',
                href: 'https://github.com/example',
                label: 'GitHub',
                icon: h(uiExports.Icon, { name: 'github' })
              }
            ]
          })
        }),
        h(uiExports.FooterLegal, { key: 'legal', children: h('a', { href: '#legal' }, 'Legal') })
      ]
    })
  );
  const dom = new JSDOM(html);
  try {
    const doc = dom.window.document;
    const footer = doc.querySelector('footer');
    const nav = footer.querySelector('nav');
    assert.equal(doc.getElementById(nav.getAttribute('aria-labelledby')).textContent, 'Explore');
    assert.equal(nav.querySelector('a').getAttribute('href'), '#one');
    const current = [...nav.querySelectorAll('[aria-current]')];
    assert.equal(current.length, 1);
    assert.equal(current[0].getAttribute('href'), '#two');
    assert.equal(current[0].getAttribute('aria-current'), 'page');
    assert.equal(
      footer.querySelector('ul[aria-label="Profiles"] a')?.getAttribute('href'),
      'https://github.com/example'
    );
    assert.equal(footer.querySelectorAll('nav').length, 1);
    assert.equal(footer.querySelector('a a'), null);
  } finally {
    dom.window.close();
  }
});

test('Pixel ships all scanned utilities and preserves legacy components CSS', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const source = uiCvaSource('packages/ui/src/atoms/pixel/types.ts');
  const classes = new Set();
  function collect(node) {
    const text = cvaClassText(node);
    if (ts.isPropertyAssignment(node) && node.name.getText(source) === 'defaultVariants') {
      return;
    }
    if (text !== undefined) {
      text
        .split(/\s+/)
        .filter(Boolean)
        .forEach((name) => classes.add(name));
    } else {
      ts.forEachChild(node, collect);
    }
  }
  function visit(node) {
    if (isCvaCall(node)) {
      node.arguments.forEach(collect);
    } else {
      ts.forEachChild(node, visit);
    }
  }
  visit(source);
  assert.ok(classes.size >= 10);
  for (const name of classes) {
    if (!name.startsWith('eg-')) {
      assert.ok(utilities.includes('.' + name.replace(/[^\w-]/g, '\\$&')), `Missing Pixel utility ${name}`);
    }
  }
  assert.match(utilities, /clip-path:\s*polygon\(0\s+0,\s*100%\s+33\.8%,\s*100%\s+100%,\s*0\s+66\.2%\)/);
  assert.match(utilities, /color-mix\(in\s+\w+,\s*var\(--color-fg-default\b[^%]*?\)\s+18%,\s*transparent\)/);
  assert.doesNotMatch(utilities, /\.eg-pixel\s*\{/);
  assert.match(cssBlock(css, /@layer components\s*\{/), /\.eg-pixel/);
});

test('Pixel package SSR renders empty hidden spans in each state', async () => {
  const exported = await import(artifact('ui', ui.exports['.'].import));
  const { createElement } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const { JSDOM } = await import('jsdom');
  assert.equal(exported.pixelVariants, undefined);
  for (const state of [undefined, 'idle', 'past', 'active']) {
    const dom = new JSDOM(renderToString(createElement(exported.Pixel, { state })));
    try {
      const span = dom.window.document.querySelector('span.eg-pixel');
      assert.ok(span);
      assert.equal(span.getAttribute('aria-hidden'), 'true');
      assert.equal(span.getAttribute('data-state'), state ?? 'idle');
      assert.equal(span.childNodes.length, 0);
      assert.equal(span.hasAttribute('role'), false);
    } finally {
      dom.window.close();
    }
  }
});

test('StepMeter ships all scanned utilities, the clip-path literal and both forced-colors rules without a stylesheet', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const source = uiCvaSource('packages/ui/src/atoms/step-meter/types.ts');
  const classes = new Set();
  function collect(node) {
    const text = cvaClassText(node);
    if (text !== undefined) {
      text
        .split(/\s+/)
        .filter(Boolean)
        .forEach((name) => classes.add(name));
    } else {
      ts.forEachChild(node, collect);
    }
  }
  function visit(node) {
    if (isCvaCall(node)) {
      node.arguments.forEach(collect);
    } else {
      ts.forEachChild(node, visit);
    }
  }
  visit(source);
  assert.ok(classes.size >= 15, 'The two StepMeter recipes must expose their static utilities');
  for (const name of classes) {
    if (!name.startsWith('eg-')) {
      assert.ok(utilities.includes('.' + name.replace(/[^\w-]/g, '\\$&')), `Missing StepMeter utility ${name}`);
    }
  }
  // Geometry: 11.2 x 12 px from the token spacing unit (3.5 and 3.75 steps of --space-1) and the approved slant.
  assert.match(utilities, /\.w-3\\\.5\s*\{[^}]*width:\s*calc\(var\(--space-1\)\s*\*\s*3\.5\)/);
  assert.match(utilities, /\.h-3\\\.75\s*\{[^}]*height:\s*calc\(var\(--space-1\)\s*\*\s*3\.75\)/);
  assert.match(utilities, /clip-path:\s*polygon\(0\s+0,\s*100%\s+47\.6%,\s*100%\s+100%,\s*0\s+52\.4%\)/);
  // Paint: the two token fills, with the filled state read from data-state.
  assert.match(utilities, /\.bg-alpha-red-22\s*\{[^}]*background-color:\s*var\(--color-alpha-red-22\b/);
  assert.match(
    utilities,
    /\.data-\\\[state\\=filled\\\]\\:bg-fg-brand-default\[data-state="?filled"?\]\s*\{[^}]*background-color:\s*var\(--color-fg-brand-default\b/
  );
  // Forced colors: filled steps paint CanvasText, empty steps are not painted, author colors are honoured.
  const forced = [...utilities.matchAll(/@media\s*\(forced-colors:\s*active\)\s*\{/g)]
    .map(({ index }) => cssBlock(utilities.slice(index), /@media\s*\(forced-colors:\s*active\)\s*\{/))
    .join('\n');
  assert.match(forced, /\.forced-colors\\:forced-color-adjust-none\s*\{[^}]*forced-color-adjust:\s*none/);
  assert.match(
    forced,
    /\.forced-colors\\:data-\\\[state\\=filled\\\]\\:bg-\\\[color\\:CanvasText\\\]\[data-state="?filled"?\]\s*\{[^}]*background-color:\s*CanvasText/
  );
  assert.match(
    forced,
    /\.forced-colors\\:data-\\\[state\\=empty\\\]\\:bg-transparent\[data-state="?empty"?\]\s*\{[^}]*background-color:\s*transparent/
  );
  assert.match(utilities, /\.transition-none\s*\{[^}]*transition-property:\s*none/);
  // No stylesheet: nothing in the shipped CSS selects the StepMeter markers, and the legacy meter rules stay apart.
  assert.doesNotMatch(css, /eg-step-meter/);
  assert.match(cssBlock(css, /@layer components\s*\{/), /\.eg-now-card__meter/);
  assert.doesNotMatch(css, /\.eg-now-card__meter[^{]*(?:\.eg-step-meter|\[data-state)/);
});

test('Prose ships the measure and one rule per descendant selector without a stylesheet (#569)', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const source = uiCvaSource('packages/ui/src/primitives/prose/types.ts');
  const classes = new Set();
  function collect(node) {
    const text = cvaClassText(node);
    if (ts.isPropertyAssignment(node) && node.name.getText(source) === 'defaultVariants') {
      // Default variant values are axis names, not utilities.
      return;
    }
    if (text !== undefined) {
      text
        .split(/\s+/)
        .filter(Boolean)
        .forEach((name) => classes.add(name));
    } else {
      ts.forEachChild(node, collect);
    }
  }
  function visit(node) {
    if (isCvaCall(node)) {
      node.arguments.forEach(collect);
    } else {
      ts.forEachChild(node, visit);
    }
  }
  visit(source);
  assert.ok(classes.size >= 100, 'The Prose recipe must expose its static utilities');
  const escapeClass = (name) => '.' + name.replace(/[^\w-]/g, '\\$&');
  for (const name of classes) {
    if (!name.startsWith('eg-')) {
      assert.ok(utilities.includes(escapeClass(name)), `Missing Prose utility ${name}`);
    }
  }
  // The measure reads the owner-confirmed token and keeps its ch fallback, as .max-w-quote-pull does.
  assert.match(utilities, /\.max-w-prose\s*\{[^}]*max-width:\s*var\(--container-prose,\s*65ch\)/);
  // One rule per target selector, each reading the token it is meant to read.
  const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  for (const [token, target, declaration] of [
    ['[&>:first-child]:mt-0', '> :first-child', /margin-top:\s*var\(--space-0\)/],
    ['[&>:last-child]:mb-0', '> :last-child', /margin-bottom:\s*var\(--space-0\)/],
    ['[&_h2]:mt-12', 'h2', /margin-top:\s*var\(--space-12\)/],
    ['[&_h3]:text-heading-small', 'h3', /font-size:\s*var\(--text-heading-small[,)]/],
    [
      '[&_h4]:[font-weight:var(--text-heading-small--font-weight)]',
      'h4',
      /font-weight:\s*var\(--text-heading-small--font-weight\)/
    ],
    ['[&_p]:mb-5', 'p', /margin-bottom:\s*var\(--space-5\)/],
    ['[&_a]:text-link-default', 'a', /color:\s*var\(--color-link-default[,)]/],
    ['[&_a:hover]:no-underline', 'a:hover', /text-decoration-line:\s*none/],
    ['[&_a:focus-visible]:[box-shadow:var(--shadow-focus)]', 'a:focus-visible', /box-shadow:\s*var\(--shadow-focus\)/],
    [
      '[&_strong]:[font-weight:var(--text-heading-small--font-weight)]',
      'strong',
      /font-weight:\s*var\(--text-heading-small--font-weight\)/
    ],
    ['[&_ul]:list-disc', 'ul', /list-style-type:\s*disc/],
    ['[&_ol]:list-decimal', 'ol', /list-style-type:\s*decimal/],
    ['[&_li]:mt-2', 'li', /margin-top:\s*var\(--space-2\)/],
    ['[&_li::marker]:text-fg-muted', 'li::marker', /color:\s*var\(--color-fg-muted[,)]/],
    [
      '[&_blockquote]:border-s-[length:calc(var(--border-width)*2)]',
      'blockquote',
      /border-inline-start-width:\s*calc\(var\(--border-width\)\s*\*\s*2\)/
    ],
    ['[&_code]:text-code', 'code', /font-size:\s*var\(--text-code[,)]/],
    [
      '[&_code:not(pre_code)]:text-fg-brand-default',
      'code:not(pre code)',
      /color:\s*var\(--color-fg-brand-default[,)]/
    ],
    ['[&_code:not(pre_code)]:text-fg-brand-raised', 'code:not(pre code)', /color:\s*var\(--color-fg-brand-raised[,)]/],
    ['[&_pre]:shadow-[var(--shadow-well)]', 'pre', /--tw-shadow:\s*var\(--shadow-well\)/],
    [
      '[&_pre:focus-visible]:[box-shadow:var(--shadow-focus)]',
      'pre:focus-visible',
      /box-shadow:\s*var\(--shadow-focus\)/
    ],
    ['[&_img]:rounded-md', 'img', /border-radius:\s*var\(--radius-md[,)]/],
    ['[&_figure]:my-8', 'figure', /margin-block:\s*var\(--space-8\)/],
    ['[&_figcaption]:text-fg-muted', 'figcaption', /color:\s*var\(--color-fg-muted[,)]/],
    ['[&_table]:border-collapse', 'table', /border-collapse:\s*collapse/],
    ['[&_th]:bg-surface-2', 'th', /background-color:\s*var\(--color-surface-2[,)]/],
    ['[&_td]:border-border-subtle', 'td', /border-color:\s*var\(--color-border-subtle[,)]/],
    ['[&_hr]:border-t', 'hr', /border-top-width:\s*1px/]
  ]) {
    assert.match(
      utilities,
      new RegExp(`${escapeRegExp(`${escapeClass(token)} ${target}`)}\\s*\\{[^}]*${declaration.source}`),
      `Missing Prose rule ${token} ${target}`
    );
  }
  // No stylesheet: nothing in the shipped CSS selects the Prose marker.
  assert.doesNotMatch(css, /\.eg-prose\b/);
});

test('Prose package SSR renders one unmarked root around the unchanged children and keeps its recipe internal (#569)', async () => {
  const exported = await import(artifact('ui', ui.exports['.'].import));
  const { createElement } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const { JSDOM } = await import('jsdom');
  assert.equal(typeof exported.Prose, 'function');
  for (const name of ['proseVariants', 'useProse']) {
    assert.equal(exported[name], undefined, `${name} must stay internal to Prose`);
  }
  const content = () => [
    createElement('h2', { key: 'title' }, 'Title'),
    createElement(
      'p',
      { key: 'body' },
      'Body with ',
      createElement('a', { href: '#packed' }, 'a link'),
      ' and ',
      createElement('code', null, 'code'),
      '.'
    )
  ];
  const render = (html) => new JSDOM(html);
  const plain = render(renderToString(createElement('div', null, ...content())));
  for (const [props, step, brand] of [
    [undefined, 'text-body-large', '[&_code:not(pre_code)]:text-fg-brand-default'],
    [
      { size: 'sm', tone: 'raised', id: 'packed-prose', lang: 'en', className: 'mx-auto' },
      'text-body-default',
      '[&_code:not(pre_code)]:text-fg-brand-raised'
    ]
  ]) {
    const dom = render(renderToString(createElement(exported.Prose, props, ...content())));
    try {
      const body = dom.window.document.body;
      assert.equal(body.children.length, 1);
      const root = body.firstElementChild;
      assert.equal(root.tagName, 'DIV');
      assert.ok(root.classList.contains('eg-prose'));
      assert.ok(root.classList.contains('max-w-prose'));
      assert.ok(root.classList.contains(step));
      assert.ok(root.classList.contains(brand));
      for (const attribute of ['role', 'tabindex', 'data-state', 'aria-label', 'aria-labelledby']) {
        assert.equal(root.hasAttribute(attribute), false, attribute);
      }
      assert.equal(root.hasAttribute('size'), false);
      assert.equal(root.hasAttribute('tone'), false);
      assert.equal(root.innerHTML, plain.window.document.body.firstElementChild.innerHTML);
      if (props) {
        assert.equal(root.getAttribute('id'), 'packed-prose');
        assert.equal(root.getAttribute('lang'), 'en');
        assert.ok(root.classList.contains('mx-auto'));
      }
    } finally {
      dom.window.close();
    }
  }
  plain.window.close();
  // An untyped HTML string is discarded: the children render and React does not throw.
  const html = render(
    renderToString(
      createElement(exported.Prose, { dangerouslySetInnerHTML: { __html: '<b>injected</b>' } }, 'Rendered text')
    )
  );
  try {
    assert.equal(html.window.document.body.firstElementChild.textContent, 'Rendered text');
    assert.equal(html.window.document.querySelector('b'), null);
  } finally {
    html.window.close();
  }
});

test('EmptyState ships every static recipe utility with its token declaration and no rule of its own (#573)', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const source = uiCvaSource('packages/ui/src/molecules/empty-state/types.ts');
  const classes = new Set();
  let recipes = 0;
  function collect(node) {
    const text = cvaClassText(node);
    if (text !== undefined) {
      text
        .split(/\s+/)
        .filter(Boolean)
        .forEach((name) => classes.add(name));
    } else {
      ts.forEachChild(node, collect);
    }
  }
  function visit(node) {
    if (isCvaCall(node)) {
      recipes += 1;
      node.arguments.forEach(collect);
    } else {
      ts.forEachChild(node, visit);
    }
  }
  visit(source);
  assert.equal(recipes, 5, 'EmptyState declares exactly five static recipes');
  assert.equal(classes.size, 24, 'The approved inventory is the stable marker plus 23 utilities');
  const escapeClass = (name) => '.' + name.replace(/[^\w-]/g, '\\$&');
  const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  for (const name of classes) {
    if (!name.startsWith('eg-')) {
      assert.ok(utilities.includes(escapeClass(name)), `Missing EmptyState utility ${name}`);
    }
  }
  // Every utility reads the property and the token the approved recipe names; a row per utility keeps this complete.
  const rows = [
    ['flex', /display:\s*flex/],
    ['inline-flex', /display:\s*inline-flex/],
    ['flex-col', /flex-direction:\s*column/],
    ['flex-wrap', /flex-wrap:\s*wrap/],
    ['items-center', /align-items:\s*center/],
    ['justify-center', /justify-content:\s*center/],
    ['shrink-0', /flex-shrink:\s*0/],
    ['min-w-0', /min-width:\s*var\(--space-0\)/],
    ['max-w-full', /max-width:\s*100%/],
    ['text-center', /text-align:\s*center/],
    ['gap-3', /gap:\s*var\(--space-3\)/],
    ['gap-2', /gap:\s*var\(--space-2\)/],
    ['px-4', /padding-inline:\s*var\(--space-4\)/],
    ['py-8', /padding-block:\s*var\(--space-8\)/],
    ['m-0', /margin:\s*var\(--space-0\)/],
    ['wrap-anywhere', /overflow-wrap:\s*anywhere/],
    ['font-sans', /font-family:\s*var\(--font-sans[,)]/],
    ['text-heading-small', /font-size:\s*var\(--text-heading-small[,)]/],
    ['text-heading-small', /font-weight:[^;}]*--text-heading-small--font-weight/],
    ['text-body-default', /font-size:\s*var\(--text-body-default[,)]/],
    ['text-body-default', /font-weight:[^;}]*--text-body-default--font-weight/],
    ['text-fg-default', /color:\s*var\(--color-fg-default[,)]/],
    ['text-fg-secondary', /color:\s*var\(--color-fg-secondary[,)]/],
    ['text-fg-muted', /color:\s*var\(--color-fg-muted[,)]/],
    ['max-w-[var(--bp-sm)]', /max-width:\s*var\(--bp-sm\)/]
  ];
  assert.deepEqual(
    [...new Set(rows.map(([token]) => token))].sort(),
    [...classes].filter((name) => !name.startsWith('eg-')).sort(),
    'Every recipe utility has a declaration row'
  );
  for (const [token, declaration] of rows) {
    assert.match(
      utilities,
      new RegExp(`${escapeRegExp(escapeClass(token))}\\s*\\{[^}]*${declaration.source}`),
      `Missing EmptyState rule ${token}`
    );
  }
  // The block paints nothing and has no stylesheet: no paint utility in the recipes, no rule for the marker.
  for (const name of classes) {
    assert.doesNotMatch(
      name,
      /^(?:bg|border|shadow|ring|outline|backdrop|filter|transition|animate|transform|rounded)\b/
    );
  }
  assert.doesNotMatch(css, /\.eg-empty-state\b/);
});

test('EmptyState package SSR renders one unmarked root, a hidden icon and nothing for a blank title, and keeps its recipes internal (#573)', async () => {
  const exported = await import(artifact('ui', ui.exports['.'].import));
  const { createElement } = await import('react');
  const { renderToStaticMarkup, renderToString } = await import('react-dom/server');
  const { JSDOM } = await import('jsdom');
  assert.equal(typeof exported.EmptyState, 'function');
  for (const name of [
    'useEmptyState',
    'emptyStateVariants',
    'emptyStateIconVariants',
    'emptyStateTitleVariants',
    'emptyStateDescriptionVariants',
    'emptyStateActionsVariants'
  ]) {
    assert.equal(exported[name], undefined, `${name} must stay internal to EmptyState`);
  }
  const action = createElement(exported.Button, { variant: 'secondary' }, 'Clear filters');
  const dom = new JSDOM(
    renderToString(
      createElement(exported.EmptyState, {
        title: 'No posts',
        level: 2,
        description: 'Try another filter.',
        icon: 'search',
        actions: action,
        id: 'packed-empty',
        lang: 'en',
        className: 'mt-6'
      })
    )
  );
  try {
    const body = dom.window.document.body;
    assert.equal(body.children.length, 1);
    const root = body.firstElementChild;
    assert.equal(root.tagName, 'DIV');
    for (const name of ['eg-empty-state', 'mt-6']) {
      assert.ok(root.classList.contains(name), name);
    }
    for (const attribute of ['role', 'title', 'tabindex', 'aria-label', 'aria-labelledby', 'aria-live', 'data-state']) {
      assert.equal(root.hasAttribute(attribute), false, attribute);
    }
    assert.equal(root.getAttribute('id'), 'packed-empty');
    assert.equal(root.getAttribute('lang'), 'en');
    assert.deepEqual(
      [...root.children].map((node) => node.tagName),
      ['SPAN', 'H2', 'P', 'DIV']
    );
    const [icon, heading, description, actions] = root.children;
    assert.equal(icon.getAttribute('aria-hidden'), 'true');
    assert.ok(icon.querySelector('svg.eg-icon.size-7'));
    assert.equal(heading.textContent, 'No posts');
    assert.equal(description.textContent, 'Try another filter.');
    assert.equal(actions.children.length, 1);
    assert.equal(actions.querySelector('button').textContent, 'Clear filters');
  } finally {
    dom.window.close();
  }
  // A title-only state holds the heading and nothing else.
  const titleOnly = new JSDOM(renderToString(createElement(exported.EmptyState, { title: 'Nothing here' })));
  try {
    assert.equal(titleOnly.window.document.body.firstElementChild.children.length, 1);
    assert.equal(titleOnly.window.document.querySelector('h3').textContent, 'Nothing here');
  } finally {
    titleOnly.window.close();
  }
  // A blank title renders nothing and warns once in development.
  const warnings = [];
  const warn = console.warn;
  console.warn = (message) => warnings.push(message);
  try {
    assert.equal(renderToStaticMarkup(createElement(exported.EmptyState, { title: '   ' })), '');
  } finally {
    console.warn = warn;
  }
  assert.deepEqual(warnings, ['EmptyState requires a non-empty title. Nothing was rendered.']);
});

test('Breadcrumb ships every static recipe utility with its token declaration and no rule of its own (#570)', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const source = uiCvaSource('packages/ui/src/molecules/breadcrumb/types.ts');
  const classes = new Set();
  let recipes = 0;
  function collect(node) {
    const text = cvaClassText(node);
    if (text !== undefined) {
      text
        .split(/\s+/)
        .filter(Boolean)
        .forEach((name) => classes.add(name));
    } else {
      ts.forEachChild(node, collect);
    }
  }
  function visit(node) {
    if (isCvaCall(node)) {
      recipes += 1;
      node.arguments.forEach(collect);
    } else {
      ts.forEachChild(node, visit);
    }
  }
  visit(source);
  assert.equal(recipes, 6, 'Breadcrumb declares exactly six static recipes');
  assert.equal(classes.size, 20, 'The approved inventory is the stable marker plus 19 utilities');
  const escapeClass = (name) => '.' + name.replace(/[^\w-]/g, '\\$&');
  const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  for (const name of classes) {
    if (!name.startsWith('eg-')) {
      assert.ok(utilities.includes(escapeClass(name)), `Missing Breadcrumb utility ${name}`);
    }
  }
  // Every utility reads the property and the token the approved recipe names; a row per utility keeps this complete.
  const rows = [
    ['min-w-0', /min-width:\s*var\(--space-0\)/],
    ['wrap-anywhere', /overflow-wrap:\s*anywhere/],
    ['m-0', /margin:\s*var\(--space-0\)/],
    ['p-0', /padding:\s*var\(--space-0\)/],
    ['list-none', /list-style-type:\s*none/],
    ['flex', /display:\s*flex/],
    ['flex-wrap', /flex-wrap:\s*wrap/],
    ['items-center', /align-items:\s*center/],
    ['gap-x-2', /column-gap:\s*var\(--space-2\)/],
    ['gap-y-1', /row-gap:\s*var\(--space-1\)/],
    ['gap-2', /gap:\s*var\(--space-2\)/],
    ['min-h-14', /min-height:\s*var\(--space-14\)/],
    ['self-stretch', /align-self:\s*stretch/],
    ['self-center', /align-self:\s*center/],
    ['font-sans', /font-family:\s*var\(--font-sans[,)]/],
    ['text-label-default', /font-size:\s*var\(--text-label-default[,)]/],
    ['text-label-default', /font-weight:[^;}]*--text-label-default--font-weight/],
    ['text-label-default', /line-height:[^;}]*--text-label-default--line-height/],
    ['text-fg-default', /color:\s*var\(--color-fg-default[,)]/],
    ['text-fg-muted', /color:\s*var\(--color-fg-muted[,)]/],
    // The shipped CSS is not optimized, so it keeps the calc form that the optimized preview CSS folds to -90deg.
    ['-rotate-90', /rotate:\s*calc\(90deg\s*\*\s*-1\)/]
  ];
  assert.deepEqual(
    [...new Set(rows.map(([token]) => token))].sort(),
    [...classes].filter((name) => !name.startsWith('eg-')).sort(),
    'Every recipe utility has a declaration row'
  );
  for (const [token, declaration] of rows) {
    assert.match(
      utilities,
      new RegExp(`${escapeRegExp(escapeClass(token))}\\s*\\{[^}]*${declaration.source}`),
      `Missing Breadcrumb rule ${token}`
    );
  }
  // The trail paints nothing and has no stylesheet: no paint or motion utility in the recipes, no rule for the marker.
  for (const name of classes) {
    assert.doesNotMatch(
      name,
      /^(?:bg|border|shadow|ring|outline|backdrop|filter|transition|animate|duration|ease|transform|rounded)\b/
    );
  }
  assert.doesNotMatch(css, /\.eg-breadcrumb\b/);
});

test('Breadcrumb package SSR renders one named landmark, a marked current page and hidden separators, and keeps its recipes internal (#570)', async () => {
  const exported = await import(artifact('ui', ui.exports['.'].import));
  const { createElement } = await import('react');
  const { renderToStaticMarkup, renderToString } = await import('react-dom/server');
  const { JSDOM } = await import('jsdom');
  assert.equal(typeof exported.Breadcrumb, 'function');
  for (const name of [
    'useBreadcrumb',
    'breadcrumbVariants',
    'breadcrumbListVariants',
    'breadcrumbStepVariants',
    'breadcrumbLinkVariants',
    'breadcrumbCurrentVariants',
    'breadcrumbSeparatorVariants'
  ]) {
    assert.equal(exported[name], undefined, `${name} must stay internal to Breadcrumb`);
  }
  const dom = new JSDOM(
    renderToString(
      createElement(exported.Breadcrumb, {
        label: 'Breadcrumb',
        items: [
          { label: 'Home', href: '#home' },
          { label: 'Editorial', href: '#editorial' },
          { label: 'Post title', href: '#ignored' }
        ],
        id: 'packed-trail',
        lang: 'en',
        className: 'mt-6'
      })
    )
  );
  try {
    const body = dom.window.document.body;
    assert.equal(body.children.length, 1);
    const nav = body.firstElementChild;
    assert.equal(nav.tagName, 'NAV');
    for (const name of ['eg-breadcrumb', 'mt-6']) {
      assert.ok(nav.classList.contains(name), name);
    }
    assert.equal(nav.getAttribute('aria-label'), 'Breadcrumb');
    assert.equal(nav.getAttribute('id'), 'packed-trail');
    assert.equal(nav.getAttribute('lang'), 'en');
    for (const attribute of ['role', 'aria-labelledby', 'tabindex', 'data-state', 'style']) {
      assert.equal(nav.hasAttribute(attribute), false, attribute);
    }
    assert.deepEqual(
      [...nav.children].map((node) => node.tagName),
      ['OL']
    );
    const items = [...nav.querySelectorAll('ol > li')];
    assert.equal(items.length, 3);
    const links = [...nav.querySelectorAll('a')];
    assert.deepEqual(
      links.map((link) => [link.textContent, link.getAttribute('href')]),
      [
        ['Home', '#home'],
        ['Editorial', '#editorial']
      ]
    );
    for (const link of links) {
      assert.ok(link.classList.contains('eg-link'));
      assert.equal(link.querySelector('svg'), null);
      assert.equal(link.hasAttribute('target'), false);
      assert.equal(link.hasAttribute('rel'), false);
    }
    // The last entry is the current page: text with aria-current, never a link, whatever href it supplied.
    const current = nav.querySelectorAll('[aria-current]');
    assert.equal(current.length, 1);
    assert.equal(current[0].tagName, 'SPAN');
    assert.equal(current[0].getAttribute('aria-current'), 'page');
    assert.equal(current[0].textContent, 'Post title');
    assert.equal(nav.querySelector('a[href="#ignored"]'), null);
    // One decorative separator after each ancestor and none after the current page.
    const separators = [...nav.querySelectorAll('svg')];
    assert.equal(separators.length, 2);
    for (const separator of separators) {
      assert.equal(separator.getAttribute('aria-hidden'), 'true');
      assert.equal(separator.getAttribute('focusable'), 'false');
    }
    assert.equal(items[2].querySelector('svg'), null);
    assert.equal(nav.textContent, 'HomeEditorialPost title');
  } finally {
    dom.window.close();
  }
  // A blank label renders nothing, never an unnamed landmark, and warns once in development.
  const warnings = [];
  const warn = console.warn;
  console.warn = (message) => warnings.push(message);
  try {
    assert.equal(
      renderToStaticMarkup(createElement(exported.Breadcrumb, { label: '   ', items: [{ label: 'Home' }] })),
      ''
    );
    assert.equal(renderToStaticMarkup(createElement(exported.Breadcrumb, { label: 'Breadcrumb', items: [] })), '');
  } finally {
    console.warn = warn;
  }
  assert.deepEqual(warnings, ['Breadcrumb requires a non-empty label. Nothing was rendered.']);
});

test('DetailHeader ships every static recipe utility with its token declaration and no rule of its own (#572)', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const source = uiCvaSource('packages/ui/src/molecules/detail-header/types.ts');
  const classes = new Set();
  let recipes = 0;
  function collect(node) {
    const text = cvaClassText(node);
    if (text !== undefined) {
      text
        .split(/\s+/)
        .filter(Boolean)
        .forEach((name) => classes.add(name));
    } else {
      ts.forEachChild(node, collect);
    }
  }
  function visit(node) {
    if (isCvaCall(node)) {
      recipes += 1;
      node.arguments.forEach(collect);
    } else {
      ts.forEachChild(node, visit);
    }
  }
  visit(source);
  assert.equal(recipes, 9, 'DetailHeader declares exactly nine static recipes');
  assert.equal(classes.size, 27, 'The approved inventory is four stable markers plus 23 utilities');
  assert.deepEqual([...classes].filter((name) => name.startsWith('eg-')).sort(), [
    'eg-detail-header',
    'eg-detail-header__links',
    'eg-detail-header__meta',
    'eg-detail-header__tags'
  ]);
  const escapeClass = (name) => '.' + name.replace(/[^\w-]/g, '\\$&');
  const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  for (const name of classes) {
    if (!name.startsWith('eg-')) {
      assert.ok(utilities.includes(escapeClass(name)), `Missing DetailHeader utility ${name}`);
    }
  }
  // Every utility reads the property and the token the approved recipe names; a row per utility keeps this complete.
  const rows = [
    ['flex', /display:\s*flex/],
    ['min-w-0', /min-width:\s*var\(--space-0\)/],
    ['flex-col', /flex-direction:\s*column/],
    ['flex-wrap', /flex-wrap:\s*wrap/],
    ['gap-6', /gap:\s*var\(--space-6\)/],
    ['gap-1', /gap:\s*var\(--space-1\)/],
    // The 1.5 step is derived from the --space-1 token, not a token of its own: Chip and the ProjectCard tag list ship it.
    ['gap-1.5', /gap:\s*calc\(var\(--space-1\)\s*\*\s*1\.5\)/],
    ['gap-x-8', /column-gap:\s*var\(--space-8\)/],
    ['gap-x-6', /column-gap:\s*var\(--space-6\)/],
    ['gap-y-4', /row-gap:\s*var\(--space-4\)/],
    ['gap-y-3', /row-gap:\s*var\(--space-3\)/],
    ['m-0', /margin:\s*var\(--space-0\)/],
    ['p-0', /padding:\s*var\(--space-0\)/],
    ['list-none', /list-style-type:\s*none/],
    ['font-display', /font-family:\s*var\(--font-display[,)]/],
    ['font-sans', /font-family:\s*var\(--font-sans[,)]/],
    ['text-label-eyebrow', /font-size:\s*var\(--text-label-eyebrow[,)]/],
    ['text-label-eyebrow', /font-weight:[^;}]*--text-label-eyebrow--font-weight/],
    ['text-label-eyebrow', /line-height:[^;}]*--text-label-eyebrow--line-height/],
    ['text-body-default', /font-size:\s*var\(--text-body-default[,)]/],
    ['text-body-default', /font-weight:[^;}]*--text-body-default--font-weight/],
    ['text-body-default', /line-height:[^;}]*--text-body-default--line-height/],
    ['uppercase', /text-transform:\s*uppercase/],
    ['text-fg-muted', /color:\s*var\(--color-fg-muted[,)]/],
    ['text-fg-default', /color:\s*var\(--color-fg-default[,)]/],
    ['whitespace-normal', /white-space:\s*normal/],
    ['wrap-anywhere', /overflow-wrap:\s*anywhere/]
  ];
  assert.deepEqual(
    [...new Set(rows.map(([token]) => token))].sort(),
    [...classes].filter((name) => !name.startsWith('eg-')).sort(),
    'Every recipe utility has a declaration row'
  );
  for (const [token, declaration] of rows) {
    assert.match(
      utilities,
      new RegExp(`${escapeRegExp(escapeClass(token))}\\s*\\{[^}]*${declaration.source}`),
      `Missing DetailHeader rule ${token}`
    );
  }
  // The header paints nothing and has no stylesheet: no paint or motion utility in the recipes, no rule for a marker.
  for (const name of classes) {
    assert.doesNotMatch(
      name,
      /^(?:bg|border|shadow|ring|outline|backdrop|filter|transition|animate|duration|ease|transform|rounded)\b/
    );
  }
  assert.doesNotMatch(css, /\.eg-detail-header\b/);
  assert.equal(existsSync(resolve(root, 'packages/ui/src/molecules/detail-header/detail-header.css')), false);
});

test('DetailHeader package SSR renders one header, a description list, two named lists and safe external links, and keeps its recipes internal (#572)', async () => {
  const exported = await import(artifact('ui', ui.exports['.'].import));
  const { createElement } = await import('react');
  const { renderToStaticMarkup, renderToString } = await import('react-dom/server');
  const { JSDOM } = await import('jsdom');
  assert.equal(typeof exported.DetailHeader, 'function');
  for (const name of [
    'useDetailHeader',
    'detailHeaderVariants',
    'detailHeaderMetaVariants',
    'detailHeaderMetaEntryVariants',
    'detailHeaderTermVariants',
    'detailHeaderValueVariants',
    'detailHeaderTagsVariants',
    'detailHeaderTagLabelVariants',
    'detailHeaderLinksVariants',
    'detailHeaderLinkItemVariants'
  ]) {
    assert.equal(exported[name], undefined, `${name} must stay internal to DetailHeader`);
  }
  const props = {
    eyebrow: 'Event',
    title: 'Conference',
    lede: 'Two days of talks.',
    metadata: [
      { label: 'Date', value: 'December 12, 2026', dateTime: '2026-12-12' },
      { label: 'Place', value: 'Example Hall' },
      { label: '', value: 'dropped' }
    ],
    tags: ['Design', ' ', 'Systems'],
    links: [
      { label: 'Event page', href: '  https://example.com/events/conference  ' },
      { label: 'Plain', href: 'http://example.com/insecure' },
      { label: 'Script', href: 'javascript:alert(1)' }
    ],
    id: 'packed-header',
    lang: 'en',
    className: 'mt-6',
    role: 'region',
    style: { color: 'red' }
  };
  const warnings = [];
  const warn = console.warn;
  console.warn = (message) => warnings.push(message);
  let markup;
  try {
    markup = renderToString(createElement(exported.DetailHeader, props));
    // Deterministic markup: a second render of the same props is byte-identical.
    assert.equal(renderToString(createElement(exported.DetailHeader, props)), markup);
  } finally {
    console.warn = warn;
  }
  assert.deepEqual([...new Set(warnings)].sort(), [
    'DetailHeader: skipping a blank tag.',
    'DetailHeader: skipping an invalid link entry.',
    'DetailHeader: skipping an invalid metadata entry.'
  ]);
  assert.equal(markup.includes('javascript'), false);
  assert.equal(markup.includes('http://'), false);
  const dom = new JSDOM(markup);
  try {
    const body = dom.window.document.body;
    assert.equal(body.children.length, 1);
    const rootElement = body.firstElementChild;
    assert.equal(rootElement.tagName, 'DIV');
    for (const name of ['eg-detail-header', 'mt-6']) {
      assert.ok(rootElement.classList.contains(name), name);
    }
    assert.equal(rootElement.getAttribute('id'), 'packed-header');
    assert.equal(rootElement.getAttribute('lang'), 'en');
    for (const attribute of ['role', 'aria-label', 'aria-labelledby', 'title', 'tabindex', 'data-state', 'style']) {
      assert.equal(rootElement.hasAttribute(attribute), false, attribute);
    }
    assert.deepEqual(
      [...rootElement.children].map((node) => node.tagName),
      ['HEADER', 'DL', 'UL', 'UL']
    );
    // Exactly one header (SectionHeader's), never nested, holding the eyebrow, the page heading and the lede.
    assert.equal(body.querySelectorAll('header').length, 1);
    const header = rootElement.firstElementChild;
    assert.deepEqual(
      [...header.children].map((node) => node.tagName),
      ['P', 'H1', 'P']
    );
    assert.equal(header.querySelector('h1').textContent, 'Conference');
    // The facts: one wrapper div per entry with its term and definition; a date gets a native time element.
    const list = rootElement.querySelector('dl');
    assert.equal(list.classList.contains('eg-detail-header__meta'), true);
    assert.deepEqual(
      [...list.children].map((node) => [...node.children].map((child) => child.tagName)),
      [
        ['DT', 'DD'],
        ['DT', 'DD']
      ]
    );
    assert.deepEqual(
      [...list.querySelectorAll('dt')].map((node) => node.textContent),
      ['Date', 'Place']
    );
    const time = list.querySelector('time');
    assert.equal(time.getAttribute('datetime'), '2026-12-12');
    assert.equal(time.textContent, 'December 12, 2026');
    // The two unordered lists carry the explicit list role and their default English names.
    const [tags, links] = rootElement.querySelectorAll('ul');
    assert.equal(tags.getAttribute('role'), 'list');
    assert.equal(tags.getAttribute('aria-label'), 'Tags');
    assert.equal(tags.classList.contains('eg-detail-header__tags'), true);
    assert.deepEqual(
      [...tags.querySelectorAll('li')].map((node) => [
        node.textContent,
        node.firstElementChild.className.includes('eg-chip')
      ]),
      [
        ['Design', true],
        ['Systems', true]
      ]
    );
    assert.equal(tags.querySelector('a, button, [role], [tabindex]'), null);
    // Each tag label sits in a span inside the Chip that restores wrapping, so an unbroken tag cannot overflow.
    assert.deepEqual(
      [...tags.querySelectorAll('li > .eg-chip > span')].map((node) => [node.textContent, node.className]),
      [
        ['Design', 'whitespace-normal wrap-anywhere'],
        ['Systems', 'whitespace-normal wrap-anywhere']
      ]
    );
    assert.equal(links.getAttribute('role'), 'list');
    assert.equal(links.getAttribute('aria-label'), 'Links');
    assert.equal(links.classList.contains('eg-detail-header__links'), true);
    const anchors = [...links.querySelectorAll('a')];
    assert.equal(anchors.length, 1);
    assert.equal(anchors[0].getAttribute('href'), 'https://example.com/events/conference');
    assert.equal(anchors[0].getAttribute('target'), '_blank');
    const rel = anchors[0].getAttribute('rel').split(/\s+/);
    assert.ok(rel.includes('noopener') && rel.includes('noreferrer'));
    assert.equal(anchors[0].classList.contains('eg-link'), true);
    // The accessible name is the label, one space and the hidden notice; the arrow is decorative.
    assert.equal(anchors[0].textContent, 'Event page (opens in a new tab)');
    assert.equal(anchors[0].querySelector('svg').getAttribute('aria-hidden'), 'true');
    // No inline style on any element DetailHeader owns: the root, the lists, their entries, terms and values.
    for (const element of rootElement.querySelectorAll('dl, dl > div, dt, dd, time, ul, li')) {
      assert.equal(element.hasAttribute('style'), false, element.tagName);
    }
  } finally {
    dom.window.close();
  }
  // An unreadable title renders nothing, however valid the rest is, and warns once in development.
  const unreadable = [];
  console.warn = (message) => unreadable.push(message);
  try {
    assert.equal(
      renderToStaticMarkup(
        createElement(exported.DetailHeader, { ...props, title: '   ', role: undefined, style: undefined })
      ),
      ''
    );
  } finally {
    console.warn = warn;
  }
  assert.deepEqual(unreadable, ['DetailHeader requires a non-blank title; nothing was rendered.']);
});

test('Grid ships every static recipe utility with its declaration, the collapse rules inside inclusive blocks after the base rules, and no rule of its own (#395)', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const source = uiCvaSource('packages/ui/src/primitives/grid/types.ts');
  const classes = new Set();
  let recipes = 0;
  function collect(node) {
    const text = cvaClassText(node);
    if (text !== undefined) {
      text
        .split(/\s+/)
        .filter(Boolean)
        .forEach((name) => classes.add(name));
    } else if (ts.isPropertyAssignment(node) && node.name.getText(source) === 'defaultVariants') {
      // defaultVariants names a variant; it is not a utility.
    } else {
      ts.forEachChild(node, collect);
    }
  }
  function visit(node) {
    if (isCvaCall(node)) {
      recipes += 1;
      node.arguments.forEach(collect);
    } else {
      ts.forEachChild(node, visit);
    }
  }
  visit(source);
  assert.equal(recipes, 2, 'Grid declares exactly two static recipes');
  assert.deepEqual([...classes].filter((name) => name.startsWith('eg-')).sort(), ['eg-grid', 'eg-grid-item']);
  const escapeClass = (name) => '.' + name.replace(/[^\w-]/g, '\\$&');
  const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const space = (step) => `var\\(--space-${step}[,)]`;
  const base = new Map([
    ['grid', /display:\s*grid/],
    ['min-w-0', new RegExp(`min-width:\\s*(?:0\\b|${space(0)})`)]
  ]);
  for (const count of [1, 2, 3, 4, 12]) {
    base.set(
      `grid-cols-${count}`,
      new RegExp(`grid-template-columns:\\s*repeat\\(${count},\\s*minmax\\(0,\\s*1fr\\)\\)`)
    );
  }
  for (const gap of [0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 12, 14, 16, 20, 24]) {
    base.set(`gap-${gap}`, new RegExp(`gap:\\s*${space(gap)}`));
  }
  for (const [name, value] of [
    ['start', 'flex-start'],
    ['center', 'center'],
    ['end', 'flex-end'],
    ['stretch', 'stretch'],
    ['baseline', 'baseline']
  ]) {
    base.set(`items-${name}`, new RegExp(`align-items:\\s*${value}\\s*(?:;|$)`));
  }
  for (let span = 1; span <= 12; span += 1) {
    base.set(`col-span-${span}`, new RegExp(`grid-column:\\s*span ${span} / span ${span}`));
  }
  for (let span = 1; span <= 4; span += 1) {
    base.set(`row-span-${span}`, new RegExp(`grid-row:\\s*span ${span} / span ${span}`));
  }
  const collapse = [860, 1080].flatMap((threshold) => [
    `[@media(width<=${threshold}px)]:grid-cols-1`,
    `[@media(width<=${threshold}px)]:[&>*]:col-auto`,
    `[@media(width<=${threshold}px)]:[&>*]:row-auto`
  ]);
  assert.deepEqual(
    [...base.keys(), ...collapse].sort(),
    [...classes].filter((name) => !name.startsWith('eg-')).sort(),
    'Every recipe utility has a declaration row'
  );
  // One flat rule per selector: its declarations, and where it starts.
  const ruleIn = (selector, within) =>
    new RegExp(`(?:^|[{}\\s])${escapeRegExp(selector)}\\s*\\{([^{}]*)\\}`).exec(within);
  const startOf = (selector, within) => {
    const match = new RegExp(`(?:^|[{}\\s])${escapeRegExp(selector)}\\s*\\{`).exec(within);
    return match ? within.indexOf(selector, match.index) : -1;
  };
  for (const [token, declaration] of base) {
    const match = ruleIn(escapeClass(token), utilities);
    assert.ok(match, `Missing Grid rule ${token}`);
    assert.match(match[1], declaration, token);
  }
  const lastBase = Math.max(
    ...[...base.keys()]
      .filter((token) => /^(?:col|row)-span-/.test(token))
      .map((token) => startOf(escapeClass(token), utilities))
  );
  assert.ok(lastBase > 0, 'The span rules are emitted');
  // Each threshold is one inclusive block (written `width<=N` or lowered to `max-width: N`), emitted after the spans.
  for (const threshold of [860, 1080]) {
    const query = `\\((?:width<=|max-width:\\s*)${threshold}px\\)`;
    const blocks = [...utilities.matchAll(new RegExp(`@media ${query}\\s*\\{`, 'g'))].map(({ index }) => ({
      index,
      text: cssBlock(utilities.slice(index), new RegExp(`^@media ${query}\\s*\\{`))
    }));
    assert.ok(blocks.length > 0, `Missing the inclusive ${threshold}px block`);
    const own = [
      [`[@media(width<=${threshold}px)]:grid-cols-1`, '', /grid-template-columns:\s*repeat\(1,\s*minmax\(0,\s*1fr\)\)/],
      [`[@media(width<=${threshold}px)]:[&>*]:col-auto`, ' > *', /grid-column:\s*auto/],
      [`[@media(width<=${threshold}px)]:[&>*]:row-auto`, ' > *', /grid-row:\s*auto/]
    ];
    for (const [token, combinator, declaration] of own) {
      const selector = escapeClass(token) + combinator;
      const inside = blocks.filter(({ text }) => ruleIn(selector, text));
      assert.equal(inside.length, 1, `${token} is emitted in exactly one ${threshold}px block`);
      assert.match(ruleIn(selector, inside[0].text)[1], declaration, token);
      // Same specificity as `.col-span-N`: one class, so only the source order can decide, and it follows the spans.
      assert.match(selector, /^\.(?:\\.|[\w-])+(?: > \*)?$/, `${token} keeps the specificity of one class`);
      assert.ok(inside[0].index > lastBase, `${token} must be emitted after every span rule`);
      // Never emitted anywhere else, so no exclusive or unconditional copy can shadow the inclusive one.
      assert.equal(utilities.split(selector).length - 1, 1, `${token} appears once in the shipped utilities`);
    }
  }
  // The scan reads types.ts as text, so a bare utility word in a doc comment would ship a global rule: the word
  // `collapse` once added `.collapse { visibility: collapse }` to the stylesheet.
  assert.doesNotMatch(css, /(?:^|[{}\s])\.collapse\s*\{/, 'No stray `.collapse` utility from the prose of types.ts');
  // No stylesheet: nothing in the shipped CSS selects the markers, and no file exists for them.
  assert.doesNotMatch(css, /\.eg-grid(?:-item)?\b/);
  assert.equal(existsSync(resolve(root, 'packages/ui/src/primitives/grid/grid.css')), false);
});

test('Pagination ships every static recipe utility with its token declaration, in the right variant and media block, and no rule of its own (#571)', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const source = uiCvaSource('packages/ui/src/molecules/pagination/types.ts');
  const classes = new Set();
  let recipes = 0;
  function collect(node) {
    const text = cvaClassText(node);
    if (text !== undefined) {
      text
        .split(/\s+/)
        .filter(Boolean)
        .forEach((name) => classes.add(name));
    } else if (ts.isPropertyAssignment(node) && node.name.getText(source) === 'defaultVariants') {
      // defaultVariants names a variant; it is not a utility.
    } else {
      ts.forEachChild(node, collect);
    }
  }
  function visit(node) {
    if (isCvaCall(node)) {
      recipes += 1;
      node.arguments.forEach(collect);
    } else {
      ts.forEachChild(node, visit);
    }
  }
  visit(source);
  assert.equal(recipes, 7, 'Pagination declares exactly seven static recipes');
  assert.deepEqual(
    [...classes].filter((name) => name.startsWith('eg-')),
    ['eg-pagination']
  );
  const escapeClass = (name) => '.' + name.replace(/[^\w-]/g, '\\$&');
  // Split a class name into its variants and base at the top-level colons: arbitrary values keep their own colon.
  const variantsOf = (token) => {
    const parts = [];
    let depth = 0;
    let start = 0;
    for (const [index, character] of [...token].entries()) {
      if (character === '[' || character === '(') {
        depth += 1;
      } else if (character === ']' || character === ')') {
        depth -= 1;
      } else if (character === ':' && depth === 0) {
        parts.push(token.slice(start, index));
        start = index + 1;
      }
    }
    return parts;
  };
  // How the shipped, flattened stylesheet serializes each variant: a selector suffix, a media block, or both.
  const shape = {
    hover: { suffix: ':hover', media: '\\(hover: hover\\)' },
    'focus-visible': { suffix: ':focus-visible' },
    'aria-[current=page]': { suffix: '[aria-current="page"]' },
    'data-[disabled]': { suffix: '[data-disabled]' },
    rtl: { suffix: ':where(:dir(rtl), [dir="rtl"], [dir="rtl"] *)' },
    'forced-colors': { media: '\\(forced-colors: active\\)' },
    'pointer-coarse': { media: '\\(pointer: coarse\\)' },
    'motion-reduce': { media: '\\(prefers-reduced-motion: reduce\\)' }
  };
  // Every block of one media query, each read to its own closing brace.
  const mediaBlocks = (query) =>
    [...utilities.matchAll(new RegExp(`@media ${query}\\s*\\{`, 'g'))].map(({ index }) =>
      cssBlock(utilities.slice(index), new RegExp(`^@media ${query}\\s*\\{`))
    );
  // Declarations of every flat rule whose selector list holds this exact selector (top-level commas only).
  const declarationsOf = (selector, within) => {
    const found = [];
    for (const [, list, body] of within.matchAll(/(?<=^|[{}])\s*([^{}]+?)\s*\{([^{}]*)\}/g)) {
      const selectors = [];
      let depth = 0;
      let start = 0;
      for (const [index, character] of [...list].entries()) {
        if (character === '(' || character === '[') {
          depth += 1;
        } else if (character === ')' || character === ']') {
          depth -= 1;
        } else if (character === ',' && depth === 0) {
          selectors.push(list.slice(start, index).trim());
          start = index + 1;
        }
      }
      selectors.push(list.slice(start).trim());
      if (selectors.includes(selector)) {
        found.push(body);
      }
    }
    return found.join('\n');
  };
  const focus = focusShadowFromTheme();
  const space = (step) => new RegExp(`var\\(--space-${step}[,)]`).source;
  const rows = [
    ['m-0', new RegExp(`margin:\\s*${space('0')}`)],
    ['p-0', new RegExp(`padding:\\s*${space('0')}`)],
    ['list-none', /list-style-type:\s*none/],
    ['flex', /display:\s*flex/],
    ['flex-wrap', /flex-wrap:\s*wrap/],
    ['items-center', /align-items:\s*center/],
    ['justify-center', /justify-content:\s*center/],
    ['gap-1', new RegExp(`gap:\\s*${space('1')}`)],
    ['gap-2', new RegExp(`gap:\\s*${space('2')}`)],
    ['box-border', /box-sizing:\s*border-box/],
    ['inline-flex', /display:\s*inline-flex/],
    ['min-h-10', new RegExp(`min-height:\\s*${space('10')}`)],
    ['min-w-10', new RegExp(`min-width:\\s*${space('10')}`)],
    ['rounded-md', /border-radius:\s*var\(--radius-md[,)]/],
    ['border', /border-width:\s*1px/],
    ['border-solid', /border-style:\s*solid/],
    ['border-transparent', /border-color:\s*(?:transparent|#0000(?:0000)?)/],
    ['px-2', new RegExp(`padding-inline:\\s*${space('2')}`)],
    ['pointer-coarse:min-h-14', new RegExp(`min-height:\\s*${space('14')}`)],
    ['pointer-coarse:min-w-14', new RegExp(`min-width:\\s*${space('14')}`)],
    ['font-display', /font-family:\s*var\(--font-display[,)]/],
    ['text-meta', /font-size:\s*var\(--text-meta[,)]/],
    ['text-meta', /line-height:[^;}]*--text-meta--line-height/],
    ['text-meta', /letter-spacing:[^;}]*--text-meta--letter-spacing/],
    ['text-meta', /font-weight:[^;}]*--text-meta--font-weight/],
    ['tabular-nums', /--tw-numeric-spacing:\s*tabular-nums/],
    ['uppercase', /text-transform:\s*uppercase/],
    ['text-fg-secondary', /color:\s*var\(--color-fg-secondary[,)]/],
    ['text-fg-muted', /color:\s*var\(--color-fg-muted[,)]/],
    ['no-underline', /text-decoration-line:\s*none/],
    ['transition-colors', /transition-property:\s*color,\s*background-color,\s*border-color/],
    ['duration-(--duration-fast)', /transition-duration:\s*var\(--duration-fast\)/],
    ['ease-(--ease-out)', /transition-timing-function:\s*var\(--ease-out\)/],
    ['motion-reduce:transition-none', /transition-property:\s*none/],
    ['hover:bg-surface-2', /background-color:\s*var\(--color-surface-2[,)]/],
    ['hover:text-fg-default', /color:\s*var\(--color-fg-default[,)]/],
    ['aria-[current=page]:border-state-selected', /border-color:\s*var\(--color-state-selected[,)]/],
    [
      'aria-[current=page]:[background:var(--gradient-chip-active),var(--color-surface-1)]',
      /background:\s*var\(--gradient-chip-active\),\s*var\(--color-surface-1\)/
    ],
    ['aria-[current=page]:shadow-[var(--shadow-edge-strong)]', /--tw-shadow:\s*var\(--shadow-edge-strong\)/],
    ['aria-[current=page]:shadow-[var(--shadow-edge-strong)]', /box-shadow:[^;}]*var\(--tw-shadow\)/],
    ['aria-[current=page]:text-fg-default', /color:\s*var\(--color-fg-default[,)]/],
    ['focus-visible:outline-none', /outline-style:\s*none/],
    ['focus-visible:shadow-focus', focus],
    ['focus-visible:shadow-focus', /box-shadow:[^;}]*var\(--tw-shadow\)/],
    ['aria-[current=page]:focus-visible:shadow-focus', focus],
    ['aria-[current=page]:focus-visible:shadow-focus', /box-shadow:[^;}]*var\(--tw-shadow\)/],
    ['forced-colors:focus-visible:outline-solid', /outline-style:\s*solid/],
    ['forced-colors:focus-visible:outline-(length:--focus-width)', /outline-width:\s*var\(--focus-width\)/],
    ['forced-colors:focus-visible:outline-[color:Highlight]', /outline-color:\s*highlight/i],
    ['forced-colors:aria-[current=page]:outline-solid', /outline-style:\s*solid/],
    ['forced-colors:aria-[current=page]:outline-(length:--focus-width)', /outline-width:\s*var\(--focus-width\)/],
    ['forced-colors:aria-[current=page]:outline-[color:Highlight]', /outline-color:\s*highlight/i],
    ['data-[disabled]:opacity-45', /opacity:\s*(?:\.45|45%)/],
    ['rtl:rotate-180', /rotate:\s*180deg/]
  ];
  assert.deepEqual(
    [...new Set(rows.map(([token]) => token))].sort(),
    [...classes].filter((name) => name !== 'eg-pagination').sort(),
    'Every recipe utility has a declaration row'
  );
  for (const [token, declaration] of rows) {
    const variants = variantsOf(token);
    const selector = `${escapeClass(token)}${variants.map((variant) => shape[variant]?.suffix ?? '').join('')}`;
    for (const variant of variants) {
      assert.ok(shape[variant], `${token}: unknown variant ${variant}`);
    }
    const queries = variants.map((variant) => shape[variant]?.media).filter(Boolean);
    assert.ok(queries.length <= 1, `${token} sits in at most one media block`);
    const within = queries.length === 0 ? utilities : mediaBlocks(queries[0]).join('\n');
    assert.match(declarationsOf(selector, within), declaration, `${token} (${selector})`);
  }
  // The current-page paint exists only behind the attribute: nothing unscoped carries it.
  for (const name of ['border-state-selected', 'shadow-\\[var\\(--shadow-edge-strong\\)\\]']) {
    assert.doesNotMatch(css, new RegExp(`(?<!\\\\:)\\.${name}\\s*[,{]`), name);
  }
  // No stylesheet: nothing in the shipped CSS selects the marker, and no file exists for it.
  assert.doesNotMatch(css, /\.eg-pagination\b/);
  assert.equal(existsSync(resolve(root, 'packages/ui/src/molecules/pagination/pagination.css')), false);
});

test('Grid package SSR renders passive divs and a semantic list, ignores unsupported values quietly, and keeps its recipes internal (#395)', async () => {
  const exported = await import(artifact('ui', ui.exports['.'].import));
  const { createElement } = await import('react');
  const { renderToStaticMarkup, renderToString } = await import('react-dom/server');
  const { JSDOM } = await import('jsdom');
  assert.equal(typeof exported.Grid, 'function');
  assert.equal(typeof exported.GridItem, 'function');
  for (const name of ['useGrid', 'useGridItem', 'gridVariants', 'gridItemVariants']) {
    assert.equal(exported[name], undefined, `${name} must stay internal to Grid`);
  }
  const warnings = [];
  const spies = ['error', 'warn', 'log'].map((method) => {
    const original = console[method];
    console[method] = (...args) => warnings.push([method, ...args]);
    return () => {
      console[method] = original;
    };
  });
  let markup;
  let list;
  let fallback;
  try {
    const grid = () =>
      createElement(
        exported.Grid,
        { columnCount: 12, gap: 5, collapseBelow: 1080, 'aria-label': 'Projects', id: 'packed-grid' },
        createElement(exported.GridItem, { span: 7, rowSpan: 2 }, 'Featured'),
        createElement(exported.GridItem, { span: 5 }, 'Second')
      );
    markup = renderToString(grid());
    // Deterministic markup: a second render of the same props is byte-identical.
    assert.equal(renderToString(grid()), markup);
    list = renderToStaticMarkup(
      createElement(
        exported.Grid,
        { asChild: true, columnCount: 3, gap: 6 },
        createElement(
          'ul',
          { 'aria-label': 'Listing', className: 'listing' },
          createElement(exported.GridItem, { asChild: true, span: 5 }, createElement('li', null, 'One'))
        )
      )
    );
    fallback = renderToStaticMarkup(
      createElement(exported.Grid, { columnCount: 5, gap: 9, alignItems: 'around', collapseBelow: 900 }, 'Cell')
    );
  } finally {
    for (const restore of spies) {
      restore();
    }
  }
  assert.deepEqual(warnings, []);
  const document = new JSDOM(markup).window.document;
  const root = document.querySelector('.eg-grid');
  assert.ok(root, 'SSR must render the Grid root');
  assert.equal(root.tagName, 'DIV');
  for (const name of ['grid', 'min-w-0', 'grid-cols-12', 'gap-5', 'items-stretch']) {
    assert.ok(root.classList.contains(name), `the root carries ${name}`);
  }
  for (const name of [
    '[@media(width<=1080px)]:grid-cols-1',
    '[@media(width<=1080px)]:[&>*]:col-auto',
    '[@media(width<=1080px)]:[&>*]:row-auto'
  ]) {
    assert.ok(root.classList.contains(name), `the root carries ${name}`);
  }
  assert.equal(
    [...root.classList].some((name) => name.includes('860px')),
    false,
    'no 860px utility on a 1080 grid'
  );
  // Passive: only the class list, the id and the name reach the DOM; no role, tabindex, style or data attribute.
  assert.deepEqual([...root.getAttributeNames()].sort(), ['aria-label', 'class', 'id']);
  const cells = [...root.querySelectorAll('.eg-grid-item')];
  assert.deepEqual(
    cells.map((cell) => [cell.tagName, cell.textContent, [...cell.classList].filter((name) => /span/.test(name))]),
    [
      ['DIV', 'Featured', ['col-span-7', 'row-span-2']],
      ['DIV', 'Second', ['col-span-5']]
    ]
  );
  for (const cell of cells) {
    assert.ok(cell.classList.contains('min-w-0'));
    assert.deepEqual(cell.getAttributeNames(), ['class']);
  }
  assert.doesNotMatch(markup, /\sstyle=|role=|tabindex=/);
  // asChild merges onto the supplied list and items: no wrapper element.
  const listDocument = new JSDOM(list).window.document;
  const ul = listDocument.body.firstElementChild;
  assert.equal(ul?.tagName, 'UL');
  assert.equal(listDocument.body.children.length, 1);
  assert.ok(
    ul.classList.contains('eg-grid') && ul.classList.contains('listing') && ul.classList.contains('grid-cols-3')
  );
  assert.equal(ul.getAttribute('aria-label'), 'Listing');
  const li = ul.firstElementChild;
  assert.equal(li?.tagName, 'LI');
  assert.ok(li.classList.contains('eg-grid-item') && li.classList.contains('col-span-5'));
  // Unsupported runtime values add no utility of their own and nothing reaches the DOM.
  const fallbackRoot = new JSDOM(fallback).window.document.querySelector('.eg-grid');
  assert.ok(fallbackRoot);
  assert.deepEqual(
    [...fallbackRoot.classList].filter((name) => /^(?:grid-cols-|gap-|items-)/.test(name) || name.includes('@media')),
    []
  );
  assert.deepEqual(fallbackRoot.getAttributeNames(), ['class']);
});

test('Pagination package SSR renders one named landmark of crawlable links, hidden placeholders and ellipses, and nothing for invalid input, and keeps its recipes internal (#571)', async () => {
  const exported = await import(artifact('ui', ui.exports['.'].import));
  const { createElement } = await import('react');
  const { renderToStaticMarkup, renderToString } = await import('react-dom/server');
  const { JSDOM } = await import('jsdom');
  assert.equal(typeof exported.Pagination, 'function');
  for (const name of [
    'useEmbed',
    'embedVariants',
    'embedLoadingVariants',
    'embedFrameVariants',
    'embedFallbackVariants',
    'usePagination',
    'defaultPaginationMessages',
    'paginationVariants',
    'paginationListVariants',
    'paginationItemVariants',
    'paginationLinkVariants',
    'paginationEllipsisVariants',
    'paginationPlaceholderVariants',
    'paginationIconVariants'
  ]) {
    assert.equal(exported[name], undefined, `${name} must stay internal to Pagination`);
  }
  const getHref = (page) => `/editorial?topic=design&page=${page}`;
  const props = {
    label: 'Editorial pages',
    value: 6,
    pageCount: 12,
    getHref,
    id: 'packed-pagination',
    lang: 'en',
    className: 'mt-6',
    role: 'region',
    'aria-label': 'injected',
    'aria-labelledby': 'other',
    children: 'injected'
  };
  const warnings = [];
  const warn = console.warn;
  console.warn = (message) => warnings.push(message);
  let markup;
  try {
    markup = renderToString(createElement(exported.Pagination, props));
    // Deterministic markup: a second render of the same props is byte-identical.
    assert.equal(renderToString(createElement(exported.Pagination, props)), markup);
  } finally {
    console.warn = warn;
  }
  assert.deepEqual(warnings, []);
  // Every destination is in the server markup without JavaScript, and nothing relies on a handler.
  assert.equal(markup.includes('injected'), false);
  assert.equal(/onclick|javascript:/i.test(markup), false);
  const dom = new JSDOM(markup);
  try {
    const body = dom.window.document.body;
    assert.equal(body.children.length, 1);
    const nav = body.firstElementChild;
    assert.equal(nav.tagName, 'NAV');
    for (const name of ['eg-pagination', 'mt-6']) {
      assert.ok(nav.classList.contains(name), name);
    }
    assert.equal(nav.getAttribute('aria-label'), 'Editorial pages');
    assert.equal(nav.getAttribute('id'), 'packed-pagination');
    assert.equal(nav.getAttribute('lang'), 'en');
    for (const attribute of ['role', 'aria-labelledby', 'style', 'tabindex']) {
      assert.equal(nav.hasAttribute(attribute), false, attribute);
    }
    assert.equal(nav.children.length, 1);
    const list = nav.firstElementChild;
    assert.equal(list.tagName, 'UL');
    assert.equal(list.getAttribute('role'), 'list');
    const items = [...list.children];
    assert.deepEqual(
      items.map((item) => item.textContent),
      ['Previous', '1', '…', '5', '6', '7', '…', '12', 'Next']
    );
    assert.deepEqual(
      items.map((item) => item.hasAttribute('aria-hidden')),
      [false, false, true, false, false, false, true, false, false]
    );
    // Seven crawlable anchors in order, each with the consumer's own URL and the filter it carries.
    const anchors = [...list.querySelectorAll('a')];
    assert.deepEqual(
      anchors.map((anchor) => anchor.getAttribute('href')),
      [5, 1, 5, 6, 7, 12, 7].map(getHref)
    );
    assert.deepEqual(
      anchors.map((anchor) => anchor.getAttribute('rel')),
      ['prev', null, null, null, null, null, 'next']
    );
    assert.deepEqual(
      anchors.map((anchor) => anchor.getAttribute('aria-label')),
      [null, 'Page 1', 'Page 5', 'Page 6', 'Page 7', 'Page 12', null]
    );
    const current = [...list.querySelectorAll('[aria-current]')];
    assert.equal(current.length, 1);
    assert.equal(current[0].tagName, 'A');
    assert.equal(current[0].getAttribute('aria-current'), 'page');
    assert.equal(current[0].textContent, '6');
    assert.equal(list.querySelectorAll('svg[aria-hidden="true"]').length, 2);
    // No inline style or data-state on anything Pagination owns; the current page is told apart by the attribute.
    assert.equal(list.querySelectorAll('[style], [data-state]').length, 0);
    assert.equal(
      new Set([...list.querySelectorAll('a')].filter((a) => !a.hasAttribute('rel')).map((a) => a.className)).size,
      1
    );
  } finally {
    dom.window.close();
  }
  // A boundary keeps its slot as a hidden placeholder: no anchor, no href, nothing to tab to.
  const first = new JSDOM(renderToString(createElement(exported.Pagination, { ...props, value: 1 })));
  try {
    const item = first.window.document.querySelector('li');
    assert.equal(item.getAttribute('aria-hidden'), 'true');
    assert.equal(item.textContent, 'Previous');
    assert.equal(item.querySelector('a'), null);
    assert.equal(item.firstElementChild.tagName, 'SPAN');
    assert.equal(item.firstElementChild.hasAttribute('data-disabled'), true);
    assert.equal(first.window.document.querySelectorAll('a').length, 7);
  } finally {
    first.window.close();
  }
  // Invalid input renders nothing and warns once in development; a single page is a quiet no-op.
  for (const [override, message] of [
    [{ label: '   ' }, 'Pagination requires a non-empty label. Nothing was rendered.'],
    [{ value: Number.NaN }, 'Pagination requires a finite numeric value. Nothing was rendered.'],
    [{ pageCount: Number.POSITIVE_INFINITY }, 'Pagination requires a finite numeric pageCount. Nothing was rendered.'],
    [{ getHref: undefined }, 'Pagination requires a getHref function. Nothing was rendered.'],
    [
      { getHref: () => '' },
      'Pagination requires getHref to return a non-empty string for every rendered page. Nothing was rendered.'
    ]
  ]) {
    const emitted = [];
    console.warn = (text) => emitted.push(text);
    try {
      assert.equal(renderToStaticMarkup(createElement(exported.Pagination, { ...props, ...override })), '');
    } finally {
      console.warn = warn;
    }
    assert.deepEqual(emitted, [message]);
  }
  const quiet = [];
  console.warn = (text) => quiet.push(text);
  try {
    assert.equal(renderToStaticMarkup(createElement(exported.Pagination, { ...props, pageCount: 1 })), '');
  } finally {
    console.warn = warn;
  }
  assert.deepEqual(quiet, []);
});

test('StepMeter package SSR renders a named image of presentational steps and nothing for invalid input', async () => {
  const exported = await import(artifact('ui', ui.exports['.'].import));
  const { createElement } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const { JSDOM } = await import('jsdom');
  assert.equal(typeof exported.StepMeter, 'function');
  for (const name of ['stepMeterVariants', 'stepMeterStepVariants', 'useStepMeter']) {
    assert.equal(exported[name], undefined, `${name} must stay internal to StepMeter`);
  }
  for (const [value, steps, filled, total] of [
    [0, undefined, 0, 4],
    [3, undefined, 3, 4],
    [9, undefined, 4, 4],
    [2.9, 6, 2, 6],
    [4, 11, 4, 4],
    [1, 1, 1, 1],
    [10, 10, 10, 10]
  ]) {
    const dom = new JSDOM(renderToString(createElement(exported.StepMeter, { label: 'High progress', value, steps })));
    try {
      const image = dom.window.document.querySelector('span.eg-step-meter');
      assert.ok(image);
      assert.equal(image.getAttribute('role'), 'img');
      assert.equal(image.getAttribute('aria-label'), 'High progress');
      assert.equal(image.hasAttribute('data-state'), false);
      assert.equal(image.hasAttribute('tabindex'), false);
      const parts = [...image.children];
      assert.equal(parts.length, total);
      assert.deepEqual(
        parts.map((part) => part.getAttribute('data-state')),
        Array.from({ length: total }, (_, position) => (position < filled ? 'filled' : 'empty'))
      );
      for (const part of parts) {
        assert.equal(part.tagName, 'SPAN');
        assert.ok(part.classList.contains('eg-step-meter__step'));
        assert.equal(part.childNodes.length, 0);
        assert.equal(part.hasAttribute('role'), false);
        assert.equal(part.hasAttribute('style'), false);
      }
    } finally {
      dom.window.close();
    }
  }
  // An invalid label or value renders nothing; the development warning is silenced here, not asserted.
  const warn = console.warn;
  console.warn = () => undefined;
  try {
    assert.equal(renderToString(createElement(exported.StepMeter, { label: '  ', value: 1 })), '');
    assert.equal(renderToString(createElement(exported.StepMeter, { label: 'High progress', value: Number.NaN })), '');
  } finally {
    console.warn = warn;
  }
});

test('Embed ships every static recipe utility with its token declaration and no rule of its own (#574)', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const source = uiCvaSource('packages/ui/src/atoms/embed/types.ts');
  const classes = new Set();
  let recipes = 0;
  function collect(node) {
    const text = cvaClassText(node);
    if (text !== undefined) {
      text
        .split(/\s+/)
        .filter(Boolean)
        .forEach((name) => classes.add(name));
    } else {
      ts.forEachChild(node, collect);
    }
  }
  function visit(node) {
    if (isCvaCall(node)) {
      recipes += 1;
      node.arguments.forEach(collect);
    } else {
      ts.forEachChild(node, visit);
    }
  }
  visit(source);
  assert.equal(recipes, 4, 'Embed declares exactly four static recipes');
  assert.deepEqual(
    [...classes].filter((name) => name.startsWith('eg-')),
    ['eg-embed']
  );
  const escapeClass = (name) => '.' + name.replace(/[^\w-]/g, '\\$&');
  // The selector is escaped for CSS, then again for the regular expression that reads it.
  const ruleOf = (token) => {
    const selector = escapeClass(token).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const match = new RegExp(`${selector}\\s*\\{([^}]*)\\}`).exec(utilities);
    assert.ok(match, `Missing Embed utility ${token}`);
    return match[1];
  };
  // The Surface well recipe composed by the hook is shipped through the Surface recipe, not through Embed's own.
  const well = ['bg-surface-0', 'border-border-hairline', 'shadow-[var(--shadow-well)]', 'rounded-xl', 'p-0'];
  const own = [...classes].filter((name) => !name.startsWith('eg-'));
  assert.deepEqual(
    own,
    [
      'min-w-0',
      'overflow-hidden',
      'absolute',
      'inset-0',
      'grid',
      'place-items-center',
      'text-fg-muted',
      'relative',
      'block',
      'size-full',
      'border-0',
      'box-border',
      'p-6',
      'text-center',
      'font-sans',
      'text-body-default'
    ].filter((name, index, all) => all.indexOf(name) === index)
  );
  for (const token of [...own, ...well]) {
    assert.ok(ruleOf(token).length > 0, `Empty Embed utility ${token}`);
  }
  // The token declarations the spec's emission inventory names: clip, well, layers, frame and fallback.
  const rows = [
    ['min-w-0', /min-width:\s*var\(--space-0\)/],
    ['overflow-hidden', /overflow:\s*hidden/],
    ['bg-surface-0', /background-color:\s*var\(--color-surface-0[,)]/],
    ['border-border-hairline', /border-color:\s*var\(--color-border-hairline[,)]/],
    ['shadow-[var(--shadow-well)]', /--tw-shadow:\s*var\(--shadow-well\)/],
    ['rounded-xl', /border-radius:\s*var\(--radius-xl[,)]/],
    ['p-0', /padding:\s*var\(--space-0\)/],
    ['absolute', /position:\s*absolute/],
    ['inset-0', /inset:\s*var\(--space-0\)/],
    ['grid', /display:\s*grid/],
    ['place-items-center', /place-items:\s*center/],
    ['text-fg-muted', /color:\s*var\(--color-fg-muted[,)]/],
    ['relative', /position:\s*relative/],
    ['block', /display:\s*block/],
    ['size-full', /width:\s*100%/],
    ['size-full', /height:\s*100%/],
    ['border-0', /border-width:\s*0px/],
    ['box-border', /box-sizing:\s*border-box/],
    ['p-6', /padding:\s*var\(--space-6\)/],
    ['text-center', /text-align:\s*center/],
    ['font-sans', /font-family:\s*var\(--font-sans[,)]/],
    ['text-body-default', /font-size:\s*var\(--text-body-default[,)]/]
  ];
  for (const [token, declaration] of rows) {
    assert.match(ruleOf(token), declaration, token);
  }
  // The values those declarations resolve to are the ones the spec's arithmetic uses (all token-scaled by 0.8).
  const theme = readFileSync(resolve(root, 'packages/tokens/src/theme.css'), 'utf8');
  assert.match(theme, /--space-6:\s*19\.2px;/);
  assert.match(theme, /--radius-xl:\s*17\.6px;/);
  assert.match(theme, /--text-body-default:\s*12\.8px;/);
  // Nothing in Embed's recipes transitions, transforms or animates: the only motion is the Spinner's own.
  for (const name of classes) {
    assert.doesNotMatch(name, /^(?:transition|transform|duration|ease|animate|rotate|scale|translate|motion-)/, name);
    assert.doesNotMatch(name, /[#!]|\d+px|\[/, name);
  }
  // No stylesheet: nothing in the shipped CSS selects the marker, and the legacy bundle has no Embed rule.
  assert.doesNotMatch(css, /eg-embed/);
  assert.equal(existsSync(resolve(root, 'packages/ui/src/atoms/embed/embed.css')), false);
});

test('Embed package SSR reserves the box without a frame or a src and renders nothing without a name (#574)', async () => {
  const exported = await import(artifact('ui', ui.exports['.'].import));
  const { createElement } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const { JSDOM } = await import('jsdom');
  assert.equal(typeof exported.Embed, 'function');
  for (const name of [
    'useEmbed',
    'embedVariants',
    'embedLoadingVariants',
    'embedFrameVariants',
    'embedFallbackVariants'
  ]) {
    assert.equal(exported[name], undefined, `${name} must stay internal to Embed`);
  }
  const warn = console.warn;
  const warnings = [];
  console.warn = (message) => warnings.push(message);
  try {
    // Frame branch: loading, busy, a decorative Spinner, the reserved box and no frame or src at all.
    const html = renderToString(
      createElement(exported.Embed, { label: 'Keynote recording', src: 'https://video.example/embed/1', ratio: 4 / 3 })
    );
    assert.doesNotMatch(html, /<iframe|video\.example/);
    assert.equal(
      renderToString(
        createElement(exported.Embed, {
          label: 'Keynote recording',
          src: 'https://video.example/embed/1',
          ratio: 4 / 3
        })
      ),
      html
    );
    const dom = new JSDOM(html);
    try {
      const document = dom.window.document;
      const embed = document.querySelector('div.eg-embed');
      assert.ok(embed);
      assert.equal(document.body.children.length, 1);
      assert.equal(embed.getAttribute('data-state'), 'loading');
      assert.equal(embed.getAttribute('aria-busy'), 'true');
      for (const attribute of ['role', 'aria-label', 'tabindex', 'style', 'title']) {
        assert.equal(embed.hasAttribute(attribute), false, attribute);
      }
      const boxes = embed.querySelectorAll('[data-radix-aspect-ratio-wrapper]');
      assert.equal(boxes.length, 1);
      assert.equal(boxes[0].style.paddingBottom, '75%');
      const spinner = embed.querySelector('.eg-spinner');
      assert.equal(spinner?.getAttribute('aria-hidden'), 'true');
      assert.equal(embed.querySelector('[role], [aria-live], iframe, script'), null);
      // Material comes from the Surface well recipe, composed in the hook.
      for (const name of [
        'eg-surface',
        'bg-surface-0',
        'border-border-hairline',
        'rounded-xl',
        'p-0',
        'overflow-hidden'
      ]) {
        assert.ok(embed.classList.contains(name), name);
      }
      // The only inline styles are the two geometry styles Radix owns inside AspectRatio.
      for (const node of embed.querySelectorAll('[style]')) {
        assert.ok(node.hasAttribute('data-radix-aspect-ratio-wrapper') || node.classList.contains('eg-aspect-ratio'));
      }
    } finally {
      dom.window.close();
    }
    // Content branch: the children are rendered in the box, ready, inside a group named by the label.
    const content = new JSDOM(
      renderToString(
        createElement(exported.Embed, { label: 'Post by @egdev6', children: createElement('p', null, 'Post') })
      )
    );
    try {
      const embed = content.window.document.querySelector('div.eg-embed');
      assert.equal(embed?.getAttribute('data-state'), 'ready');
      assert.equal(embed?.getAttribute('role'), 'group');
      assert.equal(embed?.getAttribute('aria-label'), 'Post by @egdev6');
      assert.equal(embed?.hasAttribute('aria-busy'), false);
      assert.equal(embed?.querySelector('.eg-spinner, iframe'), null);
      assert.equal(embed?.querySelector('.eg-aspect-ratio > p')?.textContent, 'Post');
    } finally {
      content.window.close();
    }
    // Fallback state: no src, so no request; and a rejected scheme never reaches the markup.
    for (const src of [undefined, '   ', 'javascript:alert(1)', 'data:text/html,x']) {
      const markup = renderToString(
        createElement(exported.Embed, {
          label: 'Keynote recording',
          src,
          fallback: createElement('p', null, 'Unavailable')
        })
      );
      assert.doesNotMatch(markup, /<iframe|javascript:|data:text/);
      const fallback = new JSDOM(markup);
      try {
        const embed = fallback.window.document.querySelector('div.eg-embed');
        assert.equal(embed?.getAttribute('data-state'), 'fallback');
        assert.equal(embed?.getAttribute('role'), 'group');
        assert.equal(embed?.getAttribute('aria-label'), 'Keynote recording');
        assert.equal(embed?.hasAttribute('aria-busy'), false);
        assert.equal(embed?.querySelector('.eg-aspect-ratio > div > p')?.textContent, 'Unavailable');
        // The only part with padding is sized border-box in the markup itself, so a host without a preflight cannot overflow.
        const layer = embed?.querySelector('.eg-aspect-ratio > div');
        for (const name of ['box-border', 'grid', 'size-full', 'place-items-center', 'p-6']) {
          assert.ok(layer?.classList.contains(name), `Missing fallback layer class ${name}`);
        }
      } finally {
        fallback.window.close();
      }
    }
    // An unnamed frame is never rendered, and an unusable ratio silently falls back to 16:9.
    assert.equal(
      renderToString(createElement(exported.Embed, { label: '  ', src: 'https://video.example/embed/1' })),
      ''
    );
    assert.equal(renderToString(createElement(exported.Embed, { src: 'https://video.example/embed/1' })), '');
    const square = new JSDOM(
      renderToString(createElement(exported.Embed, { label: 'Keynote recording', src: '/embed/1', ratio: 0 }))
    );
    try {
      assert.equal(
        square.window.document.querySelector('[data-radix-aspect-ratio-wrapper]')?.style.paddingBottom,
        `${100 / (16 / 9)}%`
      );
    } finally {
      square.window.close();
    }
  } finally {
    console.warn = warn;
  }
  assert.ok(warnings.includes('Embed requires a non-empty label. Nothing was rendered.'));
  assert.ok(warnings.includes('Embed ignored a src that is not an http(s) URL. The fallback state was rendered.'));
});

test('NotesBoard ships every scanned utility and bounded responsive resets', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const source = uiCvaSource('packages/ui/src/organisms/notes-board/types.ts');
  const classes = new Set();
  function collect(node) {
    const text = cvaClassText(node);
    if (ts.isPropertyAssignment(node) && node.name.getText(source) === 'defaultVariants') {
      return;
    }
    if (text !== undefined) {
      text
        .split(/\s+/)
        .filter(Boolean)
        .forEach((name) => classes.add(name));
    } else {
      ts.forEachChild(node, collect);
    }
  }
  function visit(node) {
    if (isCvaCall(node)) {
      node.arguments.forEach(collect);
    } else {
      ts.forEachChild(node, visit);
    }
  }
  visit(source);
  assert.ok(classes.size > 15);
  for (const name of classes) {
    if (!name.startsWith('eg-')) {
      assert.ok(utilities.includes('.' + name.replace(/[^\w-]/g, '\\$&')), `Missing NotesBoard utility ${name}`);
    }
  }
  const narrow = cssBlock(utilities, /@media\s*\(\s*width\s*<=\s*1080px\s*\)\s*\{/);
  for (const name of [
    '[@media(width<=1080px)]:grid-cols-1',
    '[@media(width<=1080px)]:gap-8',
    '[@media(width<=1080px)]:static',
    '[@media(width<=1080px)]:self-auto'
  ]) {
    assert.ok(narrow.includes('.' + name.replace(/[^\w-]/g, '\\$&')), `Missing bounded reset ${name}`);
  }
  assert.match(utilities, /top:\s*calc\(var\(--nav-height\)\s*\+\s*var\(--space-10\)\)/);
  assert.doesNotMatch(utilities, /\.eg-notes(?:__[\w-]+)?\s*\{/);
  assert.match(cssBlock(css, /@layer components\s*\{/), /\.eg-notes/);
});

test('NotesBoard package SSR keeps static topics and ordered dated links', async () => {
  const exported = await import(artifact('ui', ui.exports['.'].import));
  const { createElement: h } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const { JSDOM } = await import('jsdom');
  const html = renderToString(
    h(exported.NotesBoard, {
      sticky: true,
      children: [
        h(exported.NotesBoardSide, {
          key: 'side',
          children: h(
            'ul',
            { 'aria-label': 'Topics' },
            h('li', null, h(exported.Chip, { mode: 'static', children: 'Design' }))
          )
        }),
        h(exported.NotesBoardList, {
          key: 'list',
          children: h(
            'li',
            null,
            h(exported.ListItem, {
              variant: 'editorial',
              size: 'sm',
              asChild: true,
              children: h(
                'a',
                { href: '#note' },
                h(exported.ListItemLeading, null, h('time', { dateTime: '2026-09-12' }, '12 Sep')),
                h(exported.ListItemBody, null, h(exported.ListItemTitle, null, 'Note')),
                h(exported.ListItemTrailing, null, h('span', { 'aria-hidden': true }, '→'))
              )
            })
          )
        })
      ]
    })
  );
  const dom = new JSDOM(html);
  try {
    const board = dom.window.document.querySelector('.eg-notes');
    assert.deepEqual(
      [...board.children].map((node) => node.tagName),
      ['DIV', 'OL']
    );
    const topic = board.querySelector('ul[aria-label="Topics"] li');
    assert.equal(topic.querySelector('button,a,[tabindex],[aria-pressed]'), null);
    const link = board.querySelector('ol > li > a[href="#note"]');
    assert.ok(link);
    assert.equal(link.querySelector('time').getAttribute('datetime'), '2026-09-12');
    assert.equal(link.querySelector('[aria-hidden="true"]').textContent, '→');
    assert.equal(board.querySelector('a a'), null);
    for (const name of ['useNotesBoard', 'notesBoardVariants', 'notesBoardSideVariants', 'notesBoardListVariants']) {
      assert.equal(exported[name], undefined);
    }
  } finally {
    dom.window.close();
  }
});

test('BlogGrid ships every recipe utility with bounded responsive resets and legacy CSS', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const source = uiCvaSource('packages/ui/src/organisms/blog-grid/types.ts');
  const classes = new Set();
  function visit(node) {
    if (isCvaCall(node)) {
      for (const value of cvaClassValues(node)) {
        for (const name of staticCvaTokens(value)) {
          classes.add(name);
        }
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  assert.ok(classes.size > 20);
  for (const name of classes) {
    if (!name.startsWith('eg-')) {
      assert.ok(utilities.includes('.' + name.replace(/[^\w-]/g, '\\$&')), `Missing BlogGrid utility ${name}`);
    }
  }
  const responsive = cssBlock(utilities, /@media\s*\(\s*width\s*<=\s*1080px\s*\)\s*\{/);
  for (const name of ['grid-cols-1', 'grid-rows-none', 'col-auto', 'row-auto', 'h-auto', 'flex-none', '[&>a]:h-auto']) {
    const full = `[@media(width<=1080px)]:${name}`;
    assert.ok(
      responsive.includes('.' + full.replace(/[^\w-]/g, '\\$&')),
      `Missing responsive BlogGrid utility ${full}`
    );
  }
  assert.match(utilities, /grid-template-columns:\s*minmax\(0,\s*7fr\)\s+minmax\(0,\s*5fr\)/);
  assert.doesNotMatch(utilities, /\.eg-blog-grid(?:__[\w-]+)?\s*\{/);
  assert.match(cssBlock(css, /@layer components\s*\{/), /\.eg-blog-grid/);
});

test('LabStage ships recipe utilities and bounded responsive declarations', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const source = uiCvaSource('packages/ui/src/organisms/lab-stage/types.ts');
  const classes = new Set();
  function collect(node) {
    const text = cvaClassText(node);
    if (ts.isPropertyAssignment(node) && node.name.getText(source) === 'defaultVariants') {
      return;
    }
    if (text !== undefined) {
      text
        .split(/\s+/)
        .filter(Boolean)
        .forEach((name) => classes.add(name));
    } else {
      ts.forEachChild(node, collect);
    }
  }
  function visit(node) {
    if (isCvaCall(node)) {
      node.arguments.forEach(collect);
    } else {
      ts.forEachChild(node, visit);
    }
  }
  visit(source);
  assert.ok(classes.size > 20);
  const compact = cssBlock(utilities, /@media\s*\(\s*width\s*<=\s*860px\s*\)\s*\{/);
  for (const name of classes) {
    if (name.startsWith('eg-')) {
      continue;
    }
    const selector = '.' + name.replace(/[^\w-]/g, '\\$&');
    assert.ok(utilities.includes(selector), `Missing LabStage utility ${name}`);
    if (name.startsWith('[@media(width<=860px)]:')) {
      assert.ok(compact.includes(selector), `Missing bounded ${name}`);
    }
  }
  assert.match(utilities, /grid-template-columns:\s*minmax\(0,\s*1\.1fr\)\s+minmax\(0,\s*1fr\)/);
  assert.match(utilities, /width:\s*min\(100%,\s*72vh\)/);
  assert.match(compact, /width:\s*min\(100%,\s*36svh,\s*(?:calc\()?var\(--space-24(?:,\s*[^)]*)?\)\s*\*\s*4\)?\)/);
  assert.doesNotMatch(utilities, /\.eg-lab\s*\{/);
  assert.match(cssBlock(css, /@layer components\s*\{/), /\.eg-lab\s*\{[^}]*height:\s*230vh/);
  assert.ok(utilities.includes('.h-auto'));
});

test('LabStage package SSR retains its own responsive classes, experiment content and omits empty slots', async () => {
  const { LabStage } = await import(artifact('ui', ui.exports['.'].import));
  const { createElement: h } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const { JSDOM } = await import('jsdom');
  for (const hasMedia of [true, false]) {
    const dom = new JSDOM(
      renderToString(
        h(LabStage, {
          title: 'Build ',
          accent: 'together',
          level: 2,
          id: 'lab-title',
          lede: 'Try ideas.',
          children: hasMedia ? h('article', null, h('a', { href: '#experiment' }, 'Experiment')) : null,
          media: hasMedia ? h('span', null, 'Decorative') : null
        })
      )
    );
    try {
      const root = dom.window.document.querySelector('.eg-lab');
      assert.ok(root);
      // h-auto is shared by other components: prove LabStage's own root carries the legacy 230vh reset.
      assert.ok(root.classList.contains('h-auto'));
      const grid = root.firstElementChild;
      assert.equal(root.querySelector('h2')?.id, 'lab-title');
      assert.equal(root.querySelector('h2')?.textContent, 'Build together');
      assert.ok(grid.firstElementChild.contains(root.querySelector('h2')));
      if (hasMedia) {
        const copy = grid.firstElementChild;
        const lede = copy.querySelector('p');
        const article = copy.querySelector('article');
        assert.ok(lede && article);
        assert.ok(lede.compareDocumentPosition(article) & dom.window.Node.DOCUMENT_POSITION_FOLLOWING);
        assert.equal(article.querySelector('a')?.getAttribute('href'), '#experiment');
        const media = grid.lastElementChild;
        assert.equal(media.getAttribute('aria-hidden'), 'true');
        assert.equal(media.textContent, 'Decorative');
        for (const name of [
          'grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]',
          '[@media(width<=860px)]:grid-cols-1',
          '[@media(width<=860px)]:gap-2'
        ]) {
          assert.ok(grid.classList.contains(name));
        }
        for (const name of [
          'w-[min(100%,72vh)]',
          '[@media(width<=860px)]:order-first',
          '[@media(width<=860px)]:w-[min(100%,36svh,calc(var(--space-24)*4))]'
        ]) {
          assert.ok(media.classList.contains(name));
        }
      } else {
        assert.equal(grid.children.length, 1);
        assert.equal(root.querySelector('article'), null);
        assert.ok(grid.classList.contains('grid-cols-1'));
        assert.equal(grid.classList.contains('grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]'), false);
      }
    } finally {
      dom.window.close();
    }
  }
});

test('ChapterBreak ships recipe utilities and bounded responsive declarations', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const source = uiCvaSource('packages/ui/src/organisms/chapter-break/types.ts');
  const classes = new Set();
  function collect(node) {
    const text = cvaClassText(node);
    if (ts.isPropertyAssignment(node) && node.name.getText(source) === 'defaultVariants') {
      return;
    }
    if (text !== undefined) {
      text
        .split(/\s+/)
        .filter(Boolean)
        .forEach((name) => classes.add(name));
    } else {
      ts.forEachChild(node, collect);
    }
  }
  function visit(node) {
    if (isCvaCall(node)) {
      node.arguments.forEach(collect);
    } else {
      ts.forEachChild(node, visit);
    }
  }
  visit(source);
  assert.ok(classes.size > 20);
  const compact = cssBlock(utilities, /@media\s*\(\s*width\s*<=\s*860px\s*\)\s*\{/);
  for (const name of classes) {
    if (name.startsWith('eg-')) {
      continue;
    }
    const selector = '.' + name.replace(/[^\w-]/g, '\\$&');
    assert.ok(utilities.includes(selector), `Missing ChapterBreak utility ${name}`);
    if (name.startsWith('[@media(width<=860px)]:')) {
      assert.ok(compact.includes(selector), `Missing bounded ${name}`);
    }
  }
  assert.match(utilities, /grid-template-columns:\s*minmax\(0,\s*1\.25fr\)\s+minmax\(0,\s*1fr\)/);
  assert.match(utilities, /width:\s*min\(100%,\s*58vh\)/);
  assert.match(compact, /width:\s*min\(100%,\s*34svh,\s*(?:calc\()?var\(--space-24(?:,\s*[^)]*)?\)\s*\*\s*4\)?\)/);
  assert.doesNotMatch(utilities, /\.eg-chapter-break\s*\{/);
});

test('ChapterBreak package SSR retains its own responsive classes and omits empty media', async () => {
  const { ChapterBreak } = await import(artifact('ui', ui.exports['.'].import));
  const { createElement: h } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const { JSDOM } = await import('jsdom');
  for (const hasMedia of [true, false]) {
    const dom = new JSDOM(
      renderToString(
        h(ChapterBreak, {
          title: 'Build ',
          accent: 'together',
          level: 2,
          id: 'chapter-title',
          media: hasMedia ? h('span', null, 'Decorative') : null
        })
      )
    );
    try {
      const root = dom.window.document.querySelector('.eg-chapter-break');
      assert.ok(root);
      const grid = root.firstElementChild;
      assert.equal(root.querySelector('h2')?.id, 'chapter-title');
      assert.equal(root.querySelector('h2')?.textContent, 'Build together');
      assert.ok(grid.firstElementChild.contains(root.querySelector('h2')));
      if (hasMedia) {
        const media = grid.lastElementChild;
        assert.equal(media.getAttribute('aria-hidden'), 'true');
        assert.equal(media.textContent, 'Decorative');
        for (const name of [
          'grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]',
          '[@media(width<=860px)]:grid-cols-1',
          '[@media(width<=860px)]:gap-2'
        ]) {
          assert.ok(grid.classList.contains(name));
        }
        for (const name of [
          'w-[min(100%,58vh)]',
          '[@media(width<=860px)]:order-first',
          '[@media(width<=860px)]:w-[min(100%,34svh,calc(var(--space-24)*4))]'
        ]) {
          assert.ok(media.classList.contains(name));
        }
      } else {
        assert.equal(grid.children.length, 1);
        assert.ok(grid.classList.contains('grid-cols-1'));
        assert.equal(grid.classList.contains('grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]'), false);
      }
    } finally {
      dom.window.close();
    }
  }
});

test('Closing ships every recipe utility and bounded responsive declarations', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const source = uiCvaSource('packages/ui/src/organisms/closing/types.ts');
  const classes = new Set();
  function visit(node) {
    if (isCvaCall(node)) {
      for (const value of cvaClassValues(node)) {
        for (const name of staticCvaTokens(value)) {
          classes.add(name);
        }
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  assert.ok(classes.size > 20);
  const compact = cssBlock(utilities, /@media\s*\(\s*width\s*<=\s*860px\s*\)\s*\{/);
  for (const name of classes) {
    if (name.startsWith('eg-')) {
      continue;
    }
    const selector = '.' + name.replace(/[^\w-]/g, '\\$&');
    assert.ok(utilities.includes(selector), `Missing Closing utility ${name}`);
    if (name.startsWith('[@media(width<=860px)]:')) {
      assert.ok(compact.includes(selector), `Missing bounded ${name}`);
    }
  }
  assert.match(utilities, /grid-template-columns:\s*minmax\(0,\s*1\.25fr\)\s+minmax\(0,\s*1fr\)/);
  assert.match(utilities, /width:\s*min\(100%,\s*62vh\)/);
  assert.match(compact, /width:\s*min\(100%,\s*34svh,\s*(?:calc\()?var\(--space-24(?:,\s*[^)]*)?\)\s*\*\s*4\)?\)/);
  assert.doesNotMatch(utilities, /\.eg-closing\s*\{/);
  assert.match(cssBlock(css, /@layer components\s*\{/), /\.eg-closing/);
});

test('Closing package SSR retains its own responsive classes, heading, media and CTA order', async () => {
  const exported = await import(artifact('ui', ui.exports['.'].import));
  const { createElement: h } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const { JSDOM } = await import('jsdom');
  const dom = new JSDOM(
    renderToString(
      h(exported.Closing, {
        title: 'Build ',
        level: 2,
        id: 'closing-title',
        accent: 'together',
        media: h('span', null, 'Decorative'),
        children: [h('a', { key: 'a', href: '#one' }, 'One'), h('a', { key: 'b', href: '#two' }, 'Two')]
      })
    )
  );
  try {
    const root = dom.window.document.querySelector('.eg-closing');
    assert.ok(root);
    const grid = root.firstElementChild;
    const media = grid.lastElementChild;
    assert.equal(root.querySelector('h2')?.id, 'closing-title');
    assert.equal(root.querySelector('h2')?.textContent, 'Build together');
    assert.equal(media.getAttribute('aria-hidden'), 'true');
    assert.equal(media.textContent, 'Decorative');
    for (const name of ['[@media(width<=860px)]:grid-cols-1', '[@media(width<=860px)]:gap-2']) {
      assert.ok(grid.classList.contains(name));
    }
    for (const name of [
      '[@media(width<=860px)]:order-first',
      '[@media(width<=860px)]:w-[min(100%,34svh,calc(var(--space-24)*4))]'
    ]) {
      assert.ok(media.classList.contains(name));
    }
    assert.deepEqual(
      [...root.querySelectorAll('a')].map((a) => a.getAttribute('href')),
      ['#one', '#two']
    );
    assert.ok(grid.firstElementChild.contains(root.querySelector('h2')));
  } finally {
    dom.window.close();
  }
});

test('Hero ships every recipe utility in its bounded responsive blocks', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const source = uiCvaSource('packages/ui/src/organisms/hero/types.ts');
  const classes = new Set();
  function collect(node) {
    const text = cvaClassText(node);
    if (text !== undefined) {
      for (const name of text.split(/\s+/).filter(Boolean)) {
        classes.add(name);
      }
    }
    ts.forEachChild(node, collect);
  }
  function visit(node) {
    if (isCvaCall(node)) {
      for (const argument of node.arguments) {
        collect(argument);
      }
    } else {
      ts.forEachChild(node, visit);
    }
  }
  visit(source);
  assert.ok(classes.size > 30);
  const narrow = cssBlock(utilities, /@media\s*\(\s*width\s*<=\s*860px\s*\)\s*\{/);
  const wide = cssBlock(utilities, /@media\s*\(\s*width\s*>=\s*961px\s*\)\s*\{/);
  for (const name of classes) {
    if (name.startsWith('eg-')) {
      continue;
    }
    const selector = '.' + name.replace(/[^\w-]/g, '\\$&');
    assert.ok(utilities.includes(selector), `Missing Hero utility ${name}`);
    if (name.startsWith('[@media(width<=860px)]:')) {
      assert.ok(narrow.includes(selector), `Missing bounded ${name}`);
    }
    if (name.startsWith('[@media(width>=961px)]:')) {
      assert.ok(wide.includes(selector), `Missing bounded ${name}`);
    }
  }
  assert.doesNotMatch(utilities, /\.eg-hero\s*\{/);
  assert.match(cssBlock(css, /@layer components\s*\{/), /\.eg-hero/);
});

test('Hero package SSR keeps responsive classes on its own elements and omits empty slots', async () => {
  const { Hero } = await import(artifact('ui', ui.exports['.'].import));
  const { createElement: h } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const { JSDOM } = await import('jsdom');
  const dom = new JSDOM(
    renderToString(
      h(Hero, {
        title: 'Build ',
        accent: 'together',
        level: 2,
        id: 'intro',
        eyebrow: 'Hello',
        lede: 'Intro',
        media: h('span', null, 'Artwork'),
        social: h('span', null, 'Profiles'),
        children: h('button', null, 'Go')
      })
    )
  );
  try {
    const root = dom.window.document.querySelector('.eg-hero');
    const copy = root.children[0];
    const media = root.children[1];
    const slot = media.firstElementChild;
    assert.equal(root.querySelector('h2#intro')?.textContent, 'Build together');
    assert.equal(slot.getAttribute('aria-hidden'), 'true');
    for (const name of ['[@media(width<=860px)]:grid-cols-1', '[@media(width<=860px)]:gap-4']) {
      assert.ok(root.classList.contains(name));
    }
    assert.ok(copy.children[0].classList.contains('[@media(width>=961px)]:mb-3'));
    assert.ok(copy.children[1].classList.contains('[@media(width>=961px)]:mb-5'));
    for (const name of ['[@media(width>=961px)]:mt-7', '[@media(width>=961px)]:mb-8']) {
      assert.ok(copy.children[3].classList.contains(name));
    }
    assert.ok(media.classList.contains('[@media(width<=860px)]:order-first'));
    for (const name of [
      '[@media(width<=860px)]:max-w-[min(34svh,calc(var(--space-24)*4))]',
      '[@media(width>=961px)]:max-w-[min(56svh,calc(var(--space-24)*7))]'
    ]) {
      assert.ok(slot.classList.contains(name));
    }
  } finally {
    dom.window.close();
  }
  const empty = new JSDOM(renderToString(h(Hero, { title: 'Plain', level: 3 })));
  try {
    const root = empty.window.document.querySelector('.eg-hero');
    assert.equal(root.children.length, 1);
    assert.equal(root.firstElementChild.children.length, 1);
    assert.equal(root.querySelector('h3')?.textContent, 'Plain');
    assert.equal(root.querySelector('[aria-hidden]'), null);
  } finally {
    empty.window.close();
  }
});

test('Scene titleVariant renders in the package SSR of all four scenes (#560, #737)', async () => {
  const exported = await import(artifact('ui', ui.exports['.'].import));
  const { createElement: h } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const { JSDOM } = await import('jsdom');
  const glow = '[text-shadow:var(--text-shadow-title-hero)]';
  const scenes = [
    ['Closing', 'eg-closing', { children: h('a', { href: '#one' }, 'One') }],
    ['Hero', 'eg-hero', {}],
    ['ChapterBreak', 'eg-chapter-break', {}],
    ['LabStage', 'eg-lab', { children: h('article', null, 'Experiment') }]
  ];
  for (const [name, marker, extra] of scenes) {
    const html = (props) =>
      renderToString(
        h(exported[name], {
          title: 'Build ',
          accent: 'together',
          level: 2,
          id: 'scene-title',
          media: h('span', null, 'Decorative'),
          ...extra,
          ...props
        })
      );
    const parse = (markup) => {
      const dom = new JSDOM(markup);
      const doc = dom.window.document;
      const root = doc.querySelector(`.${marker}`);
      assert.ok(root, `${name} root`);
      const heading = root.querySelector('h2#scene-title');
      assert.ok(heading, `${name} heading`);
      const accent = heading.querySelector('.eg-heading__accent');
      assert.ok(accent, `${name} accent`);
      const result = {
        rootAttributes: root.getAttributeNames(),
        headingClasses: [...heading.classList],
        accentClasses: [...accent.classList],
        hasPulsoShowCap: heading.parentElement.classList.contains(pulsoShowCap),
        text: heading.textContent
      };
      dom.window.close();
      return result;
    };
    const base = html({});
    // The default is the hero recipe with its glow, byte for byte with and without the explicit value.
    assert.equal(html({ titleVariant: 'hero' }), base, `${name} explicit hero`);
    const hero = parse(base);
    assert.equal(hero.text, 'Build together');
    assert.ok(hero.headingClasses.includes('text-title-hero'), `${name} hero recipe`);
    assert.ok(!hero.headingClasses.includes('text-title-show'), `${name} hero is not show`);
    assert.ok(hero.accentClasses.includes(glow), `${name} hero glow`);
    assert.ok(!base.includes(htmlClass(pulsoShowCap)), `${name} hero has no cap`);
    // show swaps the recipe and drops the glow. Hero and Closing also add the scoped wrapper utility.
    const showHtml = html({ titleVariant: 'show' });
    const show = parse(showHtml);
    const capped = name === 'Hero' || name === 'Closing';
    assert.equal(show.hasPulsoShowCap, capped, `${name} show cap on the direct heading wrapper`);
    assert.equal(show.text, 'Build together');
    assert.ok(show.headingClasses.includes('text-title-show'), `${name} show recipe`);
    assert.ok(!show.headingClasses.includes('text-title-hero'), `${name} show is not hero`);
    for (const required of ['block', 'text-fg-brand-default', '[text-shadow:none]']) {
      assert.ok(show.accentClasses.includes(required), `${name} show accent ${required}`);
    }
    assert.ok(!show.accentClasses.includes(glow), `${name} show has no glow`);
    assert.deepEqual(show.rootAttributes, ['class'], `${name} show root attributes`);
    assert.doesNotMatch(showHtml, /title-?variant/i, `${name} the prop never reaches the markup`);
    const expected = base.replace('text-title-hero', 'text-title-show').replace(glow, '[text-shadow:none]');
    assert.equal(
      capped ? showHtml.replace(` ${htmlClass(pulsoShowCap)}`, '') : showHtml,
      expected,
      `${name} remaining markup is unchanged`
    );
    // Any other runtime value resolves to hero and never reaches the DOM.
    for (const value of ['display', 'section', 'inverse', 'compact', 'SHOW', '', null, 42]) {
      assert.equal(html({ titleVariant: value }), base, `${name} ${JSON.stringify(value)}`);
    }
  }
});

test('SectionNav ships every recipe utility in the bounded compact block', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const source = uiCvaSource('packages/ui/src/organisms/section-nav/types.ts');
  const classes = new Set();
  function collect(node) {
    const text = cvaClassText(node);
    if (text !== undefined) {
      for (const name of text.split(/\s+/).filter(Boolean)) {
        classes.add(name);
      }
    } else {
      ts.forEachChild(node, collect);
    }
  }
  function visit(node) {
    if (isCvaCall(node)) {
      node.arguments.forEach(collect);
    }
    if (ts.isVariableDeclaration(node) && ['pulsoDockTarget', 'pulsoDockText'].includes(node.name.getText(source))) {
      assert.ok(node.initializer);
      collect(node.initializer);
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  const scope = '[:root[data-eg-register=pulso]_&]:';
  for (const name of [
    `${scope}rotate-180`,
    `${scope}motion-safe:starting:opacity-0`,
    `${scope}text-[length:var(--text-pulso-dock-number)]`,
    `${scope}text-[length:var(--text-pulso-dock-name)]`,
    // #698 S6, L4: the open list shows the number (no Pulso sr-only) and fine pointers read the 41px row.
    `${scope}pointer-fine:min-h-(--size-pulso-dock-row-min)`,
    '[:root[data-eg-register=pulso]_.eg-section-nav_&]:border-alpha-red-22',
    '[:root[data-eg-register=pulso]_&.eg-popover]:border-alpha-red-22'
  ]) {
    assert.ok(classes.has(name), name);
  }
  const compact = /@media\s*\(\s*width\s*<=\s*520px\s*\)/;
  for (const name of classes) {
    if (name.startsWith('eg-')) {
      continue;
    }
    const selector = '.' + name.replace(/[^\w-]/g, '\\$&');
    assert.ok(utilities.includes(selector), `Missing SectionNav utility ${name}`);
    if (name.startsWith('[@media(width<=520px)]:')) {
      assert.ok(
        enclosingBlocks(utilities, utilities.indexOf(selector)).some((header) => compact.test(header)),
        name
      );
    }
  }
  assert.match(utilities, /right:\s*calc\(var\(--space-6\)\s*\+\s*env\(safe-area-inset-right,\s*0px\)\)/);
  assert.match(utilities, /bottom:\s*calc\(var\(--space-6\)\s*\+\s*env\(safe-area-inset-bottom,\s*0px\)\)/);
  assert.doesNotMatch(utilities, /\.eg-section-nav\s*\{/);
  assert.match(cssBlock(css, /@layer components\s*\{/), /\.eg-section-nav/);
});

test('SectionNav ships the declarations of its number and label utilities', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const rule = (selector) =>
    cssBlock(utilities, new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\{`));
  for (const [selector, declaration] of [
    ['.font-display', /font-family:\s*var\(--font-display[,)]/],
    [
      '.text-meta',
      /font-size:\s*var\(--text-meta[,)][\s\S]*line-height:[^;]*--text-meta--line-height[\s\S]*letter-spacing:[^;]*--text-meta--letter-spacing[\s\S]*font-weight:[^;]*--text-meta--font-weight/
    ],
    ['.tabular-nums', /font-variant-numeric:[^;]*--tw-numeric-spacing/],
    ['.text-fg-brand-raised', /color:\s*var\(--color-fg-brand-raised[,)]/],
    ['.uppercase', /text-transform:\s*uppercase\s*;/]
  ]) {
    assert.match(rule(selector), declaration, selector);
  }
});

test('SectionNav package SSR keeps one named landmark and compact classes on its own elements', async () => {
  const exported = await import(artifact('ui', ui.exports['.'].import));
  assert.deepEqual(
    Object.keys(exported).filter((name) => /sectionnav/i.test(name)),
    ['SectionNav']
  );
  const { createElement: h } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const { JSDOM } = await import('jsdom');
  const dom = new JSDOM(
    renderToString(
      h(exported.SectionNav, {
        label: 'Sections',
        disclosureLabel: 'Open index',
        nextLabel: 'Next section',
        activeId: 'one',
        value: 50,
        items: [
          { id: 'one', label: 'One', href: '#one' },
          { id: 'two', label: 'Two', href: '#two' }
        ]
      })
    )
  );
  try {
    const doc = dom.window.document;
    assert.equal(doc.querySelectorAll('nav,[role="navigation"]').length, 1);
    const nav = doc.querySelector('nav[aria-label="Sections"]');
    assert.ok(nav);
    for (const name of [
      'right-[calc(var(--space-6)+env(safe-area-inset-right,0px))]',
      'bottom-[calc(var(--space-6)+env(safe-area-inset-bottom,0px))]'
    ]) {
      assert.ok(nav.classList.contains(name));
    }
    const trigger = nav.querySelector('button[aria-label="Open index"]');
    const next = nav.querySelector('a[aria-label="Next section"]');
    assert.equal(trigger?.getAttribute('aria-expanded'), 'false');
    assert.equal(next?.getAttribute('href'), '#two');
    for (const node of [trigger, next]) {
      for (const name of ['[@media(width<=520px)]:min-w-14', '[@media(width<=520px)]:min-h-14']) {
        assert.ok(node.classList.contains(name));
      }
    }
    for (const name of ['[@media(width<=520px)]:h-14', '[@media(width<=520px)]:px-3']) {
      assert.ok(trigger.parentElement.classList.contains(name));
    }
    // The accessible spacing remains literal; the Pulso rule is only decorative.
    const [number, separator, label] = [...trigger.children].filter((node) => node.tagName === 'SPAN');
    assert.equal(number?.textContent, '01');
    assert.equal(separator?.getAttribute('aria-hidden'), 'true');
    assert.equal(label?.textContent, 'One');
    for (const name of ['font-display', 'text-meta', 'tabular-nums', 'text-fg-brand-raised']) {
      assert.ok(number.classList.contains(name), `SectionNav number must carry ${name}`);
    }
    for (const name of ['font-display', 'text-meta', 'uppercase']) {
      assert.ok(label.classList.contains(name), `SectionNav label must carry ${name}`);
    }
    assert.equal(number.nextSibling?.nodeType, 3, 'a text node separates the number from the label');
    assert.equal(trigger.textContent, '01 One');
    assert.equal(doc.querySelector('[role="dialog"]'), null);
  } finally {
    dom.window.close();
  }
});

test('LiveBand ships every recipe utility in its bounded responsive blocks', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const source = uiCvaSource('packages/ui/src/organisms/live-band/types.ts');
  const classes = new Set();
  function visit(node) {
    if (isCvaCall(node)) {
      for (const value of cvaClassValues(node)) {
        for (const name of staticCvaTokens(value)) {
          classes.add(name);
        }
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  assert.ok(classes.size > 10);
  assertIncludesForcedColorsFocusRing(classes);
  for (const name of classes) {
    if (!name.startsWith('eg-')) {
      assert.ok(utilities.includes('.' + name.replace(/[^\w-]/g, '\\$&')), `Missing LiveBand utility ${name}`);
    }
  }
  for (const width of [860, 1080]) {
    const media = cssBlock(utilities, new RegExp(`@media\\s*\\(\\s*width\\s*<=\\s*${width}px\\s*\\)\\s*\\{`));
    const name = `[@media(width<=${width}px)]:grid-cols-1`;
    assert.ok(media.includes('.' + name.replace(/[^\w-]/g, '\\$&')), `Missing bounded ${name}`);
  }
  for (const track of ['1.1', '1.15']) {
    assert.match(
      utilities,
      new RegExp(`grid-template-columns:\\s*minmax\\(0,\\s*${track.replace('.', '\\.')}fr\\)\\s+minmax\\(0,\\s*1fr\\)`)
    );
  }
  assert.doesNotMatch(utilities, /\.eg-live-band\s*\{/);
  assert.match(cssBlock(css, /@layer components\s*\{/), /\.eg-live-band/);
  assert.match(utilities, /grid-template-rows:\s*auto\s+clamp\(0px,\s*calc\(28\.125cqi\s*-\s*var\(--space-7\)\)/);
  assert.match(cssBlock(utilities, /\.bg-surface-2\s*\{/), /background-color:\s*var\(--color-surface-2\b/);
  assert.match(cssBlock(utilities, /\.object-cover\s*\{/), /object-fit:\s*cover/);
});

test('LiveBand package SSR preserves archive order with children-only and managed recording links', async () => {
  const exported = await import(artifact('ui', ui.exports['.'].import));
  const { createElement: h } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const { JSDOM } = await import('jsdom');
  for (const [empty, managed] of [
    [false, false],
    [true, false],
    [false, true]
  ]) {
    const row = h(exported.LiveBandRow, {
      children: h(exported.ListItem, {
        variant: 'editorial-divided',
        asChild: true,
        children: h('a', { href: '#row' }, 'Row')
      })
    });
    const list = h(exported.LiveBandList, {
      key: 'list',
      children: [
        h('h2', { key: 'head' }, 'Past'),
        h(exported.LiveBandRows, { key: 'rows', children: empty ? [] : row }),
        h('a', { key: 'archive', href: '#archive' }, 'Archive')
      ]
    });
    const html = renderToString(
      h(
        'main',
        null,
        h(exported.LiveBandField, { children: [h('p', { key: 'text' }, 'Text'), h('div', { key: 'photo' }, 'Photo')] }),
        h(exported.LiveBandStreams, {
          children: [
            h(exported.LiveBandVod, {
              key: 'vod',
              href: '#vod',
              ...(managed && { thumbnail: { src: '/cover.png', alt: 'Workbench' }, durationText: ' 30 minutes ' }),
              children: managed
                ? h('strong', null, 'Recording')
                : [h('span', { key: 'play', 'aria-hidden': true }, '▶'), 'Recording']
            }),
            list
          ]
        })
      )
    );
    const dom = new JSDOM(html);
    try {
      const doc = dom.window.document;
      assert.deepEqual(
        [...doc.querySelector('.eg-live-band').children].map((node) => node.textContent),
        ['Text', 'Photo']
      );
      // Shared responsive utilities are emitted by other components too: prove LiveBand's own parts carry them.
      assert.ok(doc.querySelector('.eg-live-band').classList.contains('[@media(width<=860px)]:grid-cols-1'));
      const vod = doc.querySelector('a[href="#vod"]');
      assert.ok(vod.parentElement.classList.contains('[@media(width<=1080px)]:grid-cols-1'));
      assert.ok(vod.classList.contains('eg-surface'));
      assert.ok(vod.querySelector('[aria-hidden="true"]'));
      assert.equal(vod.querySelector('a, button'), null);
      if (managed) {
        const image = vod.querySelector('img');
        assert.equal(image.getAttribute('alt'), 'Workbench');
        assert.equal(image.closest('figure').dataset.ratio, String(16 / 9));
        assert.ok(vod.querySelector('svg[aria-hidden="true"][focusable="false"]')?.classList.contains('fill-current'));
        assert.equal(vod.textContent, '30 minutesRecording');
        assert.equal(vod.lastElementChild.textContent, 'Recording');
        assert.ok(!vod.hasAttribute('thumbnail') && !vod.hasAttribute('durationtext'));
      } else {
        assert.equal(vod.querySelector('figure, svg'), null);
        assert.equal(vod.firstElementChild.textContent, '▶');
        assert.equal(vod.lastChild.nodeValue, 'Recording');
      }
      assert.deepEqual(
        [...doc.querySelectorAll('a')].map((a) => a.getAttribute('href')),
        empty ? ['#vod', '#archive'] : ['#vod', '#row', '#archive']
      );
      assert.equal(doc.querySelectorAll('ul').length, empty ? 0 : 1);
      if (!empty) {
        assert.equal(doc.querySelectorAll('ul > li').length, 1);
        assert.equal(doc.querySelector('ul > li > a')?.getAttribute('href'), '#row');
      }
      assert.equal(doc.querySelector('ul a[href="#archive"]'), null);
      assert.equal(doc.querySelector('a a'), null);
    } finally {
      dom.window.close();
    }
  }
});

test('NowStrip ships every scanned utility within its approved layers', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const source = uiCvaSource('packages/ui/src/organisms/now-strip/types.ts');
  const classes = new Set();
  function visit(node) {
    if (isCvaCall(node)) {
      for (const value of cvaClassValues(node)) {
        for (const name of staticCvaTokens(value)) {
          classes.add(name);
        }
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  assert.ok(classes.size > 10);
  for (const name of classes) {
    if (!name.startsWith('eg-')) {
      assert.ok(utilities.includes('.' + name.replace(/[^\w-]/g, '\\$&')), `Missing NowStrip utility ${name}`);
    }
  }
  const media = cssBlock(utilities, /@media\s*\(\s*width\s*<=\s*860px\s*\)\s*\{/);
  assert.ok(media.includes(String.raw`.\[\@media\(width\<\=860px\)\]\:grid-cols-1`));
  assert.match(utilities, /border-bottom-width:\s*var\(--border-width[,)]/);
  assert.match(utilities, /border-bottom-style:\s*solid/);
  assert.doesNotMatch(utilities, /\.eg-now-strip\s*\{/);
  assert.match(cssBlock(css, /@layer components\s*\{/), /\.eg-now-strip/);
});

test('BlogGrid package SSR composes independent article, editorial row and archive links', async (context) => {
  const uiExports = await import(artifact('ui', ui.exports['.'].import));
  const { createElement: h } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const { JSDOM } = await import('jsdom');
  for (const empty of [false, true]) {
    const html = renderToString(
      h(uiExports.BlogGrid, {
        children: [
          h(uiExports.BlogGridFeature, {
            key: 'feature',
            children: h(uiExports.ArticleFeature, { href: '#feature', title: 'Feature', actionLabel: 'Read' })
          }),
          h(uiExports.BlogGridRows, {
            key: 'rows',
            children: empty
              ? []
              : h(uiExports.BlogGridRow, {
                  children: h(uiExports.ListItem, {
                    variant: 'editorial',
                    asChild: true,
                    children: h('a', { href: '#row' }, 'Row')
                  })
                })
          }),
          h(uiExports.BlogGridArchive, {
            key: 'archive',
            children: h(uiExports.Link, { href: '#archive', children: 'Archive' })
          })
        ]
      })
    );
    const dom = new JSDOM(html);
    try {
      const root = dom.window.document.querySelector('.eg-blog-grid');
      assert.deepEqual(
        [...root.querySelectorAll('a')].map((a) => a.getAttribute('href')),
        empty ? ['#feature', '#archive'] : ['#feature', '#row', '#archive']
      );
      assert.equal(root.querySelector('a a'), null);
      assert.equal(root.querySelectorAll('ul').length, empty ? 0 : 1);
      if (!empty) {
        assert.equal(root.querySelector('ul > li > a')?.getAttribute('href'), '#row');
      }
      assert.equal(root.querySelector('ul a[href="#archive"]'), null);
    } finally {
      dom.window.close();
    }
    if (!empty) {
      await context.test('the bounded Pulso link paints one .22 hover rim', { skip: chromeMissing }, async (t) => {
        const scratch = mkdtempSync(join(tmpdir(), 'egdev-blog-grid-rim-'));
        t.after(() => rmSync(scratch, { recursive: true, force: true }));
        const tokenCss = readFileSync(artifact('tokens', tokens.exports['./tokens.css']), 'utf8');
        const styles = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
        await withPilotBrowser(scratch, async ({ page, evaluate, product }) => {
          await page('Emulation.setDeviceMetricsOverride', {
            width: 1280,
            height: 900,
            deviceScaleFactor: 1,
            mobile: false
          });
          await page('Emulation.setEmulatedMedia', {
            features: [{ name: 'prefers-reduced-motion', value: 'reduce' }]
          });
          const { frameTree } = await page('Page.getFrameTree');
          await page('Page.setDocumentContent', {
            frameId: frameTree.frame.id,
            html: `<!doctype html><html data-eg-register="pulso"><meta charset="utf-8">
              <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
              <style>${tokenCss}</style><style>${styles}</style>
              <main data-eg-pulso-glass="bounded">${html}</main>`
          });
          const [x, y] = await evaluate(`(() => {
            const { x, y, width, height } = document.querySelector('ul > li > a[href="#row"]').getBoundingClientRect();
            return [x + width / 2, y + height / 2];
          })()`);
          await page('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
          const sample = await evaluate(`(() => {
            const link = document.querySelector('ul > li > a[href="#row"]');
            const rim = (node) => {
              const s = getComputedStyle(node);
              return [s.borderWidth, s.borderStyle, s.borderColor, s.outlineStyle, s.boxShadow,
                getComputedStyle(node, '::before').content, getComputedStyle(node, '::after').content];
            };
            const layer = [...document.styleSheets[1].cssRules].find((rule) => rule.name === 'utilities');
            const matchedHoverBorders = [...layer.cssRules]
              .filter((rule) => rule.selectorText?.startsWith(':root[data-eg-register') &&
                rule.selectorText.endsWith(':hover') && rule.style.borderColor && link.matches(rule.selectorText))
              .map((rule) => rule.style.borderColor);
            return { hovered: link.matches(':hover'), wrapper: rim(link.parentElement), anchor: rim(link),
              blur: getComputedStyle(link).backdropFilter, matchedHoverBorders };
          })()`);
          t.diagnostic(JSON.stringify({ product, ...sample }));
          assert.equal(sample.hovered, true);
          assert.deepEqual(sample.anchor.slice(0, 4), ['1px', 'solid', 'rgba(255, 0, 54, 0.22)', 'none']);
          assert.deepEqual(sample.anchor.slice(5), ['none', 'none']);
          const emptyShadow = 'rgba(0, 0, 0, 0) 0px 0px 0px 0px';
          assert.ok(
            sample.anchor[4] === 'none' ||
              sample.anchor[4]
                .split(', rgba')
                .every((shadow, index) => (index === 0 ? shadow : 'rgba' + shadow) === emptyShadow)
          );
          assert.deepEqual(sample.wrapper.slice(0, 2), ['0px', 'none']);
          assert.deepEqual(sample.wrapper.slice(3), ['none', 'none', 'none', 'none']);
          assert.equal(sample.blur, 'blur(16px)');
        });
      });
    }
  }
});

test('NowStrip package SSR names its group and retains child-owned links', async () => {
  const uiExports = await import(artifact('ui', ui.exports['.'].import));
  const { createElement: h } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const { JSDOM } = await import('jsdom');
  const children = ['One', 'Two', 'Three'].map((title, index) =>
    h(uiExports.NowCard, {
      key: title,
      title,
      size: 'sm',
      children: h(uiExports.NowCardFooter, { children: h(uiExports.Link, { href: `#${index}`, children: title }) })
    })
  );
  const dom = new JSDOM(renderToString(h(uiExports.NowStrip, { label: 'Current activity', children })));
  try {
    const doc = dom.window.document;
    const group = doc.querySelector('[role="group"].eg-now-strip');
    assert.ok(group);
    assert.equal(doc.getElementById(group.getAttribute('aria-labelledby')).textContent, 'Current activity');
    assert.equal(group.querySelectorAll('article').length, 3);
    assert.deepEqual(
      [...group.querySelectorAll('a')].map((link) => link.getAttribute('href')),
      ['#0', '#1', '#2']
    );
  } finally {
    dom.window.close();
  }
});

test('Collapsible ships native group-state caret motion and reduced-motion resets', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  for (const selector of [
    '.whitespace-normal',
    '.text-start',
    '.transition-transform',
    '.p-2',
    String.raw`.data-\[state\=closed\]\:hidden`,
    String.raw`.\[\&\:not\(\[aria-disabled\=true\]\)\:active\]\:translate-none`,
    String.raw`.\[\&\:not\(\[aria-disabled\=true\]\)\:active\]\:scale-100`,
    String.raw`.group-data-\[state\=open\]\/collapsible\:rotate-0`,
    String.raw`.group-data-\[state\=open\]\/collapsible\:rotate-180`,
    String.raw`.motion-reduce\:group-data-\[state\=open\]\/collapsible\:rotate-0`,
    String.raw`.motion-reduce\:transform-none`
  ]) {
    assert.ok(utilities.includes(selector), 'Missing Collapsible utility ' + selector);
  }
  assert.match(utilities, /prefers-reduced-motion:\s*reduce/);
  assert.doesNotMatch(utilities, /\.eg-collapsible[^{}]*\{/);
  assert.equal(existsSync(resolve(root, 'packages/ui/src/molecules/collapsible/collapsible.css')), false);
});
test('Collapsible package preserves amended native closed/open relationships and private helpers in SSR', async () => {
  const exported = await import(artifact('ui', ui.exports['.'].import));
  const { createElement } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const { JSDOM } = await import('jsdom');
  assert.equal(typeof exported.Collapsible, 'function');
  assert.equal(typeof exported.CollapsibleContent, 'function');
  assert.equal(typeof exported.CollapsibleHeader, 'function');
  assert.equal(exported.CollapsibleTrigger.$$typeof, Symbol.for('react.forward_ref'));
  for (const name of [
    'useCollapsible',
    'useCollapsibleHeader',
    'useCollapsibleTrigger',
    'useCollapsibleContent',
    'collapsibleVariants',
    'collapsibleHeaderVariants',
    'collapsibleActionsVariants',
    'collapsibleTriggerVariants',
    'collapsibleContentVariants',
    'collapsibleCaretVariants'
  ]) {
    assert.equal(Object.hasOwn(exported, name), false, name + ' is private');
  }
  for (const open of [false, true]) {
    const dom = new JSDOM(
      renderToString(
        createElement(exported.Collapsible, {
          defaultOpen: open,
          children: [
            createElement(exported.CollapsibleTrigger, { key: 'trigger', children: 'Details' }),
            createElement(exported.CollapsibleContent, {
              key: 'content',
              children: createElement('input', { 'aria-label': 'Body field' })
            })
          ]
        })
      )
    );
    try {
      const doc = dom.window.document;
      const trigger = doc.querySelector('button');
      const content = doc.querySelector('.eg-collapsible__content');
      assert.ok(trigger && content?.id);
      assert.equal(trigger.getAttribute('type'), 'button');
      assert.equal(trigger.getAttribute('aria-expanded'), String(open));
      assert.equal(trigger.getAttribute('aria-controls'), open ? content.id : null);
      assert.equal(content.hasAttribute('hidden'), !open);
      assert.equal(Boolean(content.querySelector('input')), open);
      assert.equal(doc.querySelectorAll('.eg-surface').length, 1);
    } finally {
      dom.window.close();
    }
  }
  const retained = new JSDOM(
    renderToString(
      createElement(exported.Collapsible, {
        children: [
          createElement(
            exported.CollapsibleHeader,
            { key: 'header', actions: createElement('button', null, 'Update') },
            createElement(exported.CollapsibleTrigger, { motion: 'none' }, 'Details')
          ),
          createElement(
            exported.CollapsibleContent,
            { key: 'content', presence: 'keep-mounted', padding: 'sm' },
            createElement('input', { name: 'note' })
          )
        ]
      })
    )
  );
  try {
    const header = retained.window.document.querySelector('.eg-collapsible__header');
    const trigger = header.querySelector('button');
    const action = header.querySelector('.eg-collapsible__actions button');
    const content = retained.window.document.querySelector('.eg-collapsible__content');
    assert.equal(trigger.contains(action), false);
    assert.equal(trigger.getAttribute('aria-expanded'), 'false');
    assert.equal(content.getAttribute('data-state'), 'closed');
    assert.ok(content.classList.contains('data-[state=closed]:hidden'));
    assert.ok(content.classList.contains('p-2'));
    assert.ok(content.querySelector('input'));
  } finally {
    retained.window.close();
  }
});

test('retired ModuleRail is no longer exported from @egdev/ui', async () => {
  const exported = await import(artifact('ui', ui.exports['.'].import));
  for (const name of ['ModuleRail', 'moduleRailVariants', 'useModuleRail']) {
    assert.equal(Object.hasOwn(exported, name), false, name);
  }
});

test('app-shell exports its slots recipe and ships the literal 56rem viewport utilities', async () => {
  const exported = await import(artifact('ui', ui.exports['.'].import));
  const { createElement } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const render = (props) => renderToString(createElement(exported.AppShell, { children: 'Content', ...props }));
  const switching = render({
    sideNavigation: createElement('div', { 'data-witness': 'side' }, 'Side'),
    bottomNavigation: createElement('nav', { 'aria-label': 'Primary', 'data-witness': 'bottom' }, 'Bottom'),
    messages: { skipToContent: 'Skip to content' }
  });
  assert.match(switching, /^<div/);
  assert.match(switching, /eg-app-shell/);
  assert.match(switching, /<main[^>]*tabindex="-1"/);
  assert.match(switching, /Skip to content/);
  assert.equal(switching.match(/<main/g)?.length, 1);
  assert.doesNotMatch(switching, /role="main"/);
  assert.doesNotMatch(
    render({ bottomNavigation: createElement('nav', { 'aria-label': 'Primary' }, 'Bottom') }),
    /Skip to content/
  );
  assert.deepEqual(Object.keys(exported.appShellVariants).sort(), [
    'body',
    'bottom',
    'main',
    'root',
    'side',
    'skip',
    'skipLink'
  ]);
  assert.match(exported.appShellVariants.root(), /eg-app-shell/);
  assert.match(exported.appShellVariants.side({ arrangement: 'switching' }), /max-\[56rem\]:hidden/);
  assert.match(exported.appShellVariants.bottom({ arrangement: 'switching' }), /min-\[56rem\]:hidden/);
  assert.match(exported.appShellVariants.skip({ arrangement: 'switching' }), /min-\[56rem\]:block/);
  assert.equal(Object.hasOwn(exported, 'useAppShell'), false);
  assert.equal(Object.hasOwn(exported, 'appShellSkipRowVariants'), false);

  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const source = uiCvaSource('packages/ui/src/templates/app-shell/types.ts');
  const classes = new Set();
  function collect(node) {
    const text = cvaClassText(node);
    if (ts.isPropertyAssignment(node) && node.name.getText(source) === 'defaultVariants') {
      return;
    }
    if (text !== undefined) {
      for (const name of text.split(/\s+/).filter(Boolean)) {
        classes.add(name);
      }
    } else {
      ts.forEachChild(node, collect);
    }
  }
  function visit(node) {
    if (isCvaCall(node)) {
      for (const argument of node.arguments) {
        collect(argument);
      }
    } else {
      ts.forEachChild(node, visit);
    }
  }
  visit(source);
  assert.ok(classes.size > 8, 'Scan every local part recipe');
  for (const name of classes) {
    if (name.startsWith('eg-')) {
      continue;
    }
    assert.ok(css.includes('.' + name.replace(/[^\w-]/g, '\\$&')), `Missing AppShell utility ${name}`);
  }
  // #130 D3–D5: the approved literal threshold must emit real CSS, never only a source string.
  for (const selector of ['.min-\\[56rem\\]\\:block', '.min-\\[56rem\\]\\:hidden']) {
    const index = css.indexOf(selector);
    assert.ok(index > 0, `Missing ${selector}`);
    const prelude = css.slice(css.lastIndexOf('@media', index), index);
    // Accept the range or the min-width spelling; both mean the same at-or-above-56rem boundary.
    assert.match(
      prelude,
      /\(\s*width\s*>=\s*56rem\s*\)|\(\s*min-width:\s*56rem\s*\)/,
      `Expected an at-or-above-56rem at-rule for ${selector}, observed: ${prelude.replace(/\s+/g, ' ').slice(-80)}`
    );
  }
  const below = css.indexOf('.max-\\[56rem\\]\\:hidden');
  assert.ok(below > 0, 'Missing the below-56rem side utility');
  const belowPrelude = css.slice(css.lastIndexOf('@media', below), below);
  assert.ok(
    /\(\s*width\s*<\s*56rem\s*\)/.test(belowPrelude) || /not all and/.test(belowPrelude),
    `Expected a below-56rem at-rule, observed: ${belowPrelude.replace(/\s+/g, ' ').slice(-80)}`
  );
  assert.ok(!existsSync(resolve(root, 'packages/ui/src/templates/app-shell/app-shell.css')));
});

test('sidebar exports its component and static CSS without private helpers', async () => {
  const exported = await import(artifact('ui', ui.exports['.'].import));
  const { createElement } = await import('react');
  const { renderToString } = await import('react-dom/server');
  assert.equal(typeof exported.Sidebar, 'function');
  assert.equal(Object.hasOwn(exported, 'useSidebar'), false);
  const html = renderToString(
    createElement(exported.Sidebar, {
      product: { name: 'Workspace', href: '/home', node: createElement('span', null, 'W') },
      footer: 'Account',
      children: 'Body'
    })
  );
  assert.match(html, /eg-sidebar[^\"]*\bw-75\b/);
  assert.match(html, /href="\/home"/);
  assert.match(html, /Body/);
  assert.match(html, /Account/);
  assert.match(html, /data-state="expanded"/);
  const { JSDOM } = await import('jsdom');
  const { within } = await import('@testing-library/dom');
  const expanded = new JSDOM(html);
  let footerClasses;
  try {
    const document = expanded.window.document;
    const toggle = within(document.body).getByRole('button', { name: 'Collapse sidebar' });
    assert.equal(toggle.type, 'button');
    assert.equal(toggle.getAttribute('aria-expanded'), 'true');
    assert.ok(document.getElementById(toggle.getAttribute('aria-controls')));
    footerClasses = [...within(document.body).getByText('Account').classList];
  } finally {
    expanded.window.close();
  }
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const escapeClass = (name) => '.' + name.replace(/[^\w-]/g, '\\$&');
  const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // The markup carries each utility and the shipped stylesheet compiles it with the declaration the recipe names.
  const assertCompiled = (classes, token, declaration) => {
    assert.ok(classes.includes(token), `Missing rendered class ${token}`);
    assert.match(
      css,
      new RegExp(`${escapeRegExp(escapeClass(token))}\\s*\\{[^}]*${declaration.source}`),
      `Missing packed rule ${token}`
    );
  };
  for (const selector of ['.w-75', '.min-h-0', '.overflow-hidden']) {
    assert.ok(css.includes(selector), selector);
  }
  assert.match(css, /\.w-75\s*\{[^}]*width:\s*calc\(var\(--space-1\)\s*\*\s*75\)/);
  // The rail is 16 spacing steps plus the two root borders; collapsing changes only the width.
  const railWidth = 'data-[state=collapsed]:w-[calc(var(--space-16)_+_var(--border-width)*2)]';
  const collapsedWidth = cssBlock(
    css,
    new RegExp(`${escapeRegExp(escapeClass(railWidth))}\\[data-state="collapsed"\\]\\s*\\{`)
  );
  assert.match(collapsedWidth, /width:\s*calc\(var\(--space-16\)\s*\+\s*var\(--border-width\)\s*\*\s*2\)/);
  // The footer's inline padding is the 3-step column start minus its own border.
  assertCompiled(
    footerClasses,
    'px-[calc(var(--space-3)_-_var(--border-width))]',
    /padding-inline:\s*calc\(var\(--space-3\)\s*-\s*var\(--border-width\)\)/
  );
  assert.match(cssBlock(css, /\.transition-\\\[width\\\]\s*\{/), /transition-property:\s*width\s*;/);
  const reduce = cssBlock(
    css,
    /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{(?=[^@]*\.motion-reduce\\:transition-none)/
  );
  assert.match(cssBlock(reduce, /\.motion-reduce\\:transition-none\s*\{/), /transition-property:\s*none\s*;/);
  const overridden = renderToString(createElement(exported.Sidebar, { className: 'w-80', children: 'Body' }));
  assert.match(overridden, /eg-sidebar[^\"]*\bw-80\b/);
  assert.doesNotMatch(overridden, /\bw-75\b/);
  const collapsed = new JSDOM(
    renderToString(
      createElement(exported.Sidebar, {
        collapsed: true,
        defaultCollapsed: false,
        messages: { expand: 'Show navigation labels' },
        children: createElement(exported.NavList, {
          label: 'Workspace',
          items: [
            {
              id: 'providers',
              kind: 'group',
              label: 'Providers',
              items: [{ id: 'pending', href: '#pending', label: 'Pending', count: 3 }]
            }
          ]
        })
      })
    )
  );
  try {
    const document = collapsed.window.document;
    const sidebar = document.querySelector('.eg-sidebar');
    assert.equal(sidebar.getAttribute('data-state'), 'collapsed');
    assert.ok(sidebar.classList.contains(railWidth));
    const toggle = within(sidebar).getByRole('button', { name: 'Show navigation labels' });
    assert.equal(toggle.type, 'button');
    assert.equal(toggle.getAttribute('aria-expanded'), 'false');
    const body = document.getElementById(toggle.getAttribute('aria-controls'));
    const group = body.querySelector('[data-nav-group]');
    const divider = group.querySelector('.bg-border-hairline[aria-hidden="true"]');
    assert.ok(divider);
    assert.equal(
      document.getElementById(group.querySelector('ul').getAttribute('aria-labelledby')).textContent,
      'Providers'
    );
    const link = group.querySelector('a[href="#pending"]');
    assert.equal(link.getAttribute('data-state'), 'closed', 'The link is a Tooltip trigger');
    assert.equal(link.textContent, 'Pending, 3');
    const dot = link.querySelector('.size-2.bg-fg-secondary[aria-hidden="true"]');
    assert.ok(dot);
    // Entries are one step apart; the divider is a hairline centered in a caption-high block; the dot sits one step
    // from the chip edges; a compact row keeps the expanded row's minimum height. None of v0.5's rail utilities remain.
    const list = group.querySelector('ul');
    for (const [element, token, declaration] of [
      [list, 'gap-1', /gap:\s*var\(--space-1\)/],
      [divider, 'bg-clip-content', /background-clip:\s*content-box/],
      [
        divider,
        'h-[calc(var(--text-nav-group)*var(--text-nav-group--line-height))]',
        /height:\s*calc\(var\(--text-nav-group\)\s*\*\s*var\(--text-nav-group--line-height\)\)/
      ],
      [
        divider,
        'py-[calc((var(--text-nav-group)*var(--text-nav-group--line-height)_-_var(--border-width))_/_2)]',
        /padding-block:\s*calc\(\(var\(--text-nav-group\)\s*\*\s*var\(--text-nav-group--line-height\)\s*-\s*var\(--border-width\)\)\s*\/\s*2\)/
      ],
      [
        link,
        'min-h-[calc(var(--space-1)*4.375_+_var(--text-nav-row)*var(--text-label-default--line-height))]',
        /min-height:\s*calc\(var\(--space-1\)\s*\*\s*4\.375\s*\+\s*var\(--text-nav-row\)\s*\*\s*var\(--text-label-default--line-height\)\)/
      ],
      [dot, 'end-1', /inset-inline-end:\s*var\(--space-1\)/],
      [dot, 'bottom-1', /bottom:\s*var\(--space-1\)/]
    ]) {
      assertCompiled([...element.classList], token, declaration);
    }
    for (const [element, tokens] of [
      [divider, ['w-8', 'mx-auto', 'my-1.5']],
      [link, ['size-14', 'mx-auto']],
      [dot, ['end-2', 'bottom-2']]
    ]) {
      for (const token of tokens) {
        assert.equal(element.classList.contains(token), false, token);
      }
    }
  } finally {
    collapsed.window.close();
  }
});

test('preview-frame exports its passive figure and keeps recipes internal', async () => {
  const exported = await import(artifact('ui', ui.exports['.'].import));
  const { createElement } = await import('react');
  const { renderToString } = await import('react-dom/server');
  assert.equal(typeof exported.PreviewFrame, 'function');
  for (const name of ['usePreviewFrame', 'rootVariants', 'zoneVariants', 'canvasVariants', 'safeAreaVariants']) {
    assert.equal(Object.hasOwn(exported, name), false, `${name} is internal`);
  }
  const html = renderToString(
    createElement(exported.PreviewFrame, {
      figureCaption: 'Packed preview',
      zones: [{ id: 'title', label: 'Title area', x: 10, y: 10, width: 80, height: 20 }],
      children: createElement('span', null, 'Artwork')
    })
  );
  assert.match(html, /<figure[^>]*eg-stage/);
  assert.match(html, /aria-labelledby="[^"]+"/);
  assert.match(html, /--eg-zone-x:10%/);
  assert.match(html, /aria-hidden="true"/);
});

test('Panel ships band resets and direct-zone corner utilities without a new marker engine', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  for (const selector of [
    '.gap-0',
    '.overflow-visible',
    '.bg-none',
    '.shadow-none',
    '.backdrop-filter-none',
    String.raw`.first\:rounded-t-\[calc\(var\(--radius-xl\)-var\(--border-width\)\)\]`,
    String.raw`.last\:rounded-b-\[calc\(var\(--radius-xl\)-var\(--border-width\)\)\]`,
    String.raw`.first\:rounded-t-xl`,
    String.raw`.last\:rounded-b-xl`
  ]) {
    assert.ok(utilities.includes(selector), 'Missing Panel utility ' + selector);
  }
  assert.doesNotMatch(utilities, /\.eg-panel[^{}]*\{/);
  assert.equal(existsSync(resolve(root, 'packages/ui/src/molecules/panel/panel.css')), false);
});
test('Panel accent edge exports logical token utilities and opt-in SSR for both directions', async () => {
  const exported = await import(artifact('ui', ui.exports['.'].import));
  const { createElement: h } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const { JSDOM } = await import('jsdom');
  const utilities = cssBlock(readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8'), /@layer utilities\s*\{/);
  const base = [
    'before:absolute',
    'before:pointer-events-none',
    'before:z-raised',
    "before:content-['']",
    'before:[inline-size:var(--space-1)]',
    'before:bg-fg-brand-default'
  ];
  const framed = [
    'before:[inset-inline-start:var(--border-width)]',
    'before:[inset-block:var(--border-width)]',
    'before:rounded-ss-[calc(var(--radius-xl)-var(--border-width))]',
    'before:rounded-es-[calc(var(--radius-xl)-var(--border-width))]'
  ];
  const inherited = [
    'before:[inset-inline-start:0]',
    'before:[inset-block:0]',
    'before:rounded-ss-xl',
    'before:rounded-es-xl'
  ];
  const bindings = [
    ['before:absolute', /position:\s*absolute/],
    ['before:pointer-events-none', /pointer-events:\s*none/],
    ['before:z-raised', /z-index:\s*var\(--z-index-raised,\s*10\)\s*;/],
    ["before:content-['']", /--tw-content:\s*(['"])\1/],
    ['before:[inline-size:var(--space-1)]', /inline-size:\s*var\(--space-1\)/],
    ['before:bg-fg-brand-default', /background-color:\s*var\(--color-fg-brand-default[,)]/],
    [framed[0], /inset-inline-start:\s*var\(--border-width\)/],
    [framed[1], /inset-block:\s*var\(--border-width\)/],
    [framed[2], /border-start-start-radius:\s*calc\(var\(--radius-xl\)\s*-\s*var\(--border-width\)\)/],
    [framed[3], /border-end-start-radius:\s*calc\(var\(--radius-xl\)\s*-\s*var\(--border-width\)\)/],
    [inherited[0], /inset-inline-start:\s*0(?:px)?\s*;/],
    [inherited[1], /inset-block:\s*0(?:px)?\s*;/],
    [inherited[2], /border-start-start-radius:\s*var\(--radius-xl[,)]/],
    [inherited[3], /border-end-start-radius:\s*var\(--radius-xl[,)]/]
  ];
  for (const [name, declaration] of bindings) {
    const selector = '.' + name.replace(/[^\w-]/g, '\\$&') + '::before';
    const start = utilities.indexOf(selector);
    assert.ok(start >= 0, `Missing Panel accent edge utility ${name}`);
    const rule = cssBlock(utilities.slice(start), /^[^{]*\{/);
    assert.match(rule, declaration, `Incorrect declaration for ${name}`);
  }
  for (const tone of ['surface-1', 'overlay', 'inherit']) {
    for (const dir of ['ltr', 'rtl']) {
      for (const accentEdge of [undefined, 'start']) {
        const dom = new JSDOM(
          renderToString(
            h(exported.Panel, {
              tone,
              dir,
              variant: 'banded',
              accentEdge,
              children: [
                h(exported.PanelHeader, { key: 'header', children: 'Heading' }),
                h(exported.PanelBody, { key: 'body', children: 'Content' }),
                h(exported.PanelFooter, { key: 'footer', children: 'Metadata' })
              ]
            })
          )
        );
        try {
          const root = dom.window.document.querySelector('.eg-panel');
          assert.ok(root);
          assert.equal(root.getAttribute('dir'), dir);
          assert.equal(root.hasAttribute('accentedge'), false);
          assert.equal(root.hasAttribute('style'), false);
          assert.equal(root.classList.contains('relative'), accentEdge === 'start');
          assert.equal(root.classList.contains('eg-surface'), tone !== 'inherit');
          assert.equal(root.children.length, 3);
          for (const name of [...base, ...(tone === 'inherit' ? inherited : framed)]) {
            assert.equal(root.classList.contains(name), accentEdge === 'start', `${tone}/${dir}: ${name}`);
          }
        } finally {
          dom.window.close();
        }
      }
    }
  }
});

test('Panel package preserves compound zones, explicit frame ownership and closed public exports in SSR', async () => {
  const exported = await import(artifact('ui', ui.exports['.'].import));
  const { createElement } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const { JSDOM } = await import('jsdom');
  for (const name of ['Panel', 'PanelHeader', 'PanelBody', 'PanelFooter']) {
    assert.equal(typeof exported[name], 'function');
  }
  for (const name of [
    'usePanel',
    'usePanelHeader',
    'usePanelBody',
    'usePanelFooter',
    'PanelContext',
    'panelVariants',
    'panelHeaderVariants',
    'panelBodyVariants',
    'panelFooterVariants'
  ]) {
    assert.equal(Object.hasOwn(exported, name), false, name + ' is private');
  }
  for (const tone of ['surface-1', 'overlay', 'inherit']) {
    for (const variant of ['default', 'banded']) {
      const dom = new JSDOM(
        renderToString(
          createElement(exported.Panel, {
            tone,
            variant,
            children: [
              createElement(exported.PanelHeader, { key: 'header', children: 'Heading' }),
              createElement(exported.PanelBody, {
                key: 'body',
                children: createElement('button', { type: 'button', children: 'Child action' })
              }),
              createElement(exported.PanelFooter, { key: 'footer', children: 'Metadata' })
            ]
          })
        )
      );
      try {
        const wrapper = dom.window.document.querySelector('.eg-panel');
        assert.ok(wrapper);
        assert.deepEqual(
          [...wrapper.children].map((node) => node.className.match(/eg-panel__(header|body|footer)/)?.[1]),
          ['header', 'body', 'footer']
        );
        assert.equal(wrapper.classList.contains('eg-surface'), tone !== 'inherit');
        assert.equal(wrapper.getAttribute('data-tone'), tone);
        assert.equal(wrapper.getAttribute('data-variant'), variant);
        assert.equal(wrapper.hasAttribute('role'), false);
        assert.equal(wrapper.querySelectorAll('button').length, 1);
      } finally {
        dom.window.close();
      }
    }
  }
  assert.throws(() => renderToString(createElement(exported.PanelBody, { children: 'Orphan' })), /Panel/);
});

test('Toast ships floating elevation, viewport, swipe, fade and reduced-motion utilities', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  for (const selector of [
    String.raw`.shadow-\[var\(--shadow-edge-strong\)\,var\(--shadow-elev-3\)\]`,
    String.raw`.w-\[min\(calc\(100vw-2\*var\(--space-6\)\)\,calc\(var\(--space-24\)\*4\)\)\]`,
    String.raw`.data-\[swipe\=move\]\:translate-x-\[var\(--radix-toast-swipe-move-x\)\]`,
    String.raw`.data-\[swipe\=cancel\]\:translate-x-0`,
    String.raw`.data-\[swipe\=cancel\]\:transition-transform`,
    String.raw`.starting\:opacity-0`,
    String.raw`.motion-reduce\:transition-none`,
    String.raw`.motion-reduce\:data-\[swipe\=cancel\]\:transition-none`,
    '.bottom-6',
    '.end-6'
  ]) {
    assert.ok(utilities.includes(selector), `Missing Toast utility ${selector}`);
  }
  assert.match(utilities, /--tw-shadow:\s*var\(--shadow-edge-strong\),\s*var\(--shadow-elev-3\)/);
  assert.match(utilities, /@starting-style/);
  assert.match(utilities, /prefers-reduced-motion:\s*reduce/);
  assert.doesNotMatch(utilities, /\.eg-toast(?:-viewport)?\s*\{/, 'Toast markers are not a CSS engine');
});

test('Toast provider preserves application SSR without rendering portal content on the server', async () => {
  const { ToastProvider, useToast } = await import(artifact('ui', ui.exports['.'].import));
  const { createElement } = await import('react');
  const { renderToString } = await import('react-dom/server');
  assert.equal(typeof ToastProvider, 'function');
  assert.equal(typeof useToast, 'function');
  const html = renderToString(
    createElement(ToastProvider, {
      children: [createElement('main', { key: 'app' }, 'Application')]
    })
  );
  assert.equal(html, '<main>Application</main>');
});

test('Notice ships static molecule tint, wrapping and compact typography utilities', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  for (const color of ['fg-secondary', 'status-info', 'status-success', 'status-warning', 'status-danger']) {
    for (const [prefix, opacity] of [
      ['border', 30],
      ['from', 11],
      ['to', 4]
    ]) {
      assert.ok(utilities.includes(`.${prefix}-${color}\\/${opacity}`), `Missing Notice ${prefix}-${color}/${opacity}`);
    }
  }
  for (const selector of [
    '.bg-linear-to-b',
    '.text-body-default',
    '.text-label-default',
    '.flex-wrap',
    String.raw`.basis-\[calc\(var\(--space-24\)\*2\.5\)\]`
  ]) {
    assert.ok(utilities.includes(selector), `Missing Notice utility ${selector}`);
  }
  assert.doesNotMatch(utilities, /\.eg-notice(?:__\w+)?\s*\{/, 'Notice markers have no new visual stylesheet');
});

test('MeterRow ships wrapping and token typography with real one-owner progress SSR', async () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  for (const [selector, declaration] of [
    ['.gap-x-3', /column-gap:\s*var\(--space-3[,)]/],
    ['.gap-y-1', /row-gap:\s*var\(--space-1[,)]/],
    [String.raw`.\[overflow-wrap\:anywhere\]`, /overflow-wrap:\s*anywhere/],
    [
      String.raw`.leading-\[var\(--text-body-default--line-height\)\]`,
      /line-height:\s*var\(--text-body-default--line-height[,)]/
    ],
    [
      String.raw`.font-\[var\(--text-body-muted--font-weight\)\]`,
      /font-weight:\s*var\(--text-body-muted--font-weight[,)]/
    ]
  ]) {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    assert.match(cssBlock(utilities, new RegExp(`${escaped}\\s*\\{`)), declaration);
  }
  assert.doesNotMatch(utilities, /\.eg-meter-row[^{}]*\{/, 'Markers are not another visual engine');
  const { MeterRow } = await import(artifact('ui', ui.exports['.'].import));
  const { createElement } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const { JSDOM } = await import('jsdom');
  for (const value of [42.5, NaN]) {
    const dom = new JSDOM(
      renderToString(createElement(MeterRow, { label: 'Import files', value, help: 'Keep this tab open' }))
    );
    try {
      const document = dom.window.document;
      const row = document.querySelector('.eg-meter-row');
      const bar = document.querySelector('[role="progressbar"]');
      assert.ok(row && bar);
      assert.equal(document.querySelectorAll('[role="progressbar"]').length, 1);
      assert.equal(row.hasAttribute('role'), false);
      assert.equal(bar.getAttribute('aria-label'), 'Import files');
      assert.equal(row.firstElementChild.getAttribute('aria-hidden'), 'true');
      assert.equal(document.querySelector('output, meter, [aria-live]'), null);
      const ids = bar.getAttribute('aria-describedby').split(' ');
      assert.equal(new Set(ids).size, ids.length);
      assert.equal(
        ids.map((id) => document.getElementById(id).textContent).join(' '),
        Number.isFinite(value) ? 'Keep this tab open' : 'In progress Keep this tab open'
      );
      assert.equal(bar.getAttribute('aria-valuenow'), Number.isFinite(value) ? '42.5' : null);
      assert.equal(bar.getAttribute('aria-valuetext'), Number.isFinite(value) ? '42.5%' : null);
    } finally {
      dom.window.close();
    }
  }
});

test('SelectTile ships shared Material, state priority, stretched geometry and native SSR semantics', async () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const rule = (selector) =>
    cssBlock(utilities, new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[^{}]*\\{`));
  for (const state of ['checked', 'on']) {
    const selected = String.raw`.has-\[\[data-state\=${state}\]\]`;
    const fill = rule(`${selected}\\:bg-surface-3`);
    assert.match(fill, new RegExp(`:has\\(:is\\(\\[data-state=["']?${state}["']?\\]\\)\\)`));
    assert.match(fill, /background-color:\s*var\(--color-surface-3[,)]/);
    const live = rule(`${String.raw`.data-\[state\=live\]\:`}${selected.slice(1)}\\:border-fg-brand-default`);
    assert.match(live, /\[data-state[=\s]+["']?live/);
    assert.match(live, /border-color:\s*var\(--color-fg-brand-default[,)]/);
    const selectedShadow = rule(`${selected}\\:shadow-\\[var\\(--shadow-edge-strong\\)\\,var\\(--shadow-elev-1\\)\\]`);
    const hoverShadow = rule(String.raw`.hover\:shadow-\[var\(--shadow-edge-strong\)\,var\(--shadow-elev-2\)\]`);
    assert.ok(
      utilities.indexOf(selectedShadow) > utilities.indexOf(hoverShadow),
      'Selected shadow wins over hover at equal specificity'
    );
    assert.ok(
      utilities.indexOf(live) > utilities.indexOf(fill),
      'Live+selected extension follows the selection recipe'
    );
  }
  for (const token of [
    'gradient-post-new',
    'shadow-edge-strong',
    'shadow-elev-1',
    'shadow-elev-2',
    'shadow-glow-base',
    'shadow-well',
    'shadow-focus'
  ]) {
    assert.match(utilities, new RegExp(`var\\(--${token}[,)]`));
  }
  for (const selector of [
    String.raw`.focus-visible\:shadow-focus`,
    String.raw`.data-disabled\:opacity-45`,
    String.raw`.motion-reduce\:transition-none`,
    '.absolute',
    '.inset-0',
    '.min-h-11',
    '.object-cover',
    '.wrap-anywhere'
  ]) {
    assert.ok(utilities.includes(selector), `Missing SelectTile utility ${selector}`);
  }
  const layers = /@layer\s+theme,\s*base,\s*components,\s*utilities/.exec(css);
  assert.ok(layers, 'Utilities must outrank legacy component rules, including .eg-tile:hover');
  assert.ok(cssBlock(css, /@layer components\s*\{/).includes('.eg-tile:hover'), 'Keep the original legacy recipe');
  assert.doesNotMatch(utilities, /\.eg-tile[\s:{]/, 'No new marker-based visual engine');
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { JSDOM } = await import('jsdom');
  const exported = await import(artifact('ui', ui.exports['.'].import));
  assert.equal(typeof exported.SelectTile, 'function');
  assert.equal(exported.selectTileVariants, undefined);
  assert.equal(exported.useSelectTile, undefined);
  for (const type of ['single', 'multiple']) {
    const document = new JSDOM(
      renderToStaticMarkup(
        createElement(exported.SelectTile, {
          type,
          label: 'Scenes',
          options: [{ value: 'camera', label: 'Camera', meta: 'Two layers', live: true, badge: 'Live' }],
          defaultValue: type === 'single' ? 'camera' : ['camera']
        })
      )
    );
    try {
      const group = document.window.document.querySelector('.eg-select-tile');
      assert.equal(group.getAttribute('role'), type === 'single' ? 'radiogroup' : 'group');
      const button = group.querySelector('button');
      assert.equal(button.children.length, 0);
      assert.equal(button.getAttribute(type === 'single' ? 'aria-checked' : 'aria-pressed'), 'true');
      assert.equal(
        document.window.document.getElementById(button.getAttribute('aria-labelledby')).textContent,
        'Camera'
      );
      assert.equal(
        button
          .getAttribute('aria-describedby')
          .split(' ')
          .map((id) => document.window.document.getElementById(id).textContent)
          .join(' '),
        'Two layers Live'
      );
      assert.equal(button.parentElement.getAttribute('data-state'), 'live');
      assert.ok(button.parentElement.matches(`:has([data-state="${type === 'single' ? 'checked' : 'on'}"])`));
    } finally {
      document.window.close();
    }
  }
});

test('SelectTile text-only ships logical layout utilities and no server media', async () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  for (const selector of ['.gap-1', '.p-3', '.pe-7', '.justify-center', '.min-h-14', '.self-start', '.px-1']) {
    assert.ok(utilities.includes(selector + '{') || utilities.includes(selector + ' {'), `Missing ${selector}`);
  }
  const { SelectTile } = await import(artifact('ui', ui.exports['.'].import));
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { JSDOM } = await import('jsdom');
  const dom = new JSDOM(
    renderToStaticMarkup(
      createElement(SelectTile, {
        type: 'single',
        variant: 'text-only',
        label: 'Choices',
        ratio: 'square',
        defaultValue: 'first',
        options: [{ value: 'first', label: 'First', meta: 'Details', badge: 'Live', thumb: { src: 'photo.png' } }]
      })
    )
  );
  try {
    const group = dom.window.document.querySelector('[role="radiogroup"]');
    assert.ok(group);
    assert.equal(group.hasAttribute('variant'), false);
    assert.equal(group.querySelector('img, [data-radix-aspect-ratio-wrapper]'), null);
    const card = group.querySelector('.eg-tile');
    for (const name of ['gap-1', 'p-3', 'pe-7', 'justify-center', 'min-h-14']) {
      assert.ok(card.classList.contains(name), name);
    }
    assert.equal(group.querySelector('button').getAttribute('aria-checked'), 'true');
    assert.ok(group.textContent.includes('First'));
    assert.ok(group.textContent.includes('Details'));
    assert.ok(group.textContent.includes('Live'));
  } finally {
    dom.window.close();
  }
});

test('table exports native semantics and keeps internal recipes private', async () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  for (const multiplier of [3, 4, 6]) {
    assert.match(css, new RegExp(String.raw`max-height:\s*calc\(var\(--space-24\)\s*\*\s*${multiplier}\)`));
  }
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const hidden = cssBlock(utilities, /\.sr-only\s*\{/);
  assert.match(hidden, /position:\s*absolute;/);
  assert.match(hidden, /padding:\s*0(?:px)?;/);
  assert.match(hidden, /clip-path:\s*inset\(50%\);/);
  assert.match(cssBlock(utilities, /\.align-middle\s*\{/), /vertical-align:\s*middle;/);
  assert.match(cssBlock(utilities, /\.align-top\s*\{/), /vertical-align:\s*top;/);
  const exported = await import(artifact('ui', ui.exports['.'].import));
  const { createElement } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const html = renderToString(
    createElement(exported.Table, {
      label: 'Items',
      rows: [{ id: 'a', name: 'First' }],
      columns: [{ id: 'name', header: 'Name', cell: (row) => row.name }],
      selectable: true
    })
  );
  assert.match(html, /<table[^>]*eg-table/);
  assert.match(html, /<caption[^>]*>Items<\/caption>/);
  assert.match(html, /scope="col"/);
  assert.match(html, /scope="row"/);
  assert.match(html, /Select all rows/);
  for (const name of ['useTable', 'tableVariants', 'tableFrameVariants']) {
    assert.equal(Object.hasOwn(exported, name), false);
  }
});

test('Table shipped CSS removes the hidden caption gap and keeps the table name', {
  skip: !existsSync(chromePath) && 'Chrome not installed'
}, async (t) => {
  const { Table } = await import(artifact('ui', ui.exports['.'].import));
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const tokensCss = readFileSync(artifact('tokens', tokens.exports['./tokens.css']), 'utf8');
  const styles = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const examples = [false, true].map((hideLabel) =>
    renderToStaticMarkup(
      createElement(Table, {
        label: hideLabel ? 'Hidden caption' : 'Visible caption',
        hideLabel,
        size: 'sm',
        verticalAlign: hideLabel ? 'center' : 'top',
        rows: [{ id: 'a', name: 'First', count: 10 }],
        columns: [
          { id: 'name', header: 'Name', cell: (row) => row.name },
          { id: 'count', header: 'Count', cell: (row) => row.count, verticalAlign: 'top' }
        ]
      })
    )
  );
  const scratch = mkdtempSync(join(tmpdir(), 'egdev-table-caption-'));
  t.after(() => rmSync(scratch, { recursive: true, force: true }));
  await withPilotBrowser(scratch, async ({ page, evaluate, product }) => {
    t.diagnostic(product);
    const { frameTree } = await page('Page.getFrameTree');
    await page('Page.setDocumentContent', {
      frameId: frameTree.frame.id,
      html: `<!doctype html><meta charset="utf-8">
        <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
        <style>${tokensCss}</style><style>${styles}</style>${examples.join('')}`
    });
    const [visible, hidden] = await evaluate(`Array.from(document.querySelectorAll('table'), (table) => ({
      gap: table.tHead.getBoundingClientRect().top - table.closest('[role="group"]').getBoundingClientRect().top,
      alignments: Array.from(table.tBodies[0].rows[0].cells, (cell) => getComputedStyle(cell).verticalAlign)
    }))`);
    assert.ok(visible.gap > 0, 'Visible caption still occupies space');
    assert.equal(hidden.gap, 0, 'Hidden caption leaves no gap at the top of the viewport');
    assert.deepEqual(visible.alignments, ['top', 'top']);
    assert.deepEqual(hidden.alignments, ['middle', 'top']);
    const { nodes } = await page('Accessibility.getFullAXTree');
    assert.equal(nodes.filter(({ role, ignored }) => !ignored && role?.value === 'caption').length, 2);
    assert.deepEqual(
      nodes.filter(({ role, ignored }) => !ignored && role?.value === 'table').map(({ name }) => name.value),
      ['Visible caption', 'Hidden caption']
    );
  });
});

test('Timeline ships bounded geometry, attribute states, legacy resets and passive SSR semantics', async () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  for (const multiplier of [2, 3, 4]) {
    assert.match(css, new RegExp(String.raw`max-height:\s*calc\(var\(--space-24\)\s*\*\s*${multiplier}\)`));
  }
  for (const selector of [
    String.raw`.data-\[state\=highlighted\]\:bg-bg-brand-subtle`,
    String.raw`.not-data-\[state\=highlighted\]\:data-\[kind\=command\]\:bg-fg-default\/3`,
    String.raw`.data-\[role\=moderator\]\:text-status-success`,
    String.raw`.focus-visible\:-outline-offset-\(--focus-width\)`
  ]) {
    assert.ok(css.includes(selector), `Missing Timeline utility ${selector}`);
  }
  assert.match(css, /outline-color:\s*var\(--color-focus-ring[,)]/);
  assert.match(css, /overflow-wrap:\s*anywhere/);
  assert.match(css, /grid-template-columns:\s*var\(--space-14\)\s+minmax\(0,\s*auto\)\s+minmax\(0,\s*1fr\)/);
  const exported = await import(artifact('ui', ui.exports['.'].import));
  const { createElement } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const event = { id: 'event', time: { text: '01:13', dateTime: 'PT1M13S' }, category: 'Release', body: 'Published' };
  const html = renderToString(createElement(exported.Timeline, { label: 'Events', items: [event] }));
  assert.match(html, /role="region"/);
  assert.match(html, /aria-live="off"/);
  assert.match(html, /<ol[^>]*role="list"/);
  assert.match(html, /dateTime="PT1M13S"/i);
  const chat = {
    id: 'chat',
    time: event.time,
    platform: { name: 'Community', icon: 'twitch' },
    author: { name: 'Alex', moderator: true, avatar: {} },
    message: '<b>!help</b>',
    command: true
  };
  const transcript = renderToString(
    createElement(exported.Timeline, { variant: 'chat', label: 'Chat', items: [chat] })
  );
  assert.match(transcript, /role="log"/);
  assert.match(transcript, /aria-live="polite"/);
  assert.match(transcript, /aria-relevant="additions"/);
  assert.match(transcript, /aria-atomic="false"/);
  assert.match(transcript, /&lt;b&gt;!help&lt;\/b&gt;/);
  assert.match(transcript, /Moderator/);
  assert.match(transcript, /Command/);
  for (const name of ['timelineVariants', 'useTimeline', 'timelineItemVariants']) {
    assert.equal(Object.hasOwn(exported, name), false);
  }
});

test('NavList ships every static CVA utility and native disclosure/current-page SSR', async () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const source = uiCvaSource('packages/ui/src/molecules/nav-list/types.ts');
  const classes = new Set();
  function collect(node) {
    const text = cvaClassText(node);
    if (text !== undefined) {
      for (const name of text.split(/\s+/)) {
        classes.add(name);
      }
    } else if (ts.isPropertyAssignment(node)) {
      // A variant name, an option name and a defaultVariants entry select a variant and are never classes; only the
      // values (the class strings) are scanned.
      if (node.name.getText(source) !== 'defaultVariants') {
        collect(node.initializer);
      }
    } else {
      ts.forEachChild(node, collect);
    }
  }
  function visit(node) {
    if (isCvaCall(node)) {
      for (const argument of node.arguments) {
        collect(argument);
      }
    } else {
      ts.forEachChild(node, visit);
    }
  }
  visit(source);
  assert.ok(classes.size > 45, 'Scan every NavList part recipe');
  // The v0.6 divider recipe has quoted variant names; they must not be mistaken for classes.
  assert.ok(!classes.has('collapsible-group'));
  assert.ok(classes.has('bg-clip-content'));
  for (const name of classes) {
    if (name === 'eg-nav-list' || name.startsWith('group/')) {
      continue;
    }
    const selector = '.' + name.replace(/[^\w-]/g, '\\$&');
    assert.ok(css.includes(selector), `Missing NavList utility ${name}`);
  }
  assert.match(css, /outline-color:\s*var\(--color-focus-ring-inverse[,)]/);
  assert.match(css, /outline-width:\s*var\(--focus-width[,)]/);
  for (const [property, multiplier] of [
    ['min-width', '7.5'],
    ['padding-inline', '2.5'],
    ['padding-block', '2.1875'],
    ['padding-block', '1.5625'],
    ['margin-top', '5.625'],
    ['margin-bottom', '1.875'],
    ['gap', '3.125'],
    ['border-inline-start-width', '0.625']
  ]) {
    const factor = multiplier === '0.625' ? '0?\\.625' : multiplier.replace('.', '\\.');
    assert.match(css, new RegExp(`${property}:\\s*calc\\(var\\(--space-1\\)\\s*\\*\\s*${factor}\\)`));
  }
  assert.match(css, /border-color:\s*var\(--color-bg-flood[,)]/);
  assert.ok(css.includes(String.raw`.hover\:bg-surface-2`));
  assert.ok(css.includes('.border-transparent'));
  assert.ok(css.includes('.shadow-edge'));
  assert.match(css, /:nth-child\(1\s+of\s+\[data-nav-group\]\)/);
  assert.match(css, /margin-top:\s*calc\(var\(--space-1\)\s*\*\s*1\.25\)/);
  assert.doesNotMatch(css, /\.eg-nav-list\s*\{/);
  const exported = await import(artifact('ui', ui.exports['.'].import));
  const { createElement } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const home = { id: 'home', label: 'Home', href: '#home', 'aria-current': 'page', count: 0 };
  const html = renderToString(
    createElement(exported.NavList, {
      label: 'Workspace',
      items: [
        home,
        { kind: 'group', id: 'tools', label: 'Tools', items: [] },
        {
          kind: 'collapsible-group',
          id: 'closed',
          label: 'Closed',
          count: 4,
          signal: { state: 'live', text: 'Voting live' },
          items: [{ id: 'secret', label: 'Secret', href: '#secret' }]
        },
        {
          kind: 'collapsible-group',
          id: 'open',
          label: 'Open',
          defaultOpen: true,
          items: [
            {
              id: 'draft',
              label: 'Draft',
              href: '#draft',
              lang: 'en-GB',
              hrefLang: 'es-ES',
              tag: { children: 'New' },
              warning: 'Needs attention'
            }
          ]
        }
      ]
    })
  );
  assert.match(html, /^<nav aria-label="Workspace" class="eg-nav-list /);
  assert.match(html, /<a href="#home" aria-current="page" class="eg-surface [^"]*bg-surface-2/);
  assert.match(
    html,
    /aria-hidden="true" class="[^"]*inset-0[^"]*border-s-\[length:calc\(var\(--space-1\)\*0\.625\)\][^"]*border-bg-flood/
  );
  const currentClass = html.match(/<a href="#home"[^>]*class="([^"]+)"/)?.[1] ?? '';
  assert.match(currentClass, /border-transparent/);
  assert.match(currentClass, /shadow-edge/);
  assert.match(currentClass, /bg-\[image:var\(--gradient-sheen\)\]/);
  assert.doesNotMatch(currentClass, /border-border-hairline|shadow-\[var\(--shadow-edge\),var\(--shadow-elev-1\)\]/);
  assert.doesNotMatch(html, /group-hover\/nav-link:opacity-100/);
  assert.match(html, /aria-labelledby="[^"]+-caption-1"/);
  assert.match(html, /aria-expanded="false"/);
  assert.match(html, /aria-controls="[^"]+" aria-expanded="true"/);
  assert.match(html, /eg-status-dot/);
  assert.match(html, /Voting live/);
  assert.match(html, /eg-badge/);
  assert.match(html, /Needs attention/);
  assert.match(html, /<a href="#draft"[^>]*\blang="en-GB"[^>]*\bhreflang="es-ES"/i);
  assert.match(html, /text-nav-count[^\"]*text-fg-muted/);
  assert.match(html, /min-w-\[calc\(var\(--space-1\)\*7\.5\)\]/);
  assert.doesNotMatch(html, /min-h-\[calc\(var\(--space-1\)\*13\.75\)\]/);
  assert.doesNotMatch(html, /Secret|role="(?:menu|tree|tab)|eg-menu|aria-selected/);
  const { JSDOM } = await import('jsdom');
  const mixed = new JSDOM(
    renderToString(
      createElement(exported.NavList, {
        label: 'Mixed entries',
        items: [
          { ...home, 'aria-current': undefined },
          { kind: 'action', id: 'alerts', label: 'Alerts', 'aria-current': 'true', onSelect: () => undefined }
        ]
      })
    )
  );
  try {
    const { document } = mixed.window;
    const action = document.querySelector('li > button[type="button"]');
    assert.equal(action?.getAttribute('aria-current'), 'true');
    assert.ok(action.classList.contains('eg-surface'));
    assert.equal(action.getAttribute('href'), null);
    assert.ok(action.firstElementChild.classList.contains('group-aria-[current=true]/nav-link:block'));
    assert.ok(document.querySelector('li > a[href="#home"]'));
  } finally {
    mixed.window.close();
  }
  for (const name of ['useNavList', 'navListLinkVariants', 'navListTriggerVariants', 'navListActionVariants']) {
    assert.equal(Object.hasOwn(exported, name), false, `${name} stays internal`);
  }
});

test('LanguageSwitcher ships named native destinations and their static CSS without private exports', async () => {
  const exported = await import(artifact('ui', ui.exports['.'].import));
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { JSDOM } = await import('jsdom');
  assert.equal(typeof exported.LanguageSwitcher, 'function');
  assert.equal(exported.useLanguageSwitcher, undefined);
  assert.equal(exported.languageSwitcherVariants, undefined);
  const html = renderToStaticMarkup(
    createElement(exported.LanguageSwitcher, {
      label: 'Language',
      items: [
        { href: '/en', label: 'English', lang: 'en-GB', 'aria-current': 'true' },
        { href: '/fr', label: 'French', lang: 'en-GB', hrefLang: 'fr-FR' }
      ]
    })
  );
  const dom = new JSDOM(html);
  try {
    const group = dom.window.document.querySelector('div.eg-language-switcher[role="group"][aria-label="Language"]');
    assert.ok(group?.classList.contains('eg-surface'));
    const attributes = ['href', 'lang', 'hreflang', 'aria-current', 'target'];
    assert.deepEqual(
      [...group.querySelectorAll('ul > li > a.eg-chip')].map((a) => [
        a.textContent,
        ...attributes.map((key) => a.getAttribute(key))
      ]),
      [
        ['English', '/en', 'en-GB', 'en-GB', 'true', null],
        ['French', '/fr', 'en-GB', 'fr-FR', null, null]
      ]
    );
    assert.equal(group.querySelectorAll('svg[aria-hidden="true"]').length, 1);
  } finally {
    dom.window.close();
  }
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  assert.ok(css.includes(String.raw`.group-aria-\[current\=true\]\/language-link\:block`));
  assert.ok(css.includes(String.raw`.forced-colors\:group-focus-visible\/language-link\:underline`));
  assert.match(css, /\.min-w-14\s*\{[^}]*min-width:\s*var\(--space-14[,)]/);
  assert.match(css, /\.wrap-anywhere\s*\{[^}]*overflow-wrap:\s*anywhere/);
  assert.doesNotMatch(css, /\.eg-language-switcher\s*\{/);
});

test('transition utility guard accepts only the exact approved emitted selectors', () => {
  for (const selector of [
    '.transition-none',
    '.transition-colors',
    '.transition-opacity',
    '.transition-transform',
    '.transition-shadow',
    String.raw`.transition-\[background-color\,border-color\]`,
    String.raw`.transition-\[border-color\,box-shadow\]`,
    String.raw`.transition-\[color\,background-color\,border-color\]`,
    String.raw`.transition-\[translate\,background-color\]`,
    String.raw`.transition-\[border-color\,color\]`,
    String.raw`.transition-\[translate\]`,
    String.raw`.transition-\[opacity\,translate\]`,
    String.raw`.transition-\[color\,background-color\,border-color\,box-shadow\,scale\]`,
    String.raw`.transition-\[width\]`,
    String.raw`.motion-reduce\:transition-none`
  ]) {
    assert.doesNotMatch(`${selector} { transition-property: none; }`, unapprovedTransitionUtility, selector);
  }
});

test('transition utility guard rejects unrelated named and arbitrary transitions', () => {
  for (const selector of [
    '.transition-all',
    '.transition-width',
    '.transition-colors-extra',
    '.transition-opacity-extra',
    '.transition-none-extra',
    '.transition-transform-extra',
    '.transition-shadow-extra',
    String.raw`.transition-\[all\]`,
    String.raw`.transition-\[width\,opacity\]`,
    String.raw`.transition-\[width\]extra`,
    String.raw`.transition-\[background-color\,border-color\,opacity\]`,
    String.raw`.transition-\[border-color\,box-shadow\,opacity\]`,
    String.raw`.transition-\[translate\,background-color\,width\]`,
    String.raw`.transition-\[translate\,background-color\]extra`,
    String.raw`.transition-\[border-color\,color\,width\]`,
    String.raw`.transition-\[border-color\,color\]extra`,
    String.raw`.transition-\[translate\,width\]`,
    String.raw`.transition-\[translate\]extra`,
    String.raw`.transition-\[opacity\,translate\,width\]`,
    String.raw`.transition-\[opacity\,translate\]extra`,
    String.raw`.transition-\[color\,background-color\,border-color\,box-shadow\,scale\,width\]`,
    String.raw`.transition-\[color\,background-color\,border-color\,box-shadow\,scale\]extra`
  ]) {
    assert.throws(
      () => assert.doesNotMatch(`${selector} { transition-property: all; }`, unapprovedTransitionUtility),
      { code: 'ERR_ASSERTION' },
      selector
    );
  }
});

test('Toggle ships its exact token-backed pressed, focus, reset and reduced-motion utilities', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  for (const selector of [
    String.raw`.data-\[state\=on\]\:bg-surface-3`,
    String.raw`.data-\[state\=on\]\:bg-\[image\:var\(--gradient-sheen\)\]`,
    String.raw`.data-\[state\=on\]\:border-border-hairline-strong`,
    String.raw`.group-data-\[state\=on\]\/toggle\:text-fg-brand-raised`,
    String.raw`.active\:scale-97`,
    String.raw`.data-disabled\:opacity-45`,
    String.raw`.motion-reduce\:active\:scale-100`,
    String.raw`.motion-reduce\:transition-none`
  ]) {
    assert.ok(css.includes(selector), `Missing Toggle utility ${selector}`);
  }
  for (const token of [
    'gradient-sheen',
    'shadow-edge-strong',
    'shadow-elev-1',
    'shadow-focus',
    'duration-fast',
    'duration-press',
    'ease-out',
    'ease-snappy'
  ]) {
    assert.ok(css.includes(`var(--${token})`), token);
  }
  const press = cssBlock(css, /\.active\\:scale-97:active\s*\{/);
  assert.match(press, /--tw-scale-x:\s*97%/);
  assert.match(press, /--tw-scale-y:\s*97%/);
  assert.match(press, /scale:\s*var\(--tw-scale-x\)\s+var\(--tw-scale-y\)/);
  assert.match(css, /box-sizing:\s*border-box/);
  assert.match(css, /padding-block:\s*var\(--space-0\)/);
  assert.doesNotMatch(css, /\.eg-toggle\s*[,{]/, 'Root marker is not a separate visual engine');
});

test('Chip ships its exact token-backed pill, pressed, focus, press and reduced-motion utilities', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const rule = (selector) => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return cssBlock(utilities, new RegExp(`${escaped}[^{]*\\{`));
  };
  assert.match(
    rule(String.raw`.\[background\:var\(--gradient-sheen\)\,var\(--color-surface-1\)\]`),
    /background:\s*var\(--gradient-sheen\),\s*var\(--color-surface-1\)\s*;/
  );
  assert.match(
    rule(String.raw`.hover\:\[background\:var\(--gradient-sheen\)\,var\(--color-surface-2\)\]`),
    /background:\s*var\(--gradient-sheen\),\s*var\(--color-surface-2\)\s*;/
  );
  assert.match(
    rule(String.raw`.data-\[state\=on\]\:\[background\:var\(--gradient-chip-active\)\,var\(--color-surface-1\)\]`),
    /background:\s*var\(--gradient-chip-active\),\s*var\(--color-surface-1\)\s*;/
  );
  assert.match(
    rule(String.raw`.data-\[state\=on\]\:shadow-\[var\(--shadow-edge-strong\)\,var\(--shadow-glow-base\)\]`),
    /--tw-shadow:\s*var\(--shadow-edge-strong\),\s*var\(--shadow-glow-base\)\s*;/
  );
  assert.match(rule(String.raw`.data-\[state\=on\]\:border-state-selected\/60`), /color-mix\(/);
  assert.match(rule(String.raw`.active\:scale-\[\.97\]`), /scale:\s*\.97\s*;/);
  // The on-state shadow is emitted after the plain focus ring, so the on+focus rule restores it.
  const focus = css.indexOf(String.raw`.focus-visible\:shadow-focus:focus-visible`);
  const on = css.indexOf(String.raw`.data-\[state\=on\]\:shadow-\[var\(--shadow-edge-strong\)`);
  const onFocus = css.indexOf(String.raw`.data-\[state\=on\]\:focus-visible\:shadow-focus`);
  assert.ok(focus > -1 && on > focus && onFocus > on, 'On+focus ring must follow the on-state shadow');
  const reducedMotion = cssBlock(utilities, /@media \(prefers-reduced-motion: reduce\)\s*\{/);
  assert.match(
    cssBlock(reducedMotion, /\.motion-reduce\\:active\\:translate-none:active\s*\{/),
    /translate:\s*none\s*;/
  );
  assert.match(cssBlock(reducedMotion, /\.motion-reduce\\:active\\:scale-none:active\s*\{/), /scale:\s*none\s*;/);
  for (const selector of [
    String.raw`.pointer-coarse\:min-h-14`,
    String.raw`.active\:translate-y-px`,
    String.raw`.active\:duration-\[var\(--duration-press\)\]`,
    String.raw`.active\:ease-\[var\(--ease-snappy\)\]`,
    String.raw`.duration-\[var\(--duration-fast\)\]`,
    String.raw`.ease-\[var\(--ease-out\)\]`,
    String.raw`.hover\:border-border-hairline-strong`,
    String.raw`.disabled\:opacity-45`,
    '.shadow-edge',
    '.transition-colors'
  ]) {
    assert.ok(css.includes(selector), `Missing Chip utility ${selector}`);
  }
  assert.doesNotMatch(utilities, /\.eg-chip[^{]*\{/, 'Chip has no stylesheet: its marker adds no utility rule');
  // Link-mode current state (v0.3, #576): recipe R1 ships under the attribute value each utility names, the current
  // paint follows the hover rules, the focus ring follows the current edge shadow and the forced-colours outline
  // follows outline-none.
  const escapeClass = (name) => '.' + name.replace(/[^\w-]/g, '\\$&');
  const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const expectedFocus = focusShadowFromTheme();
  const block = (selector, within = utilities) => cssBlock(within, new RegExp(`${escapeRegExp(selector)}\\s*\\{`));
  const position = (selector) => {
    const index = css.indexOf(selector);
    assert.ok(index > -1, `Missing Chip selector ${selector}`);
    return index;
  };
  const hover = (token) => position(`${escapeClass(token)}:hover`);
  const ringAt = position(String.raw`.focus-visible\:shadow-focus:focus-visible`);
  const noneAt = position(String.raw`.focus-visible\:outline-none:focus-visible`);
  for (const value of ['page', 'true']) {
    const attribute = `[aria-current="${value}"]`;
    const named = (utility, suffix = attribute) => `${escapeClass(`aria-[current=${value}]:${utility}`)}${suffix}`;
    const paint = [
      ['border-state-selected', /border-color:\s*var\(--color-state-selected[,)]/],
      [
        '[background:var(--gradient-chip-active),var(--color-surface-1)]',
        /background:\s*var\(--gradient-chip-active\),\s*var\(--color-surface-1\)\s*;/
      ],
      ['shadow-[var(--shadow-edge-strong)]', /--tw-shadow:\s*var\(--shadow-edge-strong\)\s*;/],
      ['shadow-[var(--shadow-edge-strong)]', /box-shadow:[^;}]*var\(--tw-shadow\)/],
      ['text-fg-default', /color:\s*var\(--color-fg-default[,)]/]
    ];
    for (const [utility, declaration] of paint) {
      assert.match(block(named(utility)), declaration, `${value} ${utility}`);
      // Every rule of this class carries the attribute value it names and nothing else.
      const suffixes = [
        ...css.matchAll(
          new RegExp(
            `${escapeRegExp(escapeClass(`aria-[current=${value}]:${utility}`))}(?![\\w\\\\-])([^\\s{,]*)\\s*[{,]`,
            'g'
          )
        )
      ].map((match) => match[1]);
      assert.deepEqual([...new Set(suffixes)], [attribute], `${value} ${utility} selectors`);
    }
    const compound = block(named('focus-visible:shadow-focus', `${attribute}:focus-visible`));
    assert.match(compound, expectedFocus);
    assert.match(compound, /box-shadow:[^;}]*var\(--tw-shadow\)/);
    // Cascade: the plain ring, then the current edge shadow, then the compound ring that restores it on focus.
    const edgeAt = position(named('shadow-[var(--shadow-edge-strong)]'));
    const compoundAt = position(named('focus-visible:shadow-focus', `${attribute}:focus-visible`));
    assert.ok(ringAt < edgeAt && edgeAt < compoundAt, `The ${value} focus ring must follow the current edge shadow`);
    // A hovered current chip keeps its own paint: the current rules follow the hover rules.
    for (const [hovered, utility] of [
      ['hover:border-border-hairline-strong', 'border-state-selected'],
      [
        'hover:[background:var(--gradient-sheen),var(--color-surface-2)]',
        '[background:var(--gradient-chip-active),var(--color-surface-1)]'
      ],
      ['hover:text-fg-default', 'text-fg-default']
    ]) {
      assert.ok(position(named(utility)) > hover(hovered), `The ${value} paint must follow ${hovered}`);
    }
  }
  // The current paint exists only behind the attribute: no unscoped utility carries it.
  for (const name of ['border-state-selected', 'shadow-\\[var\\(--shadow-edge-strong\\)\\]']) {
    assert.doesNotMatch(css, new RegExp(`(?<!\\\\:)\\.${name}\\s*[,{]`), name);
  }
  const forcedBlocks = [...utilities.matchAll(/@media\s*\(forced-colors:\s*active\)\s*\{/g)]
    .map(({ index }) => cssBlock(utilities.slice(index), /@media\s*\(forced-colors:\s*active\)\s*\{/))
    .join('\n');
  for (const [prefix, suffix] of [
    ['forced-colors:focus-visible:', ':focus-visible'],
    ['forced-colors:aria-[current=page]:', '[aria-current="page"]'],
    ['forced-colors:aria-[current=true]:', '[aria-current="true"]']
  ]) {
    for (const [utility, declaration] of [
      ['outline-solid', /outline-style:\s*solid\s*;/],
      ['outline-(length:--focus-width)', /outline-width:\s*var\(--focus-width\)\s*;/],
      ['outline-[color:Highlight]', /outline-color:\s*highlight\s*;/i]
    ]) {
      const selector = `${escapeClass(`${prefix}${utility}`)}${suffix}`;
      assert.match(
        block(selector, forcedBlocks),
        declaration,
        `${prefix}${utility} sits in the forced-colors media block`
      );
      assert.ok(position(selector) > noneAt, `${prefix}${utility} must follow outline-none`);
    }
  }
});

test('SocialLinks ships static collection utilities and native SSR composition without a second visual engine', async () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  for (const selector of ['.list-none', '.shrink-0', '.text-label-eyebrow', '.font-display', '.text-fg-secondary']) {
    assert.ok(utilities.includes(selector), `Missing SocialLinks utility ${selector}`);
  }
  assert.match(utilities, /font-size:\s*var\(--text-label-eyebrow[,)]/);
  for (const gap of [1, 2, 3, 4]) {
    assert.match(utilities, new RegExp(`gap:\\s*var\\(--space-${gap}[,)]`));
  }
  assert.doesNotMatch(utilities, /\.eg-social(?:__\w+)?\s*\{/);
  const { SocialLinks, Icon } = await import(artifact('ui', ui.exports['.'].import));
  const { createElement } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const items = [
    {
      id: 'github',
      href: 'https://example.org/profile',
      label: 'Project GitHub',
      icon: createElement(Icon, { name: 'github' }),
      external: true,
      rel: 'me NOOPENER me'
    }
  ];
  const html = renderToString(createElement(SocialLinks, { items, inline: true, gap: 1 }));
  assert.match(html, /eg-social/);
  assert.match(html, /<ul[^>]*role="list"[^>]*aria-label="Social profiles"/);
  assert.match(html, /<li[^>]*><a[^>]*href="https:\/\/example.org\/profile"/);
  assert.match(html, /target="_blank"/);
  assert.match(html, /rel="me NOOPENER noreferrer"/);
  assert.match(html, /Project GitHub \(opens in a new tab\)/);
  assert.doesNotMatch(html, /<button|role="button"|aria-label="Project GitHub"/);
  assert.equal(renderToString(createElement(SocialLinks, { items: [] })), '');
  const ghost = renderToString(createElement(SocialLinks, { items, variant: 'ghost', size: 'md', caption: null }));
  assert.doesNotMatch(ghost, /eg-social__label/);
  assert.match(ghost, /size-10/);
});

test('ChipGroup ships wrapping layout, the selected check cue and disabled/motion guards from its CVA source', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  assert.match(cssBlock(utilities, /\.flex-wrap\s*\{/), /flex-wrap:\s*wrap/);
  assert.match(cssBlock(utilities, /\.gap-2\s*\{/), /gap:\s*var\(--space-2\)/);
  for (const selector of [
    String.raw`.group-data-\[state\=on\]\/item\:w-3\.5`,
    String.raw`.group-data-\[state\=on\]\/item\:opacity-100`,
    String.raw`.transition-\[width\,margin\,opacity\,transform\]`,
    String.raw`.disabled\:cursor-not-allowed`,
    String.raw`.disabled\:active\:translate-none`,
    String.raw`.disabled\:active\:scale-none`,
    String.raw`.motion-reduce\:transition-none`
  ]) {
    assert.ok(utilities.includes(selector), `Missing ChipGroup utility ${selector}`);
  }
  // #221: the selected underline was replaced by a decorative check.
  assert.ok(!utilities.includes(String.raw`.data-\[state\=on\]\:underline`), 'Selected underline must not ship');
  assert.doesNotMatch(css, /\.eg-chip-group[^{]*\{/, 'Root marker adds no painted panel');
  const source = readFileSync(resolve(root, 'packages/ui/src/styles/compiled.css'), 'utf8');
  assert.ok(source.includes('@source "../molecules/chip-group/types.ts";'));
});

test('Tabs publishes only its approved API and ships static molecule utilities', async () => {
  const exported = await import(artifact('ui', ui.exports['.'].import));
  assert.equal(typeof exported.Tabs, 'function');
  assert.match(exported.tabsVariants(), /\beg-tabs\b/);
  for (const name of [
    'useTabs',
    'TabsList',
    'TabsTrigger',
    'TabsContent',
    'tabsActionsRowVariants',
    'tabsActionsVariants',
    'tabsListVariants',
    'tabsTriggerVariants',
    'tabsCountVariants',
    'tabsPanelVariants'
  ]) {
    assert.equal(exported[name], undefined, name);
  }
  const entry = readFileSync(artifact('ui', ui.exports['.'].types), 'utf8');
  assert.match(entry, /TabsItem/);
  assert.match(entry, /TabsProps/);
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const rule = (selector) => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return cssBlock(utilities, new RegExp(`${escaped}\\s*\\{`));
  };
  for (const selector of [
    String.raw`.p-0\.75`,
    String.raw`.min-h-8\.5`,
    String.raw`.\[scrollbar-width\:none\]`,
    String.raw`.rounded-\[calc\(var\(--radius-md\)---spacing\(0\.75\)\)\]`,
    String.raw`.data-\[state\=active\]\:after\:bg-state-selected`,
    String.raw`.data-\[state\=active\]\:after\:shadow-\[var\(--shadow-state-indicator\)\]`,
    '.isolate',
    '.border-transparent',
    String.raw`.data-\[state\=active\]\:border-border-brand`,
    String.raw`.data-\[state\=active\]\:bg-state-selected-surface`,
    String.raw`.data-\[state\=active\]\:before\:content-\[\'\'\]`,
    String.raw`.data-\[state\=active\]\:before\:pointer-events-none`,
    String.raw`.data-\[state\=active\]\:before\:absolute`,
    String.raw`.data-\[state\=active\]\:before\:inset-0`,
    String.raw`.data-\[state\=active\]\:before\:-z-10`,
    String.raw`.data-\[state\=active\]\:before\:rounded-\[inherit\]`,
    String.raw`.data-\[state\=active\]\:before\:bg-border-brand`,
    String.raw`.motion-reduce\:after\:transition-none`,
    String.raw`.focus-visible\:inset-ring-focus-ring`,
    String.raw`.bg-status-danger\/14`
  ]) {
    assert.ok(utilities.includes(selector), `Missing Tabs utility ${selector}`);
  }
  assert.match(utilities, /scrollbar-width:\s*none/);
  assert.match(utilities, /border-radius:\s*calc\(var\(--radius-md\)\s*-\s*[^;]+\)/);
  assert.match(rule('.isolate'), /isolation:\s*isolate\s*;/);
  assert.match(rule('.border-transparent'), /border-color:\s*transparent\s*;/);
  assert.match(
    rule(String.raw`.data-\[state\=active\]\:after\:bg-state-selected[data-state="active"]::after`),
    /background-color:\s*var\(--color-state-selected[,)]/
  );
  assert.match(
    rule(
      String.raw`.data-\[state\=active\]\:after\:shadow-\[var\(--shadow-state-indicator\)\][data-state="active"]::after`
    ),
    /--tw-shadow:\s*var\(--shadow-state-indicator\)\s*;/
  );
  assert.match(
    rule(String.raw`.data-\[state\=active\]\:border-border-brand[data-state="active"]`),
    /border-color:\s*var\(--color-border-brand[,)]/
  );
  assert.match(
    rule(String.raw`.data-\[state\=active\]\:bg-state-selected-surface[data-state="active"]`),
    /background-color:\s*var\(--color-state-selected-surface[,)]/
  );
  assert.match(
    rule(String.raw`.data-\[state\=active\]\:before\:bg-border-brand[data-state="active"]::before`),
    /background-color:\s*var\(--color-border-brand[,)]/
  );
  const active = css.indexOf(String.raw`.data-\[state\=active\]\:shadow-\[var\(--shadow-edge-strong\)`);
  const activeFocus = css.indexOf(String.raw`.data-\[state\=active\]\:focus-visible\:shadow-focus`);
  assert.ok(active > -1 && activeFocus > active, 'Focused active segment must retain the focus shadow');
  assert.doesNotMatch(utilities, /\.eg-tabs[^\s]*\s*\{/, 'No Tabs stylesheet or legacy part recipes in utilities');
});

test('UI publishes its stable declaration entry and reachable internal declarations', (context) => {
  assert.equal(ui.exports['.'].types, './dist/index.d.ts');
  assert.equal(ui.types, ui.exports['.'].types);
  const entry = artifact('ui', ui.exports['.'].types);
  const dist = dirname(entry);
  assert.ok(!existsSync(resolve(dist, 'src/index.d.ts')), 'Fresh build must not retain the mis-rooted entry');
  const pending = [entry];
  const visited = new Set();
  while (pending.length) {
    const file = pending.pop();
    if (visited.has(file)) {
      continue;
    }
    visited.add(file);
    const source = readFileSync(file, 'utf8');
    assert.ok(source.trim(), `Empty declaration: ${file}`);
    const info = ts.preProcessFile(source, true);
    for (const reference of [...info.importedFiles, ...info.referencedFiles]) {
      const specifier = reference.fileName;
      if (!specifier.startsWith('.')) {
        continue;
      }
      const base = resolve(dirname(file), specifier.replace(/\.js$/, ''));
      const dependency = [base, `${base}.d.ts`, resolve(base, 'index.d.ts')].find(
        (candidate) => candidate.endsWith('.d.ts') && existsSync(candidate) && statSync(candidate).isFile()
      );
      assert.ok(dependency, `Unresolved internal declaration: ${file} -> ${specifier}`);
      assert.ok(!relative(dist, dependency).startsWith('..'), `Declaration escapes dist: ${dependency}`);
      pending.push(dependency);
    }
  }
  assert.ok(visited.size > 1, 'Public entry must link to component declarations');
  context.diagnostic(`Checked ${visited.size} reachable declaration files`);
});

test('UI ships Select token recipes, Radix geometry and precise state utilities', async () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const rule = (selector) =>
    cssBlock(utilities, new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\{`));
  for (const [selector, declaration] of [
    ['.min-h-11', /min-height:\s*calc\(var\(--space-1\) \* 11\)/],
    ['.min-h-9', /min-height:\s*calc\(var\(--space-1\) \* 9\)/],
    ['.pl-3', /padding-left:\s*var\(--space-3\)/],
    ['.pr-10', /padding-right:\s*var\(--space-10\)/],
    [String.raw`.py-1\.5`, /padding-block:\s*calc\(var\(--space-1\) \* 1\.5\)/],
    ['.border-solid', /border-style:\s*solid/],
    [String.raw`.border-\(length\:--border-width\)`, /border-width:\s*var\(--border-width\)/],
    [String.raw`.min-w-\[var\(--radix-select-trigger-width\)\]`, /min-width:\s*var\(--radix-select-trigger-width\)/],
    [
      String.raw`.max-h-\[var\(--radix-select-content-available-height\)\]`,
      /max-height:\s*var\(--radix-select-content-available-height\)/
    ],
    ['.transition-colors', /transition-property:\s*color, background-color, border-color/],
    [String.raw`.duration-\[var\(--duration-fast\)\]`, /transition-duration:\s*var\(--duration-fast\)/],
    [
      String.raw`.font-\(weight\:--text-body-default--font-weight\)`,
      /font-weight:\s*var\(--text-body-default--font-weight\)/
    ]
  ]) {
    assert.match(rule(selector), declaration, selector);
  }
  for (const text of [
    'var(--shadow-well)',
    'var(--shadow-focus)',
    'var(--shadow-edge-strong)',
    'var(--shadow-elev-3)',
    'var(--blur-overlay)',
    'var(--focus-width)',
    'var(--color-focus-ring-inverse',
    'data-highlighted',
    'data-disabled',
    'data-placeholder',
    'data-state="open"',
    'backdrop-filter: none',
    'color-mix(in oklab, var(--color-fg-default',
    '6%',
    'saturate(150%)'
  ]) {
    assert.ok(css.includes(text), `Missing Select CSS ${text}`);
  }
  assert.match(utilities, /prefers-reduced-transparency:\s*reduce/);
  const reduce = cssBlock(utilities, /@media \(prefers-reduced-motion: reduce\)\s*\{/);
  assert.match(reduce, /motion-reduce\\:transition-none/);
  assert.doesNotMatch(utilities, /\.eg-select(?:-content)?\s*\{/, 'Select has no stylesheet');
  const exported = await import(artifact('ui', ui.exports['.'].import));
  assert.ok(exported.Select, 'Select must be public');
  for (const name of ['selectTriggerVariants', 'selectContentVariants', 'selectItemVariants', 'useSelect']) {
    assert.equal(exported[name], undefined, `${name} must remain private`);
  }
  const types = readFileSync(resolve(root, 'packages/ui/dist/atoms/select/types.d.ts'), 'utf8');
  for (const name of ['SelectProps', 'SelectOption', 'SelectSize']) {
    assert.ok(types.includes(`type ${name}`), `${name} must be declared`);
  }
});

test('UI ships Dropzone token geometry, native resets and attribute-driven colors without preflight', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const rule = (selector) =>
    cssBlock(utilities, new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\{`));
  for (const [selector, declaration] of [
    ['.min-w-24', /min-width:\s*var\(--space-24\)/],
    ['.min-h-24', /min-height:\s*var\(--space-24\)/],
    ['.min-h-14', /min-height:\s*var\(--space-14\)/],
    [String.raw`.gap-1\.5`, /gap:\s*calc\(var\(--space-1\)\s*\*\s*1\.5\)/],
    [String.raw`.gap-2\.5`, /gap:\s*calc\(var\(--space-1\)\s*\*\s*2\.5\)/],
    ['.border-dashed', /border-style:\s*dashed/],
    ['.bg-none', /background-image:\s*none/],
    [String.raw`.\[box-shadow\:none\]`, /box-shadow:\s*none/],
    ['.transition-colors', /transition-property:[^;]*background-color[^;]*border-color[^;]*;/],
    [
      String.raw`.data-\[state\=over\]\:border-border-brand[data-state="over"]`,
      /\[data-state=["']?over["']?\][\s\S]*border-color:\s*var\(--color-border-brand/
    ],
    [
      String.raw`.data-\[state\=over\]\:bg-alpha-red-07[data-state="over"]`,
      /background-color:\s*var\(--color-alpha-red-07/
    ],
    [String.raw`.data-\[state\=over\]\:text-fg-default[data-state="over"]`, /color:\s*var\(--color-fg-default/],
    [String.raw`.focus-visible\:shadow-focus:focus-visible`, focusShadowDeclaration],
    [String.raw`.disabled\:opacity-45:disabled`, /opacity:\s*(?:45%|0\.45)/],
    [String.raw`.motion-reduce\:transition-none`, /transition-property:\s*none/]
  ]) {
    assert.match(rule(selector), declaration, selector);
  }
  assert.ok(utilities.includes('.flex-row') && utilities.includes('.flex-col'));
  assert.ok(utilities.includes(String.raw`.disabled\:pointer-events-none`));
  assert.ok(utilities.includes(String.raw`.disabled\:cursor-not-allowed`));
});

test('Field public build renders linked descriptions and Slider invalid semantics without Tailwind', async () => {
  const { Field, Input, Slider } = await import(artifact('ui', ui.exports['.'].import));
  const { createElement } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const { JSDOM } = await import('jsdom');
  const html = renderToString(
    createElement(Field, {
      label: 'Post',
      hint: 'Hint',
      error: 'Shorten the post',
      counter: { value: 294, max: 280 },
      readout: '294 characters',
      aside: createElement('a', { href: '#posting' }, 'Posting guide'),
      children: createElement(Input, { id: 'post', 'aria-describedby': 'external external' })
    })
  );
  const dom = new JSDOM(`<p id="external">External guidance</p>${html}`);
  try {
    const document = dom.window.document;
    const field = document.querySelector('.eg-field');
    const input = document.getElementById('post');
    assert.equal(field.tagName, 'DIV');
    assert.equal(field.getAttribute('data-state'), 'invalid');
    assert.equal(field.querySelector('label').htmlFor, input.id);
    assert.equal(field.querySelector('output').getAttribute('for'), input.id);
    assert.equal(input.getAttribute('aria-invalid'), 'true');
    assert.deepEqual(
      input
        .getAttribute('aria-describedby')
        .split(' ')
        .map((id) => document.getElementById(id).textContent),
      ['External guidance', 'Shorten the post', '294 / 280', 'Posting guide']
    );
    const aside = field.querySelector('[data-field-aside]');
    assert.equal(input.getAttribute('aria-describedby').split(' ').at(-1), aside.id);
    assert.equal(aside.querySelector('a').getAttribute('href'), '#posting');
    assert.equal(input.compareDocumentPosition(aside), document.defaultView.Node.DOCUMENT_POSITION_FOLLOWING);
    assert.equal(field.querySelector('[aria-live], [role="alert"]'), null);
  } finally {
    dom.window.close();
  }
  const sliderDOM = new JSDOM(
    renderToString(
      createElement(Field, {
        label: 'Ring size',
        error: 'Too large',
        children: createElement(Slider, { label: 'Ring size', defaultValue: 56 })
      })
    )
  );
  try {
    const document = sliderDOM.window.document;
    const slider = document.querySelector('[role="slider"]');
    assert.equal(slider.getAttribute('aria-invalid'), 'true');
    assert.equal(document.getElementById(slider.getAttribute('aria-describedby')).textContent, 'Too large');
  } finally {
    sliderDOM.window.close();
  }
});

test('ShortcutRecorder ships native Field relationships and its scanned layout without exposing private helpers', async () => {
  const uiModule = await import(artifact('ui', ui.exports['.'].import));
  const { createElement } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const { JSDOM } = await import('jsdom');
  assert.equal(typeof uiModule.ShortcutRecorder, 'function');
  for (const name of [
    'useShortcutRecorder',
    'shortcutRecorderVariants',
    'shortcutRecorderStatusVariants',
    'shortcutRecorderKeysVariants',
    'shortcutRecorderActionsVariants'
  ]) {
    assert.equal(Object.hasOwn(uiModule, name), false, name);
  }
  const dom = new JSDOM(
    renderToString(
      createElement(uiModule.Field, {
        label: 'Quick menu shortcut',
        hint: 'Use an available binding.',
        error: 'Already reserved.',
        aside: 'Escape cancels recording.',
        children: createElement(uiModule.ShortcutRecorder, {
          id: 'packed-record',
          size: 'sm',
          defaultValue: { modifiers: ['ctrl', 'shift'], key: 'k' }
        })
      })
    )
  );
  try {
    const document = dom.window.document;
    const root = document.querySelector('.eg-shortcut-recorder');
    const [record, clear] = root.querySelectorAll('button');
    assert.equal(record.id, 'packed-record');
    assert.equal(document.querySelector('label').htmlFor, record.id);
    assert.deepEqual([record.type, clear.type], ['button', 'button']);
    assert.equal(record.getAttribute('aria-invalid'), 'true');
    assert.ok(record.classList.contains('size-8'));
    assert.ok(clear.classList.contains('min-h-10'));
    assert.equal(clear.textContent, 'Clear shortcut');
    assert.equal(clear.hasAttribute('aria-describedby'), false);
    const status = root.querySelector('[role="status"]');
    assert.equal(status.getAttribute('aria-live'), 'polite');
    assert.equal(status.getAttribute('aria-atomic'), 'true');
    const keycaps = [...status.querySelectorAll('kbd')];
    assert.deepEqual(
      keycaps.map(({ textContent }) => textContent),
      ['Ctrl', 'Shift', 'K']
    );
    for (const keycap of keycaps) {
      assert.ok(keycap.classList.contains('px-1') && keycap.classList.contains('py-0'));
    }
    assert.deepEqual(
      record
        .getAttribute('aria-describedby')
        .split(' ')
        .map((id) => document.getElementById(id)),
      [document.querySelector('.eg-field-message'), document.querySelector('[data-field-aside]'), status]
    );
    assert.match(document.querySelector('.eg-field-message').textContent, /Already reserved\./);
    assert.doesNotMatch(document.body.textContent, /Use an available binding\./);
  } finally {
    dom.window.close();
  }
  const source = readFileSync(resolve(root, 'packages/ui/src/styles/compiled.css'), 'utf8');
  assert.match(source, /^@source "\.\.\/molecules\/shortcut-recorder\/types\.ts";$/m);
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  for (const [utility, declaration] of [
    ['flex', /display:\s*flex;/],
    ['min-w-0', /min-width:\s*var\(--space-0\);/],
    ['flex-wrap', /flex-wrap:\s*wrap;/],
    ['items-start', /align-items:\s*flex-start;/],
    ['flex-col', /flex-direction:\s*column;/],
    ['items-center', /align-items:\s*center;/],
    ...[1, 2, 3, 4].map((step) => [`gap-${step}`, new RegExp(`gap:\\s*var\\(--space-${step}\\);`)])
  ]) {
    assert.match(cssBlock(utilities, new RegExp(`\\.${utility}\\s*\\{`)), declaration, utility);
  }
  assert.doesNotMatch(css, /\.eg-shortcut-recorder[\w-]*\s*\{/, 'No ShortcutRecorder stylesheet rules');
});

test('UI ships Field layout, description tones and single-opacity disabled selectors', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const rule = (selector) =>
    cssBlock(utilities, new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[^\\{]*\\{`));
  assert.match(rule(String.raw`.grid-cols-\[auto_1fr\]`), /grid-template-columns:\s*auto 1fr/);
  assert.match(rule('.gap-1\\.5'), /gap:\s*calc\(var\(--space-1\)\s*\*\s*1\.5\)/);
  const fieldDisabled = 'group-has-[:is(:disabled,[data-disabled]):not([data-field-aside]_*)]:opacity-45';
  const selector = '.' + fieldDisabled.replace(/[^\w-]/g, '\\$&');
  const disabled = rule(
    selector + ':is(:where(.group):has(:is(:is(:disabled, [data-disabled]):not([data-field-aside] *))) *)'
  );
  assert.match(disabled, /opacity:\s*(?:0?\.45|45%)\s*;/);
  assert.match(rule(String.raw`.data-\[state\=over\]\:text-status-danger`), /color:\s*var\(--color-status-danger[,)]/);
  assert.match(
    rule(String.raw`.font-\[var\(--text-body-muted--font-weight\)\]`),
    /font-weight:\s*var\(--text-body-muted--font-weight[,)]/
  );
  assert.ok(utilities.includes(String.raw`.pointer-coarse\:min-h-14`));
  assert.match(utilities, /@media\s*\(pointer:\s*coarse\)/);
  assert.doesNotMatch(utilities, /\.eg-field[^\{]*\{/, 'Field marker is not a second visual engine');
});

test('UI ships the Stat Material card, figure recipes and highlight utilities without preflight', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const rule = (selector) =>
    cssBlock(utilities, new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\{`));
  for (const [selector, declaration] of [
    [
      '.text-display-stat',
      /font-size:\s*var\(--text-display-stat[,)][\s\S]*line-height:\s*var\(--tw-leading,\s*var\(--text-display-stat--line-height[,)]/
    ],
    ['.text-display-stat-sm', /font-size:\s*var\(--text-display-stat-sm[,)]/],
    ['.tabular-nums', /font-variant-numeric:/],
    ['.rounded-lg', /border-radius:\s*var\(--radius-lg[,)]/],
    ['.bg-surface-1', /background-color:\s*var\(--color-surface-1[,)]/],
    [String.raw`.bg-\[image\:var\(--gradient-sheen\)\]`, /background-image:\s*var\(--gradient-sheen\)/],
    [
      String.raw`.shadow-\[var\(--shadow-edge\)\,var\(--shadow-elev-1\)\]`,
      /--tw-shadow:\s*var\(--shadow-edge\),\s*var\(--shadow-elev-1\)/
    ],
    [String.raw`.gap-1\.5`, /gap:\s*calc\(var\(--space-1\)\s*\*\s*1\.5\)/],
    [String.raw`.py-2\.5`, /padding-block:\s*calc\(var\(--space-1\)\s*\*\s*2\.5\)/],
    [String.raw`.transition-\[border-color\,box-shadow\]`, /transition-property:\s*border-color,\s*box-shadow/],
    [String.raw`.duration-\[var\(--duration-base\)\]`, /transition-duration:\s*var\(--duration-base\)/],
    [String.raw`.ease-\[var\(--ease-out\)\]`, /transition-timing-function:\s*var\(--ease-out\)/],
    [
      String.raw`.data-\[state\=highlighted\]\:border-border-brand[data-state="highlighted"]`,
      /border-color:\s*var\(--color-border-brand[,)]/
    ],
    [
      String.raw`.data-\[state\=highlighted\]\:shadow-\[var\(--shadow-edge\)\,var\(--shadow-glow-base\)\][data-state="highlighted"]`,
      /--tw-shadow:\s*var\(--shadow-edge\),\s*var\(--shadow-glow-base\)/
    ],
    [
      String.raw`.group-data-\[state\=highlighted\]\/stat\:text-fg-brand-raised:is(:where(.group\/stat)[data-state="highlighted"] *)`,
      /color:\s*var\(--color-fg-brand-raised[,)]/
    ],
    [
      String.raw`.data-\[state\=unavailable\]\:text-fg-muted[data-state="unavailable"]`,
      /color:\s*var\(--color-fg-muted[,)]/
    ],
    [String.raw`.motion-reduce\:transition-none`, /transition-property:\s*none/]
  ]) {
    assert.match(rule(selector), declaration, selector);
  }
  assert.ok(utilities.includes('.sr-only'), 'Stat no-data text needs the sr-only utility');
  assert.doesNotMatch(css, /\.eg-stat-(?:label|value|delta)\s*\{/, 'Stat part markers carry no stylesheet rules');
});

test('PageHeader ships compact typography and intrinsic layout without marker paint', async () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const rule = (selector) =>
    cssBlock(utilities, new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\{`));
  assert.match(
    rule(String.raw`.basis-\[calc\(var\(--space-24\)\*3\)\]`),
    /flex-basis:\s*calc\(var\(--space-24\)\s*\*\s*3\)/
  );
  assert.match(rule('.text-heading-small'), /font-size:\s*var\(--text-heading-small[,)]/);
  assert.match(
    rule('.text-heading-small'),
    /font-weight:\s*var\(--tw-font-weight,\s*var\(--text-heading-small--font-weight[,)]/
  );
  assert.match(
    rule('.text-label-eyebrow'),
    /letter-spacing:\s*var\(--tw-tracking,\s*var\(--text-label-eyebrow--letter-spacing[,)]/
  );
  assert.match(rule('.gap-x-6'), /column-gap:\s*var\(--space-6[,)]/);
  assert.match(rule('.gap-y-4'), /row-gap:\s*var\(--space-4[,)]/);
  assert.match(rule('.gap-3'), /gap:\s*var\(--space-3[,)]/);
  assert.match(rule('.items-start'), /align-items:\s*flex-start/);
  assert.match(rule('.flex-none'), /flex:\s*none/);
  assert.match(rule('.flex-1'), /flex:\s*1/);
  assert.match(rule('.text-body-default'), /font-size:\s*var\(--text-body-default[,)]/);
  assert.match(rule('.text-fg-secondary'), /color:\s*var\(--color-fg-secondary[,)]/);
  assert.match(rule('.wrap-anywhere'), /overflow-wrap:\s*anywhere/);
  assert.doesNotMatch(utilities, /\.eg-page-header\s*[,{]/);
  const { PageHeader, Button, ButtonGroup, IconButton } = await import(artifact('ui', ui.exports['.'].import));
  const { createElement } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const minimal = renderToString(createElement(PageHeader, { title: 'Projects' }));
  assert.match(minimal, /<header[^>]*eg-page-header/);
  assert.match(minimal, /<h1[^>]*>Projects<\/h1>/);
  assert.doesNotMatch(minimal, /title=|role=|tabindex=|aria-live=|<p\b|eg-button-group/);
  const grouped = renderToString(
    createElement(PageHeader, {
      title: 'Projects',
      eyebrow: 'Workspace',
      level: 2,
      actions: createElement(ButtonGroup, {
        variant: 'spaced',
        children: [
          createElement(Button, { key: 'import', children: 'Import' }),
          createElement(Button, { key: 'new', children: 'New project' })
        ]
      })
    })
  );
  assert.match(grouped, /<p[^>]*>Workspace<\/p><h2[^>]*>Projects<\/h2>/);
  assert.equal((grouped.match(/role="group"/g) ?? []).length, 1);
  const single = renderToString(
    createElement(PageHeader, {
      title: 'Projects',
      actions: createElement(Button, { asChild: true, children: createElement('a', { href: '#new' }, 'New project') })
    })
  );
  assert.match(single, /<a[^>]*href="#new"/);
  assert.doesNotMatch(single, /role="group"/);
  const combined = renderToString(
    createElement(PageHeader, {
      title: 'Projects',
      eyebrow: 'Workspace',
      lede: 'Browse projects',
      leadingAction: createElement(IconButton, {
        label: 'Open navigation',
        icon: createElement('svg'),
        asChild: true,
        children: createElement('a', { href: '#navigation' })
      }),
      actions: createElement(ButtonGroup, {
        variant: 'spaced',
        label: 'Project actions',
        children: [
          createElement(Button, { key: 'import', children: 'Import' }),
          createElement(Button, { key: 'new', children: 'New project' })
        ]
      })
    })
  );
  assert.match(combined, /<a[^>]*href="#navigation"/);
  assert.ok(combined.indexOf('Open navigation') < combined.indexOf('Workspace'));
  assert.ok(combined.indexOf('Workspace') < combined.indexOf('>Projects</h1>'));
  assert.ok(combined.indexOf('>Projects</h1>') < combined.indexOf('Browse projects'));
  assert.ok(combined.indexOf('Browse projects') < combined.indexOf('role="group"'));
  assert.doesNotMatch(combined, /leadingAction=|lede=|aria-describedby=/i);
});

test('ListItem ships compound layout, state Material and native empty focus utilities', async () => {
  const exported = await import(artifact('ui', ui.exports['.'].import));
  for (const name of [
    'ListItem',
    'ListItemActions',
    'ListItemBody',
    'ListItemContent',
    'ListItemFooter',
    'ListItemLeading',
    'ListItemMedia',
    'ListItemMeta',
    'ListItemTitle',
    'ListItemTrailing'
  ]) {
    assert.equal(typeof exported[name], 'function', `${name} is a plain component without a ref API`);
  }
  assert.equal(exported.listItemVariants, undefined, 'ListItem recipes remain internal');
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const selectors = [
    String.raw`.data-\[state\=new\]\:bg-\[image\:var\(--gradient-post-new\)\]`,
    String.raw`.data-\[state\=failed\]\:border-status-danger\/40`,
    String.raw`.data-\[state\=dragging\]\:border-dashed`,
    String.raw`.group-data-\[state\=dragging\]\/list-item\:opacity-50`,
    String.raw`.group-data-\[state\=done\]\/list-item\:text-fg-muted`,
    String.raw`.group-data-\[state\=off\]\/list-item\:text-fg-secondary`,
    String.raw`.data-\[state\=empty\]\:focus-visible\:shadow-focus`,
    String.raw`.data-\[state\=empty\]\:disabled\:opacity-45`,
    String.raw`.data-\[variant\=row\]\:flex-wrap`,
    String.raw`.group-data-\[variant\=compact\]\/list-item\:text-label-default`,
    String.raw`.data-\[variant\=editorial\]\:flex-row`,
    String.raw`.data-\[variant\=editorial-divided\]\:min-h-11`,
    String.raw`.data-\[variant\=editorial-divided\]\:data-\[state\=default\]\:bg-none`,
    String.raw`.data-\[variant\=editorial-divided\]\:data-\[state\=default\]\:shadow-none`,
    String.raw`.data-\[variant\=editorial-divided\]\:data-\[state\=default\]\:border-b`,
    String.raw`.data-\[state\=default\]\:data-\[variant\=editorial\]\:\[\&\:is\(a\)\]\:hover\:border-border-brand`,
    String.raw`.data-\[state\=default\]\:data-\[variant\=editorial-divided\]\:\[\&\:is\(a\)\]\:hover\:bg-surface-2`,
    String.raw`.data-\[variant\=editorial\]\:\[\&\:is\(a\)\]\:focus-visible\:shadow-focus`,
    String.raw`.data-\[variant\=editorial\]\:duration-\(--duration-fast\)`,
    String.raw`.data-\[variant\=editorial\]\:ease-\(--ease-out\)`,
    String.raw`.data-\[variant\=editorial\]\:motion-reduce\:transition-none`,
    String.raw`.data-\[variant\=editorial\]\:\[\&\:is\(a\)\]\:no-underline`,
    String.raw`.data-\[variant\=editorial-divided\]\:\[\&\:is\(a\)\]\:no-underline`,
    String.raw`.group-data-\[size\=sm\]\/list-item\:w-\[var\(--space-16\)\]`
  ];
  for (const state of ['done', 'off', 'empty']) {
    for (const reset of ['bg-transparent', 'bg-none', 'shadow-none']) {
      selectors.push(`.data-\\[state\\=${state}\\]\\:${reset}`);
    }
  }
  for (const selector of selectors) {
    assert.ok(css.includes(selector), `Missing ListItem utility ${selector}`);
  }
  assert.match(css, /calc\(var\(--space-20\)\s*\+\s*var\(--space-2\)\)/);
  assert.doesNotMatch(css, /\.eg-list-item(?:__[a-z]+)?\s*[{,]/, 'Markers are not a separate visual engine');
});

test('ButtonGroup ships static spacing, wrapping, logical child corners and focus stacking', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const source = readFileSync(resolve(root, 'packages/ui/src/styles/compiled.css'), 'utf8');
  assert.match(source, /@source "\.\.\/molecules\/\*\*\/types\.ts"/);
  for (const selector of [
    '.inline-flex',
    '.items-stretch',
    '.flex-wrap',
    '.flex-nowrap',
    '.gap-3',
    String.raw`.gap-0\.5`,
    String.raw`.\*\:not-first\:rounded-s-sm`,
    String.raw`.\*\:not-last\:rounded-e-sm`,
    String.raw`.\*\:focus-visible\:relative`,
    String.raw`.\*\:focus-visible\:z-raised`
  ]) {
    assert.ok(utilities.includes(selector), `Missing ButtonGroup utility ${selector}`);
  }
  const rule = (selector) =>
    cssBlock(utilities, new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[^\\{]*\\{`));
  assert.match(rule('.gap-3'), /gap:\s*var\(--space-3\)/);
  assert.match(rule(String.raw`.gap-0\.5`), /gap:\s*calc\(var\(--space-1\)\s*\*\s*0\.5\)/);
  const start = rule(String.raw`.\*\:not-first\:rounded-s-sm`);
  const end = rule(String.raw`.\*\:not-last\:rounded-e-sm`);
  assert.match(start, /border-start-start-radius:\s*var\(--radius-sm(?:,\s*3\.2px)?\)/);
  assert.match(start, /border-end-start-radius:\s*var\(--radius-sm(?:,\s*3\.2px)?\)/);
  assert.match(end, /border-start-end-radius:\s*var\(--radius-sm(?:,\s*3\.2px)?\)/);
  assert.match(end, /border-end-end-radius:\s*var\(--radius-sm(?:,\s*3\.2px)?\)/);
  assert.match(start, /:not\(:first-child\)/);
  assert.match(end, /:not\(:last-child\)/);
  assert.match(rule(String.raw`.\*\:focus-visible\:relative`), /position:\s*relative/);
  assert.match(rule(String.raw`.\*\:focus-visible\:z-raised`), /z-index:\s*var\(--z-index-raised,\s*10\)\s*;/);
  assert.ok(
    utilities.indexOf(String.raw`.\*\:not-first\:rounded-s-sm`) > utilities.indexOf('.rounded-md'),
    'Parent child-corner utilities must follow the atom radius utility'
  );
  assert.doesNotMatch(css, /\.eg-button-group\s*[,{]/, 'No separate visual engine');
});

test('UI ships SearchTrigger token geometry, coarse targets and attribute-driven states without preflight', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const rule = (selector) =>
    cssBlock(utilities, new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\{`));
  for (const [selector, declaration] of [
    ['.min-w-48', /min-width:\s*calc\(var\(--space-1\)\s*\*\s*48\)/],
    ['.min-h-10', /min-height:\s*var\(--space-10\)/],
    ['.w-10', /width:\s*var\(--space-10\)/],
    ['.h-auto', /height:\s*auto/],
    ['.ps-3', /padding-inline-start:\s*var\(--space-3\)/],
    ['.pe-2', /padding-inline-end:\s*var\(--space-2\)/],
    ['.ms-auto', /margin-inline-start:\s*auto/],
    [
      String.raw`.pointer-coarse\:min-h-14`,
      /min-height:\s*(?:var\(--space-14\)|var\(--spacing-14\)|calc\(var\(--space-1\)\s*\*\s*14\))/
    ],
    [
      String.raw`.pointer-coarse\:w-14`,
      /width:\s*(?:var\(--space-14\)|var\(--spacing-14\)|calc\(var\(--space-1\)\s*\*\s*14\))/
    ],
    [String.raw`.transition-\[border-color\,color\]`, /transition-property:\s*border-color,\s*color\s*;/],
    [String.raw`.enabled\:hover\:border-border-brand:enabled:hover`, /border-color:\s*var\(--color-border-brand/],
    [String.raw`.enabled\:hover\:text-fg-secondary:enabled:hover`, /color:\s*var\(--color-fg-secondary/],
    [
      String.raw`.font-\[var\(--text-body-default--font-weight\)\]`,
      /font-weight:\s*var\(--text-body-default--font-weight\)/
    ],
    [String.raw`.disabled\:opacity-45:disabled`, /opacity:\s*(?:45%|0\.45)/],
    [String.raw`.motion-reduce\:transition-none`, /transition-property:\s*none/]
  ]) {
    assert.match(rule(selector), declaration, selector);
  }
  const coarse = cssBlock(utilities, /@media\s*\(pointer:\s*coarse\)\s*\{/);
  assert.ok(
    coarse.includes(String.raw`.pointer-coarse\:min-h-14`) && coarse.includes(String.raw`.pointer-coarse\:w-14`)
  );
  assert.ok(utilities.includes(String.raw`.focus-visible\:shadow-focus:focus-visible`));
  // Legacy .eg-search keeps its components-layer defaults; utilities win by layer order.
  assert.ok(css.indexOf('.eg-search{') < css.indexOf('@layer utilities'));
});

test('UI ships PhotoFrame declarations and native utility resets', async () => {
  const exported = await import(artifact('ui', ui.exports['.'].import));
  assert.equal(typeof exported.PhotoFrame, 'function');
  assert.equal(exported.usePhotoFrame, undefined);
  assert.equal(exported.photoFrameRootVariants, undefined);
  const declarations = readFileSync(artifact('ui', './dist/atoms/photo-frame/types.d.ts'), 'utf8');
  for (const name of [
    'PhotoFrameProps',
    'PhotoFrameRatio',
    'PhotoFrameVariant',
    'PhotoFrameFocalPoint',
    'PhotoFrameFit',
    'PhotoFrameCaptionPlacement'
  ]) {
    assert.match(declarations, new RegExp(`export (?:declare )?type ${name}\\b`));
  }
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  for (const selector of [
    '.object-cover',
    '.object-contain',
    '.object-center',
    '.object-left-top',
    '.object-right-top',
    '.object-left-bottom',
    '.object-right-bottom',
    '.h-full',
    '.min-h-0',
    '.filter-none',
    '.inset-auto',
    '.overflow-visible',
    String.raw`.motion-reduce\:rotate-none`
  ]) {
    assert.ok(utilities.includes(selector), `Missing PhotoFrame utility ${selector}`);
  }
  assert.ok(css.indexOf('.eg-photo{') < css.indexOf('@layer utilities'));
});

const chromeMissing = !existsSync(chromePath) && 'Chrome not installed';

test('PhotoFrame native CSS layout and paint', { skip: chromeMissing }, async (context) => {
  const { PhotoFrame } = await import(artifact('ui', ui.exports['.'].import));
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const tokenCss = readFileSync(artifact('tokens', tokens.exports['./tokens.css']), 'utf8');
  const swatch = (fill) =>
    `data:image/svg+xml,${encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="40"><rect width="20" height="40" fill="${fill}"/></svg>`
    )}`;
  const sampleProps = { src: swatch('white'), loading: 'eager', imageCaption: 'Studio', captionPlacement: 'overlay' };
  const photo = (id, props) =>
    renderToStaticMarkup(createElement(PhotoFrame, { ...sampleProps, id, alt: id, ...props }));
  const markup = [
    photo('short'),
    photo('below', { captionPlacement: 'below' }),
    photo('framed', { src: swatch('black'), variant: 'framed', fit: 'contain' }),
    photo('portrait', { variant: 'accented', ratio: 'portrait' }),
    photo('neutral', { ratio: 'portrait' }),
    photo('thin', { ratio: 20 }),
    photo('long', {
      dir: 'rtl',
      lang: 'en-GB',
      fit: 'contain',
      focalPoint: 'top',
      src: 'data:image/png,invalid',
      imageCaption: 'The colour workshop photograph shows the studio and its neighbourhood gallery. '.repeat(5)
    }),
    photo('rtl', { dir: 'rtl' }),
    '<figure class="eg-photo eg-photo--square"><img class="eg-photo__img" alt="Legacy"></figure>'
  ].join('');
  const temporary = mkdtempSync(join(tmpdir(), 'egdev-photo-frame-browser-'));
  try {
    await withPilotBrowser(temporary, async ({ page, evaluate, product }) => {
      context.diagnostic(product);
      const viewport = (width, height) =>
        page('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
      await viewport(1440, 900);
      const { frameTree } = await page('Page.getFrameTree');
      const host = `<main data-eg-register="pulso" style="max-width:320px">${markup}</main>`;
      await page('Page.setDocumentContent', {
        frameId: frameTree.frame.id,
        html: `<!doctype html><style>${tokenCss}</style><style>${css}</style>${host}`
      });
      const read = (id) =>
        evaluate(`(() => {
        const figure = document.getElementById(${JSON.stringify(id)});
        const media = figure.firstElementChild, image = figure.querySelector('img');
        const caption = figure.lastElementChild, label = caption.firstElementChild;
        const rect = (node) => node.getBoundingClientRect().toJSON();
        const paint = (node) => getComputedStyle(node);
        const rim = getComputedStyle(media, '::after');
        const dot = getComputedStyle(label, '::before');
        const { backgroundColor, backgroundImage, borderColor, boxShadow, rotate, scale } = paint(media);
        return {
          figure: rect(figure), image: rect(image), label: rect(label),
          frame: [backgroundColor, backgroundImage, borderColor, boxShadow, rotate],
          scale,
          dot: [dot.content, dot.width, dot.height, dot.rotate, dot.backgroundColor],
          rim: [rim.content, rim.display, rim.boxShadow, rim.borderColor, rim.pointerEvents],
          filter: paint(image).filter, fit: paint(image).objectFit, focalPoint: paint(image).objectPosition,
          text: [paint(label).color, paint(label).backgroundColor, paint(label).backgroundImage],
          captionRotate: paint(caption).rotate, selection: paint(label).userSelect,
          uncut: label.scrollWidth <= label.clientWidth && label.scrollHeight <= label.clientHeight,
          loaded: image.complete && image.naturalWidth > 0, failed: image.complete && image.naturalWidth === 0
        };
      })()`);
      const channels = (color) => color.match(/[\d.]+/g).map((value) => Number(value) / 255);
      const assertContrast = ({ text: [ink, fill, sheen] }, matte = false) => {
        if (matte) {
          assert.deepEqual([fill, sheen], ['rgba(0, 0, 0, 0.62)', 'none']);
          const lightest = composite('#000000', 0.62, '#ffffff');
          assert.ok(contrast(channels(ink), lightest) >= 4.5, `${ink} on the matte over white`);
          return;
        }
        assert.match(fill, /^rgb\(/, 'label fill must be opaque');
        const gradient = sheen.match(/rgba\((\d+), (\d+), (\d+), ([\d.]+)\)/);
        const backing = gradient
          ? composite(
              gradient.slice(1, 4).map((value) => Number(value) / 255),
              Number(gradient[4]),
              channels(fill)
            )
          : channels(fill);
        assert.ok(contrast(channels(ink), backing) >= 4.5, `${ink} on ${fill} / ${sheen}`);
      };
      const assertNeutral = async (sample) => {
        assert.deepEqual(sample.frame, (await read('neutral')).frame);
        assert.equal(sample.filter, 'none');
        assert.match(sample.frame[3], /inset/);
        const layers = (sample.frame[3].match(/rgba?\([^)]*\)/g) ?? []).filter((color) => !color.endsWith(', 0)'));
        assert.equal(layers.length, 3, 'light edge plus two visible shadows');
        assert.equal(sample.frame[4], 'none');
      };
      const register = (value) => evaluate(`document.documentElement.dataset.egRegister = '${value}'`);
      const preferences = (...names) =>
        page('Emulation.setEmulatedMedia', {
          features: names.map((name) => ({ name, value: name === 'forced-colors' ? 'active' : 'reduce' }))
        });
      await context.test('PF6-02: short and RTL overlay, shallow fallback and zoomed long reflow', async () => {
        const short = await read('short');
        const below = await read('below');
        assert.ok(short.label.bottom <= short.image.bottom && short.label.top > short.image.top);
        assert.equal(short.image.height, below.image.height);
        assert.ok(short.figure.bottom >= short.image.bottom);
        assert.ok((await read('rtl')).label.left > short.image.left + short.image.width / 2);
        const thin = await read('thin');
        assert.ok(thin.label.top > thin.image.bottom);
        await viewport(390, 844);
        for (const zoom of [2, 4]) {
          await evaluate(`document.body.style.zoom = ${zoom}`);
          const long = await read('long');
          assert.ok(long.label.top > long.image.top && long.label.bottom > long.image.bottom);
          assert.ok(long.uncut && long.label.right <= long.figure.right && long.figure.bottom >= long.label.bottom);
          assert.ok(Math.abs(long.image.height / long.image.width - 0.75) < 0.01);
          assert.deepEqual([long.fit, long.focalPoint], ['contain', '50% 0%']);
        }
      });
      await evaluate("document.body.style.zoom = ''; window.scrollTo(0, 0)");
      await context.test('PF6-03: Pulso-only additive rim/glow with legacy and missing token fallbacks', async () => {
        for (const value of ['', 'unknown']) {
          await register(value);
          const sample = await read('portrait');
          await assertNeutral(sample);
          assert.equal(sample.rim[0], 'none');
        }
        await register('pulso');
        const pulso = await read('portrait');
        assert.equal(pulso.rim[0], '""');
        assert.notEqual(pulso.rim[2], 'none');
        await assertNeutral(pulso);
        assert.equal(pulso.rim[3], 'rgba(255, 0, 54, 0.22)');
        assert.equal(pulso.rim[4], 'none');
        assert.equal((await read('neutral')).rim[0], 'none');
        assert.notEqual(
          await evaluate("getComputedStyle(document.querySelector('.eg-photo--square img')).filter"),
          'none'
        );
        await evaluate("document.documentElement.style.setProperty('--shadow-pulso-glow', 'initial')");
        const missing = await read('portrait');
        assert.equal(missing.rim[2], 'none');
        await assertNeutral(missing);
        await evaluate("document.documentElement.style.removeProperty('--shadow-pulso-glow')");
      });
      await context.test('PF7: scoped caption matte and framed rest and hover with preserved fallback', async () => {
        await register('pulso');
        for (const [width, rotation] of [
          [861, '2deg'],
          [860, '1.5deg'],
          [390, '1.5deg']
        ]) {
          await viewport(width, 844);
          const framed = await read('framed');
          assert.equal(framed.frame[4], rotation);
          assert.equal(framed.captionRotate, 'none');
          assert.notEqual(framed.selection, 'none');
        }
        assert.deepEqual((await read('short')).dot, ['""', '8px', '8px', '45deg', 'rgb(255, 0, 54)']);
        assert.equal((await read('below')).dot[0], 'none');
        await evaluate("document.querySelector('#framed').scrollIntoView()");
        const point = await evaluate(`(() => {
          const r = document.querySelector('#framed img').getBoundingClientRect();
          return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
        })()`);
        await page('Input.dispatchMouseEvent', { type: 'mouseMoved', ...point });
        assert.equal(await evaluate("document.querySelector('#framed > div').matches(':hover')"), true);
        const fine = await evaluate("matchMedia('(hover: hover) and (pointer: fine)').matches");
        await evaluate(`new Promise(resolve => requestAnimationFrame(() => {
          const media = document.querySelector('#framed > div');
          getComputedStyle(media).rotate;
          Promise.all(media.getAnimations().map(animation => animation.finished)).then(() => resolve(true));
        }))`);
        const hovered = await read('framed');
        assert.deepEqual([hovered.frame[4], hovered.scale], fine ? ['0deg', '1.01'] : ['1.5deg', 'none']);
        assert.equal(hovered.captionRotate, 'none');
        for (const value of ['', 'pulso']) {
          await register(value);
          if (!value) {
            const app = await read('framed');
            assert.deepEqual([app.frame[4], app.scale], ['2deg', 'none']);
          }
          for (const id of ['short', 'framed', 'long']) {
            const sample = await read(id);
            assert.equal(id === 'long' ? sample.failed : sample.loaded, true, id);
            assertContrast(sample, value === 'pulso');
          }
        }
        await preferences('prefers-reduced-motion', 'prefers-reduced-transparency');
        assert.equal((await read('framed')).frame[4], 'none');
        const reduced = await read('portrait');
        assert.equal(reduced.rim[1], 'none');
        await assertNeutral(reduced);
        assertContrast(reduced);
        await preferences('forced-colors');
        const forced = await read('portrait');
        assert.equal(forced.rim[1], 'none');
        assertContrast(forced);
      });
    });
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
});

const storybook = resolve(root, 'storybook-static');
const storybookMissing = !existsSync(join(storybook, 'index.html')) && 'Run pnpm storybook-build first';

test('NavList A3/A6: computed current paint and live Controls', {
  skip: chromeMissing || storybookMissing
}, async (context) => {
  const temporary = mkdtempSync(join(tmpdir(), 'egdev-nav-list-browser-'));
  try {
    await withBuiltDocs(storybook, (origin) =>
      withPilotBrowser(temporary, async ({ page, evaluate, product }) => {
        await page('Emulation.setDeviceMetricsOverride', {
          width: 1280,
          height: 900,
          deviceScaleFactor: 1,
          mobile: false
        });
        await page('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
        const load = async (path, selector) => {
          await page('Page.navigate', { url: origin + path });
          await evaluate(`new Promise((resolve, reject) => {
            const ready = () => document.querySelector(${JSON.stringify(selector)});
            if (ready()) { resolve(); return; }
            const watch = new MutationObserver(() => {
              if (ready()) { watch.disconnect(); clearTimeout(timeout); resolve(); }
            });
            watch.observe(document, { childList: true, subtree: true, attributes: true });
            const timeout = setTimeout(() => {
              watch.disconnect();
              reject(Error('Missing ' + ${JSON.stringify(selector)} + ' at ' + location.pathname + location.search));
            }, 8000);
          })`);
          await evaluate('document.fonts.ready.then(() => true)');
        };
        const story = (name) => `/iframe.html?id=molecules-navlist--${name}&viewMode=story`;
        const inspect = (selector) =>
          evaluate(`(() => {
            const row = document.querySelector(${JSON.stringify(selector)});
            const style = getComputedStyle(row);
            const marker = getComputedStyle(row.querySelector('span[aria-hidden="true"]'));
            return {
              paint: [style.color, style.backgroundColor, style.backgroundImage, style.borderTopWidth,
                style.borderTopColor, style.borderRadius, style.boxShadow],
              typography: [style.fontFamily, style.fontSize, style.fontWeight, style.lineHeight, style.letterSpacing],
              marker: [marker.display, marker.borderInlineStartWidth, marker.borderInlineStartColor,
                marker.borderRadius, marker.pointerEvents],
              sides: [marker.borderLeftWidth, marker.borderRightWidth],
              size: [row.offsetWidth, row.offsetHeight],
              focus: [style.outlineStyle, style.outlineWidth],
              motion: style.transitionProperty
            };
          })()`);
        const button = 'nav button[aria-current="true"]';
        const cleared = 'nav button:not([aria-current])';
        const anchor = 'nav a[aria-current="page"]';
        await load(story('current-page'), anchor);
        const link = await inspect(anchor);
        await load(story('section-actions'), button);
        const current = await inspect(button);
        assert.deepEqual(current.paint, link.paint);
        assert.deepEqual(current.typography, link.typography);
        assert.deepEqual(current.marker, link.marker);
        assert.notEqual(current.paint[2], 'none', 'Current retains the sheen');
        assert.equal(current.paint[3], '1px');
        assert.equal(current.marker[0], 'block');
        assert.equal(current.marker[1], '2px');
        assert.equal(current.marker[4], 'none');
        assert.equal(current.motion, 'none');

        const opening = 'nav li:first-child button';
        const rest = await inspect(cleared);
        assert.notEqual(rest.paint[0], current.paint[0], 'Only current rows use the current foreground at rest');
        assert.deepEqual(rest.paint.slice(1, 4), ['rgba(0, 0, 0, 0)', 'none', '0px']);
        assert.equal(rest.marker[0], 'none');
        // Headless Chrome reports hover:none even for CDP mouse input. Emulate the
        // hover-capable branch on its already compiled media rules, not on row styles.
        if (!(await evaluate("matchMedia('(hover: hover)').matches"))) {
          const emulated = await evaluate(`(() => {
            let count = 0;
            const visit = (rules) => {
              for (const rule of rules) {
                if (rule instanceof CSSMediaRule && rule.conditionText === '(hover: hover)') {
                  rule.media.mediaText = 'all';
                  count++;
                }
                if (rule.cssRules) visit(rule.cssRules);
              }
            };
            for (const sheet of document.styleSheets) {
              if (!sheet.href || new URL(sheet.href).origin === location.origin) visit(sheet.cssRules);
            }
            return count;
          })()`);
          assert.ok(emulated > 0, 'Compiled hover media rules are present');
          context.diagnostic('Hover media capability emulated; pointer dispatched through Chrome');
        }
        async function hover(selector) {
          const point = await evaluate(`(() => {
            const { x, y, height } = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();
            return { x: x + 20, y: y + height / 2 };
          })()`);
          await page('Input.dispatchMouseEvent', { type: 'mouseMoved', ...point });
          await evaluate('new Promise(requestAnimationFrame)');
          assert.equal(await evaluate(`document.querySelector(${JSON.stringify(selector)}).matches(':hover')`), true);
          return inspect(selector);
        }
        assert.deepEqual((await hover(button)).paint, current.paint);
        assert.deepEqual((await hover(cleared)).paint.slice(0, 4), [...current.paint.slice(0, 2), 'none', '0px']);
        await page('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 0, y: 0 });
        async function press(key, code, windowsVirtualKeyCode) {
          const event = { key, code, windowsVirtualKeyCode };
          const text = key === 'Enter' ? '\r' : undefined;
          await page('Input.dispatchKeyEvent', { ...event, type: text ? 'keyDown' : 'rawKeyDown', text });
          await page('Input.dispatchKeyEvent', { ...event, type: 'keyUp' });
        }
        await press('Tab', 'Tab', 9);
        assert.equal(await evaluate(`document.activeElement.matches(${JSON.stringify(opening)})`), true);
        assert.equal((await inspect(opening)).focus[0], 'solid');
        await press('Tab', 'Tab', 9);
        await press('Enter', 'Enter', 13);
        assert.equal(await evaluate('document.activeElement.getAttribute("aria-current")'), 'true');
        const removed = await inspect(opening);
        assert.deepEqual(removed.paint, rest.paint);
        assert.equal(removed.marker[0], 'none');
        await press('Tab', 'Tab', 9);
        assert.equal(await evaluate('document.activeElement.hasAttribute("aria-current")'), false);
        await press(' ', 'Space', 32);
        assert.equal(await evaluate('document.activeElement.getAttribute("aria-current")'), 'true');
        await evaluate(
          "document.querySelector('nav').dir = 'rtl'; document.querySelector('nav').style.inlineSize = '24px';"
        );
        const narrow = await inspect(button);
        assert.deepEqual(current.sides, ['2px', '0px']);
        assert.deepEqual(narrow.sides, ['0px', '2px']);
        assert.ok(
          narrow.size.every((value) => value >= 24),
          'Narrow action meets the 24px compact target'
        );
        await page('DOM.enable');
        await page('CSS.enable');
        const { root: document } = await page('DOM.getDocument');
        const { nodeId } = await page('DOM.querySelector', {
          nodeId: document.nodeId,
          selector: button + ' > .truncate'
        });
        const { fonts } = await page('CSS.getPlatformFontsForNode', { nodeId });
        for (const zoom of [2, 4]) {
          await evaluate(`document.body.style.zoom = ${zoom}`);
          const truncated = await evaluate(`(() => {
            const label = document.querySelector(${JSON.stringify(button + ' > .truncate')});
            return getComputedStyle(label).textOverflow === 'ellipsis' && label.scrollWidth > label.clientWidth;
          })()`);
          assert.ok(truncated, `Only the label overflows at ${zoom * 100}% CSS zoom`);
          assert.ok((await inspect(button)).size.every((value) => value >= 24));
        }
        context.diagnostic(
          JSON.stringify({ product, viewport: '1280×900 DPR 1', theme: 'default dark', current, fonts })
        );

        await load('/index.html?path=/story/molecules-navlist--section-actions', '#control-label');
        const widgets = await evaluate(`(() => {
          const label = document.querySelector('#control-label');
          const rows = [...label.closest('table').querySelectorAll('tbody tr')];
          const controls = Object.fromEntries(rows.map((row) => [
            row.cells[0]?.textContent.trim().replace(/\\s*\\*$/, ''), Boolean(row.querySelector('input, select, textarea'))
          ]));
          return [label.type, label.value, controls.items, controls.onNavigate, controls.onSelect ?? null];
        })()`);
        assert.ok(['text', 'textarea'].includes(widgets[0]), 'label has a text editor');
        assert.deepEqual(widgets.slice(1), ['Settings', false, false, null]);
      })
    );
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
});

test('PhotoFrame live Storybook controls (PF6-05)', { skip: chromeMissing || storybookMissing }, async (context) => {
  const temporary = mkdtempSync(join(tmpdir(), 'egdev-photo-frame-controls-'));
  try {
    await withBuiltDocs(storybook, (origin) =>
      withPilotBrowser(temporary, async ({ page, evaluate, product }) => {
        context.diagnostic(product);
        await page('Page.navigate', { url: `${origin}/index.html?path=/story/atoms-photoframe--default` });
        const selects = await evaluate(`new Promise((resolve) => {
          const inspect = () => ['captionPlacement', 'variant'].map((name) => {
            const select = document.querySelector('select#control-' + name);
            return select ? [...select.options].filter((option) => !option.disabled).map((option) => option.text) : null;
          });
          const timer = setInterval(() => {
            const rows = inspect();
            if (rows.every(Boolean)) { clearInterval(timer); resolve(rows); }
          }, 50);
          setTimeout(() => { clearInterval(timer); resolve(inspect()); }, 8000);
        })`);
        context.diagnostic(`Extracted widget options: ${JSON.stringify(selects)}`);
        assert.deepEqual(
          selects.map((options) => options?.sort()),
          [
            ['below', 'overlay'],
            ['accented', 'default', 'framed']
          ]
        );
      })
    );
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
});

test('UI ships PullQuote quote recipes, logical filet and measure without preflight', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const rule = (selector) =>
    cssBlock(utilities, new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\{`));
  for (const [selector, declaration] of [
    [
      '.text-quote-pull',
      /font-size:\s*var\(--text-quote-pull[,)][\s\S]*line-height:[^;]*--text-quote-pull--line-height/
    ],
    [
      '.text-quote-display',
      /font-size:\s*var\(--text-quote-display[,)][\s\S]*line-height:[^;]*--text-quote-display--line-height/
    ],
    ['.max-w-quote-pull', /max-width:\s*var\(--container-quote-pull[,)]/],
    ['.max-w-none', /max-width:\s*none/],
    [
      String.raw`.border-s-\[length\:calc\(var\(--border-width\)\*2\)\]`,
      /border-inline-start-width:\s*calc\(var\(--border-width\)\s*\*\s*2\)/
    ],
    ['.border-fg-brand-default', /border-color:\s*var\(--color-fg-brand-default/],
    [String.raw`.ps-4\.5`, /padding-inline-start:\s*calc\(var\(--space-1\)\s*\*\s*4\.5\)/],
    [String.raw`.py-0\.5`, /padding-block:\s*calc\(var\(--space-1\)\s*\*\s*0\.5\)/],
    ['.gap-3', /gap:\s*var\(--space-3\)/],
    [String.raw`.gap-5\.5`, /gap:\s*calc\(var\(--space-1\)\s*\*\s*5\.5\)/],
    ['.text-fg-brand-raised', /color:\s*var\(--color-fg-brand-raised/],
    ['.uppercase', /text-transform:\s*uppercase/]
  ]) {
    assert.match(rule(selector), declaration, selector);
  }
  // Physical left filet/inset utilities would keep a second border in RTL.
  for (const selector of [String.raw`.border-l-\[length\:calc`, String.raw`.pl-4\.5`]) {
    assert.equal(utilities.includes(selector), false, `${selector} must not ship`);
  }
});

test('Menu ships its public declarations, shared overlay and owned geometry utilities', async () => {
  const exported = await import(artifact('ui', ui.exports['.'].import));
  assert.equal(typeof exported.Menu, 'function');
  assert.equal(typeof exported.menuVariants, 'function');
  for (const name of ['useMenu', 'menuItemVariants', 'menuIconVariants', 'Entries', 'EntryContent']) {
    assert.equal(exported[name], undefined, `${name} stays internal`);
  }
  const declarations = readFileSync(artifact('ui', './dist/molecules/menu/types.d.ts'), 'utf8');
  for (const name of [
    'MenuProps',
    'MenuEntry',
    'MenuActionItem',
    'MenuLinkItem',
    'MenuSeparatorItem',
    'MenuLabelItem',
    'MenuSubmenuItem',
    'MenuTone',
    'MenuAlign',
    'MenuSide'
  ]) {
    assert.match(declarations, new RegExp(`export (?:declare )?type ${name}\\b`));
  }
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  for (const selector of [
    String.raw`.min-w-57\.5`,
    String.raw`.max-h-\[var\(--radix-dropdown-menu-content-available-height\)\]`,
    String.raw`.py-2\.25`,
    String.raw`.data-highlighted\:bg-status-danger\/10`,
    String.raw`.group-data-highlighted\:text-fg-brand-default`,
    String.raw`.focus-visible\:inset-ring-2`,
    String.raw`.focus-visible\:inset-ring-focus-ring-inverse`,
    String.raw`.pointer-coarse\:min-h-11`,
    String.raw`.starting\:opacity-0`,
    String.raw`.motion-safe\:starting\:-translate-y-1\.5`,
    String.raw`.motion-reduce\:transition-none`,
    String.raw`.transition-\[opacity\,translate\]`
  ]) {
    assert.ok(utilities.includes(selector), `Missing Menu utility ${selector}`);
  }
  assert.match(utilities, /@starting-style/);
  assert.match(utilities, /transition-property:\s*opacity,\s*translate/);
  assert.match(utilities, /var\(--radix-dropdown-menu-content-available-height\)/);
  assert.match(utilities, /var\(--color-surface-overlay[,)]/);
  assert.match(utilities, /prefers-reduced-transparency:\s*reduce/);
  assert.match(utilities, /not \(backdrop-filter:/);
  assert.doesNotMatch(utilities, /\.eg-menu\s*\{/, 'Menu has no stylesheet recipe');
});

test('UI publishes its stable JavaScript entry', () => {
  assert.equal(ui.exports['.'].import, './dist/index.js');
  assert.equal(ui.main, ui.exports['.'].import);
  artifact('ui', ui.exports['.'].import);
});

test('UI CSS export resolves to a compiled artifact under dist', () => {
  assert.equal(ui.exports['./styles.css'], './dist/styles.css');
  artifact('ui', ui.exports['./styles.css']);
});

test('UI ships plain layered CSS without canonical token definitions or unrelated utilities', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(css, /@(import|reference|source|tailwind|theme|custom-variant|apply)\b/);
  assert.match(css, /@layer theme, base, components, utilities\s*;/);
  assert.match(css, /@layer components\s*\{/);
  for (const selector of [
    '.eg-gauge-arc',
    '.eg-gauge-center',
    '.min-w-0',
    '.bg-transparent',
    '.bg-none',
    String.raw`.\[box-shadow\:none\]`
  ]) {
    assert.ok(css.includes(selector), `Missing shipped selector ${selector}`);
  }
  for (const token of ['--color-surface-0', '--radius-full', '--shadow-well']) {
    assert.ok(css.includes(`var(${token})`), `UI must consume ${token}`);
    assert.ok(!css.includes(`${token}:`), `UI must not redefine ${token}`);
  }
  const theme = readFileSync(resolve(root, 'packages/tokens/src/theme.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const canonical = new Set([...theme.matchAll(/(--[\w-]+)\s*:/g)].map((match) => match[1]));
  for (const token of canonical) {
    assert.doesNotMatch(css, new RegExp(`${token}\\s*:`), `UI must not redefine ${token}`);
  }
  assert.match(css, /prefers-reduced-transparency:\s*reduce/);
  // Only approved component CVA sources are scanned, not stories, tests or the default palette.
  // (`p-4` is no longer a sentinel: ListItem's approved CVA ships it.)
  assert.doesNotMatch(css, /\.bg-red-500\s*[,\{]/);
});

test('UI ships GaugeGroup geometry and the static per-reading arc color', async () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  assert.match(
    cssBlock(css, /\.\\\[--eg-gauge-fill\\:var\\\(--eg-gauge-ring-color\\\)\\\]\s*\{/),
    /--eg-gauge-fill:\s*var\(--eg-gauge-ring-color\)\s*;/
  );
  assert.match(css, /\.eg-gauge-group-slot\s*\{[^}]*inset:\s*var\(--eg-gauge-group-slot-inset\)/);
  assert.match(css, /\.eg-gauge-group-center\s*\{[^}]*inset:\s*var\(--eg-gauge-group-center-inset\)/);
  assert.match(css, /--eg-gauge-group-slot-inset:\s*var\(--space-0\)/);
  assert.match(css, /--eg-gauge-group-slot-inset:\s*calc\(var\(--space-1\)\s*\+\s*var\(--space-1\)\)/);
  assert.match(css, /--eg-gauge-group-slot-inset:\s*calc\(\(var\(--space-1\)\s*\+\s*var\(--space-1\)\)\s*\*\s*2\)/);
  assert.match(
    cssBlock(css, /\.w-\\\[var\\\(--eg-gauge-group-size\\\)\\\]\s*\{/),
    /width:\s*var\(--eg-gauge-group-size\)/
  );
  assert.match(
    cssBlock(css, /\.h-\\\[var\\\(--eg-gauge-group-size\\\)\\\]\s*\{/),
    /height:\s*var\(--eg-gauge-group-size\)/
  );
  assert.match(css, /--eg-gauge-stroke:\s*calc\(var\(--eg-gauge-group-size\)\s*\/\s*14\)/);
  assert.match(css, /--eg-gauge-group-center-inset:\s*var\(--eg-gauge-stroke\)/);
  for (const [part, factors] of [
    ['slot', [2, 4, 1.5, 3]],
    ['center', [3, 5, 2.5, 4]]
  ]) {
    for (const factor of factors) {
      const multiplier = String(factor).replace('.', '\\.');
      assert.match(
        css,
        new RegExp(`--eg-gauge-group-${part}-inset:\\s*calc\\(var\\(--eg-gauge-stroke\\)\\s*\\*\\s*${multiplier}\\)`)
      );
    }
  }
  const hidden = cssBlock(css, /\.sr-only\s*\{/);
  assert.match(hidden, /position:\s*absolute\s*;/);
  assert.match(hidden, /clip-path:\s*inset\(50%\)\s*;/);
  const exported = await import(artifact('ui', ui.exports['.'].import));
  const { createElement } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const html = renderToString(
    createElement(exported.GaugeGroup, {
      label: 'Packed usage',
      items: [
        { label: 'Session', value: 42.5 },
        { label: 'Week', value: NaN }
      ]
    })
  );
  assert.match(html, /role="group"/);
  assert.match(html, /role="meter"/);
  assert.match(html, /Data unavailable/);
  const { JSDOM } = await import('jsdom');
  const numeric = new JSDOM(
    renderToString(
      createElement(exported.GaugeGroup, {
        label: 'Packed compact usage',
        items: [{ label: 'Session', value: 42.5, color: '#12ABef' }],
        size: 32.5,
        hideList: true
      })
    )
  );
  try {
    const document = numeric.window.document;
    const group = document.querySelector('[role="group"]');
    const frame = group.querySelector('[aria-hidden="true"]');
    const list = group.querySelector('ol[role="list"]');
    assert.equal(group.getAttribute('aria-label'), 'Packed compact usage');
    assert.equal(frame.style.getPropertyValue('--eg-gauge-group-size'), '32.5px');
    assert.ok(frame.classList.contains('w-[var(--eg-gauge-group-size)]'));
    assert.ok(frame.classList.contains('h-[var(--eg-gauge-group-size)]'));
    assert.ok(list.classList.contains('sr-only'));
    assert.equal(list.hasAttribute('aria-hidden'), false);
    assert.equal(list.children.length, 1);
    assert.equal(list.firstElementChild.firstElementChild.textContent, 'Single');
    assert.equal(list.querySelector('[role="meter"]').getAttribute('aria-label'), 'Session');
    const arc = frame.querySelector('.eg-gauge-arc');
    assert.equal(arc.style.getPropertyValue('--eg-gauge-ring-color'), '#12abef');
    assert.ok(arc.classList.contains('[--eg-gauge-fill:var(--eg-gauge-ring-color)]'));
    assert.equal(frame.style.getPropertyValue('--eg-gauge-ring-color'), '');
  } finally {
    numeric.window.close();
  }
});

test('GaugeGroup shipped CSS changes only the normal arc paint (#724)', { skip: chromeMissing }, async (t) => {
  const { GaugeGroup } = await import(artifact('ui', ui.exports['.'].import));
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const group = (id, color) =>
    renderToStaticMarkup(
      createElement(GaugeGroup, {
        id,
        label: 'Provider quotas',
        size: 32,
        density: 'compact',
        items: [
          { label: 'Daily', value: 50, color },
          { label: 'Session', value: 75, state: 'warning', stateText: 'Near limit', color },
          { label: 'Weekly', value: 25 }
        ]
      })
    );
  const tokensCss = readFileSync(artifact('tokens', tokens.exports['./tokens.css']), 'utf8');
  const styles = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const scratch = mkdtempSync(join(tmpdir(), 'egdev-gauge-group-series-'));
  t.after(() => rmSync(scratch, { recursive: true, force: true }));
  await withPilotBrowser(scratch, async ({ page, evaluate, product }) => {
    t.diagnostic(product);
    const { frameTree } = await page('Page.getFrameTree');
    await page('Page.setDocumentContent', {
      frameId: frameTree.frame.id,
      html: `<!doctype html><meta charset="utf-8">
        <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
        <style>${tokensCss}</style><style>${styles}</style>${group('colored', '#12ABef')}${group('preset')}`
    });
    const [colored, preset] = await evaluate(`['colored', 'preset'].map((id) =>
      Array.from(document.getElementById(id).querySelectorAll('.eg-gauge-arc'), (arc) => {
        const style = getComputedStyle(arc);
        return {
          fill: style.getPropertyValue('--eg-gauge-fill').trim(),
          track: style.getPropertyValue('--eg-gauge-track').trim(),
          background: style.backgroundImage,
          mask: style.maskImage,
          width: style.width
        };
      })
    )`);
    assert.equal(colored.length, 3);
    assert.equal(preset.length, 3);
    const [{ fill, background, ...geometry }] = colored;
    const [{ fill: presetFill, background: presetBackground, ...presetGeometry }] = preset;
    assert.equal(fill, '#12abef');
    assert.notEqual(fill, presetFill);
    assert.match(background, /^conic-gradient\(rgb\(18,\s*171,\s*239\)/);
    assert.match(presetBackground, /^conic-gradient\(/);
    assert.notEqual(background, presetBackground);
    assert.ok(geometry.track);
    assert.match(geometry.mask, /^radial-gradient\(/);
    assert.deepEqual(geometry, presetGeometry);
    assert.deepEqual(colored.slice(1), preset.slice(1));
  });
});

test('UI ships functional static Gauge utilities without an application Tailwind compiler', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const rule = (selector) => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return cssBlock(utilities, new RegExp(`${escaped}(?:\\[data-state=[^\\]]+\\])?\\s*\\{`));
  };
  for (const [selector, declaration] of [
    ['.bg-transparent', /background-color:\s*(?:transparent|#0000(?:0000)?)\s*;/],
    ['.bg-none', /background-image:\s*none\s*;/],
    [String.raw`.\[box-shadow\:none\]`, /box-shadow:\s*none\s*;/],
    [String.raw`.rounded-\[var\(--radius-full\)\]`, /border-radius:\s*var\(--radius-full\)\s*;/],
    ['.border-0', /border(?:-width)?:\s*(?:0|0px)\s*;/],
    ['.p-0', /padding:\s*(?:0|0px|var\(--space-0\)|calc\(var\(--(?:space-1|spacing)\)\s*\*\s*0\))\s*;/],
    ['.inline-flex', /display:\s*inline-flex\s*;/],
    ['.min-w-0', /min-width:\s*(?:0|0px|var\(--space-0\))\s*;/],
    ['.gap-2', /gap:\s*var\(--space-2\)\s*;/],
    ['.font-sans', /font-family:\s*var\(--font-sans(?:,\s*"Barlow",\s*system-ui,\s*sans-serif)?\)\s*;/],
    ['.text-fg-default', /color:\s*var\(--color-fg-default(?:,\s*var\(--color-primitive-white\))?\)\s*;/],
    ['.text-label-default', /font-size:\s*var\(--text-label-default(?:,\s*11\.2px)?\)\s*;/],
    ['.transition-none', /transition-property:\s*none\s*;/],
    [String.raw`.hover\:shadow-none:hover`, /box-shadow:\s*[^;]+;/]
  ]) {
    assert.match(rule(selector), declaration);
  }
  for (const size of ['space-4', 'space-10', 'space-14', 'space-20', 'eg-gauge-size']) {
    for (const [prefix, property] of [
      ['w', 'width'],
      ['h', 'height']
    ]) {
      assert.match(rule(`.${prefix}-\\[var\\(--${size}\\)\\]`), new RegExp(`${property}:\\s*var\\(--${size}\\)\\s*;`));
    }
  }
  for (const stroke of ['3px', '4px', '6px']) {
    assert.ok(rule(`.\\[--eg-gauge-stroke\\:${stroke}\\]`).includes(`--eg-gauge-stroke: ${stroke};`));
  }
  assert.match(
    rule(String.raw`.\[--eg-gauge-stroke\:calc\(var\(--eg-gauge-size\)\/14\)\]`),
    /--eg-gauge-stroke:\s*calc\(var\(--eg-gauge-size\)\s*\/\s*14\)\s*;/
  );
  assert.match(
    rule(String.raw`.\[--eg-gauge-track\:--alpha\(var\(--color-fg-default\)\/10\%\)\]`),
    /--eg-gauge-track:\s*color-mix\(in oklab,\s*var\(--color-fg-default\)\s*10%,\s*transparent\)\s*;/
  );
  assert.doesNotMatch(css, /--alpha\s*\(/);
  assert.match(
    rule(String.raw`.\[--eg-gauge-fill\:var\(--color-fg-brand-default\)\]`),
    /--eg-gauge-fill:\s*var\(--color-fg-brand-default\)\s*;/
  );
  for (const [state, token] of [
    ['warning', 'status-warning'],
    ['critical', 'status-danger'],
    ['muted', 'fg-muted']
  ]) {
    const body = rule(`.data-\\[state\\=${state}\\]\\:\\[--eg-gauge-fill\\:var\\(--color-${token}\\)\\]`);
    assert.match(body, new RegExp(`\\[data-state=["']?${state}["']?\\]\\s*\\{`));
    assert.ok(body.includes(`--eg-gauge-fill: var(--color-${token});`));
  }
});

test('UI ships the approved Skeleton silhouette utilities with the canonical v0.2 pulse', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const rule = (selector) => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return cssBlock(utilities, new RegExp(`${escaped}\\s*\\{`));
  };
  for (const [selector, property, token] of [
    ['.h-3', 'height', 'space-3'],
    ['.h-4', 'height', 'space-4'],
    ['.h-5', 'height', 'space-5'],
    ['.h-12', 'height', 'space-12'],
    ['.h-20', 'height', 'space-20'],
    ['.h-24', 'height', 'space-24'],
    ['.size-8', 'width', 'space-8'],
    ['.size-12', 'width', 'space-12'],
    ['.size-16', 'width', 'space-16']
  ]) {
    const body = rule(selector);
    assert.match(body, new RegExp(`${property}:\\s*var\\(--${token}\\)\\s*;`));
    if (property === 'width') {
      assert.match(body, new RegExp(`height:\\s*var\\(--${token}\\)\\s*;`), `${selector} must size both axes`);
    }
  }
  for (const [selector, token, fallback] of [
    ['.rounded-sm', 'radius-sm', '3.2px'],
    ['.rounded-md', 'radius-md', '9.6px'],
    ['.rounded-full', 'radius-full', '9999px']
  ]) {
    assert.match(rule(selector), new RegExp(`border-radius:\\s*var\\(--${token},\\s*${fallback}\\)\\s*;`));
  }
  assert.match(rule('.w-full'), /width:\s*100%\s*;/);
  assert.match(
    rule('.bg-border-default'),
    /background-color:\s*var\(--color-border-default,\s*var\(--color-primitive-graphite-800\)\)\s*;/
  );
  assert.match(rule('.block'), /display:\s*block\s*;/);
  const utilityLayer = cssBlock(css, /@layer utilities\s*\{/);
  // The v0.2 delta binds the decorative pulse to the canonical --animate-pulse token.
  assert.match(rule('.animate-pulse'), /animation:\s*var\(--animate-pulse[,)]/);
  const reducedMotion = cssBlock(utilityLayer, /@media \(prefers-reduced-motion: reduce\)\s*\{/);
  assert.match(
    cssBlock(reducedMotion, /\.motion-reduce\\:animate-none\s*\{/),
    /animation:\s*none\s*;/,
    'Reduced-motion preferences must stop the pulse'
  );
  // Pulse (Skeleton) and spin (Spinner, #69) are the only approved animation utilities.
  // Transitions are limited to none, Tooltip opacity (#75 D10), ProgressBar transform (#65 AC-09),
  // Input/Textarea border-color and box-shadow, Switch track background-color and border-color,
  // and Switch thumb translate and background-color; Slider adds only box-shadow (#68 D8).
  // Link adds only border-color/color and translate (#61); none reach the Skeleton.
  // Select #67 adds transition-colors only; Skeleton remains static in its own DOM checks.
  // Toggle #74 adds only its exact color/background-color/border-color/box-shadow/scale list.
  // Dropzone #56 adds transition-colors only.
  // Stat #70 reuses the approved [border-color,box-shadow] selector; no Skeleton transition.
  // SearchTrigger #99 reuses the approved transition-[border-color,color] selector only.
  // PullQuote #98 adds no transition or animation utility.
  // #221 selected check cues: SelectTile [opacity,transform] and ChipGroup [width,margin,opacity,transform].
  // TabBar #125 adds only its contracted [color,transform] link color and press feedback.
  // Sidebar #676 adds the exact [width] transition for the collapsible rail.
  assert.doesNotMatch(
    utilityLayer,
    /\.animate-(?!pulse\b|spin\b|none\b)\w/,
    'Only the approved pulse and spin animation utilities may ship'
  );
  assert.doesNotMatch(
    utilityLayer,
    unapprovedTransitionUtility,
    'Only the exact approved component transition utilities may ship'
  );
  assert.doesNotMatch(utilityLayer, /@keyframes/, 'The utilities layer must not define keyframes');
});

test('UI ships the Spinner icon-scale, stroke and canonical spin utilities with their keyframes', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const rule = (selector) => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return cssBlock(utilities, new RegExp(`${escaped}\\s*\\{`));
  };
  for (const [selector, value] of [
    ['.size-4', 'var\\(--space-4\\)'],
    [String.raw`.size-\(--icon-size\)`, 'var\\(--icon-size\\)'],
    ['.size-7', 'var\\(--space-7\\)']
  ]) {
    const body = rule(selector);
    assert.match(body, new RegExp(`width:\\s*${value}\\s*;`), `${selector} width`);
    assert.match(body, new RegExp(`height:\\s*${value}\\s*;`), `${selector} height`);
  }
  assert.match(rule('.size-full'), /width:\s*100%\s*;/);
  assert.match(rule('.inline-flex'), /display:\s*inline-flex\s*;/);
  assert.match(rule('.fill-none'), /fill:\s*none\s*;/);
  assert.match(rule('.stroke-current'), /stroke:\s*currentcolor\s*;/i);
  assert.match(rule(String.raw`.stroke-\(length\:--icon-stroke\)`), /stroke-width:\s*var\(--icon-stroke\)\s*;/);
  // D3: one linear turn per second through the canonical token, with a native fallback.
  assert.match(rule('.animate-spin'), /animation:\s*var\(--animate-spin,\s*spin 1s linear infinite\)\s*;/);
  const reducedMotion = cssBlock(utilities, /@media \(prefers-reduced-motion: reduce\)\s*\{/);
  assert.match(cssBlock(reducedMotion, /\.motion-reduce\\:animate-none\s*\{/), /animation:\s*none\s*;/);
  // Keyframes ship outside the utilities layer so native consumers animate without Tailwind.
  assert.match(css, /@keyframes spin\s*\{\s*to\s*\{\s*transform:\s*rotate\(360deg\);\s*\}\s*\}/);
  assert.doesNotMatch(css, /\.eg-spinner[^{]*\{/, 'Spinner has no stylesheet: its marker carries no rule');
});

test('UI ships the Logo heights, token inks and link focus ring over the legacy marker', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const rule = (selector) => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return cssBlock(utilities, new RegExp(`${escaped}\\s*\\{`));
  };
  // Heights are --spacing multiples (#598): the 9 and 11 × 3.2px calculated steps and the bound 32px step.
  assert.match(rule('.h-9'), /height:\s*calc\(var\(--space-1\) \* 9\)\s*;/);
  assert.match(rule('.h-10'), /height:\s*var\(--space-10\)\s*;/);
  assert.match(rule('.h-11'), /height:\s*calc\(var\(--space-1\) \* 11\)\s*;/);
  assert.match(rule('.h-full'), /height:\s*100%\s*;/);
  assert.match(rule('.w-auto'), /width:\s*auto\s*;/);
  assert.match(rule('.inline-block'), /display:\s*inline-block\s*;/);
  assert.match(rule('.leading-none'), /line-height:\s*1\s*;/);
  assert.match(rule('.rounded-sm'), /border-radius:\s*var\(--radius-sm[,)]/);
  // D3: the artwork is painted only by the logo tokens and the white primitive.
  assert.match(rule(String.raw`.fill-\(--logo-red\)`), /fill:\s*var\(--logo-red\)\s*;/);
  assert.match(rule(String.raw`.fill-\(--logo-red-shade\)`), /fill:\s*var\(--logo-red-shade\)\s*;/);
  assert.match(rule('.fill-primitive-white'), /fill:\s*var\(--color-primitive-white[,)]/);
  assert.match(rule(String.raw`.focus-visible\:outline-none:focus-visible`), /outline-style:\s*none\s*;/);
  assert.match(rule(String.raw`.focus-visible\:shadow-focus:focus-visible`), focusShadowDeclaration);
  // The legacy .eg-logo rule stays in the components layer, so the utilities above win.
  const components = cssBlock(css, /@layer components\s*\{/);
  assert.match(components, /\.eg-logo\s*\{[^}]*height:\s*32px/);
  assert.doesNotMatch(utilities, /\.eg-logo[^{]*\{/, 'Logo adds no marker rule of its own');
});

test('UI ships the StatusDot ring, glow and fill utilities with its motion-safe pulse keyframes', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const rule = (selector) => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return cssBlock(utilities, new RegExp(`${escaped}\\s*\\{`));
  };
  // D4: 6.4px status dots and 8px signal dots on the spacing scale.
  assert.match(rule('.size-2'), /width:\s*var\(--space-2\)\s*;/);
  assert.match(rule(String.raw`.size-2\.5`), /width:\s*calc\(var\(--space-1\) \* 2\.5\)\s*;/);
  assert.match(rule('.inline-block'), /display:\s*inline-block\s*;/);
  assert.match(rule('.rounded-full'), /border-radius:\s*var\(--radius-full[,)]/);
  // D5/D6: a 2px ring that always uses the surface token.
  assert.match(rule('.ring-2'), /--tw-ring-shadow:[^;]*calc\(2px \+ var\(--tw-ring-offset-width\)\)/);
  assert.match(rule('.ring-bg-surface'), /--tw-ring-color:\s*var\(--color-bg-surface[,)]/);
  assert.match(rule('.shadow-glow-hot'), /--tw-shadow:[^;]*rgba\(255, 0, 54, 0\.75\)/);
  for (const [utility, token] of [
    ['.bg-status-success', '--color-status-success'],
    ['.bg-status-info', '--color-status-info'],
    ['.bg-status-warning', '--color-status-warning'],
    ['.bg-status-danger', '--color-status-danger'],
    ['.bg-primitive-neutral-600', '--color-primitive-neutral-600'],
    ['.bg-fg-brand-default', '--color-fg-brand-default'],
    ['.bg-primitive-white', '--color-primitive-white']
  ]) {
    assert.match(rule(utility), new RegExp(`background-color:\\s*var\\(${token}[,)]`), utility);
  }
  // D7/AC-04/AC-05: the pulse only runs without a reduced-motion preference.
  const motionSafe = cssBlock(utilities, /@media \(prefers-reduced-motion: no-preference\)\s*\{/);
  assert.match(
    cssBlock(
      motionSafe,
      /\.motion-safe\\:animate-\\\[eg-status-dot-pulse_2\\\.4s_var\\\(--ease-out\\\)_infinite\\\]\s*\{/
    ),
    /animation:\s*eg-status-dot-pulse 2\.4s var\(--ease-out\) infinite\s*;/
  );
  // status-dot.css ships only top-level keyframes, never a selector for the marker.
  assert.match(
    css,
    /@keyframes eg-status-dot-pulse\s*\{\s*0%, 100%\s*\{\s*transform:\s*scale\(1\);\s*opacity:\s*100%;\s*\}\s*50%\s*\{\s*transform:\s*scale\(0\.72\);\s*opacity:\s*75%;\s*\}\s*\}/
  );
  assert.doesNotMatch(utilities, /@keyframes eg-status-dot-pulse/);
});

test('UI ships the flat Kbd token utilities without a Kbd-specific stylesheet rule', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const rule = (selector) => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return cssBlock(utilities, new RegExp(`${escaped}\\s*\\{`));
  };
  assert.match(rule('.inline-block'), /display:\s*inline-block\s*;/);
  assert.match(rule('.whitespace-nowrap'), /white-space:\s*nowrap\s*;/);
  assert.match(rule('.border'), /border-width:\s*1px\s*;/);
  assert.match(rule('.border-border-subtle'), /border-color:\s*var\(--color-border-subtle[,)]/);
  assert.match(rule(String.raw`.px-1\.5`), /padding-inline:\s*calc\(var\(--(?:space-1|spacing)\)\s*\*\s*1\.5\)\s*;/);
  assert.match(rule(String.raw`.py-0\.5`), /padding-block:\s*calc\(var\(--(?:space-1|spacing)\)\s*\*\s*0\.5\)\s*;/);
  assert.match(rule('.px-1'), /padding-inline:\s*var\(--space-1\);/);
  assert.match(rule('.py-0'), /padding-block:\s*var\(--space-0\);/);
  // The hairline needs Tailwind's border-style initial value outside a Tailwind consumer.
  assert.match(css, /@property --tw-border-style\s*\{[^}]*initial-value:\s*solid/);
  // D6 no stylesheet: the only .eg-kbd rules are the retained legacy ones (components layer, below utilities).
  const legacy = readFileSync(resolve(root, 'packages/ui/src/styles/legacy/bundle.css'), 'utf8');
  const kbdRules = (text) => (text.replace(/\/\*[\s\S]*?\*\//g, '').match(/\.eg-kbd[^{]*\{/g) ?? []).length;
  assert.equal(kbdRules(css), kbdRules(legacy), 'Kbd has no stylesheet: its marker carries no new rule');
});

test('UI ships the Countdown digit, spacing and label token utilities without a Countdown stylesheet rule', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const rule = (selector) => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return cssBlock(utilities, new RegExp(`${escaped}\\s*\\{`));
  };
  // #82 owner-approved recipes resolve through tokens, with the exact source values as fallbacks.
  for (const [size, clamp] of [
    ['md', String.raw`clamp\(41.6px, 4.8vw, 76.8px\)`],
    ['sm', String.raw`clamp\(28.8px, 3.2vw, 44.8px\)`]
  ]) {
    const body = rule(`.text-countdown-${size}`);
    assert.match(body, new RegExp(`font-size:\\s*var\\(--text-countdown-${size},\\s*${clamp}\\)\\s*;`));
    assert.match(body, new RegExp(`line-height:[^;]*--text-countdown-${size}--line-height,\\s*0\\.85`));
    assert.match(body, new RegExp(`font-weight:[^;]*--text-countdown-${size}--font-weight,\\s*800`));
  }
  assert.match(
    rule('.gap-x-countdown-column'),
    /column-gap:\s*var\(--spacing-countdown-column,\s*clamp\(11.2px, 1\.76vw, 25.6px\)\)\s*;/
  );
  assert.match(rule('.min-w-countdown-unit'), /min-width:\s*var\(--spacing-countdown-unit,\s*1\.9ch\)\s*;/);
  assert.match(rule('.gap-y-2'), /row-gap:\s*var\(--space-2\)\s*;/);
  assert.match(rule(String.raw`.mt-2\.5`), /margin-top:\s*calc\(var\(--space-1\)\s*\*\s*2\.5\)\s*;/);
  assert.match(rule('.mt-3'), /margin-top:\s*var\(--space-3\)\s*;/);
  assert.match(rule('.min-w-0'), /min-width:\s*var\(--space-0\)\s*;/);
  assert.match(rule('.flex-wrap'), /flex-wrap:\s*wrap\s*;/);
  assert.match(rule('.gap-x-3'), /column-gap:\s*var\(--space-3\)\s*;/);
  assert.match(rule('.ms-auto'), /margin-inline-start:\s*auto\s*;/);
  assert.match(rule('.text-end'), /text-align:\s*end\s*;/);
  assert.match(rule('.wrap-anywhere'), /overflow-wrap:\s*anywhere\s*;/);
  assert.match(rule('.tabular-nums'), /font-variant-numeric:[^;]*--tw-numeric-spacing/);
  assert.match(rule('.not-italic'), /font-style:\s*normal\s*;/);
  assert.match(rule('.text-inherit'), /color:\s*inherit\s*;/);
  assert.match(rule('.text-label-eyebrow'), /font-size:\s*var\(--text-label-eyebrow,\s*11.2px\)/);
  assert.match(rule('.text-fg-secondary'), /color:\s*var\(--color-fg-secondary[,)]/);
  // D11 no stylesheet: the only .eg-countdown rules are the retained legacy ones (components layer).
  const legacy = readFileSync(resolve(root, 'packages/ui/src/styles/legacy/bundle.css'), 'utf8');
  const countdownRules = (text) => (text.replace(/\/\*[\s\S]*?\*\//g, '').match(/\.eg-countdown[^{]*\{/g) ?? []).length;
  assert.equal(
    countdownRules(css),
    countdownRules(legacy),
    'Countdown has no stylesheet: its markers carry no new rule'
  );
  assert.doesNotMatch(utilities, /\.eg-countdown/, 'Countdown markers never become utilities');
});

test('UI ships every static Badge CVA utility and all twelve token treatments without a stylesheet', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const rule = (utility) => {
    const selector = `.${utility.replace(/[^a-zA-Z0-9_-]/g, (character) => `\\${character}`)}`;
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return cssBlock(utilities, new RegExp(`${escaped}\\s*\\{`));
  };
  const source = uiCvaSource('packages/ui/src/atoms/badge/types.ts');
  const classes = new Set();
  const collect = (node) => {
    for (const value of staticCvaTokens(node)) {
      classes.add(value);
    }
  };
  const visit = (node) => {
    if (isCvaCall(node)) {
      collect(node.arguments[0]);
    }
    if (ts.isPropertyAssignment(node) && ['className', 'soft', 'solid'].includes(node.name.getText(source))) {
      collect(node.initializer);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  assert.ok(classes.size > 30, 'Scan the real base, decorative part and compound variants');
  for (const utility of classes) {
    if (utility !== 'eg-badge') {
      rule(utility);
    }
  }
  for (const tone of ['fg-secondary', 'status-info', 'status-success', 'status-warning', 'status-danger']) {
    assert.ok(rule(`text-${tone}`).includes(`var(--color-${tone}`));
    assert.match(rule(`border-${tone}/30`), /30%/);
    assert.match(rule(`bg-${tone}/8`), /8%/);
    assert.ok(rule(`bg-${tone}`).includes(`var(--color-${tone}`));
  }
  for (const [utility, token] of [
    ['text-primitive-red-250', 'color-primitive-red-250'],
    ['border-alpha-red-22', 'color-alpha-red-22'],
    ['bg-alpha-red-12', 'color-alpha-red-12'],
    ['bg-action-primary-solid-bg', 'color-action-primary-solid-bg'],
    ['text-action-primary-solid-fg', 'color-action-primary-solid-fg'],
    ['text-fg-on-status', 'color-fg-on-status']
  ]) {
    assert.ok(rule(utility).includes(`var(--${token}`), utility);
  }
  for (const [utility, factor] of [
    ['size-3.5', '3.5'],
    ['gap-1.5', '1.5'],
    ['py-1.5', '1.5'],
    ['px-2.5', '2.5']
  ]) {
    assert.ok(rule(utility).includes(`calc(var(--space-1) * ${factor})`), utility);
  }
  // Tailwind expands named shadow tokens and inserts its optional color override.
  const theme = readFileSync(resolve(root, 'packages/tokens/src/theme.css'), 'utf8');
  const edge = /--shadow-edge:\s*([^;]+);/.exec(theme)?.[1];
  assert.ok(edge);
  assert.ok(
    rule('shadow-edge').includes(`--tw-shadow: ${edge.replace(/(rgba\([^)]+\))/, 'var(--tw-shadow-color, $1)')};`)
  );
  assert.match(rule('shadow-none'), /--tw-shadow:\s*0 0 #0000\s*;/);
  assert.doesNotMatch(css, /\.eg-badge\s*[,{]/, 'Badge has no stylesheet');
});

test('UI ships the RadioGroup row, radio and indicator utilities without a RadioGroup stylesheet rule', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const rule = (selector) => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return cssBlock(utilities, new RegExp(`${escaped}\\s*\\{`));
  };
  // Layout by orientation and the 32px option row on the --spacing scale (D5, D7).
  assert.match(rule('.gap-1'), /gap:\s*var\(--space-1\)\s*;/);
  assert.match(rule('.gap-x-6'), /column-gap:\s*var\(--space-6\)\s*;/);
  assert.match(rule('.gap-y-1'), /row-gap:\s*var\(--space-1\)\s*;/);
  assert.match(rule('.min-h-10'), /min-height:\s*var\(--space-10\)\s*;/);
  assert.match(
    rule(String.raw`.has-\[\[data-state\=checked\]\]\:text-fg-default:has(:is([data-state=checked]))`),
    /color:\s*var\(--color-fg-default[,)]/
  );
  assert.match(
    rule(String.raw`.has-\[\[data-disabled\]\]\:opacity-45:has(:is([data-disabled]))`),
    /opacity:\s*45%\s*;/
  );
  // Radio circle: 16px border-box well, raised primary recipe when checked (D6).
  assert.match(rule('.size-5'), /width:\s*var\(--space-5\)\s*;\s*height:\s*var\(--space-5\)\s*;/);
  assert.match(rule('.place-items-center'), /place-items:\s*center\s*;/);
  assert.match(rule('.box-border'), /box-sizing:\s*border-box\s*;/);
  assert.match(rule('.border-control-boundary'), /border-color:\s*var\(--color-control-boundary[,)]/);
  assert.match(rule('.bg-control-well'), /background-color:\s*var\(--color-control-well[,)]/);
  assert.match(rule(String.raw`.shadow-\[var\(--shadow-well\)\]`), /--tw-shadow:\s*var\(--shadow-well\)\s*;/);
  assert.match(
    rule(String.raw`.data-\[state\=checked\]\:border-state-selected[data-state="checked"]`),
    /border-color:\s*var\(--color-state-selected[,)]/
  );
  assert.match(
    rule(String.raw`.data-\[state\=checked\]\:bg-\[image\:var\(--gradient-state-selected\)\][data-state="checked"]`),
    /background-image:\s*var\(--gradient-state-selected\)\s*;/
  );
  assert.match(
    rule(String.raw`.data-\[state\=checked\]\:shadow-\[var\(--shadow-state-selected\)\][data-state="checked"]`),
    /--tw-shadow:\s*var\(--shadow-state-selected\)\s*;/
  );
  // Checked border wins over hover because the checked rule is emitted later at equal specificity.
  assert.ok(
    utilities.indexOf(String.raw`.hover\:border-fg-muted:hover`) <
      utilities.indexOf(String.raw`.data-\[state\=checked\]\:border-state-selected[data-state="checked"]`),
    'The checked border must follow the hover border'
  );
  // Focus ring wins over the checked halo through the higher-specificity checked+focus rule (AC-06).
  assert.match(
    rule(
      String.raw`.data-\[state\=checked\]\:focus-visible\:shadow-\[var\(--shadow-focus\)\][data-state="checked"]:focus-visible`
    ),
    /--tw-shadow:\s*var\(--shadow-focus\)\s*;/
  );
  assert.match(
    rule(String.raw`.transition-\[border-color\,box-shadow\]`),
    /transition-property:\s*border-color,\s*box-shadow\s*;/
  );
  assert.match(rule(String.raw`.disabled\:pointer-events-none:disabled`), /pointer-events:\s*none\s*;/);
  // Indicator: 6.4px black dot.
  assert.match(rule('.size-2'), /width:\s*var\(--space-2\)\s*;/);
  assert.match(rule('.bg-on-selected'), /background-color:\s*var\(--color-on-selected[,)]/);
  // D9 no stylesheet: the marker carries no rule.
  assert.doesNotMatch(css, /\.eg-radio-group[^{]*\{/, 'RadioGroup has no stylesheet: its marker carries no rule');
});

test('UI ships the Tooltip overlay recipe, fallbacks and fade as token utilities without a stylesheet rule', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const rule = (selector, scope = utilities) => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return cssBlock(scope, new RegExp(`${escaped}\\s*\\{`));
  };
  assert.match(rule('.bg-surface-overlay'), /background-color:\s*var\(--color-surface-overlay[,)]/);
  assert.match(
    rule(String.raw`.backdrop-blur-\[var\(--blur-overlay\)\]`),
    /--tw-backdrop-blur:\s*blur\(var\(--blur-overlay\)\)/
  );
  assert.match(rule('.backdrop-saturate-150'), /--tw-backdrop-saturate:\s*saturate\(150%\)/);
  assert.match(rule('.border-border-hairline-strong'), /border-color:\s*var\(--color-border-hairline-strong[,)]/);
  assert.match(
    rule(String.raw`.shadow-\[var\(--shadow-edge-strong\)\,var\(--shadow-elev-3\)\]`),
    /--tw-shadow:\s*var\(--shadow-edge-strong\),\s*var\(--shadow-elev-3\)/
  );
  assert.match(rule('.rounded-sm'), /border-radius:\s*var\(--radius-sm[,)]/);
  // D9: --space-1 x --space-2 through the token spacing scale.
  assert.match(rule('.px-2'), /padding-inline:\s*var\(--space-2\)\s*;/);
  assert.match(rule('.py-1'), /padding-block:\s*var\(--space-1\)\s*;/);
  assert.match(rule('.text-fg-default'), /color:\s*var\(--color-fg-default[,)]/);
  assert.match(
    rule(String.raw`.max-w-\[var\(--radix-tooltip-content-available-width\)\]`),
    /max-width:\s*var\(--radix-tooltip-content-available-width\)/
  );
  assert.match(rule('.transition-opacity'), /transition-property:\s*opacity/);
  assert.match(rule(String.raw`.duration-\[var\(--duration-fast\)\]`), /transition-duration:\s*var\(--duration-fast\)/);
  assert.match(rule(String.raw`.ease-\[var\(--ease-out\)\]`), /transition-timing-function:\s*var\(--ease-out\)/);
  // D10: the enter fade starts from transparent through @starting-style; reduced motion drops the transition.
  assert.match(
    rule(String.raw`.starting\:opacity-0`, cssBlock(utilities, /@starting-style\s*\{/)),
    /opacity:\s*0%?\s*;/
  );
  const reducedMotion = cssBlock(utilities, /@media \(prefers-reduced-motion: reduce\)\s*\{/);
  assert.match(rule(String.raw`.motion-reduce\:transition-none`, reducedMotion), /transition-property:\s*none/);
  // D8: solid surface-2 without blur or saturation under reduced transparency.
  const reduced = [...utilities.matchAll(/@media \(prefers-reduced-transparency:\s*reduce\)\s*\{/g)]
    .map((match) => cssBlock(utilities.slice(match.index), /@media[^{]*\{/))
    .join('\n');
  const fallback = (name) => rule(String.raw`.\[\@media\(prefers-reduced-transparency\:reduce\)\]\:` + name, reduced);
  assert.match(fallback('bg-surface-2'), /background-color:\s*var\(--color-surface-2[,)]/);
  assert.match(fallback('backdrop-blur-none'), /--tw-backdrop-blur:\s*;/);
  assert.match(fallback('backdrop-saturate-100'), /--tw-backdrop-saturate:\s*saturate\(100%\)/);
  // #708 amended D12: the hint uses the tooltip layer utility, not a component rule.
  assert.match(rule('.z-tooltip'), /z-index:\s*var\(--z-index-tooltip,\s*700\)\s*;/);
  // D14: no stylesheet rule for the public marker.
  assert.doesNotMatch(css, /\.eg-tooltip[^{]*\{/, 'Tooltip has no stylesheet: its marker carries no rule');
});

const switchGeometry = [
  ['sm', 7, 4, 2, 3],
  ['md', 9, 5, 3, 4],
  ['lg', 11, 6, 4, 5]
];
test('UI ships the Switch track, thumb and state utilities without a Switch stylesheet rule', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const rule = (selector) => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return cssBlock(utilities, new RegExp(`${escaped}\\s*\\{`));
  };
  // All track and thumb presets share the token spacing scale and signed checked travel (#669, #432).
  for (const [, width, height, knob, travel] of switchGeometry) {
    const widthValue = String.raw`var\(--space-${width}\)|calc\(var\(--space-1\)\s*\*\s*${width}\)`;
    assert.match(rule(`.w-${width}`), new RegExp(`width:\\s*(?:${widthValue})\\s*;`));
    assert.match(rule(`.h-${height}`), new RegExp(String.raw`height:\s*var\(--space-${height}\)\s*;`));
    const thumb = rule(String.raw`.size-${knob}\.5`);
    for (const axis of ['width', 'height']) {
      assert.match(thumb, new RegExp(String.raw`${axis}:\s*calc\(var\(--space-1\)\s*\*\s*${knob}\.5\)\s*;`));
    }
    const ltr = String.raw`.data-\[state\=checked\]\:translate-x-${travel}[data-state="checked"]`;
    const rtl = String.raw`.rtl\:data-\[state\=checked\]\:-translate-x-${travel}:where(:dir(rtl), [dir="rtl"], [dir="rtl"] *)[data-state="checked"]`;
    assert.match(rule(ltr), new RegExp(String.raw`--tw-translate-x:\s*var\(--space-${travel}\)\s*;\s*translate:`));
    const reverse = String.raw`calc\(var\(--space-${travel}\)\s*\*\s*-1\)`;
    assert.match(rule(rtl), new RegExp(String.raw`--tw-translate-x:\s*${reverse}\s*;\s*translate:`));
  }
  assert.match(rule('.box-border'), /box-sizing:\s*border-box\s*;/);
  assert.match(rule('.border-control-boundary'), /border-color:\s*var\(--color-control-boundary[,)]/);
  assert.match(rule('.bg-control-well'), /background-color:\s*var\(--color-control-well[,)]/);
  assert.match(rule(String.raw`.shadow-\[var\(--shadow-well\)\]`), /--tw-shadow:\s*var\(--shadow-well\)\s*;/);
  // Checked: selected border/gradient/bevel roles and contrast thumb (D4).
  assert.match(
    rule(String.raw`.data-\[state\=checked\]\:border-state-selected[data-state="checked"]`),
    /border-color:\s*var\(--color-state-selected[,)]/
  );
  assert.match(
    rule(String.raw`.data-\[state\=checked\]\:bg-\[image\:var\(--gradient-state-selected\)\][data-state="checked"]`),
    /background-image:\s*var\(--gradient-state-selected\)\s*;/
  );
  assert.match(
    rule(String.raw`.data-\[state\=checked\]\:shadow-\[var\(--shadow-state-selected\)\][data-state="checked"]`),
    /--tw-shadow:\s*var\(--shadow-state-selected\)\s*;/
  );
  assert.match(
    rule(String.raw`.data-\[state\=checked\]\:bg-on-selected[data-state="checked"]`),
    /background-color:\s*var\(--color-on-selected[,)]/
  );
  // Thumb travel animates the translate property; reduced motion removes every transition (D6).
  assert.match(
    rule(String.raw`.transition-\[translate\,background-color\]`),
    /transition-property:\s*translate,\s*background-color\s*;/
  );
  assert.match(css, /@property --tw-translate-y\s*\{[^}]*initial-value:\s*0/);
  const reducedMotion = cssBlock(utilities, /@media \(prefers-reduced-motion: reduce\)\s*\{/);
  assert.match(reducedMotion, /\.motion-reduce\\:transition-none\s*\{\s*transition-property:\s*none\s*;/);
  // Focus ring wins over the checked halo through the higher-specificity checked+focus rule (AC-06).
  assert.match(
    rule(
      String.raw`.data-\[state\=checked\]\:focus-visible\:shadow-\[var\(--shadow-focus\)\][data-state="checked"]:focus-visible`
    ),
    /--tw-shadow:\s*var\(--shadow-focus\)\s*;/
  );
  assert.match(rule(String.raw`.disabled\:opacity-45:disabled`), /opacity:\s*45%\s*;/);
  // D11 no stylesheet: the marker carries no rule; legacy .eg-check--switch stays untouched.
  assert.doesNotMatch(css, /\.eg-switch[^{]*\{/, 'Switch has no stylesheet: its marker carries no rule');
  assert.match(css, /\.eg-check--switch input\s*\{/, 'Legacy switch styles remain until an approved migration');
});

test('UI ships ProgressBar track, fill paint, geometry and motion utilities without a stylesheet', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const rule = (selector) => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return cssBlock(utilities, new RegExp(`${escaped}\\s*\\{`));
  };
  // Tracks: sm hairline, lg Material well (D5) and the sm-only edge strip.
  assert.match(rule(String.raw`.h-0\.5`), /height:\s*calc\(var\(--(?:space-1|spacing)\)\s*\*\s*0\.5\)\s*;/);
  assert.match(rule(String.raw`.h-2\.5`), /height:\s*calc\(var\(--(?:space-1|spacing)\)\s*\*\s*2\.5\)\s*;/);
  assert.match(rule(String.raw`.rounded-\[var\(--radius-sm\)\]`), /border-radius:\s*var\(--radius-sm\)\s*;/);
  assert.match(rule('.bg-border-subtle'), /background-color:\s*var\(--color-border-subtle[,)]/);
  assert.match(rule('.bg-surface-0'), /background-color:\s*var\(--color-surface-0[,)]/);
  assert.match(rule('.shadow-well'), /--tw-shadow:\s*inset 0 1px 2px/);
  assert.match(rule('.bg-bg-glass'), /background-color:\s*var\(--color-bg-glass[,)]/);
  assert.match(rule('.inset-x-0'), /inset-inline:/);
  // Fills: brand, gradient with the token bevel instead of the source halo (D6) and the muted series.
  assert.match(rule('.bg-fg-brand-default'), /background-color:\s*var\(--color-fg-brand-default[,)]/);
  assert.match(rule('.bg-fg-muted'), /background-color:\s*var\(--color-fg-muted[,)]/);
  assert.match(
    rule(String.raw`.bg-\[image\:var\(--gradient-progress\)\]`),
    /background-image:\s*var\(--gradient-progress\)\s*;/
  );
  assert.match(rule('.shadow-edge-strong'), /--tw-shadow:\s*inset 0 1px 0/);
  assert.match(rule(String.raw`.rounded-\[inherit\]`), /border-radius:\s*inherit\s*;/);
  assert.match(
    rule(String.raw`.bg-\[color\:var\(--eg-progress-fill\)\]`),
    /background-color:\s*var\(--eg-progress-fill\)\s*;/
  );
  const forced = [...utilities.matchAll(/@media\s*\(forced-colors:\s*active\)\s*\{/g)]
    .map(({ index }) => cssBlock(utilities.slice(index), /@media\s*\(forced-colors:\s*active\)\s*\{/))
    .join('\n');
  assert.match(forced, /\.forced-colors\\:bg-\\\[color\\:CanvasText\\\]\s*\{[^}]*background-color:\s*CanvasText\s*;/i);
  assert.match(forced, /\.forced-colors\\:forced-color-adjust-none\s*\{[^}]*forced-color-adjust:\s*none/);
  assert.match(forced, /\.forced-colors\\:shadow-none\s*\{[^}]*--tw-shadow:\s*0 0 #0000/);
  // D8 geometry: a static scale utility reading the numeric custom property, left origin and token motion.
  assert.match(
    rule(String.raw`.scale-x-\[var\(--eg-progress-value\)\]`),
    /--tw-scale-x:\s*var\(--eg-progress-value\)\s*;[^}]*scale:\s*var\(--tw-scale-x\)\s+var\(--tw-scale-y\)/
  );
  assert.match(css, /@property --tw-scale-y\s*\{[^}]*initial-value:\s*1/);
  assert.match(rule('.origin-left'), /transform-origin:/);
  assert.match(rule('.transition-transform'), /transition-property:[^;]*\bscale\b/);
  assert.match(rule(String.raw`.duration-\[var\(--duration-base\)\]`), /transition-duration:\s*var\(--duration-base\)/);
  assert.match(rule(String.raw`.ease-\[var\(--ease-out\)\]`), /transition-timing-function:\s*var\(--ease-out\)/);
  const reducedMotion = cssBlock(utilities, /@media \(prefers-reduced-motion: reduce\)\s*\{/);
  assert.match(reducedMotion, /\.motion-reduce\\:transition-none\s*\{\s*transition-property:\s*none\s*;/);
  // D10 no stylesheet: the fill marker carries no rule and .eg-progress keeps only its legacy rules.
  assert.doesNotMatch(css, /\.eg-progress-fill[^{]*\{/);
  const legacy = readFileSync(resolve(root, 'packages/ui/src/styles/legacy/bundle.css'), 'utf8');
  const progressRules = (text) =>
    (text.replace(/\/\*[\s\S]*?\*\//g, '').match(/\.eg-progress(?![\w-])[^{]*\{/g) ?? []).length;
  assert.equal(progressRules(css), progressRules(legacy), 'ProgressBar has no stylesheet: no new eg-progress rule');
});

test('UI ships the Textarea well, sheet and state utilities without a Textarea-specific stylesheet rule', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const rule = (selector) => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return cssBlock(utilities, new RegExp(`${escaped}\\s*\\{`));
  };
  assert.match(rule('.min-h-30'), /min-height:\s*calc\(var\(--(?:space-1|spacing)\)\s*\*\s*30\)\s*;/);
  assert.match(rule('.min-h-70'), /min-height:\s*calc\(var\(--(?:space-1|spacing)\)\s*\*\s*70\)\s*;/);
  assert.match(rule('.resize-y'), /resize:\s*vertical\s*;/);
  assert.match(rule('.bg-surface-0'), /background-color:\s*var\(--color-surface-0[,)]/);
  assert.match(rule('.bg-primitive-neutral-950'), /background-color:\s*var\(--color-primitive-neutral-950[,)]/);
  assert.match(
    rule(String.raw`.bg-\[image\:var\(--gradient-sheen\)\]`),
    /background-image:\s*var\(--gradient-sheen\)\s*;/
  );
  assert.match(rule(String.raw`.shadow-\[var\(--shadow-well\)\]`), /--tw-shadow:\s*var\(--shadow-well\)\s*;/);
  // #219 option A closed additions: invalid border width, tinted well and the unified focus rings.
  assert.match(
    rule(String.raw`.aria-invalid\:border-\(length\:--border-width-invalid\)[aria-invalid="true"]`),
    /border-width:\s*var\(--border-width-invalid\)/
  );
  assert.match(
    rule(String.raw`.aria-invalid\:bg-status-danger-bg[aria-invalid="true"]`),
    /background-color:\s*var\(--color-status-danger-bg/
  );
  assert.match(
    rule(String.raw`.focus-visible\:shadow-\[var\(--shadow-well\)\,var\(--shadow-focus\)\]:focus-visible`),
    /--tw-shadow:\s*var\(--shadow-well\),\s*var\(--shadow-focus\)/
  );
  assert.match(
    rule(
      String.raw`.focus-visible\:shadow-\[var\(--shadow-edge\)\,var\(--shadow-elev-1\)\,var\(--shadow-glow-base\)\,var\(--shadow-focus\)\]:focus-visible`
    ),
    /--tw-shadow:\s*var\(--shadow-edge\),\s*var\(--shadow-elev-1\),\s*var\(--shadow-glow-base\),\s*var\(--shadow-focus\)/
  );
  assert.match(rule('.text-code'), /font-size:\s*var\(--text-code[,)]/);
  assert.match(rule('.ease-out'), /transition-timing-function:\s*var\(--ease-out[,)]/);
  assert.match(
    rule(String.raw`.duration-\[var\(--duration-fast\)\]`),
    /transition-duration:\s*var\(--duration-fast\)\s*;/
  );
  assert.match(rule(String.raw`.disabled\:opacity-45:disabled`), /opacity:\s*45%\s*;/);
  assert.match(
    cssBlock(utilities, /@media \(prefers-reduced-motion: reduce\)\s*\{(?=[^@]*\.motion-reduce\\:transition-none)/),
    /\.motion-reduce\\:transition-none\s*\{\s*transition-property:\s*none\s*;/
  );
  // Invalid wins over the hover, read-only hover and focus border because it is emitted later (D7).
  const at = (selector) => {
    const index = utilities.indexOf(selector);
    assert.ok(index >= 0, `Missing Textarea utility ${selector}`);
    return index;
  };
  const invalid = at(String.raw`.aria-invalid\:border-status-danger[aria-invalid="true"]`);
  const invalidHover = at(String.raw`.aria-invalid\:hover\:border-status-danger[aria-invalid="true"]:hover`);
  const invalidFocus = at(
    String.raw`.aria-invalid\:focus-visible\:border-status-danger[aria-invalid="true"]:focus-visible`
  );
  const readOnlyHover = at(String.raw`.read-only\:hover\:border-border-control:read-only:hover`);
  for (const earlier of [
    at(String.raw`.hover\:border-fg-muted:hover`),
    at(String.raw`.focus-visible\:shadow-\[var\(--shadow-well\)\,var\(--shadow-focus\)\]:focus-visible`)
  ]) {
    assert.ok(earlier < invalid, 'Invalid border must follow hover and focus borders');
  }
  assert.ok(readOnlyHover < invalidHover, 'Invalid hover must follow the read-only hover reset');
  assert.ok(invalid < invalidFocus, 'Focused invalid keeps the danger border');
  // D11 no stylesheet: the marker carries no rule of its own.
  assert.doesNotMatch(css, /\.eg-textarea[^{]*\{/, 'Textarea has no stylesheet: its marker carries no rule');
});

test('UI ships the Input well, state and preset utilities without an Input-specific stylesheet rule', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const rule = (selector) => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return cssBlock(utilities, new RegExp(`${escaped}\\s*\\{`));
  };
  assert.match(rule('.bg-control-well'), /background-color:\s*var\(--color-control-well[,)]/);
  assert.match(rule('.bg-primitive-neutral-950'), /background-color:\s*var\(--color-primitive-neutral-950[,)]/);
  assert.match(rule('.border-control-boundary'), /border-color:\s*var\(--color-control-boundary[,)]/);
  assert.match(rule(String.raw`.shadow-\[var\(--shadow-well\)\]`), /--tw-shadow:\s*var\(--shadow-well\)/);
  assert.match(rule('.min-h-11'), /min-height:\s*calc\(var\(--(?:space-1|spacing)\)\s*\*\s*11\)/);
  assert.match(rule('.min-h-9'), /min-height:\s*calc\(var\(--(?:space-1|spacing)\)\s*\*\s*9\)/);
  assert.match(rule('.pl-9'), /padding-left:\s*calc\(var\(--(?:space-1|spacing)\)\s*\*\s*9\)/);
  assert.match(rule('.text-code'), /font-size:\s*var\(--text-code[,)]/);
  assert.match(rule('.font-mono'), /font-family:\s*var\(--font-mono[,)]/);
  assert.match(rule(String.raw`.hover\:border-fg-muted:hover`), /border-color:\s*var\(--color-fg-muted[,)]/);
  // #219 option A: the unified outer focus ring replaces the adjacent field halo.
  assert.match(
    rule(String.raw`.focus-visible\:shadow-\[var\(--shadow-well\)\,var\(--shadow-focus\)\]:focus-visible`),
    /--tw-shadow:\s*var\(--shadow-well\),\s*var\(--shadow-focus\)/
  );
  // #219 option A closed additions: the invalid border width and tinted well utilities.
  assert.match(
    rule(String.raw`.aria-invalid\:border-\(length\:--border-width-invalid\)[aria-invalid="true"]`),
    /border-width:\s*var\(--border-width-invalid\)/
  );
  assert.match(
    rule(String.raw`.aria-invalid\:bg-status-danger-bg[aria-invalid="true"]`),
    /background-color:\s*var\(--color-status-danger-bg/
  );
  assert.match(
    rule(String.raw`.aria-invalid\:border-status-danger[aria-invalid="true"]`),
    /border-color:\s*var\(--color-status-danger[,)]/
  );
  assert.match(rule(String.raw`.has-\[\:disabled\]\:opacity-45:has(:is(:disabled))`), /opacity:\s*45%/);
  assert.match(rule('.ease-out'), /transition-timing-function:\s*var\(--ease-out[,)]/);
  assert.match(rule(String.raw`.duration-\[var\(--duration-fast\)\]`), /transition-duration:\s*var\(--duration-fast\)/);
  // Invalid wins over hover and focus at equal specificity because its rule is emitted later.
  const at = (selector) => utilities.indexOf(selector);
  assert.ok(at(String.raw`.aria-invalid\:border-status-danger`) > at(String.raw`.hover\:border-fg-muted`));
  assert.ok(
    at(String.raw`.aria-invalid\:border-status-danger`) >
      at(String.raw`.focus-visible\:shadow-\[var\(--shadow-well\)\,var\(--shadow-focus\)\]`)
  );
  // The icon offset must follow the symmetric padding so padding-left survives the cascade.
  assert.ok(at('.pl-9 {') > at('.px-3 {'));
  assert.ok(at('.pr-9 {') > at('.px-3 {'));
  assert.match(rule('.pr-9'), /padding-right:\s*calc\(var\(--space-1\)\s*\*\s*9\)/);
  assert.match(rule('.right-3'), /right:\s*var\(--space-3\)/);
  assert.doesNotMatch(css, /\.eg-input[^{]*\{/, 'Input has no stylesheet: its marker carries no rule (D14)');
});

test('UI ships the approved Gauge geometry in the components layer', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const components = cssBlock(css, /@layer components\s*\{/);
  const arc = cssBlock(components, /\.eg-gauge-arc\s*\{/);
  const center = cssBlock(components, /\.eg-gauge-center\s*\{/);
  assert.match(
    arc,
    /background:\s*conic-gradient\(var\(--eg-gauge-fill\) calc\(var\(--eg-gauge-value\) \* 1%\), var\(--eg-gauge-track\) 0\)\s*;/
  );
  assert.match(arc, /mask:\s*radial-gradient\(/);
  assert.match(center, /inset:\s*30%\s*;/);
});

test('UI ships the approved Label typography recipe without an application Tailwind compiler', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const rule = (selector) => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return cssBlock(utilities, new RegExp(`${escaped}\\s*\\{`));
  };
  // Base recipe: token typography, foreground color and sans family.
  const base = rule('.text-label-default');
  assert.match(base, /font-size:\s*var\(--text-label-default(?:,\s*11\.2px)?\)\s*;/);
  assert.match(
    base,
    /font-weight:\s*var\(--tw-font-weight,\s*var\(--text-label-default--font-weight(?:,\s*600)?\)\)\s*;/
  );
  assert.match(base, /line-height:\s*var\(--tw-leading,\s*var\(--text-label-default--line-height(?:,\s*1\.2)?\)\)\s*;/);
  assert.match(
    rule('.text-fg-secondary'),
    /color:\s*var\(--color-fg-secondary(?:,\s*var\(--color-primitive-[a-z0-9-]+\))?\)\s*;/
  );
  assert.match(rule('.font-sans'), /font-family:\s*var\(--font-sans/);
  // Choice treatment emits the approved token-backed weight, not a numeric value.
  const choice = rule(String.raw`.font-\[var\(--text-body-default--font-weight\)\]`);
  assert.match(choice, /font-weight:\s*var\(--text-body-default--font-weight\)\s*;/);
  const theme = readFileSync(resolve(root, 'packages/tokens/src/theme.css'), 'utf8');
  for (const token of ['--text-label-default--font-weight', '--text-body-default--font-weight']) {
    assert.ok(theme.includes(`${token}:`), `Choice/base weights must reference the existing token ${token}`);
    assert.doesNotMatch(css, new RegExp(`${token}\\s*:`), `UI must not redefine ${token}`);
  }
});

test('UI ships the static Icon preset, fill and stroke utilities without an application Tailwind compiler', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const rule = (selector) => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return cssBlock(utilities, new RegExp(`${escaped}\\s*\\{`));
  };
  for (const [selector, declarations] of [
    ['.inline-block', [/display:\s*inline-block\s*;/]],
    ['.shrink-0', [/flex-shrink:\s*0\s*;/]],
    ['.align-middle', [/vertical-align:\s*middle\s*;/]],
    ['.stroke-current', [/stroke:\s*currentcolor\s*;/i]],
    [String.raw`.stroke-\(length\:--icon-stroke\)`, [/stroke-width:\s*var\(--icon-stroke\)\s*;/]],
    ['.fill-none', [/fill:\s*none\s*;/]],
    ['.fill-current', [/fill:\s*currentcolor\s*;/i]],
    ['.size-4', [/width:\s*var\(--space-4\)\s*;/, /height:\s*var\(--space-4\)\s*;/]],
    [String.raw`.size-\(--icon-size\)`, [/width:\s*var\(--icon-size\)\s*;/, /height:\s*var\(--icon-size\)\s*;/]],
    ['.size-7', [/width:\s*var\(--space-7\)\s*;/, /height:\s*var\(--space-7\)\s*;/]]
  ]) {
    const body = rule(selector);
    for (const declaration of declarations) {
      assert.match(body, declaration, `${selector} must ship ${declaration}`);
    }
  }
  const theme = readFileSync(resolve(root, 'packages/tokens/src/theme.css'), 'utf8');
  for (const [token, value] of [
    ['--icon-size', '16px'],
    ['--icon-stroke', '1.75'],
    ['--space-4', '12.8px'],
    ['--space-7', '22.4px']
  ]) {
    assert.match(theme, new RegExp(`${token}:\\s*${value.replace('.', '\\.')};`), `${token} must stay ${value}`);
    assert.doesNotMatch(css, new RegExp(`${token}\\s*:`), `UI must not redefine ${token}`);
  }
});

test('UI ships Link token recipes, scoped motion and legacy resets without a new stylesheet', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const rule = (selector) => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return cssBlock(utilities, new RegExp(`${escaped}\\s*\\{`));
  };
  for (const [selector, declaration] of [
    ['.border-0', /border-width:\s*0(?:px)?\s*;/],
    ['.text-link-default', /color:\s*var\(--color-link-default[,)]/],
    ['.text-fg-default', /color:\s*var\(--color-fg-default[,)]/],
    ['.decoration-fg-brand-default', /text-decoration-color:\s*var\(--color-fg-brand-default[,)]/],
    ['.pb-0', /padding-bottom:\s*var\(--space-0\)/],
    ['.underline', /text-decoration-line:\s*underline/],
    [String.raw`.underline-offset-\(--space-1\)`, /text-underline-offset:\s*var\(--space-1\)/],
    ['.cursor-pointer', /cursor:\s*pointer/],
    ['.transform-none', /transform:\s*none/],
    ['.transition-colors', /transition-property:[^;]*color/],
    [String.raw`.transition-\[translate\]`, /transition-property:\s*translate/],
    [String.raw`.duration-\(--duration-fast\)`, /(?:--tw-duration|transition-duration):\s*var\(--duration-fast\)/],
    [String.raw`.ease-\(--ease-out\)`, /transition-timing-function:\s*var\(--ease-out\)/]
  ]) {
    assert.match(rule(selector), declaration, selector);
  }
  for (const selector of [
    String.raw`.hover\:no-underline`,
    String.raw`.motion-safe\:group-hover\/link\:translate-x-1`,
    String.raw`.motion-reduce\:translate-none`,
    String.raw`.motion-reduce\:transition-none`,
    String.raw`.focus-visible\:outline-none`,
    String.raw`.focus-visible\:\[box-shadow\:var\(--shadow-focus\)\]`,
    String.raw`.focus-visible\:rounded-sm`
  ]) {
    assert.ok(utilities.includes(selector), `Missing Link utility ${selector}`);
  }
  assert.match(rule(String.raw`.hover\:no-underline:hover`), /text-decoration-line:\s*none/);
  assert.match(css, /@property --tw-border-style\s*\{[^}]*initial-value:\s*solid/);
  assert.match(utilities, /@media \(prefers-reduced-motion:\s*no-preference\)/);
  assert.match(rule(String.raw`.motion-reduce\:translate-none`), /translate:\s*none/);
  assert.match(rule(String.raw`.motion-reduce\:transition-none`), /transition-property:\s*none/);
  assert.match(
    rule(String.raw`.focus-visible\:\[box-shadow\:var\(--shadow-focus\)\]:focus-visible`),
    /box-shadow:\s*var\(--shadow-focus\)/
  );
  const legacy = readFileSync(resolve(root, 'packages/ui/src/styles/legacy/bundle.css'), 'utf8');
  const markerRules = (text) => (text.replace(/\/\*[\s\S]*?\*\//g, '').match(/\.eg-link[^{]*\{/g) ?? []).length;
  assert.equal(markerRules(css), markerRules(legacy), 'Link adds no marker stylesheet rules');
});

test('UI keeps both legacy Link hover motion selectors scoped to non-Button glyphs', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const glyph = String.raw`\.eg-icon:where\(:not\(\.eg-link\.eg-btn\s*>\s*\.eg-btn__icon\s+\*\)\)`;
  const rule = new RegExp(
    String.raw`^[ \t]*\.eg-link:hover\s+${glyph}\s*,\s*\.eg-link\.is-hover\s+${glyph}\s*\{\s*transform:\s*translate\(2px,\s*-2px\);?\s*\}`,
    'm'
  );
  const match = rule.exec(css);
  assert.ok(match, 'Both legacy Link hover motion selectors must exclude glyphs in the direct Button icon slot');
  assert.deepEqual(enclosingBlocks(css, match.index), ['@layer components']);
});

test('UI Link exports safe native and slotted navigation with decorative small Icons', async () => {
  const { Link } = await import(artifact('ui', ui.exports['.'].import));
  const { createElement } = await import('react');
  const { renderToString } = await import('react-dom/server');
  assert.equal(Link?.$$typeof, Symbol.for('react.forward_ref'));
  const html = renderToString(createElement(Link, { href: '#docs', external: true, rel: 'author' }, 'Docs'));
  for (const text of [
    'eg-link',
    'text-label-default',
    'size-4',
    'aria-hidden="true"',
    'target="_blank"',
    'author noopener noreferrer',
    '(opens in a new tab)'
  ]) {
    assert.ok(html.includes(text), `Link SSR must render ${text}`);
  }
  const slotted = renderToString(
    createElement(Link, { asChild: true, arrow: false, children: createElement('a', { href: '#router' }, 'Router') })
  );
  assert.match(slotted, /^<a [^>]*href="#router"/);
  assert.doesNotMatch(slotted, /<svg|asChild=|external=|arrow=/);
  const quiet = renderToString(createElement(Link, { href: '#docs', variant: 'quiet' }, 'Docs'));
  for (const text of ['eg-link', 'text-fg-default', 'decoration-fg-brand-default']) {
    assert.ok(quiet.includes(text), `Quiet Link SSR must render ${text}`);
  }
  assert.ok(!quiet.includes('text-link-default'), 'Quiet Link SSR must not render the plain ink');
  assert.doesNotMatch(quiet, /variant=/);
});

test('AppIcon ships its scanned Surface and contained-image recipe with passive SSR', async () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const rule = (selector) => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return cssBlock(utilities, new RegExp(`${escaped}\\s*\\{`));
  };
  for (const [selector, declaration] of [
    ['.inline-grid', /display:\s*inline-grid/],
    ['.overflow-hidden', /overflow:\s*hidden/],
    ['.rounded-md', /border-radius:\s*var\(--radius-md/],
    ['.p-0', /padding:/],
    ['.object-contain', /object-fit:\s*contain/],
    ['.object-center', /object-position:\s*center/],
    ['.font-sans', /font-family:/],
    ['.text-label-default', /font-size:/],
    ['.text-body-default', /font-size:/]
  ]) {
    assert.match(rule(selector), declaration, selector);
  }
  for (const size of ['8', '10', '12']) {
    const body = rule('.size-' + size);
    assert.match(body, /width:/);
    assert.match(body, /height:/);
  }
  assert.doesNotMatch(css, /\.eg-app-icon\s*[,{]/, 'AppIcon has no stylesheet');
  const { AppIcon } = await import(artifact('ui', ui.exports['.'].import));
  const { createElement } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const html = renderToString(createElement(AppIcon, { monogram: 'AB', label: 'Application', src: 'logo.png' }));
  assert.match(html, /role="img"/);
  assert.match(html, /aria-label="Application"/);
  assert.match(html, /eg-app-icon/);
  assert.match(html, /eg-surface/);
  assert.match(html, /aria-hidden="true"[^>]*>AB/);
  assert.doesNotMatch(html, /<img|tabindex=|style=/);
});

test('AppIcon xs resolves a 20px square and 10px monograms in both registers without Tailwind', {
  skip: chromeMissing
}, async (t) => {
  const { AppIcon } = await import(artifact('ui', ui.exports['.'].import));
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const markup = ['AB', 'TVE']
    .map((monogram) => renderToStaticMarkup(createElement(AppIcon, { size: 'xs', monogram, label: monogram })))
    .join('');
  const tokensCss = readFileSync(artifact('tokens', tokens.exports['./tokens.css']), 'utf8');
  const styles = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const scratch = mkdtempSync(join(tmpdir(), 'egdev-app-icon-xs-'));
  t.after(() => rmSync(scratch, { recursive: true, force: true }));
  await withPilotBrowser(scratch, async ({ page, evaluate, product }) => {
    t.diagnostic(product);
    const { frameTree } = await page('Page.getFrameTree');
    await page('Page.setDocumentContent', {
      frameId: frameTree.frame.id,
      html: `<!doctype html><meta charset="utf-8">
        <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
        <style>${tokensCss}</style><style>${styles}</style>${markup}`
    });
    const dimensions = await evaluate(`['grafito', 'pulso'].map((register) => {
      document.documentElement.dataset.egRegister = register;
      return Array.from(document.querySelectorAll('[role=img]'), (root) => {
        const { width, height } = root.getBoundingClientRect();
        const { fontSize, fontWeight, lineHeight, letterSpacing } = getComputedStyle(root.firstElementChild);
        return { width, height, fontSize, fontWeight, lineHeight, tracking: parseFloat(letterSpacing) || 0 };
      });
    })`);
    const twoLetters = { width: 20, height: 20, fontSize: '10px', fontWeight: '600', lineHeight: '12px', tracking: 0 };
    const threeLetters = { ...twoLetters, tracking: -0.8 };
    assert.deepEqual(dimensions, [
      [twoLetters, threeLetters],
      [twoLetters, threeLetters]
    ]);
  });
});

test('UI ships exactly the approved Avatar utility recipe without new marker rules', async () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const rule = (selector) => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return cssBlock(utilities, new RegExp(`${escaped}\\s*\\{`));
  };
  for (const [selector, declaration] of [
    ['.inline-grid', /display:\s*inline-grid\s*;/],
    ['.bg-linear-135', /--tw-gradient-position:\s*135deg/],
    ['.from-bg-deep', /--tw-gradient-from:\s*var\(--color-bg-deep[,)]/],
    ['.to-primitive-red-neon', /--tw-gradient-to:\s*var\(--color-primitive-red-neon[,)]/],
    ['.object-cover', /object-fit:\s*cover\s*;/]
  ]) {
    assert.match(rule(selector), declaration, selector);
  }
  // The removed badge was the only consumer of this ring utility; it must leave the shipped CSS.
  assert.doesNotMatch(
    utilities,
    /--tw-ring-color:\s*var\(--eg-avatar-ring/,
    'Removed Avatar badge ring utility must not ship'
  );
  for (const size of ['2.75', '3.25', '4.5', '5.5', '7.5']) {
    const body = rule('.size-' + size.replace('.', '\\.'));
    for (const property of ['width', 'height']) {
      assert.match(body, new RegExp(`${property}:\\s*calc\\(var\\(--space-1\\) \\* ${size.replace('.', '\\.')}\\)`));
    }
  }
  assert.match(utilities, /opacity-60\[data-state="paused"\]\s*\{\s*opacity:\s*60%/);
  assert.match(utilities, /grayscale\[data-state="paused"\]\s*\{\s*--tw-grayscale:\s*grayscale\(100%\)/);
  const legacy = readFileSync(resolve(root, 'packages/ui/src/styles/legacy/bundle.css'), 'utf8');
  const markers = (text) => (text.replace(/\/\*[\s\S]*?\*\//g, '').match(/\.eg-avatar[^{}]*\{/g) ?? []).length;
  assert.equal(markers(css), markers(legacy), 'No stylesheet: legacy Avatar rules stay unchanged');
  const { Avatar } = await import(artifact('ui', ui.exports['.'].import));
  const { createElement } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const html = renderToString(createElement(Avatar, { label: 'Channel on LinkedIn, paused', paused: true }));
  assert.match(html, /role="img"/);
  assert.match(html, /aria-label="Channel on LinkedIn, paused"/);
  assert.match(html, /data-state="paused"/);
  assert.doesNotMatch(html, /eg-avatar__badge/, 'badgeIcon removal leaves no badge marker');
  assert.equal((html.match(/aria-label=/g) ?? []).length, 1);
  assert.doesNotMatch(html, /<img|tabindex=|style=|is-paused/);
});

test('UI preserves Lucide notices for the system icon paths', () => {
  const notices = readFileSync(resolve(root, 'THIRD_PARTY_NOTICES.md'), 'utf8');
  for (const source of ['packages/ui/src/atoms/icon/icon-paths.ts', 'packages/ui/src/atoms/spinner/Spinner.tsx']) {
    assert.ok(notices.includes(source), `Lucide attribution must cover ${source}`);
  }
  assert.match(notices, /loader-circle/, 'Spinner uses the Lucide loader-circle path');
  assert.match(notices, /ISC License/);
  assert.match(notices, /Copyright \(c\) 2026 Lucide Icons and Contributors/);
  assert.match(notices, /Copyright \(c\) 2013-present Cole Bemis/);
});

test('UI Icon renders decorative and labelled svg glyphs on the server', async () => {
  const { Icon } = await import(artifact('ui', ui.exports['.'].import));
  const { createElement } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const decorative = renderToString(createElement(Icon, { name: 'plus', id: 'add-icon' }));
  assert.match(decorative, /^<svg /, 'Decorative Icon must render the bare svg');
  for (const text of [
    'id="add-icon"',
    'viewBox="0 0 24 24"',
    'aria-hidden="true"',
    'focusable="false"',
    'stroke-linecap="round"',
    'stroke-linejoin="round"',
    '<path d="M5 12h14"></path><path d="M12 5v14"></path>'
  ]) {
    assert.ok(decorative.includes(text), `Decorative Icon SSR must render ${text}`);
  }
  const classes = new Set((decorative.match(/\bclass="([^"]+)"/)?.[1] ?? '').split(/\s+/));
  for (const marker of [
    'eg-icon',
    'size-(--icon-size)',
    'fill-none',
    'stroke-current',
    'stroke-(length:--icon-stroke)'
  ]) {
    assert.ok(classes.has(marker), `Decorative Icon must keep ${marker}`);
  }
  assert.ok(!classes.has('fill-current'), 'Default Icon must remain stroke-only');
  assert.doesNotMatch(decorative, /role=|aria-label|<title|tabindex=|width=|height=|style=/);
  const labelled = renderToString(createElement(Icon, { name: 'search', label: 'Search', size: 'sm', filled: true }));
  assert.match(labelled, /^<svg [^>]*aria-hidden="true"[^>]*>.*<\/svg><span [^>]*>Search<\/span>$/);
  assert.ok(labelled.includes('size-4') && labelled.includes('fill-current'), 'Labelled Icon keeps its presets');
  assert.match(
    labelled,
    /<span [^>]*style="[^"]*position:absolute/,
    'Radix AccessibleIcon must hide the label visually'
  );
  assert.doesNotMatch(labelled, /role=|<title|label="/);
  assert.doesNotMatch(renderToString(createElement(Icon, { name: 'search', label: '' })), /<span/);
  for (const label of [undefined, 'Go back']) {
    const left = renderToString(createElement(Icon, { name: 'arrow-left', label }));
    assert.match(left, /^<svg /);
    assert.ok(left.includes('viewBox="0 0 24 24"') && left.includes('aria-hidden="true"'));
    assert.ok(left.includes('focusable="false"') && left.includes('stroke-current'));
    assert.ok(left.includes('<path d="M19 12h-14"></path><path d="m12 5-7 7 7 7"></path>'));
    assert.doesNotMatch(left, /transform=|<title|role=/);
    if (label) {
      assert.match(left, /<span [^>]*>Go back<\/span>$/);
    } else {
      assert.doesNotMatch(left, /<span/);
    }
  }
  for (const [name, firstPath] of [
    ['download', 'M12 15V3'],
    ['external-link', 'M15 3h6v6']
  ]) {
    const glyph = renderToString(createElement(Icon, { name }));
    assert.match(glyph, /^<svg /);
    assert.ok(glyph.includes('viewBox="0 0 24 24"') && glyph.includes('aria-hidden="true"'));
    assert.ok(glyph.includes('focusable="false"') && glyph.includes('stroke-current'));
    assert.ok(glyph.includes(`<path d="${firstPath}"></path>`));
    assert.equal((glyph.match(/<path /g) ?? []).length, 3);
    const named = renderToString(createElement(Icon, { name, label: 'Glyph label' }));
    assert.match(named, /<span [^>]*>Glyph label<\/span>$/);
  }
  const palette = renderToString(createElement(Icon, { name: 'palette' }));
  assert.match(palette, /^<svg [^>]*\bfill-none\b[^>]*>/);
  assert.doesNotMatch(palette, /^<svg [^>]* fill=/);
  assert.equal((palette.match(/<circle\b/g) ?? []).length, 4);
  assert.equal((palette.match(/<circle\b[^>]* fill="currentColor"/g) ?? []).length, 4);
});

test('UI ships the Surface Material recipes as static token utilities', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const rule = (scope, selector) => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return cssBlock(scope, new RegExp(`${escaped}\\s*\\{`));
  };
  for (const [selector, declaration] of [
    ['.bg-surface-0', /background-color:\s*var\(--color-surface-0[,)]/],
    ['.bg-surface-3', /background-color:\s*var\(--color-surface-3[,)]/],
    ['.bg-surface-overlay', /background-color:\s*var\(--color-surface-overlay[,)]/],
    [String.raw`.bg-\[image\:var\(--gradient-sheen\)\]`, /background-image:\s*var\(--gradient-sheen\)\s*;/],
    ['.border-border-hairline', /border-color:\s*var\(--color-border-hairline[,)]/],
    ['.border-border-hairline-strong', /border-color:\s*var\(--color-border-hairline-strong[,)]/],
    ['.border-solid', /border-style:\s*solid\s*;/],
    ['.box-border', /box-sizing:\s*border-box\s*;/],
    [String.raw`.shadow-\[var\(--shadow-well\)\]`, /--tw-shadow:\s*var\(--shadow-well\)\s*;/],
    [
      String.raw`.shadow-\[var\(--shadow-edge\)\,var\(--shadow-elev-1\)\]`,
      /--tw-shadow:\s*var\(--shadow-edge\),\s*var\(--shadow-elev-1\)\s*;/
    ],
    [
      String.raw`.shadow-\[var\(--shadow-edge-strong\)\,var\(--shadow-elev-3\)\]`,
      /--tw-shadow:\s*var\(--shadow-edge-strong\),\s*var\(--shadow-elev-3\)\s*;/
    ],
    ['.backdrop-blur-overlay', /--tw-backdrop-blur:\s*blur\(var\(--blur-overlay[,)]/],
    ['.rounded-xl', /border-radius:\s*var\(--radius-xl[,)]/],
    ['.p-6', /padding:\s*var\(--space-6\)\s*;/]
  ]) {
    assert.match(rule(utilities, selector), declaration, `Surface recipe ${selector}`);
  }
  const reduced = cssBlock(utilities, /@media \(prefers-reduced-transparency:\s*reduce\)\s*\{(?=\s*\.\\\[\\@media)/);
  assert.match(
    rule(reduced, String.raw`.\[\@media\(prefers-reduced-transparency\:reduce\)\]\:bg-surface-2`),
    /background-color:\s*var\(--color-surface-2[,)]/
  );
  assert.match(
    rule(reduced, String.raw`.\[\@media\(prefers-reduced-transparency\:reduce\)\]\:backdrop-filter-none`),
    /backdrop-filter:\s*none\s*;/
  );
  const unsupported = cssBlock(utilities, /@supports not \(backdrop-filter:[^{]+\{(?=\s*\.not-supports-)/);
  assert.match(
    rule(unsupported, String.raw`.not-supports-\[backdrop-filter\]\:bg-surface-2`),
    /background-color:\s*var\(--color-surface-2[,)]/
  );
  assert.doesNotMatch(css, /\.eg-surface\s*[,{]/, 'Surface marker must not become a shipped CSS rule (no stylesheet)');
});

test('UI ships the approved Text and Heading title recipes without an application Tailwind compiler', async () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const rule = (selector) => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return cssBlock(utilities, new RegExp(`${escaped}\\s*\\{`));
  };
  // The four fluid title recipes resolve to their token size, leading and weight.
  for (const size of ['section', 'hero', 'show', 'display']) {
    const recipe = rule(`.text-title-${size}`);
    assert.match(recipe, new RegExp(`font-size:\\s*var\\(--text-title-${size}(?:,[^;]+)?\\)\\s*;`));
    assert.match(recipe, new RegExp(`line-height:\\s*var\\(--tw-leading,\\s*var\\(--text-title-${size}--line-height`));
    assert.match(
      recipe,
      new RegExp(`font-weight:\\s*var\\(--tw-font-weight,\\s*var\\(--text-title-${size}--font-weight`)
    );
  }
  // Hero canvas glow uses the glyph text-shadow token; other accents reset it.
  assert.match(
    rule(String.raw`.\[text-shadow\:var\(--text-shadow-title-hero\)\]`),
    /text-shadow:\s*var\(--text-shadow-title-hero\)\s*;/
  );
  assert.match(rule(String.raw`.\[text-shadow\:none\]`), /text-shadow:\s*none\s*;/);
  for (const [selector, token] of [
    ['.text-fg-brand-default', '--color-fg-brand-default'],
    ['.text-fg-brand-raised', '--color-fg-brand-raised'],
    ['.text-fg-on-flood', '--color-fg-on-flood']
  ]) {
    assert.match(rule(selector), new RegExp(`color:\\s*var\\(${token}`));
  }
  for (const size of ['body-default', 'body-large', 'body-muted']) {
    assert.match(rule(`.text-${size}`), new RegExp(`font-size:\\s*var\\(--text-${size}`));
  }
  for (const color of ['fg-default', 'fg-secondary', 'fg-muted', 'status-warning', 'status-danger', 'fg-on-flood']) {
    assert.match(rule(`.text-${color}`), new RegExp(`color:\\s*var\\(--color-${color}`));
  }
  const emphasis = String.raw`.\[\&_strong\]\:\[font-weight\:var\(--text-heading-small--font-weight\)\]`;
  const emphasisIndex = utilities.indexOf(emphasis);
  assert.ok(emphasisIndex >= 0, 'Packed styles must contain the escaped body emphasis selector');
  assert.match(
    utilities.slice(emphasisIndex, emphasisIndex + 400),
    /strong[\s\S]*font-weight:\s*var\(--text-heading-small--font-weight\)/
  );
  assert.match(rule('.text-label-eyebrow'), /font-size:\s*var\(--text-label-eyebrow/);
  assert.match(rule('.font-display'), /font-family:\s*var\(--font-display/);
  assert.match(rule('.uppercase'), /text-transform:\s*uppercase\s*;/);
  // The eyebrow diamond is an empty decorative pseudo-element, emitted from static CVA utilities.
  for (const selector of [
    String.raw`.before\:rotate-45`,
    String.raw`.before\:size-2`,
    String.raw`.before\:bg-fg-brand-default`
  ]) {
    assert.ok(utilities.includes(selector), `Packed styles must retain eyebrow diamond utility ${selector}`);
  }
  // The actual Text recipes select these utilities; their presence elsewhere is not sufficient.
  const textSource = uiCvaSource('packages/ui/src/primitives/text/types.ts');
  const textRecipe = textSource.statements
    .filter(ts.isVariableStatement)
    .flatMap((statement) => [...statement.declarationList.declarations])
    .find((declaration) => declaration.name.getText() === 'textVariants')?.initializer;
  assert.ok(textRecipe && isCvaCall(textRecipe));
  const config = textRecipe.arguments[1];
  const truncate = recipeProperty(recipeProperty(config, 'variants'), 'truncate');
  const truncateClasses = staticCvaTokens(recipeProperty(truncate, 'true'), 'Text truncate classes');
  assert.deepEqual(truncateClasses, ['block', 'min-w-0', 'truncate']);
  const compounds = recipeProperty(config, 'compoundVariants');
  assert.ok(compounds && ts.isArrayLiteralExpression(compounds));
  const truncatedEyebrow = compounds.elements.find((compound) => {
    const variant = recipeProperty(compound, 'variant');
    return (
      variant &&
      ts.isStringLiteralLike(variant) &&
      variant.text === 'eyebrow' &&
      recipeProperty(compound, 'truncate')?.kind === ts.SyntaxKind.TrueKeyword
    );
  });
  assert.match(
    staticCvaTokens(recipeProperty(truncatedEyebrow, 'class'), 'Truncated eyebrow classes').join(' '),
    /(?:^| )before:inline-block before:me-2\.5(?: |$)/
  );
  const { Text } = await import(artifact('ui', ui.exports['.'].import));
  const { createElement } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const { JSDOM } = await import('jsdom');
  const dom = new JSDOM(
    renderToString(
      createElement(
        'div',
        null,
        createElement(Text, { truncate: true, children: 'Complete eyebrow copy' }),
        createElement(Text, { variant: 'eyebrow', tone: 'flood', id: 'flood-ink' }, 'Live'),
        createElement(
          Text,
          { tone: 'flood', asChild: true, truncate: true },
          createElement('span', { id: 'flood-slot' }, 'Full label')
        )
      )
    )
  );
  try {
    const text = dom.window.document.querySelector('p.eg-text');
    assert.ok(text);
    assert.equal(text.textContent, 'Complete eyebrow copy');
    for (const name of ['block', 'min-w-0', 'truncate', 'before:inline-block', 'before:me-2.5']) {
      assert.ok(text.classList.contains(name), `Packed Text must select ${name}`);
    }
    assert.equal(text.classList.contains('inline-flex'), false);
    assert.equal(text.hasAttribute('truncate'), false);
    const doc = dom.window.document;
    for (const [id, tag, copy] of [
      ['flood-ink', 'P', 'Live'],
      ['flood-slot', 'SPAN', 'Full label']
    ]) {
      const root = doc.getElementById(id);
      assert.equal(root.tagName, tag);
      assert.equal(root.textContent, copy);
      assert.equal(root.children.length, 0);
      assert.ok(root.classList.contains('text-fg-on-flood'));
      assert.ok(root.classList.contains('before:bg-fg-on-flood'));
      assert.ok(
        !root.classList.contains('text-fg-secondary') && !root.classList.contains('before:bg-fg-brand-default')
      );
      assert.equal(root.hasAttribute('tone'), false);
    }
  } finally {
    dom.window.close();
  }
  assert.match(rule(String.raw`.before\:bg-fg-on-flood::before`), /background-color:\s*var\(--color-fg-on-flood[,)]/);
  assert.match(rule('.block'), /display:\s*block/);
  assert.match(rule('.min-w-0'), /min-width:\s*var\(--space-0[,)]/);
  const truncateRule = rule('.truncate');
  for (const declaration of [/overflow:\s*hidden/, /text-overflow:\s*ellipsis/, /white-space:\s*nowrap/]) {
    assert.match(truncateRule, declaration);
  }
  for (const [name, declaration] of [
    ['before:inline-block', /display:\s*inline-block/],
    ['before:me-2.5', /margin-inline-end:\s*calc\(var\(--space-1\)\s*\*\s*2\.5\)/]
  ]) {
    const selector = '.' + name.replace(/[^\w-]/g, '\\$&');
    const index = utilities.indexOf(selector);
    assert.ok(index >= 0, `Missing Text eyebrow utility ${name}`);
    assert.match(utilities.slice(index, index + 500), declaration);
  }
  const theme = readFileSync(resolve(root, 'packages/tokens/src/theme.css'), 'utf8');
  for (const token of ['--text-title-hero', '--text-shadow-title-hero']) {
    assert.ok(theme.includes(`${token}:`), `Title recipes must reference the existing token ${token}`);
    assert.doesNotMatch(css, new RegExp(`${token}\\s*:`), `UI must not redefine ${token}`);
  }
  const uncomposed = css
    .replaceAll('data-eg-register="pulso"', 'data-eg-register=pulso')
    .replace(`${pulsoShowCapSelector} {`, '')
    .replace(`${footerMottoSelector} {`, '');
  assert.doesNotMatch(
    uncomposed,
    /\.eg-(?:text|heading)\s*[,{]/,
    'Aside from the exact scoped Hero/Closing and Footer utilities, Text/Heading markers must not become shipped CSS rules'
  );
});

test('IconButton compact suppression ships as a direct-parent attribute rule', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const rule = css.match(/\[data-icon-button-target=["']?compact["']?\]\s*>\s*[^{,]*::after\s*\{[^}]*\}/);
  assert.ok(rule, 'Compact hit-area suppression rule is shipped');
  assert.match(rule[0], /content:\s*none/);
  assert.doesNotMatch(rule[0].split('{')[0], /\.eg-/, 'No eg-* marker is used as the styling selector');
});

test('UI ships every static IconButton CVA utility, native resets and scoped state recipes', async () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const file = uiCvaSource('packages/ui/src/atoms/icon-button/types.ts');
  const classes = new Set();
  const add = (node) => {
    for (const token of staticCvaTokens(node, 'IconButton CVA class list')) {
      classes.add(token);
    }
  };
  const visit = (node) => {
    if (isCvaCall(node)) {
      const [base, config] = node.arguments;
      add(base);
      const variants = config.properties.find((property) => property.name?.getText(file) === 'variants');
      for (const axis of variants.initializer.properties) {
        for (const value of axis.initializer.properties) {
          add(value.initializer);
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  assertIncludesForcedColorsFocusRing(classes);
  assert.ok(classes.size > 50, 'Scan both root and icon recipes, not a hand-maintained subset');
  for (const token of classes) {
    if (token === 'eg-icon-btn' || token === 'group/icon-button') {
      continue;
    }
    const escaped = '.' + token.replace(/([^a-zA-Z0-9_-])/g, '\\$1');
    assert.ok(utilities.includes(escaped), `Missing IconButton utility ${token}`);
  }
  const emittedRule = (token) => {
    assert.ok(classes.has(token), `IconButton recipe must use ${token}`);
    const escaped = '.' + token.replace(/([^a-zA-Z0-9_-])/g, '\\$1');
    const start = utilities.indexOf(escaped);
    assert.ok(start >= 0, `Missing emitted IconButton selector ${token}`);
    const end = utilities.indexOf('}', utilities.indexOf('{', start));
    assert.ok(end > start, `Unclosed emitted IconButton selector ${token}`);
    return utilities.slice(start, end + 1);
  };
  const size = emittedRule('after:size-14');
  assert.match(size, /::after/);
  assert.match(size, /width:\s*var\(--space-14\)/);
  assert.match(size, /height:\s*var\(--space-14\)/);
  for (const axis of ['left', 'top']) {
    assert.match(
      emittedRule(`after:${axis}-[calc(50%_-_var(--space-14)_/_2)]`),
      /calc\(50%\s*-\s*var\(--space-14\)\s*\/\s*2\)/
    );
  }
  assert.match(
    emittedRule('[&:not([data-disabled]):active]:bg-surface-3'),
    /background-color:\s*var\(--color-surface-3/
  );
  assert.match(emittedRule('[&:not([data-disabled]):active:not(:focus-visible)]:shadow-btn-pressed'), /--tw-shadow:/);
  assert.match(emittedRule('focus-visible:shadow-focus'), /--tw-shadow:/);
  assert.match(emittedRule('motion-reduce:transition-none'), /transition-property:\s*none/);
  for (const reset of ['transform-none', 'translate-none', 'scale-100']) {
    assert.ok(classes.has(reset), `IconButton must keep legacy reset ${reset}`);
  }
  assert.ok(![...classes].some((token) => /active.*scale-94|ease-spring/.test(token)));
  assert.ok([...classes].some((token) => token.includes('--duration-press') && token.includes('transition:')));
  assert.match(utilities, /prefers-reduced-motion:\s*no-preference/);
  assert.match(utilities, /prefers-reduced-motion:\s*reduce/);
  assert.doesNotMatch(utilities, /\.eg-icon-btn[^a-z-]/, 'No new marker recipe or stylesheet');
  const { IconButton, Icon } = await import(artifact('ui', ui.exports['.'].import));
  const { createElement } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const html = renderToString(
    createElement(IconButton, { label: 'Search', icon: createElement(Icon, { name: 'search' }) })
  );
  assert.match(html, /^<button [^>]*type="button"/);
  assert.match(html, /eg-icon-btn/);
  assert.match(html, /aria-hidden="true"/);
  assert.match(html, /<span style="[^"]*position:absolute[^>]*>Search<\/span>/);
  assert.doesNotMatch(html, /aria-label=|aria-pressed=|data-state=|eg-icon-btn--/);
});

test('UI JavaScript remains importable without a CSS loader', async () => {
  const entry = artifact('ui', ui.exports['.'].import);
  const imports = ts.preProcessFile(readFileSync(entry, 'utf8'), true).importedFiles;
  assert.ok(!imports.some(({ fileName }) => fileName.endsWith('.css')), 'Styles must remain an explicit import');
  const { createElement } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const { Gauge, VisuallyHidden } = await import(entry);
  assert.match(renderToString(createElement(Gauge, { label: 'CSS consumer', value: 42 })), /role="meter"/);
  const hidden = renderToString(createElement(VisuallyHidden, null, 'Hidden note'));
  assert.match(hidden, /<span class="eg-visually-hidden"[^>]*clip:rect\(0, 0, 0, 0\)[^>]*>Hidden note<\/span>/);
});

test('Button emits every static CVA utility and its approved native resets and motion tokens', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const source = uiCvaSource('packages/ui/src/atoms/button/types.ts');
  const classes = new Set();
  function collect(node) {
    const text = cvaClassText(node);
    if (ts.isPropertyAssignment(node)) {
      const property = node.name.getText(source);
      if (property === 'compoundVariants') {
        // Compound predicates such as ['primary', 'secondary'] are variant values, not utilities.
        assert.ok(ts.isArrayLiteralExpression(node.initializer));
        for (const row of node.initializer.elements) {
          assert.ok(ts.isObjectLiteralExpression(row));
          for (const paint of row.properties) {
            if (ts.isPropertyAssignment(paint) && ['class', 'className'].includes(paint.name.getText(source))) {
              collect(paint.initializer);
            }
          }
        }
      } else if (property !== 'defaultVariants') {
        collect(node.initializer);
      }
    } else if (text !== undefined) {
      for (const name of text.split(/\s+/).filter(Boolean)) {
        classes.add(name);
      }
    } else {
      ts.forEachChild(node, collect);
    }
  }
  function visit(node) {
    if (isCvaCall(node)) {
      for (const argument of node.arguments) {
        collect(argument);
      }
    } else {
      ts.forEachChild(node, visit);
    }
  }
  visit(source);
  assertIncludesForcedColorsFocusRing(classes);
  for (const utility of ['bg-action-primary-solid-bg', 'border-transparent', 'bg-none', '[box-shadow:none]']) {
    assert.ok(classes.has(`[:root[data-eg-register=pulso]_&]:${utility}`), utility);
  }
  for (const name of classes) {
    if (['eg-btn', 'eg-btn__icon', 'group/button'].includes(name)) {
      continue;
    }
    const selector = '.' + name.replace(/[^\w-]/g, '\\$&');
    assert.ok(css.includes(selector), `Missing Button utility ${name}`);
  }
  assert.ok(classes.size > 75, 'Scan the full root and icon-slot CVA recipes');
  for (const token of [
    '--gradient-btn-primary',
    '--gradient-btn-primary-hover',
    '--gradient-btn-secondary',
    '--gradient-btn-secondary-hover',
    '--shadow-btn-primary',
    '--shadow-btn-primary-hover',
    '--shadow-btn-pressed',
    '--shadow-focus',
    '--duration-press',
    '--ease-snappy'
  ]) {
    assert.ok(css.includes(`var(${token})`), token);
  }
  assert.match(css, /--tw-translate-y:\s*1px\s*;/);
  assert.match(css, /translate:\s*var\(--tw-translate-x\) var\(--tw-translate-y\)/);
  assert.match(css, /--tw-scale-x:\s*97%\s*;/);
  assert.match(css, /scale:\s*var\(--tw-scale-x\) var\(--tw-scale-y\)/);
  assert.match(css, /box-sizing:\s*border-box/);
  assert.match(css, /border-style:\s*solid/);
  assert.match(css, /font-weight:\s*var\(--text-cta-label--font-weight/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
});

test('ModuleCard ships named article SSR and keeps its composition recipes private', async () => {
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const exported = await import(artifact('ui', ui.exports['.'].import));
  const html = renderToStaticMarkup(
    createElement(exported.ModuleCard, {
      title: 'Capability',
      status: 'error',
      variant: 'banded',
      tone: 'overlay',
      actions: createElement(exported.Button, null, 'Retry'),
      footer: 'Updated today',
      children: 'Check the connection.',
      className: 'col-span-full'
    })
  );
  const heading = /<h2[^>]*id="([^"]+)"/.exec(html);
  assert.ok(heading, 'The card generates one native h2');
  assert.ok(html.includes(`aria-labelledby="${heading[1]}"`));
  assert.match(html, /^<article\b/);
  assert.match(html, /data-state="error"/);
  assert.match(html, /data-variant="banded"/);
  assert.match(html, /data-tone="overlay"/);
  assert.ok(html.includes('Needs attention'));
  for (const marker of [
    'eg-module-card',
    'eg-module-card__head',
    'eg-module-card__name',
    'eg-module-card__body',
    'eg-module-card__actions',
    'eg-module-card__foot',
    'eg-badge',
    'eg-icon',
    'eg-surface',
    'col-span-full'
  ]) {
    assert.ok(html.includes(marker), marker);
  }
  assert.doesNotMatch(html, /role="(?:alert|status)"|aria-live=|tabindex=/);
  for (const name of ['useModuleCard', 'moduleCardVariants', 'moduleCardHeadVariants', 'ModuleCardNativeProps']) {
    assert.equal(Object.hasOwn(exported, name), false, name);
  }
});

test('ModuleCard ships scanned state, band, layout and legacy-reset utilities without a new stylesheet', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const rule = (selector) => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return cssBlock(utilities, new RegExp(`${escaped}[^{]*\\{`));
  };
  for (const selector of [
    String.raw`.data-\[state\=error\]\:border-status-danger\/40`,
    String.raw`.data-\[state\=stopped\]\:bg-transparent`,
    String.raw`.data-\[state\=stopped\]\:bg-none`,
    String.raw`.data-\[state\=stopped\]\:shadow-none`,
    String.raw`.data-\[state\=stopped\]\:border-dashed`,
    String.raw`.data-\[state\=stopped\]\:border-border-control`,
    String.raw`.data-\[tone\=overlay\]\:bg-none`,
    String.raw`.group-data-\[tone\=overlay\]\/module-card\:px-5`,
    String.raw`.last\:rounded-b-xl`,
    String.raw`.\[\&\>\:last-child\:not\(\:first-child\)\]\:ml-0`,
    String.raw`.\[\&\>\:last-child\:not\(\:first-child\)\]\:ms-auto`
  ]) {
    assert.ok(utilities.includes(selector), `Missing ModuleCard utility ${selector}`);
  }
  assert.match(rule('.col-span-full'), /grid-column:\s*1\s*\/\s*-1/);
  assert.match(rule('.transform-none'), /transform:\s*none/);
  assert.match(rule('.transition-none'), /transition-property:\s*none/);
  assert.match(rule('.overflow-visible'), /overflow:\s*visible/);
  assert.match(rule('.border-x-0'), /border-inline-(?:width|style):/);
  assert.match(rule('.text-cta-label'), /font-weight:[^;]*var\(--text-cta-label--font-weight[,)]/);
  assert.match(rule('.text-heading-small'), /font-size:\s*var\(--text-heading-small[,)]/);
  assert.match(rule('.bg-surface-3'), /background-color:\s*var\(--color-surface-3[,)]/);
  assert.match(rule('.bg-surface-0'), /background-color:\s*var\(--color-surface-0[,)]/);
  assert.doesNotMatch(utilities, /\.eg-module-card[^{}]*\{/);
  assert.ok(css.includes('.eg-module-card:hover'), 'Legacy consumers remain untouched in the components layer');
  const source = readFileSync(resolve(root, 'packages/ui/src/molecules/module-card/useModuleCard.ts'), 'utf8');
  assert.match(source, /surfaceVariants\(/);
  assert.doesNotMatch(source, /Panel|PageHeader|Notice|background:|backdrop-filter:/);
  assert.ok(!existsSync(resolve(root, 'packages/ui/src/molecules/module-card/module-card.css')));
});

test('NowCard ships badge-first named article SSR, full density copy and no private helpers', async () => {
  const exported = await import(artifact('ui', ui.exports['.'].import));
  const { createElement } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const badge = createElement(exported.Badge, null, 'Building');
  const render = (props) =>
    renderToString(
      createElement(exported.NowCard, {
        title: 'Currently building',
        statusBadge: badge,
        children: [
          createElement(exported.NowCardBody, {
            key: 'body',
            children: createElement('p', null, 'Shipping the web catalog layer for the design system.')
          }),
          createElement(exported.NowCardFooter, {
            key: 'foot',
            children: [
              createElement(exported.NowCardDetail, {
                key: 'detail',
                children: ['Next stream ', createElement('b', null, 'Thursday')]
              }),
              createElement(exported.Link, {
                key: 'live',
                href: '#live',
                variant: 'underlined',
                children: 'Watch live'
              })
            ]
          })
        ],
        ...props
      })
    );
  const html = render({ id: 'now-md', className: 'col-span-full' });
  const heading = /<h3[^>]*id="([^"]+)"/.exec(html);
  assert.ok(heading, 'The card generates one native h3');
  assert.ok(html.includes(`aria-labelledby="${heading[1]}"`));
  assert.match(html, /^<article\b/);
  assert.ok(html.includes('data-size="md"'));
  // Badge-first DOM/reading order: the wrapper is the article's first content, before the heading.
  const articleStart = html.indexOf('<article');
  const badgeIndex = html.indexOf('eg-now-card__badge');
  const headingIndex = html.indexOf('<h3');
  assert.ok(badgeIndex > articleStart && badgeIndex < headingIndex, 'Badge must precede the heading');
  assert.ok(html.includes('Building'));
  const { JSDOM } = await import('jsdom');
  const badgeDOM = new JSDOM(html);
  const status = badgeDOM.window.document.querySelector('.eg-now-card__badge');
  assert.equal(status?.closest('[aria-hidden="true"]'), null, 'The status wrapper stays readable');
  assert.equal(status?.querySelector('.eg-badge')?.closest('[aria-hidden="true"]'), null);
  badgeDOM.window.close();
  for (const marker of [
    'eg-now-card__body',
    'eg-now-card__foot',
    'eg-now-card__detail',
    'Watch live',
    'col-span-full'
  ]) {
    assert.ok(html.includes(marker), marker);
  }
  assert.equal(html.match(/<a\b/g)?.length, 1, 'exactly one footer tab stop');
  // Omitted, null and boolean slots render no wrapper at all.
  for (const slot of [undefined, null, false]) {
    assert.ok(!render({ statusBadge: slot }).includes('eg-now-card__badge'), String(slot));
  }
  const sm = render({ size: 'sm' });
  assert.ok(sm.includes('data-size="sm"'));
  assert.ok(sm.includes('<h3'), 'sm still renders the heading');
  assert.match(sm, /Shipping the web catalog layer for the design system\./, 'sm renders the full copy');
  assert.ok(sm.includes('eg-now-card__foot'), 'sm renders the full footer');
  const compactDOM = new JSDOM(sm);
  const ownedCopy = compactDOM.window.document.querySelector('.eg-now-card__body');
  assert.ok(ownedCopy);
  assert.doesNotMatch(ownedCopy.outerHTML, /truncate|line-clamp|whitespace-nowrap/);
  compactDOM.window.close();
  // v0.4 (#564): the opt-in band. The wrapper carries recipe R1, the prop never reaches the article, and the default and
  // the explicit 'badge' presentation (and an unknown runtime value) render the unchanged pill.
  const bandUtilities = [
    'flex',
    'mt-6',
    'mb-3',
    'items-center',
    'gap-2',
    'rounded-sm',
    'border',
    'border-alpha-red-22',
    'bg-alpha-red-12',
    'px-2.5',
    'py-1.5',
    'font-display',
    'text-label-eyebrow',
    'text-primitive-red-250',
    'uppercase',
    'shadow-edge',
    'wrap-anywhere'
  ];
  const label = createElement('span', null, 'Building');
  for (const [size, inset] of [
    ['md', 'mx-6'],
    ['sm', 'mx-4']
  ]) {
    const band = render({ statusPresentation: 'band', statusBadge: label, size, id: 'now-band' });
    assert.ok(!/statuspresentation/i.test(band), 'statusPresentation is consumed, never forwarded');
    const bandDOM = new JSDOM(band);
    const bandWrapper = bandDOM.window.document.querySelector('.eg-now-card__badge');
    assert.ok(bandWrapper, `The ${size} band renders its wrapper`);
    assert.equal(bandDOM.window.document.querySelector('article')?.firstElementChild, bandWrapper);
    const classes = bandWrapper.className.split(/\s+/);
    for (const utility of [...bandUtilities, inset]) {
      assert.ok(classes.includes(utility), `The ${size} band carries ${utility}`);
    }
    for (const utility of ['px-6', 'pt-6', 'pb-3']) {
      assert.ok(!classes.includes(utility), `The ${size} band drops ${utility}`);
    }
    assert.equal(classes.filter((name) => name.startsWith('mx-')).length, 1, 'One inset class');
    assert.equal(bandWrapper.textContent, 'Building');
    assert.equal(bandWrapper.closest('[aria-hidden="true"]'), null, 'The band stays readable');
    bandDOM.window.close();
  }
  const pill = render({ id: 'now-pill' });
  assert.match(pill, /class="eg-now-card__badge flex px-6 pt-6 pb-3"/, 'The default class list is unchanged');
  for (const value of ['badge', 'ribbon', '']) {
    assert.equal(render({ id: 'now-pill', statusPresentation: value }), pill, `statusPresentation ${value}`);
  }
  for (const name of [
    'useNowCard',
    'NowCardContext',
    'nowCardVariants',
    'nowCardBodyVariants',
    'nowCardFootVariants',
    'nowCardDetailVariants',
    'nowCardDetailValueVariants'
  ]) {
    assert.equal(Object.hasOwn(exported, name), false, name);
  }
});

test('NowCard ships Surface frame, banded footer, wrapping and sm density utilities without a stylesheet', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const rule = (selector) => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return cssBlock(utilities, new RegExp(`${escaped}[^{]*\\{`));
  };
  // Surface-composed frame and the surface-0 band keep their token paints.
  assert.match(rule('.bg-surface-1'), /background-color:\s*var\(--color-surface-1[,)]/);
  assert.match(rule('.bg-surface-0'), /background-color:\s*var\(--color-surface-0[,)]/);
  assert.match(rule('.shadow-none'), /--tw-shadow:\s*0 0 #0000/);
  for (const selector of [
    '.overflow-hidden',
    '.min-w-0',
    '.flex-col',
    '.flex-wrap',
    '.border-x-0',
    '.border-b-0',
    '.border-t',
    '.rounded-xl',
    '.rounded-b-xl',
    '.text-body-large',
    '.text-fg-secondary',
    '.text-fg-muted',
    '.font-display',
    '.text-meta',
    '.uppercase',
    '.tabular-nums',
    '.justify-between',
    String.raw`.\[\&_b\]\:text-fg-default`,
    String.raw`.\[\&_b\]\:font-\(weight\:--text-title-section--font-weight\)`
  ]) {
    assert.ok(utilities.includes(selector), `Missing NowCard utility ${selector}`);
  }
  // The emphasized <b> value keeps the planned 800 emphasis through the existing weight token.
  assert.match(
    rule(String.raw`.\[\&_b\]\:font-\(weight\:--text-title-section--font-weight\)`),
    /font-weight:[^;]*var\(--text-title-section--font-weight/
  );
  // sm density: positive smaller padding and the smaller body copy step.
  assert.match(rule('.p-6'), /padding:\s*var\(--space-6[,)]/);
  assert.match(rule('.p-4'), /padding:\s*var\(--space-4[,)]/);
  assert.match(rule('.text-body-default'), /font-size:\s*var\(--text-body-default[,)]/);
  assert.match(rule('.text-body-large'), /font-size:\s*var\(--text-body-large[,)]/);
  // v0.4 (#564): recipe R1 of the opt-in status band ships as static token-backed utilities, with no stylesheet.
  for (const selector of [
    '.mt-6',
    '.mb-3',
    '.mx-6',
    '.mx-4',
    '.items-center',
    '.gap-2',
    '.rounded-sm',
    '.border',
    '.border-alpha-red-22',
    '.bg-alpha-red-12',
    String.raw`.px-2\.5`,
    String.raw`.py-1\.5`,
    '.font-display',
    '.text-label-eyebrow',
    '.text-primitive-red-250',
    '.uppercase',
    '.shadow-edge',
    '.wrap-anywhere'
  ]) {
    assert.ok(utilities.includes(selector), `Missing NowCard band utility ${selector}`);
  }
  assert.match(rule('.mt-6'), /margin-top:\s*var\(--space-6[,)]/);
  assert.match(rule('.mb-3'), /margin-bottom:\s*var\(--space-3[,)]/);
  assert.match(rule('.mx-6'), /margin-inline:\s*var\(--space-6[,)]/);
  assert.match(rule('.mx-4'), /margin-inline:\s*var\(--space-4[,)]/);
  assert.match(rule('.items-center'), /align-items:\s*center/);
  assert.match(rule('.gap-2'), /gap:\s*var\(--space-2[,)]/);
  assert.match(rule('.rounded-sm'), /border-radius:\s*var\(--radius-sm[,)]/);
  // `.border` prefixes other utilities such as `.border-collapse`, so match its own rule exactly.
  assert.match(cssBlock(utilities, /\.border\s*\{/), /border-width:\s*1px/);
  assert.match(rule('.border-alpha-red-22'), /border-color:\s*var\(--color-alpha-red-22[,)]/);
  assert.match(rule('.bg-alpha-red-12'), /background-color:\s*var\(--color-alpha-red-12[,)]/);
  assert.match(rule(String.raw`.px-2\.5`), /padding-inline:\s*calc\(var\(--space-1\)\s*\*\s*2\.5\)/);
  assert.match(rule(String.raw`.py-1\.5`), /padding-block:\s*calc\(var\(--space-1\)\s*\*\s*1\.5\)/);
  assert.match(rule('.font-display'), /font-family:\s*var\(--font-display[,)]/);
  assert.match(rule('.text-primitive-red-250'), /color:\s*var\(--color-primitive-red-250[,)]/);
  assert.match(rule('.uppercase'), /text-transform:\s*uppercase/);
  assert.match(rule('.shadow-edge'), /--tw-shadow:\s*inset 0 1px 0/);
  assert.match(rule('.wrap-anywhere'), /overflow-wrap:\s*anywhere/);
  // The eyebrow step carries its four companion properties from the token, so the band reads 11.2px, 700, 0.12em.
  const eyebrow = rule('.text-label-eyebrow');
  assert.match(eyebrow, /font-size:\s*var\(--text-label-eyebrow[,)]/);
  assert.match(eyebrow, /line-height:[^;]*--text-label-eyebrow--line-height/);
  assert.match(eyebrow, /letter-spacing:[^;]*--text-label-eyebrow--letter-spacing/);
  assert.match(eyebrow, /font-weight:[^;]*--text-label-eyebrow--font-weight/);
  assertNoStandaloneMarker(
    utilities,
    'eg-now-card',
    String.raw`\.eg-now-card(?:__badge)? ${scannedSelector}(?:${boundedCardContext})?`
  );
  for (const [utility, declaration] of [
    ['bg-transparent', /background-color:\s*transparent/],
    ['border-t-border-subtle', /border-top-color:\s*var\(--color-border-subtle[,)]/]
  ]) {
    const name = `[:root[data-eg-register=pulso]_.eg-now-card_&]:${utility}`;
    assert.match(rule(`:root[data-eg-register=pulso] .eg-now-card .${name.replace(/[^\w-]/g, '\\$&')}`), declaration);
  }
  assert.ok(!existsSync(resolve(root, 'packages/ui/src/molecules/now-card/now-card.css')));
});

test('TerminalCard ships named group SSR with decorative chrome and status/caret rows', async () => {
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const exported = await import(artifact('ui', ui.exports['.'].import));
  const html = renderToStaticMarkup(
    createElement(
      exported.TerminalCard,
      { label: 'Profile', id: 'terminal-ssr', className: 'w-96' },
      createElement(exported.TerminalCardBar, { key: 'bar', shell: 'zsh' }, '~/egdev'),
      createElement(exported.TerminalCardList, {
        key: 'list',
        items: [
          { term: 'user', value: 'egdev' },
          { term: 'status', value: 'online', tone: 'success' },
          { term: 'build', value: 'agent-teams', caret: true }
        ]
      })
    )
  );
  assert.match(
    html,
    /^<div id="terminal-ssr" role="group" aria-label="Profile" class="eg-surface [^"]*eg-terminal-card /
  );
  assert.ok(html.includes('w-96'), 'Consumer width lands on the root');
  assert.ok(html.includes('eg-terminal-card__bar'));
  assert.ok(html.includes('eg-terminal-card__shell'));
  const { JSDOM } = await import('jsdom');
  const dom = new JSDOM(html);
  const cells = [...dom.window.document.querySelectorAll('dl > dt, dl > dd')].map((cell) => [
    cell.tagName.toLowerCase(),
    cell.textContent
  ]);
  dom.window.close();
  assert.deepEqual(cells, [
    ['dt', 'user'],
    ['dd', 'egdev'],
    ['dt', 'status'],
    ['dd', 'online'],
    ['dt', 'build'],
    ['dd', 'agent-teams']
  ]);
  assert.match(html, /<dd[^>]*data-tone="success"[^>]*>/);
  const caret = /<span aria-hidden="true" class="([^"]*eg-terminal-card__caret[^"]*)"/.exec(html);
  assert.ok(caret, 'The caret row renders exactly one decorative cursor');
  assert.ok(caret[1].includes('animate-pulse') && caret[1].includes('motion-reduce:animate-none'));
  assert.doesNotMatch(html, /tabindex=|aria-live=|<button|<a /);
  for (const name of ['useTerminalCard', 'terminalCardVariants', 'TerminalCardNativeProps']) {
    assert.equal(Object.hasOwn(exported, name), false, name);
  }
  const blank = renderToStaticMarkup(createElement(exported.TerminalCard, { label: '   ' }, null));
  assert.equal(blank, '', 'A blank label renders nothing, never an unnamed group');
});

test('TerminalCard ships scanned band, wrap, tone and caret pulse utilities without a stylesheet', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const rule = (selector) => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return cssBlock(utilities, new RegExp(`${escaped}[^{]*\\{`));
  };
  for (const selector of [
    '.bg-surface-1',
    '.bg-surface-2',
    '.rounded-xl',
    '.rounded-t-xl',
    '.border-b',
    '.overflow-hidden',
    '.min-w-0',
    String.raw`.grid-cols-\[auto_1fr\]`,
    '.gap-x-4',
    '.gap-y-1\\.5',
    String.raw`.\[overflow-wrap\:anywhere\]`,
    '.tabular-nums',
    '.font-mono',
    '.animate-pulse',
    String.raw`.motion-reduce\:animate-none`,
    '.w-2',
    '.h-4',
    '.bg-fg-brand-default',
    '.align-text-bottom',
    '.ms-auto',
    '.text-fg-brand-raised',
    '.text-status-success',
    String.raw`.data-\[tone\=success\]\:text-status-success`,
    '.text-body-default',
    '.text-label-default'
  ]) {
    assert.ok(utilities.includes(selector), `Missing TerminalCard utility ${selector}`);
  }
  const rim = rule(String.raw`.\[\:root\[data-eg-register\=pulso\]_\&\]\:border-alpha-red-22`);
  assert.match(
    rim,
    /border-color:\s*var\(--color-alpha-red-22[,)]/,
    'The Pulso rim ships as a scanned utility (TC2-04)'
  );
  assert.match(rule('.grid-cols-\\[auto_1fr\\]'), /grid-template-columns:\s*auto\s+1fr/);
  assert.match(rule('.\\[overflow-wrap\\:anywhere\\]'), /overflow-wrap:\s*anywhere/);
  assert.match(
    rule('.data-\\[tone\\=success\\]\\:text-status-success'),
    /color:\s*var\(--color-status-success(?:,[^)]*)?\)/,
    'Success tone repaints the value through the status token'
  );
  assert.match(
    rule('.animate-pulse'),
    /animation:[^;]*var\(--animate-pulse[,)]/,
    'The caret pulses through the existing token'
  );
  assert.ok(css.includes('@media (prefers-reduced-motion: reduce)'));
  assert.match(
    css,
    /\.motion-reduce\\:animate-none[^{]*\{[^}]*animation:\s*none/,
    'The caret pulse stops under reduced motion'
  );
  assertNoStandaloneMarker(utilities, 'eg-terminal-card', String.raw`\.eg-terminal-card ${scannedSelector}`);
  const width = '[:where(:root[data-eg-register=pulso]_&)]:w-[min(100%,var(--container-pulso-terminal))]';
  assert.match(
    rule(`:where(:root[data-eg-register=pulso] .${width.replace(/[^\w-]/g, '\\$&')})`),
    /width:\s*min\(100%,\s*var\(--container-pulso-terminal\)\)/
  );
  for (const [utility, declaration] of [
    ['bg-transparent', /background-color:\s*transparent/],
    ['bg-none', /background-image:\s*none/],
    ['shadow-none', /--tw-shadow:\s*0 0 #0000/],
    ['border-b-border-subtle', /border-bottom-color:\s*var\(--color-border-subtle[,)]/]
  ]) {
    const name = `[:root[data-eg-register=pulso]_.eg-terminal-card_&]:${utility}`;
    assert.match(
      rule(`:root[data-eg-register=pulso] .eg-terminal-card .${name.replace(/[^\w-]/g, '\\$&')}`),
      declaration
    );
  }
  const source = readFileSync(resolve(root, 'packages/ui/src/molecules/terminal-card/useTerminalCard.ts'), 'utf8');
  assert.match(source, /surfaceVariants\(/);
  assert.doesNotMatch(source, /Panel|ModuleCard|background:|backdrop-filter:/);
  assert.ok(!existsSync(resolve(root, 'packages/ui/src/molecules/terminal-card/terminal-card.css')));
});

test('pilot Chrome bounds retries to the startup handshake', async (t) => {
  for (const stalled of ['Browser.getVersion', 'Target.createTarget', 'Runtime.evaluate']) {
    await t.test(stalled, async (t) => {
      const startup = stalled !== 'Runtime.evaluate';
      const recovers = stalled === 'Browser.getVersion';
      const deadline = startup ? 60_000 : 15_000;
      const temporary = mkdtempSync(join(tmpdir(), 'egdev-pilot-browser-'));
      const launches = [];
      const replies = {
        'Browser.getVersion': { product: 'Chrome/test' },
        'Target.createTarget': { targetId: 'target' },
        'Target.attachToTarget': { sessionId: 'session' }
      };
      t.mock.timers.enable({ apis: ['setTimeout'] });
      t.mock.method(childProcess, 'spawn', (command, args) => {
        assert.equal(command, chromePath);
        const chrome = new EventEmitter();
        const input = new PassThrough();
        const output = new PassThrough();
        const launch = { args, previousClosed: launches.at(-1)?.closed, closed: false };
        launches.push(launch);
        chrome.stdio = [null, null, new PassThrough(), input, output];
        chrome.kill = () => {
          launch.closed = true;
          chrome.emit('close');
        };
        input.setEncoding('utf8').on('data', (message) => {
          const { id, method } = JSON.parse(message.slice(0, -1));
          const result = replies[method];
          if (result && (method !== stalled || (recovers && launches.length === 2))) {
            output.write(`${JSON.stringify({ id, result })}\0`);
          }
        });
        return chrome;
      });
      syncBuiltinESMExports();
      t.after(() => {
        t.mock.restoreAll();
        syncBuiltinESMExports();
        rmSync(temporary, { recursive: true, force: true });
      });

      let runs = 0;
      const result = withPilotBrowser(temporary, async ({ evaluate, product }) => {
        runs += 1;
        assert.equal(product, 'Chrome/test');
        await evaluate('1');
      }).catch((error) => error);
      await flush();
      const closed = () => launches.map((launch) => launch.closed);
      t.mock.timers.tick(deadline - 1);
      await flush();
      assert.deepEqual(closed(), [false], `${stalled} must retain its ${deadline} ms deadline`);
      t.mock.timers.tick(1);
      await flush();

      if (startup) {
        assert.deepEqual(closed(), [true, false]);
        assert.equal(launches[1].previousClosed, true);
        const profiles = launches.map(({ args }) => {
          assert.ok(args.includes('--disable-gpu'));
          assert.ok(args.includes('--disable-dev-shm-usage'));
          const profile = args.find((arg) => arg.startsWith('--user-data-dir='));
          assert.ok(profile);
          return profile;
        });
        assert.notEqual(profiles[0], profiles[1]);
        t.mock.timers.tick(recovers ? 15_000 : 60_000);
        await flush();
      }
      assert.deepEqual(closed(), startup ? [true, true] : [true]);
      assert.equal((await result)?.message, `${recovers ? 'Runtime.evaluate' : stalled} timed out: `);
      assert.equal(runs, !startup || recovers ? 1 : 0);
    });
  }
});

test('TerminalCard native CSS preserves Grafito and scopes the frame, bar and width to Pulso', {
  skip: !existsSync(chromePath) && 'Chrome not installed'
}, async (t) => {
  const { createElement: h } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { Grid, GridItem, SectionShell, TerminalCard, TerminalCardBar, TerminalCardList } = await import(
    artifact('ui', ui.exports['.'].import)
  );
  const items = [
    {
      term: 'Deployment target region',
      value: 'eu-west-1-primary-with-secondary-failover-and-managed-replication',
      caret: true
    },
    { term: 'Status', value: 'Online', tone: 'success' }
  ];
  const markup = (className) => {
    const card = h(
      TerminalCard,
      { label: 'Profile', className },
      h(TerminalCardBar, { shell: 'zsh' }, '~/egdev/very-long-project-directory-name'),
      h(TerminalCardList, { items })
    );
    const grid = h(
      Grid,
      { columnCount: 12, gap: 10, collapseBelow: 860 },
      h(GridItem, { id: 'media', span: 5 }, 'About the studio'),
      h(GridItem, { id: 'column', span: 7 }, card)
    );
    return renderToStaticMarkup(h(SectionShell, { register: 'pro', 'aria-label': 'About' }, grid));
  };
  const tokenCss = readFileSync(artifact('tokens', tokens.exports['./tokens.css']), 'utf8');
  const uiCss = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const temporary = mkdtempSync(join(tmpdir(), 'egdev-terminal-browser-'));
  t.after(() => rmSync(temporary, { recursive: true, force: true }));
  await withPilotBrowser(temporary, async ({ page, evaluate }) => {
    const { frameTree } = await page('Page.getFrameTree');
    await page('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    function sample() {
      const card = document.querySelector('[role=group]');
      const bar = card.firstElementChild;
      const column = document.getElementById('column');
      const styles = (node) => getComputedStyle(node);
      const paint = (node) => {
        const css = styles(node);
        return {
          fill: css.backgroundColor,
          rim: css.borderBottomColor,
          sheen: css.backgroundImage,
          shadow: css.boxShadow,
          borderWidth: css.borderBottomWidth,
          radius: css.borderTopLeftRadius,
          sizing: css.boxSizing,
          filter: css.backdropFilter
        };
      };
      const probe = document.createElement('span');
      document.body.append(probe);
      const tokens = ['surface-1', 'surface-2', 'border-hairline', 'alpha-red-22'].map((token) => {
        probe.style.color = `var(--color-${token})`;
        return styles(probe).color;
      });
      probe.remove();
      const ink = (selector) => [...card.querySelectorAll(selector)].map((node) => styles(node).color);
      return {
        frame: paint(card),
        band: paint(bar),
        tokens,
        ink: { frame: ink('dt, dd'), band: ink('.eg-terminal-card__bar span') },
        caret: styles(card.querySelector('.eg-terminal-card__caret')).animationName,
        widths: [card, column].map((node) => node.getBoundingClientRect().width),
        stacked: column.offsetTop > document.getElementById('media').offsetTop,
        overflow: [document.documentElement, card, bar, card.querySelector('dl')].some(
          (node) => node.scrollWidth > node.clientWidth
        )
      };
    }
    const preview = async (register, width, { bounded = false, className } = {}) => {
      await page('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
      const root = register && register !== 'nested' ? ` data-eg-register="${register}"` : '';
      const body =
        register === 'nested' ? `<div data-eg-register="pulso">${markup(className)}</div>` : markup(className);
      const backdrop = bounded ? ' data-eg-pulso-glass="bounded" style="background:rgb(20,20,20)"' : '';
      await page('Page.setDocumentContent', {
        frameId: frameTree.frame.id,
        html: `<!doctype html><html${root}${backdrop}><style>${tokenCss}\n${uiCss}</style><body>${body}</body></html>`
      });
      return evaluate(`(${sample.toString()})()`);
    };
    const visiblePaint = (part) => ({
      ...part,
      shadow: part.shadow
        .split(/,(?![^()]*\))/)
        .map((layer) => layer.trim())
        .filter((layer) => layer !== 'none' && !layer.startsWith('rgba(0, 0, 0, 0)'))
    });
    for (const width of [1440, 390, 260]) {
      const grafito = await preview('', width);
      const [grafitoFrame, grafitoBand, hairline] = grafito.tokens;
      assert.deepEqual([grafito.frame.fill, grafito.frame.rim], [grafitoFrame, hairline]);
      assert.deepEqual([grafito.band.fill, grafito.band.rim], [grafitoBand, hairline]);
      for (const register of ['unknown', 'nested']) {
        assert.deepEqual(await preview(register, width), grafito, register);
      }
      const pulso = await preview('pulso', width);
      const [tonalFrame, tonalBand, , outerRim] = pulso.tokens;
      assert.notEqual(tonalFrame, grafitoFrame);
      assert.notEqual(tonalBand, grafitoBand);
      assert.match(grafito.frame.sheen, /^linear-gradient/);
      assert.match(grafito.frame.shadow, /inset/);
      assert.equal(grafito.frame.borderWidth, '1px');
      assert.deepEqual([grafito.frame.radius, grafito.band.radius], ['17.6px', '17.6px']);
      assert.deepEqual(visiblePaint(pulso.band), {
        ...grafito.band,
        fill: 'rgba(0, 0, 0, 0)',
        rim: 'rgba(255, 255, 255, 0.07)',
        radius: '22px',
        sheen: 'none',
        shadow: [],
        filter: 'none'
      });
      assert.equal(grafito.widths[0], grafito.widths[1], 'Grafito card fills its track without a cap');
      assert.equal(pulso.widths[0], Math.min(pulso.widths[1], 420));
      assert.equal(pulso.widths[1] > 420, width === 1440, 'Use both wider and narrower columns than the cap');
      for (const result of [grafito, pulso]) {
        assert.equal(result.stacked, width <= 860);
        assert.equal(result.overflow, false, 'Long path and definitions fit');
        assert.equal(result.caret, 'none', 'Reduced motion stops the pulse');
      }
      assert.deepEqual(visiblePaint(pulso.frame), {
        ...grafito.frame,
        fill: 'rgb(10, 10, 10)',
        rim: outerRim,
        radius: '22px',
        sheen: 'none',
        shadow: [],
        filter: 'none'
      });
      const bounded = await preview('pulso', width, { bounded: true });
      assert.deepEqual(visiblePaint(bounded.frame), {
        ...pulso.frame,
        fill: 'rgba(255, 255, 255, 0.08)',
        filter: 'blur(16px)',
        shadow: [
          'rgba(255, 0, 54, 0.12) 0px 0px 0px 1px',
          'rgba(255, 0, 54, 0.12) 0px 8px 40px 0px',
          'rgba(255, 0, 54, 0.08) 0px 0px 16px 0px inset'
        ]
      });
      assert.deepEqual(bounded.band, pulso.band, 'The same frame provides the ink backing under the bar');
      const rgb = (color) =>
        color
          .match(/[\d.]+/g)
          .slice(0, 3)
          .map((value) => Number(value) / 255);
      const glass = composite('#ffffff', 0.08, '#141414');
      const brightest = composite('#ff0036', 0.08, glass);
      for (const part of ['frame', 'band']) {
        for (const color of pulso.ink[part]) {
          assert.ok(contrast(rgb(color), rgb(pulso.frame.fill)) >= 4.5, color);
        }
        for (const color of bounded.ink[part]) {
          assert.ok(Math.min(contrast(rgb(color), glass), contrast(rgb(color), brightest)) >= 4.5, color);
        }
      }
    }
    const overridden = await preview('pulso', 1440, { className: 'w-full' });
    assert.equal(overridden.widths[0], overridden.widths[1], 'Explicit consumer width replaces the default');
    assert.ok(overridden.widths[0] > 420);
    await page('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }] });
    assert.deepEqual(await preview('pulso', 390, { bounded: true }), await preview('pulso', 390));
    await page('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'active' }] });
    const forced = await preview('pulso', 390, { bounded: true });
    assert.equal(forced.frame.filter, 'none');
    for (const part of ['frame', 'band']) {
      assert.ok(forced.ink[part].every((color) => color !== forced.frame.fill));
    }
  });
});

test('ProjectCard ships named passive article SSR and keeps its composition recipes private', async () => {
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const exported = await import(artifact('ui', ui.exports['.'].import));
  const html = renderToStaticMarkup(
    createElement(exported.ProjectCard, {
      title: 'Pulso',
      index: '01',
      eyebrow: 'Open source',
      id: 'packed-project',
      className: 'col-span-full',
      children: [
        createElement('p', null, 'Watches repositories and reports what changed.'),
        createElement(exported.ProjectCardTags, { items: ['React', 'Vitest'] }),
        createElement(exported.ProjectCardCode, {
          label: 'Install commands',
          items: [{ text: 'pnpm install' }, { text: '# requires Node 20', kind: 'comment' }]
        }),
        createElement(exported.ProjectCardFooter, {
          children: createElement(exported.Link, { href: '#pulso', variant: 'underlined', children: 'View project' })
        })
      ]
    })
  );
  const heading = /<h3[^>]*id="([^"]+)"/.exec(html);
  assert.ok(heading, 'The card generates one native h3 heading');
  assert.ok(html.includes(`aria-labelledby="${heading[1]}"`));
  assert.match(html, /^<article\b/);
  assert.match(html, /data-variant="default"/);
  assert.match(html, /data-size="md"/);
  assert.match(html, /aria-hidden="true"[^>]*>01</);
  for (const marker of [
    'eg-project-card',
    'eg-project-card__tags',
    'eg-project-card__code',
    'eg-project-card__foot',
    'eg-chip',
    'col-span-full',
    '# requires Node 20',
    'View project'
  ]) {
    assert.ok(html.includes(marker), marker);
  }
  assert.doesNotMatch(html, /tabindex=|role="(?:button|region)"|aria-live=/);
  // Featured sm keeps positive padding and still renders every supplied part, including the well.
  const compact = renderToStaticMarkup(
    createElement(exported.ProjectCard, {
      title: 'Compact project',
      size: 'sm',
      variant: 'featured',
      children: createElement(exported.ProjectCardCode, {
        label: 'Install commands',
        items: [{ text: 'pnpm install' }]
      })
    })
  );
  assert.match(compact, /data-variant="featured"/);
  assert.match(compact, /data-size="sm"/);
  assert.ok(compact.includes('eg-project-card__code'), 'sm density never hides the code well');
  assert.match(compact, /class="[^\"]*\bp-3\b/);
  assert.doesNotMatch(compact, /\bp-0\b/);
  // v0.4 (#577): the footer holds one to three supplied actions, in supplied order, in one wrapping row.
  const actions = renderToStaticMarkup(
    createElement(exported.ProjectCard, {
      title: 'Pulso',
      children: createElement(exported.ProjectCardFooter, {
        children: [
          createElement(exported.Link, { key: 'details', href: '#pulso', variant: 'quiet', children: 'Details' }),
          createElement(exported.Link, { key: 'source', href: '#pulso-source', variant: 'quiet', children: 'GitHub' }),
          createElement(exported.Button, { key: 'demo', size: 'sm', variant: 'neutral', children: 'Demo' })
        ]
      })
    })
  );
  assert.equal(actions.split('eg-project-card__foot').length - 1, 1, 'One footer holds the three actions');
  const footerStart = actions.indexOf('<div class="eg-project-card__foot');
  assert.ok(footerStart >= 0, 'The footer renders as its marked div');
  const footerHtml = actions.slice(footerStart);
  const footerClass = /^<div class="([^"]*)"/.exec(footerHtml)?.[1] ?? '';
  for (const utility of ['flex', 'flex-wrap', 'items-center', 'gap-3']) {
    assert.ok(footerClass.split(' ').includes(utility), `The footer carries ${utility}`);
  }
  const at = (needle) => footerHtml.indexOf(needle);
  assert.ok(at('>Details') > 0 && at('>Details') < at('>GitHub'), 'The first link precedes the second');
  assert.ok(at('>GitHub') < at('<button') && at('<button') < at('>Demo'), 'The button follows both links');
  assert.equal(footerHtml.split('<a ').length - 1, 2, 'Two links render');
  assert.equal(footerHtml.split('<button').length - 1, 1, 'One button renders');
  assert.doesNotMatch(actions, /tabindex=|role="list"|<ul|<li\b/);
  // Without a status the card renders no row, wrapper or marker, and none of the row utilities.
  for (const absent of ['eg-project-card__badge', 'ms-auto', 'self-stretch']) {
    assert.ok(!html.includes(absent), `${absent} must not appear without a status`);
  }
  // A consumer-supplied Badge renders in one wrapper in the header row: lead, status, then the heading.
  const status = renderToStaticMarkup(
    createElement(exported.ProjectCard, {
      title: 'OpenDesign \u00d7 Gentle AI',
      index: '014',
      eyebrow: 'Experiment',
      statusBadge: createElement(exported.Badge, {
        tone: 'warning',
        icon: createElement(exported.Icon, { name: 'alert' }),
        children: 'testing'
      }),
      children: createElement('p', null, 'Designing interfaces directly from agents.')
    })
  );
  assert.equal(status.split('eg-project-card__badge').length - 1, 1, 'One wrapper holds the supplied status');
  assert.match(status, /class="[^"]*\beg-project-card__badge\b[^"]*\bms-auto\b/);
  assert.match(status, /class="[^"]*\bself-stretch\b/);
  assert.match(status, /data-tone="warning"/);
  assert.match(status, /aria-hidden="true"[^>]*><svg/);
  assert.ok(status.includes('>testing<'));
  const position = (needle) => status.indexOf(needle);
  assert.ok(position('>014<') < position('>Experiment<'), 'The index stays above the eyebrow');
  assert.ok(position('>Experiment<') < position('eg-project-card__badge'), 'The status follows the lead');
  assert.ok(position('eg-project-card__badge') < position('<h3'), 'The status precedes the heading');
  assert.doesNotMatch(status, /tabindex=|role="(?:button|region)"|aria-live=|statusbadge=/i);
  assert.doesNotMatch(status, /\sstyle=/, 'The status row adds no inline style');
  for (const name of [
    'useProjectCard',
    'useProjectCardTags',
    'useProjectCardCode',
    'useProjectCardFooter',
    'projectCardVariants',
    'projectCardIndexVariants',
    'projectCardHeaderVariants',
    'projectCardLeadVariants',
    'projectCardBadgeVariants',
    'ProjectCardNativeProps'
  ]) {
    assert.equal(Object.hasOwn(exported, name), false, name);
  }
});

test('ProjectCard ships scanned stroke, signature and density utilities without a new stylesheet', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  for (const selector of [
    String.raw`.\[-webkit-text-stroke\:var\(--border-width\)_var\(--color-border-brand\)\]`,
    String.raw`.\[-webkit-text-stroke\:var\(--border-width\)_var\(--color-fg-brand-default\)\]`,
    '.border-border-brand',
    String.raw`.shadow-\[var\(--shadow-hot\)\]`,
    '.text-title-display',
    '.text-title-section',
    '.text-heading-small',
    '.text-body-large',
    '.text-label-eyebrow',
    '.text-code',
    '.text-fg-muted',
    '.text-fg-brand-raised',
    '.p-3',
    '.p-6',
    '.ms-auto',
    '.max-w-full',
    '.self-stretch',
    '.flex-wrap',
    '.gap-3',
    '.gap-4'
  ]) {
    assert.ok(utilities.includes(selector), `Missing ProjectCard utility ${selector}`);
  }
  const rule = (selector) => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return cssBlock(utilities, new RegExp(`${escaped}[^{]*\\{`));
  };
  assert.match(rule('.p-3'), /padding:[^;]*var\(--space/);
  assert.match(rule('.p-6'), /padding:[^;]*var\(--space/);
  // The header row and status wrapper use only utilities that the shipped stylesheet already emits.
  assert.match(rule('.ms-auto'), /margin-inline-start:\s*auto\s*;/);
  assert.match(rule('.max-w-full'), /max-width:\s*100%\s*;/);
  assert.match(rule('.self-stretch'), /align-self:\s*stretch\s*;/);
  assert.match(rule('.flex-wrap'), /flex-wrap:\s*wrap\s*;/);
  assert.match(rule('.gap-3'), /gap:\s*var\(--space-3\)\s*;/);
  assert.match(rule('.gap-4'), /gap:\s*var\(--space-4\)\s*;/);
  assert.match(rule('.text-code'), /font-size:\s*var\(--text-code[,)]/);
  assert.match(rule(String.raw`.shadow-\[var\(--shadow-well\)\]`), /--tw-shadow:\s*var\(--shadow-well\)\s*;/);
  assertNoStandaloneMarker(
    utilities,
    'eg-project-card',
    String.raw`${scannedSelector}:where\(\.eg-project-card__tags \*(?:, \.eg-notes > :first-child \*)?\)(?:${boundedCardContext})?`
  );
  const bounded = '[:root[data-eg-register=pulso]_&:is([data-eg-pulso-glass=bounded],[data-eg-pulso-glass=bounded]_*)]';
  for (const [utility, declaration] of [
    ['bg-bg-glass', /background-color:\s*var\(--color-bg-glass[,)]/],
    ['shadow-[var(--shadow-card)]', /--tw-shadow:\s*var\(--shadow-card\)/],
    ['hover:shadow-[var(--shadow-glow-active)]', /--tw-shadow:\s*var\(--shadow-glow-active\)/]
  ]) {
    assert.match(rule(`${bounded}:${utility}`.replace(/[^\w-]/g, '\\$&')), declaration);
  }
  assert.ok(!existsSync(resolve(root, 'packages/ui/src/molecules/project-card/project-card.css')));
});

test('CommunityCard ships named banded article SSR with the consumer mark and one pinned action', async () => {
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const exported = await import(artifact('ui', ui.exports['.'].import));
  const logoSrc = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 42"/%3E';
  const html = renderToStaticMarkup(
    createElement(exported.CommunityCard, {
      title: 'Packed community',
      eyebrow: 'Open community',
      id: 'community-ssr',
      className: 'w-96',
      children: [
        createElement(exported.CommunityCardMark, {
          key: 'mark',
          children: createElement('img', { src: logoSrc, alt: 'Gentleman Programming' })
        }),
        createElement('p', { key: 'copy' }, 'A community for people who build the web together.'),
        createElement(exported.CommunityCardAction, {
          key: 'action',
          children: createElement(exported.Button, { children: 'Join the Discord' })
        })
      ]
    })
  );
  assert.match(html, /^<article id="community-ssr"/, 'The generated heading names the article');
  const headingId = /aria-labelledby="([^"]+)"/.exec(html)?.[1];
  assert.ok(headingId, 'The card is named by its heading');
  assert.match(html, /data-level="3"/);
  assert.match(html, /class="eg-surface [^"]*eg-community-card /);
  assert.ok(html.includes('w-96'), 'Consumer width lands on the root');
  assert.match(html, new RegExp(`<h3 id="${headingId}"[^>]*>Packed community</h3>`));
  assert.ok(html.includes('eg-community-card__band'), 'The band part marker ships');
  assert.ok(html.includes('bg-surface-2'), 'The band paints surface-2 Material');
  assert.ok(html.includes('rounded-t-xl') && html.includes('border-b'), 'Band geometry: top radius, bottom hairline');
  assert.ok(html.includes('overflow-hidden'), 'The band stays inside the rounded frame');
  assert.ok(html.includes('eg-community-card__mark'), 'The consumer mark slot ships');
  assert.match(html, /<img src="data:image[^"]*" alt="Gentleman Programming"\/>/);
  assert.ok(
    html.includes('text-body-default') && html.includes('line-clamp-2'),
    'The role line renders the local 12.8px recipe clamped to two lines (v0.2 A4)'
  );
  assert.ok(html.includes('h-[var(--space-24)]'), 'The band reserves its fixed height (v0.2 A4)');
  assert.ok(html.includes('eg-community-card__action'), 'The pinned action part ships');
  assert.ok(html.includes('mt-auto'), 'The action pins to the bottom edge when the host stretches the card');
  assert.ok(html.includes('Join the Discord'), 'The supplied action renders its label');
  // Exactly one focus stop: the supplied action. The named mark adds no tab stop and no button.
  assert.equal((html.match(/<button /g) ?? []).length, 1);
  assert.doesNotMatch(html, /tabindex=/);
  for (const name of [
    'useCommunityCard',
    'useCommunityCardMark',
    'useCommunityCardAction',
    'communityCardVariants',
    'CommunityCardNativeProps'
  ]) {
    assert.equal(Object.hasOwn(exported, name), false, name);
  }
  // A decorative mark (alt="") renders its consumer content untouched without joining the name.
  const decorative = renderToStaticMarkup(
    createElement(exported.CommunityCard, {
      title: 'Decorative only',
      children: [
        createElement(exported.CommunityCardMark, {
          key: 'mark',
          children: createElement('img', { src: logoSrc, alt: '' })
        }),
        createElement('p', { key: 'copy' }, 'Body copy.')
      ]
    })
  );
  assert.match(decorative, /alt=""/);
  assert.match(decorative, /<h3[^>]*>Decorative only<\/h3>/);
  // Eyebrow without a mark: the top row renders only the role line, no mark slot.
  const eyebrowOnly = renderToStaticMarkup(
    createElement(exported.CommunityCard, { title: 'Eyebrow only', eyebrow: 'Open community' })
  );
  assert.match(eyebrowOnly, /<span class="min-w-0 wrap-anywhere line-clamp-2">Open community<\/span>/);
  assert.ok(!eyebrowOnly.includes('eg-community-card__mark'));
  // Title only: the band still renders, but no top row, mark slot or action zone appears.
  const titleOnly = renderToStaticMarkup(createElement(exported.CommunityCard, { title: 'Title only' }));
  assert.match(titleOnly, /<article[^>]*eg-community-card/);
  assert.ok(titleOnly.includes('eg-community-card__band'), 'The band always renders');
  assert.ok(!titleOnly.includes('eg-community-card__mark'));
  assert.ok(!titleOnly.includes('eg-community-card__action'));
  assert.match(titleOnly, /<h3[^>]*>Title only<\/h3>/);
});

test('CommunityCardMarkImage ships native SSR markup and no markup for an invalid source', async () => {
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { CommunityCard, CommunityCardMark, CommunityCardMarkImage } = await import(
    artifact('ui', ui.exports['.'].import)
  );
  assert.equal(typeof CommunityCardMarkImage, 'function');
  const props = { src: '/diagnostic.svg', alt: 'Diagnostic mark', width: 96, height: 48 };
  const html = renderToStaticMarkup(
    createElement(
      CommunityCard,
      { title: 'Packed community' },
      createElement(CommunityCardMark, { children: createElement(CommunityCardMarkImage, props) })
    )
  );
  assert.match(html, /<div class="eg-community-card__mark [^"]*"><img[^>]*\/><\/div>/);
  const images = html.match(/<img[^>]*>/g) ?? [];
  assert.equal(images.length, 1);
  for (const [name, value] of Object.entries(props)) {
    assert.ok(images[0].includes(`${name}="${value}"`));
  }
  assert.match(images[0], /eg-community-card__mark-image/);
  assert.doesNotMatch(images[0], /tabindex=|style=|role=/);
  assert.equal(renderToStaticMarkup(createElement(CommunityCardMarkImage, { ...props, src: ' ' })), '');
});

test('CommunityCard ships scanned band, typography and mark-image utilities without a stylesheet', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  for (const selector of [
    '.bg-surface-1',
    '.bg-surface-2',
    '.rounded-xl',
    '.rounded-t-xl',
    '.border-b',
    '.border-border-hairline',
    '.overflow-hidden',
    '.min-w-0',
    '.flex-col',
    '.items-stretch',
    '.justify-between',
    '.gap-0',
    '.gap-3',
    '.gap-4',
    '.p-6',
    '.px-6',
    '.py-4',
    '.ms-auto',
    '.mt-auto',
    '.max-h-16',
    '.max-w-full',
    '.shrink-0',
    '.m-0',
    '.box-border',
    '.backdrop-filter-none',
    '.text-title-section',
    '.text-body-default',
    '.text-fg-secondary',
    String.raw`.min-\[48rem\]\:p-8`,
    String.raw`.min-\[48rem\]\:px-8`,
    String.raw`.min-\[48rem\]\:py-5`,
    String.raw`.\[overflow-wrap\:anywhere\]`,
    String.raw`.\[\&\>img\]\:max-h-16`,
    String.raw`.\[\&\>img\]\:object-contain`
  ]) {
    assert.ok(utilities.includes(selector), `Missing CommunityCard utility ${selector}`);
  }
  const rule = (selector) => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return cssBlock(utilities, new RegExp(`${escaped}[^{]*\{`));
  };
  // Supplied mark image CSS emission: the consumer image keeps its aspect inside the token cap.
  assert.match(rule(String.raw`.\[\&\>img\]\:object-contain`), /object-fit:\s*contain/);
  assert.match(rule('.max-h-16'), /max-height:\s*var\(--space-16\)/);
  assert.match(
    rule(String.raw`.max-w-\[calc\(var\(--space-24\)\*2\)\]`),
    /max-width:\s*calc\(var\(--space-24\)\s*\*\s*2\)/
  );
  for (const [selector, declaration] of [
    ['.w-auto', /width:\s*auto/],
    ['.h-auto', /height:\s*auto/],
    ['.min-w-0', /min-width:\s*(?:var\(--space-0\)|0)/],
    ['.max-w-full', /max-width:\s*100%/],
    ['.object-contain', /object-fit:\s*contain/],
    ['.shrink', /flex-shrink:\s*1/]
  ]) {
    assert.match(rule(selector), declaration);
  }
  assert.match(rule('.backdrop-filter-none'), /backdrop-filter:\s*none/);
  // The authorized local breakpoint must emit a real media query at 48rem (no default md exists).
  const mediumMedia = cssBlock(utilities, /@media \(width\s*>?=\s*48rem\)/);
  for (const selector of [
    String.raw`.min-\[48rem\]\:p-8`,
    String.raw`.min-\[48rem\]\:px-8`,
    String.raw`.min-\[48rem\]\:py-5`
  ]) {
    assert.ok(mediumMedia.includes(selector), `Missing 48rem media rule ${selector}`);
  }
  assert.doesNotMatch(utilities, /\.eg-community-card[^{}]*\{/);
  assert.ok(!existsSync(resolve(root, 'packages/ui/src/molecules/community-card/community-card.css')));
});
test('pilot Chrome retries only a startup timeout with a fresh profile and keeps the page timeout', async (t) => {
  const scratch = mkdtempSync(join(tmpdir(), 'egdev-chrome-retry-'));
  t.after(() => rmSync(scratch, { recursive: true, force: true }));
  // Exercise the real CDP handshake and timers without a browser process or a wall-clock wait.
  const timeouts = [];
  const schedule = setTimeout;
  t.mock.method(globalThis, 'setTimeout', (callback, timeout) => {
    timeouts.push(timeout);
    return schedule(callback, 0);
  });
  const profiles = [];
  let closed = 0;
  const spawn = t.mock.method(childProcess, 'spawn', (_command, args) => {
    assert.equal(closed, profiles.length, 'the previous Chrome process is closed');
    const attempt = profiles.push(args.find((arg) => arg.startsWith('--user-data-dir=')));
    assert.ok(attempt <= 4, 'at most two launches per call');
    const chrome = new EventEmitter();
    chrome.stdio = [null, null, new PassThrough(), new PassThrough(), new PassThrough()];
    chrome.kill = () => {
      closed++;
      chrome.emit('close');
    };
    chrome.stdio[3].on('data', (data) => {
      const { id, method } = JSON.parse(String(data).slice(0, -1));
      const result = {
        'Browser.getVersion': { product: 'Fixture Chrome' },
        'Target.createTarget': attempt === 2 ? { targetId: 'target' } : undefined,
        'Target.attachToTarget': { sessionId: 'session' }
      }[method];
      if (result) {
        chrome.stdio[4].write(`${JSON.stringify({ id, result })}\0`);
      }
    });
    return chrome;
  });
  syncBuiltinESMExports();
  t.after(() => {
    spawn.mock.restore();
    syncBuiltinESMExports();
  });
  const run = t.mock.fn(({ page }) => page('Page.getFrameTree'));
  await assert.rejects(withPilotBrowser(scratch, run), /Page\.getFrameTree timed out/);
  assert.equal(run.mock.callCount(), 1);
  assert.equal(closed, 2);
  assert.equal(new Set(profiles).size, 2);
  assert.deepEqual(timeouts.splice(0), [60_000, 60_000, 60_000, 60_000, 15_000, 15_000]);

  const executable = 'fixture-chromium';
  await assert.rejects(withPilotBrowser(scratch, run, executable), /Target\.createTarget timed out/);
  assert.deepEqual(
    spawn.mock.calls.map((call) => call.arguments[0]),
    [chromePath, chromePath, executable, executable]
  );
  assert.equal(run.mock.callCount(), 1);
  assert.equal(closed, 4);
  assert.equal(new Set(profiles).size, 4);
  assert.deepEqual(timeouts, [60_000, 60_000, 60_000, 60_000]);
});

test('CommunityCard paints and reflows using its exported native CSS', { skip: !existsSync(chromePath) }, async (t) => {
  const scratch = mkdtempSync(join(tmpdir(), 'egdev-community-card-'));
  t.after(() => rmSync(scratch, { recursive: true, force: true }));
  const { createElement: h } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { Button, CommunityCard, CommunityCardAction, CommunityCardMark, CommunityCardMarkImage, Surface } =
    await import(artifact('ui', ui.exports['.'].import));
  const sheets = [
    readFileSync(artifact('tokens', tokens.exports['./tokens.css']), 'utf8'),
    readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8')
  ].join('\n');
  const name = 'Gentleman Programming';
  const longName = 'CommunityWithoutSpaces'.repeat(4);
  const src = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="120" height="80"/%3E';
  const imageMark = h(
    CommunityCardMark,
    null,
    h(CommunityCardMarkImage, { src, alt: 'Circle badge', width: 120, height: 80 })
  );

  await withPilotBrowser(scratch, async ({ page, evaluate, product }) => {
    t.diagnostic(product);
    const { frameTree } = await page('Page.getFrameTree');
    const measure = () =>
      evaluate(`(async () => {
      await document.fonts.ready;
      const card = document.querySelector('article');
      const [band, body] = card.children;
      const heading = body.querySelector('h3');
      const action = body.querySelector('button');
      const copy = body.querySelector('p');
      const img = band.querySelector('img');
      const eyebrow = band.querySelector('span span');
      if (img) await img.decode();
      const style = getComputedStyle;
      const box = (el) => el.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(heading);
      const rects = [...range.getClientRects()];
      const copyStyle = style(copy);
      const probe = document.createElement('span');
      Object.assign(probe.style, { position: 'absolute', visibility: 'hidden', width: '44ch', font: copyStyle.font });
      copy.after(probe);
      const measure44ch = box(probe).width;
      probe.remove();
      return {
        fills: [style(card).backgroundColor, style(band).backgroundColor],
        images: [style(card).backgroundImage, style(band).backgroundImage],
        filter: style(card).backdropFilter,
        ink: [style(body).color, style(eyebrow).color],
        border: style(card).borderBottomWidth, divider: style(band).borderBottomWidth,
        bandHeight: box(band).height, cardWidth: box(card).width, titleWidth: box(heading).width,
        bandMinimum: style(band.firstElementChild).minHeight,
        padding: style(card).padding,
        gaps: [style(card).rowGap, style(band.firstElementChild).columnGap],
        copyType: [copyStyle.fontSize, copyStyle.fontWeight, copyStyle.lineHeight],
        copyMeasure: parseFloat(copyStyle.maxWidth) || null, measure44ch,
        shadow: style(card).boxShadow, quiet: style(document.getElementById('quiet')).boxShadow,
        bandShadow: style(band).boxShadow, titleShadow: style(heading).textShadow,
        text: heading.textContent, named: card.getAttribute('aria-labelledby') === heading.id,
        type: [style(heading).fontSize, style(heading).lineHeight, style(heading).textTransform],
        lines: rects.length, overflows: document.documentElement.scrollWidth > innerWidth ||
          rects.some((r) => r.left < box(heading).left - 1 || r.right > box(heading).right + 1),
        image: img && [img.alt, img.width, img.height, style(img).objectFit],
        markInsideBand: !img || box(img).bottom <= box(band).bottom,
        eyebrowInsideBand: box(eyebrow).bottom <= box(band).bottom,
        pinned: Math.abs(box(body).bottom - box(action).bottom - parseFloat(style(body).paddingBottom)) < 1,
        target: box(action).height,
        clearance: Math.min(box(action).left - box(card).left, box(card).right - box(action).right,
          box(action).top - box(card).top, box(card).bottom - box(action).bottom)
      };
    })()`);
    async function load({
      width = 1440,
      register = 'pulso',
      nested = false,
      mark = true,
      bounded = false,
      title = name,
      scale = 1,
      columnWidth = 'calc((var(--content-max) - var(--space-6)) / 2)'
    } = {}) {
      await page('Emulation.setDeviceMetricsOverride', {
        width,
        height: 900 / scale,
        deviceScaleFactor: scale,
        mobile: false
      });
      const html = renderToStaticMarkup(
        h(
          'main',
          { 'data-eg-register': nested ? 'pulso' : undefined, 'data-eg-pulso-glass': bounded ? 'bounded' : undefined },
          h(
            CommunityCard,
            { title, eyebrow: 'An open community for people who build the web together' },
            mark && imageMark,
            h('p', null, 'Learn and share work together.'),
            h(CommunityCardAction, null, h(Button, { size: 'lg', variant: 'neutral' }, 'Join'))
          ),
          h(Surface, { id: 'quiet', elevation: 1 }, 'Quiet peer')
        )
      );
      await page('Page.setDocumentContent', {
        frameId: frameTree.frame.id,
        html: `<!doctype html>
        <html ${register ? `data-eg-register="${register}"` : ''}><head><style>${sheets}
        ${bounded ? 'body { background: rgb(20, 20, 20); }' : ''}
        main { margin: var(--space-8) auto; width: min(calc(100% - 2 * var(--space-6)), ${columnWidth}); }
        #quiet { margin-top: var(--space-8); }</style></head><body>${html}</body></html>`
      });
      return measure();
    }

    const rgb = (color) =>
      color
        .match(/[\d.]+/g)
        .slice(0, 3)
        .map((channel) => Number(channel) / 255);
    const visibleShadows = (shadow) =>
      shadow
        .split(/,(?![^()]*\))/)
        .map((layer) => layer.trim())
        .filter((layer) => layer !== 'none' && !layer.startsWith('rgba(0, 0, 0, 0)'));
    await t.test('CC5: one plane, a structural header and inclusive 760px layout', async () => {
      for (const [width, padding, minimum] of [
        [760, '24px', '0px'],
        [761, '32px', '72px']
      ]) {
        for (const mark of [true, false]) {
          const card = await load({ width, mark });
          assert.deepEqual(card.fills, ['rgb(10, 10, 10)', 'rgba(0, 0, 0, 0)']);
          assert.deepEqual(card.images, ['none', 'none']);
          assert.equal(card.border, '1px');
          assert.equal(card.divider, '0px');
          assert.deepEqual([card.padding, card.bandMinimum, card.gaps], [padding, minimum, ['16px', '16px']]);
          assert.equal(card.bandHeight >= 72, width > 760);
          assert.deepEqual(visibleShadows(card.bandShadow), []);
          assert.deepEqual(visibleShadows(card.shadow), []);
          assert.equal(card.filter, 'none');
          for (const ink of card.ink) {
            assert.ok(contrast(rgb(ink), rgb(card.fills[0])) >= 4.5);
          }
        }
      }
    });
    await t.test('CC5: only the bounded plane gets glass; preferences keep the fallback', async () => {
      const card = await load({ bounded: true });
      assert.deepEqual(card.fills, ['rgba(255, 255, 255, 0.08)', 'rgba(0, 0, 0, 0)']);
      assert.deepEqual(card.images, ['none', 'none']);
      assert.equal(card.filter, 'blur(16px)');
      assert.deepEqual(visibleShadows(card.shadow), [
        'rgba(255, 0, 54, 0.12) 0px 0px 0px 1px',
        'rgba(255, 0, 54, 0.12) 0px 8px 40px 0px',
        'rgba(255, 0, 54, 0.08) 0px 0px 16px 0px inset'
      ]);
      assert.deepEqual(visibleShadows(card.bandShadow), []);
      assert.equal(card.titleShadow, 'none');
      const glass = composite('#ffffff', 0.08, '#141414');
      const brightest = composite('#ff0036', 0.08, glass);
      for (const ink of card.ink) {
        assert.ok(Math.min(contrast(rgb(ink), glass), contrast(rgb(ink), brightest)) >= 4.5);
      }
      await evaluate("document.documentElement.style.setProperty('--shadow-pulso-glow', '0 0 7px red')");
      assert.equal((await measure()).shadow, card.shadow);
      await evaluate("document.documentElement.style.removeProperty('--shadow-pulso-glow')");
      for (const [feature, value] of [
        ['prefers-reduced-transparency', 'reduce'],
        ['forced-colors', 'active']
      ]) {
        await page('Emulation.setEmulatedMedia', { features: [{ name: feature, value }] });
        assert.equal(await evaluate(`matchMedia('(${feature}: ${value})').matches`), true);
        const reduced = await measure();
        assert.equal(reduced.filter, 'none');
        assert.deepEqual(visibleShadows(reduced.shadow), []);
        assert.deepEqual(visibleShadows(reduced.bandShadow), []);
        if (feature === 'prefers-reduced-transparency') {
          assert.deepEqual(reduced.fills, ['rgb(10, 10, 10)', 'rgba(0, 0, 0, 0)']);
        } else {
          assert.ok(reduced.ink.every((ink) => ink !== reduced.fills[0]));
        }
      }
      await page('Emulation.setEmulatedMedia', { features: [] });
    });
    await t.test('CC4-03: the native name fits the wide column and reflows in narrow and zoomed views', async (row) => {
      const column = await load();
      // Probe the same styled text without wrapping; do not assume any local condensed font exists.
      const textWidth = await evaluate(`(() => {
        const heading = document.querySelector('article h3');
        const probe = heading.cloneNode(true);
        probe.removeAttribute('id');
        Object.assign(probe.style, { position: 'absolute', visibility: 'hidden', whiteSpace: 'nowrap' });
        heading.after(probe);
        const range = document.createRange();
        range.selectNodeContents(probe);
        const width = range.getBoundingClientRect().width;
        probe.remove();
        return width;
      })()`);
      row.diagnostic(
        `wide card ${column.cardWidth}px; heading content ${column.titleWidth}px; unwrapped text ${textWidth}px; ${column.lines} line(s)`
      );
      assert.ok(textWidth > 0);
      const fitsColumn = textWidth <= column.titleWidth;
      assert.equal(column.lines === 1, fitsColumn);
      // Keep the comparable two-column fixture above, and prove one-line fit even on a wider fallback face.
      const wide = fitsColumn
        ? column
        : await load({ columnWidth: `${Math.ceil(textWidth + column.cardWidth - column.titleWidth) + 1}px` });
      assert.ok(wide.titleWidth >= textWidth);
      assert.equal(wide.lines, 1);
      for (const card of [column, wide]) {
        // At 1440px the section-heading clamp selects 3.6vw and the local leading is 0.9.
        assert.deepEqual(card.type, ['51.84px', '46.656px', 'uppercase']);
        assert.deepEqual(card.copyType, ['16px', '400', '24.8px']);
        assert.ok(Math.abs(card.copyMeasure - card.measure44ch) < 0.02, 'Direct prose is capped at 44ch');
        assert.ok(card.named && card.text === name && !card.overflows);
      }
      for (const fixture of [
        { width: 390 },
        { width: 320, title: longName },
        { width: 720, scale: 2, title: longName }
      ]) {
        const narrow = await load(fixture);
        assert.ok(narrow.lines > 1 && !narrow.overflows);
        assert.ok(narrow.named && narrow.text === (fixture.title ?? name));
      }
    });
    await t.test('CC4-04: mark fit, eyebrow, pinned target and keyboard order are preserved', async () => {
      await page('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
      const card = await load({ width: 320 });
      assert.deepEqual(card.image?.slice(0, 1), ['Circle badge']);
      assert.equal(card.image?.[3], 'contain');
      assert.ok(Math.abs(card.image[1] / card.image[2] - 1.5) < 0.05);
      assert.ok(card.markInsideBand && card.eyebrowInsideBand && card.pinned);
      assert.ok(card.target >= 44 && card.clearance > 4);
      const tab = async () => {
        for (const type of ['keyDown', 'keyUp']) {
          await page('Input.dispatchKeyEvent', { type, key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
        }
      };
      await tab();
      assert.equal(await evaluate("document.activeElement.matches('article button:focus-visible')"), true);
      assert.notEqual(await evaluate('getComputedStyle(document.activeElement).boxShadow'), 'none');
      await tab();
      assert.equal(await evaluate("document.activeElement.matches('body')"), true);
      await page('Emulation.setEmulatedMedia', { features: [] });
    });
    await t.test('preserves Grafito and ignores unknown or descendant-only registers', async () => {
      const app = await load({ register: '' });
      assert.deepEqual(app.fills, ['rgb(27, 28, 32)', 'rgb(35, 36, 40)']);
      assert.deepEqual(app.type, ['51.2px', '46.08px', 'uppercase']);
      assert.equal(app.divider, '1px');
      assert.equal(app.shadow, app.quiet);
      assert.deepEqual(await load({ register: 'unknown' }), app);
      assert.deepEqual(await load({ register: '', nested: true }), app);
    });
  });
});
test('ArticleFeature ships one whole-card anchor SSR with reserved cover and paint-only action', async () => {
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const exported = await import(artifact('ui', ui.exports['.'].import));
  const html = renderToStaticMarkup(
    createElement(exported.ArticleFeature, {
      title: 'Packed featured article',
      href: '#packed-article',
      eyebrow: 'Architecture',
      detail: '12 min \u00b7 18 Sep 2026',
      actionLabel: 'Read article',
      className: 'col-span-full',
      children: createElement(exported.ArticleFeatureCover, { coverWord: '/src', badge: 'Featured' })
    })
  );
  assert.match(html, /^<a\b/);
  assert.match(html, /href="#packed-article"/);
  assert.match(html, /data-level="3"/);
  assert.match(html, /class="[^"]*eg-article-feature/);
  assert.match(html, /data-cover="generative"/);
  // The reserved 16:8 proportion ships through the public AspectRatio composition.
  assert.match(html, /padding-bottom:\s*50%/);
  assert.ok(html.includes('Featured'), 'The cover badge renders as plain text');
  assert.match(html, /aria-hidden="true"[^>]*>\u00b7</);
  assert.ok(html.includes('Read article'), 'The paint-only action label renders');
  assert.equal((html.match(/<a\b/g) ?? []).length, 1, 'The whole card is a single anchor');
  assert.doesNotMatch(html, /<button\b|tabindex=/);
  // Only the marked cover adds a hidden sibling after the existing decorative word.
  const logo = createElement(exported.Logo, { variant: 'mark', size: 'lg', label: 'Editorial mark' });
  const renderCover = (props) => renderToStaticMarkup(createElement(exported.ArticleFeatureCover, props));
  const wordOnly = renderCover({ coverWord: '/src' });
  const marked = renderCover({ coverWord: '/src', coverMark: logo });
  assert.match(
    marked,
    /aria-hidden="true"[^>]*>\/src<\/span><span aria-hidden="true"[^>]*><span[^>]*aria-label="Editorial mark"/
  );
  assert.equal(renderCover({ coverWord: '/src', coverMark: null }), wordOnly);
  assert.doesNotMatch(marked, /coverMark=|eg-article-feature__mark/);
  // Media branch: the supplied auto PhotoFrame fills the same reserved region.
  const media = renderToStaticMarkup(
    createElement(exported.ArticleFeature, {
      title: 'Packed media cover',
      href: '#packed-media',
      children: createElement(exported.ArticleFeatureCover, {
        children: createElement(exported.PhotoFrame, { ratio: 'auto', src: '/grid.svg', alt: '' })
      })
    })
  );
  assert.match(media, /data-cover="media"/);
  assert.match(media, /data-ratio="auto"/);
  assert.match(media, /padding-bottom:\s*50%/);
  // Slotted branch: one consumer anchor receives the whole card; no nested anchor exists.
  const slotted = renderToStaticMarkup(
    createElement(exported.ArticleFeature, {
      title: 'Packed slotted article',
      asChild: true,
      children: createElement('a', { href: '/packed-router' })
    })
  );
  assert.match(slotted, /^<a\b/);
  assert.match(slotted, /href="\/packed-router"/);
  assert.match(slotted, /class="[^"]*eg-article-feature/);
  assert.equal((slotted.match(/<a\b/g) ?? []).length, 1);
  // A blank title warns and renders nothing, never an unnamed link.
  const blank = renderToStaticMarkup(createElement(exported.ArticleFeature, { title: '   ', href: '#blank' }));
  assert.equal(blank, '');
  for (const name of [
    'useArticleFeature',
    'useArticleFeatureCover',
    'articleFeatureVariants',
    'articleFeatureCoverVariants',
    'articleFeaturePlateVariants',
    'articleFeatureWordVariants',
    'articleFeatureMarkVariants',
    'articleFeatureBadgeVariants',
    'articleFeatureMetaVariants',
    'articleFeatureEyebrowVariants',
    'articleFeatureDetailVariants',
    'articleFeatureTitleVariants',
    'articleFeatureActionVariants'
  ]) {
    assert.equal(Object.hasOwn(exported, name), false, name);
  }
});

test('TipCard ships passive 2:3 poster SSR and keeps its composition recipes private', async () => {
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const exported = await import(artifact('ui', ui.exports['.'].import));
  const html = renderToStaticMarkup(
    createElement(exported.TipCard, {
      title: 'Ship faster',
      badge: 'Tip',
      src: 'cover.webp',
      alt: 'Cover of the ship-faster tip',
      focalPoint: 'left',
      id: 'packed-tip',
      className: 'col-span-full'
    })
  );
  const heading = /<h3[^>]*id="([^"]+)"[^>]*>/.exec(html);
  assert.ok(heading, 'The poster generates one native h3 heading');
  assert.ok(html.includes(`aria-labelledby="${heading[1]}"`));
  assert.match(html, /^<article\b/);
  assert.match(html, /data-level="3"/);
  assert.match(html, /class="[^\"]*\beg-badge\b/, 'The optional badge renders as a solid brand pill');
  assert.match(heading[0], /wrap-anywhere/, 'The mono label wraps instead of truncating');
  assert.ok(html.includes('object-left'), 'The supplied focal point reaches the cover crop');
  assert.match(html, /data-ratio="0\.6666666666666666"/, 'The card fixes the 2:3 ratio internally');
  assert.match(html, /padding-bottom:\s*150%/, 'The Radix reservation box holds 2:3');
  assert.ok(html.indexOf('</figure>') < html.indexOf('eg-tip-card__cap'), 'The caption row sits below the cover');
  assert.ok(html.includes('col-span-full'));
  assert.doesNotMatch(html, /tabindex=|role="(?:button|region)"|aria-live=/);
  // Without a badge the caption row holds the label alone, with no empty pill.
  const bare = renderToStaticMarkup(
    createElement(exported.TipCard, {
      title: 'Bare poster',
      src: 'cover.webp',
      alt: 'Cover of the bare poster'
    })
  );
  assert.ok(bare.includes('eg-tip-card__cap'), 'The caption row keeps the label without a badge');
  assert.ok(!bare.includes('eg-badge'), 'No badge, no empty pill');
  for (const name of [
    'useTipCard',
    'tipCardVariants',
    'tipCardCapVariants',
    'tipCardTitleVariants',
    'tipCardStageVariants',
    'tipCardCoverVariants',
    'TipCardNativeProps'
  ]) {
    assert.equal(Object.hasOwn(exported, name), false, name);
  }
});

const pulsoPaint = '[:root[data-eg-register=pulso]_&]:';
const mixSupport = '[@supports_(color:color-mix(in_srgb,currentColor,transparent))]:';
const mixGuard = '@supports(color:color-mix(insrgb,currentcolor,transparent))';
// #698 S1: glass applies by default inside its support gate. Reduced transparency restores the opaque fill and
// forced colors the system paint, both on the same selector chain, so no preference wraps the glass rule.
const glassReduced = '[@media(prefers-reduced-transparency:reduce)]:';
const glassReducedGuard = '@media(prefers-reduced-transparency:reduce)';
const glassForced = 'forced-colors:';
const glassForcedGuard = '@media(forced-colors:active)';

function assertPulsoPaint(css, utility, declaration, { suffix = '', guards = [] } = {}) {
  const selector = `${pulsoSelector(utility)}${suffix}`;
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const header = new RegExp(String.raw`(?<=^|[{}])\s*${escaped}\s*\{`);
  assert.match(cssBlock(css, header), declaration, utility);
  assert.deepEqual(
    enclosingBlocks(css, css.search(header))
      .filter((name) => name.startsWith('@media') || name.startsWith('@supports'))
      .map((name) => name.replace(/\s/g, '').toLowerCase()),
    guards,
    utility
  );
}

test('ArticleFeature ships scanned token utilities without a new stylesheet', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  for (const selector of [
    '.text-heading-small',
    '.text-title-display',
    '.text-alpha-white-07',
    '.text-meta',
    '.text-label-default',
    '.text-fg-brand-raised',
    '.text-fg-secondary',
    '.text-fg-default',
    '.text-fg-on-status',
    '.border-border-brand',
    '.font-display',
    '.no-underline',
    '.cursor-pointer',
    String.raw`.hover\:border-border-brand`,
    String.raw`.focus-visible\:shadow-focus`,
    String.raw`.motion-reduce\:transition-none`,
    '.wrap-anywhere',
    '.leading-none',
    '.top-4',
    '.left-4',
    '.px-4',
    '.mt-auto',
    '.gap-4'
  ]) {
    assert.ok(utilities.includes(selector), `Missing ArticleFeature utility ${selector}`);
  }
  // Token rules keep their var() arguments; fallbacks may accompany the token reference.
  assert.match(cssBlock(utilities, /\.gap-2\s*\{/), /gap:\s*var\(--space-2/);
  assert.match(cssBlock(utilities, /\.whitespace-nowrap\s*\{/), /white-space:\s*nowrap/);
  assert.match(cssBlock(utilities, /\.overflow-hidden\s*\{/), /overflow:\s*hidden/);
  assert.match(cssBlock(utilities, /\.flex-1\s*\{/), /flex:\s*1/);
  assert.match(cssBlock(utilities, /\.shrink-0\s*\{/), /flex-shrink:\s*0/);
  const heading = cssBlock(utilities, /\.text-heading-small[^{]*\{/);
  assert.match(heading, /font-size:\s*var\(--text-heading-small/);
  const ghost = cssBlock(utilities, /\.text-alpha-white-07[^{]*\{/);
  assert.match(ghost, /color:\s*var\(--color-alpha-white-07/);
  const hover = cssBlock(utilities, /\.hover\\:border-border-brand[^{]*\{/);
  assert.match(hover, /border-color:\s*var\(--color-border-brand/);
  const ring = cssBlock(utilities, /\.focus-visible\\:shadow-focus[^{]*\{/);
  assert.match(ring, /--tw-shadow/);
  const bounded = '[data-eg-pulso-glass=bounded]';
  const blurSupport = '[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:';
  const glass = `${blurSupport}[:root[data-eg-register=pulso]_&:is(${bounded},${bounded}_*)]:`;
  const backdropGuard = '@supports((backdrop-filter:blur(0px))or(-webkit-backdrop-filter:blur(0px)))';
  for (const [utility, declaration] of [
    ['bg-bg-glass', /background-color:\s*var\(--color-bg-glass[,)]/],
    ['backdrop-blur-[var(--blur-glass)]', /--tw-backdrop-blur:\s*blur\(var\(--blur-glass\)\)/],
    ['shadow-[var(--shadow-card)]', /--tw-shadow:\s*var\(--shadow-card\)/],
    ['bg-alpha-red-12', /background-color:\s*var\(--color-alpha-red-12[,)]/]
  ]) {
    assertPulsoPaint(utilities, glass + utility, declaration, {
      suffix: `:is(${bounded}, ${bounded} *)`,
      guards: [backdropGuard]
    });
  }
  // The same chain restores the opaque fill under reduced transparency and system paint under forced colors.
  for (const [prefix, utility, declaration, guards] of [
    [
      glassReduced,
      'bg-primitive-neutral-950',
      /background-color:\s*var\(--color-primitive-neutral-950[,)]/,
      [glassReducedGuard]
    ],
    [glassForced, 'bg-[color:Canvas]', /background-color:\s*Canvas/i, [glassForcedGuard]]
  ]) {
    assertPulsoPaint(utilities, prefix + glass + utility, declaration, {
      suffix: `:is(${bounded}, ${bounded} *)`,
      guards: [...guards, backdropGuard]
    });
  }
  for (const [utility, declaration] of [
    ['border-alpha-red-22', /border-color:\s*var\(--color-alpha-red-22[,)]/],
    ['border-b-(length:--border-width)', /border-bottom-width:\s*var\(--border-width\)/],
    ['border-b-alpha-red-22', /border-bottom-color:\s*var\(--color-alpha-red-22[,)]/],
    ['text-primitive-red-250', /color:\s*var\(--color-primitive-red-250[,)]/]
  ]) {
    assertPulsoPaint(utilities, pulsoPaint + utility, declaration);
  }
  const cover =
    'bg-[image:radial-gradient(80%_120%_at_85%_0%,color-mix(in_srgb,var(--color-primitive-red-neon)_35%,transparent),transparent_60%),linear-gradient(160deg,var(--color-primitive-neutral-900),var(--color-primitive-neutral-950)_55%,var(--color-bg-deep)_140%)]';
  assertPulsoPaint(
    utilities,
    `[@media_(not_(forced-colors:active))]:${mixSupport}${pulsoPaint}${cover}`,
    /background-image:\s*radial-gradient\(80% 120% at 85% 0%,\s*color-mix\(in srgb,\s*var\(--color-primitive-red-neon\) 35%,\s*transparent\),\s*transparent 60%\),\s*linear-gradient\(160deg,\s*var\(--color-primitive-neutral-900\),\s*var\(--color-primitive-neutral-950\) 55%,\s*var\(--color-bg-deep\) 140%\)/,
    { guards: ['@media(not(forced-colors:active))', mixGuard] }
  );
  assert.doesNotMatch(utilities, /\.eg-article-feature[^{}]*\{/);
  assert.ok(!existsSync(resolve(root, 'packages/ui/src/molecules/article-feature/article-feature.css')));
});

test('TipCard emits its raised frame, in-flow caption and legacy resets without a stylesheet', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  for (const selector of [
    '.bg-surface-1',
    '.rounded-xl',
    '.p-3',
    '.p-0',
    '.gap-3',
    String.raw`.gap-1\.5`,
    '.flex-col',
    '.min-w-0',
    String.raw`.shadow-\[var\(--shadow-edge\)\,var\(--shadow-elev-1\)\]`,
    '.transform-none',
    '.transition-none',
    '.opacity-100',
    '.transform-flat',
    '.relative',
    '.inset-auto',
    '.bg-none',
    '.items-start',
    '.font-mono',
    '.text-label-default',
    '.text-fg-default',
    '.wrap-anywhere'
  ]) {
    assert.ok(utilities.includes(selector), `Missing TipCard utility ${selector}`);
  }
  const rule = (selector) => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return cssBlock(utilities, new RegExp(`${escaped}[^{]*\\{`));
  };
  assert.match(rule('.p-3'), /padding:[^;]*var\(--space/);
  assert.match(rule('.bg-surface-1'), /background-color:\s*var\(--color-surface-1[,)]/);
  assert.match(rule('.wrap-anywhere'), /overflow-wrap:\s*anywhere/);
  assert.match(rule('.transform-flat'), /transform-style:\s*flat/);
  assert.match(rule('.opacity-100'), /opacity:\s*1/);
  assert.match(rule('.bg-none'), /background-image:\s*none/);
  assert.match(
    rule(String.raw`.grid-rows-\[auto_var\(--space-16\)_auto\]`),
    /grid-template-rows:\s*auto var\(--space-16\) auto/
  );
  assert.match(rule('.bg-surface-0'), /background-color:\s*var\(--color-surface-0[,)]/);
  for (const [utility, declaration] of [
    ['bg-primitive-neutral-950', /background-color:\s*var\(--color-primitive-neutral-950[,)]/],
    ['border-alpha-red-22', /border-color:\s*var\(--color-alpha-red-22[,)]/],
    ['shadow-[var(--shadow-pulso-tip-poster)]', /--tw-shadow:\s*var\(--shadow-pulso-tip-poster\)/],
    ['border-transparent', /border-color:\s*transparent/],
    ['shadow-none', /--tw-shadow:\s*0 0 #0000/],
    [
      'bg-[color:var(--eg-tip-caption-scrim,var(--color-primitive-neutral-950))]',
      /background-color:\s*var\(--eg-tip-caption-scrim,\s*var\(--color-primitive-neutral-950\)\)/
    ]
  ]) {
    assertPulsoPaint(utilities, pulsoPaint + utility, declaration);
  }
  for (const [utility, declaration] of [
    ['absolute', /position:\s*absolute/],
    ['bottom-full', /bottom:\s*100%/],
    ['inset-x-0', /inset-inline:\s*var\(--space-0\)/],
    ['h-10', /height:\s*var\(--space-10\)/],
    ['pointer-events-none', /pointer-events:\s*none/]
  ]) {
    assertPulsoPaint(utilities, `${pulsoPaint}before:${utility}`, declaration, {
      suffix: '::before'
    });
  }
  const scrim = `${mixSupport}${pulsoPaint}`;
  const guards = [mixGuard];
  assertPulsoPaint(
    utilities,
    `${scrim}[--eg-tip-caption-scrim:color-mix(in_srgb,var(--color-primitive-black)_85%,transparent)]`,
    /--eg-tip-caption-scrim:\s*color-mix\(in srgb,\s*var\(--color-primitive-black\) 85%,\s*transparent\)/,
    { guards }
  );
  assertPulsoPaint(
    utilities,
    `${scrim}before:bg-[image:linear-gradient(transparent,var(--eg-tip-caption-scrim)_55%)]`,
    /background-image:\s*linear-gradient\(transparent,\s*var\(--eg-tip-caption-scrim\) 55%\)/,
    { suffix: '::before', guards }
  );
  // Reduced transparency or forced colors restore the plain near-black caption and drop the fade.
  const plainCaption = `[@media(prefers-reduced-transparency:reduce),(forced-colors:active)]:${mixSupport}${pulsoPaint}`;
  const plainGuards = ['@media(prefers-reduced-transparency:reduce),(forced-colors:active)', mixGuard];
  assertPulsoPaint(utilities, `${plainCaption}[--eg-tip-caption-scrim:initial]`, /--eg-tip-caption-scrim:\s*initial/, {
    guards: plainGuards
  });
  assertPulsoPaint(utilities, `${plainCaption}before:bg-none`, /background-image:\s*none/, {
    suffix: '::before',
    guards: plainGuards
  });
  for (const [utility, declaration] of [
    ['bg-[color:Canvas]', /background-color:\s*Canvas/],
    ['text-[color:CanvasText]', /color:\s*CanvasText/],
    ['border-[color:CanvasText]', /border-color:\s*CanvasText/],
    ['shadow-none', /--tw-shadow:\s*0 0 #0000/]
  ]) {
    assertPulsoPaint(utilities, `forced-colors:${pulsoPaint}${utility}`, declaration, {
      guards: ['@media(forced-colors:active)']
    });
  }
  for (const target of ['./theme.css', './tokens.css']) {
    assert.doesNotMatch(
      readFileSync(artifact('tokens', tokens.exports[target]), 'utf8'),
      /--color-bg-media-caption-scrim/
    );
  }
  assertNoStandaloneMarker(
    utilities,
    'eg-tip-card',
    String.raw`${scannedSelector}(?::not\(\[aria-current=true\]\):not\(:focus-within\))? > article\.eg-tip-card(?:::before)?`
  );
  assert.ok(css.includes('.eg-tip-card'), 'Legacy coverflow rules remain untouched in the components layer');
  assert.ok(!existsSync(resolve(root, 'packages/ui/src/molecules/tip-card/tip-card.css')));
});

// Browser proof against shipped CSS, without a consumer Tailwind compiler.
const tipCardChrome = process.env.EGDEV_CAROUSEL_CHROME || undefined;
test('TipCard measures scoped scrim, opaque overlap, reflow and rail focus in shipped CSS (#618, #688)', {
  skip: !tipCardChrome && chromeMissing
}, async (context) => {
  const { Carousel, TipCard } = await import(artifact('ui', ui.exports['.'].import));
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const webTokens = process.env.EGDEV_TIPCARD_PULSO_TOKENS;
  const styles = [
    readFileSync(artifact('tokens', tokens.exports['./tokens.css']), 'utf8'),
    readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8'),
    webTokens ?? ''
  ].join('\n');

  const cover = (first, second = first) =>
    'data:image/svg+xml,' +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100">' +
        `<rect width="100" height="100" fill="${first}"/><rect x="50" width="50" height="100" fill="${second}"/></svg>`
    );
  const white = cover('white');
  const broken = 'data:image/png;base64,';
  const long = 'Keep the full title on a narrow poster even with Supercalifragilisticexpialidocious '.repeat(2);
  const card = (title, src, variant = 'overlay', badge = 'Tip') =>
    createElement(TipCard, { title, src, variant, badge, alt: 'Contrast fixture', focalPoint: 'left' });
  const fixtures = [
    ['default', card('Below the poster', white, 'default'), 320, 1],
    ['white', card('Cache hits', white), 320, 1],
    ['black', card('Test coverage', cover('black'), 'overlay', ''), 240, 1],
    ['busy', card('Timing budgets', cover('white', 'black')), 240, 1],
    ['failed', card(long, broken), 160, 2],
    [
      'rail',
      createElement(Carousel, {
        label: 'Field notes',
        items: ['Alpha', 'Beta', 'Gamma'].map((label) => ({
          value: label,
          label,
          children: card(label === 'Beta' ? long : label, white)
        })),
        value: 'Beta',
        trackLayout: 'rail',
        variant: 'current-emphasis'
      }),
      160,
      2
    ]
  ];
  // One SSR root keeps useId relationships unique across every fixture on the page.
  const markup = renderToStaticMarkup(
    createElement(
      'main',
      null,
      fixtures.map(([id, content, width, zoom]) =>
        createElement('div', { key: id, id, style: { width, zoom, '--ad': '0.5', '--d': '1' } }, content)
      )
    )
  );

  const measure = async () => {
    const luminance = ([r, g, b]) =>
      [r, g, b]
        .map((n) => n / 255)
        .map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4))
        .reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
    const channels = (color) => (color.match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
    const contrast = (fg, bg) => {
      const pair = [luminance(channels(fg)), luminance(channels(bg))].sort((a, b) => b - a);
      return (pair[0] + 0.05) / (pair[1] + 0.05);
    };
    const pixel = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const sampleColor = (paint, overWhite = false) => {
      pixel.clearRect(0, 0, 1, 1);
      if (overWhite) {
        pixel.fillStyle = 'white';
        pixel.fillRect(0, 0, 1, 1);
      }
      pixel.fillStyle = paint;
      pixel.fillRect(0, 0, 1, 1);
      return [...pixel.getImageData(0, 0, 1, 1).data];
    };
    const observations = {};
    for (const host of document.querySelectorAll('main > div')) {
      const selected = host.querySelector('[aria-roledescription="slide"][aria-current="true"]');
      selected?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'instant' });
      const card = (selected ?? host).querySelector('article');
      const heading = document.getElementById(card.getAttribute('aria-labelledby'));
      const caption = heading.parentElement;
      const stage = caption.parentElement;
      caption.scrollIntoView({ block: 'start', inline: 'nearest', behavior: 'instant' });
      const image = card.querySelector('img');
      await image.decode().catch(() => undefined);
      const photo = card.querySelector('[data-radix-aspect-ratio-wrapper]').getBoundingClientRect();
      const cover = card.querySelector('figure').getBoundingClientRect();
      const cap = caption.getBoundingClientRect();
      const well = stage.getBoundingClientRect();
      const title = getComputedStyle(heading);
      const backing = getComputedStyle(caption);
      const fade = getComputedStyle(caption, '::before');
      const stageStyle = getComputedStyle(stage);
      const badge = caption.querySelector('.eg-badge');
      const pill = badge && getComputedStyle(badge);
      const text = document.createRange();
      text.selectNodeContents(heading);
      const lines = [...text.getClientRects()];
      const atOverlap = document.elementFromPoint((cap.left + cap.right) / 2, Math.max(cap.top, photo.top) + 1);
      const rootStyle = getComputedStyle(card);
      selected?.focus({ preventScroll: true });
      const slide = selected && getComputedStyle(selected);
      const view = selected?.parentElement.getBoundingClientRect();
      const slideBounds = selected?.getBoundingClientRect();
      observations[host.id] = {
        overlap: photo.bottom - cap.top,
        spill: cap.bottom - cover.bottom,
        ratio: photo.width / photo.height,
        dimensions: [photo.width, photo.height, cap.width, cap.height],
        tracks: getComputedStyle(stage).gridTemplateRows,
        stacked: caption.contains(atOverlap),
        well: [getComputedStyle(stage).isolation, getComputedStyle(stage).overflow],
        cap: [backing.position, backing.backgroundImage, backing.getPropertyValue('backdrop-filter')],
        background: backing.backgroundColor,
        stageBackground: stageStyle.backgroundColor,
        opaque: (channels(backing.backgroundColor)[3] ?? 1) === 1,
        text: contrast(title.color, backing.backgroundColor),
        textOnWhite: contrast(title.color, `rgb(${sampleColor(backing.backgroundColor, true).slice(0, 3).join(', ')})`),
        backingPixel: sampleColor(backing.backgroundColor),
        fade: [fade.backgroundImage, fade.position, fade.pointerEvents],
        frame: [rootStyle.backgroundColor, rootStyle.borderWidth, rootStyle.borderStyle, rootStyle.borderColor],
        frameShadow: rootStyle.getPropertyValue('--tw-shadow').trim(),
        stagePaint: [stageStyle.borderColor, stageStyle.getPropertyValue('--tw-shadow').trim()],
        badge: pill && contrast(pill.color, pill.backgroundColor),
        fontSize: title.fontSize,
        sameRow: badge && heading.getBoundingClientRect().top < badge.getBoundingClientRect().bottom,
        lines: lines.length,
        textInside:
          lines.every(
            ({ top, bottom, left, right }) =>
              top >= cap.top && bottom <= cap.bottom && left >= cap.left && right <= cap.right
          ) && cap.bottom <= well.bottom + 1,
        image: [getComputedStyle(image).filter, getComputedStyle(image).objectFit, image.naturalWidth],
        passive: [rootStyle.transform, rootStyle.opacity, rootStyle.transitionProperty],
        rail: slide && {
          focus: document.activeElement === selected && selected.matches(':focus-visible'),
          shadow: slide.getPropertyValue('--tw-shadow').replace(/\s/g, ''),
          expected: [slide.getPropertyValue('--shadow-focus'), slide.getPropertyValue('--shadow-glow-base')]
            .join(',')
            .replace(/\s/g, ''),
          outline: slide.outlineStyle,
          centered: Math.abs((view.left + view.right - slideBounds.left - slideBounds.right) / 2) < 1,
          room: slideBounds.left - view.left
        }
      };
    }
    const legacy = document.querySelector('#legacy .eg-tip-card__cap');
    return {
      observations,
      pageOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      legacy: [
        getComputedStyle(legacy).position,
        getComputedStyle(legacy).backgroundImage.startsWith('linear-gradient')
      ],
      forced: matchMedia('(forced-colors: active)').matches,
      reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
      reducedTransparency: matchMedia('(prefers-reduced-transparency: reduce)').matches
    };
  };

  // Disable just the authored support condition to exercise the opaque path in the same browser.
  const withoutMix = styles.replaceAll(
    /@supports\s+(\(color:\s*color-mix\(in srgb,\s*currentcolor,\s*transparent\)\))(?=\s*\{)/gi,
    '@supports not $1'
  );
  assert.notEqual(withoutMix, styles, 'the shipped sheet must contain the color-mix gate');
  const scratch = mkdtempSync(join(tmpdir(), 'egdev-tip-card-browser-'));
  context.after(() => rmSync(scratch, { recursive: true, force: true }));
  const measureInBrowser = async ({ page, evaluate, product }) => {
    await page('Emulation.setDeviceMetricsOverride', { width: 390, height: 900, deviceScaleFactor: 1, mobile: false });
    const { frameTree } = await page('Page.getFrameTree');
    for (const [register, mode] of [
      ['grafito', 'normal'],
      ['grafito', 'forced colors'],
      ['pulso', 'normal'],
      ['pulso', 'forced colors'],
      ['pulso', 'reduced transparency'],
      ['pulso', 'unsupported color-mix']
    ]) {
      const forced = mode === 'forced colors';
      const reducedTransparency = mode === 'reduced transparency';
      await page('Emulation.setEmulatedMedia', {
        features: [
          { name: 'forced-colors', value: forced ? 'active' : 'none' },
          { name: 'prefers-reduced-motion', value: forced ? 'reduce' : 'no-preference' },
          { name: 'prefers-reduced-transparency', value: reducedTransparency ? 'reduce' : 'no-preference' }
        ]
      });
      await page('Page.setDocumentContent', {
        frameId: frameTree.frame.id,
        html: `<!doctype html><html data-eg-register="${register}"><meta charset="utf-8">
        <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:">
        <style>${mode === 'unsupported color-mix' ? withoutMix : styles}</style><body>${markup}
        <article id="legacy" class="eg-tip-card"><div class="eg-tip-card__cap">Legacy caption</div></article>`
      });
      const layout = await evaluate(`(${measure.toString()})()`);
      const { observations, pageOverflow, legacy, forced: highContrast, reduced } = layout;
      const { white: light, failed, rail } = observations;
      context.diagnostic(
        JSON.stringify({
          product,
          register,
          mode,
          caption: light.background,
          fade: light.fade[0],
          frame: light.frame,
          posterShadow: light.frameShadow,
          stagePaint: light.stagePaint,
          brightCoverContrast: light.textOnWhite,
          failedCover: { width: failed.image[2], spill: failed.spill, lines: failed.lines },
          railFocus: rail.rail.focus
        })
      );
      assert.equal(highContrast, forced);
      assert.equal(reduced, forced);
      assert.equal(layout.reducedTransparency, reducedTransparency);
      assert.equal(pageOverflow, false);
      assert.equal(legacy[0], 'absolute');
      if (!forced) {
        assert.equal(legacy[1], true);
      }
      for (const [id, sample] of Object.entries(observations)) {
        const label = `${register} / ${id} / ${mode}`;
        assert.ok(Math.abs(sample.ratio - 2 / 3) < 0.001, label + ': keeps 2:3');
        assert.deepEqual(sample.image.slice(0, 2), ['none', 'cover'], label + ': unfiltered cover');
        assert.deepEqual(sample.passive, ['none', '1', 'none'], label + ': no legacy motion or dimming');
        assert.equal(sample.fontSize, register === 'pulso' ? '14px' : '11.2px', label);
        if (id === 'default') {
          assert.ok(sample.overlap <= 0 && !sample.opaque, label + ': unpainted below-cover caption');
          assert.equal(sample.fade[0], 'none', label + ': no scrim for the default treatment');
          continue;
        }
        assert.ok(
          sample.overlap > 0 && sample.overlap < sample.dimensions[1] && sample.stacked,
          `${label}: caption paints over the lower edge ${JSON.stringify(sample)}`
        );
        assert.deepEqual(sample.well, ['isolate', 'hidden'], label);
        assert.deepEqual(
          sample.cap,
          ['relative', 'none', 'none'],
          label + ': no gradient or filter on the caption itself'
        );
        assert.ok(sample.textInside, label + ': text remains within the backing and well');
        if (register === 'pulso' && mode === 'normal') {
          assert.equal(sample.opaque, false, label);
          assert.deepEqual(sample.backingPixel, [0, 0, 0, 217], label + ': 85% black backing');
          assert.deepEqual(
            sample.fade,
            [`linear-gradient(rgba(0, 0, 0, 0), ${sample.background} 55%)`, 'absolute', 'none'],
            label + ': local fade above the text'
          );
          assert.ok(sample.textOnWhite >= 4.5, label + ': contrast over the brightest possible cover pixel');
        } else {
          assert.equal(sample.fade[0], 'none', label + ': no fade in Grafito or fallback');
          assert.ok(sample.opaque, label + ': opaque caption');
          assert.equal(sample.background, sample.stageBackground, label + ': well-toned backing');
          assert.ok(sample.text >= 4.5, label + ': contrast');
        }
        assert.ok(sample.badge === null || sample.badge >= 4.5, label + ': category contrast');
        if (register === 'pulso' && !forced) {
          assert.deepEqual(sample.frame, ['rgb(10, 10, 10)', '1px', 'solid', 'rgba(255, 0, 54, 0.22)'], label);
          assert.equal(sample.frameShadow, '0 20px 50px 0 rgba(0, 0, 0, .6)', label);
          assert.deepEqual(sample.stagePaint, ['rgba(0, 0, 0, 0)', '0 0 #0000'], label + ': no second rim or shadow');
          assert.equal(sample.stageBackground, 'rgb(10, 10, 10)', label);
        } else if (register === 'pulso') {
          assert.equal(sample.frame[0], sample.background, label + ': Canvas frame and backing');
          assert.equal(sample.frameShadow, '0 0 #0000', label + ': no poster shadow in forced colors');
        }
        assert.equal(sample.image[2], id === 'failed' ? 0 : 100, label + ': loaded or deliberately broken');
        if (id === 'failed' || id === 'rail') {
          assert.ok(sample.spill > 0 && sample.lines > 2, label + ': long title grows past the image');
        } else {
          assert.ok(Math.abs(sample.spill) < 1 && sample.lines === 1, label + ': short caption meets the lower edge');
          assert.equal(sample.sameRow, id === 'black' ? null : true, label + ': badge and title share the row');
        }
        if (id === 'rail') {
          assert.ok(sample.rail.focus && sample.rail.centered && sample.rail.room > 4, label);
          if (forced) {
            assert.equal(sample.rail.outline, 'solid', label);
          } else {
            assert.equal(sample.rail.shadow, sample.rail.expected, label);
          }
        }
      }
    }
  };
  await withPilotBrowser(scratch, measureInBrowser, tipCardChrome);
});

test('TipCard shows the actual variant select in built Storybook Docs (#618)', {
  skip: !process.env.EGDEV_CAROUSEL_CHROME || process.env.EGDEV_TIPCARD_STORYBOOK !== '1'
}, async (context) => {
  const { execFile } = await import('node:child_process');
  const { once } = await import('node:events');
  const { createReadStream, mkdtempSync, realpathSync, rmSync } = await import('node:fs');
  const { createServer } = await import('node:http');
  const { tmpdir } = await import('node:os');
  const { extname, sep } = await import('node:path');
  const { promisify } = await import('node:util');
  const { JSDOM } = await import('jsdom');
  const built = realpathSync(resolve(root, 'storybook-static'));
  const mime = {
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.html': 'text/html',
    '.json': 'application/json',
    '.svg': 'image/svg+xml'
  };
  const selector = 'select[id$="--default-variant"]';
  // dump-dom serializes attributes, not the live selectedIndex of a controlled select.
  const recordSelection = `<script>
    const observer = new MutationObserver(() => {
      const control = document.querySelector(${JSON.stringify(selector)});
      if (control?.options.length === 3) {
        control.dataset.observedSelectedIndex = control.selectedIndex;
        observer.disconnect();
      }
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });
  </script>`;
  const server = createServer((request, response) => {
    const file = resolve(built, `.${new URL(request.url, 'http://127.0.0.1').pathname}`);
    const type = mime[extname(file)];
    if (!type || !file.startsWith(built + sep) || !existsSync(file) || !realpathSync(file).startsWith(built + sep)) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { 'Content-Type': type });
    if (file === resolve(built, 'iframe.html')) {
      response.end(readFileSync(file, 'utf8').replace('</body>', `${recordSelection}</body>`));
      return;
    }
    createReadStream(file).pipe(response);
  });
  const scratch = mkdtempSync(resolve(tmpdir(), 'egdev-tip-card-storybook-'));
  try {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const { stdout } = await promisify(execFile)(
      process.env.EGDEV_CAROUSEL_CHROME,
      [
        '--headless',
        '--disable-background-networking',
        '--no-first-run',
        '--no-default-browser-check',
        '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
        '--virtual-time-budget=8000',
        `--user-data-dir=${scratch}`,
        '--dump-dom',
        `http://127.0.0.1:${server.address().port}/iframe.html?id=molecules-tipcard--docs&viewMode=docs`
      ],
      { encoding: 'utf8', timeout: 30_000, maxBuffer: 8 * 1024 * 1024 }
    );
    const dom = new JSDOM(stdout);
    try {
      const { document } = dom.window;
      const select = document.querySelector(selector);
      const controls = [...document.querySelectorAll('select')].map((control) => [control.id, control.name]);
      assert.ok(
        select,
        `Built Docs renders a native select for variant. Page: ${document.title}. Selects: ${JSON.stringify(controls)}`
      );
      const options = [...select.options].map((option) => option.textContent);
      assert.deepEqual(options.slice(1).sort(), ['default', 'overlay']);
      assert.equal(select.dataset.observedSelectedIndex, '0', 'The Default story does not inject a variant arg');
      const cells = [...(select.closest('tr')?.cells ?? [])];
      assert.ok(
        cells.some((cell) => /^"?default"?$/.test(cell.textContent.trim())),
        'Docs shows the runtime default'
      );
      context.diagnostic(`TipCard Docs select order: ${options.join(' → ')}`);
    } finally {
      dom.window.close();
    }
  } finally {
    server.close();
    rmSync(scratch, { recursive: true, force: true });
  }
});

test('SectionHeader emits every local CVA utility and its exact static breakpoint without a stylesheet', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const source = uiCvaSource('packages/ui/src/molecules/section-header/types.ts');
  const classes = new Set();
  function collect(node) {
    const text = cvaClassText(node);
    if (ts.isPropertyAssignment(node) && node.name.getText(source) === 'defaultVariants') {
      return;
    }
    if (text !== undefined) {
      for (const name of text.split(/\s+/).filter(Boolean)) {
        classes.add(name);
      }
    } else {
      ts.forEachChild(node, collect);
    }
  }
  function visit(node) {
    if (isCvaCall(node)) {
      for (const argument of node.arguments) {
        collect(argument);
      }
    } else {
      ts.forEachChild(node, visit);
    }
  }
  visit(source);
  assert.ok(classes.size > 20, 'Scan every local root and part recipe');
  for (const name of classes) {
    if (name.startsWith('eg-')) {
      continue;
    }
    assert.ok(css.includes('.' + name.replace(/[^\w-]/g, '\\$&')), `Missing SectionHeader utility ${name}`);
  }
  const wide = cssBlock(css, /@media \(width >= 860px\)\s*\{(?=\s*\.section-header-split\\:)/);
  assert.match(wide, /grid-template-columns:\s*minmax\(0,\s*1fr\)\s+minmax\(0,\s*0\.8fr\)/);
  assert.match(wide, /justify-self:\s*(?:flex-)?end/);
  const lede = cssBlock(css, /\.text-body-muted\s*\{/);
  assert.match(lede, /font-size:\s*var\(--text-body-muted,\s*16px\)/);
  assert.match(lede, /line-height:\s*var\(--tw-leading,\s*var\(--text-body-muted--line-height,\s*1\.6\)\)/);
  assert.match(lede, /font-weight:\s*var\(--tw-font-weight,\s*var\(--text-body-muted--font-weight,\s*400\)\)/);
  assert.ok(!existsSync(resolve(root, 'packages/ui/src/molecules/section-header/section-header.css')));
});

test('SectionHeader ships native passive SSR composition with decorative rule and fallbacks', async () => {
  const { SectionHeader } = await import(artifact('ui', ui.exports['.'].import));
  const { createElement } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const render = (props) =>
    renderToString(createElement(SectionHeader, { title: 'Build ', accent: 'together.', ...props }));
  const html = render({ variant: 'inline', eyebrow: 'Our work', titleId: 'section-title', id: 'root' });
  assert.match(html, /^<header/);
  assert.match(html, /id="root"/);
  assert.match(html, /<h2[^>]*id="section-title"/);
  assert.match(html, /role="none"/);
  assert.doesNotMatch(html, /role="separator"|aria-live|tabindex|eg-section-head--inline/);
  assert.equal(html, render({ variant: 'inline', eyebrow: 'Our work', titleId: 'section-title', id: 'root' }));
  const multilingual = render({
    title: [
      ['Hotel ', 'es'],
      ['/ ', undefined, true],
      ['Hotel', 'en']
    ],
    eyebrow: [
      ['Trabajo ', 'es'],
      ['Work', 'en']
    ],
    lede: [
      ['Hola ', 'es'],
      ['Hello', 'en']
    ],
    lang: 'fr',
    dir: 'rtl'
  });
  assert.match(
    multilingual,
    /<span lang="es">Hotel <\/span><span aria-hidden="true">\/ <\/span><span lang="en">Hotel<\/span>/
  );
  assert.match(multilingual, /<p class="[^"]*eg-text[^"]*eg-section-head__lede/);
  assert.match(multilingual, /lang="fr"/);
  assert.match(multilingual, /dir="rtl"/);
  for (const variant of ['split', 'inline']) {
    const fallback = render({ variant });
    assert.match(fallback, /flex flex-col items-start gap-5/);
    assert.doesNotMatch(fallback, /eg-divider|eg-section-head__lede/);
  }
});

test('Pressable ships its focus and motion utilities in the production stylesheet (#741)', () => {
  const source = readFileSync(resolve(root, 'packages/ui/src/styles/compiled.css'), 'utf8');
  assert.match(source, /^@source "\.\.\/primitives\/pressable\/types\.ts";$/m);
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const rule = (utility, state, declaration, guards = []) => {
    const selector = `.${utility.replace(/[^\w-]/g, '\\$&')}`;
    const index = utilities.indexOf(selector);
    assert.ok(index >= 0, `Missing emitted utility ${utility}`);
    const block = cssBlock(utilities.slice(index), /^[^{]+\{/);
    assert.ok(block.slice(selector.length, block.indexOf('{')).includes(state), utility);
    assert.match(block, declaration, utility);
    const conditions = enclosingBlocks(utilities, index).join(' ').replace(/\s/g, '');
    for (const guard of guards) {
      assert.ok(conditions.includes(guard), `${utility} must be inside ${guard}`);
    }
    return block;
  };
  rule('focus-visible:[box-shadow:var(--shadow-focus)]', ':focus-visible', /box-shadow:\s*var\(--shadow-focus\)/);
  for (const [utility, declaration] of [
    ['outline-solid', /outline-style:\s*solid/],
    ['outline-(length:--focus-width)', /outline-width:\s*var\(--focus-width\)/],
    ['outline-offset-(--focus-offset)', /outline-offset:\s*var\(--focus-offset\)/],
    ['outline-[color:Highlight]', /outline-color:\s*highlight/i]
  ]) {
    rule(`forced-colors:focus-visible:${utility}`, ':focus-visible', declaration, ['(forced-colors:active)']);
  }
  const enabled = '[&:not(:disabled):not([data-disabled])';
  const noPreference = '(prefers-reduced-motion:no-preference)';
  for (const [utility, state, guards] of [
    [
      `motion-safe:${enabled}:not(:active)]:hover:-translate-y-(--border-width)`,
      ':hover',
      [noPreference, '(hover:hover)']
    ],
    [`motion-safe:${enabled}]:active:translate-y-(--border-width)`, ':active', [noPreference]]
  ]) {
    const block = rule(utility, state, /--tw-translate-y:[^;]*var\(--border-width\)/, guards);
    assert.match(block, /\btranslate:\s*var\(--tw-translate-x\)\s+var\(--tw-translate-y\)/);
  }
});

test('UI root exports the layout primitives, Surface, Gauge, AspectRatio, Portal and Slot with passive SSR semantics', async () => {
  const exported = await import(artifact('ui', ui.exports['.'].import));
  assert.deepEqual(
    Object.keys(exported).sort(),
    [
      'AlertDialog',
      'AlertDialogAction',
      'AlertDialogCancel',
      'AlertDialogContent',
      'AlertDialogTrigger',
      'AppIcon',
      'AppShell',
      'ArticleFeature',
      'ArticleFeatureCover',
      'AspectRatio',
      'AttachmentField',
      'Avatar',
      'Badge',
      'BlogGrid',
      'BlogGridArchive',
      'BlogGridFeature',
      'BlogGridRow',
      'BlogGridRows',
      'Breadcrumb',
      'Button',
      'ButtonGroup',
      'CalendarGrid',
      'Carousel',
      'ChapterBreak',
      'Checkbox',
      'Chip',
      'ChipGroup',
      'Closing',
      'Cluster',
      'Collapsible',
      'CollapsibleContent',
      'CollapsibleHeader',
      'CollapsibleTrigger',
      'ColorSwatchGroup',
      'CommandPalette',
      'CommunityCard',
      'CommunityCardAction',
      'CommunityCardMark',
      'CommunityCardMarkImage',
      'Countdown',
      'DetailHeader',
      'Dialog',
      'DialogClose',
      'DialogContent',
      'DialogTrigger',
      'Divider',
      'Dropzone',
      'Embed',
      'EmptyState',
      'Field',
      'FieldMessage',
      'Flag',
      'Footer',
      'FooterBrand',
      'FooterLegal',
      'FooterMotto',
      'FooterNavigation',
      'FooterSocial',
      'Gauge',
      'GaugeGroup',
      'Grid',
      'GridItem',
      'Heading',
      'Hero',
      'Icon',
      'IconButton',
      'Indicator',
      'Input',
      'Kbd',
      'LabStage',
      'Label',
      'LanguageSwitcher',
      'Link',
      'ListItem',
      'ListItemActions',
      'ListItemBody',
      'ListItemContent',
      'ListItemFooter',
      'ListItemLeading',
      'ListItemMedia',
      'ListItemMeta',
      'ListItemTitle',
      'ListItemTrailing',
      'LiveBandField',
      'LiveBandList',
      'LiveBandRow',
      'LiveBandRows',
      'LiveBandStreams',
      'LiveBandVod',
      'Logo',
      'Menu',
      'MeterRow',
      'ModuleCard',
      'NavList',
      'NotesBoard',
      'NotesBoardList',
      'NotesBoardSide',
      'Notice',
      'NowCard',
      'NowCardBody',
      'NowCardDetail',
      'NowCardFooter',
      'NowStrip',
      'PageHeader',
      'Pagination',
      'Panel',
      'PanelBody',
      'PanelFooter',
      'PanelHeader',
      'PhotoFrame',
      'Pixel',
      'Popover',
      'PopoverClose',
      'PopoverContent',
      'PopoverTrigger',
      'Portal',
      'Pressable',
      'PreviewFrame',
      'ProgressBar',
      'ProjectCard',
      'ProjectCardBackdrop',
      'ProjectCardCode',
      'ProjectCardFooter',
      'ProjectCardMark',
      'ProjectCardTags',
      'Prose',
      'PullQuote',
      'RadioGroup',
      'SearchTrigger',
      'SectionHeader',
      'SectionNav',
      'SectionPanel',
      'SectionShell',
      'Select',
      'SelectTile',
      'ShortcutRecorder',
      'Sidebar',
      'Skeleton',
      'Slider',
      'Slot',
      'Slottable',
      'SocialLinks',
      'Spinner',
      'Stack',
      'Stat',
      'StatusDot',
      'StepMeter',
      'Surface',
      'Switch',
      'TabBar',
      'Table',
      'Tabs',
      'TerminalCard',
      'TerminalCardBar',
      'TerminalCardList',
      'Text',
      'Textarea',
      'Timeline',
      'TipCard',
      'ToastProvider',
      'Toggle',
      'Tooltip',
      'TopBar',
      'TopBarBrand',
      'TopBarEnd',
      'TopBarMobileTrigger',
      'TopBarSearchCompact',
      'TopBarSearchFull',
      'TopBarUserMenu',
      'VisuallyHidden',
      'WebSection',
      'WebTemplate',
      'appShellVariants',
      'badgeVariants',
      'calendarGridVariants',
      'chipVariants',
      'cn',
      'dropzoneVariants',
      'footerHeadingVariants',
      'labelVariants',
      'menuVariants',
      'navListVariants',
      'noticeVariants',
      'progressBarVariants',
      'radioGroupVariants',
      'sidebarVariants',
      'sliderVariants',
      'statVariants',
      'statusDotVariants',
      'surfaceVariants',
      'tabBarVariants',
      'tabsVariants',
      'tooltipVariants',
      'useToast'
    ],
    'Only approved components and cn are public runtime exports'
  );
  assert.equal(
    typeof exported.Countdown,
    'function',
    'Countdown must be a plain function with no public ref API (D12)'
  );
  assert.equal(exported.Select?.$$typeof, Symbol.for('react.forward_ref'), 'Select forwards the native button ref');
  assert.equal(exported.Checkbox?.$$typeof, Symbol.for('react.forward_ref'), 'Checkbox must forward its button ref');
  assert.equal(typeof exported.ButtonGroup, 'function', 'ButtonGroup has no public root ref API');
  assert.equal(typeof exported.Dropzone, 'function', 'Dropzone must be a plain function with no public ref API');
  assert.equal(
    typeof exported.AttachmentField,
    'function',
    'AttachmentField must be a plain function with no public ref API'
  );
  assert.equal(Object.hasOwn(exported, 'attachmentFieldVariants'), false, 'AttachmentField recipes must stay internal');
  assert.equal(typeof exported.Field, 'function', 'Field has no public ref API');
  for (const name of ['NowCard', 'NowCardBody', 'NowCardFooter', 'NowCardDetail']) {
    assert.equal(typeof exported[name], 'function', `${name} must be a plain function component without a ref API`);
  }
  assert.equal(typeof exported.Stat, 'function', 'Stat must be a plain function with no public ref API');
  assert.equal(typeof exported.statVariants, 'function', 'Stat card recipe must be public');
  assert.equal(typeof exported.dropzoneVariants, 'function', 'Dropzone recipe must be public');
  assert.equal(
    exported.SearchTrigger?.$$typeof,
    Symbol.for('react.forward_ref'),
    'SearchTrigger forwards the native button ref'
  );
  assert.equal(typeof exported.Chip, 'function', 'Chip must be a plain function component with no public ref API');
  assert.equal(typeof exported.chipVariants, 'function', 'Chip recipe must stay public for ChipGroup');
  assert.equal(typeof exported.ChipGroup, 'function', 'ChipGroup has no public ref API');
  assert.equal(typeof exported.Gauge, 'function', 'Gauge must be a named root export');
  // Radix forwardRef wraps AspectRatio in a React ref object; its callable contract is proven by SSR below.
  assert.equal(typeof exported.AspectRatio, 'object', 'AspectRatio must be a named forwardRef root export');
  assert.equal(typeof exported.Skeleton, 'function', 'Skeleton must be a named root export');
  assert.equal(typeof exported.Spinner, 'function', 'Spinner must be a plain function component without a ref API');
  assert.equal(typeof exported.Logo, 'function', 'Logo must be a plain function component without a ref API (D8)');
  assert.equal(typeof exported.StatusDot, 'function', 'StatusDot must be a plain function component without a ref API');
  assert.equal(typeof exported.statusDotVariants, 'function', 'StatusDot composition recipe must be a public export');
  assert.equal(typeof exported.Kbd, 'function', 'Kbd must be a plain function component without a ref API (D5)');
  assert.equal(typeof exported.sliderVariants, 'function', 'Slider root recipe must stay a public export');
  assert.equal(typeof exported.Tooltip, 'function', 'Tooltip must be a plain function component without a ref API');
  assert.equal(typeof exported.tooltipVariants, 'function', 'Tooltip overlay recipe must stay a public export');
  assert.equal(
    typeof exported.ProgressBar,
    'function',
    'ProgressBar must be a plain function component without a ref API'
  );
  assert.equal(typeof exported.progressBarVariants, 'function', 'ProgressBar track recipe must stay a public export');
  assert.equal(
    exported.Textarea?.$$typeof,
    Symbol.for('react.forward_ref'),
    'Textarea must be a forwardRef component whose ref targets the native textarea (D9)'
  );
  assert.equal(
    exported.Input?.$$typeof,
    Symbol.for('react.forward_ref'),
    'Input must be a React 18-compatible forwardRef component targeting the native input (D12)'
  );
  assert.equal(
    exported.Switch?.$$typeof,
    Symbol.for('react.forward_ref'),
    'Switch must be a forwardRef component whose ref targets the root button (D9)'
  );
  assert.equal(
    typeof exported.RadioGroup,
    'function',
    'RadioGroup must be a plain function component without a ref API'
  );
  assert.deepEqual(
    Object.keys(exported.radioGroupVariants).sort(),
    ['indicator', 'item', 'label', 'root', 'row'],
    'RadioGroup per-part recipes stay public for SelectTile parity'
  );
  assert.equal(
    exported.VisuallyHidden?.$$typeof,
    Symbol.for('react.forward_ref'),
    'VisuallyHidden must be a forwardRef component with a public ref'
  );
  assert.equal(typeof exported.VisuallyHidden.render, 'function', 'VisuallyHidden must expose its render function');
  assert.equal(typeof exported.Stack, 'function', 'Stack must be a plain function component without a ref API');
  assert.equal(typeof exported.Cluster, 'function', 'Cluster must be a plain function component without a ref API');
  assert.equal(
    exported.Stack.prototype?.render,
    undefined,
    'Stack must not be a forwardRef component (D10: no public ref)'
  );
  assert.equal(typeof exported.Icon, 'function', 'Icon must be a plain function component without a ref API');
  assert.equal(exported.Icon.prototype?.render, undefined, 'Icon must not be a forwardRef component (D6: no ref)');
  assert.equal(
    exported.Surface?.$$typeof,
    Symbol.for('react.forward_ref'),
    'Surface must be a React 18-compatible forwardRef bridge with a public ref'
  );
  assert.equal(typeof exported.surfaceVariants, 'function', 'Surface composition recipe must stay a public export');
  assert.equal(
    exported.Pressable?.$$typeof,
    Symbol.for('react.forward_ref'),
    'Pressable forwards native and slotted refs'
  );
  for (const name of ['Text', 'Heading']) {
    assert.equal(typeof exported[name], 'function', `${name} must be a plain function component without a ref API`);
  }
  for (const name of ['Grid', 'GridItem']) {
    assert.equal(typeof exported[name], 'function', `${name} must be a plain function component without a ref API`);
    assert.equal(exported[name].prototype?.render, undefined, `${name} must not be a forwardRef component (#395)`);
  }
  assert.equal(exported.default, undefined, 'UI must not introduce a default export');
  const declaration = artifact('ui', ui.exports['.'].types);
  const program = ts.createProgram([declaration], { moduleResolution: ts.ModuleResolutionKind.Bundler });
  const checker = program.getTypeChecker();
  const symbol = checker.getSymbolAtLocation(program.getSourceFile(declaration));
  const names = new Set(checker.getExportsOfModule(symbol).map((item) => item.name));
  assert.deepEqual([...names].sort(), [
    'AlertDialog',
    'AlertDialogAction',
    'AlertDialogActionProps',
    'AlertDialogCancel',
    'AlertDialogCancelProps',
    'AlertDialogContent',
    'AlertDialogContentProps',
    'AlertDialogProps',
    'AlertDialogTone',
    'AlertDialogTrigger',
    'AlertDialogTriggerProps',
    'AppIcon',
    'AppIconProps',
    'AppIconSize',
    'AppShell',
    'AppShellMessages',
    'AppShellProps',
    'ArticleFeature',
    'ArticleFeatureCover',
    'ArticleFeatureCoverProps',
    'ArticleFeatureLevel',
    'ArticleFeatureLinkProps',
    'ArticleFeatureProps',
    'ArticleFeatureSlottedProps',
    'AspectRatio',
    'AspectRatioProps',
    'AttachmentField',
    'AttachmentFieldMessages',
    'AttachmentFieldProps',
    'AttachmentItemInfo',
    'AttachmentRejection',
    'AttachmentRejectionReason',
    'Avatar',
    'AvatarProps',
    'AvatarSize',
    'Badge',
    'BadgeProps',
    'BadgeTone',
    'BadgeVariant',
    'BlogGrid',
    'BlogGridArchive',
    'BlogGridArchiveProps',
    'BlogGridFeature',
    'BlogGridFeatureProps',
    'BlogGridProps',
    'BlogGridRow',
    'BlogGridRowProps',
    'BlogGridRows',
    'BlogGridRowsProps',
    'Breadcrumb',
    'BreadcrumbItem',
    'BreadcrumbProps',
    'Button',
    'ButtonGroup',
    'ButtonGroupProps',
    'ButtonGroupVariant',
    'ButtonProps',
    'ButtonSize',
    'ButtonVariant',
    'CalendarGrid',
    'CalendarGridDay',
    'CalendarGridEntry',
    'CalendarGridEntryStatus',
    'CalendarGridMessages',
    'CalendarGridProps',
    'Carousel',
    'CarouselItem',
    'CarouselMessages',
    'CarouselProps',
    'ChapterBreak',
    'ChapterBreakProps',
    'Checkbox',
    'CheckboxCheckedState',
    'CheckboxProps',
    'Chip',
    'ChipGroup',
    'ChipGroupOption',
    'ChipGroupProps',
    'ChipGroupType',
    'ChipMode',
    'ChipProps',
    'Closing',
    'ClosingProps',
    'Cluster',
    'ClusterProps',
    'Collapsible',
    'CollapsibleContent',
    'CollapsibleContentProps',
    'CollapsibleHeader',
    'CollapsibleHeaderProps',
    'CollapsibleProps',
    'CollapsibleTrigger',
    'CollapsibleTriggerProps',
    'ColorSwatchGroup',
    'ColorSwatchGroupOption',
    'ColorSwatchGroupProps',
    'CommandPalette',
    'CommandPaletteFiltering',
    'CommandPaletteItem',
    'CommandPaletteMessages',
    'CommandPaletteProps',
    'CommunityCard',
    'CommunityCardAction',
    'CommunityCardActionProps',
    'CommunityCardLevel',
    'CommunityCardMark',
    'CommunityCardMarkImage',
    'CommunityCardMarkImageProps',
    'CommunityCardMarkProps',
    'CommunityCardProps',
    'Countdown',
    'CountdownProps',
    'CountdownSize',
    'CountdownTone',
    'CountdownUnits',
    'DetailHeader',
    'DetailHeaderLink',
    'DetailHeaderMessages',
    'DetailHeaderMetadataItem',
    'DetailHeaderProps',
    'Dialog',
    'DialogClose',
    'DialogCloseProps',
    'DialogContent',
    'DialogContentProps',
    'DialogProps',
    'DialogSize',
    'DialogTrigger',
    'DialogTriggerProps',
    'DialogVariant',
    'Divider',
    'DividerOrientation',
    'DividerProps',
    'Dropzone',
    'DropzoneProps',
    'Embed',
    'EmbedProps',
    'EmptyState',
    'EmptyStateLevel',
    'EmptyStateProps',
    'Field',
    'FieldCounter',
    'FieldLayout',
    'FieldMessage',
    'FieldMessageProps',
    'FieldMessageTone',
    'FieldProps',
    'Flag',
    'FlagCode',
    'FlagProps',
    'Footer',
    'FooterBrand',
    'FooterBrandProps',
    'FooterLegal',
    'FooterLegalProps',
    'FooterMotto',
    'FooterMottoProps',
    'FooterNavigation',
    'FooterNavigationItem',
    'FooterNavigationLevel',
    'FooterNavigationProps',
    'FooterProps',
    'FooterRegister',
    'FooterSocial',
    'FooterSocialProps',
    'Gauge',
    'GaugeGroup',
    'GaugeGroupItems',
    'GaugeGroupProps',
    'GaugeGroupRing',
    'GaugeGroupSize',
    'GaugeProps',
    'GaugeSize',
    'GaugeState',
    'Grid',
    'GridItem',
    'GridItemProps',
    'GridProps',
    'Heading',
    'HeadingLevel',
    'HeadingProps',
    'Hero',
    'HeroProps',
    'Icon',
    'IconButton',
    'IconButtonProps',
    'IconButtonSize',
    'IconButtonVariant',
    'IconName',
    'IconProps',
    'IconSize',
    'Indicator',
    'IndicatorPosition',
    'IndicatorProps',
    'IndicatorSize',
    'IndicatorTone',
    'IndicatorVariant',
    'Input',
    'InputProps',
    'InputSize',
    'InputType',
    'InputVariant',
    'Kbd',
    'KbdProps',
    'LabStage',
    'LabStageProps',
    'Label',
    'LabelProps',
    'LabelVariant',
    'LanguageSwitcher',
    'LanguageSwitcherItem',
    'LanguageSwitcherProps',
    'LayoutAlignItems',
    'LayoutGap',
    'LayoutJustifyContent',
    'Link',
    'LinkProps',
    'LinkVariant',
    'ListItem',
    'ListItemActions',
    'ListItemBody',
    'ListItemContent',
    'ListItemFooter',
    'ListItemLeading',
    'ListItemMedia',
    'ListItemMeta',
    'ListItemPartProps',
    'ListItemProps',
    'ListItemSize',
    'ListItemStatus',
    'ListItemTitle',
    'ListItemTitleProps',
    'ListItemTrailing',
    'ListItemVariant',
    'LiveBandField',
    'LiveBandFieldProps',
    'LiveBandList',
    'LiveBandListProps',
    'LiveBandRow',
    'LiveBandRowProps',
    'LiveBandRows',
    'LiveBandRowsProps',
    'LiveBandStreams',
    'LiveBandStreamsProps',
    'LiveBandVod',
    'LiveBandVodProps',
    'Logo',
    'LogoProps',
    'LogoSize',
    'LogoVariant',
    'Menu',
    'MenuActionItem',
    'MenuAlign',
    'MenuEntry',
    'MenuLabelItem',
    'MenuLinkItem',
    'MenuProps',
    'MenuSeparatorItem',
    'MenuSide',
    'MenuSubmenuItem',
    'MenuTone',
    'MeterRow',
    'MeterRowMessages',
    'MeterRowProps',
    'MeterRowVariant',
    'ModuleCard',
    'ModuleCardLevel',
    'ModuleCardMessages',
    'ModuleCardProps',
    'ModuleCardStatus',
    'ModuleCardTone',
    'ModuleCardVariant',
    'NavList',
    'NavListAction',
    'NavListCollapsibleGroup',
    'NavListEntry',
    'NavListGroupBase',
    'NavListItem',
    'NavListLink',
    'NavListProps',
    'NavListSignal',
    'NavListStaticGroup',
    'NavListTag',
    'NotesBoard',
    'NotesBoardList',
    'NotesBoardListProps',
    'NotesBoardProps',
    'NotesBoardSide',
    'NotesBoardSideProps',
    'Notice',
    'NoticeProps',
    'NoticeTone',
    'NowCard',
    'NowCardBody',
    'NowCardBodyProps',
    'NowCardDetail',
    'NowCardDetailProps',
    'NowCardFooter',
    'NowCardFooterProps',
    'NowCardLevel',
    'NowCardProps',
    'NowCardSize',
    'NowStrip',
    'NowStripProps',
    'PageHeader',
    'PageHeaderLevel',
    'PageHeaderProps',
    'Pagination',
    'PaginationMessages',
    'PaginationProps',
    'Panel',
    'PanelBody',
    'PanelBodyProps',
    'PanelFooter',
    'PanelFooterProps',
    'PanelHeader',
    'PanelHeaderProps',
    'PanelProps',
    'PanelTone',
    'PanelVariant',
    'PhotoFrame',
    'PhotoFrameCaptionPlacement',
    'PhotoFrameFit',
    'PhotoFrameFocalPoint',
    'PhotoFrameProps',
    'PhotoFrameRatio',
    'PhotoFrameVariant',
    'Pixel',
    'PixelProps',
    'PixelState',
    'Popover',
    'PopoverClose',
    'PopoverCloseProps',
    'PopoverContent',
    'PopoverContentProps',
    'PopoverProps',
    'PopoverTrigger',
    'PopoverTriggerProps',
    'Portal',
    'PortalProps',
    'Pressable',
    'PressableProps',
    'PressableRadius',
    'PreviewFrame',
    'PreviewFrameProps',
    'PreviewFrameZone',
    'ProductIdentity',
    'ProgressBar',
    'ProgressBarProps',
    'ProgressBarSize',
    'ProgressBarVariant',
    'ProjectCard',
    'ProjectCardBackdrop',
    'ProjectCardBackdropProps',
    'ProjectCardCode',
    'ProjectCardCodeLine',
    'ProjectCardCodeProps',
    'ProjectCardFooter',
    'ProjectCardFooterProps',
    'ProjectCardLevel',
    'ProjectCardMark',
    'ProjectCardMarkProps',
    'ProjectCardProps',
    'ProjectCardSize',
    'ProjectCardTags',
    'ProjectCardTagsProps',
    'ProjectCardVariant',
    'Prose',
    'ProseProps',
    'ProseSize',
    'ProseTone',
    'PullQuote',
    'PullQuoteProps',
    'PullQuoteTone',
    'PullQuoteVariant',
    'RadioGroup',
    'RadioGroupOption',
    'RadioGroupOrientation',
    'RadioGroupProps',
    'SearchTrigger',
    'SearchTriggerProps',
    'SectionHeader',
    'SectionHeaderLevel',
    'SectionHeaderProps',
    'SectionHeaderText',
    'SectionHeaderTextRun',
    'SectionHeaderTone',
    'SectionHeaderVariant',
    'SectionNav',
    'SectionNavItem',
    'SectionNavProps',
    'SectionPanel',
    'SectionPanelLevel',
    'SectionPanelProps',
    'SectionPanelVariant',
    'SectionShell',
    'SectionShellProps',
    'SectionShellRegister',
    'Select',
    'SelectOption',
    'SelectProps',
    'SelectSize',
    'SelectTile',
    'SelectTileOption',
    'SelectTileProps',
    'SelectTileRatio',
    'SelectTileThumbnail',
    'SelectTileType',
    'ShortcutModifier',
    'ShortcutRecorder',
    'ShortcutRecorderMessages',
    'ShortcutRecorderProps',
    'ShortcutRecorderValue',
    'Sidebar',
    'SidebarMessages',
    'SidebarProps',
    'Skeleton',
    'SkeletonProps',
    'SkeletonSize',
    'SkeletonVariant',
    'Slider',
    'SliderProps',
    'Slot',
    'SlotProps',
    'Slottable',
    'SocialLinkItem',
    'SocialLinks',
    'SocialLinksGap',
    'SocialLinksProps',
    'SocialLinksSize',
    'SocialLinksVariant',
    'Spinner',
    'SpinnerProps',
    'SpinnerSize',
    'Stack',
    'StackProps',
    'Stat',
    'StatProps',
    'StatusDot',
    'StatusDotProps',
    'StatusDotState',
    'StepMeter',
    'StepMeterProps',
    'Surface',
    'SurfaceElevation',
    'SurfacePadding',
    'SurfaceProps',
    'SurfaceRadius',
    'SurfaceTone',
    'Switch',
    'SwitchProps',
    'SwitchSize',
    'TabBar',
    'TabBarItem',
    'TabBarMessages',
    'TabBarProps',
    'Table',
    'TableColumn',
    'TableColumnFormat',
    'TableMaxHeight',
    'TableMessages',
    'TableProps',
    'TableRow',
    'TableSize',
    'TableSort',
    'TableSortDirection',
    'TableVariant',
    'Tabs',
    'TabsItem',
    'TabsProps',
    'TabsSize',
    'TabsTone',
    'TabsVariant',
    'TerminalCard',
    'TerminalCardBar',
    'TerminalCardBarProps',
    'TerminalCardList',
    'TerminalCardListProps',
    'TerminalCardProps',
    'TerminalCardRow',
    'TerminalCardTone',
    'Text',
    'TextForeground',
    'TextProps',
    'TextTone',
    'TextVariant',
    'Textarea',
    'TextareaProps',
    'TextareaVariant',
    'Timeline',
    'TimelineChatItem',
    'TimelineEvent',
    'TimelineMessages',
    'TimelineProps',
    'TimelineSize',
    'TimelineTime',
    'TimelineVariant',
    'TipCard',
    'TipCardLevel',
    'TipCardProps',
    'TitleVariant',
    'ToastApi',
    'ToastCallOptions',
    'ToastPlacement',
    'ToastPromiseMessages',
    'ToastProps',
    'ToastProvider',
    'ToastProviderProps',
    'ToastTone',
    'ToastUpdateOptions',
    'Toggle',
    'ToggleProps',
    'ToggleSize',
    'Tooltip',
    'TooltipProps',
    'TopBar',
    'TopBarBrand',
    'TopBarEnd',
    'TopBarItem',
    'TopBarMobileNavigation',
    'TopBarMobileTrigger',
    'TopBarPartProps',
    'TopBarProps',
    'TopBarSearchCompact',
    'TopBarSearchFull',
    'TopBarUserMenu',
    'VisuallyHidden',
    'VisuallyHiddenProps',
    'WebSection',
    'WebSectionProps',
    'WebTemplate',
    'WebTemplateProps',
    'appShellVariants',
    'badgeVariants',
    'calendarGridVariants',
    'chipVariants',
    'cn',
    'dropzoneVariants',
    'footerHeadingVariants',
    'labelVariants',
    'menuVariants',
    'navListVariants',
    'noticeVariants',
    'progressBarVariants',
    'radioGroupVariants',
    'sidebarVariants',
    'sliderVariants',
    'statVariants',
    'statusDotVariants',
    'surfaceVariants',
    'tabBarVariants',
    'tabsVariants',
    'tooltipVariants',
    'useToast'
  ]);
  for (const name of [
    'useCountdown',
    'countdownRootVariants',
    'countdownValueVariants',
    'countdownLabelVariants',
    'CountdownState'
  ]) {
    assert.equal(Object.hasOwn(exported, name), false, `${name} must not be a runtime root export`);
    assert.equal(names.has(name), false, `${name} must not be a declaration root export`);
  }
  for (const name of [
    'useProjectCard',
    'useProjectCardTags',
    'useProjectCardCode',
    'useProjectCardFooter',
    'projectCardVariants',
    'projectCardIndexVariants',
    'projectCardEyebrowVariants',
    'projectCardHeadingVariants',
    'projectCardBodyVariants',
    'projectCardTagsVariants',
    'projectCardCodeVariants',
    'projectCardCodeLineVariants',
    'projectCardCodeGlyphVariants',
    'projectCardFootVariants',
    'projectCardHeaderVariants',
    'projectCardLeadVariants',
    'projectCardBadgeVariants',
    'ProjectCardNativeProps'
  ]) {
    assert.equal(Object.hasOwn(exported, name), false, `${name} must not be a runtime root export`);
    assert.equal(names.has(name), false, `${name} must not be a declaration root export`);
  }
  for (const name of [
    'useCommunityCard',
    'useCommunityCardMark',
    'useCommunityCardMarkImage',
    'useCommunityCardAction',
    'communityCardVariants',
    'communityCardBandVariants',
    'communityCardTopRowVariants',
    'communityCardMarkVariants',
    'communityCardMarkImageVariants',
    'communityCardTitleVariants',
    'communityCardBodyVariants',
    'communityCardActionVariants',
    'CommunityCardNativeProps'
  ]) {
    assert.equal(Object.hasOwn(exported, name), false, `${name} must not be a runtime root export`);
    assert.equal(names.has(name), false, `${name} must not be a declaration root export`);
  }
  for (const name of [
    'useDetailHeader',
    'detailHeaderVariants',
    'detailHeaderMetaVariants',
    'detailHeaderMetaEntryVariants',
    'detailHeaderTermVariants',
    'detailHeaderValueVariants',
    'detailHeaderTagsVariants',
    'detailHeaderLinksVariants',
    'detailHeaderLinkItemVariants',
    'DetailHeaderNativeProps'
  ]) {
    assert.equal(Object.hasOwn(exported, name), false, `${name} must not be a runtime root export`);
    assert.equal(names.has(name), false, `${name} must not be a declaration root export`);
  }
  for (const name of [
    'usePagination',
    'defaultPaginationMessages',
    'paginationVariants',
    'paginationListVariants',
    'paginationItemVariants',
    'paginationLinkVariants',
    'paginationEllipsisVariants',
    'paginationPlaceholderVariants',
    'paginationIconVariants'
  ]) {
    assert.equal(Object.hasOwn(exported, name), false, `${name} must not be a runtime root export`);
    assert.equal(names.has(name), false, `${name} must not be a declaration root export`);
  }
  for (const name of [
    'useToastProvider',
    'toastVariants',
    'toastViewportVariants',
    'ToastActionProps',
    'usePageHeader',
    'PageHeaderActions',
    'PageHeaderLeadingAction',
    'PageHeaderNativeProps',
    'pageHeaderVariants',
    'pageHeaderStartVariants',
    'pageHeaderLeadingVariants',
    'pageHeaderTextVariants',
    'pageHeaderHeadingVariants',
    'pageHeaderEyebrowVariants',
    'pageHeaderLedeVariants',
    'pageHeaderActionsVariants',
    'useField',
    'fieldVariants',
    'fieldLabelRowVariants',
    'fieldMessageVariants',
    'fieldCounterVariants',
    'fieldReadoutVariants',
    'useNotice',
    'noticeAppearanceVariants',
    'noticeIconVariants',
    'noticeTextVariants',
    'noticeActionsVariants',
    'useButtonGroup',
    'buttonGroupVariants',
    'useSlider',
    'sliderTrackVariants',
    'sliderRangeVariants',
    'sliderThumbVariants',
    'usePullQuote',
    'pullQuoteVariants',
    'pullQuoteQuotationVariants',
    'pullQuotePassageVariants',
    'pullQuoteAccentVariants',
    'pullQuoteSourceVariants',
    'useStat',
    'StatSize',
    'statLabelVariants',
    'statUnavailableTextVariants',
    'statValueVariants',
    'statDeltaVariants',
    'useChip',
    'useChipGroup',
    'chipGroupVariants',
    'chipGroupItemVariants',
    'chipGroupIconVariants',
    'chipIconVariants'
  ]) {
    assert.equal(Object.hasOwn(exported, name), false, `${name} must not be a runtime root export`);
    assert.equal(names.has(name), false, `${name} must not be a declaration root export`);
  }
  for (const name of [
    'useSocialLinks',
    'socialLinksVariants',
    'socialLinksCaptionVariants',
    'socialLinksListVariants',
    'socialLinksItemVariants',
    'SocialLinksNativeProps',
    'useSectionHeader',
    'sectionHeaderVariants',
    'sectionHeaderEyebrowVariants',
    'sectionHeaderHeadingVariants',
    'sectionHeaderLedeVariants',
    'sectionHeaderRuleVariants',
    'SectionHeaderNativeProps',
    'useMeterRow',
    'meterRowVariants',
    'MeterRowNativeProps',
    'useSearchTrigger',
    'searchTriggerVariants',
    'searchTriggerLabelVariants',
    'searchTriggerHintVariants'
  ]) {
    assert.equal(Object.hasOwn(exported, name), false, `${name} must stay internal to SearchTrigger`);
    assert.equal(names.has(name), false, `${name} must not be a declaration root export`);
  }
  for (const name of [
    'ButtonGroup',
    'ButtonGroupProps',
    'ButtonGroupVariant',
    'Chip',
    'ChipProps',
    'chipVariants',
    'Countdown',
    'CountdownProps',
    'CountdownSize',
    'CountdownTone',
    'CountdownUnits',
    'Dropzone',
    'DropzoneProps',
    'dropzoneVariants',
    'Embed',
    'EmbedProps',
    'EmptyState',
    'EmptyStateLevel',
    'EmptyStateProps',
    'Breadcrumb',
    'BreadcrumbItem',
    'BreadcrumbProps',
    'DetailHeader',
    'DetailHeaderLink',
    'DetailHeaderMessages',
    'DetailHeaderMetadataItem',
    'DetailHeaderProps',
    'Pagination',
    'PaginationMessages',
    'PaginationProps',
    'AttachmentField',
    'AttachmentFieldMessages',
    'AttachmentFieldProps',
    'AttachmentItemInfo',
    'AttachmentRejection',
    'AttachmentRejectionReason',
    'ShortcutModifier',
    'ShortcutRecorder',
    'ShortcutRecorderMessages',
    'ShortcutRecorderProps',
    'ShortcutRecorderValue',
    'Notice',
    'NoticeProps',
    'NoticeTone',
    'noticeVariants',
    'ToastApi',
    'ToastCallOptions',
    'ToastPlacement',
    'ToastPromiseMessages',
    'ToastProps',
    'ToastProvider',
    'ToastProviderProps',
    'ToastTone',
    'ToastUpdateOptions',
    'SearchTrigger',
    'SearchTriggerProps',
    'SectionHeader',
    'SectionHeaderLevel',
    'SectionHeaderProps',
    'SectionHeaderText',
    'SectionHeaderTextRun',
    'SectionHeaderTone',
    'SectionHeaderVariant',
    'SectionPanel',
    'SectionPanelLevel',
    'SectionPanelProps',
    'SectionPanelVariant',
    'Divider',
    'DividerOrientation',
    'DividerProps',
    'Gauge',
    'GaugeProps',
    'GaugeState',
    'GaugeSize',
    'Grid',
    'GridProps',
    'GridItem',
    'GridItemProps',
    'Icon',
    'IconButton',
    'IconButtonProps',
    'IconButtonSize',
    'IconButtonVariant',
    'IconName',
    'IconProps',
    'IconSize',
    'Kbd',
    'KbdProps',
    'Link',
    'LinkProps',
    'ProgressBar',
    'ProgressBarProps',
    'ProgressBarSize',
    'ProgressBarVariant',
    'progressBarVariants',
    'PhotoFrame',
    'PhotoFrameCaptionPlacement',
    'PhotoFrameFit',
    'PhotoFrameFocalPoint',
    'PhotoFrameProps',
    'PhotoFrameRatio',
    'PhotoFrameVariant',
    'TerminalCard',
    'TerminalCardBar',
    'TerminalCardBarProps',
    'TerminalCardList',
    'TerminalCardListProps',
    'TerminalCardProps',
    'TerminalCardRow',
    'TerminalCardTone',
    'PullQuote',
    'PullQuoteProps',
    'PullQuoteTone',
    'PullQuoteVariant',
    'Textarea',
    'TextareaProps',
    'TextareaVariant',
    'Input',
    'InputProps',
    'InputSize',
    'InputType',
    'InputVariant',
    'AspectRatio',
    'AspectRatioProps',

    'Label',
    'LabelProps',
    'LabelVariant',
    'Flag',
    'FlagCode',
    'FlagProps',
    'Logo',
    'LogoProps',
    'LogoSize',
    'LogoVariant',
    'MeterRow',
    'MeterRowMessages',
    'MeterRowProps',
    'MeterRowVariant',
    'Portal',
    'PortalProps',
    'Pressable',
    'PressableProps',
    'PressableRadius',
    'Prose',
    'ProseProps',
    'ProseSize',
    'ProseTone',
    'RadioGroup',
    'RadioGroupOption',
    'RadioGroupOrientation',
    'RadioGroupProps',
    'radioGroupVariants',
    'Skeleton',
    'SkeletonProps',
    'SkeletonSize',
    'SkeletonVariant',
    'Slot',
    'SlotProps',
    'Slottable',
    'Spinner',
    'SpinnerProps',
    'SpinnerSize',
    'Stack',
    'StackProps',
    'StatusDot',
    'StatusDotProps',
    'StatusDotState',
    'statusDotVariants',
    'StepMeter',
    'StepMeterProps',
    'Stat',
    'StatProps',
    'statVariants',
    'Cluster',
    'ClusterProps',
    'CommunityCard',
    'CommunityCardAction',
    'CommunityCardActionProps',
    'CommunityCardLevel',
    'CommunityCardMark',
    'CommunityCardMarkImage',
    'CommunityCardMarkImageProps',
    'CommunityCardMarkProps',
    'CommunityCardProps',
    'LayoutAlignItems',
    'LayoutGap',
    'LayoutJustifyContent',
    'Surface',
    'SurfaceElevation',
    'SurfacePadding',
    'SurfaceProps',
    'SurfaceRadius',
    'SurfaceTone',
    'surfaceVariants',
    'Switch',
    'SwitchProps',
    'SwitchSize',
    'Tooltip',
    'TooltipProps',
    'tooltipVariants',
    'VisuallyHidden',
    'VisuallyHiddenProps',
    'labelVariants'
  ]) {
    assert.ok(names.has(name), `Missing public declaration export ${name}`);
  }
  const { createElement } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const buttonGroupHtml = renderToString(
    createElement(exported.ButtonGroup, {
      variant: 'attached',
      label: 'Save options',
      className: 'ms-auto',
      children: [
        createElement(exported.Button, { key: 'save' }, 'Save'),
        createElement(exported.IconButton, {
          key: 'options',
          label: 'More save options',
          size: 'lg',
          icon: createElement(exported.Icon, { name: 'chevron-down' })
        })
      ]
    })
  );
  assert.match(buttonGroupHtml, /^<div role="group" aria-label="Save options" class="eg-button-group /);
  assert.match(buttonGroupHtml, /\*:not-first:rounded-s-sm/);
  assert.match(buttonGroupHtml, /ms-auto/);
  assert.match(buttonGroupHtml, /More save options/);
  assert.equal((buttonGroupHtml.match(/<button /g) ?? []).length, 2);
  assert.doesNotMatch(buttonGroupHtml, /aria-haspopup|aria-expanded|eg-btn--join|eg-btn-split/);
  const dropzoneHtml = renderToString(
    createElement(exported.Dropzone, { onFiles: () => undefined, accept: 'image/*', multiple: true })
  );
  assert.match(dropzoneHtml, /^<button[^>]*type="button"[^>]*data-state="idle"/);
  assert.match(
    dropzoneHtml,
    /Drag, paste or upload<\/span><\/button><input type="file" hidden="" tabindex="-1" accept="image\/\*" multiple=""\/>$/
  );
  assert.match(dropzoneHtml, /aria-hidden="true"/);
  assert.doesNotMatch(dropzoneHtml, /name=|required=|onFiles=|aria-live=|is-over/);
  const attachmentFieldHtml = renderToString(
    createElement(
      exported.AttachmentField,
      { label: 'Attachments' },
      createElement('textarea', { 'aria-label': 'Notes' })
    )
  );
  assert.match(attachmentFieldHtml, /^<div class="[^"]*\beg-attachment-field\b/);
  assert.match(attachmentFieldHtml, /<textarea aria-label="Notes"><\/textarea>/);
  assert.match(attachmentFieldHtml, /role="status"[^>]*aria-live="polite"/);
  assert.equal((attachmentFieldHtml.match(/aria-live=/g) ?? []).length, 1, 'Only the status region is live');
  assert.doesNotMatch(attachmentFieldHtml, /<ul|<img|role="alert"/);
  // Countdown SSR is the deterministic initializing placeholder: no digits, clock or live region (D3/D8).
  const countdownHtml = renderToString(
    createElement(exported.Countdown, {
      deadline: Date.UTC(2030, 0, 2, 1, 1, 1),
      deadlineText: 'Jan 2, 2030, 01:01:01 UTC',
      id: 'launch',
      tone: 'canvas'
    })
  );
  assert.match(countdownHtml, /^<div id="launch" role="timer" aria-labelledby="[^"]+" aria-live="off"/);
  assert.match(countdownHtml, /data-state="initializing"/);
  assert.match(countdownHtml, /class="eg-countdown min-w-0 text-fg-default"/);
  assert.match(countdownHtml, /<time id="[^"]+" dateTime="2030-01-02T01:01:01.000Z"/i);
  assert.match(countdownHtml, />Calculating time remaining<\/p><\/div>$/);
  assert.doesNotMatch(countdownHtml, /eg-countdown__row|eg-countdown--|aria-hidden|role="status"/);
  const invalidCountdownHtml = renderToString(
    createElement(exported.Countdown, { deadline: Number.NaN, deadlineText: 'Unknown' })
  );
  assert.match(invalidCountdownHtml, /data-state="unavailable"/);
  assert.match(invalidCountdownHtml, />Time unavailable<\/p><\/div>$/);
  assert.doesNotMatch(invalidCountdownHtml, /<time/);
  const launch = { deadline: 0, deadlineText: 'Jan 1, 1970 UTC' };
  assert.equal(
    renderToString(createElement(exported.Countdown, { ...launch, actions: null })),
    renderToString(createElement(exported.Countdown, launch))
  );
  const footerHtml = renderToString(
    createElement(exported.Countdown, {
      ...launch,
      id: 'with-action',
      actions: createElement(exported.Link, { href: '#event', arrow: false }, 'Event details')
    })
  );
  assert.match(
    footerHtml,
    /^<div id="with-action" data-state="initializing" class="eg-countdown [^"]*"><div role="timer"/
  );
  assert.match(footerHtml, /Calculating time remaining<\/p><\/div><div[^>]*><a[^>]*>Event details<\/a><time\b/);
  assert.equal((footerHtml.match(/<time\b/g) ?? []).length, 1);
  assert.match(footerHtml, /dateTime="1970-01-01T00:00:00.000Z"[^>]*>Jan 1, 1970 UTC<\/time>/i);
  assert.doesNotMatch(footerHtml, /\bactions=|<footer\b/);
  const statHtml = renderToString(
    createElement(exported.Stat, { label: 'Subs', value: 4, delta: '+1 10 s ago', highlighted: true, id: 'subs' })
  );
  const statLabelId = statHtml.match(/<span id="([^"]+)" class="eg-stat-label /)?.[1];
  assert.ok(statLabelId, 'Stat label carries a generated id');
  assert.match(
    statHtml,
    new RegExp(
      `^<div id="subs" role="group" aria-labelledby="${statLabelId.replace(/[^\w]/g, '\\$&')}" data-state="highlighted" class="eg-stat `
    )
  );
  assert.match(
    statHtml,
    />Subs<\/span><span class="eg-stat-value [^"]*text-display-stat[^"]*">4<\/span><span class="eg-stat-delta [^"]*">\+1 10 s ago<\/span><\/div>$/
  );
  const noDataHtml = renderToString(createElement(exported.Stat, { label: 'Superchats', value: null, size: 'sm' }));
  assert.match(
    noDataHtml,
    /<span data-state="unavailable" class="eg-stat-value [^"]*text-display-stat-sm[^"]*"><span aria-hidden="true">—<\/span><span class="sr-only">No data<\/span><\/span><\/div>$/
  );
  assert.doesNotMatch(noDataHtml, /data-state="highlighted"|eg-stat-delta|aria-live|>0</);
  const chipGroupOptions = [
    { value: 'react', label: 'React' },
    { value: 'css', label: 'CSS' }
  ];
  for (const type of ['single', 'multiple']) {
    const html = renderToString(
      createElement(exported.ChipGroup, {
        type,
        label: 'Topics',
        options: chipGroupOptions,
        defaultValue: type === 'single' ? 'react' : ['react']
      })
    );
    assert.match(html, /role="group"/);
    assert.match(html, /aria-label="Topics"/);
    assert.match(html, /class="eg-chip-group flex flex-wrap items-center gap-2"/);
    assert.match(html, type === 'single' ? /role="radio" aria-checked="true"/ : /aria-pressed="true"/);
    assert.doesNotMatch(html, /<input|is-active|eg-surface/);
  }
  const toggleChipHtml = renderToString(createElement(exported.Chip, { children: 'Design' }));
  assert.match(toggleChipHtml, /^<button type="button" aria-pressed="false" data-state="off" class="eg-chip /);
  assert.match(toggleChipHtml, />Design<\/button>$/);
  const staticChipHtml = renderToString(createElement(exported.Chip, { mode: 'static', children: 'Open Source' }));
  assert.match(staticChipHtml, /^<span class="eg-chip /);
  assert.doesNotMatch(staticChipHtml, /role=|tabindex|aria-pressed|data-state|<button/);
  assert.match(staticChipHtml, />Open Source<\/span>$/);
  const linkChipHtml = renderToString(
    createElement(exported.Chip, { mode: 'link', href: '#topics', external: true, children: 'Topics' })
  );
  assert.match(linkChipHtml, /<a href="#topics" target="_blank" rel="noopener noreferrer" class="eg-chip /);
  assert.match(linkChipHtml, /Topics(?:<!-- -->)? <span[^>]*>\(opens in a new tab\)<\/span><\/a>$/);
  assert.doesNotMatch(linkChipHtml, /aria-pressed|data-state/);
  const sameTabLinkChipHtml = renderToString(
    createElement(exported.Chip, { mode: 'link', href: '#topics', children: 'Topics' })
  );
  assert.doesNotMatch(sameTabLinkChipHtml, /target=|rel=|\(opens in a new tab\)/);
  assert.doesNotMatch(sameTabLinkChipHtml, /aria-current=/, 'A link chip is not current unless the consumer says so');
  // v0.3 (#576): the consumer's aria-current reaches the anchor and the current-state utilities ride in the class list.
  for (const value of ['page', 'true']) {
    const currentLinkChipHtml = renderToString(
      createElement(exported.Chip, { mode: 'link', href: '#topics', 'aria-current': value, children: 'Topics' })
    );
    assert.match(currentLinkChipHtml, new RegExp(`^<a [^>]*aria-current="${value}"`));
    assert.match(
      currentLinkChipHtml,
      new RegExp(`class="eg-chip [^"]*aria-\\[current=${value}\\]:border-state-selected`)
    );
    assert.match(
      currentLinkChipHtml,
      new RegExp(`forced-colors:aria-\\[current=${value}\\]:outline-\\[color:Highlight\\]`)
    );
    assert.doesNotMatch(currentLinkChipHtml, /aria-pressed|data-state|role=|style=/);
  }
  assert.doesNotMatch(toggleChipHtml, /aria-\[current/, 'The toggle recipe carries no current-state utility');
  assert.doesNotMatch(staticChipHtml, /aria-\[current/, 'The static recipe carries no current-state utility');
  assert.equal(typeof exported.Notice, 'function', 'Notice has no public ref API');
  const sharedNotice = exported.noticeVariants({ tone: 'danger', size: 'sm' });
  assert.ok(sharedNotice.split(' ').includes('eg-surface'), 'A1 permits inherited Surface identity');
  assert.doesNotMatch(sharedNotice, /eg-notice|eg-toast|aria-|role=/);
  const noticeHtml = renderToString(
    createElement(exported.Notice, {
      summary: 'Sign in required.',
      tone: 'danger',
      id: 'connection',
      children: 'Reconnect to continue.'
    })
  );
  assert.match(noticeHtml, /role="alert"/);
  assert.match(noticeHtml, /data-tone="danger"/);
  assert.match(noticeHtml, /class="eg-notice eg-surface /);
  assert.match(noticeHtml, /<strong>Sign in required\.<\/strong> (?:<!-- -->)?Reconnect to continue\./);
  assert.match(noticeHtml, /aria-hidden="true"><svg/);
  assert.doesNotMatch(noticeHtml, /aria-live=|tabindex=|eg-notice__actions/);
  const searchHtml = renderToString(createElement(exported.SearchTrigger, { shortcut: 'Ctrl K' }));
  assert.match(searchHtml, /^<button[^>]*type="button"[^>]*aria-label="Search…"[^>]*class="eg-surface[^"]*eg-search/);
  assert.match(searchHtml, /<svg class="eg-icon[^"]*size-4[^"]*"[^>]*aria-hidden="true"/);
  assert.match(
    searchHtml,
    /<span class="whitespace-nowrap">Search…<\/span><span class="ms-auto" aria-hidden="true"><kbd class="eg-kbd[^"]*">Ctrl K<\/kbd><\/span><\/button>$/
  );
  assert.doesNotMatch(
    searchHtml,
    /aria-haspopup|aria-expanded|aria-controls|aria-keyshortcuts|data-state|eg-search--|eg-search__/
  );
  const compactHtml = renderToString(createElement(exported.SearchTrigger, { compact: true, shortcut: 'Ctrl K' }));
  assert.match(compactHtml, /aria-label="Search…"/);
  assert.doesNotMatch(compactHtml, /<span|<kbd|min-w-48/);
  assert.equal(typeof exported.PullQuote, 'function', 'PullQuote must be a plain function with no public ref API');
  const pullQuoteHtml = renderToString(
    createElement(exported.PullQuote, {
      text: 'Build ',
      accent: 'carefully.',
      source: 'Field notes',
      cite: 'https://example.com/notes',
      id: 'quote'
    })
  );
  assert.match(
    pullQuoteHtml,
    /^<figure id="quote" class="eg-quote [^"]*max-w-quote-pull[^"]*"><blockquote cite="https:\/\/example\.com\/notes" class="eg-quote__text [^"]*text-quote-pull[^"]*"><p class="[^"]*">Build <span class="eg-quote__accent [^"]*inline[^"]*">carefully\.<\/span><\/p><\/blockquote><figcaption class="eg-quote__source [^"]*">Field notes<\/figcaption><\/figure>$/
  );
  assert.doesNotMatch(pullQuoteHtml, /role=|<h[1-6]|<cite|<a |aria-live=|eg-quote--display/);
  assert.equal(renderToString(createElement(exported.PullQuote, { text: '  ', source: 'Orphan' })), '');
  assert.equal(renderToString(createElement(exported.Portal, { children: 'Server layer' })), '');
  assert.equal(typeof exported.labelVariants, 'function', 'Label composition recipe must stay a public export');
  const labelHtml = renderToString(
    createElement(exported.Label, { children: 'Email address', htmlFor: 'email', id: 'email-label' })
  );
  for (const text of ['<label', 'for="email"', 'id="email-label"', 'eg-label', 'text-label-default', 'Email address']) {
    assert.ok(labelHtml.includes(text), `Label SSR must render ${text}`);
  }
  const choiceHtml = renderToString(
    createElement(exported.Label, { children: 'Choose plan', htmlFor: 'plan', variant: 'choice' })
  );
  for (const text of ['text-fg-secondary', 'font-[var(--text-body-default--font-weight)]']) {
    assert.ok(choiceHtml.includes(text), `Label choice SSR must render ${text}`);
  }
  assert.doesNotMatch(labelHtml + choiceHtml, /asChild|aria-live=|<button|<input|tabindex=/);
  const html = renderToString(createElement(exported.Gauge, { label: 'Capacity', value: 42.5 }));
  for (const text of [
    'eg-gauge',
    'role="meter"',
    'aria-label="Capacity"',
    'aria-valuenow="42.5"',
    'aria-valuetext="42.5 / 100"'
  ]) {
    assert.ok(html.includes(text), `Gauge SSR must render ${text}`);
  }
  const invalid = renderToString(createElement(exported.Gauge, { label: 'Capacity', value: NaN }));
  assert.match(invalid, /Data unavailable/);
  assert.doesNotMatch(invalid, /role="meter"|aria-value(?:now|min|max|text)=|eg-gauge-arc/);
  assert.doesNotMatch(html + invalid, /aria-live=|<button|<input|tabindex=/);
  // AspectRatio reserves geometry with the Radix padding-bottom trick and no extra semantics.
  const wide = renderToString(createElement(exported.AspectRatio, { 'aria-label': 'Media', ratio: 16 / 9 }, 'Media'));
  assert.ok(
    wide.includes('eg-aspect-ratio') && wide.includes('min-w-0'),
    'AspectRatio must carry its marker and CVA base'
  );
  assert.ok(wide.includes('padding-bottom:56.25%'), 'AspectRatio 16/9 must derive its padding-bottom geometry');
  // Stack and Cluster resolve token gaps as static CVA utilities without inline appearance.
  const stacked = renderToString(createElement(exported.Stack, { 'aria-label': 'Sections', gap: 6 }, 'Sections'));
  assert.ok(
    stacked.includes('eg-stack') && stacked.includes('flex-col') && stacked.includes('gap-6'),
    'Stack must carry its marker and default column classes'
  );
  const clustered = renderToString(createElement(exported.Cluster, { 'aria-label': 'Actions', gap: 0 }, 'Actions'));
  assert.ok(
    clustered.includes('eg-cluster') && clustered.includes('flex-wrap') && clustered.includes('gap-0'),
    'Cluster must carry its marker and wrapping row classes'
  );
  assert.doesNotMatch(stacked + clustered, /aria-live=|tabindex=|role=/);
  // Text defaults to a paragraph eyebrow; Heading to a native h2 section title with its level independent of size.
  const eyebrow = renderToString(createElement(exported.Text, null, 'Weekly stream'));
  assert.match(eyebrow, /^<p class="[^"]*eg-text[^"]*text-label-eyebrow[^"]*">Weekly stream<\/p>$/);
  const heading = renderToString(createElement(exported.Heading, { accent: 'ideas' }, 'Big '));
  assert.match(
    heading,
    /^<h2 class="[^"]*eg-heading[^"]*text-title-section[^"]*">Big <span class="[^"]*eg-heading__accent[^"]*">ideas<\/span><\/h2>$/
  );
  const hero = renderToString(
    createElement(exported.Heading, { level: 4, variant: 'hero', accent: '.', accentBreak: false }, 'Talk')
  );
  assert.ok(
    hero.startsWith('<h4') && hero.includes('text-title-hero') && hero.includes('Talk<span'),
    'Level must not resize; no space is injected'
  );
  assert.ok(
    hero.includes('[text-shadow:var(--text-shadow-title-hero)]') && hero.includes('inline'),
    'Canvas hero accent glows inline'
  );
  const body = renderToString(
    createElement(
      exported.Text,
      { variant: 'body-large', foreground: 'warning', lang: 'en' },
      'Read ',
      createElement('strong', null, 'important'),
      ' copy.'
    )
  );
  assert.match(body, /^<p\b/);
  assert.match(body, /text-body-large/);
  assert.match(body, /text-status-warning/);
  assert.match(body, /Read <strong>important<\/strong> copy\./);
  assert.doesNotMatch(body, /foreground=|aria-live=|tabindex=|role=/);
  const bodySlot = renderToString(
    createElement(
      exported.Text,
      { variant: 'lede', asChild: true, foreground: 'on-flood', lang: 'en' },
      createElement('span', null, 'Before ', createElement('strong', null, 'important'), ' after')
    )
  );
  assert.match(bodySlot, /^<span\b/);
  assert.match(bodySlot, /text-body-muted/);
  assert.match(bodySlot, /text-fg-on-flood/);
  assert.match(bodySlot, /Before <strong>important<\/strong> after/);
  assert.doesNotMatch(bodySlot, /foreground=|aria-live=|tabindex=|role=/);
  assert.doesNotMatch(eyebrow + heading + hero, /aria-live=|tabindex=|role=|aria-level=/);
  // Surface resolves its Material recipe as static CVA utilities on a passive div or slotted child.
  const surface = renderToString(createElement(exported.Surface, null, 'Card'));
  for (const text of [
    '<div class="eg-surface',
    'bg-surface-1',
    'bg-[image:var(--gradient-sheen)]',
    'p-6',
    'rounded-xl'
  ]) {
    assert.ok(surface.includes(text), `Surface SSR must render ${text}`);
  }
  const overlay = renderToString(createElement(exported.Surface, { tone: 'overlay' }, 'Glass'));
  assert.ok(overlay.includes('bg-surface-overlay') && overlay.includes('not-supports-[backdrop-filter]:bg-surface-2'));
  const slotted = renderToString(
    createElement(exported.Surface, { asChild: true, tone: 'well' }, createElement('section', { 'aria-label': 'Well' }))
  );
  assert.match(slotted, /^<section aria-label="Well" class="eg-surface [^"]*shadow-\[var\(--shadow-well\)\]/);
  assert.doesNotMatch(surface + overlay + slotted, /aria-live=|tabindex=|role=|style=/);
  assert.ok(
    wide.includes('data-radix-aspect-ratio-wrapper'),
    'AspectRatio must render the inner generic div inside the Radix frame'
  );
  assert.ok(wide.includes('Media'), 'AspectRatio must render its children');
  assert.doesNotMatch(wide, /aria-live=|<button|<input|tabindex=|role=/);
  for (const ratio of [0, -1, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
    const fallback = renderToString(createElement(exported.AspectRatio, { ratio }, 'Fallback'));
    assert.ok(fallback.includes('padding-bottom:100%'), `Invalid ratio ${ratio} must fall back to a square`);
  }
  // Spinner: labelled status region or decorative hidden arc, Icon-scale presets, no ref or state.
  const status = renderToString(createElement(exported.Spinner, { label: 'Loading results', id: 'loading' }));
  assert.match(
    status,
    /^<span id="loading" role="status" class="eg-spinner inline-flex shrink-0 size-\(--icon-size\)">/
  );
  assert.match(
    status,
    /<svg class="[^"]*animate-spin motion-reduce:animate-none" aria-hidden="true" focusable="false"/
  );
  assert.match(status, /<span style="[^"]*clip:rect\(0, 0, 0, 0\)[^"]*">Loading results<\/span><\/span>$/);
  assert.doesNotMatch(status, /aria-hidden="true" class="eg-spinner|aria-live=|tabindex=|data-state/);
  for (const label of [undefined, '', '  ']) {
    const decorative = renderToString(createElement(exported.Spinner, { label }));
    assert.match(decorative, /^<span aria-hidden="true" class="eg-spinner /, 'Unlabelled spinners are decorative');
    assert.doesNotMatch(decorative, /role=|clip:rect/, 'Decorative spinners have no status or hidden text');
  }
  for (const [size, utility] of [
    ['sm', 'size-4'],
    ['md', 'size-(--icon-size)'],
    ['lg', 'size-7']
  ]) {
    const sized = renderToString(createElement(exported.Spinner, { size }));
    assert.ok(sized.includes(`class="eg-spinner inline-flex shrink-0 ${utility}"`), `Spinner ${size} preset`);
  }
  // Logo: named span image or named native link around hidden inline V4 artwork (#62).
  const logo = renderToString(createElement(exported.Logo, { id: 'brand' }));
  assert.match(
    logo,
    /^<span id="brand" role="img" aria-label="egdev" class="eg-logo inline-block shrink-0 leading-none rounded-sm h-10">/
  );
  assert.match(logo, /<svg class="block h-full w-auto" aria-hidden="true" focusable="false" viewBox="0 0 653 258">/);
  assert.equal((logo.match(/<path /g) ?? []).length, 8, 'The wordmark ships its eight V4 paths');
  assert.equal((logo.match(/class="fill-primitive-white"/g) ?? []).length, 1, 'One white name path');
  assert.doesNotMatch(logo, /href=|tabindex=|<title|fill="|style=/);
  const mark = renderToString(createElement(exported.Logo, { variant: 'mark' }));
  assert.match(mark, /viewBox="0 0 638\.45 612\.37"/);
  assert.equal((mark.match(/<polygon /g) ?? []).length, 7, 'The isotype ships its seven V4 polygons');
  assert.equal((mark.match(/class="fill-\(--logo-red\)"/g) ?? []).length, 5);
  assert.equal((mark.match(/class="fill-\(--logo-red-shade\)"/g) ?? []).length, 2);
  const home = renderToString(createElement(exported.Logo, { href: '/', label: 'egdev, home', rel: 'home' }));
  assert.match(
    home,
    /^<a rel="home" href="\/" aria-label="egdev, home" class="eg-logo [^"]*focus-visible:outline-none focus-visible:shadow-focus forced-colors:focus-visible:outline-solid forced-colors:focus-visible:outline-\(length:--focus-width\) forced-colors:focus-visible:outline-offset-\(--focus-offset\) forced-colors:focus-visible:outline-\[color:Highlight\]">/
  );
  assert.doesNotMatch(home, /role=/, 'The link keeps its native role');
  for (const [size, utility] of [
    ['sm', 'h-9'],
    ['md', 'h-10'],
    ['lg', 'h-11']
  ]) {
    const sized = renderToString(createElement(exported.Logo, { size }));
    assert.ok(sized.includes(`rounded-sm ${utility}"`), `Logo ${size} preset`);
  }
  // StatusDot: always decorative, empty, data-state per state; ring vs glow geometry and the live pulse.
  const pulse = 'motion-safe:animate-[eg-status-dot-pulse_2.4s_var(--ease-out)_infinite]';
  assert.equal(
    renderToString(createElement(exported.StatusDot)),
    '<span aria-hidden="true" data-state="stopped" class="eg-status-dot inline-block shrink-0 rounded-full size-2 ring-2 ring-bg-surface bg-primitive-neutral-600"></span>'
  );
  for (const [state, fill] of [
    ['running', 'bg-status-success'],
    ['idle', 'bg-status-info'],
    ['warning', 'bg-status-warning'],
    ['error', 'bg-status-danger'],
    ['stopped', 'bg-primitive-neutral-600']
  ]) {
    const dot = renderToString(createElement(exported.StatusDot, { state, pulse: true }));
    assert.ok(dot.includes(`data-state="${state}"`), `StatusDot ${state} state`);
    assert.ok(dot.includes(`size-2 ring-2 ring-bg-surface ${fill}`), `StatusDot ${state} ringed fill`);
    assert.doesNotMatch(dot, /shadow-glow-hot|animate/, `StatusDot ${state} never glows or pulses`);
  }
  for (const [state, fill] of [
    ['live', 'bg-fg-brand-default'],
    ['standby', 'bg-primitive-white']
  ]) {
    const dot = renderToString(createElement(exported.StatusDot, { state }));
    assert.ok(dot.includes(`size-2.5 shadow-glow-hot ${fill} ${pulse}`), `StatusDot ${state} glows and pulses`);
    assert.doesNotMatch(dot, /ring-/, `StatusDot ${state} has no ring`);
    const still = renderToString(createElement(exported.StatusDot, { state, pulse: false }));
    assert.ok(still.includes(`shadow-glow-hot ${fill}"`), `StatusDot ${state} pulse:false keeps the glow`);
    assert.doesNotMatch(still, /animate/, `StatusDot ${state} pulse:false is static`);
  }
  const placed = renderToString(
    createElement(exported.StatusDot, { state: 'error', id: 'rail-dot', title: 'Error', className: 'absolute top-1' })
  );
  assert.match(
    placed,
    /^<span id="rail-dot" title="Error" aria-hidden="true" data-state="error" class="eg-status-dot /
  );
  assert.ok(placed.endsWith('bg-status-danger absolute top-1"></span>'), 'Consumer layout classes merge last');
  assert.doesNotMatch(placed, /role=|aria-label|tabindex|\spulse=|\sstate=/);
  // Kbd: one native kbd per key; a label hides the glyph and adds hidden spoken text (D2).
  const plainKey = renderToString(createElement(exported.Kbd, { children: 'Esc', id: 'escape-key' }));
  assert.equal(
    plainKey,
    '<kbd id="escape-key" class="eg-kbd inline-block whitespace-nowrap rounded-sm border border-border-subtle px-1.5 py-0.5 font-sans text-label-default text-fg-secondary">Esc</kbd>'
  );
  assert.equal(
    renderToString(createElement(exported.Kbd, { children: 'Ctrl', label: '' })).includes('aria-hidden'),
    false
  );
  const symbolKey = renderToString(createElement(exported.Kbd, { children: '⌘K', label: 'Command K' }));
  assert.match(
    symbolKey,
    /^<kbd class="eg-kbd [^"]*"><span aria-hidden="true">⌘K<\/span><span style="[^"]*clip:rect\(0, 0, 0, 0\)[^"]*">Command K<\/span><\/kbd>$/
  );
  assert.doesNotMatch(symbolKey, /role=|aria-label=|tabindex=|data-state/);
  // RadioGroup: a named Radix radiogroup with one row per option (AC-01). Without a DOM, Radix cannot
  // detect a form ancestor during SSR, so each radio is followed by its hidden radio input (AC-07).
  const radioGroup = renderToString(
    createElement(exported.RadioGroup, {
      label: 'Visibility',
      id: 'visibility',
      name: 'visibility',
      defaultValue: 'public',
      options: [
        { value: 'public', label: 'Public' },
        { value: 'private', label: 'Private', disabled: true }
      ]
    })
  );
  assert.match(radioGroup, /^<div role="radiogroup" aria-required="false" aria-orientation="vertical"[^>]*>/);
  assert.match(radioGroup, /id="visibility"/);
  assert.match(radioGroup, /aria-label="Visibility"/);
  assert.match(radioGroup, /class="eg-radio-group group flex flex-col gap-1"/);
  assert.equal(radioGroup.match(/<button type="button" role="radio"/g)?.length, 2, 'One radio per option');
  assert.equal(radioGroup.match(/<input type="radio" aria-hidden="true"[^>]*name="visibility"/g)?.length, 2);
  assert.match(
    radioGroup,
    /aria-checked="true" data-state="checked" value="public" id="([^"]+)"[^>]*><span data-state="checked" class="size-2 rounded-full bg-on-selected"><\/span><\/button><input [^>]*checked="" value="public"\/><label for="\1" class="cursor-pointer">Public<\/label>/
  );
  assert.match(
    radioGroup,
    /aria-checked="false" data-state="unchecked" data-disabled="" disabled="" value="private" id="([^"]+)"[^>]*><\/button><input [^>]*disabled=""[^>]*value="private"\/><label for="\1" class="cursor-pointer">Private<\/label>/
  );
  const horizontalGroup = renderToString(
    createElement(exported.RadioGroup, {
      label: 'Format',
      orientation: 'horizontal',
      required: true,
      disabled: true,
      options: [{ value: 'video', label: 'Video' }]
    })
  );
  assert.match(horizontalGroup, /aria-required="true" aria-orientation="horizontal" data-disabled=""/);
  assert.match(horizontalGroup, /class="eg-radio-group group flex flex-wrap gap-x-6 gap-y-1"/);
  // Switch: one Radix switch button with its thumb (AC-01). Without a DOM, Radix cannot detect a form
  // ancestor during SSR, so it always emits its hidden bubble input after the button (AC-08).
  const offSwitch = renderToString(createElement(exported.Switch, { 'aria-label': 'Stream alerts', id: 'alerts' }));
  assert.match(offSwitch, /^<button type="button" role="switch" aria-checked="false"[^>]*>/);
  assert.match(offSwitch, /data-state="unchecked"/);
  assert.match(offSwitch, /value="on"/);
  assert.match(offSwitch, /id="alerts"/);
  assert.match(offSwitch, /aria-label="Stream alerts"/);
  assert.match(offSwitch, /class="eg-switch /);
  const offThumb = offSwitch.match(
    /<span data-state="unchecked" class="([^"]*)"><\/span><\/button><input type="checkbox" aria-hidden="true" tabindex="-1" [^>]*value="on"\/>$/
  );
  assert.ok(offThumb);
  for (const token of ['absolute', 'top-0.5', 'start-0.5', 'size-3.5']) {
    assert.ok(offThumb[1].split(' ').includes(token));
  }
  assert.doesNotMatch(offSwitch, /disabled=""|data-disabled|checked=""/);
  const onSwitch = renderToString(
    createElement(exported.Switch, { 'aria-label': 'Overlay', defaultChecked: true, disabled: true })
  );
  assert.match(onSwitch, /aria-checked="true"/);
  assert.match(onSwitch, /disabled=""/);
  assert.match(onSwitch, /data-disabled=""/);
  assert.equal(onSwitch.match(/data-state="checked"/g)?.length, 2, 'Root and thumb expose the checked state');
  for (const [size, width, height, knob, travel] of switchGeometry) {
    const html = renderToString(createElement(exported.Switch, { 'aria-label': 'Alerts', size, defaultChecked: true }));
    const [track, thumb] = [...html.matchAll(/class="([^"]+)"/g)].map((match) => match[1].split(' '));
    const checked = `data-[state=checked]:`;
    assert.ok(track.includes(`w-${width}`) && track.includes(`h-${height}`), `Switch ${size} track`);
    assert.ok(thumb.includes(`size-${knob}.5`) && thumb.includes('start-0.5'), `Switch ${size} thumb`);
    assert.ok(thumb.includes(`${checked}translate-x-${travel}`));
    assert.ok(thumb.includes(`rtl:${checked}-translate-x-${travel}`));
    assert.doesNotMatch(html, /\ssize=/);
  }
  const formSwitch = renderToString(
    createElement('form', null, createElement(exported.Switch, { 'aria-label': 'Alerts', name: 'alerts' }))
  );
  assert.match(
    formSwitch,
    /<input type="checkbox" aria-hidden="true"[^>]*name="alerts"/,
    'Form switches add Radix bubble input'
  );
  // Tooltip: closed on the server; only the consumer trigger renders, with Radix's closed state (D2, D7).
  const tooltipHtml = renderToString(
    createElement(exported.Tooltip, {
      content: 'Search the catalogue',
      children: createElement('button', { type: 'button', 'aria-label': 'Search' }, '⌕')
    })
  );
  assert.equal(tooltipHtml, '<button type="button" aria-label="Search" data-state="closed">⌕</button>');
  assert.doesNotMatch(tooltipHtml, /role="tooltip"|eg-tooltip|aria-describedby|Search the catalogue/);
  // ProgressBar: Radix progressbar in percent, decorative without a label (D4), fill driven by one custom property (D8).
  const announced = renderToString(
    createElement(exported.ProgressBar, { label: 'Upload progress', value: 45, id: 'upload-progress' })
  );
  for (const text of [
    'role="progressbar"',
    'aria-valuemin="0"',
    'aria-valuemax="100"',
    'aria-valuenow="45"',
    'aria-valuetext="45%"',
    'aria-label="Upload progress"',
    'data-state="loading"',
    'id="upload-progress"',
    'style="--eg-progress-value:0.45"'
  ]) {
    assert.ok(announced.includes(text), `ProgressBar SSR must render ${text}`);
  }
  assert.match(
    announced,
    /^<div [^>]*class="eg-progress [^"]*"[^>]*><div [^>]*class="eg-progress-fill [^"]*"[^>]*><\/div><\/div>$/
  );
  assert.doesNotMatch(announced, /aria-hidden|tabindex=/);
  const decorative = renderToString(createElement(exported.ProgressBar, { value: 140 }));
  assert.ok(decorative.includes('aria-hidden="true"') && decorative.includes('data-state="complete"'));
  assert.ok(decorative.includes('aria-valuenow="100"') && decorative.includes('style="--eg-progress-value:1"'));
  const unknown = renderToString(createElement(exported.ProgressBar, { label: 'Sync', value: Number.NaN }));
  assert.ok(unknown.includes('data-state="indeterminate"') && unknown.includes('style="--eg-progress-value:0"'));
  assert.doesNotMatch(unknown, /aria-valuenow|aria-valuetext/);
  assert.match(
    renderToString(createElement(exported.ProgressBar, { label: 'Goal', value: 74, valueText: '37 of 50' })),
    /aria-valuetext="37 of 50"/
  );
  const goalProps = { label: 'Quota', value: 74, size: 'lg' };
  const presetGoal = renderToString(createElement(exported.ProgressBar, goalProps));
  const coloredGoal = renderToString(createElement(exported.ProgressBar, { ...goalProps, color: '#12ABef' }));
  assert.equal(coloredGoal.match(/^<div [^>]+>/)?.[0], presetGoal.match(/^<div [^>]+>/)?.[0]);
  assert.match(coloredGoal, /bg-\[color:var\(--eg-progress-fill\)\]/);
  assert.match(coloredGoal, /style="--eg-progress-value:0\.74;--eg-progress-fill:#12abef"/);
  assert.doesNotMatch(coloredGoal, /\bcolor="|--gradient-progress/);
  assert.equal(renderToString(createElement(exported.ProgressBar, { ...goalProps, color: 'red' })), presetGoal);
  const mutedGoal = { ...goalProps, variant: 'muted' };
  const presetMuted = renderToString(createElement(exported.ProgressBar, mutedGoal));
  assert.equal(renderToString(createElement(exported.ProgressBar, { ...mutedGoal, color: '#12ABef' })), presetMuted);
  assert.equal(
    exported.progressBarVariants({ size: 'sm', edge: true }),
    'eg-progress block overflow-hidden h-0.5 absolute inset-x-0 bottom-0 w-auto rounded-none bg-bg-glass pointer-events-none'
  );
  // Textarea: one native textarea root with the public marker first and layout classes last (D9).
  const textareaHtml = renderToString(
    createElement(exported.Textarea, {
      'aria-label': 'Notes',
      'aria-invalid': true,
      rows: 3,
      maxLength: 1250,
      defaultValue: 'Draft',
      className: 'mt-2 mt-4'
    })
  );
  assert.match(textareaHtml, /^<textarea [^>]*class="eg-textarea [^"]* mt-4"[^>]*>Draft<\/textarea>$/);
  for (const text of ['aria-label="Notes"', 'aria-invalid="true"', 'rows="3"', 'maxLength="1250"']) {
    assert.ok(textareaHtml.includes(text), `Textarea SSR must forward ${text}`);
  }
  assert.doesNotMatch(textareaHtml, / mt-2 |variant=|data-state|role=|tabindex=/);
  for (const [variant, utility] of [
    ['default', 'bg-surface-0'],
    ['code', 'bg-primitive-neutral-950'],
    ['prose', 'bg-surface-1']
  ]) {
    const variantHtml = renderToString(createElement(exported.Textarea, { 'aria-label': variant, variant }));
    assert.ok(variantHtml.includes(utility), `Textarea ${variant} must render ${utility}`);
  }
  // Input: span.eg-input root, native input with forwarded attributes, className on the root only (D3).
  const field = renderToString(
    createElement(exported.Input, {
      'aria-label': 'Title',
      name: 'title',
      placeholder: 'Untitled',
      className: 'w-64'
    })
  );
  assert.match(
    field,
    /^<span class="eg-input relative flex items-center [^"]*w-64"><input [^>]*class="box-border w-full [^"]*"[^>]*\/><\/span>$/
  );
  for (const attribute of ['aria-label="Title"', 'name="title"', 'placeholder="Untitled"', 'type="text"']) {
    assert.ok(field.split('<input')[1].includes(attribute), `Input must forward ${attribute} to the native input`);
  }
  assert.ok(!field.split('<input')[0].includes('w-full'), 'Consumer width replaces the root full width');
  for (const utility of [
    'min-h-11',
    'px-3',
    'py-2',
    'text-body-default',
    'bg-control-well',
    'shadow-[var(--shadow-well)]'
  ]) {
    assert.ok(field.includes(utility), `Input md/default must render ${utility}`);
  }
  assert.doesNotMatch(field, /aria-hidden|data-state|role=|\ssize=/);
  const search = renderToString(
    createElement(exported.Input, {
      'aria-label': 'Search',
      type: 'search',
      size: 'sm',
      variant: 'code',
      icon: createElement('svg', { viewBox: '0 0 16 16' })
    })
  );
  assert.match(search, /^<span class="eg-input [^"]*"><span aria-hidden="true" class="[^"]*absolute left-3[^"]*"><svg/);
  assert.match(search, /type="search"/);
  for (const utility of ['min-h-9', 'pl-9', 'font-mono', 'text-code', 'bg-primitive-neutral-950']) {
    assert.ok(search.includes(utility), `Input sm/code/icon must render ${utility}`);
  }
  for (const utility of ['font-sans', 'bg-surface-0', 'text-label-default', 'font-[var(']) {
    assert.ok(!search.includes(` ${utility}`), `Input code must replace ${utility}`);
  }
  const geometry = [
    ['line', 'sm', 'h-3', 'rounded-sm'],
    ['line', 'md', 'h-4', 'rounded-sm'],
    ['line', 'lg', 'h-5', 'rounded-sm'],
    ['block', 'sm', 'h-12', 'rounded-md'],
    ['block', 'md', 'h-20', 'rounded-md'],
    ['block', 'lg', 'h-24', 'rounded-md'],
    ['circle', 'sm', 'size-8', 'rounded-full'],
    ['circle', 'md', 'size-12', 'rounded-full'],
    ['circle', 'lg', 'size-16', 'rounded-full']
  ];
  for (const [variant, size, dimension, radius] of geometry) {
    const shape = renderToString(createElement(exported.Skeleton, { variant, size }));
    assert.match(
      shape,
      /^<span aria-hidden="true" class="eg-skeleton /,
      `Skeleton ${variant}/${size} must keep the stable root class`
    );
    assert.ok(shape.includes(dimension), `Skeleton ${variant}/${size} must render ${dimension}`);
    assert.ok(shape.includes(radius), `Skeleton ${variant}/${size} must render ${radius}`);
    assert.equal(shape.includes('w-full'), variant !== 'circle', `Skeleton ${variant}/${size} width ownership`);
    assert.ok(shape.endsWith('></span>'), `Skeleton ${variant}/${size} must stay an empty span`);
    assert.match(shape, /aria-hidden="true"/);
    assert.match(
      shape,
      /animate-pulse motion-reduce:animate-none/,
      `Skeleton ${variant}/${size} must pulse by default with the reduced-motion opt-out`
    );
    assert.doesNotMatch(shape, /aria-live|aria-busy|role=|tabindex|data-state|transition/);
    assert.doesNotMatch(shape, /\spulse=/, 'The pulse switch must never reach the DOM');
  }
  const skeletonStatic = renderToString(
    createElement(exported.Skeleton, { variant: 'line', size: 'md', pulse: false })
  );
  assert.ok(skeletonStatic.includes('eg-skeleton'), 'pulse:false must keep the stable root class');
  assert.doesNotMatch(skeletonStatic, /animate-/, 'pulse:false must render fully static');
  const skeletonNative = renderToString(
    createElement(exported.Skeleton, {
      id: 'consumer-skeleton',
      title: 'Decorative placeholder',
      className: 'w-3/4 mt-2'
    })
  );
  assert.ok(skeletonNative.includes('id="consumer-skeleton"'), 'Native span id must survive');
  assert.ok(skeletonNative.includes('title="Decorative placeholder"'), 'Native span title must survive');
  assert.ok(
    skeletonNative.includes('w-3/4') && skeletonNative.includes('mt-2'),
    'Supported width override must survive'
  );
  assert.ok(!skeletonNative.includes('w-full'), 'Consumer width must replace the preset full width');
  assert.ok(skeletonNative.endsWith('></span>'), 'Native props must not add content');
});

test('UI VisuallyHidden renders non-visual content without shipped CSS or Tailwind', async () => {
  const exported = await import(artifact('ui', ui.exports['.'].import));
  const { createElement } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const { VisuallyHidden } = exported;
  const note = renderToString(createElement(VisuallyHidden, { id: 'hint', className: 'extra' }, 'Screen reader note'));
  // Radix applies the hiding geometry inline; the class is the stable public marker only.
  assert.match(note, /<span id="hint" class="eg-visually-hidden extra" style="[^"]*position:absolute/);
  assert.match(note, /clip:rect\(0, 0, 0, 0\)/);
  assert.match(note, />Screen reader note<\/span>/);
  const slotted = renderToString(
    createElement(VisuallyHidden, { asChild: true }, createElement('h2', { id: 'slotted' }, 'Hidden heading'))
  );
  assert.match(slotted, /^<h2 id="slotted" class="eg-visually-hidden" style="[^"]*position:absolute/);
  assert.match(slotted, /clip:rect\(0, 0, 0, 0\)[^"]*">Hidden heading<\/h2>$/);
  assert.doesNotMatch(slotted, /<span/, 'asChild must not keep a wrapping span');
  const styles = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  assert.ok(
    !styles.includes('.eg-visually-hidden'),
    'Hiding geometry is inline Radix behavior; shipped CSS must stay untouched'
  );
});

test('UI ships Checkbox static state, focus, geometry and decorative glyph utilities', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const rule = (selector) => cssBlock(css, new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[^{}]*\\{`));
  assert.match(rule(String.raw`.size-4\.5`), /width:\s*calc\(var\(--space-1\)\s*\*\s*4\.5\)/);
  assert.match(rule('.size-3'), /width:\s*var\(--space-3\)/);
  assert.match(rule('.inline-grid'), /display:\s*inline-grid/);
  assert.match(rule('.box-border'), /box-sizing:\s*border-box/);
  assert.match(rule('.border-solid'), /border-style:\s*solid/);
  assert.match(rule('.p-0'), /padding:\s*(?:0|0px|var\(--space-0\))/);
  for (const state of ['checked', 'indeterminate']) {
    const prefix = `.data-\\[state\\=${state}\\]\\:`;
    const fill = rule(`${prefix}bg-\\[image\\:var\\(--gradient-btn-primary\\)\\]`);
    assert.ok(fill.includes(`data-state=\"${state}\"`) || fill.includes(`data-state=${state}`));
    assert.match(fill, /background-image:\s*var\(--gradient-btn-primary\)/);
    assert.match(
      rule(`${prefix}shadow-\\[var\\(--shadow-btn-primary\\)\\]`),
      /--tw-shadow:\s*var\(--shadow-btn-primary\)/
    );
    const focus = rule(`${prefix}focus-visible\\:shadow-\\[var\\(--shadow-focus\\)\\]`);
    assert.match(focus, /:focus-visible/);
    assert.match(focus, /--tw-shadow:\s*var\(--shadow-focus\)/);
  }
  assert.match(rule(String.raw`.disabled\:opacity-45`), /:disabled[\s\S]*opacity:\s*(?:45%|0?\.45)/);
  assert.match(
    rule(String.raw`.aria-invalid\:data-\[state\=unchecked\]\:border-status-danger`),
    /border-color:\s*var\(--color-status-danger/
  );
  for (const [state, child] of [
    ['checked', 'last'],
    ['indeterminate', 'first']
  ]) {
    const glyph = rule(`.data-\\[state\\=${state}\\]\\:\\[\\&\\>svg\\:${child}-child\\]\\:hidden`);
    assert.match(glyph, new RegExp(`svg:${child}-child`));
    assert.match(glyph, /display:\s*none/);
  }
  assert.doesNotMatch(css, /\.eg-checkbox\s*[,{]/, 'Checkbox has no stylesheet or public part selectors');
});

test('UI Checkbox SSR retains binary/mixed semantics, private recipes and form integration', async () => {
  const exported = await import(artifact('ui', ui.exports['.'].import));
  const { createElement } = await import('react');
  const { renderToString } = await import('react-dom/server');
  for (const [checked, aria, state] of [
    [false, 'false', 'unchecked'],
    [true, 'true', 'checked'],
    ['indeterminate', 'mixed', 'indeterminate']
  ]) {
    const html = renderToString(
      createElement(
        'form',
        null,
        createElement(exported.Checkbox, {
          'aria-label': 'Select rows',
          checked,
          name: 'rows',
          value: 'selected',
          required: true
        })
      )
    );
    for (const text of [
      '<button',
      'eg-checkbox',
      'role="checkbox"',
      `aria-checked="${aria}"`,
      `data-state="${state}"`,
      'type="checkbox"',
      'name="rows"',
      'value="selected"',
      'required=""'
    ]) {
      assert.ok(html.includes(text), `Checkbox SSR ${state} must render ${text}`);
    }
    if (checked) {
      assert.match(html, /aria-hidden="true"/);
      assert.equal((html.match(/<svg /g) ?? []).length, 2, 'Radix state utilities select the visible decorative glyph');
    } else {
      assert.doesNotMatch(html, /<svg /);
    }
  }
  for (const name of ['checkboxVariants', 'checkboxIndicatorVariants', 'checkboxIconVariants', 'useCheckbox']) {
    assert.equal(exported[name], undefined, `${name} stays private`);
  }
});

for (const subpath of ['./tokens.css', './theme.css', './native.css']) {
  test(`Tokens ${subpath} export resolves to a nonempty file`, () => {
    artifact('tokens', tokens.exports[subpath]);
  });
}

test('Tokens runtime accent subpath ships its public JavaScript and type declarations', async () => {
  const accentExport = tokens.exports['./accent'];
  assert.ok(accentExport, 'The approved @egdev/tokens/accent subpath must be exported');
  const jsTarget = typeof accentExport === 'string' ? accentExport : accentExport.import;
  const typeTarget =
    typeof accentExport === 'string' ? accentExport.replace(/\.[cm]?js$/, '.d.ts') : accentExport.types;
  const entry = artifact('tokens', jsTarget);
  const declarations = artifact('tokens', typeTarget);
  assert.match(readFileSync(declarations, 'utf8'), /\bcreateAccentTheme\b/);
  const exported = await import(entry);
  assert.equal(typeof exported.createAccentTheme, 'function');
  const red = exported.createAccentTheme(null);
  assert.equal(red.normalizedAccent, '#ff0036');
  assert.equal(red.mode, 'default');
  assert.equal(red.variables['--color-fg-brand-default'], 'var(--color-primitive-red-neon)');
  assert.equal(Object.hasOwn(await import(artifact('ui', ui.exports['.'].import)), 'createAccentTheme'), false);
});

test('Tokens ships a compiled native artifact under dist without @theme', () => {
  assert.equal(tokens.exports['./tokens.css'], './dist/tokens.css', 'native import must be the compiled artifact');
  const entry = artifact('tokens', tokens.exports['./tokens.css']);
  const css = readFileSync(entry, 'utf8');
  assert.doesNotMatch(css, /@theme/, 'compiled artifact must not keep the @theme at-rule');
  const navigation = [...css.matchAll(/^\s*(--text-nav-(?:row|group|count)(?:--[a-z-]+)?)\s*:\s*([^;]+);/gm)];
  assert.equal(navigation.length, 5, 'navigation typography has exactly five declarations');
  assert.deepEqual(Object.fromEntries(navigation.map(([, name, value]) => [name, value.trim()])), {
    '--text-nav-row': '13.5px',
    '--text-nav-group': '14px',
    '--text-nav-group--line-height': '1',
    '--text-nav-group--letter-spacing': '0.14em',
    '--text-nav-count': '11.5px'
  });
});

test('Tokens retires the JSON export and its source file', () => {
  assert.equal(tokens.exports['./tokens.json'], undefined, 'tokens.json export must be retired');
  assert.equal(
    existsSync(resolve(root, 'packages/tokens/src/tokens.json')),
    false,
    'tokens.json source must be removed, not just unexported'
  );
});

test('UI ships the Slider well, range and raised thumb utilities without a Slider-specific stylesheet rule', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const rule = (selector) => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return cssBlock(utilities, new RegExp(`${escaped}(?::[a-z-]+|\\[data-disabled\\])?\\s*\\{`));
  };
  assert.match(rule('.touch-none'), /touch-action:\s*none\s*;/);
  assert.match(rule('.select-none'), /user-select:\s*none\s*;/);
  assert.match(rule('.h-6'), /height:\s*var\(--space-6\)\s*;/);
  assert.match(rule('.h-1'), /height:\s*var\(--space-1\)\s*;/);
  assert.match(rule('.size-4'), /width:\s*var\(--space-4\)\s*;\s*height:\s*var\(--space-4\)\s*;/);
  assert.match(rule('.grow'), /flex-grow:\s*1\s*;/);
  assert.match(rule(String.raw`.data-\[disabled\]\:opacity-45`), /opacity:\s*45%\s*;/);
  assert.match(rule(String.raw`.data-\[disabled\]\:pointer-events-none`), /pointer-events:\s*none\s*;/);
  assert.match(rule('.bg-control-well'), /background-color:\s*var\(--color-control-well[,)]/);
  assert.match(rule('.bg-state-selected'), /background-color:\s*var\(--color-state-selected[,)]/);
  assert.match(rule('.bg-fg-default'), /background-color:\s*var\(--color-fg-default[,)]/);
  // Material shadows stay token references instead of copied literal values.
  for (const token of ['shadow-well', 'shadow-elev-1']) {
    assert.match(rule(`.shadow-\\[var\\(--${token}\\)\\]`), new RegExp(`--tw-shadow:\\s*var\\(--${token}\\)\\s*;`));
  }
  assert.match(
    rule(String.raw`.focus-visible\:shadow-\[var\(--shadow-focus\)\]`),
    /--tw-shadow:\s*var\(--shadow-focus\)\s*;/
  );
  assert.match(rule('.transition-shadow'), /transition-property:\s*box-shadow\s*;/);
  assert.match(
    rule(String.raw`.duration-\[var\(--duration-fast\)\]`),
    /transition-duration:\s*var\(--duration-fast\)\s*;/
  );
  assert.match(rule(String.raw`.ease-\[var\(--ease-out\)\]`), /transition-timing-function:\s*var\(--ease-out\)\s*;/);
  assert.match(rule('.cursor-grab'), /cursor:\s*grab\s*;/);
  assert.match(rule(String.raw`.active\:cursor-grabbing`), /cursor:\s*grabbing\s*;/);
  // The 35.2px touch target applies only on coarse pointers (D9); reduced motion drops the transition.
  assert.match(
    utilities,
    /@media \(pointer: coarse\)\s*\{\s*\.pointer-coarse\\:h-14\s*\{\s*height:\s*(?:var\(--space-14\)|var\(--spacing-14\)|calc\(var\(--space-1\)\s*\*\s*14\))\s*;/
  );
  assert.match(
    utilities,
    /@media \(prefers-reduced-motion: reduce\)\s*\{[^@]*\.motion-reduce\\:transition-none\s*\{\s*transition-property:\s*none\s*;/
  );
  assert.match(css, /@property --tw-shadow\s*\{[^}]*initial-value:\s*0 0 #0000/);
  // Scan the real static CVA calls as well: every production part class must ship, not just a sample.
  const source = uiCvaSource('packages/ui/src/atoms/slider/types.ts');
  const classes = new Set();
  let parts = 0;
  const visit = (node) => {
    if (isCvaCall(node)) {
      const base = node.arguments[0];
      parts++;
      for (const name of staticCvaTokens(base, 'Slider CVA base')) {
        classes.add(name);
        if (name === 'eg-slider') {
          continue;
        }
        const selector = `.${name.replace(/([^a-zA-Z0-9_-])/g, '\\$1')}`;
        assert.ok(utilities.includes(selector), `Missing Slider CVA utility ${name}`);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  assertIncludesForcedColorsFocusRing(classes);
  assert.equal(parts, 4, 'Root, track, range and thumb must all be scanned');
  // D11 no stylesheet: the marker carries no rule of its own.
  assert.doesNotMatch(css, /\.eg-slider[^{]*\{/, 'Slider has no stylesheet: its marker carries no rule');
});

test('Popover ships every static CVA utility, Radix bounds and Surface composition without a stylesheet', async () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  const source = uiCvaSource('packages/ui/src/molecules/popover/types.ts');
  const classes = new Set();
  let parts = 0;
  const visit = (node) => {
    if (isCvaCall(node)) {
      const base = node.arguments[0];
      assert.ok(base && ts.isArrayLiteralExpression(base), 'Popover CVA bases are static class-list arrays');
      parts++;
      for (const name of staticCvaTokens(base, 'Popover CVA base')) {
        classes.add(name);
        if (name === 'eg-popover') {
          continue;
        }
        const selector = `.${name.replace(/([^a-zA-Z0-9_-])/g, '\\$1')}`;
        assert.ok(utilities.includes(selector), `Missing Popover CVA utility ${name}`);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  assertIncludesForcedColorsFocusRing(classes);
  assert.equal(parts, 2);
  assert.match(utilities, /width:\s*calc\(var\(--space-24\)\s*\*\s*4\)/);
  assert.match(utilities, /max-width:\s*var\(--radix-popover-content-available-width\)/);
  assert.match(utilities, /max-height:\s*var\(--radix-popover-content-available-height\)/);
  assert.match(utilities, /outline-color:\s*var\(--color-focus-ring[,)]/);
  assertNoStandaloneMarker(css, 'eg-popover', String.raw`${scannedSelector}\.eg-popover(?::focus-visible)?`);
  const exported = await import(artifact('ui', ui.exports['.'].import));
  for (const name of [
    'usePopover',
    'usePopoverContent',
    'PopoverModalityContext',
    'popoverButtonVariants',
    'popoverContentVariants',
    'UserMenu'
  ]) {
    assert.equal(Object.hasOwn(exported, name), false, `${name} is not public`);
  }
  const { createElement } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const html = renderToString(
    createElement(exported.Popover, {
      children: [
        createElement(exported.PopoverTrigger, { key: 'trigger', children: 'Display settings' }),
        createElement(exported.PopoverContent, { key: 'content', label: 'Display settings', children: 'Details' })
      ]
    })
  );
  assert.match(html, /<button[^>]*type="button"/);
  assert.match(html, /aria-haspopup="dialog"/);
  assert.match(html, /aria-expanded="false"/);
  assert.match(html, />Display settings<\/button>/);
  assert.doesNotMatch(html, /role="dialog"|Details|eg-popover/);
});

test('Carousel ships static layout, snap, drag, focus and token geometry without a stylesheet', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  for (const selector of [
    '.basis-full',
    '.snap-x',
    '.snap-mandatory',
    '.snap-center',
    '.scroll-auto',
    '.overflow-x-auto',
    '.gap-0',
    '.p-0',
    String.raw`.\[scrollbar-width\:none\]`,
    String.raw`.\[\&\:\:-webkit-scrollbar\]\:hidden`,
    String.raw`.focus-visible\:outline-solid`,
    String.raw`.focus-visible\:outline-\(length\:--focus-width\)`,
    String.raw`.focus-visible\:outline-focus-ring`,
    String.raw`.focus-visible\:-outline-offset-\(--focus-width\)`,
    String.raw`.group-data-\[state\=dragging\]\:snap-none`,
    String.raw`.group-data-\[state\=dragging\]\:cursor-grabbing`,
    String.raw`.focus-visible\:shadow-\[var\(--shadow-focus\)\]`,
    String.raw`.max-w-\[calc\(var\(--space-20\)\*4\)\]`
  ]) {
    assert.ok(css.includes(selector), `Missing Carousel utility ${selector}`);
  }
  assert.match(css, /mask-image:\s*var\(--mask-pulso-rail-edge,/);
  assert.match(css, /perspective:\s*1400px/);
  assert.match(css, /transform-style:\s*preserve-3d/);
  assert.match(css, /translateZ\([^;{}]*var\(--eg-rail-ad\)[^;{}]*rotateY\([^;{}]*var\(--eg-rail-d\)/);
  assert.match(cssBlock(css, /\.gap-7\s*\{/), /gap:\s*var\(--space-7[,)]/);
  assert.match(cssBlock(css, /\.gap-0\s*\{/), /gap:\s*var\(--space-0[,)]/);
  assert.match(cssBlock(css, /\.p-0\s*\{/), /padding:\s*var\(--space-0[,)]/);
  assert.match(cssBlock(css, /\.overflow-x-auto\s*\{/), /overflow-x:\s*auto/);
  assert.match(css, /scrollbar-width:\s*none/);
  assert.match(css, /::-webkit-scrollbar[^{}]*\{[^{}]*display:\s*none/);
  assert.match(css, /outline-offset:\s*calc\(var\(--focus-width\)\s*\*\s*-1\)/);
  assert.doesNotMatch(css, /\.eg-carousel[^{]*\{/);
  assert.equal(existsSync(resolve(root, 'packages/ui/src/molecules/carousel/carousel.css')), false);
});

// Optional local browser evidence from the shipped artifacts. No browser dependency, Tailwind compiler or server.
// Set EGDEV_CAROUSEL_CHROME to an installed Chromium executable and run pnpm test:package-exports.
test('Carousel measures real centering and endpoint range in its shipped CSS (#617)', {
  skip: !process.env.EGDEV_CAROUSEL_CHROME
}, async (context) => {
  const { spawnSync } = await import('node:child_process');
  const { mkdtempSync, rmSync, writeFileSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { Button, Carousel, TipCard } = await import(artifact('ui', ui.exports['.'].import));
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const styles = [artifact('tokens', tokens.exports['./tokens.css']), artifact('ui', ui.exports['./styles.css'])]
    .map((path) => readFileSync(path, 'utf8'))
    .join('\n');
  const posters = ['Alpha', 'Beta', 'Gamma'].map((label) => ({
    value: label,
    label,
    children: createElement(TipCard, { title: label, badge: 'Tip', src: 'data:,', alt: `${label} cover` })
  }));
  const cases = [
    ['default', 'default', 320, 'ltr', 1],
    ['default', 'current-emphasis', 320, 'ltr', 1],
    ['full-width', 'default', 320, 'ltr', 1],
    ['full-width', 'current-emphasis', 320, 'ltr', 1],
    ['rail', 'current-emphasis', 960, 'ltr', 1],
    ['rail', 'current-emphasis', 320, 'ltr', 1],
    ['rail', 'current-emphasis', 320.5, 'rtl', 1],
    ['rail', 'current-emphasis', 320, 'rtl', 2]
  ];
  const actions = createElement(
    Button,
    { asChild: true, size: 'lg', labelWrap: true, className: 'max-w-full' },
    createElement('a', { href: '#archive' }, 'Browse the complete archive of read-only poster cards')
  );
  const markup = cases
    .map(([trackLayout, variant, width, dir, zoom]) => {
      const carousel = createElement(Carousel, {
        label: 'Field notes',
        items: posters,
        value: 'Beta',
        trackLayout,
        variant,
        dir,
        actions: trackLayout === 'rail' ? actions : undefined
      });
      return renderToStaticMarkup(createElement('div', { className: 'fixture', style: { width, zoom } }, carousel));
    })
    .join('');
  const measure = () => {
    const observations = [...document.querySelectorAll('.fixture')].map((host) => {
      const slides = [...host.querySelectorAll('[aria-roledescription="slide"]')];
      const track = slides[0].parentElement;
      const computed = getComputedStyle(track);
      const sample = (index) => {
        const bounds = track.getBoundingClientRect();
        const box = slides[index].getBoundingClientRect();
        return {
          drift: Math.abs((box.left + box.right - bounds.left - bounds.right) / 2),
          width: box.width,
          scroll: Math.abs(track.scrollLeft)
        };
      };
      track.scrollLeft = 0;
      const start = sample(0);
      slides[1].scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'instant' });
      const middle = sample(1);
      const bounds = track.getBoundingClientRect();
      const visible = slides.map((slide) => {
        const box = slide.getBoundingClientRect();
        return Math.max(0, Math.min(box.right, bounds.right) - Math.max(box.left, bounds.left));
      });
      const selected = slides[1];
      const part = getComputedStyle(selected);
      const property = (name) => part.getPropertyValue(name).replace(/\s/g, '');
      const glow = property('--tw-shadow') === property('--shadow-glow-base');
      const outline = () => `${part.outlineStyle} ${part.outlineColor} ${part.outlineOffset}`;
      const idleOutline = outline();
      const motion = part.transitionProperty;
      const box = selected.getBoundingClientRect();
      const room = Math.min(
        box.left - bounds.left,
        bounds.right - box.right,
        box.top - bounds.top,
        bounds.bottom - box.bottom
      );
      selected.focus({ preventScroll: true });
      const focused = property('--tw-shadow') === `${property('--shadow-focus')},${property('--shadow-glow-base')}`;
      const focusedOutline = outline();
      const boxShadow = part.boxShadow;
      const zoom = Number(host.style.zoom);
      const action = host.querySelector('a')?.getBoundingClientRect();
      const target = action && {
        height: action.height / zoom,
        inside: action.left >= bounds.left - 1 && action.right <= bounds.right + 1,
        separated: [...host.querySelectorAll('button')].every((button) => {
          const box = button.getBoundingClientRect();
          const size = parseFloat(getComputedStyle(button, '::after').width) * zoom;
          const x = (box.left + box.right) / 2;
          const y = (box.top + box.bottom) / 2;
          return (
            action.bottom <= y - size / 2 ||
            action.top >= y + size / 2 ||
            action.right <= x - size / 2 ||
            action.left >= x + size / 2
          );
        })
      };
      track.scrollLeft = computed.direction === 'rtl' ? -track.scrollWidth : track.scrollWidth;
      return {
        start,
        middle,
        end: sample(2),
        visible,
        glow,
        focused,
        idleOutline,
        focusedOutline,
        boxShadow,
        motion,
        room: room / zoom,
        target,
        width: bounds.width,
        range: track.scrollWidth - track.clientWidth,
        padding: computed.paddingInlineStart,
        gap: computed.columnGap,
        scrollbar: computed.scrollbarWidth,
        overflow: computed.overflowX
      };
    });
    document.querySelector('#evidence').textContent = JSON.stringify({
      observations,
      pageOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      forcedColors: matchMedia('(forced-colors: active)').matches,
      reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches
    });
  };
  const scratch = mkdtempSync(resolve(tmpdir(), 'egdev-carousel-browser-'));
  try {
    const fixture = resolve(scratch, 'rail.html');
    writeFileSync(
      fixture,
      `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:"><style>${styles}</style>${markup}<pre id="evidence"></pre><script>(${measure.toString()})();</script>`
    );
    const probe = (flags = []) => {
      const result = spawnSync(
        process.env.EGDEV_CAROUSEL_CHROME,
        [
          '--headless',
          '--disable-background-networking',
          '--no-first-run',
          '--no-default-browser-check',
          '--window-size=1280,900',
          `--user-data-dir=${resolve(scratch, 'profile')}`,
          ...flags,
          '--dump-dom',
          fixture
        ],
        { encoding: 'utf8', timeout: 30_000, maxBuffer: 8 * 1024 * 1024 }
      );
      assert.equal(result.status, 0, String(result.error ?? result.stderr));
      const encoded = /<pre id="evidence">([^<]+)<\/pre>/.exec(result.stdout)?.[1];
      assert.ok(encoded, 'Chromium did not return geometry evidence');
      return JSON.parse(encoded);
    };
    const { observations, pageOverflow } = probe();
    assert.equal(pageOverflow, false);
    const old = observations.slice(0, 4).map(({ padding, gap, scrollbar, overflow, middle }) => ({
      padding,
      gap,
      scrollbar,
      overflow,
      width: middle.width
    }));
    context.diagnostic(`Legacy computed geometry: ${JSON.stringify(old)}`);
    assert.deepEqual(
      old.map(({ width, ...geometry }) => ({ ...geometry, width: Math.round(width * 10) / 10 })),
      [
        { padding: '6.4px', gap: '22.4px', scrollbar: 'auto', overflow: 'auto', width: 307.2 },
        { padding: '19.2px', gap: '22.4px', scrollbar: 'auto', overflow: 'auto', width: 281.6 },
        { padding: '0px', gap: '0px', scrollbar: 'none', overflow: 'auto', width: 320 },
        { padding: '0px', gap: '0px', scrollbar: 'none', overflow: 'auto', width: 320 }
      ]
    );
    for (const [index, rail] of observations.slice(4).entries()) {
      context.diagnostic(`Rail ${cases[index + 4].slice(2).join(' / ')}: ${JSON.stringify(rail)}`);
      assert.equal(rail.scrollbar, 'auto');
      for (const frame of [rail.start, rail.middle, rail.end]) {
        assert.ok(frame.drift < 1, 'Real slides stay centered at both endpoints and in the middle');
        assert.equal(frame.width, rail.middle.width);
      }
      assert.ok(Math.abs(rail.end.scroll - rail.range) < 1);
      assert.ok(rail.range > 0);
      assert.ok(rail.glow, 'The accepted rail poster has the glow');
      assert.ok(rail.focused, 'The focus ring paints above the accepted glow');
      assert.ok(rail.room > 4, 'There is room for the whole focus ring within the scrollport');
      assert.ok(rail.target.height >= 44 && rail.target.inside && rail.target.separated);
      if (index === 0) {
        assert.ok(rail.visible.every((width) => width >= rail.middle.width - 1));
      } else {
        assert.ok(rail.visible[0] > 0 && rail.visible[0] < rail.middle.width);
      }
    }
    const forced = probe(['--force-high-contrast', '--force-prefers-reduced-motion']);
    assert.ok(forced.forcedColors && forced.reducedMotion);
    for (const { boxShadow, focusedOutline, idleOutline, motion } of forced.observations.slice(4)) {
      assert.equal(boxShadow, 'none');
      assert.equal(motion, 'none');
      assert.match(focusedOutline, /^solid .+ 2px$/);
      assert.notEqual(focusedOutline, idleOutline);
    }
    context.diagnostic('Chromium forced colors: distinct focus outline and no shadow; reduced motion: no transition.');
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
});

test('Carousel ships centering, logical bookends and a forced-color rail focus cue (#617)', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  assert.ok(/--eg-carousel-rail-basis:\s*min\([^;]+var\(--space-20\)[^;]+var\(--space-24\)/.test(css));
  assert.ok(/flex-basis:\s*var\(--eg-carousel-rail-basis\)/.test(css));
  for (const edge of ['before', 'after']) {
    const index = css.indexOf(String.raw`.not-empty\:${edge}\:flex-`);
    assert.ok(index >= 0, `Missing rail ${edge} bookend`);
    const rule = css.slice(index, index + 350);
    assert.match(rule, /:not\(\*?:empty\)/);
    assert.match(rule, /flex:\s*0 0 calc\([^;]+var\(--eg-carousel-rail-basis\)/);
  }
  assert.ok(css.includes(String.raw`.\[\&\>\*\+\*\]\:ms-7`));
  assert.ok(css.includes(String.raw`.forced-colors\:focus-visible\:outline-offset-\(--focus-width\)`));
});

test('Carousel ships the current-slide emphasis utilities, painted only under aria-current (#557)', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const block = (selector) => cssBlock(css, new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\{`));
  assert.match(block('.pt-5'), /padding-top:\s*var\(--space-5[,)]/);
  assert.match(block('.pb-7'), /padding-bottom:\s*var\(--space-7[,)]/);
  assert.match(block('.px-6'), /padding-inline:\s*var\(--space-6[,)]/);
  assert.match(block('.p-2'), /padding:\s*var\(--space-2[,)]/);
  assert.match(block('.rounded-xl'), /border-radius:\s*var\(--radius-xl[,)]/);
  assert.match(block('.border-solid'), /border-style:\s*solid/);
  assert.match(block('.border-transparent'), /border-color:\s*(?:transparent|#0000(?:0000)?)/);
  const border = String.raw`.aria-\[current\=true\]\:border-border-brand`;
  const glow = String.raw`.aria-\[current\=true\]\:shadow-\[var\(--shadow-glow-base\)\]`;
  assert.match(block(`${border}[aria-current="true"]`), /border-color:\s*var\(--color-border-brand[,)]/);
  assert.match(block(`${glow}[aria-current="true"]`), /--tw-shadow:\s*var\(--shadow-glow-base\)/);
  // The paint is never emitted without the attribute, so non-current slides keep their transparent frame.
  for (const selector of [border, glow]) {
    assert.doesNotMatch(css, new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*[,{]`), selector);
  }
  // The compound rule is strictly more specific than the plain focus rule and lists the ring layers first.
  const compound = String.raw`.aria-\[current\=true\]\:focus-visible\:shadow-\[var\(--shadow-focus\)\,var\(--shadow-glow-base\)\][aria-current="true"]:focus-visible`;
  assert.match(block(compound), /--tw-shadow:\s*var\(--shadow-focus\),\s*var\(--shadow-glow-base\)/);
  assert.match(block(String.raw`.focus-visible\:transition-none:focus-visible`), /transition-property:\s*none/);
  // Every block of one media query, each read to its own closing brace.
  const mediaBlocks = (query) =>
    [...css.matchAll(new RegExp(`@media ${query}\\s*\\{`, 'g'))].map(({ index }) =>
      cssBlock(css.slice(index), new RegExp(`^@media ${query}\\s*\\{`))
    );
  assert.ok(
    mediaBlocks(String.raw`\(prefers-reduced-motion: reduce\)`).some((text) =>
      /\.motion-reduce\\:transition-none\s*\{[^}]*transition-property:\s*none/.test(text)
    ),
    'reduced motion removes the emphasis transition'
  );
  assert.match(
    block(String.raw`.transition-\[border-color\,box-shadow\]`),
    /transition-property:\s*border-color,\s*box-shadow/
  );
  assert.match(
    block(String.raw`.duration-\[var\(--duration-base\)\]`),
    /transition-duration:\s*var\(--duration-base\)/
  );
  assert.match(block(String.raw`.ease-\[var\(--ease-out\)\]`), /transition-timing-function:\s*var\(--ease-out\)/);
  const forced = mediaBlocks(String.raw`\(forced-colors: active\)`).join('\n');
  for (const [utility, declaration] of [
    ['outline-solid', /outline-style:\s*solid/],
    [String.raw`outline-\(length\:--focus-width\)`, /outline-width:\s*var\(--focus-width\)/],
    [String.raw`outline-\[color\:Highlight\]`, /outline-color:\s*highlight/i]
  ]) {
    const selector = String.raw`.forced-colors\:aria-\[current\=true\]\:${utility}[aria-current="true"]`;
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const match = new RegExp(`${escaped}\\s*\\{([^}]*)\\}`).exec(forced);
    assert.ok(match, `Missing forced-colors rule ${selector}`);
    assert.match(match[1], declaration, selector);
  }
  assert.doesNotMatch(css, /\.eg-carousel[^{]*\{/);
});

test('Carousel public exports preserve deterministic named groups and composed atoms in SSR', async () => {
  const exported = await import(artifact('ui', ui.exports['.'].import));
  const { createElement } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const html = renderToString(
    createElement(exported.Carousel, {
      label: 'Highlights',
      items: [
        { value: 'alpha', label: 'Alpha', children: 'First information' },
        { value: 'beta', label: 'Beta', children: 'Second information' }
      ]
    })
  );
  assert.match(html, /eg-carousel/);
  assert.match(html, /aria-roledescription="carousel"/);
  assert.match(html, /aria-label="1 of 2: Alpha"/);
  assert.match(html, /aria-label="2 of 2: Beta"/);
  assert.match(html, /eg-icon-btn/);
  assert.match(html, /eg-progress/);
  assert.match(html.replace(/<!-- -->/g, '').replace(/<[^>]*>/g, ''), /01 \/ 02/);
  assert.equal((html.match(/tabindex="0"/g) ?? []).length, 1);
  const fullWidth = renderToString(
    createElement(exported.Carousel, {
      label: 'Highlights',
      trackLayout: 'full-width',
      items: [{ value: 'alpha', label: 'Alpha', children: 'First information' }]
    })
  );
  assert.match(fullWidth, /gap-0 p-0/);
  assert.match(fullWidth, /scrollbar-width:none/);
  assert.match(fullWidth, /focus-visible:-outline-offset-\(--focus-width\)/);
  assert.doesNotMatch(fullWidth, /tracklayout=/i);
  for (const name of ['useCarousel', 'carouselVariants', 'defaultCarouselMessages']) {
    assert.equal(Object.hasOwn(exported, name), false, `${name} remains internal`);
  }
  // v0.4 (#557): `variant` is consumed by the hook, never forwarded, and only adds classes.
  const { JSDOM } = await import('jsdom');
  const slides = [
    { value: 'alpha', label: 'Alpha', children: 'First information' },
    { value: 'beta', label: 'Beta', children: 'Second information' },
    { value: 'gamma', label: 'Gamma', children: 'Third information' }
  ];
  const render = (props) =>
    new JSDOM(renderToString(createElement(exported.Carousel, { label: 'Highlights', items: slides, ...props })));
  const plain = render({});
  const emphasised = render({ variant: 'current-emphasis', 'data-example': 'retained', defaultValue: 'beta' });
  const fullWidthEmphasis = render({ variant: 'current-emphasis', trackLayout: 'full-width' });
  const fullWidthPlain = render({ trackLayout: 'full-width' });
  const rail = render({
    trackLayout: 'rail',
    variant: 'current-emphasis',
    defaultValue: 'beta',
    actions: createElement('a', { href: '#archive' }, 'Browse archive')
  });
  try {
    const parts = (dom) => {
      const document = dom.window.document;
      const group = document.querySelector('.eg-carousel');
      const slideNodes = [...group.querySelectorAll('[aria-roledescription="slide"]')];
      return { document, group, slides: slideNodes, track: slideNodes[0].parentElement };
    };
    const on = parts(emphasised);
    assert.equal(on.group.hasAttribute('variant'), false);
    assert.equal(on.group.getAttribute('data-example'), 'retained');
    assert.equal(on.group.querySelectorAll('[variant]').length, 0);
    assert.equal(on.group.querySelectorAll('[aria-current="true"]').length, 1);
    assert.equal(on.group.querySelector('[aria-current="true"]').getAttribute('aria-label'), '2 of 3: Beta');
    assert.equal(on.slides.length, 3);
    for (const slide of on.slides) {
      for (const name of [
        'rounded-xl',
        'border',
        'border-solid',
        'border-transparent',
        'aria-[current=true]:border-border-brand',
        'aria-[current=true]:shadow-[var(--shadow-glow-base)]',
        'aria-[current=true]:focus-visible:shadow-[var(--shadow-focus),var(--shadow-glow-base)]',
        'forced-colors:aria-[current=true]:outline-[color:Highlight]'
      ]) {
        assert.ok(slide.classList.contains(name), name);
      }
      assert.equal(slide.classList.contains('rounded-lg'), false);
      assert.equal(slide.hasAttribute('style'), false);
    }
    for (const name of ['px-6', 'pt-5', 'pb-7']) {
      assert.ok(on.track.classList.contains(name), name);
    }
    assert.equal(on.track.classList.contains('p-2'), false);
    // Without the variant (or with it on the full-width track) nothing of the recipe is present.
    for (const dom of [plain, fullWidthEmphasis, fullWidthPlain]) {
      const off = parts(dom);
      assert.equal(off.group.hasAttribute('variant'), false);
      for (const slide of off.slides) {
        assert.equal(slide.classList.contains('border-transparent'), false);
        assert.equal(slide.classList.contains('aria-[current=true]:border-border-brand'), false);
        assert.equal(slide.classList.contains('rounded-lg'), true);
      }
      assert.equal(off.track.classList.contains('pb-7'), false);
    }
    assert.ok(parts(plain).track.classList.contains('p-2'));
    assert.equal(parts(fullWidthEmphasis).track.className, parts(fullWidthPlain).track.className);
    assert.deepEqual(
      parts(fullWidthEmphasis).slides.map((slide) => slide.className),
      parts(fullWidthPlain).slides.map((slide) => slide.className)
    );
    const poster = parts(rail);
    const link = poster.group.querySelector('a[href="#archive"]');
    assert.equal(link?.textContent, 'Browse archive');
    assert.equal(poster.track.contains(link), false);
    for (const attr of ['tracklayout', 'variant', 'actions']) {
      assert.equal(poster.group.hasAttribute(attr), false);
    }
    assert.equal(poster.slides.length, 3);
    assert.equal(poster.slides[1].getAttribute('aria-current'), 'true');
    for (const slide of poster.slides) {
      assert.ok(slide.classList.contains('basis-(--eg-carousel-rail-basis)'));
      assert.ok(slide.classList.contains('aria-[current=true]:shadow-[var(--shadow-glow-base)]'));
    }
  } finally {
    for (const dom of [plain, emphasised, fullWidthEmphasis, fullWidthPlain, rail]) {
      dom.window.close();
    }
  }
});

test('FieldMessage public build preserves independent tone, glyph and announcement semantics', async () => {
  const { FieldMessage, Field, Input } = await import(artifact('ui', ui.exports['.'].import));
  const { createElement } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const { JSDOM } = await import('jsdom');
  assert.equal(renderToString(createElement(FieldMessage, { children: '', tone: 'error', role: 'alert' })), '');
  const rich = new JSDOM(
    renderToString(
      createElement(FieldMessage, {
        id: 'rich-guidance',
        children: createElement('a', { href: '#guide' }, createElement('code', null, 'config.json'))
      })
    )
  );
  try {
    const root = rich.window.document.getElementById('rich-guidance');
    assert.equal(root.tagName, 'DIV');
    assert.ok(root.classList.contains('eg-field-message') && root.classList.contains('text-fg-muted'));
    assert.equal(root.querySelector(':scope > div > a[href="#guide"] > code').textContent, 'config.json');
    assert.equal(root.querySelector('svg'), null);
    assert.equal(root.getAttribute('role'), null);
    assert.equal(root.getAttribute('aria-live'), null);
    assert.equal(root.getAttribute('tabindex'), null);
  } finally {
    rich.window.close();
  }
  for (const [tone, color, hasIcon] of [
    ['description', 'text-fg-muted', false],
    ['info', 'text-status-info', true],
    ['warning', 'text-status-warning', true],
    ['success', 'text-status-success', true],
    ['error', 'text-status-danger', true]
  ]) {
    const dom = new JSDOM(
      renderToString(createElement(FieldMessage, { children: 'Readable guidance', tone, id: 'guidance' }))
    );
    try {
      const root = dom.window.document.getElementById('guidance');
      assert.equal(root.tagName, 'P');
      assert.ok(root.classList.contains('eg-field-message') && root.classList.contains(color));
      assert.equal(root.textContent, 'Readable guidance');
      assert.equal(root.querySelector('svg') !== null, hasIcon);
      if (hasIcon) {
        assert.equal(root.querySelector('svg').getAttribute('aria-hidden'), 'true');
      }
      assert.equal(root.getAttribute('role'), null);
      assert.equal(root.getAttribute('aria-live'), null);
    } finally {
      dom.window.close();
    }
  }
  for (const hintTone of ['description', 'info', 'warning', 'success']) {
    const dom = new JSDOM(
      renderToString(
        createElement(Field, { label: 'Name', hint: 'Helpful guidance', hintTone, children: createElement(Input) })
      )
    );
    try {
      const control = dom.window.document.querySelector('input');
      const message = dom.window.document.getElementById(control.getAttribute('aria-describedby'));
      assert.equal(message.textContent, 'Helpful guidance');
      assert.equal(control.getAttribute('aria-invalid'), null);
      assert.equal(dom.window.document.querySelector('.eg-field').getAttribute('data-state'), null);
    } finally {
      dom.window.close();
    }
  }
});

test('Indicator ships physical corners, compact Material and no utility-layer marker engine', () => {
  const css = readFileSync(artifact('ui', ui.exports['./styles.css']), 'utf8');
  const utilities = cssBlock(css, /@layer utilities\s*\{/);
  for (const selector of [
    '.-top-1',
    '.-right-1',
    '.-bottom-1',
    '.-left-1',
    '.size-2',
    String.raw`.size-2\.5`,
    String.raw`.min-w-4\.5`,
    String.raw`.min-h-5\.5`,
    '.pointer-events-none',
    '.select-none',
    '.outline-bg-surface',
    String.raw`.outline-\[length\:var\(--focus-width\)\]`,
    String.raw`.shadow-\[var\(--shadow-edge\)\,var\(--shadow-elev-1\)\]`
  ]) {
    assert.ok(utilities.includes(selector), 'Missing Indicator utility ' + selector);
  }
  for (const token of [
    '--color-status-info',
    '--color-status-success',
    '--color-status-warning',
    '--color-status-danger',
    '--gradient-sheen',
    '--focus-width'
  ]) {
    assert.ok(utilities.includes('var(' + token), 'Missing Indicator token reference ' + token);
  }
  assert.doesNotMatch(utilities, /\.eg-indicator[^{}]*\{/);
  assert.equal(existsSync(resolve(root, 'packages/ui/src/atoms/indicator/indicator.css')), false);
});
test('Indicator package preserves a passive wrapper and suppresses only invalid-count markers in SSR', async () => {
  const exported = await import(artifact('ui', ui.exports['.'].import));
  const { createElement } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const { JSDOM } = await import('jsdom');
  assert.equal(typeof exported.Indicator, 'function');
  for (const name of [
    'useIndicator',
    'indicatorRootVariants',
    'indicatorPositionVariants',
    'indicatorMarkerGeometryVariants',
    'indicatorGlyphVariants',
    'indicatorMarkerPaintVariants'
  ]) {
    assert.equal(Object.hasOwn(exported, name), false, name + ' is private');
  }
  for (const [count, expected] of [
    [100, '99+'],
    [0, null],
    [NaN, null]
  ]) {
    const dom = new JSDOM(
      renderToString(
        createElement(exported.Indicator, {
          variant: 'count',
          count,
          position: 'bottom-left',
          children: createElement('button', { type: 'button', children: 'Inbox, actual total supplied by consumer' })
        })
      )
    );
    try {
      const wrapper = dom.window.document.querySelector('.eg-indicator');
      assert.ok(wrapper);
      assert.equal(wrapper.firstElementChild.tagName, 'BUTTON');
      for (const attr of ['role', 'tabindex', 'aria-label', 'aria-live']) {
        assert.equal(wrapper.hasAttribute(attr), false);
      }
      const marker = wrapper.querySelector(':scope > span');
      if (expected === null) {
        assert.equal(marker, null);
      } else {
        assert.equal(marker.textContent, expected);
        assert.equal(marker.getAttribute('aria-hidden'), 'true');
        assert.ok(marker.classList.contains('-bottom-1') && marker.classList.contains('-left-1'));
      }
    } finally {
      dom.window.close();
    }
  }
});
