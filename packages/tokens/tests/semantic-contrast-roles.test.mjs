import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { compile } from 'tailwindcss';
import {
  COLOR_MIX_SUPPORT,
  extractGroupedDeclarations,
  PULSO_SELECTOR,
  toDeclarationMap
} from '../scripts/token-css.mjs';
import { assertRatio, composite, contrast } from './fixtures/contrast.mjs';

// Issue #425: the owner approved these aliases, not new values. Expectations live
// in tests; theme.css remains the only manual source of production token values.
const at = (path) => fileURLToPath(new URL(path, import.meta.url));
const themeSource = readFileSync(at('../src/theme.css'), 'utf8');
const nativeCss = readFileSync(at('../dist/tokens.css'), 'utf8');
const source = toDeclarationMap(themeSource);
const native = toDeclarationMap(nativeCss);
const groups = extractGroupedDeclarations(themeSource);

const roles = [
  ['--color-app-page', '--color-surface-0', '#141518'],
  ['--color-app-card', '--color-surface-1', '#1B1C20'],
  ['--color-app-card-header', '--color-surface-2', '#232428'],
  ['--color-app-inset', '--color-surface-0', '#141518'],
  ['--color-control-well', '--color-surface-0', '#141518'],
  ['--color-control-boundary', '--color-border-control', '#7A7B81'],
  ['--color-state-selected', '--color-action-primary-solid-bg', '#FF0036'],
  ['--color-on-selected', '--color-action-primary-solid-fg', '#000000'],
  ['--color-state-selected-surface', '--color-surface-3', '#2D2E33'],
  ['--color-link-default', '--color-fg-brand-raised', '#FF0036'],
  ['--color-link-hover', '--color-primitive-red-200', '#FF8FA6'],
  [
    '--gradient-state-selected',
    '--gradient-btn-primary',
    'linear-gradient(180deg, #FF2D57 0%, #FF0036 52%, #EE0031 100%)'
  ],
  [
    '--shadow-state-selected',
    '--shadow-btn-primary',
    'inset 0 1px 0 rgba(255, 255, 255, 0.38), inset 0 -1px 0 rgba(0, 0, 0, 0.28), 0 1px 2px rgba(0, 0, 0, 0.6), 0 8px 22px -8px rgba(255, 0, 54, 0.7)'
  ],
  ['--shadow-state-indicator', '--shadow-glow-base', '0 4px 20px 0 rgba(255, 0, 54, 0.15)']
];

// Pin the referenced declarations and their transitive primitives, as well as the
// existing segmented border/tint role selected in D3. No new D3 token is needed.
const existing = [
  ['--color-surface-0', 'var(--color-primitive-graphite-950)'],
  ['--color-surface-1', 'var(--color-primitive-graphite-900)'],
  ['--color-surface-2', 'var(--color-primitive-graphite-850)'],
  ['--color-surface-3', 'var(--color-primitive-graphite-750)'],
  ['--color-primitive-graphite-950', '#141518'],
  ['--color-primitive-graphite-900', '#1B1C20'],
  ['--color-primitive-graphite-850', '#232428'],
  ['--color-primitive-graphite-750', '#2D2E33'],
  ['--color-border-control', 'var(--color-primitive-graphite-500)'],
  ['--color-primitive-graphite-500', '#7A7B81'],
  ['--color-action-primary-solid-bg', 'var(--color-primitive-red-neon)'],
  ['--color-action-primary-solid-fg', 'var(--color-primitive-black)'],
  ['--color-fg-brand-raised', 'var(--color-primitive-red-neon)'],
  ['--color-primitive-red-neon', '#FF0036'],
  ['--color-primitive-black', '#000000'],
  ['--color-primitive-red-200', '#FF8FA6'],
  ['--color-border-brand', 'var(--color-alpha-red-45)'],
  ['--color-alpha-red-45', 'rgba(255, 0, 54, 0.45)'],
  ['--gradient-btn-primary', 'linear-gradient(180deg, #FF2D57 0%, #FF0036 52%, #EE0031 100%)'],
  [
    '--shadow-btn-primary',
    'inset 0 1px 0 rgba(255, 255, 255, 0.38), inset 0 -1px 0 rgba(0, 0, 0, 0.28), 0 1px 2px rgba(0, 0, 0, 0.6), 0 8px 22px -8px rgba(255, 0, 54, 0.7)'
  ],
  ['--shadow-glow-base', '0 4px 20px 0 rgba(255, 0, 54, 0.15)']
];

