// AC19 (docs/distribution/egdev-ds-cli.md §10, §13, Q12): real consumers of the real release set.
// The workspace must be built first (`pnpm build`; CI runs it before this test). Pack into a
// temporary folder, never into `release/`. Check npm + Vite and pinned Next.js in both CSS modes.
// Chrome measures the actual TopBar query container and tab order. Upgrade uses the same
// tarballs under a second commit, which is what upgrade keys on.
//
// AC37 (#705, docs/proposals/tooling-2026-12/705-init-upgrade-in-workspaces.md) runs the same flow for an app
// that is one package of a pnpm workspace and of an npm workspace: the real package manager installs from the
// workspace root and writes the root lockfile.
//
// The installs need the network. Locally the test is skipped with a message when the registry does
// not resolve, or when EGDEV_SKIP_CLI_CONSUMER=1. In CI (`CI` set) an offline registry fails instead.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lookup } from 'node:dns/promises';
import { once } from 'node:events';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import test, { after } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import manifest from '../package.json' with { type: 'json' };
import { readRelease } from '../packages/cli/src/release.mjs';
import { runReleasePack } from './lib/pack-packages.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const bin = join(root, 'packages/cli/bin/egdev-ds.mjs');
const devDependencies = manifest.devDependencies;
const versions = {
  react: devDependencies.react,
  typescript: devDependencies.typescript,
  vite: devDependencies.vite,
  tailwindcss: devDependencies.tailwindcss,
  // Not root dependencies: the versions the website consumer runs (egdev-website/package.json).
  next: '16.4.5',
  postcss: '8.5.29'
};

async function skipReason() {
  if (process.env.EGDEV_SKIP_CLI_CONSUMER === '1') {
    return 'EGDEV_SKIP_CLI_CONSUMER=1: skipping the networked end-to-end consumer test.';
  }
  try {
    await lookup('registry.npmjs.org');
    return false;
  } catch {
    return process.env.CI
      ? false
      : 'Offline: registry.npmjs.org does not resolve; the end-to-end consumer test needs the network (CI runs it).';
  }
}

// Keep install and build caches within the same scratch tree as the consumer apps.
const scratch = mkdtempSync(join(tmpdir(), 'egdev-cli-consumer-'));
after(() => rmSync(scratch, { recursive: true, force: true }));
const telemetryVariable = 'NEXT_TELEMETRY_DISABLED';
const childEnv = {
  ...Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('npm_'))),
  [telemetryVariable]: '1',
  ['npm_config_cache']: join(scratch, 'npm-cache'),
  ['npm_config_store_dir']: join(scratch, 'pnpm-store'),
  ['npm_config_cache_dir']: join(scratch, 'pnpm-cache'),
  ['npm_config_state_dir']: join(scratch, 'pnpm-state'),
  ['XDG_CACHE_HOME']: join(scratch, 'cache')
};

function run(cwd, command, args, timeout = 300_000) {
  const result = spawnSync(command, args, {
    cwd,
    env: childEnv,
    encoding: 'utf8',
    timeout,
    maxBuffer: 64 * 1024 * 1024
  });
  return { status: result.status, stdout: result.stdout ?? '', stderr: result.stderr ?? '', error: result.error };
}

function ok(result, label) {
  assert.equal(
    result.status,
    0,
    `${label} failed (${result.error ?? 'exit'} ${result.status}):\n${result.stdout}\n${result.stderr}`
  );
  return result.stdout;
}

function write(path, content) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
}

const json = (value) => `${JSON.stringify(value, null, 2)}\n`;

// Release A is the real pack; release B is the same tarballs under another commit.
function packReleases(work = scratch) {
  for (const built of ['packages/ui/dist', 'packages/tokens/dist', 'packages/mcp/dist/index.js']) {
    assert.ok(existsSync(join(root, built)), `Missing ${built}: run pnpm build before this test.`);
  }
  const releaseA = join(work, 'release-a');
  const lines = [];
  const exitCode = runReleasePack({
    root,
    destination: releaseA,
    build: false,
    log: (line) => lines.push(line),
    error: (line) => lines.push(line)
  });
  assert.equal(exitCode, 0, `release:pack failed:\n${lines.join('\n')}`);
  const record = readRelease(releaseA);
  assert.deepEqual(
    record.packages.map(({ name }) => name),
    ['@egdev/tokens', '@egdev/ui', '@egdev/system', '@egdev/mcp', '@egdev/cli']
  );
  const releaseB = join(work, 'release-b');
  mkdirSync(releaseB);
  for (const name of readdirSync(releaseA).filter((file) => file.endsWith('.tgz'))) {
    copyFileSync(join(releaseA, name), join(releaseB, name));
  }
  const commitB = createHash('sha1').update(`b:${record.commit}`).digest('hex');
  write(join(releaseB, 'release.json'), json({ ...record, commit: commitB }));
  const cli = record.packages.find((entry) => entry.name === '@egdev/cli');
  return {
    releaseA,
    releaseB,
    shortA: record.commit.slice(0, 7),
    shortB: commitB.slice(0, 7),
    cliTarball: join(releaseA, cli.file),
    record,
    // A local pack of a work-in-progress tree is dirty; CI packs a clean checkout.
    dirty: record.dirty ? ['--allow-dirty'] : []
  };
}

