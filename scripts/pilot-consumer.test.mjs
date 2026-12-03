import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { readPackedFile } from '../packages/cli/src/release.mjs';
import { composite, contrast } from '../packages/tokens/tests/fixtures/contrast.mjs';
import { chromePath, withBuiltDocs, withPilotBrowser } from './lib/pilot-browser.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const script = fileURLToPath(new URL('./pilot-consumer.mjs', import.meta.url));

function run(env = {}) {
  return spawnSync(process.execPath, [script], {
    cwd: root,
    encoding: 'utf8',
    timeout: 300_000,
    maxBuffer: 8 * 1024 * 1024,
    env: { ...process.env, ...env }
  });
}

function report(output) {
  const line = output.split('\n').find((item) => item.startsWith('PILOT_REPORT '));
  assert.ok(line, `missing report: ${output}`);
  return JSON.parse(line.slice('PILOT_REPORT '.length));
}

test('isolated tarball consumer builds both documented modes and the public page', { timeout: 300_000 }, () => {
  const result = run();
  assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
  assert.equal(result.stderr, '');
  const data = report(result.stdout);
  assert.equal(existsSync(data.temporary), false, 'temporary consumer must be removed');
  for (const name of ['tokens', 'ui', 'effects']) {
    assert.match(data.packages[name].specifier, /^file:.*\.tgz$/);
    assert.ok(!data.packages[name].realpath.startsWith(`${root}/`));
    assert.ok(data.packages[name].version);
  }
  assert.match(data.html, /class="[^"]*eg-web-template/);
  assert.equal((data.html.match(/class="[^"]*eg-web-section/g) ?? []).length, 2);
  for (const marker of ['eg-tabs', 'eg-chip-group', 'eg-field', 'eg-notice', 'eg-list-item']) {
    assert.ok(data.html.includes(marker), `rendered HTML missing ${marker}`);
  }
  assert.equal((data.html.match(/<main\b/g) ?? []).length, 1);
  for (const mode of ['tailwind', 'native']) {
    assert.ok(data.builds[mode].cssBytes > 0);
    assert.ok(data.builds[mode].jsBytes > 0);
    assert.equal(data.builds[mode].themeBlock, false);
    for (const marker of [
      'eg-web-template',
      'eg-web-section',
      'eg-tabs',
      'eg-chip-group',
      'eg-field',
      'eg-notice',
      'eg-list-item'
    ]) {
      assert.ok(data.builds[mode].markers.includes(marker), `${mode} missing ${marker}`);
    }
  }
});

