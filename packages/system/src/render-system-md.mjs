import { gunzipSync } from 'node:zlib';

const compare = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const sorted = (items, key) => [...(items ?? [])].sort((a, b) => compare(key(a), key(b)));
const cell = (value) =>
  String(value ?? '')
    .replaceAll('|', '\\|')
    .replaceAll('\n', ' ');
/** Split a grouped catalog name such as `Stack / Cluster` in linear time. */
const exportNames = (name) => name.split('/').map((part) => part.trim());
const tokenSource = 'tokens[] · packages/tokens/src/theme.css';
const scopeSource = 'tokenScopes[] · packages/tokens/src/theme.css';
const pulso = ':root[data-eg-register="pulso"]';
const recipeSource = 'materialRecipes[] · docs/MATERIAL.md';
const namingSource = 'propNaming[] · skills/_shared/prop-naming.json';
const summary = (component) => (component.summary ? `: ${cell(component.summary)}` : '');

function unavailableLine(row) {
  const details = [];
  const composes = (row.composes ?? []).map(cell).join(', ');
  if (row.status) {
    details.push(row.status === 'absorbed' && composes ? `absorbed into ${composes}` : cell(row.status));
  }
  if (row.status === 'composition' && composes) {
    details.push(`compose ${composes}`);
  }
  if (row.status === 'family' && row.exports?.length) {
    details.push(`exported as ${row.exports.map(cell).join(', ')}`);
  }
  if (row.status === 'retired') {
    if (row.replacement?.length) {
      details.push(`use ${row.replacement.map(cell).join(', ')}`);
    }
    if (row.specPath) {
      details.push(`record ${cell(row.specPath)}`);
    }
  }
  if (row.legacyName) {
    details.push(`legacy name ${cell(row.legacyName)}`);
  }
  return `- ${row.name}${details.length ? ` — ${details.join('; ')}` : ''} (catalog[] · docs/catalog.json)`;
}

// These are source facts, not a computed cascade: branches and state prefixes remain visible.
function anatomyLines(component, utilities) {
  const lines = ['  - Visual anatomy (source classes; unresolved is not a guessed value):'];
  const emit = (label, facts) => {
    for (const id of facts ?? []) {
      const fact = utilities[id];
      if (!fact) {
        continue;
      }
      const details = [...fact.tokens.map(cell), ...(fact.unresolved ? ['unresolved'] : [])].join(', ');
      // A utility without tokens ends at the arrow, so no line carries trailing whitespace (#590).
      lines.push(`    - ${cell(label)}: ${cell(fact.className)} →${details ? ` ${details}` : ''}`);
    }
  };
  for (const recipe of component.anatomy ?? []) {
    emit(`${recipe.name} base`, recipe.base);
    for (const [axis, values] of Object.entries(recipe.variants ?? {})) {
      for (const [value, facts] of Object.entries(values)) {
        emit(`${recipe.name} ${axis}=${value}`, facts);
      }
    }
    for (const compound of recipe.compounds ?? []) {
      emit(`${recipe.name} ${JSON.stringify(compound.conditions)}`, compound.classes);
    }
  }
  for (const item of component.layout ?? []) {
    lines.push(`    - Layout source: \`${cell(item.expression)}\` · ${cell(item.source)}`);
    emit(`Layout ${item.source}`, item.classes);
  }
  for (const use of component.surfaceUsage ?? []) {
    lines.push(`    - surfaceVariants(${cell(use.arguments)}) · ${cell(use.source)}; see Surface anatomy`);
  }
  if (lines.length === 1) {
    lines.push('    - No statically extracted anatomy.');
  }
  return lines;
}

function assetLines(component, assets) {
  return sorted(
    assets.filter((asset) => asset.component === component.name),
    (asset) => asset.variant
  ).flatMap((asset) => [
    `  - Copyable inline SVG (${cell(asset.variant)}) · assets[] · ${asset.sources.map(cell).join(', ')} · tokens: ${asset.tokens.map(cell).join(', ')}`,
    '    Define these CSS custom properties from the token tables in the artboard. Wordmark is for canvas or surface backgrounds; use an appropriate accessible name or link.',
    '',
    '```html',
    gunzipSync(Buffer.from(asset.svgGzipBase64, 'base64')).toString('utf8'),
    '```'
  ]);
}

