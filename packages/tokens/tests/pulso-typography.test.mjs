import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { compile } from 'tailwindcss';
import {
  COLOR_MIX_SUPPORT,
  extractTokenDeclarations,
  PULSO_SELECTOR,
  toDeclarationMap
} from '../scripts/token-css.mjs';
import { composite, contrast } from './fixtures/contrast.mjs';
import { pulsoParityTokens } from './fixtures/pulso-parity.mjs';

const theme = readFileSync(new URL('../src/theme.css', import.meta.url), 'utf8');
const native = readFileSync(new URL('../dist/tokens.css', import.meta.url), 'utf8');
const branches = [[], [COLOR_MIX_SUPPORT], [COLOR_MIX_SUPPORT.replace('@supports ', '@supports not ')]];
const heroDesktop = '@media (min-width: 961px)';
const heroDesktopSize = 'clamp(52px, min(8.5vw, 10.5svh), 140px)';

// Approved #612 steps, including the 2 December amendment. The app column preserves #218.
const sizes = [
  ['display-hero', '44.8px', '56px'],
  ['display-show', '76.8px', '96px'],
  ['display-pro', '51.2px', '64px'],
  ['display-stat', '28.8px', '36px'],
  ['display-stat-sm', '22.4px', '28px'],
  ['heading-section', '32px', 'clamp(36px, 3.6vw, 56px)'],
  ['heading-small', '19.2px', '24px'],
  ['body-large', '16px', '20px'],
  ['body-default', '12.8px', '16px'],
  ['body-muted', '16px', '20px'],
  ['label-default', '11.2px', '14px'],
  ['label-eyebrow', '11.2px', '14px'],
  ['meta', '11.2px', '14px'],
  ['cta-label', '12.8px', '16px'],
  ['code', '11.2px', '14px'],
  ['title-section', 'clamp(32px, 4.48vw, 51.2px)', 'clamp(40px, 5.6vw, 64px)'],
  ['title-hero', 'clamp(48px, 7.2vw, 112px)', 'clamp(60px, 9vw, 140px)'],
  ['title-show', 'clamp(44.8px, 6.56vw, 105.6px)', 'clamp(56px, 8.2vw, 132px)'],
  ['title-display', 'clamp(51.2px, 7.68vw, 131.2px)', 'clamp(64px, 9.6vw, 164px)'],
  ['countdown-md', 'clamp(41.6px, 4.8vw, 76.8px)', 'clamp(52px, 6vw, 96px)'],
  ['countdown-sm', 'clamp(28.8px, 3.2vw, 44.8px)', 'clamp(36px, 4vw, 56px)'],
  ['quote-pull', 'clamp(15.2px, 1.36vw, 18.4px)', 'clamp(19px, 1.7vw, 23px)'],
  ['quote-display', 'clamp(38.4px, 4.96vw, 80px)', 'clamp(48px, 6.2vw, 100px)']
];
const leading = [
  ['--text-label-eyebrow--line-height', '1.2', '1.55'],
  ['--text-cta-label--line-height', '1.2', '1']
];

test('WTS-01/05: Grafito and unknown registers retain every app step', () => {
  for (const css of [theme, native]) {
    for (const selector of [null, ':root[data-eg-register=""]', ':root[data-eg-register="future"]']) {
      for (const conditions of [[], [heroDesktop]]) {
        const app = toDeclarationMap(css, { selector, conditions });
        // #708 adds nine register-independent layers, #726 adds red-250, and #752 adds four micro declarations.
        assert.equal(app.size, 334);
        for (const [recipe, appSize] of sizes) {
          assert.equal(app.get(`--text-${recipe}`), appSize, recipe);
        }
        for (const [name, value] of leading) {
          assert.equal(app.get(name), value, name);
        }
        assert.equal(app.get('--content-max'), '1024px');
        assert.equal(app.get('--text-label-eyebrow'), '11.2px');
      }
    }
  }
});

test('WTS-02/03: both CSS exports declare exactly the amended Pulso typography and desktop Hero rule', () => {
  const base = [
    ...sizes.map(([recipe, , size]) => [`--text-${recipe}`, size]),
    ...leading.map(([name, , value]) => [name, value]),
    ...Object.entries(pulsoParityTokens).filter(([name]) => name.startsWith('--text-'))
  ];
  for (const css of [theme, native]) {
    const scoped = extractTokenDeclarations(css).filter(
      ({ selector, name }) => selector !== null && name.startsWith('--text-')
    );
    const always = scoped.filter(({ conditions }) => conditions.length === 0);
    assert.deepEqual(always.map(({ name, value }) => [name, value]).sort(), base.toSorted());
    assert.deepEqual(
      scoped
        .filter(({ conditions }) => conditions.length !== 0)
        .map(({ name, value, conditions }) => [name, value, conditions]),
      [['--text-title-hero', heroDesktopSize, [heroDesktop]]]
    );
    for (const { selector } of scoped) {
      assert.equal(selector, PULSO_SELECTOR);
    }
    for (const conditions of branches) {
      const narrow = toDeclarationMap(css, { selector: PULSO_SELECTOR, conditions });
      const desktop = toDeclarationMap(css, { selector: PULSO_SELECTOR, conditions: [...conditions, heroDesktop] });
      for (const [name, value] of base) {
        assert.equal(narrow.get(name), value, name);
        assert.equal(desktop.get(name), name === '--text-title-hero' ? heroDesktopSize : value, name);
      }
    }
  }
});

