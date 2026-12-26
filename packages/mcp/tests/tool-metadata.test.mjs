import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { surfaceProperty } from './tool-contracts.mjs';

const executable = fileURLToPath(new URL('../dist/index.js', import.meta.url));
// #702 D13: the five original tools gain one-line descriptions and the full read-only annotation set.
// The list_components description includes the optional catalog status added by #709.
const descriptions = new Map([
  [
    'list_components',
    'List the components in the design-system catalog with package, level, whether `@egdev/ui` exports them and the catalog status of unavailable rows when published. Optional filters: `package`, `level`.'
  ],
  [
    'get_component',
    'Get one exported component: its props (types, defaults, descriptions), CVA variants, compound parts, anatomy and catalog entry. If you only have a need, not a name, call `find_capability` first.'
  ],
  [
    'get_tokens',
    'List design tokens (name, value, group) from `@egdev/tokens`, optionally filtered by `group` or name `prefix`. Values are the app defaults; the Pulso overrides are in `get_design_system_md`.'
  ],
  [
    'get_material_recipe',
    'Get the Material recipes (elevated surface, overlay, well) and the tokens each one uses. Omit `id` for all of them.'
  ],
  [
    'get_design_system_md',
    'Get the generated design-system reference as Markdown: composition guide, typography, colours, spacing, components and usage rules. Pass `surface` for web or app plus common components, or omit it for the full guide.'
  ]
]);

test('the five original tools describe themselves and carry read-only, idempotent, closed-world annotations', async () => {
  const client = new Client({ name: 'tool-metadata-test', version: '1.0.0' });
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [executable] }));
  try {
    const { tools } = await client.listTools();
    for (const [name, description] of descriptions) {
      const tool = tools.find((entry) => entry.name === name);
      assert.ok(tool, `${name} is listed`);
      assert.equal(tool.description, description, `${name}: description`);
      assert.deepEqual(
        tool.annotations,
        { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
        `${name}: annotations`
      );
    }
  } finally {
    await client.close();
  }
});

test('original tools retain their inputs and the guide adds an optional surface enum', async () => {
  const client = new Client({ name: 'tool-metadata-schema-test', version: '1.0.0' });
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [executable] }));
  try {
    const { tools } = await client.listTools();
    const fields = new Map([
      ['get_component', ['name']],
      ['get_design_system_md', ['surface']],
      ['get_material_recipe', ['id']],
      ['get_tokens', ['group', 'prefix']],
      ['list_components', ['level', 'package']]
    ]);
    for (const [name, expected] of fields) {
      const tool = tools.find((entry) => entry.name === name);
      assert.ok(tool, `${name} is listed`);
      assert.deepEqual(Object.keys(tool.inputSchema.properties).sort(), expected, `${name}: fields`);
      for (const [field, property] of Object.entries(tool.inputSchema.properties)) {
        assert.deepEqual(property, field === 'surface' ? surfaceProperty : { type: 'string' }, `${name}: ${field}`);
      }
      if (name === 'get_design_system_md') {
        assert.deepEqual(tool.inputSchema.required ?? [], []);
      }
    }
  } finally {
    await client.close();
  }
});
