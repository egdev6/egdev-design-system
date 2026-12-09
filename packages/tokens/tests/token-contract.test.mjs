import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { compile } from 'tailwindcss';
import * as tokenCss from '../scripts/token-css.mjs';
import {
  compareParity,
  extractDeclarations,
  findAliasCycles,
  findDuplicates,
  findUnresolvedAliases,
  toDeclarationMap
} from '../scripts/token-css.mjs';
import { geometry } from './fixtures/pulso-geometry.mjs';
import { pulsoParityTokens } from './fixtures/pulso-parity.mjs';

// The single source of truth is src/theme.css. The baseline fixture is an immutable
// snapshot of the pre-CSS-only tokens.css and is used only to prove compilation parity.
const at = (path) => fileURLToPath(new URL(path, import.meta.url));
const maybeRead = (path) => (existsSync(at(path)) ? readFileSync(at(path), 'utf8') : '');
const themeSource = maybeRead('../src/theme.css');
const nativeSource = maybeRead('../src/native.css');
const baseline = maybeRead('./fixtures/original-tokens.css');
const manifest = JSON.parse(readFileSync(at('../package.json'), 'utf8'));

const globalReset = /--\*\s*:\s*initial\s*;/;
const themeBlock = themeSource.match(/@theme\s+static\s*\{([\s\S]*?)\n\}/)?.[1] ?? '';
const inlineBlock = themeSource.match(/@theme\s+inline\s+static\s*\{([\s\S]*?)\n\}/)?.[1] ?? '';
const rootBlock = themeSource.match(/\n:root\s*\{([\s\S]*?)\n\}/)?.[1] ?? '';
const microTypography = {
  '--text-micro': '10px',
  '--text-micro--line-height': '1.2',
  '--text-micro--font-weight': '600',
  '--text-micro--letter-spacing': '-0.08em'
};
const rowTypography = {
  '--text-row-label': '15px',
  '--text-row-label--line-height': '1.35',
  '--text-row-label--font-weight': '500',
  '--text-row-description': '13px',
  '--text-row-description--line-height': '1.45',
  '--text-row-description--font-weight': '400'
};