test('WTS-04: both CSS exports publish a 1200px Pulso cap independent of paint support', () => {
  for (const css of [theme, native]) {
    const widths = extractTokenDeclarations(css).filter(({ name }) => name === '--content-max');
    assert.deepEqual(
      widths.map(({ selector, conditions, value }) => [selector, conditions, value]),
      [
        [null, [], '1024px'],
        [PULSO_SELECTOR, [], '1200px']
      ]
    );
  }
});

test('FT5-01/04: the Footer motto measure exists once and only on the Pulso root', () => {
  for (const css of [theme, native]) {
    const measures = extractTokenDeclarations(css)
      .filter(({ name }) => name === '--container-footer-motto')
      .map(({ selector, conditions, value }) => [selector, conditions, value]);
    assert.deepEqual(measures, [[PULSO_SELECTOR, [], '18ch']]);
  }
});

test('the real Tailwind compiler keeps one utility name and the same companion references', async () => {
  const compiler = await compile(`${theme}\n@tailwind utilities;`);
  const css = compiler.build(sizes.map(([recipe]) => `text-${recipe}`));
  for (const [recipe] of sizes) {
    const name = `--text-${recipe}`;
    const rule = css.match(new RegExp(`\\.text-${recipe} \\{([^}]+)\\}`))?.[1];
    assert.ok(rule?.includes(`font-size: var(${name});`), recipe);
    for (const field of ['line-height', 'font-weight', 'letter-spacing']) {
      assert.ok(rule?.includes(`${field}: var(`) && rule.includes(`${name}--${field}`), `${recipe} ${field}`);
    }
  }
  assert.equal(toDeclarationMap(css, { selector: PULSO_SELECTOR }).get('--content-max'), '1200px');
});

test('Pulso neutral and raised ink, control boundaries and focus keep contrast at the approved sizes', () => {
  const map = toDeclarationMap(theme, { selector: PULSO_SELECTOR, conditions: [COLOR_MIX_SUPPORT] });
  const resolve = (name) => map.get(name)?.replace(/var\((--[\w-]+)\)/g, (_, target) => resolve(target));
  const tint = resolve('--color-surface-3');
  const white = resolve('--color-fg-default');
  const sheen = Number(resolve('--gradient-sheen').match(/rgba\(255, 255, 255, ([\d.]+)\)/)[1]);
  // #780: measure the actual overlay mix; its base is no longer level 2.
  const overlayMix = /^color-mix\(in srgb, (#[\da-f]{6}) ([\d.]+)%, transparent\)$/i.exec(
    resolve('--color-surface-overlay')
  );
  assert.ok(overlayMix, 'expected the sRGB overlay mix');
  const overlay = composite(overlayMix[1], Number(overlayMix[2]) / 100, white);
  const painted = [tint, composite(white, sheen, tint), overlay];
  for (const [recipe, ink] of [
    ['body-default', '--color-fg-default'],
    ['label-default', '--color-fg-secondary'],
    ['meta', '--color-fg-brand-raised'],
    ['cta-label', '--color-fg-default'],
    ['quote-pull', '--color-fg-secondary'],
    ['title-display', '--color-fg-default']
  ]) {
    const approved = sizes.find(([name]) => name === recipe)[2];
    assert.equal(resolve(`--text-${recipe}`), approved, recipe);
    const floor = Number.parseFloat(approved.replace('clamp(', ''));
    const weight = Number(resolve(`--text-${recipe}--font-weight`));
    const minimum = floor >= 24 || (floor >= 18.667 && weight >= 700) ? 3 : 4.5;
    for (const background of painted) {
      assert.ok(contrast(resolve(ink), background) >= minimum, recipe);
    }
  }
  assert.ok(contrast(resolve('--color-fg-on-flood'), resolve('--color-bg-flood')) >= 4.5);
  for (const background of [...painted, resolve('--color-control-well')]) {
    assert.ok(contrast(resolve('--color-control-boundary'), background) >= 3, 'control border');
    assert.ok(contrast(resolve('--color-focus-ring'), background) >= 3, 'focus ring');
  }
});