// The app files shared by the single-package and the workspace Vite consumers, without a lockfile.
function viteApp(project, packageName, mode) {
  const tailwind = mode === 'tailwind';
  write(
    join(project, 'package.json'),
    json({
      name: packageName,
      private: true,
      type: 'module',
      scripts: { build: 'vite build' },
      dependencies: { react: versions.react, 'react-dom': versions.react },
      devDependencies: {
        postcss: versions.postcss,
        typescript: versions.typescript,
        vite: versions.vite,
        ...(tailwind ? { '@tailwindcss/vite': versions.tailwindcss, tailwindcss: versions.tailwindcss } : {})
      }
    })
  );
  write(
    join(project, 'index.html'),
    '<!doctype html>\n<html lang="en">\n  <body>\n    <div id="root"></div>\n    <script type="module" src="/src/main.ts"></script>\n  </body>\n</html>\n'
  );
  write(
    join(project, 'src/main.ts'),
    [
      "import { Button } from '@egdev/ui';",
      "import { createElement } from 'react';",
      "import { createRoot } from 'react-dom/client';",
      "import './index.css';",
      '',
      "const host = document.getElementById('root');",
      'if (host) {',
      "  createRoot(host).render(createElement(Button, null, 'Go'));",
      '}',
      ''
    ].join('\n')
  );
  if (tailwind) {
    write(
      join(project, 'vite.config.mjs'),
      "import tailwind from '@tailwindcss/vite';\nexport default { plugins: [tailwind()] };\n"
    );
  }
  write(join(project, 'src/index.css'), tailwind ? '@import "tailwindcss";\n' : ':root { color-scheme: dark; }\n');
  return project;
}

function npmViteConsumer(work, name, mode) {
  const project = viteApp(join(work, name), 'cli-consumer-npm', mode);
  write(
    join(project, 'package-lock.json'),
    json({
      name: 'cli-consumer-npm',
      lockfileVersion: 3,
      requires: true,
      packages: { '': { name: 'cli-consumer-npm' } }
    })
  );
  return project;
}

// An app that is one package of a workspace (#705), laid out like Guasa: the app in `app/` beside `packages/*`.
// The root holds `.git` (the boundary `egdev-ds` searches up to), the workspace definition and the manager's
// signal, an npm lockfile or a pnpm pin. The app has no lockfile, no `packageManager` and nothing vendored.
// `packages/shared` is a second member the design system never touches, so installs run over a real workspace.
function workspaceConsumer(work, name, manager) {
  const root = join(work, name);
  const members = ['packages/*', 'app'];
  mkdirSync(join(root, '.git'), { recursive: true });
  write(
    join(root, 'packages/shared/package.json'),
    json({ name: '@consumer/shared', version: '0.0.0', private: true })
  );
  if (manager === 'npm') {
    const rootName = 'cli-consumer-npm-workspace';
    write(join(root, 'package.json'), json({ name: rootName, private: true, workspaces: members }));
    write(
      join(root, 'package-lock.json'),
      json({
        name: rootName,
        lockfileVersion: 3,
        requires: true,
        packages: { '': { name: rootName, workspaces: members } }
      })
    );
  } else {
    write(
      join(root, 'package.json'),
      json({ name: 'cli-consumer-pnpm-workspace', private: true, packageManager: manifest.packageManager })
    );
    write(join(root, 'pnpm-workspace.yaml'), `packages:\n${members.map((member) => `  - '${member}'`).join('\n')}\n`);
  }
  return { root, project: viteApp(join(root, 'app'), '@consumer/app', 'native') };
}

// The cascade fixture stays in JSX; App Router guide examples are checked with the workspace's type pins.
function pnpmNextConsumer(work, name, mode, { typed = false } = {}) {
  const project = join(work, name);
  const tailwind = mode === 'tailwind';
  write(
    join(project, 'package.json'),
    json({
      name: 'cli-consumer-pnpm',
      private: true,
      type: 'module',
      packageManager: manifest.packageManager,
      scripts: { build: 'next build' },
      dependencies: { next: versions.next, react: versions.react, 'react-dom': versions.react },
      devDependencies: {
        postcss: versions.postcss,
        typescript: versions.typescript,
        ...(tailwind ? { '@tailwindcss/postcss': versions.tailwindcss, tailwindcss: versions.tailwindcss } : {}),
        ...(typed
          ? {
              '@types/node': devDependencies['@types/node'],
              '@types/react': devDependencies['@types/react'],
              '@types/react-dom': devDependencies['@types/react-dom']
            }
          : {})
      }
    })
  );
  if (typed) {
    write(join(project, 'tsconfig.json'), json({ compilerOptions: { strict: true, moduleResolution: 'bundler' } }));
  }
  if (tailwind) {
    write(join(project, 'postcss.config.mjs'), "export default { plugins: { '@tailwindcss/postcss': {} } };\n");
  }
  write(join(project, 'src/app/globals.css'), tailwind ? '@import "tailwindcss";\n' : '');
  write(
    join(project, 'src/app/layout.jsx'),
    [
      "import './globals.css';",
      '',
      "export const metadata = { title: 'egdev-ds consumer' };",
      '',
      'export default function RootLayout({ children }) {',
      '  return (',
      '    <html lang="en">',
      '      <body>{children}</body>',
      '    </html>',
      '  );',
      '}',
      ''
    ].join('\n')
  );
  return project;
}

const widths = [899, 900, 901];
const importLines = (mode) =>
  [
    ...(mode === 'tailwind' ? ['tailwindcss', '@egdev/tokens/theme.css'] : ['@egdev/tokens/tokens.css']),
    '@egdev/ui/styles.css'
  ]
    .map((target) => `@import "${target}";\n`)
    .join('');