test('theme.css keeps exactly the static theme and the inline spacing theme', () => {
  const headers = [...themeSource.matchAll(/@theme[^\n{]*\{/g)].map(([header]) => header.replace(/\s+/g, ' ').trim());
  assert.deepEqual(
    headers,
    ['@theme static {', '@theme inline static {'],
    'theme.css must not open a plain or additional @theme block'
  );
  assert.ok(themeBlock, 'theme.css must expose a @theme static block');
  assert.ok(inlineBlock, 'theme.css must expose a @theme inline static block');
  assert.ok(rootBlock, 'theme.css must expose a :root block');
});

test('theme.css keeps the Tailwind color reset instead of a global reset', () => {
  assert.match(themeBlock, /--color-\*:\s*initial;/, 'color namespace reset must stay');
  assert.doesNotMatch(themeSource, globalReset, 'only the color namespace may be reset');
});

// #219 B adds 1 semantic color token (danger tinted well): 212 + 1 = 213 utility, 283 + 2 = 285 total.
// #219 B adds 1 root geometry token (invalid border width): 55 + 1 = 56 root variables.
// #126 D17 adds 1 component container size (CalendarGrid stacking): 213 + 1 = 214 utility, 285 + 1 = 286 total.
// #291 adds 4 owner-approved SectionShell root tokens (show halo, three fade masks): 56 + 4 = 60 root, 286 + 4 = 290 total.
// NavList v0.3 adds four static typography declarations: 214 + 4 = 218 utility, 292 + 4 = 296 total.
// S9 adds the navigation count size: 218 + 1 = 219 utility, 296 + 1 = 297 total.
// #425 adds 11 utility color aliases and 3 root paint aliases: 230 utility, 65 root, 311 total.
// #465 adds the owner-approved --gradient-spectrum root token: 65 + 1 = 66 root, 311 + 1 = 312 total.
// Tabs v0.4 adds the owner-approved --mask-scroll-fade-inline root token: 66 + 1 = 67 root, 312 + 1 = 313 total.
// Prose v0.1 adds the owner-confirmed --container-prose reading measure (#569): 230 + 1 = 231 utility, 313 + 1 = 314 total.
// Field v0.5 adds six approved row typography declarations (#668): 237 utility, 320 total.
// #708 adds nine owner-approved stacking layers: 237 + 9 = 246 utility, 320 + 9 = 329 total.
// #726 adds red-250: 247 utility, 330 total.
// #752 adds the micro size and its three companions: 251 utility, 334 total.
test('theme.css declares exactly 251 utility variables, 16 inline aliases, and 67 root variables', () => {
  assert.equal(extractDeclarations(themeBlock).length, 251, 'utility namespace declaration count');
  assert.equal(extractDeclarations(inlineBlock).length, 16, 'inline spacing alias count');
  assert.equal(extractDeclarations(rootBlock).length, 67, 'root declaration count');
  assert.equal(tokenCss.extractGroupedDeclarations(themeSource).length, 334, 'default declaration count');
});

test('#752: both CSS exports publish one 10px micro recipe with no register overrides', () => {
  for (const css of [themeSource, readFileSync(at('../dist/tokens.css'), 'utf8')]) {
    const declarations = tokenCss
      .extractTokenDeclarations(css)
      .filter(({ name }) => /^--text-micro(?:--|$)/.test(name));
    const actual = declarations.map(({ name, value, selector, conditions }) => [name, value, selector, conditions]);
    const expected = Object.entries(microTypography).map(([name, value]) => [name, value, null, []]);
    assert.deepEqual(actual.sort(), expected.sort());
  }
});

test('#752: Tailwind text-micro uses the font size and all three recipe companions', async () => {
  const compiler = await compile(`${themeSource}\n@tailwind utilities;`);
  const compiled = compiler.build(['text-micro']);
  const rule = compiled.match(/\.text-micro\s*\{([^}]+)\}/)?.[1];
  assert.ok(rule, 'text-micro must compile as a Tailwind utility');
  assert.match(rule, /font-size: var\(--text-micro\);/);
  for (const field of ['line-height', 'font-weight', 'letter-spacing']) {
    assert.match(rule, new RegExp(`${field}: var\\([^;]*--text-micro--${field}\\)`));
  }
});

test('AC-01: both CSS exports declare the six approved row typography defaults once', () => {
  for (const css of [themeSource, readFileSync(at('../dist/tokens.css'), 'utf8')]) {
    const rows = tokenCss
      .extractGroupedDeclarations(css)
      .filter(({ name }) => Object.hasOwn(rowTypography, name))
      .map(({ name, value }) => [name, value]);
    assert.deepEqual(rows.sort(), Object.entries(rowTypography).sort());
  }
});

test('theme.css declares the owner-approved spectrum gradient for the custom color control (#465)', () => {
  const declarations = extractDeclarations(rootBlock);
  const spectrum = declarations.filter(({ name }) => name === '--gradient-spectrum');
  assert.equal(spectrum.length, 1, 'the spectrum gradient is declared once in :root');
  assert.equal(
    spectrum[0]?.value,
    'conic-gradient(#FF0000, #FFFF00, #00FF00, #00FFFF, #0000FF, #FF00FF, #FF0000)',
    'hex stops follow the historical Nexo spectrum'
  );
});

test('theme.css declares the CalendarGrid stacking container size (#126 D17)', () => {
  const declarations = extractDeclarations(themeBlock);
  const container = declarations.find(({ name }) => name === '--container-calendar-grid-stack');
  assert.equal(container?.value, '960px', 'CalendarGrid lanes stack below a 960px container');
  assert.equal(
    declarations.filter(({ name }) => name === '--container-calendar-grid-stack').length,
    1,
    'the component container size is declared once'
  );
});

test('theme.css declares the owner-approved error-vs-focus tokens (#219 option A)', () => {
  const dangerBg = extractDeclarations(themeBlock).find(({ name }) => name === '--color-status-danger-bg');
  assert.equal(
    dangerBg?.value,
    'color-mix(in srgb, var(--color-status-danger) 12%, transparent)',
    'danger well tint derives from the existing status-danger primitive (owner option 1)'
  );
  const invalidWidth = extractDeclarations(rootBlock).find(({ name }) => name === '--border-width-invalid');
  assert.equal(invalidWidth?.value, '2px', 'invalid border doubles the resting width to the focus geometry');
});

test('theme.css declares the approved SectionHeader split breakpoint in the static namespace', () => {
  const breakpoint = extractDeclarations(themeBlock).find(({ name }) => name === '--breakpoint-section-header-split');
  assert.equal(breakpoint?.value, '860px', '#100 D7 minimum-width breakpoint');
});

test('theme.css declares the decorative pulse animation token with its keyframes', () => {
  const pulse = extractDeclarations(themeBlock).find(({ name }) => name === '--animate-pulse');
  assert.equal(pulse?.value, 'pulse 2s var(--ease-snappy) infinite', 'pulse animation token value');
  assert.match(themeBlock, /@keyframes\s+pulse\s*\{\s*50%\s*\{\s*opacity:\s*0\.5;\s*\}\s*\}/, 'pulse keyframes');
});

test('theme.css declares the indeterminate spin animation token with its keyframes', () => {
  const spin = extractDeclarations(themeBlock).find(({ name }) => name === '--animate-spin');
  assert.equal(spin?.value, 'spin 1s linear infinite', 'spin animation token value');
  assert.match(
    themeBlock,
    /@keyframes\s+spin\s*\{\s*to\s*\{\s*transform:\s*rotate\(360deg\);\s*\}\s*\}/,
    'spin keyframes'
  );
});

// #291 --gradient-section-show references --color-alpha-red-12: 53 + 1 = 54 aliases.
// #425 brings the total to 68; runtime focus colors and the #728 solid overlay add one alias each.
test('theme.css preserves all 70 default aliases and has no default duplicates, missing targets, or cycles', () => {
  const declarations = tokenCss.extractGroupedDeclarations(themeSource);
  assert.equal(declarations.filter(({ value }) => value.includes('var(')).length, 70, 'alias count');
  assert.deepEqual(findDuplicates(declarations), [], 'duplicate declarations');
  assert.deepEqual(findUnresolvedAliases(declarations), [], 'unresolved aliases');
  assert.deepEqual(findAliasCycles(declarations), [], 'alias cycles');
});

test('native.css imports the source theme and generates no utilities', () => {
  assert.match(nativeSource, /@import\s+["']\.\/theme\.css["'];/, 'native entry must import theme.css');
  assert.match(nativeSource, /@tailwind\s+utilities\s+source\(none\);/, 'native entry must not scan sources');
});

test('generated sources, JSON source, and custom generators are removed', () => {
  for (const removed of [
    '../src/tokens.css',
    '../src/tokens.json',
    '../scripts/build-tokens.mjs',
    '../scripts/build-theme.mjs'
  ]) {
    assert.equal(existsSync(at(removed)), false, `${removed} must be removed`);
  }
});

test('package publishes compiled tokens and keeps backward CSS exports', () => {
  // release:prepare updates this literal. Keep it independent of the manifest under test.
  assert.equal(manifest.version, '0.16.1');
  assert.equal(manifest.exports['./tokens.json'], undefined, 'tokens.json export must be retired');
  assert.equal(manifest.exports['./tokens.css'], './dist/tokens.css', 'public native import stays tokens.css');
  assert.equal(manifest.exports['./theme.css'], './src/theme.css', 'public Tailwind import stays theme.css');
  assert.equal(manifest.exports['./native.css'], './src/native.css');
  assert.ok(manifest.files.includes('src'), 'source must ship');
  assert.ok(manifest.files.includes('dist'), 'compiled artifact must ship');
});

// #752 adds four published declarations for the micro recipe.
test('compiled dist/tokens.css exposes the 334 manual variables and preserves the original 168 values', () => {
  const artifactPath = at('../dist/tokens.css');
  assert.ok(existsSync(artifactPath), 'dist/tokens.css missing — run pnpm tokens before this test');
  const artifact = readFileSync(artifactPath, 'utf8');
  assert.doesNotMatch(artifact, /@theme/, 'compiled artifact must not keep the @theme at-rule');
  const compiled = toDeclarationMap(artifact);
  assert.equal(compiled.size, 334, 'compiled artifact must expose 334 variables');
  assert.match(artifact, /@keyframes\s+pulse\s*\{/, 'compiled artifact must ship the pulse keyframes');
  assert.match(artifact, /@keyframes\s+spin\s*\{/, 'compiled artifact must ship the spin keyframes');
  // Tailwind emits a resolved fallback followed by the authored status color in this branch.
  const parity = compareParity(artifact, themeSource, {
    conditions: ['@supports (color: color-mix(in lab, red, red))']
  });
  assert.deepEqual(parity.missing, [], 'compiled artifact dropped tokens');
  assert.deepEqual(parity.extra, [], 'compiled artifact invented tokens');
  assert.deepEqual(parity.changed, [], 'compiled artifact changed token values');
  // The immutable fixture proves the pre-#10 tokens keep their exact values and units,
  // except for separately approved changes: the #218 scale, the brand-text and focus roles,
  // and #728's solid fallback for overlays.
  const rescaledBy218 = new Map([
    ['--space-1', '3.2px'],
    ['--space-2', '6.4px'],
    ['--space-3', '9.6px'],
    ['--space-4', '12.8px'],
    ['--space-5', '16px'],
    ['--space-6', '19.2px'],
    ['--space-7', '22.4px'],
    ['--space-8', '25.6px'],
    ['--space-10', '32px'],
    ['--space-12', '38.4px'],
    ['--space-14', '44.8px'],
    ['--space-16', '51.2px'],
    ['--space-20', '64px'],
    ['--space-24', '76.8px'],
    ['--radius-sm', '3.2px'],
    ['--radius-md', '9.6px'],
    ['--radius-lg', '12.8px'],
    ['--radius-xl', '17.6px'],
    ['--radius-2xl', '19.2px'],
    ['--icon-size', '16px'],
    ['--effect-grid-size', '32px'],
    ['--content-max', '1024px'],
    ['--gutter', 'clamp(12.8px, 3.2vw, 32px)'],
    ['--nav-height', '54.4px'],
    // Owner visual review 2026-11-01 ("Todo neón"): brand text on raised surfaces uses neon.
    ['--color-fg-brand-raised', 'var(--color-primitive-red-neon)'],
    // Owner approval 2026-12-02 (pulso-parity T2b): same resolved Grafito value, colors read the focus roles.
    ['--shadow-focus', '0 0 0 2px var(--color-bg-canvas), 0 0 0 4px var(--color-focus-ring)'],
    ['--color-surface-overlay', 'var(--color-surface-2)']
  ]);
  const original = toDeclarationMap(baseline);
  assert.equal(original.size, 168, 'baseline fixture must keep its 168 original tokens');
  for (const [name, value] of original) {
    assert.equal(
      compiled.get(name),
      rescaledBy218.get(name) ?? value,
      `compiled artifact must preserve the original value of ${name}`
    );
  }
});

const pulso = ':root[data-eg-register="pulso"]';
const fallback = '@supports not (color: color-mix(in srgb, black, transparent))';
const syntheticDefaults = [
  ['--base', '1px'],
  ['--alias', 'var(--base)']
];

test('default lookups exclude overrides, branch fallbacks, utility declarations and non-document registers', () => {
  const css = `@layer theme { :root,:host { --base: 1px; --alias: var(--base); } }
    ${pulso} { --base: 2px; --exclusive: var(--alias); }
    ${fallback} { :root[data-eg-register=pulso] { --base: 3px } }
    :root[data-eg-register="unknown"] { --base: 4px; }
    :root[data-eg-register="pulso"] .descendant { --base: 5px; }
    .utility[data-eg-register="pulso"] { --base: 6px; }`;
  assert.deepEqual([...toDeclarationMap(css)], syntheticDefaults);
  assert.equal(toDeclarationMap(css, { selector: pulso }).get('--base'), '2px');
  assert.equal(toDeclarationMap(css, { selector: pulso }).get('--exclusive'), 'var(--alias)');
  assert.equal(toDeclarationMap(css, { selector: pulso, conditions: [fallback] }).get('--base'), '3px');
  assert.deepEqual(findDuplicates(tokenCss.extractTokenDeclarations(css)), []);
  assert.deepEqual(tokenCss.extractTokenDeclarations(css).at(-1)?.conditions, [fallback]);
});

test('duplicates, missing required references and cross-scope cycles are checked in their effective branches', () => {
  const css = `@theme static { --base: 1px; --alias: var(--base); }
    ${pulso} { --base: var(--alias); --exclusive: var(--missing); --exclusive: var(--missing); }
    ${fallback} { ${pulso} { --base: 2px; } }`;
  assert.deepEqual([...toDeclarationMap(css)], syntheticDefaults);
  const declarations = tokenCss.extractTokenDeclarations(css);
  assert.deepEqual(findDuplicates(declarations), ['--exclusive']);
  const defaults = tokenCss.effectiveDeclarations(declarations);
  assert.deepEqual(findUnresolvedAliases(defaults), []);
  assert.deepEqual(findAliasCycles(defaults), []);
  const scoped = tokenCss.effectiveDeclarations(declarations, { selector: pulso });
  assert.deepEqual(findUnresolvedAliases(scoped), ['--exclusive -> --missing']);
  assert.deepEqual(findAliasCycles(scoped), ['--base -> --alias -> --base']);
  const solid = tokenCss.effectiveDeclarations(declarations, { selector: pulso, conditions: [fallback] });
  assert.deepEqual(findUnresolvedAliases(solid), ['--exclusive -> --missing']);
  assert.deepEqual(findAliasCycles(solid), []);
});

test('Wave 1 geometry revalues exactly the approved steps regardless of paint support', () => {
  const values = geometry.map(([name, , value]) => [name, value]).sort();
  const names = new Set(values.map(([name]) => name));
  const retained = [
    ['--radius-none', '0px'],
    ['--radius-2xl', '19.2px'],
    ['--radius-full', '9999px'],
    ['--space-0', '0px'],
    ['--effect-grid-size', '32px'],
    ['--icon-stroke', '1.75'],
    ['--content-max', '1200px'],
    ['--container-footer-motto', '18ch'],
    ['--container-quote-pull', '40ch'],
    ['--section-min-height', '100dvh']
  ];
  for (const css of [themeSource, readFileSync(at('../dist/tokens.css'), 'utf8')]) {
    const overrides = tokenCss
      .extractTokenDeclarations(css)
      .filter(({ selector, name }) => selector && names.has(name));
    assert.deepEqual(overrides.map(({ name, value }) => [name, value]).sort(), values);
    for (const { selector, conditions } of overrides) {
      assert.equal(selector, pulso);
      assert.deepEqual(conditions, []);
    }
    for (const conditions of [[tokenCss.COLOR_MIX_SUPPORT], [fallback]]) {
      const effective = toDeclarationMap(css, { selector: pulso, conditions });
      for (const [name, value] of [...values, ...retained]) {
        assert.equal(effective.get(name), value, name);
      }
    }
  }
});

test('native aliases and the real Tailwind compiler use the scoped integer and fractional spacing steps', async () => {
  const utilities = [
    ['rounded-md', 'border-radius', 'var(--radius-md)'],
    ['size-10', 'width', 'var(--space-10)'],
    ['size-10', 'height', 'var(--space-10)'],
    ['min-h-12', 'min-height', 'var(--space-12)'],
    ['py-3', 'padding-block', 'var(--space-3)'],
    ['px-5.5', 'padding-inline', 'calc(var(--space-1) * 5.5)'],
    ['gap-2.5', 'gap', 'calc(var(--space-1) * 2.5)']
  ];
  const compiler = await compile(`${themeSource}\n@tailwind utilities;`);
  const compiled = compiler.build([...new Set(utilities.map(([candidate]) => candidate))]);
  const native = readFileSync(at('../dist/tokens.css'), 'utf8');
  for (const [candidate, property, value] of utilities) {
    const selector = candidate.replace('.', '\\.');
    assert.ok(compiled.split(`.${selector} {`)[1]?.split('}')[0]?.includes(`${property}: ${value};`), candidate);
  }
  for (const css of [compiled, native]) {
    const effective = toDeclarationMap(css, { selector: pulso });
    assert.equal(effective.get('--spacing'), 'var(--space-1)');
    for (const [name, , value] of geometry) {
      assert.equal(effective.get(name), value, name);
      if (name.startsWith('--space-')) {
        assert.equal(effective.get(name.replace('--space-', '--spacing-')), `var(${name})`, name);
      }
    }
  }
});

test('Wave 2 and T7 tokens resolve to the approved values only in Pulso', () => {
  const names = Object.keys(pulsoParityTokens);
  for (const [file, css] of [
    ['theme.css', themeSource],
    ['tokens.css', readFileSync(at('../dist/tokens.css'), 'utf8')]
  ]) {
    const defaults = toDeclarationMap(css);
    assert.deepEqual(
      names.filter((name) => defaults.has(name)),
      [],
      `${file}: no new Grafito defaults`
    );

    const scoped = toDeclarationMap(css, { selector: pulso });
    assert.deepEqual(
      Object.fromEntries(names.map((name) => [name, scoped.get(name)])),
      pulsoParityTokens,
      `${file}: approved Pulso values`
    );
    for (const { name, selector, conditions } of tokenCss.extractTokenDeclarations(css)) {
      if (Object.hasOwn(pulsoParityTokens, name)) {
        assert.equal(selector, pulso, name);
        assert.deepEqual(conditions, [], name);
      }
    }
    assert.equal(
      scoped
        .get('--mask-pulso-rail-edge')
        .replaceAll('var(--color-primitive-black)', scoped.get('--color-primitive-black')),
      'linear-gradient(90deg, transparent, #000000 12%, #000000 88%, transparent)',
      `${file}: rail mask resolves to opaque black at both stops`
    );
  }
});

test('#780: Pulso uses a guarded 93% canvas overlay; Grafito keeps the #728 level-2 recipe', () => {
  const role = '--color-surface-overlay';
  const levelTwo = 'var(--color-surface-2)';
  const canvas = 'var(--color-bg-canvas)';
  const modern = tokenCss.COLOR_MIX_SUPPORT;
  const mix = (base) => `color-mix(in srgb, ${base} 93%, transparent)`;
  for (const [file, css] of [
    ['theme.css', themeSource],
    ['tokens.css', readFileSync(at('../dist/tokens.css'), 'utf8')]
  ]) {
    const declarations = tokenCss.extractTokenDeclarations(css).filter(({ name }) => name === role);
    assert.deepEqual(
      declarations.map(({ selector, conditions, value }) => [selector, conditions, value]),
      [
        [null, [], levelTwo],
        [null, [modern], mix(levelTwo)],
        [pulso, [fallback], canvas],
        [pulso, [modern], mix(canvas)]
      ],
      `${file}: only the supported branch may be translucent`
    );
    for (const [selector, base] of [
      [null, levelTwo],
      [pulso, canvas]
    ]) {
      assert.equal(toDeclarationMap(css, { selector, conditions: [fallback] }).get(role), base);
      assert.equal(toDeclarationMap(css, { selector, conditions: [modern] }).get(role), mix(base));
    }
  }
});

const overlayInkRule = /:where\(\.eg-surface\.bg-surface-overlay\)\s*\{([^}]+)\}/;
const overlayLinkHoverRule =
  /@media\s*\(hover:\s*hover\)\s*\{\s*:where\(\.eg-surface\.bg-surface-overlay\) \.eg-link\.text-link-default:hover\s*\{([^}]+)\}\s*\}/;

test('#728: token CSS owns the overlay-only brand and plain Link hover aliases', () => {
  for (const [label, css] of [
    ['source', themeSource],
    ['native', readFileSync(at('../dist/tokens.css'), 'utf8')]
  ]) {
    const overlay = overlayInkRule.exec(css)?.[1];
    const hover = overlayLinkHoverRule.exec(css)?.[1];
    assert.ok(overlay, `${label}: scope brand ink to the shared Surface overlay classes`);
    assert.ok(hover, `${label}: scope Link ink to plain overlay links on hover-capable pointers`);
    assert.deepEqual(extractDeclarations(overlay), [
      { name: '--color-fg-brand-raised', value: 'var(--color-primitive-red-250)' },
      { name: '--color-fg-brand-default', value: 'var(--color-fg-brand-raised)' },
      { name: '--color-fg-brand-hover', value: 'var(--color-fg-brand-raised)' },
      { name: '--color-link-default', value: 'var(--color-fg-brand-raised)' },
      { name: '--color-link-hover', value: 'var(--color-primitive-red-200)' }
    ]);
    assert.deepEqual(extractDeclarations(hover), [{ name: '--color-link-default', value: 'var(--color-link-hover)' }]);
  }
});

test('WR-01/06: the scoped paint, focus and solid fallback survive compilation without leaking into Grafito', () => {
  const native = readFileSync(at('../dist/tokens.css'), 'utf8');
  const authored = {
    '--color-bg-canvas': 'var(--color-primitive-black)',
    '--color-surface-0': '#13070A',
    '--color-surface-1': '#200C12',
    '--color-surface-2': '#2C1119',
    '--color-surface-3': '#381822',
    '--color-fg-brand-raised': 'var(--color-primitive-red-250)',
    '--color-focus-ring': 'var(--color-primitive-white)',
    '--shadow-focus':
      '0 0 0 var(--focus-offset) var(--color-bg-canvas), 0 0 0 calc(var(--focus-offset) + var(--focus-width)) var(--color-focus-ring)',
    '--color-surface-pulso-card': 'color-mix(in srgb, var(--color-surface-1) 92%, transparent)',
    '--shadow-pulso-glow': '0 0 34px color-mix(in srgb, var(--color-primitive-red-neon) 28%, transparent)'
  };
  for (const css of [themeSource, native]) {
    const entries = tokenCss.extractTokenDeclarations(css);
    const scoped = entries.filter(({ selector }) => selector === pulso);
    const layout = ['--content-max', '--container-footer-motto', ...geometry.map(([name]) => name)];
    const paint = scoped.filter(
      ({ name }) =>
        !name.startsWith('--text-') &&
        !layout.includes(name) &&
        !Object.hasOwn(pulsoParityTokens, name) &&
        name !== '--color-surface-overlay' // #780: both overlay branches are asserted separately.
    );
    const modern = tokenCss.COLOR_MIX_SUPPORT;
    assert.equal(paint.length, 10, 'Pulso inherits the ambient base in both support branches');
    assert.deepEqual(Object.fromEntries(paint.map(({ name, value }) => [name, value])), authored);
    for (const { value, conditions } of paint) {
      assert.deepEqual(conditions, value.includes('color-mix(') ? [modern] : []);
    }
    assert.deepEqual(findDuplicates(entries), []);
    for (const conditions of [[modern], [fallback]]) {
      const effective = tokenCss.effectiveDeclarations(entries, { selector: pulso, conditions });
      assert.deepEqual(findUnresolvedAliases(effective), []);
      assert.deepEqual(findAliasCycles(effective), []);
    }
    const solid = toDeclarationMap(css, { selector: pulso, conditions: [fallback] });
    assert.equal(solid.has('--color-surface-pulso-card'), false);
    assert.equal(solid.has('--shadow-pulso-glow'), false);
    const defaults = toDeclarationMap(css);
    assert.equal(defaults.get('--color-bg-canvas'), 'var(--color-primitive-graphite-950)');
    assert.equal(defaults.get('--focus-offset'), '2px');
    assert.equal(defaults.get('--focus-width'), '2px');
    assert.equal(defaults.get('--text-body-default'), '12.8px');
    assert.equal(defaults.has('--color-surface-pulso-card'), false);
    assert.equal(defaults.has('--shadow-pulso-glow'), false);
    assert.deepEqual(toDeclarationMap(css, { selector: ':root[data-eg-register="unknown"]' }), defaults);
    assert.equal(scoped.length, 95, '#780: 93 scoped roles plus the alternate overlay branch and desktop revaluation');
  }
});

test('unscoped source and native CSS retain the approved byte baseline', () => {
  // Built from origin/main 1677c0c with the pinned toolchain, before adding the register.
  // Re-pinned for the var-based focus shadow (Pulso T2b) and the shared guarded overlay fill (#728).
  // Strip the register blocks and separately tested #668, #708, #726, #728 and #752 additions.
  const scopeBlock = ':root\\[data-eg-register="pulso"\\] \\{[^}]+\\}';
  const mixBranch = '@supports (?:not )?\\(color: color-mix\\(in srgb, black, transparent\\)\\)';
  const desktop = '@media \\(min-width: 961px\\)';
  const wrapped = `(?:${mixBranch}|${desktop}) \\{\\s*${scopeBlock}\\s*\\}`;
  const withoutPulso = (css) => css.replace(new RegExp(`\\n(?:\\n)?(?:${scopeBlock}|${wrapped})(?=\\n)`, 'g'), '');
  const layerAddition = /^(?: {2}\/\* --z-index-[a-z-]+ — [^\n]*\*\/\n)? {2}--z-index-[a-z-]+: \d+;\n/gm;
  const brandInkAddition =
    /^(?: {2}\/\* --color-primitive-red-250 — [^\n]*\*\/\n)? {2}--color-primitive-red-250: #FF7A93;\n/gm;
  const overlayInkAddition = new RegExp(
    String.raw`\n\n?(?:/\* #728: Scope ink to the existing Surface overlay recipe\. \*/\n)?${overlayInkRule.source}\n\n?${overlayLinkHoverRule.source}(?=\n)`
  );
  const microAddition =
    /^(?: {2}\/\* --text-micro — [^\n]*\*\/\n)? {2}--text-micro(?:--(?:line-height|font-weight|letter-spacing))?: [^;\n]+;\n/gm;
  const sha = (css) => {
    let payload = withoutPulso(css.replace(overlayInkAddition, ''))
      .replace(layerAddition, '')
      .replace(brandInkAddition, '')
      .replace(microAddition, '');
    for (const [name, value] of Object.entries(rowTypography)) {
      payload = payload.replace(`\n  ${name}: ${value};\n`, '\n');
    }
    return createHash('sha256').update(payload).digest('hex');
  };
  // #780: only the default overlay comment changes after stripping the Pulso blocks.
  assert.equal(sha(themeSource), 'bccb20da54d649d17a02fb89eff23d1c06c769ce0b22a72488ad20a230183496');
  assert.equal(
    sha(readFileSync(at('../dist/tokens.css'), 'utf8')),
    '2473e11f35065adc4ecb047d57f109abdcb799662f7d9ac67ae43581bc9d78f3'
  );
});

test('reset guard catches a global theme reset without rejecting the color reset', () => {
  assert.match('@theme static { --*: initial; }', globalReset);
  assert.doesNotMatch('@theme static { --color-*: initial; }', globalReset);
});

test('validator permits local fallbacks but still rejects missing required references', () => {
  assert.deepEqual(findUnresolvedAliases(extractDeclarations(':root { --a: var(--external, 12px); }')), []);
  assert.deepEqual(findUnresolvedAliases(extractDeclarations(':root { --a: var(--external, var(--missing)); }')), [
    '--a -> --missing'
  ]);
});

test('validator rejects duplicates, missing targets, cycles, and drifted artifacts', () => {
  const duplicates = extractDeclarations(':root {\n  --a: 1px;\n  --a: 2px;\n}');
  assert.deepEqual(findDuplicates(duplicates), ['--a']);

  const missing = extractDeclarations(':root {\n  --a: var(--b);\n}');
  assert.deepEqual(findUnresolvedAliases(missing), ['--a -> --b']);

  const cyclic = extractDeclarations(':root {\n  --a: var(--b);\n  --b: var(--a);\n}');
  assert.ok(findAliasCycles(cyclic).length > 0, 'cycle must be reported');

  const drifted = compareParity(':root {\n  --a: 2px;\n}', ':root {\n  --a: 1px;\n}');
  assert.equal(drifted.ok, false);
  assert.deepEqual(drifted.changed, ['--a: 1px -> 2px']);
});

test('HomeTemplate vignette is the exact owner-approved root token', () => {
  const values = extractDeclarations(rootBlock).filter(({ name }) => name === '--gradient-vignette');
  assert.equal(values.length, 1);
  assert.equal(
    values[0]?.value,
    'radial-gradient(ellipse 120% 90% at 50% 45%, transparent 35%, rgba(0, 0, 0, 0.55) 75%, rgba(0, 0, 0, 0.92) 100%)'
  );
});

test('ScrollReveal wipe timing is the owner-approved 800ms root token', () => {
  const declarations = extractDeclarations(rootBlock);
  const values = declarations.filter(({ name }) => name === '--duration-wipe');
  assert.equal(values.length, 1);
  assert.equal(values[0]?.value, '800ms');
  // Existing reveal timing remains unchanged.
  assert.equal(declarations.find(({ name }) => name === '--duration-reveal')?.value, '560ms');
});

// The DS ships one dark theme: native scrollbars, form controls and other UA chrome must render dark too.
test('theme.css declares a dark color scheme on :root and the compiled artifact ships it', () => {
  assert.match(rootBlock, /^\s*color-scheme:\s*dark;/m, ':root declares color-scheme: dark');
  const artifact = readFileSync(at('../dist/tokens.css'), 'utf8');
  assert.match(artifact, /:root\s*\{[^}]*color-scheme:\s*dark/, 'dist/tokens.css ships color-scheme: dark on :root');
});