function resolveValue(declarations, name, visited = new Set()) {
  assert.ok(!visited.has(name), `cycle resolving ${name}`);
  const value = declarations.get(name);
  assert.notEqual(value, undefined, `missing ${name}`);
  const next = new Set(visited).add(name);
  return value.replace(/var\(\s*(--[\w-]+)\s*\)/g, (_, target) => resolveValue(declarations, target, next));
}

for (const [name, target, value] of roles) {
  test(`source publishes ${name} as its approved alias`, () => {
    assert.equal(source.get(name), `var(${target})`);
    assert.equal(resolveValue(source, name), value);
    const entries = groups.filter((entry) => entry.name === name);
    assert.equal(entries.length, 1, `${name} is declared exactly once`);
    assert.equal(entries[0].group, name.startsWith('--color-') ? 'theme' : 'root');
  });

  test(`native CSS publishes ${name} as its approved alias`, () => {
    assert.equal(native.get(name), `var(${target})`);
    assert.equal(resolveValue(native, name), value);
  });
}

test('referenced existing values and D3 brand border are unchanged in both CSS exports', () => {
  for (const [name, value] of existing) {
    assert.equal(source.get(name), value, `source ${name}`);
    assert.equal(native.get(name), value, `native ${name}`);
  }
});

test('red-250 is the approved static brand primitive in both CSS exports (#726, #727)', () => {
  const name = '--color-primitive-red-250';
  assert.deepEqual(
    groups.filter((entry) => entry.name === name),
    [{ name, value: '#FF7A93', group: 'theme' }]
  );
  assert.equal(native.get(name), '#FF7A93');
});

test('Tailwind generates background, text and border utilities for color roles and red-250', async () => {
  const names = [
    ...roles.map(([name]) => name).filter((name) => name.startsWith('--color-')),
    '--color-primitive-red-250'
  ];
  const candidates = names.flatMap((name) => {
    const suffix = name.slice('--color-'.length);
    return [`bg-${suffix}`, `text-${suffix}`, `border-${suffix}`];
  });
  const compiler = await compile(`${themeSource}\n@tailwind utilities;`);
  const css = compiler.build(candidates);
  for (const name of names) {
    const suffix = name.slice('--color-'.length);
    for (const [prefix, property] of [
      ['bg', 'background-color'],
      ['text', 'color'],
      ['border', 'border-color']
    ]) {
      const selector = `${prefix}-${suffix}`;
      const block = css.match(new RegExp(`\\.${selector}\\s*\\{([^}]*)\\}`))?.[1];
      assert.ok(block, `missing .${selector}`);
      assert.match(block, new RegExp(`${property}:\\s*var\\(${name}\\)`), selector);
    }
  }
});

test('approved solid color contrast evidence reproduces from source aliases', () => {
  const value = (name) => resolveValue(source, name);
  const surfaces = [
    '--color-app-page',
    '--color-app-card',
    '--color-app-card-header',
    '--color-state-selected-surface'
  ];
  const white = value('--color-fg-default');
  const muted = value('--color-fg-muted');
  for (const [name, whiteRatio, mutedRatio] of [
    ['--color-app-page', 18.26, 7.17],
    ['--color-app-card', 17.02, 6.69],
    ['--color-app-card-header', 15.5, 6.09],
    ['--color-app-inset', 18.26, 7.17],
    ['--color-control-well', 18.26, 7.17],
    ['--color-state-selected-surface', 13.55, 5.32]
  ]) {
    assertRatio(white, value(name), whiteRatio);
    assertRatio(muted, value(name), mutedRatio);
  }
  for (const [name, ratios] of [
    ['--color-control-boundary', [4.33, 4.04, 3.68, 3.21]],
    ['--color-state-selected', [4.61, 4.3, 3.92, 3.42]],
    ['--color-link-default', [4.61, 4.3, 3.92, 3.42]],
    ['--color-link-hover', [8.46, 7.89, 7.18, 6.28]]
  ]) {
    surfaces.forEach((surface, index) => assertRatio(value(name), value(surface), ratios[index]));
  }
  assertRatio(value('--color-on-selected'), value('--color-state-selected'), 5.31);
  assertRatio(value('--color-state-selected-surface'), value('--color-control-well'), 1.35);
});