function compositionRecipeLines(recipes) {
  return (recipes ?? []).map(
    (recipe) =>
      `- ${cell(recipe.id)}: ${cell(recipe.guidance)} (compositionRecipes[] · ${recipe.sources.map(cell).join(' · ')})`
  );
}

export const surfaces = Object.freeze(['web', 'app']);

/** Scope the inventory before rendering or indexing. Older unmarked records are shared. */
export function selectSurface(artifact, surface) {
  if (surface === undefined) {
    return artifact;
  }
  const include = (row) => row.surface == null || row.surface === 'common' || row.surface === surface;
  const components = (artifact.components ?? []).filter(include);
  const omitted = (artifact.components ?? []).filter((row) => !include(row));
  const excluded = new Set(omitted.map((row) => row.name));
  const omittedSources = new Set(omitted.map((row) => row.source));
  for (const { source } of components) {
    omittedSources.delete(source);
  }
  for (const { name, owner, source } of artifact.types ?? []) {
    if (excluded.has(owner) || omittedSources.has(source)) {
      excluded.add(name);
    }
  }
  return {
    ...artifact,
    components,
    catalog: (artifact.catalog ?? []).filter(include),
    // Component-specific role names start with the owning export; generic roles stay shared.
    typographyRoles: artifact.typographyRoles?.filter(({ name }) => !excluded.has(name.split(' ', 1)[0])),
    compositionRecipes: artifact.compositionRecipes?.filter((recipe) =>
      (recipe.components ?? []).every((name) => !excluded.has(name))
    ),
    propNaming: artifact.propNaming?.flatMap((row) => {
      const usages = row.components?.filter((name) => !excluded.has(name));
      return row.components?.length && !usages?.length ? [] : [{ ...row, components: usages }];
    })
  };
}

