import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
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
        await withPilotBrowser(report(output).temporary, async (driver) => {
          browser.diagnostic(driver.product);
          for (const [mode, port] of [
            ['tailwind', 4173],
            ['native', 4174]
          ]) {
            await checkRegister(browser, driver, mode, `http://127.0.0.1:${port}`);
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
    ['material', 1440, 900, '.eg-docs-register-scene']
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
    const paint = () => evaluate(`getComputedStyle(document.querySelector('${specimen}')).backgroundColor`);
    assert.equal(await paint(), 'rgb(20, 21, 24)', doc);
    await evaluate(`document.querySelector('${control}').focus()`);
    const key = { key: 'ArrowDown', code: 'ArrowDown', windowsVirtualKeyCode: 40 };
    await page('Input.dispatchKeyEvent', { ...key, type: 'rawKeyDown' });
    await page('Input.dispatchKeyEvent', { ...key, type: 'keyUp' });
    assert.equal(await evaluate("document.documentElement.getAttribute('data-eg-register')"), 'pulso', doc);
    assert.equal(await paint(), 'rgb(0, 0, 0)', doc);
  }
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
  return [label, target.matches(':focus-visible'), visible, css.boxShadow, css.outlineStyle];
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
    assert.equal(pulso.type, defaultPage.type, 'typography is not changed by #608');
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
    assert.match(pulso.ambient, /^#(?:000|000000)$/, `mount reads hex black (effect state: ${pulso.ambientState})`);
    assert.equal(pulso.ambientFill, '#000000', `first canvas fill (effect state: ${pulso.ambientState})`);
  });
  await t.test(`${mode} WR-03 reading seams, footer, band and existing signature`, () => {
    assert.equal(pulso.band[0], 'rgb(44, 17, 25)');
    for (const section of [...pulso.reading, pulso.footer]) {
      assert.deepEqual(section.slice(0, 2), ['rgba(0, 0, 0, 0)', 'none']);
      if (section[2] !== 'none') {
        assert.equal(section[2].replaceAll('rgba(0, 0, 0, 0) 0px 0px 0px 0px', '').replaceAll(/[, ]/g, ''), '');
      }
    }
    assert.equal(pulso.high[0], 'rgb(56, 24, 34)');
    assert.deepEqual(pulso.cardBands, ['rgb(44, 17, 25)', 'rgb(44, 17, 25)', 'rgb(19, 7, 10)']);
    assert.deepEqual(defaultPage.cardBands, ['rgb(35, 36, 40)', 'rgb(35, 36, 40)', 'rgb(20, 21, 24)']);
    assert.equal(pulso.row, 'rgba(0, 0, 0, 0)');
    assert.notEqual(pulso.featured[2], 'none');
    assert.deepEqual(pulso.featured.slice(1), defaultPage.featured.slice(1), 'signature layers are unchanged');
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
      assert.deepEqual(result.slice(1, 3), [true, true], label);
      assert.ok(result[3] !== 'none' || result[4] !== 'none', `${label}: expected visible indicator`);
      if (label.endsWith('etails')) {
        assert.match(result[3], /rgb\(0, 0, 0\).*2px.*rgb\(255, 0, 54\).*4px/);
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
