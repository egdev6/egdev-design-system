import assert from 'node:assert/strict';
import { copyFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { contrast } from '../../packages/tokens/tests/fixtures/contrast.mjs';
import { withBuiltDocs, withPilotBrowser } from './pilot-browser.mjs';

export function stageHomeAtmosphere(fixture) {
  for (const file of ['reading-atmosphere.tsx', 'reading-atmosphere.css']) {
    copyFileSync(new URL(`../../packages/effects/examples/${file}`, import.meta.url), join(fixture, file));
  }
  copyFileSync(new URL('../fixtures/home-atmosphere.mjs', import.meta.url), join(fixture, 'home-atmosphere.mjs'));
}

function readPaint() {
  const home = document.querySelector('.eg-home-template');
  const section = document.querySelector('section[aria-labelledby="reading-title"]');
  const art = section.querySelector(':scope > div > svg');
  const path = art?.querySelector('path');
  const layers = [...home.children].map((element) => {
    const css = getComputedStyle(element);
    return [element.tagName, css.position, css.zIndex, css.backgroundImage];
  });
  const frame = (element) => {
    const { x, y, width, height } = element.getBoundingClientRect();
    return [x, y, width, height];
  };
  const css = art && getComputedStyle(art);
  const ink = path && getComputedStyle(path);
  const show = css && css.display !== 'none' && ink && ink.stroke !== 'none' && parseFloat(ink.strokeWidth) > 0;
  return {
    body: getComputedStyle(document.body).backgroundColor,
    section: [getComputedStyle(section).backgroundColor, getComputedStyle(section).isolation],
    sectionFrame: frame(section),
    layout: [...document.querySelectorAll('section, section h2, section a')].map(frame),
    height: document.documentElement.scrollHeight,
    layers,
    canvases: home.querySelectorAll('canvas').length,
    active: home.dataset.state,
    ambient: getComputedStyle(home.firstElementChild).opacity,
    art: art && {
      show,
      placement: [css.position, css.zIndex, css.overflow, css.pointerEvents],
      stroke: ink?.stroke,
      width: ink?.strokeWidth,
      animationCount: art.getAnimations({ subtree: true }).length,
      frame: frame(art),
      decorative: [art.getAttribute('aria-hidden'), art.getAttribute('focusable')]
    },
    svgCount: home.querySelectorAll('section > div > svg').length
  };
}

const features = (settings) => Object.entries(settings).map(([name, value]) => ({ name, value }));
const rgb = (color) => (color.match(/[\d.]+/g) ?? []).slice(0, 3).map((value) => Number(value) / 255);

async function pixels(evaluate, screenshot, points) {
  return evaluate(`(async () => {
    const bitmap = await createImageBitmap(await (await fetch('data:image/png;base64,${screenshot}')).blob());
    const ctx = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d');
    ctx.drawImage(bitmap, 0, 0);
    return ${JSON.stringify(points)}.map(([x,y]) => [...ctx.getImageData(x,y,1,1).data].slice(0, 3));
  })()`);
}

export async function checkHomeAtmosphere(context, temporary, fixture) {
  await withBuiltDocs(join(fixture, 'home-atmosphere'), (origin) =>
    withPilotBrowser(temporary, async ({ page, evaluate, product }) => {
      context.diagnostic(product);
      const paint = () => evaluate(`(${readPaint})()`);
      const viewport = (width, height) =>
        page('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
      const preferences = (settings = {}) =>
        page('Emulation.setEmulatedMedia', {
          features: features({ 'prefers-reduced-motion': 'reduce', ...settings })
        });
      const snapshot = async () => (await page('Page.captureScreenshot', { format: 'png' })).data;
      for (const mode of ['native', 'tailwind']) {
        await preferences();
        const navigate = async (name, live = false, zone = 'reading') => {
          const url = `${origin}/${mode}/${name}.html`;
          const result = await page('Page.navigate', { url });
          assert.equal(result.errorText, undefined);
          const ready = `document.readyState === 'complete' && location.href === ${JSON.stringify(url)}`;
          for (let attempt = 0; attempt < 100 && !(await evaluate(ready)); attempt++) {
            await delay(50);
          }
          assert.equal(await evaluate(ready), true, `${url} did not finish loading`);
          await evaluate(`(async () => {
            await document.fonts.ready;
            const section = document.querySelector('section[aria-labelledby="${zone}-title"]');
            // Scroll without moving the sequential keyboard navigation start point.
            window.scrollTo(0, window.scrollY + section.getBoundingClientRect().top);
          })()`);
          if (live) {
            for (let attempt = 0; attempt < 100; attempt++) {
              if ((await paint()).active === zone) {
                return;
              }
              await delay(50);
            }
            assert.fail(`The packed HomeTemplate did not enter the ${zone} zone`);
          }
        };
        await viewport(1440, 900);
        await context.test(`${mode} HT4-01: preserve published backdrop and default layers`, async () => {
          await navigate('default', true);
          const app = await paint();
          await navigate('baseline', true);
          const baseline = await paint();
          assert.equal(app.body, 'rgb(20, 21, 24)');
          assert.equal(baseline.body, 'rgb(0, 0, 0)');
          assert.deepEqual(baseline.section, ['rgba(0, 0, 0, 0)', 'isolate']);
          assert.deepEqual(baseline.layers, app.layers);
          assert.equal(baseline.layers.filter((layer) => layer[3].startsWith('radial-gradient(')).length, 1);
          assert.deepEqual(
            baseline.layers.map((layer) => layer.slice(0, 3)),
            [
              ['CANVAS', 'fixed', '0'],
              ['DIV', 'fixed', '0'],
              ['CANVAS', 'fixed', '1'],
              ['DIV', 'relative', '2']
            ]
          );
          assert.equal(baseline.canvases, 2);
          assert.equal(app.svgCount, 0);
          assert.equal(baseline.svgCount, 0);
          assert.equal(baseline.ambient, '1');
          const ambient = await evaluate(`(() => {
            const canvas = document.querySelector('.eg-home-template > canvas');
            const ctx = canvas.getContext('2d');
            const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
            return data.some((value, i) => i % 4 === 0 && value > 0);
          })()`);
          assert.equal(ambient, true, 'the read profile must already paint on the black canvas');
        });
        await context.test(`${mode} HT4-02: same scene with section-local passive paint`, async () => {
          for (const [width, height] of [
            [1440, 900],
            [390, 844]
          ]) {
            await viewport(width, height);
            await navigate('baseline-no-js');
            const baseline = await paint();
            const before = await snapshot();
            await navigate('no-js');
            const reading = await paint();
            assert.ok(reading.art?.show, 'the About-local diagonal paint is missing');
            assert.deepEqual(reading.layout, baseline.layout);
            assert.equal(reading.height, baseline.height);
            assert.deepEqual(reading.layers, baseline.layers);
            assert.equal(reading.canvases, 2);
            assert.equal(reading.svgCount, 1);
            assert.deepEqual(reading.art.placement, ['absolute', '-10', 'hidden', 'none']);
            assert.deepEqual(reading.art.decorative, ['true', 'false']);
            assert.equal(reading.art.width, '1px');
            assert.equal(reading.art.animationCount, 0);
            assert.deepEqual(reading.art.frame, reading.sectionFrame);
            const points = await evaluate(`(() => {
              const path = document.querySelector('section > div > svg > path');
              const matrix = path.getScreenCTM();
              return Array.from({ length: 60 }, (_, i) =>
                path.getPointAtLength(path.getTotalLength() * i / 60).matrixTransform(matrix)
              ).filter(({ x, y }) => x >= 0 && x < innerWidth && y >= 0 && y < innerHeight)
                .map(({ x, y }) => [Math.floor(x), Math.floor(y)]);
            })()`);
            const base = await pixels(evaluate, before, points);
            const ink = await pixels(evaluate, await snapshot(), points);
            const reds = ink.filter((color, i) => color[0] > base[i][0] && color[0] > color[1]);
            assert.ok(reds.length, 'actual composited pixels must include red diagonals');
            const foreground = await evaluate(`['h2', 'p', 'a'].map((tag) =>
              getComputedStyle(document.querySelector('section[aria-labelledby="reading-title"] ' + tag)).color)`);
            const backdrop = reds.map((color) => color.map((channel) => channel / 255));
            for (const ink of foreground.map(rgb)) {
              assert.ok(backdrop.every((sample) => contrast(ink, sample) >= 4.5));
            }
          }
        });
        await context.test(`${mode} HT4-03: document scope, fallbacks and input`, async () => {
          await navigate('reading', true);
          assert.ok((await paint()).art?.show, 'reduced motion keeps the About-local art');
          for (const [key, value] of [
            ['forced-colors', 'active'],
            ['prefers-reduced-transparency', 'reduce']
          ]) {
            try {
              await preferences({ [key]: value });
              assert.equal((await paint()).art.show, false, key);
            } finally {
              await preferences();
            }
          }
          for (const token of ['--color-alpha-red-22', '--border-width']) {
            await evaluate(`document.documentElement.style.setProperty('${token}', 'initial')`);
            assert.equal((await paint()).art.show, false, token);
            await evaluate(`document.documentElement.style.removeProperty('${token}')`);
          }
          for (const variant of ['grafito', 'missing-register', 'unknown', 'nested']) {
            await navigate(variant);
            assert.equal((await paint()).art.show, false, variant);
          }
          const { identifier } = await page('Page.addScriptToEvaluateOnNewDocument', {
            source: 'HTMLCanvasElement.prototype.getContext = () => null;'
          });
          try {
            await navigate('reading', true, 'opening');
            assert.ok((await paint()).art.show, 'unavailable renderers leave the optional art visible');
            const tab = async (label, modifiers = 0) => {
              const key = { key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, modifiers };
              await page('Input.dispatchKeyEvent', { ...key, type: 'rawKeyDown' });
              await page('Input.dispatchKeyEvent', { ...key, type: 'keyUp' });
              assert.equal(await evaluate('document.activeElement.textContent'), label);
            };
            await tab('Continue to reading');
            await tab('Continue exploring');
            await tab('Return to reading');
            await tab('Continue exploring', 8);
            const { x, y, hit, focus } = await evaluate(`(() => {
              const link = document.activeElement;
              const rect = link.getBoundingClientRect();
              const x = rect.x + rect.width / 2;
              const y = rect.y + rect.height / 2;
              return { x, y, hit: document.elementFromPoint(x, y)?.closest('a') === link, focus: getComputedStyle(link).boxShadow };
            })()`);
            assert.equal(hit, true);
            const [gap, ring] = focus.match(/rgb\([^)]+\)/g) ?? [];
            assert.ok(gap && ring, 'focused link keeps its visible ring and gap');
            assert.ok(contrast(rgb(ring), rgb(gap)) >= 3, 'focus ring maintains 3:1 against its gap');
            for (const type of ['mousePressed', 'mouseReleased']) {
              await page('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
            }
            assert.equal(await evaluate('location.hash'), '#next');
            const { art, sectionFrame } = await paint();
            assert.ok(art.frame[1] + art.frame[3] <= 0, 'art leaves view with the reading section');
            assert.deepEqual(art.frame, sectionFrame);
          } finally {
            await page('Page.removeScriptToEvaluateOnNewDocument', { identifier });
          }
        });
      }
    })
  );
}
