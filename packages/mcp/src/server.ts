import { readFileSync } from 'node:fs';
import { selectSurface } from '@egdev/system';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { type Artifact, versionBlock } from './artifact.js';
import { readCatalogStatus } from './capability/build-index.js';
import {
  draftConsumerRequest,
  draftConsumerRequestDescription,
  draftConsumerRequestInput
} from './tools/draft-consumer-request.js';
import {
  createFindCapability,
  findCapabilityDescription,
  findCapabilityInput,
  surfaceInput
} from './tools/find-capability.js';
import { getDesignSystemMd } from './tools/get-design-system-md.js';
import type { ToolOutcome } from './tools/outcome.js';

// The server reports the version of the installed package (package.json always ships in the tarball).
const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { version: string };

export function createServer(data: Artifact) {
  const server = new McpServer({ name: '@egdev/mcp', version: manifest.version });
  const designSystem = versionBlock(data);
  const result = (value: unknown) => ({ content: [{ type: 'text' as const, text: JSON.stringify(value) }] });
  const unknown = (message: string) => ({ isError: true, content: [{ type: 'text' as const, text: message }] });
  const annotations = { readOnlyHint: true, idempotentHint: true, openWorldHint: false };
  server.registerTool(
    'list_components',
    {
      description:
        'List the components in the design-system catalog with package, level, whether `@egdev/ui` exports them and the catalog status of unavailable rows when published. Optional filters: `package`, `level`.',
      inputSchema: { package: z.string().optional(), level: z.string().optional() },
      annotations
    },
    (args) => {
      const components = data.catalog
        .filter(
          (entry) =>
            (args.package === undefined || entry.package === args.package) &&
            (args.level === undefined || entry.level === args.level)
        )
        .map(({ name, package: pkg, level, available, status: rawStatus }) => {
          const status = readCatalogStatus(rawStatus);
          return { name, package: pkg, level, available, ...(status === undefined ? {} : { status }) };
        });
      return result({ designSystem, components, total: components.length });
    }
  );
  server.registerTool(
    'get_component',
    {
      description:
        'Get one exported component: its props (types, defaults, descriptions), CVA variants, compound parts, anatomy and catalog entry. If you only have a need, not a name, call `find_capability` first.',
      inputSchema: { name: z.string() },
      annotations
    },
    ({ name }) => {
      const component = data.components.find((entry) => entry.name === name);
      if (!component) {
        return unknown(`Unknown component: ${name}`);
      }
      return result({ designSystem, component, catalog: data.catalog.find((entry) => entry.name === name) ?? null });
    }
  );
  server.registerTool(
    'get_tokens',
    {
      description:
        'List design tokens (name, value, group) from `@egdev/tokens`, optionally filtered by `group` or name `prefix`. Values are the app defaults; the Pulso overrides are in `get_design_system_md`.',
      inputSchema: { group: z.string().optional(), prefix: z.string().optional() },
      annotations
    },
    ({ group, prefix }) => {
      const tokens = data.tokens.filter(
        (entry) =>
          (group === undefined || entry.group === group) && (prefix === undefined || entry.name.startsWith(prefix))
      );
      return result({ designSystem, tokens, total: tokens.length });
    }
  );
  server.registerTool(
    'get_material_recipe',
    {
      description:
        'Get the Material recipes (elevated surface, overlay, well) and the tokens each one uses. Omit `id` for all of them.',
      inputSchema: { id: z.string().optional() },
      annotations
    },
    ({ id }) => {
      const recipes = id === undefined ? data.materialRecipes : data.materialRecipes.filter((entry) => entry.id === id);
      if (id !== undefined && recipes.length === 0) {
        return unknown(`Unknown recipe: ${id}`);
      }
      return result({ designSystem, recipes });
    }
  );
  server.registerTool(
    'get_design_system_md',
    {
      description:
        'Get the generated design-system reference as Markdown: composition guide, typography, colours, spacing, components and usage rules. Pass `surface` for web or app plus common components, or omit it for the full guide.',
      inputSchema: { surface: surfaceInput },
      annotations
    },
    ({ surface }) => result({ designSystem, systemMd: getDesignSystemMd(data, surface) })
  );
  // #702: both tools are pure functions of the artifact (and the arguments): no file, network, clock or model.
  const outcome = (value: ToolOutcome) => (value.ok ? result(value.value) : unknown(value.message));
  const findCapability = createFindCapability(data, selectSurface);
  server.registerTool(
    'find_capability',
    { description: findCapabilityDescription, inputSchema: findCapabilityInput, annotations },
    (args) => outcome(findCapability(args))
  );
  server.registerTool(
    'draft_consumer_request',
    { description: draftConsumerRequestDescription, inputSchema: draftConsumerRequestInput, annotations },
    (args) => outcome(draftConsumerRequest(data, args))
  );
  return server;
}
