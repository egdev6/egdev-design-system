import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { gzipSync } from 'node:zlib';
import { renderSystemMd } from '../src/render-system-md.mjs';

const shipped = JSON.parse(readFileSync(new URL('../design-system.json', import.meta.url), 'utf8'));
const artifact = {
  name: 'Example',
  schemaVersion: '1',
  packages: [{ name: '@egdev/ui', version: '1' }],
  tokens: [
    { name: '--color-example', value: '#123456', group: 'root' },
    { name: '--other', value: '2px', group: 'root' }
  ],
  materialRecipes: [{ id: 'Example recipe', semantics: 'Example semantics', tokens: ['--color-example'] }],
  catalog: [
    { name: 'Button', package: '@egdev/ui', available: true },
    { name: 'Missing', available: false }
  ],
  components: [{ name: 'Button', package: '@egdev/ui', source: 'button.ts', props: [] }],
  propNaming: [{ id: 'example', name: 'label', status: 'approved', components: ['Button'] }],
  thirdParty: 'NEVER_RENDER'
};

test('grouped catalog names match each export, and long whitespace runs stay cheap', () => {
  const grouped = {
    ...artifact,
    catalog: [{ name: 'Stack / Cluster', package: '@egdev/ui', available: true }],
    components: ['Stack', 'Cluster'].map((name) => ({ name, package: '@egdev/ui', source: 'layout.ts', props: [] }))
  };
  const guide = renderSystemMd(grouped);
  for (const name of ['Stack', 'Cluster']) {
    assert.ok(guide.includes(`\n- ${name} (components[] · layout.ts)`), name);
    assert.ok(!guide.includes(`### ${name}\n`), `${name} is not repeated outside its group`);
  }
  const spaced = { ...grouped, catalog: [{ ...grouped.catalog[0], name: `A${' '.repeat(100_000)}B` }] };
  const start = performance.now();
  renderSystemMd(spaced);
  assert.ok(performance.now() - start < 5_000, 'splitting is linear');
});