test('preview serves both builds and removes its temporary app when stopped', { timeout: 300_000 }, async (t) => {
  const child = spawn(process.execPath, [script, '--serve'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
  let output = '';
  let errors = '';
  child.stdout.on('data', (chunk) => {
    output += chunk;
  });
  child.stderr.on('data', (chunk) => {
    errors += chunk;
  });
  const finished = new Promise((resolve) => child.once('close', (code) => resolve(code)));
  try {
    for (const port of [4173, 4174]) {
      let response;
      for (let attempt = 0; attempt < 1500; attempt++) {
        if (child.exitCode !== null) {
          break;
        }
        try {
          response = await fetch(`http://127.0.0.1:${port}/`);
          break;
        } catch {
          await delay(100);
        }
      }
      assert.ok(response?.ok, `preview ${port} unavailable: ${output}\n${errors}`);
      const origin = `http://127.0.0.1:${port}`;
      assert.match(await response.text(), /^<!doctype html>\s*<html lang="en">/i);
      assert.match(await (await fetch(`${origin}/pulso.html`)).text(), /<html lang="en" data-eg-register="pulso">/);
      assert.match(
        await (await fetch(`${origin}/unknown-register.html`)).text(),
        /<html lang="en" data-eg-register="future">/
      );
    }
    await t.test(
      'computed register behavior in a browser',
      { skip: !existsSync(chromePath) && 'Chrome not installed' },
      async (browser) => {
        const { temporary } = report(output);
        await withPilotBrowser(temporary, async (driver) => {
          browser.diagnostic(driver.product);
          for (const [mode, port] of [
            ['tailwind', 4173],
            ['native', 4174]
          ]) {
            const origin = `http://127.0.0.1:${port}`;
            await checkRegister(browser, driver, mode, origin);
            await checkTypography(browser, driver, mode, origin, temporary);
          }
          const docs = resolve(root, 'storybook-static');
          await browser.test(
            'built Foundations switch follows the preview root',
            {
              skip: !existsSync(resolve(docs, 'iframe.html')) && 'Run pnpm storybook-build first'
            },
            () => withBuiltDocs(docs, (origin) => checkFoundations(driver, origin))
          );
        });
      }
    );
  } finally {
    child.kill('SIGTERM');
    await finished;
  }
  const temporary = output.match(/^PILOT_TEMP (.+)$/m)?.[1];
  assert.ok(temporary, output);
  assert.equal(existsSync(temporary), false);
});

async function checkFoundations({ page, evaluate }, origin) {
  for (const [doc, width, height, specimen] of [
    ['color', 390, 844, '[data-token="--color-bg-canvas"] [data-view="preview"]'],
    ['material', 1440, 900, '.eg-docs-register-scene'],
    ['typography', 390, 844, '[data-recipe="body-default"]'],
    ['layout', 1440, 900, '.eg-docs-layout-column']
  ]) {
    await page('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    const result = await page('Page.navigate', {
      url: `${origin}/iframe.html?id=foundations-${doc}--docs&viewMode=docs`
    });
    assert.equal(result.errorText, undefined);
    const control = '.eg-docs-register select';
    for (let attempt = 0; attempt < 100; attempt++) {
      if (await evaluate(`Boolean(document.querySelector('${control}'))`)) {
        break;
      }
      await delay(50);
    }
    const read = () =>
      evaluate(`(() => {
      const specimen = document.querySelector('${specimen}');
      const text = (selector) => document.querySelector(selector)?.textContent;
      const css = getComputedStyle(specimen);
      if ('${doc}' === 'typography') {
        const section = getComputedStyle(document.querySelector('.eg-heading.text-title-section'));
        return [css.fontSize, text('[data-type-caption="body-default"]'), text('[data-type-caption="label-eyebrow"]'), section.fontSize];
      }
      if ('${doc}' === 'layout') return [css.getPropertyValue('--content-max').trim(), text('[data-layout-value="content-max"]'), text('[data-layout-value="gutter"]')];
      return css.backgroundColor;
    })()`);
    const app = await read();
    const select = async (key, windowsVirtualKeyCode) => {
      await evaluate(`document.querySelector('${control}').focus()`);
      const event = { key, code: key, windowsVirtualKeyCode };
      await page('Input.dispatchKeyEvent', { ...event, type: 'rawKeyDown' });
      await page('Input.dispatchKeyEvent', { ...event, type: 'keyUp' });
    };
    await select('ArrowDown', 40);
    assert.equal(await evaluate("document.documentElement.getAttribute('data-eg-register')"), 'pulso', doc);
    const pulso = await read();
    if (doc === 'typography') {
      assert.deepEqual(app, [
        '12.8px',
        '12.8px / 1.6 · 500 · tracking 0',
        '11.2px / 1.2 · 700 · tracking 0.12em',
        '32px'
      ]);
      assert.deepEqual(pulso, ['16px', '16px / 1.6 · 500 · tracking 0', '14px / 1.55 · 700 · tracking 0.12em', '40px']);
    } else if (doc === 'layout') {
      assert.deepEqual(app, ['1024px', '1024px', 'clamp(12.8px, 3.2vw, 32px)']);
      assert.deepEqual(pulso, ['1200px', '1200px', 'clamp(16px, 4vw, 40px)']);
    } else {
      assert.equal(app, 'rgb(20, 21, 24)', doc);
      assert.equal(pulso, 'rgb(0, 0, 0)', doc);
    }
    await select('ArrowUp', 38);
    assert.equal(await evaluate("document.documentElement.getAttribute('data-eg-register')"), null, doc);
    assert.deepEqual(await read(), app, doc);
  }
}

// Fixture data only: read the Latin web fonts as files from pinned public registry tarballs.
// Do not install packages, execute their contents or give Chrome network access.
async function loadTypographyFonts(directory) {
  const faces = [];
  for (const [family, name, version, weights] of [
    ['Barlow', 'barlow', '5.2.8', [400, 500, 600, 700]],
    ['Barlow Condensed', 'barlow-condensed', '5.2.8', [600, 700, 800]]
  ]) {
    const archive = `${name}-${version}.tgz`;
    const url = `https://registry.npmjs.org/@fontsource/${name}/-/${archive}`;
    const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(8000) });
    assert.ok(response.ok, `Fixture fonts: ${url} returned ${response.status}`);
    const tarball = resolve(directory, archive);
    writeFileSync(tarball, Buffer.from(await response.arrayBuffer()));
    for (const weight of weights) {
      const font = readPackedFile(tarball, `package/files/${name}-latin-${weight}-normal.woff2`);
      assert.equal(font?.subarray(0, 4).toString(), 'wOF2', `${family} ${weight}`);
      faces.push({ family, weight: String(weight), source: `url(data:font/woff2;base64,${font.toString('base64')})` });
    }
  }
  return faces;
}

