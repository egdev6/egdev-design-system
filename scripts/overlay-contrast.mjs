import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { build, runnerImport } from 'vite';
import { buildProductionCss } from '../packages/ui/src/test/css-output.ts';

// #728: use the shipped token CSS, production utilities and rendered components.
// A uniform white underlay is unchanged by blur and saturation. Composite the fill,
// local tints and every linear-gradient stop in sRGB before comparing contrast.
const white = [1, 1, 1];
const red250 = 'primitive-red-250';
const red200 = 'primitive-red-200';
const probes = [
  ['Body: default', 'fg-default'],
  ['Body: secondary', 'fg-secondary'],
  ['Body: muted', 'fg-muted'],
  ['Brand: canvas role on overlay', 'fg-brand-default', red250],
  ['Brand: hover', 'fg-brand-hover', red250],
  ['Brand: raised', 'fg-brand-raised', red250],
  ['UI: focus ring', 'focus-ring', null, 3]
];
const measurements = [
  ...probes.map(([role, , ink, minimum]) => ({ role, text: role, ink, minimum })),
  { role: 'Link: default', text: 'Overlay link', ink: red250 },
  { role: 'Link: hover', text: 'Overlay link', ink: red200, hover: true },
  { role: 'Soft brand Badge', text: 'Featured badge', ink: red250 },
  { role: 'Timeline: highlighted brand event', text: 'Release event', ink: red250 },
  { role: 'Timeline: chat command', text: '!command', ink: red250 },
  { role: 'Timeline: highlighted command', text: '!highlighted', ink: red250 },
  { role: 'Timeline: highlighted body', text: 'Release available' },
  { role: 'Timeline: highlighted emphasis', text: 'Read the notes' },
  { role: 'Timeline: highlighted timestamp', text: '04:20' },
  { role: 'CalendarGrid: Today', text: 'Today', ink: red250 },
  { role: 'CalendarGrid: current weekday', text: 'Mon', ink: red250 },
  { role: 'CalendarGrid: new metadata', text: 'New entry', ink: red250 }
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

function fixture({ Badge, CalendarGrid, Link, Surface, Timeline }) {
  const time = { text: '04:20', dateTime: 'PT4M20S' };
  const event = {
    id: 'release',
    time,
    category: 'Release event',
    body: h('span', null, h('span', null, 'Release available'), ' · ', h('strong', null, 'Read the notes')),
    tone: 'brand',
    highlighted: true
  };
  const command = {
    id: 'command',
    time: { text: '12:30', dateTime: '2026-10-05T12:30:00Z' },
    platform: { name: 'Chat', icon: 'twitch' },
    author: { name: 'Alex' },
    message: '!command',
    command: true
  };
  return renderToStaticMarkup(
    h(
      'main',
      null,
      h(
        Surface,
        { tone: 'overlay', 'data-testid': 'overlay' },
        ...probes.map(([label, role]) => h('p', { key: label, style: { color: `var(--color-${role})` } }, label)),
        h(Link, { href: '#details', arrow: false }, 'Overlay link'),
        h(Link, { href: '#details', arrow: false, variant: 'quiet' }, 'Quiet overlay link'),
        h(Badge, { tone: 'brand' }, 'Featured badge'),
        h(Timeline, { label: 'Events', items: [event] }),
        h(Timeline, {
          label: 'Chat',
          variant: 'chat',
          items: [command, { ...command, id: 'highlighted', message: '!highlighted', highlighted: true }]
        }),
        h(CalendarGrid, {
          label: 'Calendar',
          items: [
            {
              date: '2026-10-05',
              label: 'Monday, October 5',
              weekday: 'Mon',
              dayNumber: '5',
              'aria-current': 'date',
              entries: []
            },
            {
              date: '2026-10-06',
              label: 'Tuesday, October 6',
              weekday: 'Tue',
              dayNumber: '6',
              entries: [{ id: 'new', label: 'Scheduled release', meta: 'New entry', status: 'new' }]
            }
          ]
        })
      ),
      h(Surface, { id: 'details' }, h(Link, { href: '#details', arrow: false }, 'Raised link')),
      h('span', { 'data-testid': 'color-reference', hidden: true })
    )
  );
}

const uiSource = new URL('../packages/ui/src/', import.meta.url);
const resolve = { alias: { '@': fileURLToPath(uiSource).replace(/\/$/, '') } };
const { module: ui } = await runnerImport(fileURLToPath(new URL('index.ts', uiSource)), {
  envDir: false,
  resolve,
  environments: { inline: { optimizeDeps: { noDiscovery: true } } }
});

// #780: mount the public components in Chromium so Radix creates their actual portalled panels.
async function buildPortalFixture() {
  const input = 'virtual:overlay-portals';
  const entry = `\0${input}`;
  const result = await build({
    configFile: false,
    envDir: false,
    resolve,
    // This browser-only fixture does not need to preserve the modules' "use client" directives.
    logLevel: 'error',
    plugins: [
      {
        name: 'overlay-portals',
        resolveId: (id) => (id === input ? entry : undefined),
        load: (id) =>
          id === entry
            ? `import { createElement as h } from 'react';
              import { createRoot } from 'react-dom/client';
              import { CommandPalette, SectionNav, TopBar, TopBarBrand } from '@/index.ts';
              const items = [{ id: 'details', label: 'Details', href: '#details' }];
              createRoot(document.querySelector('#portals')).render(h('main', null,
                h(TopBar, {
                  label: 'Main navigation', items,
                  mobileNavigation: { label: 'Open menu', title: 'Menu', dismissLabel: 'Close menu' }
                }, h(TopBarBrand, null, h('a', { href: '#details' }, 'Example site'))),
                h(CommandPalette, { items: [], label: 'Site search' },
                  h('button', { type: 'button' }, 'Open search')),
                h(SectionNav, {
                  label: 'Section index', disclosureLabel: '01 Details section index', nextLabel: 'Go to Details',
                  items, activeId: 'details', value: 50
                })
              ));`
            : undefined
      }
    ],
    build: { write: false, modulePreload: false, rolldownOptions: { input, output: { format: 'iife' } } }
  });
  const script = result.output.find((item) => item.type === 'chunk' && item.isEntry);
  if (!script) {
    throw new Error('Overlay portal fixture did not emit an entry');
  }
  return script.code;
}

const [tokenCss, uiCss, portalScript] = await Promise.all([
  readFile(new URL('../packages/tokens/dist/tokens.css', import.meta.url), 'utf8'),
  buildProductionCss(),
  buildPortalFixture()
]);
const browser = await chromium.launch();
const failures = [];
try {
  console.log(`Chromium ${browser.version()}; white underlay; WCAG AA thresholds are unrounded.`);
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  await page.setContent(`<!doctype html><html lang="en"><body style="background: white">${fixture(ui)}</body></html>`);
  await page.addStyleTag({ content: tokenCss });
  await page.addStyleTag({ content: uiCss });
  const portals = await browser.newPage({ reducedMotion: 'reduce' });
  portals.setDefaultTimeout(5000);
  await portals.setContent(
    '<!doctype html><html lang="en"><body style="background: white"><div id="portals" style="padding-top: 6rem"></div></body></html>'
  );
  await portals.addStyleTag({ content: tokenCss });
  await portals.addStyleTag({ content: uiCss });
  await portals.addScriptTag({ content: portalScript });
  const overlay = page.getByTestId('overlay');
  const reference = (token) =>
    page.getByTestId('color-reference').evaluate((probe, name) => {
      probe.style.color = `var(--color-${name})`;
      return getComputedStyle(probe).color;
    }, token);
  const readOverlay = (panel) =>
    panel.evaluate((element) => {
      const { backgroundColor, backdropFilter, borderTopColor, boxShadow } = getComputedStyle(element);
      return { backgroundColor, backdropFilter, borderTopColor, boxShadow };
    });
  const assert = (condition, message) => {
    if (!condition) {
      failures.push(message);
    }
  };
  const setRegister = (target, register) =>
    target.evaluate((name) => {
      if (name === 'pulso') {
        document.documentElement.dataset.egRegister = name;
      } else {
        document.documentElement.removeAttribute('data-eg-register');
      }
    }, register);
  const assertFill = (label, backgroundColor, base, baseName) => {
    const fill = srgb(backgroundColor);
    assert(
      fill.alpha === 0.93 && fill.channels.every((channel, i) => Math.abs(channel - base.channels[i]) < 1e-5),
      `${label}: expected a 93% ${baseName} overlay, got ${backgroundColor}`
    );
  };
  const cdp = await page.context().newCDPSession(page);
  const setTransparency = (value) =>
    cdp.send('Emulation.setEmulatedMedia', {
      features: [
        { name: 'prefers-reduced-motion', value: 'reduce' },
        { name: 'prefers-reduced-transparency', value }
      ]
    });
  const sectionNav = { name: 'SectionNav', trigger: '01 Details section index', dialog: 'Section index', width: 1280 };
  const portalledPanels = [
    { name: 'CommandPalette', trigger: 'Open search', dialog: 'Site search', width: 1280 },
    sectionNav,
    { name: 'TopBar mobile menu', trigger: 'Open menu', dialog: 'Menu', width: 390 }
  ];
  for (const register of ['grafito', 'pulso']) {
    await setRegister(page, register);
    await setRegister(portals, register);
    await page.mouse.move(0, 0);
    const normal = await readOverlay(overlay);
    const { backgroundColor } = normal;
    const levelTwo = await reference('surface-2');
    const isPulso = register === 'pulso';
    const base = srgb(isPulso ? await reference('bg-canvas') : levelTwo);
    const baseName = isPulso ? 'canvas' : 'level-2';
    assertFill(register, backgroundColor, base, baseName);
    assert(normal.backdropFilter === 'blur(20px) saturate(1.5)', `${register}: keep overlay blur and saturation`);
    const portalCases = isPulso ? [...portalledPanels, { ...sectionNav, bounded: true }] : portalledPanels;
    for (const { name, trigger, dialog, width, bounded } of portalCases) {
      if (bounded) {
        await portals.evaluate(() => {
          document.documentElement.dataset.egPulsoGlass = 'bounded';
        });
      }
      await portals.setViewportSize({ width, height: 800 });
      await portals.getByRole('button', { name: trigger, exact: true }).click();
      const panel = portals.getByRole('dialog', { name: dialog, exact: true });
      const { backgroundColor: fill, backdropFilter } = await readOverlay(panel);
      const label = `${register}: ${name}${bounded ? ' (bounded)' : ''}`;
      console.log(`${label} (${width}px) — ${fill}`);
      if (isPulso && name === sectionNav.name) {
        // #780 preserves the independent #698 dock paint, with or without a bounded backdrop.
        const [expectedFill, expectedFilter] = bounded
          ? ['rgba(10, 10, 10, 0.92)', 'blur(16px)']
          : ['rgb(10, 10, 10)', 'none'];
        assert(
          fill === expectedFill && backdropFilter === expectedFilter,
          `${label}: expected #698 fill ${expectedFill} and filter ${expectedFilter}, got ${fill} and ${backdropFilter}`
        );
      } else {
        assertFill(label, fill, base, baseName);
      }
      await portals.keyboard.press('Escape');
      await panel.waitFor({ state: 'hidden' });
      if (bounded) {
        await portals.evaluate(() => {
          document.documentElement.removeAttribute('data-eg-pulso-glass');
        });
      }
    }
    const rows = [];
    for (const { role, text, ink, hover, minimum = 4.5 } of measurements) {
      const target = overlay.getByText(text, { exact: true });
      if (hover) {
        await target.hover();
      }
      const paint = await target.evaluate((element) => {
        const backgrounds = [];
        const unsupported = [];
        const probe = document.querySelector('[data-testid="color-reference"]');
        const toSrgb = (value) => {
          if (/^(?:rgba?\(|color\(srgb )/.test(value)) {
            return value;
          }
          // Tailwind /alpha tints use Oklab. Resolve the actual color to bounded
          // sRGB channels without quantizing it to an 8-bit canvas pixel.
          probe.style.color = `color(from ${value} srgb clamp(0, r, 1) clamp(0, g, 1) clamp(0, b, 1) / alpha)`;
          return getComputedStyle(probe).color;
        };
        const splitList = (value) => {
          const items = [];
          let depth = 0;
          let start = 0;
          for (const { 0: token, index } of value.matchAll(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[(),]/g)) {
            if (token === ',' && depth === 0) {
              items.push(value.slice(start, index).trim());
              start = index + 1;
            } else if (token === '(' || token === ')') {
              depth += token === '(' ? 1 : -1;
            }
          }
          return [...items, value.slice(start).trim()];
        };
        for (let node = element; node !== document.body; node = node.parentElement) {
          const { backgroundColor, backgroundImage } = getComputedStyle(node);
          const layers = [[{ color: toSrgb(backgroundColor) }]];
          // The first listed CSS image is closest to the viewer.
          for (const image of splitList(backgroundImage).reverse()) {
            if (image === 'none') {
              continue;
            }
            const descriptor = node.localName + (node.classList.length ? `.${node.classList[0]}` : '');
            if (!image.startsWith('linear-gradient(')) {
              unsupported.push(`${descriptor}: ${image}`);
              continue;
            }
            const stops = splitList(image.slice('linear-gradient('.length, -1)).flatMap((stop) => {
              // Computed colors are resolved functions; direction and interpolation hints have no color.
              const color = /^(?:[a-z-]+\([^)]*\)|[a-z]+)(?=\s|$)/i.exec(stop)?.[0];
              return color && CSS.supports('color', color) ? [{ color: toSrgb(color), stop }] : [];
            });
            if (stops.length < 2) {
              unsupported.push(`${descriptor}: could not resolve the stops of ${image}`);
            } else {
              layers.push(stops);
            }
          }
          backgrounds.unshift(...layers);
        }
        const color = getComputedStyle(element).color;
        return { color, backgrounds, unsupported };
      });
      if (paint.unsupported.length > 0) {
        rows.push({ role, ratio: 'unsupported', minimum, worstStop: '—' });
        failures.push(`${register}: ${role} under unsupported paint: ${paint.unsupported.join('; ')}`);
        continue;
      }
      const candidates = paint.backgrounds.reduce(
        (underlays, layer) =>
          underlays.flatMap(({ background, stops }) =>
            layer.map(({ color, stop }) => ({
              background: over(srgb(color), background),
              stops: stop ? [...stops, stop] : stops
            }))
          ),
        [{ background: white, stops: [] }]
      );
      const foreground = srgb(paint.color);
      const worst = candidates.reduce(
        (lowest, { background, stops }) => {
          const ratio = contrast(foreground, background);
          return ratio < lowest.ratio ? { ratio, stops } : lowest;
        },
        { ratio: Infinity, stops: [] }
      );
      const ratio = worst.ratio.toFixed(3);
      const worstStop = worst.stops.join(' over ') || '—';
      rows.push({ role, ratio, minimum, worstStop });
      assert(worst.ratio >= minimum, `${register}: ${role} ${ratio}:1 < ${minimum}:1 (worst stop: ${worstStop})`);
      if (ink) {
        assert(paint.color === (await reference(ink)), `${register}: ${role} must use ${ink}, got ${paint.color}`);
      }
    }
    console.log(`\n${register} — ${backgroundColor} over white`);
    console.table(rows);

    for (const [label, token] of [
      ['Quiet overlay link', 'fg-default'],
      ['Raised link', 'link-default']
    ]) {
      const link = page.getByRole('link', { name: label });
      const expected = await reference(token);
      const paint = () =>
        link.evaluate((element) => {
          const { color, textDecorationLine } = getComputedStyle(element);
          return { color, textDecorationLine };
        });
      const rest = await paint();
      await link.hover();
      const hover = await paint();
      assert(
        rest.color === expected &&
          hover.color === expected &&
          rest.textDecorationLine === 'underline' &&
          hover.textDecorationLine === 'none',
        `${register}: ${label} must keep its ink and lose only its underline on hover`
      );
    }
    await setTransparency('reduce');
    const reduced = await readOverlay(overlay);
    assert(
      reduced.backgroundColor === levelTwo && reduced.backdropFilter === 'none',
      `${register}: reduced transparency must use solid level 2 with no filter, got ${JSON.stringify(reduced)}`
    );
    assert(
      reduced.borderTopColor === normal.borderTopColor && reduced.boxShadow === normal.boxShadow,
      `${register}: reduced transparency must keep the overlay border and shadows`
    );
    await setTransparency('no-preference');
  }
  if (failures.length > 0) {
    console.error(failures.join('\n'));
    process.exitCode = 1;
  } else {
    console.log(
      `\n${measurements.length * 2} contrast checks and 7 portalled panel fills passed; preserved Link and reduced-transparency behavior.`
    );
  }
} finally {
  await browser.close();
}