function writeSpecimen(project, framework) {
  const next = framework === 'next';
  write(
    join(project, next ? 'src/app/page.jsx' : 'src/specimen.jsx'),
    `'use client';
import React from 'react';
import { Button, Link, TopBar, TopBarBrand, TopBarMobileTrigger, TopBarSearchCompact } from '@egdev/ui';

export default function Specimen() {
  return <>
    <TopBar id="fixture-topbar" label="Primary" items={[{ id: 'page', href: '#page', label: 'Desktop destination' }]}>
      <TopBarBrand><Link href="#home" id="fixture-brand">Home mark</Link></TopBarBrand>
      <TopBarSearchCompact><Button id="fixture-search">Compact search</Button></TopBarSearchCompact>
      <TopBarMobileTrigger><Button id="fixture-menu">Open navigation</Button></TopBarMobileTrigger>
    </TopBar>
    <main style={{ paddingTop: 100 }}>
      <Button>After header</Button>
    </main>
  </>;
}
`
  );
  if (!next) {
    write(
      join(project, 'src/main.ts'),
      `import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import Specimen from './specimen';
import './index.css';
createRoot(document.getElementById('root')).render(createElement(Specimen));
`
    );
  }
}

// Only processes and files owned by this scratch fixture participate in browser verification.
async function withProcess(command, args, options, callback, onExit) {
  const child = spawn(command, args, { ...options, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
  let output = '';
  let error;
  const logs = { stdout: '', stderr: '' };
  child.on('error', (failure) => {
    error = failure;
  });
  for (const channel of ['stdout', 'stderr']) {
    child[channel].on('data', (chunk) => {
      output = (output + chunk).slice(-8000);
      if (onExit) {
        logs[channel] += chunk;
      }
    });
  }
  const alive = () => {
    assert.ok(!error && child.exitCode === null && !child.signalCode, `${command} exited: ${error ?? output}`);
  };
  try {
    return await callback(alive);
  } finally {
    if (child.pid && child.exitCode === null && !child.signalCode) {
      const closed = once(child, 'close');
      process.kill(-child.pid, 'SIGTERM');
      await closed;
    }
    onExit?.({ status: child.exitCode, signal: child.signalCode, error, ...logs });
  }
}

async function until(read, name, alive) {
  for (let attempt = 0; attempt < 200; attempt++) {
    alive?.();
    const value = await read();
    if (value) {
      return value;
    }
    await delay(100);
  }
  assert.fail(`Timed out waiting for ${name}`);
}

async function fetchLocal(url) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(2000) });
    return response.ok ? response : null;
  } catch {
    return null;
  }
}

async function withBrowser(callback) {
  const profile = mkdtempSync(join(scratch, 'chrome-'));
  const browserHome = Object.fromEntries(['XDG_CONFIG_HOME', 'XDG_CACHE_HOME'].map((key) => [key, profile]));
  const browserEnv = { ...childEnv, ...browserHome };
  return withProcess(
    process.env.EGDEV_CHROME ?? 'google-chrome',
    [
      '--headless',
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--disable-background-networking',
      '--no-first-run',
      '--window-size=1280,900',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--remote-debugging-port=0',
      `--user-data-dir=${profile}`,
      'about:blank'
    ],
    { env: browserEnv },
    async (alive) => {
      const portFile = join(profile, 'DevToolsActivePort');
      const port = await until(
        () => existsSync(portFile) && Number(readFileSync(portFile, 'utf8').split('\n')[0]),
        'Chrome debugging port',
        alive
      );
      const tab = await until(
        async () => {
          const response = await fetchLocal(`http://127.0.0.1:${port}/json/list`);
          return response && (await response.json()).find(({ type }) => type === 'page');
        },
        'Chrome tab',
        alive
      );
      const socket = new WebSocket(tab.webSocketDebuggerUrl);
      await once(socket, 'open');
      let id = 0;
      const send = (method, params = {}) => {
        const request = ++id;
        return new Promise((resolve, reject) => {
          const timer = setTimeout(() => {
            socket.removeEventListener('message', onMessage);
            reject(new Error(`Chrome did not answer ${method}`));
          }, 10_000);
          function onMessage(event) {
            const reply = JSON.parse(event.data);
            if (reply.id === request) {
              clearTimeout(timer);
              socket.removeEventListener('message', onMessage);
              if (reply.error) {
                reject(new Error(`${method}: ${reply.error.message}`));
              } else {
                resolve(reply.result);
              }
            }
          }
          socket.addEventListener('message', onMessage);
          socket.send(JSON.stringify({ id: request, method, params }));
        });
      };
      try {
        await callback(send, socket);
      } finally {
        socket.close();
      }
    }
  );
}

function reportCommand(t, command, { status, signal, error, stdout, stderr }) {
  t.diagnostic(`${command} (${error ?? signal ?? `exit ${status}`})\nstdout:\n${stdout}\nstderr:\n${stderr}`);
}

