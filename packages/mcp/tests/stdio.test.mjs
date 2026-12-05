import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { draftConsumerRequestEntry, findCapabilityEntry } from './tool-contracts.mjs';

const artifact = JSON.parse(readFileSync(new URL('../../system/design-system.json', import.meta.url), 'utf8'));
const designSystem = { name: artifact.name, schemaVersion: artifact.schemaVersion, packages: artifact.packages };
const executable = fileURLToPath(new URL('../dist/index.js', import.meta.url));
const names = [
  'draft_consumer_request',
  'find_capability',
  'get_component',
  'get_design_system_md',
  'get_material_recipe',
  'get_tokens',
  'list_components'
];
const invalidArguments = (tool) => `MCP error -32602: Input validation error: Invalid arguments for tool ${tool}`;
const catalogFields = ({ name, package: pkg, level, available, status }) => ({
  name,
  package: pkg,
  level,
  available,
  ...(status === undefined ? {} : { status })
});

test('stdio tools project the installed artifact, validate inputs, and survive errors', async () => {
  const client = new Client({ name: 'test', version: '1.0.0' });
  const transport = new StdioClientTransport({ command: process.execPath, args: [executable], stderr: 'pipe' });
  await client.connect(transport);
  try {
    const { tools } = await client.listTools();
    assert.deepEqual(tools.map((tool) => tool.name).sort(), names);
    for (const tool of tools) {
      assert.equal(tool.inputSchema.type, 'object');
    }
    const call = async (name, args = {}) => client.callTool({ name, arguments: args });
    const value = async (name, args) => JSON.parse((await call(name, args)).content[0].text);
    const components = artifact.catalog.map(catalogFields);
    const listed = await value('list_components');
    for (const name of ['Toast', 'LiveBand']) {
      const row = listed.components.find((entry) => entry.name === name);
      assert.equal(row.status, 'family', name);
      assert.equal(row.available, false, name);
    }
    assert.deepEqual(listed, { designSystem, components, total: components.length });
    const selected = components.filter(
      (entry) => entry.package === components[0].package && entry.level === components[0].level
    );
    assert.deepEqual(await value('list_components', { package: components[0].package, level: components[0].level }), {
      designSystem,
      components: selected,
      total: selected.length
    });
    const component = artifact.components[0];
    assert.deepEqual(await value('get_component', { name: component.name }), {
      designSystem,
      component,
      catalog: artifact.catalog.find((entry) => entry.name === component.name)
    });
    const icon = artifact.components.find((entry) => entry.name === 'Icon');
    assert.ok(icon, 'Icon must be present in the artifact');
    assert.deepEqual(await value('get_component', { name: 'Icon' }), {
      designSystem,
      component: icon,
      catalog: artifact.catalog.find((entry) => entry.name === 'Icon')
    });
    const iconName = icon.props.find((entry) => entry.name === 'name');
    assert.equal(iconName?.type, 'enum');
    assert.equal(iconName?.required, true);
    assert.equal(iconName?.default, null);
    assert.deepEqual(await value('get_tokens'), {
      designSystem,
      tokens: artifact.tokens,
      total: artifact.tokens.length
    });
    const token = artifact.tokens[0];
    const tokens = artifact.tokens.filter(
      (entry) => entry.group === token.group && entry.name.startsWith(token.name.slice(0, 5))
    );
    assert.deepEqual(await value('get_tokens', { group: token.group, prefix: token.name.slice(0, 5) }), {
      designSystem,
      tokens,
      total: tokens.length
    });
    assert.deepEqual(await value('get_tokens', { group: 'theme', prefix: '--color-surface-pulso' }), {
      designSystem,
      tokens: [],
      total: 0
    });
    assert.deepEqual(await value('get_material_recipe'), { designSystem, recipes: artifact.materialRecipes });
    assert.deepEqual(await value('get_material_recipe', { id: artifact.materialRecipes[0].id }), {
      designSystem,
      recipes: [artifact.materialRecipes[0]]
    });
    for (const [name, args, message] of [
      ['get_component', { name: 'absent' }, 'Unknown component: absent'],
      ['get_material_recipe', { id: 'absent' }, 'Unknown recipe: absent']
    ]) {
      const result = await call(name, args);
      assert.equal(result.isError, true);
      assert.deepEqual(result.content, [{ type: 'text', text: message }]);
    }
    for (const [name, args] of [
      ['get_component', {}],
      ['get_component', { name: 1 }],
      ['get_tokens', { group: 1 }]
    ]) {
      assert.equal((await call(name, args)).isError, true);
    }
    assert.deepEqual(await value('get_material_recipe'), { designSystem, recipes: artifact.materialRecipes });
  } finally {
    await client.close();
  }
});

