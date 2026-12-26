import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { createServer } from '../dist/server.js';
import { makeArtifact } from './capability-fixture.mjs';

const artifact = JSON.parse(readFileSync(new URL('../../system/design-system.json', import.meta.url), 'utf8'));
const golden = readFileSync(new URL('../../system/system.md', import.meta.url), 'utf8');

test('find_capability filters discovery and claims by surface before applying register', async () => {
  const data = makeArtifact();
  for (const row of [...data.components, ...data.catalog]) {
    row.surface = row.name === 'Footer' ? 'web' : row.name.startsWith('TopBar') ? 'app' : 'common';
  }
  const server = createServer(data);
  const client = new Client({ name: 'surface-test', version: '1' });
  const [transport, peer] = InMemoryTransport.createLinkedPair();
  await server.connect(peer);
  await client.connect(transport);
  const call = (name, args) => client.callTool({ name, arguments: args });
  try {
    const find = async (args) => {
      const response = await call('find_capability', args);
      assert.notEqual(response.isError, true);
      return JSON.parse(response.content[0].text);
    };
    const web = await find({ need: 'footer', surface: 'web', register: 'pulso' });
    assert.equal(web.matches[0].component, 'Footer');
    assert.deepEqual(web.matches[0].registerValues, ['none', 'grafito']);
    for (const args of [{ need: 'footer' }, { component: 'Footer', prop: 'register' }]) {
      const app = await find({ ...args, surface: 'app' });
      assert.equal(app.available, false);
      assert.ok(app.matches.every(({ component }) => component !== 'Footer'));
    }
    for (const surface of ['web', 'app']) {
      const bar = await find({ need: 'bar', surface });
      assert.ok(bar.matches.some(({ component }) => component === 'ProgressBar'));
      assert.equal(
        bar.matches.some(({ component }) => component === 'TopBar'),
        surface === 'app'
      );
      const token = await find({ need: 'content max', surface, register: 'pulso' });
      assert.equal(token.matches[0].registerValue, '1200px');
    }
    for (const name of ['find_capability', 'get_design_system_md']) {
      const invalid = await call(name, { surface: 'common', ...(name === 'find_capability' ? { need: 'bar' } : {}) });
      assert.equal(invalid.isError, true);
      assert.match(invalid.content[0].text, /surface/);
    }
    const missing = await call('find_capability', { surface: 'app' });
    assert.equal(missing.isError, true);
    assert.equal(missing.content[0].text, 'find_capability needs at least one of need, component, prop or variant');
  } finally {
    await client.close();
    await server.close();
  }
});

test('get_design_system_md returns the golden bytes and artifact version over stdio', async () => {
  const client = new Client({ name: 'system-md-test', version: '1.0.0' });
  const executable = fileURLToPath(new URL('../dist/index.js', import.meta.url));
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [executable] }));
  try {
    const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
    assert.deepEqual(client.getServerVersion(), { name: '@egdev/mcp', version: manifest.version });
    const { tools } = await client.listTools();
    const tool = tools.find((entry) => entry.name === 'get_design_system_md');
    assert.ok(tool, 'get_design_system_md is listed');
    assert.equal(tool.inputSchema.type, 'object');
    const response = await client.callTool({ name: 'get_design_system_md', arguments: {} });
    assert.notEqual(response.isError, true);
    const result = JSON.parse(response.content[0].text);
    assert.deepEqual(result.designSystem, {
      name: artifact.name,
      schemaVersion: artifact.schemaVersion,
      packages: artifact.packages
    });
    assert.deepEqual(Buffer.from(result.systemMd), Buffer.from(golden));
    assert.ok(result.systemMd.includes('## Pulso token scope'));
    assert.ok(result.systemMd.includes(':root[data-eg-register="pulso"]'));
    for (const [surface, included, excluded] of [
      ['app', 'AppShell', 'WebTemplate'],
      ['web', 'WebTemplate', 'AppShell']
    ]) {
      const scoped = await client.callTool({ name: 'get_design_system_md', arguments: { surface } });
      assert.notEqual(scoped.isError, true);
      const { systemMd } = JSON.parse(scoped.content[0].text);
      assert.ok(Buffer.byteLength(systemMd) < Buffer.byteLength(golden));
      assert.ok(systemMd.includes(`### ${included}\n`));
      assert.ok(systemMd.includes('### Button\n'));
      assert.ok(!systemMd.includes(`### ${excluded}\n`));
    }
    for (const [name, pulso, app] of [
      ['--content-max', '1200px', '1024px'],
      ['--text-body-default', '16px', '12.8px']
    ]) {
      assert.ok(result.systemMd.includes(`| \`${name}\` | \`${pulso}\` | \`${app}\` | tokenScopes[]`), name);
      const response = await client.callTool({ name: 'get_tokens', arguments: { prefix: name } });
      assert.notEqual(response.isError, true);
      const filtered = JSON.parse(response.content[0].text);
      assert.equal(filtered.total, name === '--content-max' ? 1 : 4);
      assert.equal(filtered.tokens.find((entry) => entry.name === name)?.value, app, name);
    }
  } finally {
    await client.close();
  }
});