test('approved selected gradient stop contrast evidence reproduces without rounding intermediate values', () => {
  const gradient = resolveValue(source, '--gradient-state-selected');
  const stops = [...gradient.matchAll(/#[\da-f]{6}\b/gi)].map(([hex]) => hex);
  assert.equal(stops.length, 3);
  const ink = resolveValue(source, '--color-on-selected');
  [5.76, 5.31, 4.68].forEach((ratio, index) => assertRatio(ink, stops[index], ratio));
  assertRatio(stops[2], resolveValue(source, '--color-state-selected-surface'), 3.02);
});

for (const [label, css] of [
  ['source', themeSource],
  ['native', nativeCss]
]) {
  test(`${label}: Pulso uses the warm ambient base without changing Grafito`, () => {
    const app = toDeclarationMap(css);
    assert.equal(resolveValue(app, '--color-ambient-bg'), '#060103', 'Grafito ambient');
    assert.equal(resolveValue(app, '--color-bg-canvas'), '#141518', 'Grafito document canvas');
    for (const conditions of [[], [COLOR_MIX_SUPPORT], [COLOR_MIX_SUPPORT.replace('@supports ', '@supports not ')]]) {
      const scoped = toDeclarationMap(css, { selector: PULSO_SELECTOR, conditions });
      assert.equal(resolveValue(scoped, '--color-ambient-bg'), '#060103', 'Pulso ambient');
      assert.equal(resolveValue(scoped, '--color-bg-canvas'), '#000000', 'Pulso document canvas');
    }
  });

  test(`${label}: Pulso text, boundaries and focus meet the approved contrast matrix`, () => {
    const scoped = toDeclarationMap(css, { selector: PULSO_SELECTOR, conditions: [COLOR_MIX_SUPPORT] });
    const value = (name) => resolveValue(scoped, `--${name}`);
    const black = value('color-bg-canvas');
    const white = value('color-primitive-white');
    assert.equal(black, '#000000', 'WR-02: document canvas');
    assert.equal(value('color-fg-brand-raised'), '#FF7A93', 'Pulso raised brand ink');
    assert.equal(value('color-link-default'), '#FF7A93', 'default links follow the Pulso raised role');
    const sheen = Number(/rgba\(255, 255, 255, ([\d.]+)\)/.exec(value('gradient-sheen'))?.[1]);
    assert.equal(sheen, 0.045);
    const raised = (paint) => composite(white, sheen, paint);
    const [well, level1, level2, level3] = [0, 1, 2, 3].map((level) => value(`color-surface-${level}`));
    const mixOver = (name, backdrop) => {
      const match = /^color-mix\(in srgb, (#[\da-f]{6}) ([\d.]+)%, transparent\)$/i.exec(value(name));
      assert.ok(match, `${name}: expected the approved form`);
      return composite(match[1], Number(match[2]) / 100, backdrop);
    };
    const card = 'color-surface-pulso-card';
    const overlay = 'color-surface-overlay';
    const inks = [
      'fg-default',
      'fg-secondary',
      'fg-muted',
      'link-default',
      'status-danger',
      'focus-ring',
      'control-boundary'
    ].map((name) => value(`color-${name}`));
    for (const [background, ratios] of [
      [black, [21, 13.08, 8.25, 8.46, 7.46, 21, 4.98]],
      [well, [19.77, 12.31, 7.76, 7.96, 7.03, 19.77, 4.69]],
      [raised(well), [18.22, 11.35, 7.16, 7.34, 6.48, 18.22, 4.32]],
      [raised(level1), [16.96, 10.56, 6.66, 6.83, 6.03, 16.96, 4.02]],
      [raised(level2), [15.65, 9.74, 6.15, 6.3, 5.56, 15.65, 3.71]],
      [raised(level3), [14.06, 8.75, 5.52, 5.66, 5.0, 14.06, 3.33]],
      [raised(mixOver(card, black)), [17.22, 10.72, 6.76, 6.93, 6.12, 17.22, 4.08]],
      [raised(mixOver(card, white)), [13.54, 8.43, 5.32, 5.45, 4.81, 13.54, 3.21]],
      // #780: the shared Pulso overlay mixes the black canvas instead of level 2.
      [mixOver(overlay, black), [21, 13.08, 8.25, 8.46, 7.46, 21, 4.98]],
      [mixOver(overlay, white), [18.76, 11.68, 7.37, 7.55, 6.67, 18.76, 4.45]]
    ]) {
      inks.forEach((ink, index) => {
        assertRatio(ink, background, ratios[index]);
        assert.ok(contrast(ink, background) >= (index < 5 ? 4.5 : 3));
      });
    }
    const neon = value('color-primitive-red-neon');
    assert.ok(contrast(neon, raised(level1)) < 4.5, 'small neon ink is not raised ink');
    assertRatio(neon, black, 5.31);
    assertRatio(value('color-fg-on-flood'), value('color-bg-flood'), 5.31);
    assert.ok(contrast(value('color-focus-ring-inverse'), value('color-bg-flood')) >= 3);
  });

  test(`${label}: Wave 1 white focus meets 3:1 on the specified adjacent dark and red paints`, () => {
    const app = toDeclarationMap(css);
    assert.equal(resolveValue(app, '--color-focus-ring'), '#FF0036');
    assert.equal(resolveValue(app, '--color-focus-ring-inverse'), '#FFFFFF');
    assert.equal(resolveValue(app, '--shadow-focus'), '0 0 0 2px #141518, 0 0 0 4px #FF0036');

    for (const conditions of [[COLOR_MIX_SUPPORT], [COLOR_MIX_SUPPORT.replace('@supports ', '@supports not ')]]) {
      const scoped = toDeclarationMap(css, { selector: PULSO_SELECTOR, conditions });
      const value = (name) => resolveValue(scoped, `--${name}`);
      const ring = value('color-focus-ring');
      const gap = value('color-bg-canvas');
      const red = value('color-bg-flood');
      const white = value('color-primitive-white');
      assert.equal(scoped.get('--color-focus-ring'), 'var(--color-primitive-white)');
      assert.equal(scoped.get('--color-focus-ring-inverse'), app.get('--color-focus-ring-inverse'));
      assert.equal(value('focus-width'), '2px');
      assert.equal(value('focus-offset'), '2px');
      assert.equal(value('shadow-focus'), '0 0 0 2px #000000, 0 0 0 calc(2px + 2px) #FFFFFF');

      // Reference paints are evidence only, not a Wave 1 Material recipe.
      const brightestStop = (name) => {
        const stops = value(name).match(/#[\da-f]{6}\b/gi);
        assert.equal(stops?.length, 3);
        return stops.reduce((brightest, stop) => (contrast(ring, stop) < contrast(ring, brightest) ? stop : brightest));
      };
      for (const [paint, ratio] of [
        [gap, 21],
        ['#0A0A0A', 19.8],
        ['#1A1A1A', 17.4],
        [composite(white, 0.08, gap), 18.36],
        [composite(white, 0.08, red), 3.86],
        [composite('#0A0A0A', 0.55, white), 4.4],
        [red, 3.96],
        ['#FF335E', 3.57],
        [brightestStop('gradient-btn-primary'), 3.64],
        [brightestStop('gradient-btn-primary-hover'), 3.25]
      ]) {
        assertRatio(ring, paint, ratio);
        assert.ok(contrast(ring, paint) >= 3);
      }
      assertRatio(gap, red, 5.31);
      const glassOverWhite = composite(white, 0.08, white);
      assertRatio(ring, glassOverWhite, 1);
      assert.ok(contrast(ring, glassOverWhite) < 3, 'a black separator does not fix a white outer backdrop');
    }
  });
}

test('the shadow-focus utility reads the focus roles at runtime so register overrides reach every component', async () => {
  const compiler = await compile(`${themeSource}\n@tailwind utilities;`);
  const block = compiler.build(['shadow-focus']).match(/\.shadow-focus\s*\{([^}]*)\}/)?.[1];
  assert.ok(block, 'missing .shadow-focus');
  assert.match(block, /var\(--color-bg-canvas\)/, 'gap color follows the register canvas');
  assert.match(block, /var\(--color-focus-ring\)/, 'ring color follows the register focus role');
  assert.doesNotMatch(block, /#141518|#FF0036/i, 'no Grafito literal is inlined into the utility');
});
