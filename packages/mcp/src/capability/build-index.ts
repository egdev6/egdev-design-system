import { type Artifact, type CatalogEntry, type Component, versionBlock } from '../artifact.js';
import { compareCodeUnits, createFolder, type Folder, wordKey, words } from './normalize.js';
import type { Convention, ExportKind, Searched } from './types.js';

// The searchable view of the installed artifact. It is built once per server instance, on the first call, from
// the `Artifact` object the server already holds: no file, network or clock is read. Rows of the artifact that
// are typed `unknown` are narrowed here through type guards, so a malformed row is skipped instead of crashing.
export type PropEntry = {
  component: string;
  package: string;
  name: string;
  type: string;
  description: string;
  deprecated: boolean;
  words: string[];
  descriptionWords: ReadonlySet<string>;
  convention: Convention | undefined;
  aliases: string[];
  // Published enum values (or a legacy axis), and true/false for a boolean.
  values: string[] | undefined;
};

export type ExportEntry = {
  name: string;
  kind: ExportKind;
  package: string;
  source: string;
  level: string | undefined;
  words: string[];
  key: string;
  summary: string;
  summaryWords: ReadonlySet<string>;
  props: PropEntry[];
  parts: string[];
  axes: Map<string, string[]>;
  registerValues: string[];
};

type CatalogStatus = 'family' | 'composition' | 'absorbed' | 'retired';
type CatalogClass = CatalogStatus | 'not_exported';
export type CatalogRow = {
  name: string;
  level: string;
  class: CatalogClass;
  status: CatalogStatus | undefined;
  replacement: string[];
  specPath: string | undefined;
  words: string[];
  key: string;
  composes: string[];
  exports: string[];
};
export type RecipeEntry = { id: string; guidance: string; components: string[]; words: string[]; key: string };
export type TokenEntry = { name: string; value: string; group: string; words: string[] };
export type VariantEntry = { component: string; package: string; axis: string; value: string; words: string[] };
export type LegacyRow = { name: string; successor: string; catalog: CatalogRow | undefined };
type Naming = { convention: Convention; aliases: string[] };

