import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

// #728: the interior of Surface tone="overlay" has no sheen. Blur and saturation leave
// a uniform white backdrop unchanged. Resolve the real token colors in Chromium, then
// composite the fill and any text-run tint in sRGB before calculating WCAG contrast.
const aa = 4.5;
const white = [1, 1, 1];
const roles = [
  ['Body: default', 'fg-default'],
  ['Body: secondary', 'fg-secondary'],
  ['Body: muted', 'fg-muted'],
  ['Brand: default (canvas role)', 'fg-brand-default'],
  ['Brand: hover', 'fg-brand-hover'],
  ['Brand: raised', 'fg-brand-raised'],
  ['Link: default', 'link-default'],
  ['Link: hover', 'link-hover'],
  ['Soft brand Badge', 'primitive-red-250', 'alpha-red-12'],
  ['Timeline: highlighted brand event', 'fg-brand-raised', 'bg-brand-subtle'],
  ['Timeline: chat command', 'fg-brand-raised', 'command-tint'],
  ['Timeline: highlighted body', 'fg-secondary', 'bg-brand-subtle'],
  ['Timeline: highlighted emphasis', 'fg-default', 'bg-brand-subtle'],
  ['Timeline: highlighted timestamp', 'fg-muted', 'bg-brand-subtle'],
  ['CalendarGrid: Today', 'fg-brand-raised', 'alpha-red-07']
];
const colors = [
  ...new Set(['surface-2', 'surface-overlay', 'primitive-red-250', ...roles.flatMap(([, ...keys]) => keys)])
];

function srgb(value) {
  const rgb = /^rgba?\(([^)]+)\)$/.exec(value);
  const color = rgb ?? /^color\(srgb ([^)]+)\)$/.exec(value);
  if (!color) {
    throw new Error(`Expected an sRGB color, got ${value}`);
  }
  const [red, green, blue, alpha = 1] = color[1]
    .trim()
    .split(/[\s,/]+/)
    .map(Number);
  const channels = [red, green, blue].map((channel) => (rgb ? channel / 255 : channel));
  if ([...channels, alpha].some((component) => !Number.isFinite(component) || component < 0 || component > 1)) {
    throw new Error(`Invalid sRGB color: ${value}`);
  }
  return { channels, alpha };
}

const over = ({ channels, alpha }, background) =>
  channels.map((channel, i) => channel * alpha + background[i] * (1 - alpha));
const linearize = (channel) => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
const luminance = ([r, g, b]) => 0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b);

function contrast(ink, background) {
  const inkLight = luminance(over(ink, background));
  const backgroundLight = luminance(background);
  return (Math.max(inkLight, backgroundLight) + 0.05) / (Math.min(inkLight, backgroundLight) + 0.05);
}

function minimumOpacity(ratio) {
  // Against this single white underlay, opacity makes each background channel darker,
  // even when a fixed local tint is composited on top. If neither endpoint passes,
  // the ratio cannot reach AA in between. Otherwise the first crossing is well defined.
  if (ratio(0) >= aa) {
    return 0;
  }
  if (ratio(1) < aa) {
    return null;
  }
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 32; i += 1) {
    const mid = (lo + hi) / 2;
    if (ratio(mid) >= aa) {
      hi = mid;
    } else {
      lo = mid;
    }
  }
  return hi;
}

const percent = (opacity) => (opacity === null ? 'none' : `${(Math.ceil(opacity * 10000) / 100).toFixed(2)}%`);
const ratioText = (ratio) => ratio.toFixed(2);

function measure(palette, [role, foreground, tint], substitute = false) {
  const ink = palette[substitute ? 'primitive-red-250' : foreground];
  const background = (overlay) => {
    const fill = over(overlay, white);
    return tint ? over(palette[tint], fill) : fill;
  };
  const ratio = (alpha) => contrast(ink, background({ ...palette['surface-2'], alpha }));
  return {
    role,
    current: contrast(ink, background(palette['surface-overlay'])),
    clear: ratio(0),
    solid: ratio(1),
    minimum: minimumOpacity(ratio),
    ratio
  };
}