test('stdio find_capability and draft_consumer_request match their emitted contracts and survive errors', async () => {
  const { createFindCapability } = await import('../dist/tools/find-capability.js');
  const { draftConsumerRequest } = await import('../dist/tools/draft-consumer-request.js');
  const find = createFindCapability(artifact);
  const client = new Client({ name: 'capability-test', version: '1.0.0' });
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [executable], stderr: 'pipe' }));
  try {
    const { tools } = await client.listTools();
    for (const expected of [findCapabilityEntry, draftConsumerRequestEntry]) {
      const tool = tools.find((entry) => entry.name === expected.name);
      assert.ok(tool, `${expected.name} is listed`);
      assert.deepEqual(
        {
          name: tool.name,
          description: tool.description,
          inputSchema: tool.inputSchema,
          annotations: tool.annotations
        },
        expected
      );
    }
    const call = async (name, args) => client.callTool({ name, arguments: args });

    for (const component of artifact.components.filter((entry) => /^[A-Z]/.test(entry.name)).slice(0, 3)) {
      const result = await call('find_capability', { component: component.name });
      assert.notEqual(result.isError, true);
      const value = JSON.parse(result.content[0].text);
      assert.deepEqual(value.designSystem, designSystem);
      assert.equal(value.status, 'found');
      assert.equal(value.matches[0].source, component.source);
      assert.equal(result.content[0].text, JSON.stringify(find({ component: component.name }).value));
    }
    const none = JSON.parse((await call('find_capability', { need: 'quantum flux capacitor' })).content[0].text);
    assert.equal(none.status, 'not_found');
    assert.deepEqual(none.matches, []);
    assert.deepEqual(none.designSystem, designSystem);

    const request = {
      consumerApp: 'Example app',
      outcome: 'People can pick one of three plans and see which plan is currently selected.',
      consumerIssue: 'example-org/example-app#12',
      summary: 'show the selected plan',
      duplicateSearchDone: true,
      understandsDsDecides: true
    };
    const draft = await call('draft_consumer_request', request);
    assert.notEqual(draft.isError, true);
    const drafted = JSON.parse(draft.content[0].text);
    assert.deepEqual(drafted.designSystem, designSystem);
    assert.equal(drafted.title, 'Consumer request: show the selected plan');
    assert.equal(drafted.complete, true);
    assert.ok(drafted.body.includes('\nhttps://github.com/example-org/example-app/issues/12\n'));
    assert.equal(draft.content[0].text, JSON.stringify(draftConsumerRequest(artifact, request).value));

    for (const args of [{}, { register: 'pulso' }]) {
      const result = await call('find_capability', args);
      assert.equal(result.isError, true);
      assert.deepEqual(result.content, [
        { type: 'text', text: 'find_capability needs at least one of need, component, prop or variant' }
      ]);
    }
    const blank = await call('draft_consumer_request', { ...request, consumerApp: '   ' });
    assert.equal(blank.isError, true);
    assert.deepEqual(blank.content, [{ type: 'text', text: 'Invalid consumer request: consumerApp is required' }]);

    for (const [name, args] of [
      ['find_capability', { need: 1 }],
      ['find_capability', { need: 'x'.repeat(301) }],
      ['find_capability', { component: '' }],
      ['find_capability', { prop: 'x'.repeat(81) }],
      ['find_capability', { register: 'x'.repeat(41) }],
      ['draft_consumer_request', {}],
      ['draft_consumer_request', { ...request, consumerApp: 'x'.repeat(101) }],
      ['draft_consumer_request', { ...request, duplicateSearchDone: 'yes' }],
      ['draft_consumer_request', { ...request, summary: 'x'.repeat(81) }],
      ['draft_consumer_request', { ...request, outcome: '' }]
    ]) {
      const result = await call(name, args);
      assert.equal(result.isError, true, `${name} ${JSON.stringify(args).slice(0, 40)}`);
      assert.ok(result.content[0].text.startsWith(invalidArguments(name)), result.content[0].text);
    }
    assert.deepEqual(JSON.parse((await call('get_material_recipe', {})).content[0].text), {
      designSystem,
      recipes: artifact.materialRecipes
    });
    assert.equal(JSON.parse((await call('find_capability', { component: 'Icon' })).content[0].text).status, 'found');
  } finally {
    await client.close();
  }
});

test('artifact-derived component assertions detect a removed component', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'egdev-mcp-negative-'));
  try {
    const fixture = structuredClone(artifact);
    const removed = fixture.components.shift();
    const path = join(directory, 'artifact.json');
    writeFileSync(path, JSON.stringify(fixture));
    const server = new URL('../dist/server.js', import.meta.url).href;
    const sdk = import.meta.resolve('@modelcontextprotocol/sdk/server/stdio.js');
    const script = `import {readFileSync} from 'node:fs'; import {createServer} from ${JSON.stringify(server)}; import {StdioServerTransport} from ${JSON.stringify(sdk)}; await createServer(JSON.parse(readFileSync(process.argv[1], 'utf8'))).connect(new StdioServerTransport());`;
    const client = new Client({ name: 'negative-test', version: '1.0.0' });
    await client.connect(
      new StdioClientTransport({ command: process.execPath, args: ['--input-type=module', '-e', script, path] })
    );
    try {
      const result = await client.callTool({ name: 'list_components', arguments: {} });
      const actual = JSON.parse(result.content[0].text);
      const expected = artifact.catalog.filter((entry) => entry.name !== removed.name).map(catalogFields);
      assert.throws(() => assert.deepEqual(actual.components, expected), assert.AssertionError);
      assert.equal(actual.total, artifact.catalog.length);
    } finally {
      await client.close();
    }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