export type CapabilityIndex = {
  designSystem: ReturnType<typeof versionBlock>;
  uiVersion: string | undefined;
  exports: ExportEntry[];
  exportsByKey: Map<string, ExportEntry>;
  exportsByName: Map<string, ExportEntry>;
  partParents: Map<string, string[]>;
  catalogRows: CatalogRow[];
  catalogRowsByKey: Map<string, CatalogRow>;
  legacyRowsByKey: Map<string, LegacyRow>;
  catalogNameWords: string[][];
  recipes: RecipeEntry[];
  recipesByKey: Map<string, RecipeEntry>;
  tokens: TokenEntry[];
  props: PropEntry[];
  variants: VariantEntry[];
  registers: { names: string[]; keys: Set<string>; scopes: Map<string, Map<string, string>> };
  vocabulary: ReadonlySet<string>;
  fold: Folder;
  searched: Searched;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const asArray = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const asString = (value: unknown): string | undefined => (typeof value === 'string' ? value : undefined);
const stringsOf = (value: unknown): string[] =>
  asArray(value).filter((item): item is string => typeof item === 'string');

const KIND_ORDER: readonly ExportKind[] = ['component', 'part', 'hook', 'recipe-helper', 'utility'];

function classifyExport(name: string, partNames: ReadonlySet<string>): ExportKind {
  if (/^use[A-Z]/.test(name)) {
    return 'hook';
  }
  if (/^[a-z].*Variants$/.test(name)) {
    return 'recipe-helper';
  }
  if (partNames.has(name)) {
    return 'part';
  }
  return /^[A-Z]/.test(name) ? 'component' : 'utility';
}

function readPartNames(component: Component): string[] {
  const names: string[] = [];
  for (const part of asArray(component.parts)) {
    const name = isRecord(part) ? asString(part.name) : undefined;
    if (name !== undefined) {
      names.push(name);
    }
  }
  return names;
}

// Anatomy preserves non-prop axes and is the value fallback for older artifacts.
function readAxes(component: Component): Map<string, string[]> {
  const axes = new Map<string, string[]>();
  for (const entry of asArray(component.anatomy)) {
    if (!isRecord(entry) || !isRecord(entry.variants)) {
      continue;
    }
    for (const [axis, values] of Object.entries(entry.variants)) {
      if (!isRecord(values)) {
        continue;
      }
      const known = axes.get(axis) ?? [];
      for (const value of Object.keys(values)) {
        if (!known.includes(value)) {
          known.push(value);
        }
      }
      axes.set(axis, known);
    }
  }
  return axes;
}

function readNaming(rows: readonly unknown[]): Map<string, Naming> {
  const names = new Map<string, Naming>();
  for (const row of rows) {
    if (
      !isRecord(row) ||
      typeof row.id !== 'string' ||
      typeof row.name !== 'string' ||
      typeof row.status !== 'string'
    ) {
      continue;
    }
    const meaning = asString(row.meaning);
    const convention = { id: row.id, status: row.status, ...(meaning === undefined ? {} : { meaning }) };
    for (const component of stringsOf(row.components)) {
      const key = `${component}\u0000${row.name}`;
      const known = names.get(key);
      if (known === undefined || compareCodeUnits(row.id, known.convention.id) < 0) {
        names.set(key, { convention, aliases: stringsOf(row.aliases) });
      }
    }
  }
  return names;
}

function readProps(
  component: Component,
  axes: ReadonlyMap<string, string[]>,
  naming: ReadonlyMap<string, Naming>
): PropEntry[] {
  const entries: PropEntry[] = [];
  for (const row of component.props) {
    if (!isRecord(row) || typeof row.name !== 'string' || typeof row.type !== 'string') {
      continue;
    }
    const axis = axes.get(row.name);
    let values: string[] | undefined;
    if (row.type === 'enum') {
      const published = asArray(row.values);
      values =
        published.length > 0 && published.every((value) => typeof value === 'string' || typeof value === 'number')
          ? published.map(String)
          : axis?.length
            ? axis
            : undefined;
    } else if (row.type === 'boolean') {
      values = ['true', 'false'];
    }
    const description = asString(row.description) ?? '';
    const named = naming.get(`${component.name}\u0000${row.name}`);
    entries.push({
      component: component.name,
      package: component.package,
      name: row.name,
      type: row.type,
      description,
      deprecated: row.deprecated === true,
      words: words(row.name),
      descriptionWords: new Set(words(description)),
      convention: named?.convention,
      aliases: named?.aliases ?? [],
      values
    });
  }
  return entries;
}

// `Toast` is not exported, but `ToastProvider` and `useToast` are: a family, not a missing component.
function familyExports(row: CatalogEntry, exportNames: readonly string[]): string[] {
  const published = stringsOf(row.exports);
  if (published.length) {
    return published;
  }
  const name = row.name;
  return exportNames.filter(
    (candidate) =>
      candidate === `use${name}` || (candidate.startsWith(name) && /^[A-Z]/.test(candidate.slice(name.length)))
  );
}

export function readCatalogStatus(status: unknown): CatalogStatus | undefined {
  return status === 'family' || status === 'composition' || status === 'absorbed' || status === 'retired'
    ? status
    : undefined;
}

function classifyCatalogRow(row: CatalogEntry, status: CatalogStatus | undefined, family: string[]): CatalogClass {
  if (status !== undefined) {
    return status;
  }
  if (family.length > 0) {
    return 'family';
  }
  if (row.level === 'recipe' || row.action === 'componer') {
    return 'composition';
  }
  return row.action === 'absorber' ? 'absorbed' : 'not_exported';
}

function registerOf(selector: string): string | undefined {
  return /data-eg-register="([^"]+)"/.exec(selector)?.[1];
}