let typographyFonts;

function typographyObservation() {
  const find = (selector) => document.querySelector(selector);
  const metrics = (node) => {
    const css = getComputedStyle(node);
    return [css.fontSize, css.lineHeight, css.fontWeight, css.letterSpacing, css.fontFamily, css.textTransform];
  };
  const row = (node) => {
    const { left, right, height } = node.getBoundingClientRect();
    const css = getComputedStyle(node);
    return [left + parseFloat(css.paddingLeft), right - parseFloat(css.paddingRight), height];
  };
  const top = row(find('.eg-topbar > div > div'));
  const steps = [...document.querySelectorAll('[data-pilot-step], [data-pilot-quote], [data-pilot-timer]')];
  const role = (node) => node.dataset.pilotStep ?? node.dataset.pilotQuote ?? node.dataset.pilotTimer;
  const typeNode = (node) => node.querySelector('blockquote, .eg-countdown__value') ?? node;
  const root = document.documentElement;
  const style = getComputedStyle(root);
  const input = find('input[aria-label="Typography overlay entry"]');
  const ink = (node) => {
    const css = getComputedStyle(node);
    return [css.color, css.backgroundColor, css.borderColor, css.boxShadow];
  };
  const show = find('[data-pilot-step="show"]');
  const quote = find('#type-quote');
  const overlay = find('[aria-label="Pilot typography overlay"]');
  return {
    width: root.clientWidth,
    cap: style.getPropertyValue('--content-max').trim(),
    nav: style.getPropertyValue('--nav-height').trim(),
    column: row(find('[data-pilot-column]')).slice(0, 2),
    top,
    section: row(find('[aria-label="Wrapped section"] > div')).slice(0, 2),
    footer: row(find('.eg-footer__wrap')).slice(0, 2),
    types: Object.fromEntries(steps.map((node) => [role(node), metrics(typeNode(node))])),
    headings: steps.filter((node) => /^H[1-6]$/.test(node.tagName)).map((node) => node.tagName),
    quote: [
      quote.tagName,
      quote.querySelector('blockquote').getAttribute('cite'),
      quote.querySelector('figcaption').textContent
    ],
    app: ink(find('.eg-app-shell')),
    overlay: overlay && [Boolean(overlay.closest('[data-pilot-type]')), ink(overlay)],
    input: input && [metrics(input), ink(input), input.getBoundingClientRect().height],
    flood: ink(find('[data-pilot-flood]'))[1],
    inverse: ink(find('[data-pilot-step="inverse"]'))[0],
    reflow: root.scrollWidth === root.clientWidth && steps.every((node) => node.scrollWidth <= node.clientWidth + 1),
    wrapped: show.getBoundingClientRect().height > parseFloat(getComputedStyle(show).lineHeight) * 1.5
  };
}