/** Render the artifact without reading the environment or filesystem. */
export function renderSystemMd(data, surface) {
  const artifact = selectSurface(data, surface);
  const tokens = artifact.tokens ?? [];
  const recipes = sorted(artifact.materialRecipes, (item) => item.id);
  const sections = [];
  const section = (name, lines) => sections.push(`## ${name}\n\n${lines.length ? lines.join('\n') : 'Empty.'}`);
  const packages = sorted(artifact.packages, (item) => item.name);
  section('Composition guide', [
    'Start with an existing organism; otherwise use a molecule; otherwise compose molecules and atoms and propose a new organism.',
    'Propose a new atom for anything that could be an atom or repeats across pieces. Follow docs/CATALOGACION.md: reuse → variant → compose → extract → new; record what was inspected and why earlier choices do not suffice. The agent proposes; the owner decides.',
    surface === 'app'
      ? 'Map each template, section, organism and molecule approximation in the artboard with `data-component="Name"` (for example `data-component="AppShell"`). These markers do not render React.'
      : 'Map each template, section, organism and molecule approximation in the artboard with `data-component="Name"` (for example `data-component="WebTemplate"` and `data-component="WebSection"`). These markers do not render React.',
    'Mark missing pieces with `data-proposal="organism:Name"` or `data-proposal="atom:Name"` and add an artboard note describing the need, reused pieces and cataloging rationale. Proposals are not approved components.',
    'Use the catalog descriptions, source-derived Composes lists, parts and documented props/children as slots. These are static source facts, not an exhaustive runtime composition or permission to invent slots.',
    'See Typography roles for source-derived font families and sizes; display headings and body copy have different recipes, and component overrides may differ.',
    ...compositionRecipeLines(artifact.compositionRecipes)
  ]);
  section('Header', [
    `# ${cell(artifact.name)}`,
    '<!-- Generated from design-system.json. Do not edit. -->',
    `Schema: ${cell(artifact.schemaVersion)} (schemaVersion)`,
    '| Package | Version | Source |',
    '| --- | --- | --- |',
    ...packages.map(
      (p) =>
        `| ${cell(p.name)} | ${cell(p.version)} | packages[] · ${cell(`packages/${p.name.split('/').at(-1)}/package.json`)} |`
    ),
    `Re-run: \`pnpm exec egdev-system-md --write${surface ? ` --surface ${surface}` : ''}\``
  ]);
  const roles = sorted(artifact.typographyRoles, (item) => item.name);
  section(
    'Typography roles',
    roles.length
      ? [
          'Representative source recipes, not a computed cascade; unresolved means no token was statically identified.',
          '| Role | Font family | Size | Line height | Weight | Tracking | Source |',
          '| --- | --- | --- | --- | --- | --- | --- |',
          ...roles.map(
            (role) =>
              `| ${cell(role.name)} | ${cell(role.family ?? 'unresolved')} | ${cell(role.size ?? 'unresolved')} | ${cell(role.lineHeight ?? 'unresolved')} | ${cell(role.weight ?? 'unresolved')} | ${cell(role.tracking ?? 'unresolved')} | typographyRoles[] · ${cell(role.source)} · packages/tokens/src/theme.css |`
          )
        ]
      : []
  );
  const groups = [
    ['Colours', ['--color-']],
    ['Typography', ['--font-', '--text-', '--leading-', '--tracking-']],
    ['Spacing', ['--spacing-']],
    ['Radius', ['--radius-']],
    ['Shadows and effects', ['--shadow-', '--gradient-', '--blur-', '--ease-', '--duration-']]
  ];
  // Older artifacts without layer tokens keep their existing reference sections.
  if (tokens.some((token) => token.name.startsWith('--z-index-'))) {
    groups.push(['Stacking layers', ['--z-index-']]);
  }
  const table = (items) =>
    items.length
      ? [
          '| Name | Value | Group | Usage | Source |',
          '| --- | --- | --- | --- | --- |',
          ...items.map(
            (t) =>
              `| ${cell(t.name)} | ${cell(t.value)} | ${cell(t.group)} | ${cell(
                recipes
                  .filter((r) => (r.tokens ?? []).includes(t.name))
                  .map((r) => r.id)
                  .join(', ')
              )} | ${tokenSource} |`
          )
        ]
      : [];
  for (const [name, prefixes] of groups) {
    section(
      name,
      table(
        prefixes.flatMap((prefix) =>
          sorted(
            tokens.filter((t) => t.name.startsWith(prefix)),
            (t) => t.name
          )
        )
      )
    );
  }
  const defaults = new Map(tokens.map(({ name, value }) => [name, value]));
  for (const { selector, overrides } of sorted(artifact.tokenScopes, (scope) => scope.selector)) {
    if (surface === 'app' && selector === pulso) {
      continue;
    }
    section(selector === pulso ? 'Pulso token scope' : 'Opt-in token scope', [
      `Document selector: \`${cell(selector)}\`. These authored declarations do not replace the default token tables.`,
      ...(selector === pulso
        ? [
            'The website host selects Pulso on the document root and paints the black canvas. Missing or unknown values retain Grafito.',
            'Use the tinted Material ladder with light edges and two-layer elevation. Use solid wells and a solid level-2 overlay when mixing, blur or transparency is unavailable.',
            'Keep level 1 as the solid card fallback; use the alpha fill only on approved controlled backdrops. Glow is one decorative signature, never focus or elevation. Use raised ink for small branded text on tint. See docs/MATERIAL.md.'
          ]
        : []),
      '| Scope token | Scoped declaration | Default counterpart | Source |',
      '| --- | --- | --- | --- |',
      ...sorted(overrides, (entry) => entry.name).map(
        ({ name, value }) =>
          `| \`${cell(name)}\` | \`${cell(value)}\` | ${defaults.has(name) ? `\`${cell(defaults.get(name))}\`` : 'No default'} | ${scopeSource} |`
      )
    ]);
  }
  section(
    'Material rules',
    recipes.map((r) => {
      const values = (r.tokens ?? [])
        .map((name) => {
          const token = tokens.find((t) => t.name === name);
          return token ? `${name}: ${token.value}` : null;
        })
        .filter(Boolean)
        .join(', ');
      return `- ${r.id}: ${r.semantics} ${values} (${recipeSource}; ${tokenSource})`;
    })
  );
  const rank = { template: 0, organism: 1, molecule: 2, atom: 3, primitive: 4, recipe: 5 };
  const catalog = [...(artifact.catalog ?? [])].sort(
    (a, b) =>
      (rank[a.level] ?? 6) - (rank[b.level] ?? 6) ||
      compare(`${a.name}\0${a.package ?? ''}`, `${b.name}\0${b.package ?? ''}`)
  );
  const componentLines = [];
  for (const row of catalog.filter((item) => item.available)) {
    const matches = (artifact.components ?? []).filter(
      (c) => exportNames(row.name).includes(c.name) && c.package === row.package
    );
    componentLines.push(
      `### ${row.name}`,
      `catalog[] · docs/catalog.json · ${cell(row.package)} · ${cell(row.level)} · ${cell(row.radix)}`
    );
    for (const component of sorted(matches, (item) => item.name)) {
      componentLines.push(`- ${component.name} (components[] · ${component.source})${summary(component)}`);
      if (row.level === 'template' || row.level === 'organism') {
        componentLines.push(
          `  - Catalog composition / slots: ${(row.composes ?? []).map(cell).join(', ') || 'Not documented.'} (catalog[] · docs/catalog.json)`
        );
        componentLines.push(
          `  - Composes: ${(component.composedOf ?? []).map((item) => `${cell(item.name)} (${cell(item.source)})`).join(', ') || 'No public JSX composition statically extracted.'}`
        );
      }
      for (const part of sorted(component.parts, (item) => item.name)) {
        componentLines.push(
          `  - ${cell(part.name)}: ${cell(part.description)}${part.children ? ` Children: ${cell(part.children)}` : ''} (components[].parts · ${cell(part.source)})`
        );
      }
      componentLines.push(...assetLines(component, artifact.assets ?? []));
      componentLines.push(...anatomyLines(component, artifact.anatomyUtilities ?? []));
      for (const prop of sorted(component.props, (item) => item.name)) {
        const values = prop.values?.length ? ` (${prop.values.map(cell).join(', ')})` : '';
        componentLines.push(
          `  - ${prop.name}: ${cell(prop.type)}${values}; ${cell(prop.description)} (components[] · ${component.source})`
        );
      }
    }
  }
  const catalogued = new Set(
    catalog
      .filter((row) => row.available)
      .flatMap((row) => exportNames(row.name).map((name) => `${row.package}\0${name}`))
  );
  for (const component of sorted(artifact.components, (item) => `${item.name}\0${item.package}`)) {
    if (catalogued.has(`${component.package}\0${component.name}`)) {
      continue;
    }
    componentLines.push(
      `### ${cell(component.name)}`,
      `- ${cell(component.name)} (components[] · ${cell(component.source)} · ${cell(component.package)})${summary(component)}`
    );
    componentLines.push(...anatomyLines(component, artifact.anatomyUtilities ?? []));
  }
  const unavailable = catalog.filter((row) => !row.available);
  if (unavailable.length) {
    componentLines.push('Not exported:', ...unavailable.map(unavailableLine));
  }
  section('Components', componentLines);
  section(
    'Usage rules',
    sorted(artifact.propNaming, (item) => item.id).map(
      (p) =>
        `- ${p.id}: ${p.name}; ${p.status}; ${(p.components ?? []).join(', ')}${p.meaning ? `; ${cell(p.meaning)}` : ''} (${namingSource})`
    )
  );
  const prefixes = groups.flatMap(([, values]) => values);
  section(
    'Other tokens',
    table(
      sorted(
        tokens.filter((t) => !prefixes.some((prefix) => t.name.startsWith(prefix))),
        (t) => t.name
      )
    )
  );
  return `${sections.join('\n\n')}\n`;
}