async function withProduction(project, framework, callback, t) {
  const next = framework === 'next';
  const buildArgs = ['exec', next ? 'next' : 'vite', 'build'];
  const build = run(project, 'pnpm', buildArgs, 600_000);
  if (t) {
    reportCommand(t, `pnpm ${buildArgs.join(' ')}`, build);
  }
  ok(build, `${framework} production build`);
  const reservation = createServer();
  reservation.listen(0, '127.0.0.1');
  await once(reservation, 'listening');
  const { port } = reservation.address();
  reservation.close();
  await once(reservation, 'close');
  const url = `http://127.0.0.1:${port}`;
  const args = next
    ? ['exec', 'next', 'start', '--hostname', '127.0.0.1', '--port', String(port)]
    : ['exec', 'vite', 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'];
  await withProcess(
    'pnpm',
    args,
    { cwd: project, env: childEnv },
    async (alive) => {
      const response = await until(() => fetchLocal(url), `${framework} production server`, alive);
      assert.match(
        await response.text(),
        next ? /\/_next\/static\// : /\/assets\//,
        'Only production HTML/assets count'
      );
      await callback(url);
    },
    t && ((result) => reportCommand(t, `pnpm ${args.join(' ')}`, result))
  );
}

async function evaluate(send, expression) {
  const response = await send('Runtime.evaluate', { expression, returnByValue: true });
  assert.ok(!response.exceptionDetails, JSON.stringify(response.exceptionDetails));
  return response.result.value;
}

function dimension(node) {
  const { width, height } = node.getBoundingClientRect();
  return [getComputedStyle(node).display, width, height];
}

async function measureTopBar(send, width) {
  const layout = await evaluate(
    send,
    `(() => {
    const size = ${dimension};
    const header = document.getElementById('fixture-topbar');
    header.style.width = '${width}px';
    const container = [...header.querySelectorAll('div')].find((node) => getComputedStyle(node).containerType === 'inline-size');
    const search = document.getElementById('fixture-search');
    const menu = document.getElementById('fixture-menu');
    document.getElementById('fixture-brand').focus();
    return {
      width: container.getBoundingClientRect().width,
      rootContainer: getComputedStyle(header).containerName,
      search: size(search.parentElement), searchControl: size(search),
      menu: size(menu.parentElement), menuControl: size(menu),
      nav: size(header.querySelector('nav[aria-label="Primary"]'))
    };
  })()`
  );
  const tab = [];
  for (let step = 0; step < (width <= 900 ? 3 : 2); step++) {
    for (const type of ['rawKeyDown', 'keyUp']) {
      await send('Input.dispatchKeyEvent', { type, key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
    }
    tab.push(
      await evaluate(
        send,
        "document.activeElement === document.body ? '(body)' : document.activeElement.textContent.trim()"
      )
    );
  }
  return { ...layout, tab };
}

function assertTopBar(layout, compact) {
  for (const slot of ['search', 'menu']) {
    assert.equal(layout[slot][0], compact ? 'block' : 'none', `${slot} slot at ${layout.width}px`);
    const [, width, height] = layout[`${slot}Control`];
    assert.equal(width > 0 && height > 0, compact);
  }
  assert.equal(layout.nav[0] !== 'none', !compact);
  assert.deepEqual(
    layout.tab,
    compact ? ['Compact search', 'Open navigation', 'After header'] : ['Desktop destination', 'After header']
  );
}

async function assertCascade(t, send, url, setup) {
  await send('Emulation.setEmulatedMedia', {
    features: [
      { name: 'forced-colors', value: 'none' },
      { name: 'prefers-reduced-motion', value: 'no-preference' }
    ]
  });
  await send('Page.navigate', { url: `${url}/?#${setup}` });
  await until(
    () => evaluate(send, "document.readyState === 'complete' && Boolean(document.getElementById('fixture-menu'))"),
    'mounted TopBar and loaded production stylesheets'
  );
  const preferences = await evaluate(
    send,
    `({
      colorScheme: getComputedStyle(document.documentElement).colorScheme,
      reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
      forcedColors: matchMedia('(forced-colors: active)').matches,
      viewport: innerWidth,
      dpr: devicePixelRatio
    })`
  );
  t.diagnostic(JSON.stringify({ setup, ...preferences }));
  assert.equal(preferences.colorScheme, 'dark');
  assert.equal(preferences.reducedMotion || preferences.forcedColors, false);
  for (const width of widths) {
    const layout = await measureTopBar(send, width);
    t.diagnostic(JSON.stringify({ setup, ...layout }));
    assert.equal(layout.width, width, 'measure the actual query container, not the viewport');
    assert.equal(layout.rootContainer, 'none', 'the shipped utility overrides the legacy components layer');
    assertTopBar(layout, width <= 900);
  }
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'active' }] });
  assert.equal(await evaluate(send, "matchMedia('(forced-colors: active)').matches"), true);
  assertTopBar(await measureTopBar(send, 901), false);
}

function readAppExample(doc, file) {
  const markdown = readFileSync(join(root, doc), 'utf8');
  for (const [, code] of markdown.matchAll(/^```tsx\n([\s\S]*?)^```$/gm)) {
    const [comment] = code.split('\n', 1);
    if (comment === `// ${file}` || comment.startsWith(`// ${file} — `)) {
      return code;
    }
  }
  assert.fail(`${doc} is missing the TSX example for ${file}`);
}

function writeTabsRoute(project) {
  write(
    join(project, 'src/app/tabs/page.tsx'),
    `import { ClientTabs } from './client-tabs';

export default function Page() {
  return <ClientTabs label="Post views" initialValue="queue" items={[
    { value: 'queue', label: 'Queue', content: 'Queued posts' },
    { value: 'drafts', label: 'Drafts', content: 'Draft posts' }
  ]} />;
}
`
  );
  write(
    join(project, 'src/app/tabs/client-tabs.tsx'),
    `'use client';

import { Tabs } from '@egdev/ui';
import { useEffect, useState } from 'react';

type ClientTabsProps = {
  label: string;
  initialValue: string;
  items: { value: string; label: string; content: string }[];
};

export function ClientTabs({ label, initialValue, items }: ClientTabsProps) {
  const [value, setValue] = useState(initialValue);
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  return <main data-hydrated={hydrated}>
    <Tabs label={label} items={items} value={value} onValueChange={setValue} />
  </main>;
}
`
  );
}