function commonMinimum(readings) {
  if (readings.some(({ minimum }) => minimum === null)) {
    return null;
  }
  const opacity = Math.max(...readings.map(({ minimum }) => minimum));
  if (!readings.every(({ ratio }) => ratio(opacity) >= aa)) {
    throw new Error('The measured text roles do not share the expected dark-background contrast range');
  }
  return opacity;
}

const tokenCss = await readFile(new URL('../packages/tokens/dist/tokens.css', import.meta.url), 'utf8');
const browser = await chromium.launch();
const readings = [];
const minimumInkChanges = [];
const overlaySafeInk = [];
try {
  console.log(`Chromium ${browser.version()}; white underlay; AA = ${aa}:1 (unrounded).`);
  const page = await browser.newPage();
  await page.setContent('<!doctype html><html lang="en"><body><span></span></body></html>');
  await page.addStyleTag({ content: tokenCss });
  for (const register of ['grafito', 'pulso']) {
    const declared = await page.evaluate(
      ({ register, colors }) => {
        const root = document.documentElement;
        if (register === 'pulso') {
          root.dataset.egRegister = 'pulso';
        } else {
          root.removeAttribute('data-eg-register');
        }
        const probe = document.querySelector('span');
        return Object.fromEntries(
          colors.map((name) => {
            const token = `--color-${name}`;
            if (name !== 'command-tint' && !getComputedStyle(root).getPropertyValue(token)) {
              throw new Error(`Missing ${token} in ${register}`);
            }
            // Mixing with transparent only changes alpha; sRGB is equivalent to the /3 utility here.
            probe.style.color =
              name === 'command-tint' ? 'color-mix(in srgb, var(--color-fg-default) 3%, transparent)' : `var(${token})`;
            return [name, getComputedStyle(probe).color];
          })
        );
      },
      { register, colors }
    );
    const palette = Object.fromEntries(Object.entries(declared).map(([name, value]) => [name, srgb(value)]));
    const results = roles.map((role) => measure(palette, role));
    readings.push(...results);
    minimumInkChanges.push(
      ...results.map((result, i) => (result.minimum === null ? measure(palette, roles[i], true) : result))
    );
    // Illustrate a policy for overlay small text only, not a change to global brand tokens.
    overlaySafeInk.push(
      ...roles
        .filter(([, foreground]) => foreground !== 'fg-brand-default')
        .map((role) => measure(palette, role, ['fg-brand-hover', 'fg-brand-raised', 'link-default'].includes(role[1])))
    );
    console.log(`\n${register} — ${declared['surface-overlay']} over white`);
    console.table(
      results.map(({ role, current, clear, solid, minimum }) => ({
        role,
        'Current ratio': ratioText(current),
        '0% ratio': ratioText(clear),
        '100% ratio': ratioText(solid),
        'Minimum surface-2': percent(minimum)
      }))
    );
    console.log(`Minimum for all current ${register} roles: ${percent(commonMinimum(results))}`);
  }
  console.log(`\nCommon minimum, all current roles: ${percent(commonMinimum(readings))}`);
  console.log(`With red-250 only where the current role cannot pass: ${percent(commonMinimum(minimumInkChanges))}`);
  const safeMinimum = commonMinimum(overlaySafeInk);
  console.log(`With red-250 overlay brand ink, red-200 link hover and no canvas-only neon: ${percent(safeMinimum)}`);
  if (safeMinimum !== null) {
    const wholePercent = Math.ceil(safeMinimum * 100);
    const lowestRatio = Math.min(...overlaySafeInk.map(({ ratio }) => ratio(wholePercent / 100)));
    console.log(`At ${wholePercent}% with that policy, the lowest measured ratio is ${lowestRatio.toFixed(3)}:1.`);
  }
} finally {
  await browser.close();
}