export function buildIndex(data: Artifact): CapabilityIndex {
  const partNames = new Set<string>();
  const levels = new Map<string, string>();
  for (const component of data.components) {
    for (const part of readPartNames(component)) {
      partNames.add(part);
    }
  }
  for (const row of data.catalog) {
    if (row.available && !levels.has(row.name)) {
      levels.set(row.name, row.level);
    }
  }

  const naming = readNaming(data.propNaming);
  const exportEntries: ExportEntry[] = data.components.map((component) => {
    const axes = readAxes(component);
    const registerValues = axes.get('register') ?? [];
    const props = readProps(component, axes, naming);
    for (const prop of props) {
      // Replace the same-name axis instead of publishing style-only values beside the prop's own list.
      if (prop.type === 'enum' && prop.values !== undefined) {
        axes.set(prop.name, prop.values);
      }
    }
    const summary = asString(component.summary) ?? '';
    return {
      name: component.name,
      kind: classifyExport(component.name, partNames),
      package: component.package,
      source: component.source,
      level: levels.get(component.name),
      words: words(component.name),
      key: wordKey(component.name),
      summary,
      summaryWords: new Set(words(summary)),
      props,
      parts: readPartNames(component),
      axes,
      registerValues
    };
  });
  exportEntries.sort((a, b) => compareCodeUnits(a.name, b.name));
  const exportNames = exportEntries.map((entry) => entry.name);

  const exportsByKey = new Map<string, ExportEntry>();
  const preferred = [...exportEntries].sort(
    (a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) || compareCodeUnits(a.name, b.name)
  );
  for (const entry of preferred) {
    if (!exportsByKey.has(entry.key)) {
      exportsByKey.set(entry.key, entry);
    }
  }
  const exportsByName = new Map(exportEntries.map((entry) => [entry.name, entry]));
  const partParents = new Map<string, string[]>();
  for (const entry of exportEntries) {
    for (const part of entry.parts) {
      partParents.set(part, [...(partParents.get(part) ?? []), entry.name]);
    }
  }

  const catalogRows: CatalogRow[] = [];
  const catalogRowsByKey = new Map<string, CatalogRow>();
  const legacyRowsByKey = new Map<string, LegacyRow>();
  const catalogNameWords: string[][] = [];
  const seenRows = new Set<string>();
  const sortedCatalog = [...data.catalog].sort(
    (a, b) =>
      compareCodeUnits(a.name, b.name) || compareCodeUnits(asString(a.legacyName) ?? '', asString(b.legacyName) ?? '')
  );
  for (const row of sortedCatalog) {
    const legacy = asString(row.legacyName);
    const identity = `${row.name}\u0000${legacy ?? ''}`;
    if (seenRows.has(identity)) {
      continue;
    }
    seenRows.add(identity);
    const nameWords = words(row.name);
    catalogNameWords.push(nameWords);
    let entry: CatalogRow | undefined;
    if (!row.available) {
      const status = readCatalogStatus(row.status);
      const family = status === undefined || status === 'family' ? familyExports(row, exportNames) : [];
      entry = {
        name: row.name,
        level: row.level,
        class: classifyCatalogRow(row, status, family),
        status,
        words: nameWords,
        key: wordKey(row.name),
        composes: stringsOf(row.composes),
        exports: family,
        replacement: stringsOf(row.replacement),
        specPath: asString(row.specPath)
      };
      catalogRows.push(entry);
      if (!catalogRowsByKey.has(entry.key)) {
        catalogRowsByKey.set(entry.key, entry);
      }
    }
    if (legacy) {
      const key = wordKey(legacy);
      if (key && !legacyRowsByKey.has(key)) {
        legacyRowsByKey.set(key, { name: legacy, successor: row.name, catalog: entry });
      }
    }
  }

  const recipes: RecipeEntry[] = [...(data.compositionRecipes ?? [])]
    .sort((a, b) => compareCodeUnits(a.id, b.id))
    .map((recipe) => ({
      id: recipe.id,
      guidance: recipe.guidance,
      components: [...recipe.components],
      words: words(recipe.id),
      key: wordKey(recipe.id)
    }));
  const recipesByKey = new Map(recipes.map((recipe) => [recipe.key, recipe]));

  const tokens: TokenEntry[] = data.tokens
    .map((entry) => ({ name: entry.name, value: entry.value, group: entry.group, words: words(entry.name) }))
    .sort((a, b) => compareCodeUnits(a.name, b.name));

  const props = exportEntries.flatMap((entry) => entry.props);
  const variants: VariantEntry[] = exportEntries.flatMap((entry) =>
    [...entry.axes].flatMap(([axis, values]) =>
      values.map((value) => ({
        component: entry.name,
        package: entry.package,
        axis,
        value,
        words: words(value)
      }))
    )
  );

  const scopes = new Map<string, Map<string, string>>();
  const registerNames = new Map<string, string>();
  for (const scope of data.tokenScopes ?? []) {
    const register = registerOf(scope.selector);
    if (register === undefined) {
      continue;
    }
    registerNames.set(wordKey(register), register);
    const overrides = scopes.get(wordKey(register)) ?? new Map<string, string>();
    for (const override of scope.overrides) {
      overrides.set(override.name, override.value);
    }
    scopes.set(wordKey(register), overrides);
  }
  for (const entry of exportEntries) {
    for (const value of entry.registerValues) {
      registerNames.set(wordKey(value), value);
    }
  }

  const vocabulary = new Set<string>();
  const remember = (list: readonly string[]) => {
    for (const word of list) {
      vocabulary.add(word);
    }
  };
  for (const entry of exportEntries) {
    remember(entry.words);
    remember([...entry.summaryWords]);
  }
  for (const list of catalogNameWords) {
    remember(list);
  }
  for (const recipe of recipes) {
    remember(recipe.words);
  }
  for (const entry of tokens) {
    remember(entry.words);
  }
  for (const entry of variants) {
    remember(entry.words);
  }
  for (const entry of props) {
    remember(entry.words);
    remember([...entry.descriptionWords]);
    remember(entry.aliases.flatMap(words));
  }

  return {
    designSystem: versionBlock(data),
    uiVersion: data.packages.find((entry) => entry.name === '@egdev/ui')?.version,
    exports: exportEntries,
    exportsByKey,
    exportsByName,
    partParents,
    catalogRows,
    catalogRowsByKey,
    legacyRowsByKey,
    catalogNameWords,
    recipes,
    recipesByKey,
    tokens,
    props,
    variants,
    registers: {
      names: [...registerNames.values()].sort(compareCodeUnits),
      keys: new Set(registerNames.keys()),
      scopes
    },
    vocabulary,
    fold: createFolder(vocabulary),
    searched: {
      exports: data.components.length,
      props: props.length,
      variantValues: variants.length,
      catalogRows: data.catalog.length,
      recipes: recipes.length,
      tokens: data.tokens.length
    }
  };
}