async function assertHydratedTabs(t, send, socket, url) {
  const errors = [];
  socket.addEventListener('message', ({ data }) => {
    const { method, params } = JSON.parse(data);
    if (method === 'Runtime.exceptionThrown') {
      errors.push(params.exceptionDetails.exception?.description ?? params.exceptionDetails.text);
    }
    if (method === 'Runtime.consoleAPICalled') {
      const message = params.args.map(({ value, description }) => description ?? value).join(' ');
      if (params.type === 'error' || (params.type === 'warning' && /hydrat|React error/i.test(message))) {
        errors.push(message);
      }
    }
  });
  await send('Runtime.enable');
  await send('Page.navigate', { url: `${url}/tabs` });
  await until(
    () =>
      evaluate(
        send,
        `document.readyState === 'complete' && Boolean(document.querySelector('main[data-hydrated="true"]'))`
      ),
    'controlled Tabs hydration'
  );
  const state = () =>
    evaluate(
      send,
      `({
    tabs: [...document.querySelectorAll('[role="tablist"][aria-label="Post views"] [role="tab"]')]
      .map(node => [node.textContent.trim(), node.getAttribute('aria-selected')]),
    panels: [...document.querySelectorAll('[role="tabpanel"]')]
      .filter(node => !node.hidden && node.getClientRects().length && getComputedStyle(node).visibility === 'visible')
      .map(node => node.textContent.trim()),
    focused: document.activeElement?.getAttribute('role') === 'tab' ? document.activeElement.textContent.trim() : null
  })`
    );
  const before = await state();
  assert.deepEqual(before.tabs, [
    ['Queue', 'true'],
    ['Drafts', 'false']
  ]);
  assert.deepEqual(before.panels, ['Queued posts']);
  await evaluate(send, `document.querySelector('[role="tab"][aria-selected="true"]').focus()`);
  for (const type of ['rawKeyDown', 'keyUp']) {
    await send('Input.dispatchKeyEvent', { type, key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 });
  }
  const after = await until(async () => {
    const current = await state();
    return current.panels.includes('Draft posts') && current;
  }, 'Drafts panel after ArrowRight');
  assert.deepEqual(after, {
    tabs: [
      ['Queue', 'false'],
      ['Drafts', 'true']
    ],
    panels: ['Draft posts'],
    focused: 'Drafts'
  });
  assert.deepEqual(errors, [], 'No console hydration or runtime errors before or after selection');
  t.diagnostic(JSON.stringify({ route: '/tabs', key: 'ArrowRight', before, after, errors }));
}

const skip = await skipReason();