async function checkTypography(t, { page, evaluate }, mode, origin, directory) {
  const viewport = (width, height = 900, deviceScaleFactor = 1) =>
    page('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor, mobile: false });
  const read = () => evaluate(`(${typographyObservation.toString()})()`);
  async function navigate(path) {
    const result = await page('Page.navigate', { url: `${origin}${path}` });
    assert.equal(result.errorText, undefined);
    for (let i = 0; i < 100; i++) {
      if (await evaluate("Boolean(document.querySelector('[data-pilot-timer] .eg-countdown__value'))")) {
        return;
      }
      await delay(25);
    }
    assert.fail(`typography specimen did not mount: ${path}`);
  }
  const closeTo = (actual, expected, label) =>
    assert.ok(Math.abs(parseFloat(actual) - expected) < 0.08, `${label}: ${actual}, expected ${expected}`);
  await page('Emulation.setScrollbarsHidden', { hidden: true });
  await viewport(1440);
  async function openOverlay(path) {
    await navigate(path);
    await evaluate(
      "[...document.querySelectorAll('button')].find((part) => part.textContent === 'Inspect app overlay').click()"
    );
    assert.equal(await evaluate("Boolean(document.querySelector('[data-pilot-step=portal]'))"), true);
    return read();
  }
  const app = await openOverlay('/?type');
  const unknown = await openOverlay('/unknown-register.html?type');
  await t.test(`${mode} WTS-01/05 app and unknown type, eyebrow, controls and overlays`, async () => {
    assert.deepEqual(unknown, app);
    await evaluate("document.documentElement.setAttribute('data-eg-register', '')");
    assert.deepEqual(await read(), app);
    assert.deepEqual(app.overlay[0], false, 'real popover is outside AppShell');
    assert.equal(app.cap, '1024px');
    assert.deepEqual(app.types.body.slice(0, 4), ['12.8px', '20.48px', '500', 'normal']);
    // Measured in both packed CSS modes on the #608 baseline.
    assert.deepEqual(
      Object.values(app.types).map((type) => type.slice(0, 4)),
      [
        ['103.68px', '89.1648px', '800', 'normal'],
        ['51.2px', '46.08px', '800', 'normal'],
        ['94.464px', '81.239px', '800', 'normal'],
        ['110.592px', '90.6854px', '800', 'normal'],
        ['110.592px', '90.6854px', '800', 'normal'],
        ['12.8px', '20.48px', '500', 'normal'],
        ['11.2px', '13.44px', '700', '1.344px'],
        ['71.424px', '61.4246px', '800', 'normal'],
        ['18.4px', '25.76px', '500', 'normal'],
        ['69.12px', '58.752px', '800', 'normal'],
        ['44.8px', '38.08px', '800', 'normal'],
        ['12.8px', '20.48px', '500', 'normal']
      ]
    );
    assert.deepEqual(app.input[0], app.types.body);
    assert.deepEqual(app.input[1].slice(0, 3), ['rgb(255, 255, 255)', 'rgb(20, 21, 24)', 'rgb(122, 123, 129)']);
    closeTo(app.input[2], 35.25, 'app field height');
    assert.equal(app.overlay[1][1], 'rgba(35, 36, 40, 0.84)');
    assert.deepEqual(app.types.portal, app.types.body);
    assert.equal(app.types.eyebrow[0], '11.2px');
    closeTo(app.top[1] - app.top[0], 960, 'app content row');
    closeTo(app.top[2], 54.4, 'app nav height');
    await navigate('/?type&full');
    const full = await read();
    assert.deepEqual(full.top.slice(0, 2), [32, full.width - 32], 'the full row keeps page gutters');
    closeTo(full.top[2], 54.4, 'full nav height');
  });

  const pulso = await openOverlay('/pulso.html?type');
  await t.test(`${mode} WTS-02 only the selected document and its portals use the website sizes`, async () => {
    assert.equal(pulso.types.body[0], '16px');
    assert.deepEqual(pulso.types.eyebrow, ['14px', '21.7px', '700', '1.68px', ...app.types.eyebrow.slice(4)]);
    assert.deepEqual(pulso.types.portal, pulso.types.body);
    assert.equal(pulso.overlay[0], false);
    await evaluate('document.querySelector(\'button[aria-label="Open type index"]\').click()');
    const dock = await evaluate(`(() => {
      const dialog = document.querySelector('[role="dialog"][aria-label="Type pilot index"]');
      const css = getComputedStyle(dialog.querySelector('ol span.text-meta'));
      return [dialog.closest('[data-pilot-type]') === null, css.fontSize, css.color];
    })()`);
    assert.deepEqual(dock, [true, '14px', 'rgb(255, 143, 166)']);
  });
  await t.test(`${mode} WTS-04 usable width is measured inside the viewport with gutters outside the cap`, async () => {
    assert.deepEqual([app.nav, pulso.nav], ['54.4px', '68px']);
    assert.equal(pulso.cap, '1200px');
    assert.deepEqual(pulso.column, [120, 1320]);
    t.diagnostic(
      `${mode} at 1440: existing TopBar / SectionShell / Footer content edges ${JSON.stringify([pulso.top.slice(0, 2), pulso.section, pulso.footer])}; their recipes are not changed here.`
    );
    await viewport(390, 844);
    const narrow = await read();
    closeTo(narrow.column[0], 16, 'narrow start gutter');
    closeTo(narrow.width - narrow.column[1], 16, 'narrow end gutter');
  });
  await t.test(`${mode} WTS-03 fluid size matrix, localized reflow and native semantics`, async () => {
    await navigate('/pulso.html?type');
    const roles = ['hero', 'section', 'show', 'display', 'inverse', 'displayQuote', 'pull', 'md', 'sm'];
    for (const [width, expected] of [
      [390, [60, 40, 56, 64, 64, 48, 19, 52, 36]],
      [1120, [94.5, 62.72, 91.84, 107.52, 107.52, 69.44, 19.04, 67.2, 44.8]],
      [1440, [94.5, 64, 118.08, 138.24, 138.24, 89.28, 23, 86.4, 56]],
      [1920, [94.5, 64, 132, 164, 164, 100, 23, 96, 56]]
    ]) {
      await viewport(width);
      const measured = await read();
      for (const [index, role] of roles.entries()) {
        closeTo(measured.types[role][0], expected[index], `${role} at ${width}px`);
      }
      assert.equal(measured.reflow, true, `no horizontal overflow at ${width}px`);
      if (width === 390) {
        assert.equal(measured.wrapped, true, 'localized title wraps');
      }
      assert.deepEqual(measured.headings, ['H1', 'H2', 'H2', 'H2', 'H2']);
      assert.deepEqual(measured.quote, ['FIGURE', 'https://example.org/notes', 'Design notes']);
      assert.deepEqual([measured.flood, measured.inverse], ['rgb(255, 0, 54)', 'rgb(0, 0, 0)']);
    }
    // A 1440px physical viewport at 200% exposes a 720px layout viewport.
    await viewport(720, 450, 2);
    assert.equal(await evaluate('devicePixelRatio'), 2);
    const doubled = await read();
    assert.equal(doubled.width, 720);
    assert.equal(doubled.reflow, true);
  });
  await t.test(`${mode} Barlow and Barlow Condensed load and the specimens reflow`, async () => {
    typographyFonts ??= loadTypographyFonts(directory);
    const faces = await typographyFonts;
    const loaded = await evaluate(`Promise.all(${JSON.stringify(faces)}.map(async ({ family, weight, source }) => {
      const font = await new FontFace(family, source, { weight }).load();
      document.fonts.add(font);
      return font.status;
    }))`);
    assert.deepEqual(
      loaded,
      faces.map(() => 'loaded')
    );
    await viewport(390, 844);
    const narrow = await read();
    assert.equal(narrow.reflow, true);
    assert.equal(narrow.wrapped, true);
    await viewport(720, 450, 2);
    assert.equal((await read()).reflow, true);
    await viewport(1440);
    assert.equal((await read()).reflow, true);
  });
  await page('Emulation.setScrollbarsHidden', { hidden: false });
}

function sample() {
  const find = (selector) => document.querySelector(selector);
  const styles = (selector) => getComputedStyle(find(selector));
  const paint = (selector) => {
    const css = styles(selector);
    return [css.backgroundColor, css.backgroundImage, css.boxShadow, css.backdropFilter, css.filter, css.opacity];
  };
  const vars = [
    'bg-canvas',
    'ambient-bg',
    'surface-0',
    'surface-1',
    'surface-2',
    'surface-3',
    'link-default',
    'bg-surface',
    'control-well',
    'state-selected-surface'
  ];
  const root = styles('html');
  return {
    tokens: vars.map((name) => root.getPropertyValue(`--color-${name}`).trim().toLowerCase()),
    type: root.getPropertyValue('--text-body-default').trim(),
    primary: root.getPropertyValue('--color-action-primary-solid-bg').trim(),
    focus: root.getPropertyValue('--shadow-focus').trim(),
    body: [styles('body').backgroundColor, styles('body').color, styles('body').fontFamily],
    scrolling: document.documentElement.scrollHeight > window.innerHeight,
    template: paint('.eg-web-template'),
    reading: [...document.querySelectorAll('[data-reading]')].map((part) => paint(`#${part.id}`)),
    footer: paint('footer'),
    card: find('[data-pilot-card]') && paint('[data-pilot-card]'),
    nested: find('[data-pilot-card]') && styles('[data-pilot-card]').getPropertyValue('--color-bg-canvas').trim(),
    band: find('[data-pilot-band]') && paint('[data-pilot-band]'),
    cardBands: ['.eg-terminal-card__bar', '.eg-community-card__band', '.eg-now-card__foot']
      .filter(find)
      .map((selector) => styles(selector).backgroundColor),
    row: find('[data-pilot-row]') && styles('[data-pilot-row]').backgroundColor,
    high: find('[data-pilot-high]') && paint('[data-pilot-high]'),
    well: find('[data-pilot-well]') && paint('[data-pilot-well]'),
    overlay: find('[data-pilot-overlay]') && paint('[data-pilot-overlay]'),
    portal: find('[data-pilot-overlay]')?.parentElement === document.body,
    control: find('[data-pilot-control]') && [
      styles('[data-pilot-control]').color,
      styles('[data-pilot-control]').backgroundColor,
      styles('[data-pilot-control]').borderColor
    ],
    featured: find('[data-pilot-featured]') && paint('[data-pilot-featured]'),
    top: [styles('.eg-topbar').position, find('.eg-topbar').getBoundingClientRect().top],
    link: find('[data-pilot-link]') && [
      styles('[data-pilot-link]').color,
      styles('[data-pilot-link]').textDecorationLine
    ],
    ambient: window.__pilotAmbient,
    ambientFill: window.__pilotAmbientFill,
    ambientState: find('.eg-ambient-background')?.dataset.state,
    glow: find('[data-pilot-glow]') && paint('[data-pilot-glow]')
  };
}

function assertSrgbMix(color, channels, alpha) {
  const match = /^color\(srgb ([\d.]+) ([\d.]+) ([\d.]+) \/ ([\d.]+)\)$/.exec(color);
  assert.ok(match, `Expected a computed sRGB mix: ${color}`);
  assert.deepEqual(
    match.slice(1, 4).map((channel) => Math.round(Number(channel) * 255)),
    channels
  );
  assert.equal(Number(match[4]), alpha);
}

function focusObservation() {
  const target = document.activeElement;
  const rect = target.getBoundingClientRect();
  const stack = document.elementsFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
  const index = stack.findIndex((element) => target.contains(element));
  // A transparent fixed header can win hit testing without obscuring the focus indicator.
  const visible =
    index >= 0 &&
    stack.slice(0, index).every((element) => {
      const paint = getComputedStyle(element);
      return (
        paint.backgroundColor === 'rgba(0, 0, 0, 0)' &&
        paint.backgroundImage === 'none' &&
        paint.backdropFilter === 'none' &&
        !element.matches('a, button, svg')
      );
    });
  const css = getComputedStyle(target);
  const label = target.getAttribute('aria-label') ?? target.textContent.trim();
  const coveringHeader = stack.slice(0, index < 0 ? undefined : index).find((element) => element.matches('.eg-topbar'));
  const obstruction = coveringHeader && {
    component: 'TopBar',
    state: coveringHeader.dataset.state,
    fill: getComputedStyle(coveringHeader).backgroundColor,
    overlapBottom: coveringHeader.getBoundingClientRect().bottom,
    targetTop: rect.top
  };
  return [label, target.matches(':focus-visible'), visible, css.boxShadow, css.outlineStyle, obstruction];
}

async function checkRegister(t, { page, evaluate }, mode, origin) {
  await page('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await page('Page.bringToFront');

  async function navigate(path) {
    const result = await page('Page.navigate', { url: `${origin}${path}` });
    assert.equal(result.errorText, undefined);
    for (let i = 0; i < 100; i++) {
      if (await evaluate("Boolean(document.querySelector('.eg-topbar'))")) {
        return;
      }
      await delay(25);
    }
    assert.fail(`specimen did not mount: ${path}`);
  }
  const read = () => evaluate(`(${sample.toString()})()`);
  await navigate('/?register');
  const defaultPage = await read();
  await navigate('/unknown-register.html');
  const unknown = await read();
  await navigate('/?register&accent');
  const accent = await read();
  await navigate('/pulso.html?short');
  const short = await read();
  await navigate('/pulso.html?ambient');
  await evaluate("document.querySelector('[data-pilot-open]').click()");
  await delay(100);
  const pulso = await read();

  await t.test(`${mode} WR-01 initial scope, unknown and nested attributes`, () => {
    assert.deepEqual(defaultPage.tokens, [
      '#141518',
      '#060103',
      '#141518',
      '#1b1c20',
      '#232428',
      '#2d2e33',
      '#ff0036',
      '#1b1c20',
      '#141518',
      '#2d2e33'
    ]);
    assert.deepEqual(unknown.tokens, defaultPage.tokens);
    assert.equal(defaultPage.type, '12.8px');
    assert.equal(unknown.type, defaultPage.type);
    assert.equal(unknown.focus, defaultPage.focus);
    assert.match(defaultPage.nested, /^#141518$/i);
    assert.deepEqual(accent.tokens.slice(0, 6), defaultPage.tokens.slice(0, 6));
    assert.equal(accent.type, defaultPage.type);
    assert.notEqual(accent.primary, defaultPage.primary);
    assert.match(accent.focus, /^0 0 0 2px #141518, 0 0 0 4px /);
    assert.notEqual(accent.focus, defaultPage.focus);
    assert.deepEqual(pulso.tokens.slice(2), [
      '#13070a',
      '#200c12',
      '#2c1119',
      '#381822',
      '#ff8fa6',
      '#200c12',
      '#13070a',
      '#381822'
    ]);
    assert.equal(pulso.type, '16px', '#612 restores running copy only inside Pulso');
    assert.equal(pulso.portal, true);
  });
  await t.test(`${mode} WR-02 host paint, transparent template and ambient mount`, () => {
    assert.equal(defaultPage.body[0], 'rgb(20, 21, 24)');
    assert.equal(short.scrolling, false);
    assert.equal(pulso.scrolling, true);
    for (const surface of [short, pulso]) {
      assert.deepEqual(surface.body.slice(0, 2), ['rgb(0, 0, 0)', 'rgb(255, 255, 255)']);
      assert.match(surface.body[2], /Barlow/i);
      assert.equal(surface.template[0], 'rgba(0, 0, 0, 0)');
      assert.deepEqual(surface.top, ['fixed', 0]);
    }
    assert.equal(short.ambient, undefined);
    assert.equal(pulso.ambient, '#060103', `mount reads the warm base (effect state: ${pulso.ambientState})`);
    assert.equal(pulso.ambientFill, '#060103', `first canvas fill (effect state: ${pulso.ambientState})`);
  });
  await t.test(`${mode} WR-03 reading seams, tonal surfaces and Pulso card paint`, () => {
    const assertNoVisibleShadow = (shadow) => {
      if (shadow !== 'none') {
        assert.equal(shadow.replaceAll('rgba(0, 0, 0, 0) 0px 0px 0px 0px', '').replaceAll(/[, ]/g, ''), '');
      }
    };
    assert.equal(pulso.band[0], 'rgb(44, 17, 25)');
    for (const section of [...pulso.reading, pulso.footer]) {
      assert.deepEqual(section.slice(0, 2), ['rgba(0, 0, 0, 0)', 'none']);
      assertNoVisibleShadow(section[2]);
    }
    assert.equal(pulso.high[0], 'rgb(56, 24, 34)');
    assert.deepEqual(pulso.cardBands, ['rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0)']);
    assert.deepEqual(defaultPage.cardBands, ['rgb(35, 36, 40)', 'rgb(35, 36, 40)', 'rgb(20, 21, 24)']);
    assert.equal(pulso.row, 'rgba(0, 0, 0, 0)');
    assert.deepEqual(pulso.featured.slice(0, 2), ['rgb(10, 10, 10)', 'none']);
    assertNoVisibleShadow(pulso.featured[2]);
    assert.deepEqual(pulso.featured.slice(3), ['none', 'none', '1']);
    assert.match(
      defaultPage.featured[2],
      /rgba\(255, 0, 54, 0\.45\) 0px 0px 50px -6px/,
      'Grafito keeps the hot finish'
    );
  });
  await t.test(`${mode} WR-04 light edge, well, alpha and reduced-transparency paint`, async () => {
    assertSrgbMix(pulso.card[0], [32, 12, 18], 0.92);
    assert.match(pulso.card[1], /linear-gradient/);
    assert.match(pulso.card[2], /inset/);
    assert.deepEqual(pulso.card.slice(3), ['none', 'none', '1']);
    assert.deepEqual(pulso.well.slice(0, 2), ['rgb(19, 7, 10)', 'none']);
    assert.match(pulso.well[2], /inset/);
    assertSrgbMix(pulso.overlay[0], [44, 17, 25], 0.9);
    assert.match(pulso.overlay[3], /blur\(20px\) saturate\(1\.5\)/);
    await page('Emulation.setEmulatedMedia', {
      features: [
        { name: 'prefers-reduced-transparency', value: 'reduce' },
        { name: 'prefers-reduced-motion', value: 'reduce' }
      ]
    });
    try {
      assert.equal(await evaluate("matchMedia('(prefers-reduced-transparency: reduce)').matches"), true);
      await delay(75);
      const reduced = await read();
      assert.equal(reduced.ambientState, 'static');
      assert.equal(reduced.card[0], 'rgb(32, 12, 18)');
      assert.equal(reduced.overlay[0], 'rgb(44, 17, 25)');
      assert.equal(reduced.overlay[2], pulso.overlay[2]);
      assert.equal(reduced.overlay[3], 'none');
    } finally {
      await page('Emulation.setEmulatedMedia', { features: [] });
    }
  });
  await t.test(`${mode} WR-05 raised ink, underline and unobscured keyboard focus`, async () => {
    assert.deepEqual(pulso.link, ['rgb(255, 143, 166)', 'underline']);
    const rgb = (value) => value.match(/\d+/g).map((channel) => Number(channel) / 255);
    const [text, well, edge] = pulso.control.map(rgb);
    assert.ok(contrast(text, well) >= 4.5);
    assert.ok(contrast(edge, well) >= 3);
    assert.ok(contrast(edge, composite('#2C1119', 0.9, '#FFFFFF')) >= 3, 'boundary on a bright overlay backdrop');
    const visited = [];
    for (let i = 0; i < 10; i++) {
      const key = { key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 };
      await page('Input.dispatchKeyEvent', { ...key, type: 'rawKeyDown' });
      await page('Input.dispatchKeyEvent', { ...key, type: 'keyUp' });
      await delay(75);
      visited.push(await evaluate(`(${focusObservation.toString()})()`));
    }
    for (const label of ['Skip to content', 'Reading', 'Details', 'Overlay details', 'Overlay entry']) {
      const result = visited.find(([name]) => name === label);
      assert.ok(result, `${label}: ${JSON.stringify(visited)}`);
      assert.deepEqual(result.slice(1, 3), [true, true], `${label}: ${JSON.stringify(result[5] ?? null)}`);
      assert.ok(result[3] !== 'none' || result[4] !== 'none', `${label}: expected visible indicator`);
      if (label.endsWith('etails')) {
        assert.match(result[3], /rgb\(0, 0, 0\).*2px.*rgb\(255, 255, 255\).*4px/);
      }
    }
  });
  await t.test(`${mode} WR-06 one scoped signature in each separate specimen`, async () => {
    await navigate('/pulso.html?glow=box');
    const box = await read();
    assert.equal(box.featured, null);
    assert.match(box.glow[2], /34px/);
    await navigate('/pulso.html?glow=filter');
    const silhouette = await read();
    assert.equal(silhouette.featured, null);
    assert.match(silhouette.glow[4], /drop-shadow\(.*34px/);
    await page('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'active' }] });
    try {
      assert.equal((await read()).glow[4], 'none');
    } finally {
      await page('Emulation.setEmulatedMedia', { features: [] });
    }
  });
}

test('rejects a repository entry and cleans the temporary directory', { timeout: 300_000 }, () => {
  const result = run({
    ['EGDEV_PILOT_TEST_REPO_ENTRY']: fileURLToPath(new URL('../packages/ui/dist/index.js', import.meta.url))
  });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /repository entry.*packages\/ui\/dist\/index\.js/);
  const temporary = result.stdout.match(/^PILOT_TEMP (.+)$/m)?.[1];
  assert.ok(temporary, result.stdout);
  assert.equal(existsSync(temporary), false);
});