test('surface guides retain exactly the matching and common export entries', () => {
  const full = renderSystemMd(shipped);
  for (const surface of ['web', 'app']) {
    const guide = renderSystemMd(shipped, surface);
    assert.ok(Buffer.byteLength(guide) < Buffer.byteLength(full), surface);
    for (const component of shipped.components) {
      const entry = `- ${component.name} (components[] · `;
      assert.ok(full.includes(entry), component.name);
      assert.equal(
        guide.includes(entry),
        component.surface === surface || component.surface === 'common',
        `${surface}: ${component.name}`
      );
    }
    assert.ok(guide.includes('## Colours\n'));
  }
  assert.match(renderSystemMd(shipped, 'web'), /Hero supplementary content/);
  const app = renderSystemMd(shipped, 'app');
  for (const hidden of [
    'Hero supplementary content',
    '| Hero lede |',
    '| SectionHeader lede |',
    '| ProjectCard code |',
    '## Pulso token scope',
    '\n- GalleryLightbox ',
    '\n- terminal-caret:',
    'TopBarMobileNavigation'
  ]) {
    assert.ok(!app.includes(hidden), hidden);
  }
  assert.ok(!renderSystemMd(shipped, 'web').includes('\n- ModuleRail '));
  assert.match(renderSystemMd(artifact, 'web'), /### Button\n/, 'unmarked legacy components are shared');
});

test('renders enum values, summaries, unavailable statuses and naming meanings inline', () => {
  const copy = structuredClone(artifact);
  copy.components[0].summary = 'Activates an action.';
  copy.components[0].props.push(
    { name: 'side', type: 'enum', values: ['bottom', 'top'], description: 'Placement.' },
    { name: 'level', type: 'enum', values: [1, 2, 10], description: 'Rank.' }
  );
  copy.components.push({ name: 'ButtonAction', source: 'action.ts', package: '@egdev/ui', summary: 'A named action.' });
  copy.catalog.push(
    {
      name: 'Retired',
      status: 'retired',
      replacement: ['Button', 'ButtonAction'],
      specPath: 'docs/components/retired/RETIRED.md'
    },
    { name: 'Group', status: 'family', exports: ['GroupItem', 'useGroup'] },
    { name: 'Recipe', status: 'composition', composes: ['Button, Menu'] },
    { name: 'Button variation', status: 'absorbed', composes: ['Button'], legacyName: 'OldButton' }
  );
  copy.propNaming[0].meaning = 'Names the control.';
  const lines = renderSystemMd(copy).split('\n');
  for (const line of [
    '- Button (components[] · button.ts): Activates an action.',
    '- ButtonAction (components[] · action.ts · @egdev/ui): A named action.',
    '  - side: enum (bottom, top); Placement. (components[] · button.ts)',
    '  - level: enum (1, 2, 10); Rank. (components[] · button.ts)',
    '- Retired — retired; use Button, ButtonAction; record docs/components/retired/RETIRED.md (catalog[] · docs/catalog.json)',
    '- Group — family; exported as GroupItem, useGroup (catalog[] · docs/catalog.json)',
    '- Recipe — composition; compose Button, Menu (catalog[] · docs/catalog.json)',
    '- Button variation — absorbed into Button; legacy name OldButton (catalog[] · docs/catalog.json)',
    '- example: label; approved; Button; Names the control. (propNaming[] · skills/_shared/prop-naming.json)'
  ]) {
    assert.ok(lines.includes(line), line);
  }
});

test('older artifacts without enrichment retain the exact previous Markdown', () => {
  const digest = createHash('sha256').update(renderSystemMd(artifact)).digest('hex');
  assert.equal(digest, '3a38e6411095dbf931d1bddbdaed426433bcb5df94b1e161bc44e381e0319ddd');
});

test('renders copyable source-backed Logo assets under Logo and supports old artifacts', () => {
  const copy = structuredClone(artifact);
  copy.catalog.push({ name: 'Logo', package: '@egdev/ui', level: 'atom', available: true });
  copy.components.push({ name: 'Logo', package: '@egdev/ui', source: 'logo.tsx', props: [] });
  copy.assets = [
    {
      component: 'Logo',
      variant: 'mark',
      sources: ['logo.tsx'],
      tokens: ['--logo-red'],
      svgGzipBase64: gzipSync('<svg><path fill="var(--logo-red)"/></svg>').toString('base64')
    }
  ];
  const logo = renderSystemMd(copy).split('### Logo\n')[1].split('\n### ')[0];
  assert.match(logo, /mark.*logo\.tsx.*--logo-red/);
  assert.match(logo, /```html\n<svg><path fill="var\(--logo-red\)"\/><\/svg>\n```/);
  assert.doesNotMatch(renderSystemMd(artifact), /Copyable inline SVG/);
});

test('composition recipes and Hero placement render from the artifact', () => {
  const copy = structuredClone(artifact);
  copy.compositionRecipes = [
    {
      id: 'Session preview',
      guidance: 'Surface contains TerminalCard.',
      components: ['Surface', 'TerminalCard'],
      sources: ['docs/MATERIAL.md']
    }
  ];
  const text = renderSystemMd(copy);
  assert.match(text, /Session preview.*Surface contains TerminalCard\..*docs\/MATERIAL\.md/);
  const generated = readFileSync(new URL('../system.md', import.meta.url), 'utf8');
  for (const name of ['Session preview', 'List row', 'Media card', 'Hero supplementary content']) {
    assert.ok(generated.includes(name), name);
  }
  assert.match(generated, /Hero supplementary content[^\n]*registration[^\n]*sibling/i);
});

test('composition guide leads and prioritizes catalog levels with explicit proposals', () => {
  const copy = structuredClone(artifact);
  copy.catalog = [
    { name: 'Atom', package: '@egdev/ui', level: 'atom', available: true },
    { name: 'Molecule', package: '@egdev/ui', level: 'molecule', available: true },
    { name: 'Organism', package: '@egdev/ui', level: 'organism', available: true },
    { name: 'Template', package: '@egdev/ui', level: 'template', available: true }
  ];
  copy.components = copy.catalog.map(({ name, package: pkg }) => ({
    name,
    package: pkg,
    source: 'source.tsx',
    props: [],
    composedOf: name === 'Organism' ? [{ name: 'Molecule', source: 'source.tsx' }] : []
  }));
  const text = renderSystemMd(copy);
  assert.ok(text.startsWith('## Composition guide\n'));
  assert.match(text, /organism[\s\S]*molecule[\s\S]*propose.*organism/i);
  assert.match(text, /atom[\s\S]*repeat/i);
  assert.match(text, /data-proposal/);
  assert.match(text, /docs\/CATALOGACION\.md/);
  assert.ok(text.indexOf('### Template') < text.indexOf('### Organism'));
  assert.ok(text.indexOf('### Organism') < text.indexOf('### Molecule'));
  assert.ok(text.indexOf('### Molecule') < text.indexOf('### Atom'));
  assert.match(text, /Composes:.*Molecule.*source\.tsx/);
});

test('renders source-derived typography roles and supports older artifacts', () => {
  const copy = structuredClone(artifact);
  copy.typographyRoles = [
    {
      name: 'Heading section',
      source: 'text.ts',
      family: '--font-display',
      size: '--text-title-section',
      lineHeight: '--text-title-section--line-height',
      weight: '--text-title-section--font-weight',
      tracking: '--text-title-section--letter-spacing'
    },
    {
      name: 'Body',
      source: 'body.ts',
      family: '--font-sans',
      size: null,
      lineHeight: null,
      weight: null,
      tracking: null
    }
  ];
  const text = renderSystemMd(copy);
  assert.match(text, /Composition guide[\s\S]*Typography roles/);
  assert.match(text, /Heading section.*--font-display.*--text-title-section.*text\.ts/);
  assert.match(text, /Body.*--font-sans.*unresolved.*body\.ts/);
  assert.match(renderSystemMd(artifact), /## Typography roles\n\nEmpty\./);
});

test('renders sorted source-derived compound parts under their parent', () => {
  const copy = structuredClone(artifact);
  copy.components[0].parts = [
    { name: 'ButtonAction', description: 'An action', children: 'One control', source: 'action.tsx' }
  ];
  const text = renderSystemMd(copy);
  assert.match(text, /ButtonAction.*An action.*One control.*action\.tsx/);
  assert.doesNotMatch(renderSystemMd(artifact), /ButtonAction/);
});

test('renders deterministic sections and artifact facts only', () => {
  const text = renderSystemMd(artifact);
  assert.equal(text, renderSystemMd(artifact));
  assert.ok(text.endsWith('\n'));
  let position = -1;
  for (const name of [
    'Header',
    'Colours',
    'Typography',
    'Spacing',
    'Radius',
    'Shadows and effects',
    'Material rules',
    'Components',
    'Usage rules',
    'Other tokens'
  ]) {
    const next = text.indexOf(`## ${name}\n`);
    assert.ok(next > position, name);
    position = next;
  }
  for (const value of [
    '--color-example',
    '#123456',
    '--other',
    'Example recipe',
    'Button',
    'Missing',
    'button.ts',
    'label'
  ]) {
    assert.ok(text.includes(value), value);
  }
  assert.ok(!text.includes('NEVER_RENDER'));
  assert.match(renderSystemMd({}), /## Typography\n\nEmpty\./);
});

test('renders source-backed layout facts inside anatomy and preserves empty legacy artifacts', () => {
  const copy = structuredClone(artifact);
  copy.components[0].layout = [{ source: 'component.tsx', expression: 'slots: [header, body]' }];
  assert.match(renderSystemMd(copy), /Visual anatomy[\s\S]*slots: \[header, body\][\s\S]*component\.tsx/);
  assert.match(renderSystemMd(artifact), /No statically extracted anatomy/);
});

test('generated WebTemplate and WebSection show extracted anatomy', () => {
  const text = readFileSync(new URL('../system.md', import.meta.url), 'utf8');
  for (const name of ['WebTemplate', 'WebSection']) {
    const section = text.split(`### ${name}\n`)[1].split('\n### ')[0];
    assert.match(section, /Visual anatomy[\s\S]*Layout source/);
    assert.doesNotMatch(section, /No statically extracted anatomy/);
  }
});

test('renders anatomy branches, unresolved utilities and Surface use from artifact', () => {
  const copy = structuredClone(artifact);
  copy.components[0].anatomy = [
    {
      name: 'buttonVariants',
      base: [0, 2],
      variants: { size: { sm: [1] } },
      compounds: []
    }
  ];
  copy.anatomyUtilities = [
    { className: 'rounded-md', tokens: ['--radius-md'], unresolved: false },
    { className: 'px-mystery', tokens: [], unresolved: true },
    { className: 'shadow-mixed', tokens: ['--shadow-edge'], unresolved: true }
  ];
  copy.components[0].surfaceUsage = [{ source: 'button.ts', arguments: "{ tone: 'well' }" }];
  copy.components.push({
    name: 'Uncatalogued',
    package: '@egdev/ui',
    source: 'other.ts',
    props: [],
    anatomy: copy.components[0].anatomy
  });
  const text = renderSystemMd(copy);
  assert.match(text, /Visual anatomy/);
  assert.match(text, /rounded-md.*--radius-md/);
  assert.match(text, /size=sm.*px-mystery.*unresolved/);
  assert.match(text, /shadow-mixed.*--shadow-edge.*unresolved/);
  assert.match(text, /### Uncatalogued[\s\S]*Visual anatomy[\s\S]*rounded-md/);
  assert.match(text, /surfaceVariants.*tone: 'well'/);
});

test('each mapped token appears in the correct section and unknown recipe references are not invented', () => {
  const copy = structuredClone(artifact);
  copy.tokens.push(
    ...[
      '--font-a',
      '--text-a',
      '--leading-a',
      '--tracking-a',
      '--spacing-a',
      '--radius-a',
      '--shadow-a',
      '--gradient-a',
      '--blur-a',
      '--ease-a',
      '--duration-a'
    ].map((name) => ({ name, value: '1px', group: 'test' }))
  );
  copy.materialRecipes[0].tokens.push('--not-in-artifact');
  const text = renderSystemMd(copy);
  const sections = Object.fromEntries(
    text
      .split(/^## /m)
      .slice(1)
      .map((s) => [s.slice(0, s.indexOf('\n')), s])
  );
  for (const [section, names] of [
    ['Colours', ['--color-example']],
    ['Typography', ['--font-a', '--text-a', '--leading-a', '--tracking-a']],
    ['Spacing', ['--spacing-a']],
    ['Radius', ['--radius-a']],
    ['Shadows and effects', ['--shadow-a', '--gradient-a', '--blur-a', '--ease-a', '--duration-a']],
    ['Other tokens', ['--other']]
  ]) {
    for (const name of names) {
      assert.ok(sections[section].includes(name), `${section}: ${name}`);
    }
  }
  for (const section of [
    'Typography',
    'Spacing',
    'Radius',
    'Shadows and effects',
    'Material rules',
    'Components',
    'Usage rules',
    'Other tokens'
  ]) {
    assert.match(renderSystemMd({}), new RegExp(`## ${section}\\n\\nEmpty\\.`));
  }
  assert.ok(!text.includes('--not-in-artifact'));
});

test('an anatomy utility without tokens ends its line at the arrow, with no trailing whitespace (#590)', () => {
  const copy = structuredClone(artifact);
  copy.components[0].anatomy = [{ name: 'buttonVariants', base: [0, 1], variants: {}, compounds: [] }];
  copy.anatomyUtilities = [
    { className: 'flex', tokens: [], unresolved: false },
    { className: 'rounded-md', tokens: ['--radius-md'], unresolved: false }
  ];
  const anatomy = renderSystemMd(copy)
    .split('\n')
    .filter((line) => line.startsWith('    - buttonVariants '));
  assert.deepEqual(anatomy, [
    '    - buttonVariants base: flex →',
    '    - buttonVariants base: rounded-md → --radius-md'
  ]);
  const golden = readFileSync(new URL('../system.md', import.meta.url), 'utf8').split('\n');
  assert.deepEqual(
    golden.filter((line) => /\s$/.test(line)),
    []
  );
});