test('Website #389: packed App Router boundary', { skip, timeout: 1_080_000 }, async (t) => {
  const proposal = 'docs/proposals/website-i/389-react-server-components.md';
  const guide = 'docs/distribution/install.md';
  const pageFile = 'src/app/page.tsx';
  const entryFile = 'src/app/ui-client.ts';
  const approvedPage = readAppExample(proposal, pageFile);
  const work = join(scratch, 'website-389');
  const release = packReleases(work);
  t.diagnostic(
    JSON.stringify({
      node: process.version,
      next: versions.next,
      react: versions.react,
      mode: 'native',
      commit: release.record.commit,
      dirty: release.record.dirty,
      packages: release.record.packages
    })
  );
  const install = (project, name) => {
    const args = ['init', name, '--from', release.releaseA, ...release.dirty];
    const output = ok(run(work, process.execPath, [bin, ...args]), 'egdev-ds init');
    assert.match(output, new RegExp(`Initialized at ${release.shortA}; 5 vendored integrities verified\\.`));
    assert.equal(readFileSync(join(project, 'src/app/globals.css'), 'utf8'), importLines('native'));
  };

  await t.test('direct server import fails at the packed React context boundary', (t) => {
    const project = pnpmNextConsumer(work, 'direct', 'native', { typed: true });
    write(join(project, pageFile), approvedPage.replace("from './ui-client'", "from '@egdev/ui'"));
    install(project, 'direct');
    // Next's prerender stack points to the route and elides the bundle frames. Resolve the
    // installed barrel and its React server condition separately instead of matching a minified alias.
    const probe = run(project, process.execPath, [
      '--conditions=react-server',
      '--input-type=module',
      '--eval',
      `import * as React from 'react';
console.log(JSON.stringify({ ui: import.meta.resolve('@egdev/ui'), version: React.version, context: typeof React.createContext }));`
    ]);
    const { ui, version, context } = JSON.parse(ok(probe, 'packed React server condition'));
    assert.ok(fileURLToPath(ui).startsWith(join(project, 'node_modules/')));
    const barrel = readFileSync(new URL(ui), 'utf8');
    assert.doesNotMatch(barrel, /^\s*['"]use client['"]/);
    assert.match(barrel, /\bimport\s*\{[^}]*\bcreateContext\b[^}]*\}\s*from\s*['"]react['"]/);
    assert.deepEqual({ version, context }, { version: versions.react, context: 'undefined' });
    t.diagnostic(`Installed UI barrel imports createContext; react-server (${version}) provides ${context}`);
    const build = run(project, 'pnpm', ['exec', 'next', 'build'], 600_000);
    reportCommand(t, 'pnpm exec next build', build);
    assert.ifError(build.error);
    assert.equal(build.status, 1, `${build.stdout}\n${build.stderr}`);
    assert.match(build.stdout, /Finished TypeScript[\s\S]*Collecting page data/);
    assert.match(build.stderr, /TypeError: [^\n]*\bcreateContext\) is not a function/);
    assert.match(build.stderr, /Failed to collect page data for \//);
  });

  await t.test('guide client entry renders initial Badge HTML and hydrates controlled Tabs', async (t) => {
    const entry = readAppExample(guide, entryFile);
    const page = readAppExample(guide, pageFile);
    assert.equal(entry, readAppExample(proposal, entryFile));
    assert.equal(page, approvedPage);
    assert.equal(entry.split('\n')[1], "'use client';");
    assert.match(page, /^import \{ Badge \} from '\.\/ui-client';$/m);
    const project = pnpmNextConsumer(work, 'client-entry', 'native', { typed: true });
    write(join(project, entryFile), entry);
    write(join(project, pageFile), page);
    writeTabsRoute(project);
    install(project, 'client-entry');
    await withProduction(
      project,
      'next',
      async (url) => {
        const response = await fetch(url, { signal: AbortSignal.timeout(2000) });
        assert.equal(response.status, 200);
        let markup = await response.text();
        let previousMarkup;
        do {
          previousMarkup = markup;
          markup = markup.replace(/<script\b[^>]*>[\s\S]*?<\/script[^>]*>/gi, '');
        } while (markup !== previousMarkup);
        const badgeTag = /<span\b[^>]*\sclass="(?:[^"\n]*\s)?eg-badge(?:\s[^"\n]*)?"[^>]*>Available<\/span>/;
        const badge = markup.match(badgeTag)?.[0];
        assert.ok(badge, 'The initial HTML must contain the Badge element, not just its flight payload');
        t.diagnostic(`GET / → ${response.status}: ${badge}`);
        await withBrowser(async (send, socket) => {
          t.diagnostic((await send('Browser.getVersion')).product);
          await assertHydratedTabs(t, send, socket, url);
        });
      },
      t
    );
  });
});

test('AC19 real consumers: init → install → ds:doctor → build → upgrade → ds:doctor', {
  skip,
  // Below the CI step timeout (20 min) so a hang reports its cause instead of killing the job.
  timeout: 1_080_000
}, async (t) => {
  const release = packReleases();
  const work = join(scratch, 'consumers');
  mkdirSync(work);
  const egdevDs = (args) => run(work, process.execPath, [bin, ...args]);
  const doctorClean = 'egdev-ds doctor . (';
  // DS014, DS017 and DS052 skip without --from; DS051 skips without design/system.md.
  const doctorSummary = '0 errors, 0 warnings, 4 skipped.';

  await t.test('AC19 npm + Vite (native), UI-only init bootstrapped from the CLI tarball', async (t) => {
    const project = npmViteConsumer(work, 'npm-vite', 'native');
    const init = ok(
      run(work, 'npm', [
        'exec',
        '--yes',
        `--package=${release.cliTarball}`,
        '--',
        'egdev-ds',
        'init',
        'npm-vite',
        '--from',
        release.releaseA,
        ...release.dirty
      ]),
      'npm exec egdev-ds init'
    );
    assert.match(init, new RegExp(`Initialized at ${release.shortA}; 5 vendored integrities verified\\.`));
    const css = readFileSync(join(project, 'src/index.css'), 'utf8');
    assert.ok(css.startsWith('@import "@egdev/tokens/tokens.css";\n@import "@egdev/ui/styles.css";\n'), css);

    let doctor = ok(run(project, 'npm', ['run', '--silent', 'ds:doctor']), 'npm run ds:doctor');
    assert.ok(doctor.includes(`${doctorClean}npm, vite, native)`) && doctor.includes(doctorSummary), doctor);
    ok(run(project, 'npm', ['run', 'build']), 'npm run build');
    assert.ok(existsSync(join(project, 'dist/index.html')), 'vite build writes dist/index.html');

    const upgrade = ok(
      egdevDs(['upgrade', 'npm-vite', '--from', release.releaseB, ...release.dirty]),
      'egdev-ds upgrade'
    );
    assert.match(upgrade, new RegExp(`Upgraded to ${release.shortB}; 5 vendored integrities verified\\.`));
    assert.ok(
      readdirSync(join(project, 'vendor/egdev')).every((file) => file.endsWith(`-${release.shortB}.tgz`)),
      'every vendored tarball carries the new commit'
    );
    doctor = ok(run(project, 'npm', ['run', '--silent', 'ds:doctor']), 'npm run ds:doctor after upgrade');
    assert.ok(doctor.includes(doctorSummary), doctor);
    const again = ok(egdevDs(['upgrade', 'npm-vite', '--from', release.releaseB, ...release.dirty]), 'second upgrade');
    assert.match(again, new RegExp(`Already at ${release.shortB}; 5 vendored integrities verified; no changes\\.`));
    writeSpecimen(project, 'vite');
    await withBrowser(async (send) => {
      t.diagnostic((await send('Browser.getVersion')).product);
      await withProduction(project, 'vite', (url) => assertCascade(t, send, url, 'ui-only'));
    });
  });

  for (const framework of ['vite', 'next']) {
    for (const mode of ['native', 'tailwind']) {
      const name = `${framework}-${mode}`;
      await t.test(`${framework} production — ${mode}: packed UI cascade`, async (t) => {
        const next = framework === 'next';
        const project = (next ? pnpmNextConsumer : npmViteConsumer)(work, name, mode);
        writeSpecimen(project, framework);
        const css = join(project, next ? 'src/app/globals.css' : 'src/index.css');
        const args = ['init', name, '--from', release.releaseA, '--packages', 'tokens,ui,system,mcp', ...release.dirty];
        const init = ok(
          next
            ? egdevDs(args)
            : run(work, 'npm', ['exec', '--yes', `--package=${release.cliTarball}`, '--', 'egdev-ds', ...args]),
          'init full set'
        );
        assert.match(init, new RegExp(`Initialized at ${release.shortA}; 5 vendored integrities verified\\.`));
        const initialCss = readFileSync(css, 'utf8');
        const diagnose = () => {
          const pm = next ? 'pnpm' : 'npm';
          const command = pm === 'npm' ? ['run', '--silent', 'ds:doctor'] : ['--silent', 'ds:doctor'];
          const result = ok(run(project, pm, command), 'doctor');
          assert.ok(
            result.includes(`${doctorClean}${pm}, ${framework}, ${mode})`) && result.includes(doctorSummary),
            result
          );
        };
        assert.ok(initialCss.startsWith(importLines(mode)), `Fresh CSS imports were: ${initialCss}`);
        diagnose();
        await withBrowser(async (send) => {
          t.diagnostic((await send('Browser.getVersion')).product);
          await withProduction(project, framework, (url) => assertCascade(t, send, url, mode));
        });
        const upgrade = ok(
          egdevDs(['upgrade', name, '--from', release.releaseB, ...release.dirty]),
          'upgrade full set'
        );
        assert.match(upgrade, new RegExp(`Upgraded to ${release.shortB}; 5 vendored integrities verified\\.`));
        diagnose();
        assert.equal(readFileSync(css, 'utf8'), initialCss, relative(project, css));
      });
    }
  }
});

// `ds:doctor` is warning-only for these findings and exits 0; its text report is read for the header, the summary
// line and the codes of the warnings.
function doctorReport(output) {
  const lines = output.split('\n');
  return {
    header: lines[0],
    summary: lines.find((line) => /^\d+ errors?, \d+ warnings?, \d+ skipped\.$/.test(line)),
    warnings: lines.filter((line) => /^DS\d+ warning /.test(line)).map((line) => line.split(' ')[0])
  };
}

// What `init` and `upgrade` leave in an app of a workspace, read from the real package manager's own files (#705):
// the app keeps the tarballs and its dependency specifiers; the workspace root keeps the `@egdev/*` overrides and the
// lockfile, with root-relative `file:` paths. `names` maps each package to its vendored tarball name; `stale` is the
// short commit of the previous release, which no file may mention after an upgrade.
function assertWorkspaceLayout(manager, { root, project }, names, stale) {
  const packages = Object.keys(names);
  const read = (...parts) => readFileSync(join(root, ...parts), 'utf8');
  const files = { 'package.json': read('package.json'), 'app/package.json': read('app/package.json') };
  const appManifest = JSON.parse(files['app/package.json']);
  const rootManifest = JSON.parse(files['package.json']);
  const specifiers = { ...appManifest.dependencies, ...appManifest.devDependencies };
  assert.deepEqual(readdirSync(join(project, 'vendor/egdev')).sort(), Object.values(names).sort(), 'vendored tarballs');
  assert.ok(!existsSync(join(root, 'vendor')), 'nothing is vendored at the workspace root');
  for (const lockfile of ['package-lock.json', 'pnpm-lock.yaml']) {
    assert.ok(!existsSync(join(project, lockfile)), `the app has no ${lockfile} of its own`);
  }
  assert.equal(appManifest.overrides, undefined, 'overrides belong to the workspace root');
  assert.equal(appManifest.packageManager, undefined, 'the workspace root decides the manager');
  for (const name of packages) {
    assert.equal(specifiers[name], `file:./vendor/egdev/${names[name]}`, `${name} in the app`);
  }
  // The MCP server entry is relative to the app, where the manager put the package: pnpm links it below the app, while
  // npm hoists it to the workspace root and leaves nothing below the app. An MCP client started in the app runs it.
  const { command, args } = JSON.parse(read('app/.mcp.json')).mcpServers['egdev-design-system'];
  const script = `${manager === 'npm' ? '../' : ''}node_modules/@egdev/mcp/dist/index.js`;
  assert.deepEqual({ command, args }, { command: 'node', args: [script] }, 'the server entry in app/.mcp.json');
  assert.ok(existsSync(resolve(project, script)), `${script} exists from the app`);
  assert.equal(
    existsSync(join(project, 'node_modules/@egdev/mcp')),
    manager === 'pnpm',
    'only pnpm puts @egdev/mcp below the app'
  );
  ok(run(project, process.execPath, [script], 60_000), `node ${script} from the app (stdin closed)`);
  if (manager === 'pnpm') {
    // pnpm takes root-relative paths in pnpm-workspace.yaml and writes them root-relative in its lockfile; the
    // root manifest keeps only the keys it had, and no global setting is added.
    assert.deepEqual(Object.keys(rootManifest).sort(), ['name', 'packageManager', 'private']);
    const yaml = read('pnpm-workspace.yaml');
    const pins = yaml.split('\n').map((line) => line.replaceAll(/['"]/g, '').trim());
    const lock = read('pnpm-lock.yaml');
    for (const name of packages) {
      assert.ok(pins.includes(`${name}: file:./app/vendor/egdev/${names[name]}`), `${name} in pnpm-workspace.yaml`);
      assert.ok(lock.includes(`${name}@file:app/vendor/egdev/${names[name]}`), `${name} in pnpm-lock.yaml`);
    }
    assert.ok(!yaml.includes('strictPeerDependencies'), 'no global pnpm setting is written to the root');
    Object.assign(files, { 'pnpm-workspace.yaml': yaml, 'pnpm-lock.yaml': lock });
  } else {
    // npm resolves a root override path from the app folder, not from the root (step 0, real npm 11.19.1): the one
    // override, for the transitive @egdev/mcp -> @egdev/system edge, reads like the app's own specifier. The lockfile
    // holds root-relative `resolved` paths without `./`, and the member entry keeps the app-relative specifiers.
    assert.deepEqual(Object.keys(rootManifest).sort(), ['name', 'overrides', 'private', 'workspaces']);
    assert.deepEqual(rootManifest.overrides, { '@egdev/system': `file:./vendor/egdev/${names['@egdev/system']}` });
    const text = read('package-lock.json');
    const lock = JSON.parse(text);
    const member = { ...lock.packages.app.dependencies, ...lock.packages.app.devDependencies };
    for (const name of packages) {
      assert.equal(lock.packages[`node_modules/${name}`]?.resolved, `file:app/vendor/egdev/${names[name]}`, name);
      assert.equal(member[name], specifiers[name], `${name} in the member entry of package-lock.json`);
    }
    files['package-lock.json'] = text;
  }
  if (stale) {
    for (const [file, text] of Object.entries(files)) {
      assert.ok(!text.includes(stale), `${file} still mentions the previous release ${stale}`);
    }
  }
}

test('AC37 real workspace consumers: init → install → ds:doctor → build → upgrade → ds:doctor', {
  skip,
  // Below the CI step timeout (20 min) so a hang reports its cause instead of killing the job.
  timeout: 900_000
}, async (t) => {
  const work = join(scratch, 'workspaces');
  const release = packReleases(work);
  const vendored = (commit) =>
    Object.fromEntries(
      release.record.packages.map(({ name, file }) => [name, file.replace(/\.tgz$/, `-${commit}.tgz`)])
    );
  t.diagnostic(
    JSON.stringify({
      node: process.version,
      vite: versions.vite,
      react: versions.react,
      commit: release.record.commit,
      dirty: release.record.dirty
    })
  );
  const managers = {
    pnpm: {
      doctor: ['--silent', 'ds:doctor'],
      frozen: ['install', '--frozen-lockfile'],
      lockfile: 'pnpm-lock.yaml',
      summary: '0 errors, 0 warnings, 4 skipped.',
      warnings: []
    },
    npm: {
      doctor: ['run', '--silent', 'ds:doctor'],
      frozen: ['ci'],
      lockfile: 'package-lock.json',
      // npm hoists @egdev/mcp to the workspace root, so `init` wires app/.mcp.json to ../node_modules/@egdev/mcp and
      // DS050 is as clean as for pnpm (docs/proposals/tooling-2026-12/705-implementation-evidence.md).
      summary: '0 errors, 0 warnings, 4 skipped.',
      warnings: []
    }
  };

  for (const manager of ['pnpm', 'npm']) {
    const { doctor, frozen, lockfile, summary, warnings } = managers[manager];
    await t.test(`AC37 ${manager} workspace: app listed in the workspace packages, no lockfile of its own`, (t) => {
      const fixture = workspaceConsumer(work, `${manager}-workspace`, manager);
      const { root, project } = fixture;
      // Read inside the workspace, where the root's `packageManager` pin decides the pnpm that runs (Corepack).
      t.diagnostic(`${manager} ${ok(run(root, manager, ['--version']), `${manager} --version`).trim()}`);
      const egdevDs = (cwd, args) => run(cwd, process.execPath, [bin, ...args]);
      const diagnose = (when) => {
        const output = ok(run(project, manager, doctor), `${manager} ds:doctor ${when}`);
        const header = `egdev-ds doctor . (${manager} workspace: .., vite, native)`;
        assert.deepEqual(doctorReport(output), { header, summary, warnings }, `${when}:\n${output}`);
      };

      // Run from the workspace root with the app as <project>. npm bootstraps from the CLI tarball, as AC19 does.
      const initArgs = ['init', 'app', '--from', release.releaseA, ...release.dirty];
      const init = ok(
        manager === 'npm'
          ? run(root, 'npm', ['exec', '--yes', `--package=${release.cliTarball}`, '--', 'egdev-ds', ...initArgs])
          : egdevDs(root, initArgs),
        `${manager} workspace init`
      );
      assert.ok(init.includes(`egdev-ds init app (${manager} workspace: .., vite, native) from `), init);
      assert.match(init, new RegExp(`Initialized at ${release.shortA}; 5 vendored integrities verified\\.`));
      assertWorkspaceLayout(manager, fixture, vendored(release.shortA));
      diagnose('after init');
      ok(run(project, manager, ['run', 'build']), `${manager} run build`);
      assert.ok(existsSync(join(project, 'dist/index.html')), 'vite build writes dist/index.html');

      // Upgrade from inside the app: <project> is the current folder and the workspace root is found above it.
      const upgradeArgs = ['upgrade', '.', '--from', release.releaseB, ...release.dirty];
      const upgrade = ok(egdevDs(project, upgradeArgs), `${manager} workspace upgrade`);
      assert.ok(upgrade.includes(`egdev-ds upgrade . (${manager} workspace: .., vite, native) from `), upgrade);
      assert.match(upgrade, new RegExp(`Upgraded to ${release.shortB}; 5 vendored integrities verified\\.`));
      assertWorkspaceLayout(manager, fixture, vendored(release.shortB), release.shortA);
      diagnose('after upgrade');
      const again = ok(egdevDs(project, upgradeArgs), `${manager} second upgrade`);
      assert.match(again, new RegExp(`Already at ${release.shortB}; 5 vendored integrities verified; no changes\\.`));

      // The lockfile the CLI prepared and the manager wrote installs as it stands, with no re-resolution.
      const lock = readFileSync(join(root, lockfile), 'utf8');
      ok(run(root, manager, frozen), `${manager} frozen install`);
      assert.equal(readFileSync(join(root, lockfile), 'utf8'), lock, `${lockfile} is stable`);
      diagnose('after a frozen install');
    });
  }
});
