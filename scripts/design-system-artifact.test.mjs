import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';
import { gunzipSync } from 'node:zlib';
import docgen from 'react-docgen-typescript';
import ts from 'typescript';
import { renderSystemMd } from '../packages/system/src/render-system-md.mjs';
import {
  COLOR_MIX_SUPPORT,
  extractGroupedDeclarations,
  extractTokenDeclarations,
  PULSO_SELECTOR
} from '../packages/tokens/scripts/token-css.mjs';

const read = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));
const namingCore = ({ id, name, status, components }) => ({ id, name, status, components });

// Override only type-level JSDoc in memory; the generator's output is captured, never written.
function artifactWithTags(entries) {
  const files = new Map();
  for (const { path, alias, tags } of entries) {
    const text = files.get(path) ?? readFileSync(path, 'utf8');
    const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true);
    const declaration = source.statements.find((item) => ts.isTypeAliasDeclaration(item) && item.name.text === alias);
    const jsDoc = declaration?.jsDoc?.at(-1);
    assert.ok(jsDoc, `${path}: ${alias} must have type-level JSDoc`);
    const comment = ['/** Fixture type description.', ...tags.map((tag) => ` * ${tag}`), ' */'].join('\n');
    files.set(path, text.slice(0, jsDoc.getStart(source)) + comment + text.slice(jsDoc.getEnd()));
  }
  return artifactWithFiles(files);
}

function artifactWithFiles(files, mode = '--write') {
  const loader = `
    import fs from 'node:fs';
    import { syncBuiltinESMExports } from 'node:module';
    import { resolve } from 'node:path';
    const read = fs.readFileSync;
    const write = fs.writeFileSync;
    const changes = new Map(Object.entries(JSON.parse(read(0, 'utf8'))).map(([path, text]) => [resolve(path), text]));
    const target = resolve('packages/system/design-system.json');
    fs.readFileSync = function (path, options) {
      const text = typeof path === 'string' ? changes.get(resolve(path)) : undefined;
      if (text === undefined) return read.call(this, path, options);
      return (typeof options === 'string' ? options : options?.encoding) ? text : Buffer.from(text);
    };
    fs.writeFileSync = function (path, value, ...rest) {
      if (typeof path === 'string' && resolve(path) === target) { process.stdout.write(value); return; }
      return write.call(this, path, value, ...rest);
    };
    syncBuiltinESMExports();
  `;
  const before = readFileSync('packages/system/design-system.json', 'utf8');
  const result = spawnSync(
    process.execPath,
    [
      '--import',
      `data:text/javascript;base64,${Buffer.from(loader).toString('base64')}`,
      'scripts/build-artifact.mjs',
      mode
    ],
    { encoding: 'utf8', input: JSON.stringify(Object.fromEntries(files)), timeout: 120_000, maxBuffer: 4_000_000 }
  );
  assert.equal(readFileSync('packages/system/design-system.json', 'utf8'), before);
  assert.ifError(result.error);
  return result;
}

function uiTypeChecker() {
  const barrel = resolve('packages/ui/src/index.ts');
  const config = ts.readConfigFile(resolve('tsconfig.json'), ts.sys.readFile);
  const { options } = ts.parseJsonConfigFileContent(config.config, ts.sys, process.cwd());
  const program = ts.createProgram([barrel], options);
  return { program, checker: program.getTypeChecker(), barrel };
}

const buttonFixture = { path: 'packages/ui/src/atoms/button/types.ts', alias: 'ButtonProps' };

test('the artifact generator rejects a missing or invalid catalog surface and an unclassified export', () => {
  const path = 'docs/catalog.json';
  for (const [modify, message] of [
    [
      (rows) => {
        delete rows.find((row) => row.nombre === 'Button').surface;
      },
      'Missing or invalid surface for Button'
    ],
    [
      (rows) => {
        rows.find((row) => row.nombre === 'Button').surface = 'desktop';
      },
      'Missing or invalid surface for Button'
    ],
    [
      (rows) => {
        const index = rows.findIndex((row) => row.nombre === 'Button');
        rows.splice(index, 1);
      },
      'Missing surface for UI export Button'
    ]
  ]) {
    const rows = read(path);
    modify(rows);
    const result = artifactWithFiles(new Map([[path, JSON.stringify(rows)]]));
    assert.equal(result.status, 1, message);
    assert.equal(result.stdout, '');
    assert.ok(result.stderr.includes(message), result.stderr);
  }
});

test('the shipped artifact marks each exported value and catalog entry', () => {
  const { components, catalog } = read('packages/system/design-system.json');
  for (const row of [...components, ...catalog]) {
    assert.ok(['web', 'app', 'common'].includes(row.surface), row.name);
  }
  assert.equal(components.find(({ name }) => name === 'FooterNavigation').surface, 'web');
  assert.equal(components.find(({ name }) => name === 'appShellVariants').surface, 'app');
  assert.equal(components.find(({ name }) => name === 'Button').surface, 'common');
});

test('SectionPanel publishes its bounded API and the extracted ModuleCard band geometry (#624)', () => {
  const { components, catalog, propNaming } = read('packages/system/design-system.json');
  const panel = components.find(({ name }) => name === 'SectionPanel');
  assert.equal(panel.package, '@egdev/ui');
  const row = catalog.find(({ name }) => name === 'SectionPanel');
  assert.deepEqual(row, {
    name: 'SectionPanel',
    level: 'molecule',
    package: '@egdev/ui',
    radix: '—',
    composes: ['Surface, Heading, Text'],
    action: 'nuevo',
    available: true,
    surface: 'app'
  });
  const props = panel.props.map(({ name, type, required, default: value }) => [name, type, required, value]);
  assert.deepEqual(props, [
    ['children', 'ReactNode', true, null],
    ['eyebrow', 'string', false, null],
    ['level', 'enum', false, '2'],
    ['title', 'string', true, null],
    ['variant', 'enum', false, 'default']
  ]);
  const recipes = panel.variants.map(({ name, classes }) => [name, classes.filter(Boolean)]);
  assert.deepEqual(recipes, [
    ['sectionPanelBodyVariants', ['eg-section-panel__body', 'flex flex-col']],
    ['sectionPanelHeadVariants', ['eg-section-panel__head']],
    ['sectionPanelVariants', ['eg-section-panel flex flex-col', 'gap-4 p-5']]
  ]);
  const composition = panel.composedOf.map(({ name }) => name);
  assert.deepEqual(composition, ['Heading', 'Text']);
  const paint = panel.surfaceUsage.map(({ arguments: args }) => args);
  assert.deepEqual(paint, [
    "{ tone: 'surface-1', elevation: 1, padding: 'none', radius: 'xl' }",
    "{ tone: 'surface-2', elevation: 0, padding: 'none', radius: 'none' }"
  ]);
  const moduleCard = components.find(({ name }) => name === 'ModuleCard');
  const bands = moduleCard.variants.filter(({ name }) => name.startsWith('band'));
  assert.deepEqual(bands, [
    { name: 'bandBodyVariants', classes: ['gap-4 pt-5 px-6 pb-6'] },
    { name: 'bandHeadVariants', classes: ['border-x-0 border-t-0 border-b rounded-t-xl py-3.5 px-6'] }
  ]);
  const conventions = propNaming.filter((entry) => entry.components.includes('SectionPanel')).map((entry) => entry.id);
  assert.deepEqual(conventions.sort(), ['heading-eyebrow', 'heading-level', 'heading-title', 'visual-treatment']);
});

test('shared UI lib focus rings publish the concrete classes and token references', () => {
  const artifact = read('packages/system/design-system.json');
  const offset = 'forced-colors:focus-visible:outline-offset-(--focus-offset)';
  const inset = 'forced-colors:focus-visible:-outline-offset-(--focus-width)';
  const ring = (third, token) => [
    { className: 'forced-colors:focus-visible:outline-solid', tokens: [], unresolved: false },
    {
      className: 'forced-colors:focus-visible:outline-(length:--focus-width)',
      tokens: ['--focus-width'],
      unresolved: false
    },
    { className: third, tokens: [token], unresolved: false },
    { className: 'forced-colors:focus-visible:outline-[color:Highlight]', tokens: [], unresolved: false }
  ];
  const calendar = artifact.components.find(({ name }) => name === 'CalendarGrid');
  const tabs = artifact.components.find(({ name }) => name === 'Tabs');
  const add = calendar.anatomy.find(({ name }) => name === 'calendarGridAddVariants');
  const trigger = tabs.anatomy.find(({ name }) => name === 'tabsTriggerVariants');
  const facts = (ids) =>
    ids.map((id) => artifact.anatomyUtilities[id]).filter(({ className }) => className.startsWith('forced-colors:'));
  const outsideRing = ring(offset, '--focus-offset');
  const insetRing = ring(inset, '--focus-width');
  assert.deepEqual(facts(add.base), outsideRing);
  assert.deepEqual(facts(trigger.variants.variant.underline), insetRing);
  const classes = (items) => items.map(({ className }) => className).join(' ');
  const addClasses = calendar.variants.find(({ name }) => name === add.name).classes.join(' ');
  const triggerClasses = tabs.variants.find(({ name }) => name === trigger.name).classes.join(' ');
  assert.ok(addClasses.includes(classes(outsideRing)));
  assert.ok(triggerClasses.includes(classes(insetRing)));
  const markdown = renderSystemMd(artifact);
  assert.ok(markdown.includes(`calendarGridAddVariants base: ${offset} → --focus-offset`));
  assert.ok(markdown.includes(`tabsTriggerVariants variant=underline: ${inset} → --focus-width`));
  assert.doesNotMatch(markdown, /forcedColors(?:Inset)?FocusRing → unresolved/);
});

test('shared UI lib Surface recipes publish concrete options without guessing ModuleCard conditions', () => {
  const artifact = read('packages/system/design-system.json');
  const project = artifact.components.find(({ name }) => name === 'ProjectCard');
  const moduleCard = artifact.components.find(({ name }) => name === 'ModuleCard');
  const projectShell = "{ tone: 'surface-1', elevation: 1, padding: 'md', radius: 'xl' }";
  const shell = project.surfaceUsage.find(({ arguments: args }) => args === projectShell);
  assert.deepEqual(shell, {
    source: 'packages/ui/src/molecules/project-card/useProjectCard.ts',
    arguments: projectShell
  });
  const usage = moduleCard.surfaceUsage.map(({ arguments: args }) => args.replace(/\s+/g, ' '));
  assert.deepEqual(usage.sort(), [
    "{ tone: 'overlay', padding: 'none', radius: 'xl' }",
    "{ tone: 'surface-1', elevation: 1, padding: 'none', radius: 'xl' }",
    "{ tone: 'surface-2', elevation: 0, padding: 'none', radius: 'none' }",
    "{ tone: 'surface-3', elevation: 0, padding: 'none', radius: 'none' }",
    "{ tone: effectiveTone === 'overlay' ? 'surface-1' : 'surface-0', elevation: 0, padding: 'none', radius: 'none' }"
  ]);
  const markdown = renderSystemMd(artifact);
  const shellLine = `surfaceVariants(${projectShell}) · packages/ui/src/molecules/project-card/useProjectCard.ts`;
  assert.ok(markdown.includes(shellLine));
  assert.doesNotMatch(markdown, /surfaceVariants\([^\n]*card(?:Shell|Band)Recipe/);
});

test('shared UI lib extraction follows aliases and spread order but not runtime or non-lib values', () => {
  const lib = 'packages/ui/src/lib/card-surface.ts';
  const foreign = 'packages/ui/src/primitives/text/types.ts';
  const types = 'packages/ui/src/atoms/button/types.ts';
  const hook = 'packages/ui/src/atoms/button/useButton.ts';
  const hookSource = readFileSync(hook, 'utf8');
  const buttonCall = 'cn(buttonVariants({ variant, size, labelWrap }),';
  assert.ok(hookSource.includes(buttonCall));
  const files = new Map([
    [
      lib,
      `${readFileSync(lib, 'utf8')}
export const artifactLiteralClass = \`p-3 shadow-edge\`;
export const artifactDynamicClass = String('p-5');
export let artifactMutableClass = 'p-6';
export const artifactLiteralRecipe = { tone: 'surface-3', elevation: 2, padding: 'md', radius: 'lg' } as const;
export const artifactDynamicRecipe = { tone: String('surface-1'), elevation: 1 };
`
    ],
    [
      foreign,
      `${readFileSync(foreign, 'utf8')}
export const artifactForeignClass = 'p-7';
export const artifactForeignRecipe = { tone: 'surface-3', elevation: 0 } as const;
`
    ],
    [
      types,
      `${readFileSync(types, 'utf8')}
import { artifactLiteralClass as artifactAliasedClass, artifactDynamicClass, artifactMutableClass } from '../../lib/card-surface';
import { artifactForeignClass } from '../../primitives/text/types';
export const artifactLibVariants = cva([artifactAliasedClass, artifactDynamicClass, artifactMutableClass, artifactForeignClass, String(artifactAliasedClass)]);
`
    ],
    [
      hook,
      `import { artifactLibVariants } from './types';
import { artifactLiteralRecipe as recipe, artifactDynamicRecipe } from '../../lib/card-surface';
import { artifactForeignRecipe } from '../../primitives/text/types';
import { surfaceVariants } from '../../primitives/surface';
${hookSource.replace(buttonCall, 'cn(artifactLibVariants(), buttonVariants({ variant, size, labelWrap }),')}
function artifactSurfaceFixtures(padding: 'sm' | 'md') {
  surfaceVariants({ ...recipe, padding: 'sm', elevation: 0 });
  surfaceVariants({ ...recipe, padding });
  surfaceVariants({ ...artifactDynamicRecipe, padding: 'sm' });
  surfaceVariants(artifactForeignRecipe);
}
`
    ]
  ]);
  const result = artifactWithFiles(files);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, '');
  const artifact = JSON.parse(result.stdout);
  const button = artifact.components.find(({ name }) => name === 'Button');
  const base = button.anatomy.find(({ name }) => name === 'artifactLibVariants').base;
  const facts = base.map((id) => artifact.anatomyUtilities[id]);
  const unresolved = [
    'artifactDynamicClass',
    'artifactMutableClass',
    'artifactForeignClass',
    'String(artifactAliasedClass)'
  ].map((className) => ({ className, tokens: [], unresolved: true }));
  assert.deepEqual(facts, [
    { className: 'p-3', tokens: ['--spacing-3'], unresolved: false },
    { className: 'shadow-edge', tokens: ['--shadow-edge'], unresolved: false },
    ...unresolved
  ]);
  assert.deepEqual(button.variants.find(({ name }) => name === 'artifactLibVariants').classes, ['p-3 shadow-edge']);
  const usages = button.surfaceUsage.map(({ arguments: args }) => args);
  assert.deepEqual(usages, [
    'artifactForeignRecipe',
    "{ ...artifactDynamicRecipe, padding: 'sm' }",
    '{ ...recipe, padding }',
    "{ tone: 'surface-3', elevation: 0, padding: 'sm', radius: 'lg' }"
  ]);
});

test('Icon name remains a required enum and publishes the declared glyph values', () => {
  const artifact = read('packages/system/design-system.json');
  const icon = artifact.components.find(({ name }) => name === 'Icon');
  assert.ok(icon);
  const name = icon.props.find((prop) => prop.name === 'name');
  assert.ok(name);
  assert.equal(name.description, 'Glyph to draw from the closed 56-name system icon set.');
  assert.equal(name.type, 'enum');
  assert.equal(name.required, true);
  assert.equal(name.default, null);
  assert.equal(name.values.length, 56);
  assert.equal(new Set(name.values).size, 56);
  for (const glyph of ['download', 'tiktok', 'discord']) {
    assert.ok(name.values.includes(glyph), glyph);
  }
  assert.ok(!artifact.types.some((type) => type.name === 'IconName'));
});

test('ProgressBar publishes its optional, default-only fill color and static paint recipe (#724)', () => {
  const { components } = read('packages/system/design-system.json');
  const progressBar = components.find(({ name }) => name === 'ProgressBar');
  assert.ok(progressBar);
  const color = progressBar.props.find(({ name }) => name === 'color');
  assert.ok(color);
  assert.equal(color.type, 'string');
  assert.equal(color.required, false);
  assert.equal(color.default, null);
  assert.match(color.description, /Opaque six-digit sRGB hex.*for a flat fill in the default variant/s);
  assert.match(
    color.description,
    /Omitted or invalid colors preserve preset paint without a warning\. Muted ignores color/
  );
  const fill = progressBar.variants.find(({ name }) => name === 'progressBarFillVariants');
  assert.ok(fill);
  assert.ok(fill.classes.includes('bg-[color:var(--eg-progress-fill)]'));
  assert.ok(fill.classes.join(' ').includes('forced-colors:bg-[color:CanvasText]'));
  assert.ok(!progressBar.props.some(({ name }) => name === 'customColor'));
});

test('GaugeGroup publishes a private arc recipe and shares the proposed color convention at reading level (#724)', () => {
  const { components, propNaming, types } = read('packages/system/design-system.json');
  const gaugeGroup = components.find(({ name }) => name === 'GaugeGroup');
  assert.ok(gaugeGroup);
  assert.ok(!gaugeGroup.props.some(({ name }) => name === 'color' || name === 'customColor'));
  const arc = gaugeGroup.variants.find(({ name }) => name === 'groupArcColorVariants');
  assert.deepEqual(arc?.classes, ['', '[--eg-gauge-fill:var(--eg-gauge-ring-color)]']);
  assert.ok(!components.some(({ name }) => name === 'groupArcColorVariants'));
  assert.deepEqual(
    types.find(({ name }) => name === 'GaugeGroupRing'),
    {
      name: 'GaugeGroupRing',
      owner: 'GaugeGroup',
      source: 'packages/ui/src/molecules/gauge-group/types.ts'
    }
  );
  const convention = propNaming.find(({ id }) => id === 'progress-fill-color');
  assert.ok(convention);
  assert.equal(convention.name, 'color');
  assert.equal(convention.status, 'proposed');
  assert.deepEqual(convention.components, ['GaugeGroupRing', 'ProgressBar']);
});

test('IconButton hit-area facts and composition spacing are source-derived without new public props', () => {
  const artifact = read('packages/system/design-system.json');
  const component = (name) => {
    const item = artifact.components.find((entry) => entry.name === name);
    assert.ok(item, name);
    return item;
  };
  const recipe = (name, recipeName) => {
    const item = component(name).variants.find((entry) => entry.name === recipeName);
    assert.ok(item, recipeName);
    return item.classes.join(' ');
  };
  const icon = component('IconButton');
  assert.deepEqual(icon.props.map(({ name }) => name).sort(), [
    'asChild',
    'children',
    'icon',
    'label',
    'size',
    'variant'
  ]);
  assert.match(icon.props.find(({ name }) => name === 'size').description, /one spacing token above the sum/);
  const root = recipe('IconButton', 'iconButtonVariants');
  assert.match(root, /after:size-14/);
  assert.match(root, /after:left-\[calc\(50%_-_var\(--space-14\)_\/_2\)\]/);
  assert.match(root, /\[\[data-icon-button-target=compact\]>&\]:after:content-none/);
  assert.doesNotMatch(root, /scale-94|ease-spring/);
  assert.doesNotMatch(recipe('ButtonGroup', 'buttonGroupVariants'), /\[&>\.eg-icon-btn\]/);
  assert.doesNotMatch(recipe('Tabs', 'tabsScrollAreaVariants'), /\[&>\.eg-icon-btn\]/);
  assert.match(recipe('ListItemActions', 'listItemPartVariants'), /eg-list-item__acts[^']*gap-5/);
  assert.match(recipe('Carousel', 'carouselControlsVariants'), /gap-3/);
  const gap = component('SocialLinks').props.find(({ name }) => name === 'gap');
  assert.equal(gap.default, '2');
  assert.match(gap.description, /gap-5 \(16px\).*gap-3 \(9\.6px\)/s);
});

test('Carousel publishes the opt-in rail options, current emphasis and their unchanged defaults (#557, #731)', () => {
  const artifact = read('packages/system/design-system.json');
  const carousel = artifact.components.find(({ name }) => name === 'Carousel');
  assert.ok(carousel);
  for (const [id, name] of [
    ['scroll-track-edge-fade', 'fadeEdges'],
    ['native-scrollbar-visibility', 'hideScrollbar'],
    ['scroll-track-coverflow', 'coverflow']
  ]) {
    const prop = carousel.props.find((item) => item.name === name);
    assert.ok(prop, `Carousel must publish its ${name} prop`);
    assert.equal(prop.type, 'boolean');
    assert.equal(prop.required, false);
    assert.equal(prop.default, 'false');
    assert.match(prop.description, /Ignored on other layouts/);
    const convention = artifact.propNaming.find((item) => item.id === id);
    assert.ok(convention, id);
    assert.deepEqual(namingCore(convention), { id, name, status: 'proposed', components: ['Carousel'] });
  }
  const variant = carousel.props.find(({ name }) => name === 'variant');
  assert.ok(variant, 'Carousel must publish its variant prop');
  assert.equal(variant.type, 'enum');
  assert.equal(variant.required, false);
  assert.equal(variant.default, 'default');
  assert.match(variant.description, /current-emphasis/);
  assert.match(variant.description, /full-width/);
  assert.match(
    variant.description,
    /Without coverflow, the Pulso rail also dims neighboring TipCards' decorative backing, not their\s+artwork, labels or focus/
  );
  const layout = carousel.props.find(({ name }) => name === 'trackLayout');
  assert.equal(layout.type, 'enum');
  assert.equal(layout.required, false);
  assert.equal(layout.default, 'default');
  assert.match(layout.description, /`rail`/);
  assert.match(layout.description, /unless `hideScrollbar` is enabled/);
  const actions = carousel.props.find(({ name }) => name === 'actions');
  assert.equal(actions.required, false);
  assert.equal(actions.default, null);
  assert.match(actions.type, /^false \| ReactElement<.*> \| null$/);
  assert.match(actions.description, /One named Link or Button after the controls/);
  // The opt-in controls do not replace any Carousel prop.
  assert.deepEqual(carousel.props.map(({ name }) => name).sort(), [
    'actions',
    'coverflow',
    'defaultValue',
    'fadeEdges',
    'hideScrollbar',
    'items',
    'label',
    'messages',
    'onValueChange',
    'trackLayout',
    'value',
    'variant'
  ]);
  const classes = (recipeName) => {
    const recipe = carousel.variants.find(({ name }) => name === recipeName);
    assert.ok(recipe, recipeName);
    return recipe.classes.join(' ').split(/\s+/).filter(Boolean);
  };
  const slide = classes('carouselSlideVariants');
  for (const utility of [
    'rounded-xl',
    'border',
    'border-solid',
    'border-transparent',
    'transition-[border-color,box-shadow]',
    'duration-[var(--duration-base)]',
    'ease-[var(--ease-out)]',
    'focus-visible:transition-none',
    'motion-reduce:transition-none',
    'aria-[current=true]:border-border-brand',
    'aria-[current=true]:shadow-[var(--shadow-glow-base)]',
    'aria-[current=true]:focus-visible:shadow-[var(--shadow-focus),var(--shadow-glow-base)]',
    'forced-colors:aria-[current=true]:outline-solid',
    'forced-colors:aria-[current=true]:outline-(length:--focus-width)',
    'forced-colors:aria-[current=true]:outline-[color:Highlight]'
  ]) {
    assert.ok(slide.includes(utility), `carouselSlideVariants must list ${utility}`);
  }
  // The default recipes are still published next to the emphasis padding.
  const track = classes('carouselTrackVariants');
  for (const utility of ['gap-7', 'p-2', 'gap-0', 'p-0', 'px-6', 'pt-5', 'pb-7']) {
    assert.ok(track.includes(utility), `carouselTrackVariants must list ${utility}`);
  }
  assert.ok(slide.includes('rounded-lg') && slide.includes('focus-visible:shadow-[var(--shadow-focus)]'));
  const convention = artifact.propNaming.find(({ id }) => id === 'visual-treatment');
  assert.ok(convention, 'the visual-treatment convention is published');
  assert.ok(convention.components.includes('Carousel'), 'the visual-treatment convention lists Carousel');
  assert.ok(slide.includes('basis-(--eg-carousel-rail-basis)'));
  assert.ok(track.some((utility) => utility.startsWith('not-empty:after:flex-')));
  for (const utility of [
    '[:root[data-eg-register=pulso]_&]:[--eg-carousel-rail-basis:min(var(--eg-carousel-poster-width,var(--size-pulso-rail-poster)),calc(100%_-_min(50%,var(--space-4))))]',
    '[@media(width<=700px)]:[:root[data-eg-register=pulso]_&]:[--eg-carousel-poster-width:var(--size-pulso-rail-poster-compact)]',
    '[@media(width>=961px)]:[:root[data-eg-register=pulso]_&]:[--eg-carousel-poster-width:var(--size-pulso-rail-poster-desktop)]'
  ]) {
    assert.ok(track.includes(utility), utility);
  }
  assert.ok(
    slide.includes(
      '[:root[data-eg-register=pulso]_&>article.eg-tip-card]:before:[filter:brightness(calc(1_-_var(--number-pulso-rail-dim-strength)))]'
    )
  );
  assert.ok(
    slide.includes(
      '[@media(prefers-reduced-motion:no-preference)_and_(forced-colors:none)]:[:root[data-eg-register=pulso]_&:not([aria-current=true]):not(:focus-within)>article.eg-tip-card]:before:content-[""]'
    )
  );
  for (const id of ['carousel-track-layout', 'trailing-actions']) {
    assert.ok(artifact.propNaming.find((entry) => entry.id === id)?.components.includes('Carousel'), id);
  }
});

test('TipCard publishes the scoped overlay scrim and retains the opaque and default treatments (#618, #688)', () => {
  const artifact = read('packages/system/design-system.json');
  const tip = artifact.components.find(({ name }) => name === 'TipCard');
  assert.ok(tip);
  const variant = tip.props.find(({ name }) => name === 'variant');
  assert.ok(variant);
  assert.equal(variant.type, 'enum');
  assert.equal(variant.required, false);
  assert.equal(variant.default, 'default');
  assert.match(variant.description, /opaque/);
  assert.match(variant.description, /Pulso uses a local gradient\s+scrim with an opaque fallback/);
  const classes = (name) => tip.variants.find((recipe) => recipe.name === name).classes.join(' ');
  assert.ok(classes('tipCardStageVariants').includes('grid-rows-[auto_var(--space-16)_auto]'));
  assert.ok(classes('tipCardCapVariants').includes('bg-surface-0'));
  assert.ok(classes('tipCardCapVariants').includes('bg-none'));
  const scope = '[:root[data-eg-register=pulso]_&]:';
  // #698 S1: the scrim applies by default behind its color-mix gate; reduced transparency and forced colors restore
  // the plain opaque caption on the same chain.
  const scrim = '[@supports_(color:color-mix(in_srgb,currentColor,transparent))]:';
  const plain =
    '[@media(prefers-reduced-transparency:reduce),(forced-colors:active)]:[@supports_(color:color-mix(in_srgb,currentColor,transparent))]:';
  const system = `forced-colors:${scope}`;
  for (const [name, expected] of [
    [
      'tipCardVariants',
      [
        `${scope}bg-primitive-neutral-950`,
        `${scope}bg-none`,
        `${scope}border-alpha-red-22`,
        `${scope}shadow-[var(--shadow-pulso-tip-poster)]`,
        `${system}bg-[color:Canvas]`,
        `${system}text-[color:CanvasText]`,
        `${system}border-[color:CanvasText]`,
        `${system}shadow-none`
      ]
    ],
    [
      'tipCardStageVariants',
      [
        `${scope}bg-primitive-neutral-950`,
        `${scope}border-transparent`,
        `${scope}shadow-none`,
        `${system}bg-[color:Canvas]`
      ]
    ],
    [
      'tipCardCapVariants',
      [
        `${scope}bg-[color:var(--eg-tip-caption-scrim,var(--color-primitive-neutral-950))]`,
        `${scope}before:absolute`,
        `${scope}before:bottom-full`,
        `${scope}before:inset-x-0`,
        `${scope}before:h-10`,
        `${scope}before:pointer-events-none`,
        `${scrim}${scope}[--eg-tip-caption-scrim:color-mix(in_srgb,var(--color-primitive-black)_85%,transparent)]`,
        `${plain}${scope}[--eg-tip-caption-scrim:initial]`,
        `${scrim}${scope}before:bg-[image:linear-gradient(transparent,var(--eg-tip-caption-scrim)_55%)]`,
        `${plain}${scope}before:bg-none`,
        `${system}bg-[color:Canvas]`
      ]
    ]
  ]) {
    assert.deepEqual(
      classes(name)
        .split(/\s+/)
        .filter((utility) => utility.includes(scope)),
      expected,
      name
    );
  }
  assert.ok(artifact.propNaming.find(({ id }) => id === 'visual-treatment')?.components.includes('TipCard'));
  assert.ok(!artifact.tokens.some(({ name }) => name === '--color-bg-media-caption-scrim'));
});

test('Link publishes the quiet variant and keeps each variant ink in its own recipe literal (#562)', () => {
  const artifact = read('packages/system/design-system.json');
  const link = artifact.components.find(({ name }) => name === 'Link');
  assert.ok(link);
  const variant = link.props.find(({ name }) => name === 'variant');
  assert.ok(variant, 'Link must publish its variant prop');
  assert.equal(variant.type, 'enum');
  assert.equal(variant.required, false);
  assert.equal(variant.default, 'plain');
  assert.match(variant.description, /quiet/);
  assert.match(variant.description, /underlined/);
  assert.doesNotMatch(variant.description, /only treatment/);
  // Keep the inks scoped to their variants; the shared base is not a fourth treatment.
  const recipe = link.variants.find(({ name }) => name === 'linkVariants');
  assert.ok(recipe, 'Link must publish linkVariants');
  const [base = ''] = recipe.classes;
  assert.ok(!base.split(/\s+/).includes('text-link-default'), 'the shared base no longer carries the ink');
  const published = recipe.classes.join(' ').split(/\s+/).filter(Boolean);
  for (const utility of ['text-link-default', 'text-fg-default', 'decoration-fg-brand-default']) {
    assert.ok(published.includes(utility), `linkVariants must list ${utility}`);
  }
  const anatomy = link.anatomy.find(({ name }) => name === 'linkVariants');
  assert.ok(anatomy, 'Link must publish the linkVariants anatomy');
  assert.deepEqual(Object.keys(anatomy.variants.variant).sort(), ['plain', 'quiet', 'underlined']);
  const convention = artifact.propNaming.find(({ id }) => id === 'visual-treatment');
  assert.ok(convention?.components.includes('Link'), 'the visual-treatment convention lists Link');
});

test('PhotoFrame publishes its two opt-in axes and scopes the glow to the media recipe (#614)', () => {
  const artifact = read('packages/system/design-system.json');
  const photo = artifact.components.find(({ name }) => name === 'PhotoFrame');
  assert.ok(photo);
  for (const [name, fallback] of [
    ['captionPlacement', 'below'],
    ['variant', 'default']
  ]) {
    const prop = photo.props.find((item) => item.name === name);
    assert.deepEqual([prop?.type, prop?.required, prop?.default], ['enum', false, fallback]);
  }
  const anatomy = (name) => photo.anatomy.find((part) => part.name === name);
  const media = anatomy('photoFrameMediaVariants');
  assert.deepEqual(Object.keys(media.variants.variant).sort(), ['accented', 'default', 'framed']);
  const utility = 'after:[box-shadow:var(--shadow-pulso-glow,none)]';
  assert.ok(media.variants.variant.accented.some((id) => artifact.anatomyUtilities[id].className === utility));
  assert.ok(
    photo.variants.every((recipe) => recipe.name === media.name || !recipe.classes.join(' ').includes(utility))
  );
  const caption = anatomy('photoFrameCaptionVariants');
  assert.deepEqual(Object.keys(caption.variants.placement), ['below', 'overlay']);
  const captionClasses = photo.variants.find((recipe) => recipe.name === caption.name).classes;
  assert.match(captionClasses.join(' '), /margin-block-start/);
  assert.ok(artifact.propNaming.find(({ id }) => id === 'image-caption-placement')?.components.includes('PhotoFrame'));
});

test('Footer publishes wrap and register, the register recipe axis and the wrapper recipe (#561, #565)', () => {
  const artifact = read('packages/system/design-system.json');
  const footer = artifact.components.find(({ name }) => name === 'Footer');
  assert.ok(footer);
  assert.deepEqual(
    footer.props.map(({ name }) => name),
    ['children', 'register', 'wrap']
  );
  const wrap = footer.props.find(({ name }) => name === 'wrap');
  const register = footer.props.find(({ name }) => name === 'register');
  assert.deepEqual([wrap.type, wrap.required, wrap.default], ['boolean', false, 'false']);
  assert.deepEqual([register.type, register.required, register.default], ['enum', false, 'none']);
  assert.match(wrap.description, /centered content wrapper/);
  assert.match(register.description, /Grafito reading wash/);
  // The builder reads string literals inside the cva calls, so the register axis and the wrapper stay inline literals.
  const root = footer.variants.find(({ name }) => name === 'footerVariants');
  assert.ok(root, 'Footer must publish footerVariants');
  const published = root.classes.join(' ').split(/\s+/).filter(Boolean);
  for (const utility of [
    'text-fg-default',
    'bg-surface-0/50',
    'bg-none',
    '[@media(prefers-reduced-transparency:reduce)]:bg-surface-0'
  ]) {
    assert.ok(published.includes(utility), `footerVariants must list ${utility}`);
  }
  const wrapper = footer.variants.find(({ name }) => name === 'footerWrapVariants');
  assert.ok(wrapper, 'Footer must publish footerWrapVariants');
  assert.deepEqual(wrapper.classes.join(' ').split(/\s+/).filter(Boolean), [
    'eg-footer__wrap',
    'box-border',
    'w-full',
    'max-w-[var(--content-max)]',
    'mx-auto',
    'px-[var(--gutter)]'
  ]);
  const axis = footer.anatomy.find(({ name }) => name === 'footerVariants');
  assert.deepEqual(Object.keys(axis.variants.register).sort(), ['grafito', 'none']);
  assert.ok(footer.anatomy.some(({ name }) => name === 'footerWrapVariants'));
  // Both section conventions are widened to the site footer and keep SectionShell.
  for (const id of ['section-register', 'section-content-wrap']) {
    const convention = artifact.propNaming.find((item) => item.id === id);
    assert.ok(convention, id);
    assert.deepEqual(convention.components, ['Footer', 'SectionShell'], id);
  }
});

test('SectionNav keeps its ten props and publishes app and Pulso recipes (#563, #615)', () => {
  const artifact = read('packages/system/design-system.json');
  const nav = artifact.components.find(({ name }) => name === 'SectionNav');
  assert.ok(nav);
  assert.deepEqual(
    nav.props.map(({ name }) => name),
    [
      'activeId',
      'defaultOpen',
      'disclosureLabel',
      'items',
      'label',
      'nextLabel',
      'onNavigate',
      'onOpenChange',
      'open',
      'value'
    ]
  );
  assert.match(nav.props.find(({ name }) => name === 'items').description, /zero-padded/);
  assert.match(nav.props.find(({ name }) => name === 'disclosureLabel').description, /Pulso.*padded number/s);
  assert.match(nav.props.find(({ name }) => name === 'nextLabel').description, /wraps to the first item/);
  const classes = (recipeName) => {
    const recipe = nav.variants.find(({ name }) => name === recipeName);
    assert.ok(recipe, `SectionNav must publish ${recipeName}`);
    return recipe.classes.join(' ').split(/\s+/).filter(Boolean);
  };
  assert.deepEqual(classes('sectionNavNumberVariants'), [
    'font-display',
    'text-meta',
    'tabular-nums',
    'text-fg-brand-raised'
  ]);
  assert.deepEqual(classes('sectionNavLabelVariants'), ['font-display', 'text-meta', 'uppercase']);
  // The trigger keeps its reset baseline next to the new part recipes.
  const trigger = classes('sectionNavTriggerVariants');
  for (const utility of ['font-sans', 'text-body-default']) {
    assert.ok(trigger.includes(utility), `sectionNavTriggerVariants must still list ${utility}`);
  }
  for (const name of ['sectionNavNumberVariants', 'sectionNavLabelVariants']) {
    assert.ok(
      nav.anatomy.some((entry) => entry.name === name),
      `SectionNav anatomy must include ${name}`
    );
  }
  const scope = '[:root[data-eg-register=pulso]_&]:';
  // Compact classes composed through the shared literal spread are covered by the emitted CSS tests.
  const pulso = artifact.tokenScopes.find(({ selector }) => selector === PULSO_SELECTOR);
  for (const [part, size, value] of [
    ['Number', 'number', '18px'],
    ['Label', 'name', '19px']
  ]) {
    const role = `--text-pulso-dock-${size}`;
    assert.ok(classes(`sectionNavDock${part}Variants`).includes(`${scope}text-[length:var(${role})]`));
    assert.equal(pulso.overrides.find(({ name }) => name === role)?.value, value);
    assert.ok(!artifact.tokens.some(({ name }) => name === role));
  }
  // #698 S6: the zone number is no longer visually hidden under Pulso, so its Pulso-only recipe is gone, and the row
  // recipe carries the reference finish and the owner-approved fine-pointer minimum (L4).
  assert.equal(
    nav.variants.some(({ name }) => name === 'sectionNavRowNumberVariants'),
    false
  );
  const row = classes('sectionNavLinkVariants');
  for (const utility of [
    'box-border',
    'rounded-md',
    'px-3',
    'py-2',
    'text-fg-secondary',
    'pointer-fine:min-h-(--size-pulso-dock-row-min)'
  ]) {
    assert.ok(row.includes(scope + utility), `sectionNavLinkVariants must list ${scope}${utility}`);
  }
  assert.ok(row.includes('min-h-14'));
  assert.ok(
    classes('sectionNavPillVariants').includes('[:root[data-eg-register=pulso]_.eg-section-nav_&]:border-alpha-red-22')
  );
  assert.ok(
    classes('sectionNavPanelVariants').includes('[:root[data-eg-register=pulso]_&.eg-popover]:border-alpha-red-22')
  );
  assert.ok(classes('sectionNavArrowVariants').includes(scope + 'rotate-180'));
});

test('Prose publishes its three own props, the static descendant recipe, the measure token and the reused conventions (#569)', () => {
  const artifact = read('packages/system/design-system.json');
  const prose = artifact.components.find(({ name }) => name === 'Prose');
  assert.ok(prose, 'the artifact lists Prose');
  assert.equal(prose.package, '@egdev/ui');
  assert.equal(prose.source, 'packages/ui/src/primitives/prose/types.ts');
  assert.deepEqual(
    prose.props.map(({ name }) => name),
    ['children', 'size', 'tone']
  );
  const [children, size, tone] = ['children', 'size', 'tone'].map((name) =>
    prose.props.find((prop) => prop.name === name)
  );
  assert.deepEqual([children.type, children.required, children.default], ['ReactNode', true, null]);
  assert.deepEqual([size.type, size.required, size.default], ['enum', false, 'md']);
  assert.deepEqual([tone.type, tone.required, tone.default], ['enum', false, 'canvas']);
  assert.match(size.description, /Root body step and unit of the ch measure/);
  assert.match(tone.description, /brand colour of inline code/);
  // Links are written as bare anchors, which Prose styles at the body size, and never as `Link` (#580).
  assert.match(children.description, /Write links as bare `a` elements[\s\S]+do not render `Link` inside it/);
  // No landmark role, accessible name, HTML string, ref or asChild: the root is a generic div over React children.
  for (const name of ['role', 'aria-label', 'aria-labelledby', 'dangerouslySetInnerHTML', 'ref', 'asChild']) {
    assert.ok(!prose.props.some((prop) => prop.name === name), `Prose must not publish ${name}`);
  }
  // One private descendant recipe, built from static string literals with the measure and representative selectors.
  assert.deepEqual(
    prose.variants.map(({ name }) => name),
    ['proseVariants']
  );
  const published = new Set(prose.variants[0].classes.join(' ').split(/\s+/).filter(Boolean));
  for (const utility of [
    'eg-prose',
    'max-w-prose',
    'min-w-0',
    'text-body-large',
    'text-body-default',
    '[&>:first-child]:mt-0',
    '[&_h2]:text-heading-section',
    '[&_a]:text-link-default',
    '[&_a:focus-visible]:[box-shadow:var(--shadow-focus)]',
    '[&_pre]:shadow-[var(--shadow-well)]',
    '[&_th]:bg-surface-2',
    '[&_code:not(pre_code)]:text-fg-brand-default',
    '[&_code:not(pre_code)]:text-fg-brand-raised'
  ]) {
    assert.ok(published.has(utility), `The Prose recipe lists ${utility}`);
  }
  // The component is passive and self-contained: no parts, composition, Surface use or class-name allowance.
  assert.deepEqual(prose.parts, []);
  assert.deepEqual(prose.composedOf, []);
  assert.deepEqual(prose.surfaceUsage, []);
  assert.equal(Object.hasOwn(prose, 'classNameAllows'), false);
  // Token-backed utilities resolve to their tokens, including the owner-confirmed reading measure.
  // The builder indexes typography, radius, shadow and padding utilities; named container utilities such as
  // max-w-prose (like max-w-quote-pull) and colour utilities are listed in the recipe but not indexed.
  const indexed = prose.anatomy[0].base.map((index) => artifact.anatomyUtilities[index]);
  for (const [className, tokens] of [
    ['[&_h2]:text-heading-section', ['--text-heading-section']],
    ['[&_pre]:shadow-[var(--shadow-well)]', ['--shadow-well']],
    ['[&_a:focus-visible]:[box-shadow:var(--shadow-focus)]', ['--shadow-focus']]
  ]) {
    assert.deepEqual(indexed.find((utility) => utility.className === className)?.tokens, tokens, className);
  }
  // The only unresolved flags are the six keyword utilities that are not tokens (text-wrap and text-align), the same
  // heuristic that already flags Table's text-start; no token-backed utility is unresolved.
  assert.deepEqual(
    indexed
      .filter(({ unresolved }) => unresolved)
      .map(({ className }) => className)
      .sort(),
    [
      '[&_h2]:text-balance',
      '[&_h3]:text-balance',
      '[&_h4]:text-balance',
      '[&_td]:text-start',
      '[&_th]:text-start',
      'text-pretty'
    ]
  );
  assert.deepEqual(
    artifact.tokens.find(({ name }) => name === '--container-prose'),
    {
      name: '--container-prose',
      value: '65ch',
      group: 'theme'
    }
  );
  // The two reused conventions keep their approved status and list Prose beside the other components.
  for (const id of ['preset-dimensions', 'surface-material-tone']) {
    const convention = artifact.propNaming.find((item) => item.id === id);
    assert.equal(convention.status, 'approved', id);
    assert.ok(convention.components.includes('Prose'), id);
  }
  assert.deepEqual(
    artifact.catalog.find(({ name }) => name === 'Prose'),
    {
      name: 'Prose',
      level: 'primitive',
      package: '@egdev/ui',
      radix: '—',
      composes: [],
      action: 'nuevo',
      available: true,
      surface: 'web'
    }
  );
});

test('classNameAllows publishes sorted unique CSS properties on roots and their own or shared parts', () => {
  const result = artifactWithTags([
    {
      ...buttonFixture,
      tags: [
        '@classNameAllows z-index width max-width width inline-size inset-inline-start grid-template-columns scroll-margin-top'
      ]
    },
    {
      path: 'packages/ui/src/molecules/collapsible/types.ts',
      alias: 'CollapsibleHeaderProps',
      tags: ['@classNameAllows min-width']
    },
    {
      path: 'packages/ui/src/molecules/list-item/types.ts',
      alias: 'ListItemPartProps',
      tags: ['@classNameAllows grid-template-columns']
    }
  ]);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, '');
  const { components } = JSON.parse(result.stdout);
  const component = (name) => components.find((item) => item.name === name);
  assert.deepEqual(component('Button').classNameAllows, [
    'grid-template-columns',
    'inline-size',
    'inset-inline-start',
    'max-width',
    'scroll-margin-top',
    'width',
    'z-index'
  ]);
  assert.deepEqual(component('CollapsibleHeader').classNameAllows, ['min-width']);
  for (const name of [
    'ListItemActions',
    'ListItemBody',
    'ListItemContent',
    'ListItemFooter',
    'ListItemLeading',
    'ListItemMedia',
    'ListItemMeta',
    'ListItemTrailing'
  ]) {
    assert.deepEqual(component(name).classNameAllows, ['grid-template-columns'], name);
  }
  assert.ok(!Object.hasOwn(component('ListItemTitle'), 'classNameAllows'));
  for (const item of components) {
    assert.ok(!JSON.stringify(item.props).includes('@classNameAllows'), item.name);
    assert.ok(!JSON.stringify(item.parts).includes('@classNameAllows'), item.name);
  }
});

test('classNameAllows is omitted when a props type has no tag', () => {
  const result = artifactWithTags([{ ...buttonFixture, tags: [] }]);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, '');
  assert.ok(
    !Object.hasOwn(
      JSON.parse(result.stdout).components.find(({ name }) => name === 'Button'),
      'classNameAllows'
    )
  );
});

for (const [label, tags, diagnostic] of [
  [
    'unknown property',
    ['@classNameAllows width definitely-not-a-property'],
    /Unknown CSS property.*definitely-not-a-property/
  ],
  ['non-lowercase property', ['@classNameAllows Width'], /Unknown CSS property.*Width/],
  ['empty tag', ['@classNameAllows'], /Empty @classNameAllows/],
  ['duplicate tags', ['@classNameAllows width', '@classNameAllows max-width'], /Duplicate @classNameAllows/]
]) {
  test(`classNameAllows rejects ${label} without writing`, () => {
    const result = artifactWithTags([{ ...buttonFixture, tags }]);
    assert.equal(result.status, 1);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, diagnostic);
    assert.match(result.stderr, /ButtonProps/);
  });
}

test('classNameAllows publishes the complete SelectTile width and column contract', () => {
  const { components } = read('packages/system/design-system.json');
  assert.deepEqual(components.find(({ name }) => name === 'SelectTile').classNameAllows, [
    'grid-template-columns',
    'inline-size',
    'max-inline-size',
    'max-width',
    'min-inline-size',
    'min-width',
    'width'
  ]);
});

test('classNameAllows preserves the reviewed component and part inventory', () => {
  const { components } = read('packages/system/design-system.json');
  const widths = ['inline-size', 'max-inline-size', 'max-width', 'min-inline-size', 'min-width', 'width'];
  const widthComponents = [
    'ArticleFeature',
    'ArticleFeatureCover',
    'AttachmentField',
    'Button',
    'Carousel',
    'ChipGroup',
    'Collapsible',
    'CollapsibleHeader',
    'ColorSwatchGroup',
    'CommandPalette',
    'CommunityCard',
    'CommunityCardAction',
    'CommunityCardMark',
    'DetailHeader',
    'Dropzone',
    'EmptyState',
    'Field',
    'Heading',
    'ListItem',
    'ListItemActions',
    'ListItemBody',
    'ListItemContent',
    'ListItemFooter',
    'ListItemLeading',
    'ListItemMedia',
    'ListItemMeta',
    'ListItemTrailing',
    'LiveBandField',
    'MeterRow',
    'NavList',
    'NotesBoard',
    'Notice',
    'NowCard',
    'NowCardBody',
    'NowCardDetail',
    'NowCardFooter',
    'NowStrip',
    'PageHeader',
    'ProgressBar',
    'ProjectCard',
    'ProjectCardCode',
    'ProjectCardFooter',
    'ProjectCardTags',
    'SearchTrigger',
    'SectionHeader',
    'SocialLinks',
    'Tabs',
    'TerminalCard',
    'Text',
    'Timeline',
    'TipCard'
  ];
  const expected = new Map(widthComponents.map((name) => [name, widths]));
  expected.set('SelectTile', ['grid-template-columns', ...widths]);
  expected.set('TopBar', ['z-index']);
  const tagged = components.filter((item) => Object.hasOwn(item, 'classNameAllows'));
  assert.deepEqual(
    tagged.map(({ name }) => name),
    [...expected.keys()].sort()
  );
  for (const { name, classNameAllows } of tagged) {
    assert.deepEqual(classNameAllows, expected.get(name), name);
  }
  for (const name of ['ListItemTitle', 'Menu', 'PopoverContent', 'Tooltip', 'Icon']) {
    assert.ok(
      !Object.hasOwn(
        components.find((item) => item.name === name),
        'classNameAllows'
      ),
      name
    );
  }
  assert.ok(!expected.get('ProgressBar').includes('position'));
});

test('Logo assets preserve both source variants and token-backed SVGs', () => {
  const artifact = read('packages/system/design-system.json');
  assert.deepEqual(
    artifact.assets.map(({ variant }) => variant),
    ['mark', 'wordmark']
  );
  for (const asset of artifact.assets) {
    assert.equal(asset.component, 'Logo');
    assert.ok(asset.sources.includes('packages/ui/src/atoms/logo/logo-artwork.ts'));
    const svg = gunzipSync(Buffer.from(asset.svgGzipBase64, 'base64')).toString('utf8');
    assert.match(svg, /^<svg\b/);
    assert.match(svg, /role="img" aria-label="egdev"/);
    assert.match(svg, /fill="var\(--logo-red\)"/);
    assert.ok(asset.tokens.includes('--logo-red-shade'));
    for (const token of asset.tokens) {
      assert.ok(artifact.tokens.some(({ name }) => name === token));
    }
  }
  assert.ok(artifact.assets.find(({ variant }) => variant === 'wordmark').tokens.includes('--color-primitive-white'));
});

test('--check detects Logo artwork drift without writing', () => {
  const before = readFileSync('packages/system/design-system.json', 'utf8');
  const result = spawnSync(
    process.execPath,
    ['--import', './scripts/fixtures/design-system-artifact/logo-drift.mjs', 'scripts/build-artifact.mjs', '--check'],
    { encoding: 'utf8', timeout: 120_000 }
  );
  assert.equal(result.status, 1, result.stderr);
  assert.equal(result.stdout, '');
  assert.equal(result.stderr, 'design-system.json is stale; run pnpm artifact --write\n');
  assert.equal(readFileSync('packages/system/design-system.json', 'utf8'), before);
});

test('composition recipes reference only exported components and reject drift', () => {
  const artifact = read('packages/system/design-system.json');
  const recipes = read('packages/system/src/composition-recipes.json');
  assert.deepEqual(artifact.compositionRecipes, recipes);
  const names = new Set(artifact.components.filter((item) => item.package === '@egdev/ui').map((item) => item.name));
  for (const recipe of recipes) {
    for (const name of recipe.components) {
      assert.ok(names.has(name), name);
    }
  }
  const result = spawnSync(
    process.execPath,
    ['--import', './scripts/fixtures/design-system-artifact/recipe-drift.mjs', 'scripts/build-artifact.mjs', '--check'],
    { encoding: 'utf8', timeout: 120_000 }
  );
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Non-exported component: MissingRecipeComponent/);
});

test('artifact identifies the design system and its package version set', () => {
  const artifact = read('packages/system/design-system.json');
  assert.equal(artifact.name, 'egdev-design-system');
  assert.equal(artifact.schemaVersion, '1.0.0');
  assert.equal(artifact.components.length, 194);
  assert.equal(artifact.catalog.length, 119);
  // #776 adds the proposed table-cell alignment convention only.
  assert.equal(artifact.propNaming.length, 220);
  assert.deepEqual(
    artifact.packages,
    ['tokens', 'ui'].map((name) => {
      const manifest = read(`packages/${name}/package.json`);
      return { name: manifest.name, version: manifest.version };
    })
  );
});

test('artifact includes public component exports and their own props', () => {
  const artifact = read('packages/system/design-system.json');
  const gauge = artifact.components.find(({ name }) => name === 'Gauge');
  assert.ok(gauge, 'Gauge is a public export');
  assert.ok(
    gauge.props.some(({ name }) => name === 'value'),
    'Gauge documents its own value prop'
  );
});

test('Flag publishes the decorative atom and its required country code (#740)', () => {
  const { components, catalog, propNaming } = read('packages/system/design-system.json');
  const flag = components.find(({ name }) => name === 'Flag');
  assert.equal(flag.package, '@egdev/ui');
  assert.equal(flag.props.length, 1);
  assert.deepEqual(flag.props[0], {
    name: 'code',
    type: 'enum',
    required: true,
    default: null,
    description: 'Lowercase country code: Spain (es) or the United Kingdom (gb).',
    deprecated: false,
    values: ['es', 'gb']
  });
  assert.deepEqual(
    catalog.find(({ name }) => name === 'Flag'),
    {
      name: 'Flag',
      level: 'atom',
      package: '@egdev/ui',
      radix: '—',
      composes: [],
      action: 'nuevo',
      available: true,
      surface: 'common'
    }
  );
  const code = propNaming.find(({ id }) => id === 'flag-country-code');
  assert.equal(code.name, 'code');
  assert.equal(code.status, 'proposed');
  assert.deepEqual(code.components, ['Flag']);
});

test('Pressable publishes only its supported radius values and shares the approved naming conventions (#741)', () => {
  const artifact = read('packages/system/design-system.json');
  const pressable = artifact.components.find(({ name }) => name === 'Pressable');
  assert.equal(pressable.package, '@egdev/ui');
  assert.equal(pressable.source, 'packages/ui/src/primitives/pressable/types.ts');
  assert.deepEqual(
    pressable.composedOf.map(({ name }) => name),
    ['Slot']
  );
  assert.deepEqual(
    pressable.props.map(({ name, required, default: defaultValue }) => [name, required, defaultValue]),
    [
      ['asChild', false, 'false'],
      ['children', false, null],
      ['label', true, null],
      ['radius', false, 'md']
    ]
  );
  assert.deepEqual(propValues(artifact, 'Pressable', 'radius'), ['full', 'md']);
  const [recipe] = pressable.anatomy;
  assert.deepEqual(Object.keys(recipe.variants), ['radius']);
  assert.deepEqual(Object.keys(recipe.variants.radius).sort(), ['full', 'md']);
  assert.deepEqual(
    artifact.catalog.find(({ name }) => name === 'Pressable'),
    {
      name: 'Pressable',
      level: 'primitive',
      package: '@egdev/ui',
      radix: 'native button / Slot',
      composes: [],
      action: 'nuevo',
      available: true,
      surface: 'common'
    }
  );
  assert.deepEqual(
    artifact.propNaming
      .filter(({ components }) => components.includes('Pressable'))
      .map(({ id, name, status }) => [id, name, status]),
    [
      ['accessible-name', 'label', 'approved'],
      ['corner-radius', 'radius', 'approved'],
      ['slot-composition', 'asChild', 'approved']
    ]
  );
});

test('compound parts expose source descriptions and child constraints', () => {
  const components = read('packages/system/design-system.json').components;
  const part = (parent, name) =>
    components.find((item) => item.name === parent).parts.find((item) => item.name === name);
  const topBar = components.find((item) => item.name === 'TopBar');
  assert.deepEqual(
    topBar.parts.map(({ name }) => name),
    ['TopBarBrand', 'TopBarEnd', 'TopBarMobileTrigger', 'TopBarSearchCompact', 'TopBarSearchFull', 'TopBarUserMenu']
  );
  assert.match(
    topBar.props.find(({ name }) => name === 'children').description,
    /direct TopBar parts.*one brand is required/i
  );
  assert.match(part('TopBar', 'TopBarUserMenu').description, /account control/i);
  assert.match(part('TopBar', 'TopBarUserMenu').children, /controls retain their own semantics/i);
  assert.match(part('TopBar', 'TopBarEnd').description, /trailing content.*both layouts/i);
  assert.match(part('TopBar', 'TopBarEnd').children, /arbitrary nodes/i);
  for (const [name, value] of [
    ['initialBackground', 'transparent'],
    ['contentWidth', 'content']
  ]) {
    const prop = topBar.props.find((item) => item.name === name);
    assert.ok(prop, name);
    assert.equal(prop.required, false);
    assert.equal(prop.default, value);
  }
  assert.match(part('ListItem', 'ListItemActions').description, /independent trailing controls/i);
  assert.match(part('TerminalCard', 'TerminalCardBar').children, /plain text/i);
});

test('TopBar records opt-in navigation and the reused Dialog and IconButton composition', () => {
  const artifact = read('packages/system/design-system.json');
  const topBar = artifact.components.find(({ name }) => name === 'TopBar');
  const mobile = topBar.props.find(({ name }) => name === 'mobileNavigation');
  assert.equal(mobile.required, false);
  assert.equal(mobile.default, null);
  assert.match(mobile.type, /TopBarMobileNavigation/);
  assert.match(mobile.description, /900px or less/);
  assert.match(topBar.parts.find(({ name }) => name === 'TopBarEnd').description, /compact sheet/);
  assert.deepEqual(
    topBar.composedOf.map(({ name }) => name),
    ['Dialog', 'DialogContent', 'DialogTrigger', 'Icon', 'IconButton']
  );
  assert.ok(topBar.composedOf.every(({ source }) => source.endsWith('/TopBar.tsx')));
  assert.equal(artifact.catalog.find(({ name }) => name === 'TopBar').level, 'organism');
  assert.equal(artifact.catalog.find(({ name }) => name === 'MobileMenu').level, 'recipe');
});

test('Switch projects its optional size, static geometry and approved naming conventions (#669)', () => {
  const { components, propNaming } = read('packages/system/design-system.json');
  const { props, variants } = components.find(({ name }) => name === 'Switch');
  const size = props.find(({ name }) => name === 'size');
  assert.ok(size && !size.required);
  assert.deepEqual([size.type, size.default], ['enum', 'md']);
  const classes = (recipe) => variants.find(({ name }) => name === recipe).classes;
  const track = classes('switchVariants');
  assert.match(track[0], /\bbg-control-well\b/);
  assert.deepEqual(track.slice(-3), ['w-7 h-4', 'w-9 h-5', 'w-11 h-6']);
  assert.deepEqual(classes('switchThumbVariants').slice(-3), [
    'size-2.5 data-[state=checked]:translate-x-3 rtl:data-[state=checked]:-translate-x-3',
    'size-3.5 data-[state=checked]:translate-x-4 rtl:data-[state=checked]:-translate-x-4',
    'size-4.5 data-[state=checked]:translate-x-5 rtl:data-[state=checked]:-translate-x-5'
  ]);
  for (const id of ['preset-dimensions', 'checked-change']) {
    const convention = propNaming.find((entry) => entry.id === id);
    assert.equal(convention.status, 'approved');
    assert.ok(convention.components.includes('Switch'));
  }
});

test('LanguageSwitcher records the composed locale pair and the additive NavList metadata', () => {
  const { components, catalog, types } = read('packages/system/design-system.json');
  const switcher = components.find(({ name }) => name === 'LanguageSwitcher');
  assert.equal(switcher.package, '@egdev/ui');
  assert.deepEqual(
    switcher.composedOf.map(({ name }) => name),
    ['Chip', 'Cluster', 'Icon', 'Surface']
  );
  assert.deepEqual(
    switcher.props.map(({ name, required, default: value }) => [name, required, value]),
    [
      ['hideLabel', false, 'false'],
      ['items', true, null],
      ['label', true, null]
    ]
  );
  assert.equal(switcher.props.find(({ name }) => name === 'hideLabel').type, 'boolean');
  assert.match(switcher.props.find(({ name }) => name === 'items').type, /LanguageSwitcherItem/);
  assert.equal(types.find(({ name }) => name === 'LanguageSwitcherItem').owner, 'LanguageSwitcher');
  assert.equal(catalog.find(({ name }) => name === 'LanguageSwitcher').level, 'molecule');
  const navList = components.find(({ name }) => name === 'NavList');
  assert.match(navList.props.find(({ name }) => name === 'items').description, /lang and hrefLang with no defaults/);
});

test('NavList documents mixed native rows without changing the root schema (#605)', () => {
  const artifact = read('packages/system/design-system.json');
  const nav = artifact.components.find(({ name }) => name === 'NavList');
  assert.deepEqual(
    nav.props.map(({ name, required, default: value }) => [name, required, value]),
    [
      ['items', true, null],
      ['label', true, null],
      ['onNavigate', false, null]
    ]
  );
  const items = nav.props.find(({ name }) => name === 'items');
  assert.match(
    items.description,
    /destination links, in-view action buttons and one-level groups that can contain both/
  );
  assert.match(items.description, /lang and hrefLang with no defaults/);
  assert.match(
    items.description,
    /A collapsed Sidebar supplies compact presentation: icon rows with a tooltip and readable metadata/
  );
  assert.match(nav.props.find(({ name }) => name === 'onNavigate').type, /NavListLink.*MouseEvent<HTMLAnchorElement/);
  const classes = (recipe) =>
    nav.anatomy.find(({ name }) => name === recipe).base.map((id) => artifact.anatomyUtilities[id].className);
  assert.deepEqual(classes('navListActionVariants'), ['text-start', 'font-[family-name:inherit]']);
  // The token anatomy omits the native reset; compiled CSS checks cover its actual declarations.
  assert.deepEqual(classes('navListActionRestVariants'), []);
  assert.ok(classes('navListLinkVariants').includes('text-nav-row'));
  assert.ok(classes('navListMarkerVariants').includes('rounded-md'));
  assert.deepEqual(namingCore(artifact.propNaming.find(({ id }) => id === 'entry-action-select')), {
    id: 'entry-action-select',
    name: 'onSelect',
    status: 'approved',
    components: ['Menu', 'NavListAction']
  });
  const catalog = read('docs/catalog.json').find(({ nombre }) => nombre === 'NavList');
  assert.equal(catalog.nivel, 'molecule');
  assert.match(catalog.notas, /top level and in both group kinds.*aria-current="true".*aria-current="page"/);
  assert.ok(catalog.notas.includes('[v0.5 (#676)](components/nav-list/v0.5/spec.md)'));
});

test('artifact publishes the Quorb prop contracts and records ModuleRail retirement', () => {
  const { components, catalog, propNaming } = read('packages/system/design-system.json');
  const props = (component) => components.find(({ name }) => name === component).props;
  const rows = (component) => props(component).map(({ name, required, default: value }) => [name, required, value]);
  assert.deepEqual(rows('Sidebar'), [
    ['children', true, null],
    ['collapsed', false, null],
    ['defaultCollapsed', false, 'false'],
    ['footer', false, null],
    ['messages', false, null],
    ['onCollapsedChange', false, null],
    ['product', false, null]
  ]);
  assert.deepEqual(rows('ColorSwatchGroup'), [
    ['customLabel', false, null],
    ['hideValue', false, 'false'],
    ['label', true, null],
    ['onValueChange', true, null],
    ['options', true, null],
    ['size', false, 'md'],
    ['value', true, null]
  ]);
  assert.deepEqual(rows('GaugeGroup'), [
    ['center', false, null],
    ['decorative', false, 'false'],
    ['density', false, 'default'],
    ['hideList', false, 'false'],
    ['items', true, null],
    ['label', true, null],
    ['size', false, 'md']
  ]);
  assert.deepEqual(rows('Field'), [
    ['aside', false, null],
    ['children', true, null],
    ['counter', false, null],
    ['error', false, null],
    ['hideLabel', false, 'false'],
    ['hint', false, null],
    ['hintTone', false, 'description'],
    ['label', true, null],
    ['layout', false, 'stacked'],
    ['readout', false, null]
  ]);
  assert.deepEqual(rows('FieldMessage'), [
    ['children', true, null],
    ['icon', false, null],
    ['tone', false, 'description']
  ]);
  for (const [component, prop, type] of [
    ['Sidebar', 'messages', 'SidebarMessages'],
    ['Sidebar', 'onCollapsedChange', '((collapsed: boolean) => void)'],
    ['ColorSwatchGroup', 'hideValue', 'boolean'],
    ['ColorSwatchGroup', 'size', 'enum'],
    ['GaugeGroup', 'size', 'number | GaugeGroupSize'],
    ['GaugeGroup', 'hideList', 'boolean'],
    ['GaugeGroup', 'decorative', 'boolean'],
    ['GaugeGroup', 'density', 'enum'],
    ['Field', 'aside', 'ReactNode'],
    ['Field', 'hint', 'string'],
    ['Field', 'error', 'string'],
    ['FieldMessage', 'children', 'ReactNode']
  ]) {
    assert.equal(props(component).find(({ name }) => name === prop).type, type);
  }
  for (const [id, name, component, status] of [
    ['collapsed-state', 'collapsed', 'Sidebar', 'approved'],
    ['initial-uncontrolled-collapsed', 'defaultCollapsed', 'Sidebar', 'approved'],
    ['collapsed-change', 'onCollapsedChange', 'Sidebar', 'approved'],
    ['visually-hidden-list', 'hideList', 'GaugeGroup', 'approved'],
    ['visually-hidden-value', 'hideValue', 'ColorSwatchGroup', 'proposed'],
    ['ring-density', 'density', 'GaugeGroup', 'proposed'],
    ['field-aside', 'aside', 'Field', 'approved'],
    ['field-message-content', 'children', 'FieldMessage', 'proposed']
  ]) {
    assert.deepEqual(namingCore(propNaming.find((entry) => entry.id === id)), {
      id,
      name,
      status,
      components: [component]
    });
  }
  assert.deepEqual(namingCore(propNaming.find(({ id }) => id === 'decorative-separation')), {
    id: 'decorative-separation',
    name: 'decorative',
    status: 'approved',
    components: ['Divider', 'GaugeGroup']
  });
  assert.ok(propNaming.find(({ id }) => id === 'localized-messages').components.includes('Sidebar'));
  assert.ok(propNaming.find(({ id }) => id === 'preset-dimensions').components.includes('ColorSwatchGroup'));
  assert.equal(catalog.find(({ name }) => name === 'ModuleRail').available, false);
  assert.equal(
    components.some(({ name }) => name === 'ModuleRail' || name === 'moduleRailVariants'),
    false
  );
  assert.equal(
    propNaming.some(({ components }) => components.includes('ModuleRail')),
    false
  );
  assert.deepEqual(namingCore(propNaming.find(({ id }) => id === 'end-items')), {
    id: 'end-items',
    name: 'endItems',
    status: 'approved',
    components: []
  });
  assert.deepEqual(catalog.find(({ name }) => name === 'AppShell').composes, ['Sidebar', 'TabBar']);
  const docs = read('docs/catalog.json');
  for (const [name, path] of [
    ['Sidebar', 'sidebar/v0.4/spec.md'],
    ['ColorSwatchGroup', 'color-swatch-group/v0.3/spec.md'],
    ['GaugeGroup', 'gauge-group/v0.5/spec.md'],
    ['Pressable', 'pressable/v0.2/spec.md'],
    ['ProgressBar', 'progress-bar/v0.4/spec.md'],
    ['Field', 'field/v0.7/spec.md'],
    ['Field', 'field/v0.8/spec.md'],
    ['FieldMessage', 'field-message/v0.3/spec.md']
  ]) {
    assert.ok(docs.find(({ nombre }) => nombre === name).notas.includes(`](components/${path})`), path);
  }
  const retirement = docs.find(({ nombre }) => nombre === 'ModuleRail').notas;
  assert.match(retirement, /^Retired from @egdev\/ui by owner decision .*2026-12-04/);
  for (const path of ['module-rail/RETIRED.md', 'sidebar/v0.4/spec.md', 'nav-list/v0.5/spec.md']) {
    assert.ok(retirement.includes(`](components/${path})`), path);
  }
});

test('ShortcutRecorder publishes its own prop contract, composition and naming usages (#686, #776)', () => {
  const { components, catalog, propNaming } = read('packages/system/design-system.json');
  const recorder = components.find(({ name }) => name === 'ShortcutRecorder');
  assert.ok(recorder, 'ShortcutRecorder must be in the public artifact');
  assert.equal(recorder.package, '@egdev/ui');
  assert.equal(recorder.source, 'packages/ui/src/molecules/shortcut-recorder/types.ts');
  assert.deepEqual(
    recorder.props.map(({ name, type, required, default: value }) => [name, type, required, value]),
    [
      ['defaultValue', 'ShortcutRecorderValue | null', false, 'null'],
      ['error', 'string', false, null],
      ['messages', 'Partial<ShortcutRecorderMessages>', false, null],
      ['onValueChange', '((value: ShortcutRecorderValue | null) => void)', false, null],
      ['size', 'enum', false, 'md'],
      ['value', 'ShortcutRecorderValue | null', false, null]
    ]
  );
  assert.ok(recorder.props.every(({ description }) => description.length > 0));
  assert.deepEqual(recorder.parts, []);
  const composition = 'Button, FieldMessage, Icon, IconButton, Kbd, VisuallyHidden';
  assert.deepEqual(
    recorder.composedOf,
    composition.split(', ').map((name) => ({
      name,
      source: 'packages/ui/src/molecules/shortcut-recorder/ShortcutRecorder.tsx'
    }))
  );
  assert.deepEqual(
    catalog.find(({ name }) => name === 'ShortcutRecorder'),
    {
      name: 'ShortcutRecorder',
      level: 'molecule',
      package: '@egdev/ui',
      radix: '— (native buttons)',
      composes: [composition],
      action: 'nuevo',
      available: true,
      surface: 'app'
    }
  );
  assert.deepEqual(
    propNaming
      .filter(({ components }) => components.includes('ShortcutRecorder'))
      .map(({ id, name, status }) => [id, name, status]),
    [
      ['field-error', 'error', 'approved'],
      ['initial-uncontrolled-value', 'defaultValue', 'approved'],
      ['interactive-value-change', 'onValueChange', 'approved'],
      ['localized-messages', 'messages', 'approved'],
      ['preset-dimensions', 'size', 'approved'],
      ['primary-value', 'value', 'approved']
    ]
  );
  const row = read('docs/catalog.json').find(({ nombre }) => nombre === 'ShortcutRecorder');
  assert.match(row.notas, /\]\(components\/shortcut-recorder\/v0\.1\/spec\.md\)/);
  assert.match(row.notas, /\]\(components\/shortcut-recorder\/v0\.2\/spec\.md\)/);
});

test('publishes the Table caption and alignment contract and compact Kbd and recorder sizes (#776)', () => {
  const { components, propNaming } = read('packages/system/design-system.json');
  const prop = (component, key) =>
    components.find(({ name }) => name === component).props.find(({ name }) => name === key);
  const tableAlign = prop('Table', 'verticalAlign');
  assert.deepEqual(
    [tableAlign.type, tableAlign.required, tableAlign.default, tableAlign.values],
    ['enum', false, 'top', ['center', 'top']]
  );
  assert.match(prop('Table', 'hideLabel').description, /from visual layout.*assistive technology/);
  for (const component of ['Kbd', 'ShortcutRecorder']) {
    const size = prop(component, 'size');
    assert.deepEqual([size.type, size.required, size.default, size.values], ['enum', false, 'md', ['md', 'sm']]);
    assert.ok(propNaming.find(({ id }) => id === 'preset-dimensions').components.includes(component));
  }
  assert.deepEqual(namingCore(propNaming.find(({ id }) => id === 'table-cell-vertical-alignment')), {
    id: 'table-cell-vertical-alignment',
    name: 'verticalAlign',
    status: 'approved', // owner approval 2026-12-09 (#776)
    components: ['Table']
  });
});

test('WebTemplate composition is derived from used public source imports', () => {
  const template = read('packages/system/design-system.json').components.find(({ name }) => name === 'WebTemplate');
  assert.ok(template.composedOf.some(({ name, source }) => name === 'Button' && source.endsWith('/WebTemplate.tsx')));
});

test('--check detects a changed composition import without writing', () => {
  const before = readFileSync('packages/system/design-system.json', 'utf8');
  const result = spawnSync(
    process.execPath,
    [
      '--import',
      './scripts/fixtures/design-system-artifact/composition-drift.mjs',
      'scripts/build-artifact.mjs',
      '--check'
    ],
    { encoding: 'utf8', timeout: 120_000 }
  );
  assert.equal(result.status, 1, result.stderr);
  assert.equal(result.stdout, '');
  assert.equal(result.stderr, 'design-system.json is stale; run pnpm artifact --write\n');
  assert.equal(readFileSync('packages/system/design-system.json', 'utf8'), before);
});

test('typography roles resolve representative source recipes to tokens', () => {
  const roles = read('packages/system/design-system.json').typographyRoles;
  const role = (name) => roles.find((item) => item.name === name);
  assert.equal(role('Heading compact').family, '--font-display');
  assert.equal(role('Heading compact').size, '--text-heading-small');
  assert.equal(role('Heading compact').lineHeight, '--text-heading-small--line-height');
  assert.equal(role('Heading compact').weight, '--text-heading-small--font-weight');
  assert.equal(role('Heading compact').tracking, '--text-heading-small--letter-spacing');
  assert.equal(role('Heading section').family, '--font-display');
  assert.equal(role('Heading section').size, '--text-title-section');
  assert.equal(role('Heading section').lineHeight, '--text-title-section--line-height');
  assert.equal(role('Heading section').weight, '--text-title-section--font-weight');
  assert.equal(role('Heading section').tracking, '--text-title-section--letter-spacing');
  assert.equal(role('SectionHeader lede').source, 'packages/ui/src/primitives/text/types.ts');
  assert.equal(role('SectionHeader lede').family, '--font-sans');
  assert.equal(role('SectionHeader lede').size, '--text-body-muted');
  assert.equal(role('SectionHeader lede').lineHeight, '--text-body-muted--line-height');
  assert.equal(role('SectionHeader lede').weight, '--text-body-muted--font-weight');
  assert.equal(role('Hero lede').size, '--text-body-large');
  assert.equal(role('Eyebrow').family, '--font-display');
  assert.equal(role('ProjectCard code').family, '--font-mono');
});

test('Text truncation is optional, defaults false and does not widen Heading or layout permissions', () => {
  const artifact = read('packages/system/design-system.json');
  const text = artifact.components.find(({ name }) => name === 'Text');
  const heading = artifact.components.find(({ name }) => name === 'Heading');
  assert.ok(text);
  assert.ok(heading);
  const prop = text.props.find(({ name }) => name === 'truncate');
  assert.ok(prop);
  assert.equal(prop.type, 'boolean');
  assert.equal(prop.required, false);
  assert.equal(prop.default, 'false');
  assert.ok(!heading.props.some(({ name }) => name === 'truncate'));
  const widths = ['inline-size', 'max-inline-size', 'max-width', 'min-inline-size', 'min-width', 'width'];
  assert.deepEqual(text.classNameAllows, widths);
  assert.deepEqual(heading.classNameAllows, widths);
  const naming = artifact.propNaming.find(({ id }) => id === 'single-line-text-truncation');
  assert.ok(naming);
  assert.equal(naming.name, 'truncate');
  assert.equal(naming.status, 'approved');
  assert.ok(naming.components.includes('Text'));
});

test('ArticleFeature publishes the optional decorative slot, marked layout and naming only on its cover (#619)', () => {
  const artifact = read('packages/system/design-system.json');
  const card = artifact.components.find(({ name }) => name === 'ArticleFeature');
  const cover = artifact.components.find(({ name }) => name === 'ArticleFeatureCover');
  assert.ok(card && cover);
  assert.deepEqual(
    card.parts.map(({ name }) => name),
    ['ArticleFeatureCover']
  );
  assert.ok(!card.props.some(({ name }) => name === 'coverMark'));
  assert.deepEqual(
    cover.props.map(({ name }) => name),
    ['badge', 'children', 'className', 'coverMark', 'coverWord']
  );
  const prop = cover.props.find(({ name }) => name === 'coverMark');
  // The artifact expands ReactElement's default generic arguments from the installed React types.
  assert.equal(prop.type, 'ReactElement<unknown, string | JSXElementConstructor<any>> | null');
  assert.equal(prop.required, false);
  assert.equal(prop.default, null);
  assert.match(prop.description, /nonblank generative cover word/);
  assert.match(prop.description, /ignored when a media child is supplied/);
  for (const [name, classes] of [
    [
      'articleFeaturePlateVariants',
      [
        'flex h-full items-end min-w-0 overflow-hidden',
        '[:root[data-eg-register=pulso]_&]:bg-primitive-neutral-950',
        '[:root[data-eg-register=pulso]_&]:shadow-none',
        '[:root[data-eg-register=pulso]_&]:border-x-0',
        '[:root[data-eg-register=pulso]_&]:border-t-0',
        '[:root[data-eg-register=pulso]_&]:border-b-(length:--border-width)',
        '[:root[data-eg-register=pulso]_&]:border-b-alpha-red-22',
        '[@media_(not_(forced-colors:active))]:[@supports_(color:color-mix(in_srgb,currentColor,transparent))]:[:root[data-eg-register=pulso]_&]:bg-[image:radial-gradient(80%_120%_at_85%_0%,color-mix(in_srgb,var(--color-primitive-red-neon)_35%,transparent),transparent_60%),linear-gradient(160deg,var(--color-primitive-neutral-900),var(--color-primitive-neutral-950)_55%,var(--color-bg-deep)_140%)]',
        'forced-colors:[:root[data-eg-register=pulso]_&]:bg-[color:Canvas]',
        'forced-colors:[:root[data-eg-register=pulso]_&]:border-b-[color:CanvasText]',
        'gap-2 px-4'
      ]
    ],
    [
      'articleFeatureWordVariants',
      [
        'block px-4 text-title-display uppercase text-alpha-white-07 leading-none',
        'flex-1 min-w-0 overflow-hidden whitespace-nowrap px-0'
      ]
    ],
    ['articleFeatureMarkVariants', ['shrink-0']]
  ]) {
    assert.deepEqual(cover.variants.find((variant) => variant.name === name)?.classes, classes, name);
    assert.ok(
      cover.anatomy.some((part) => part.name === name),
      name
    );
  }
  const convention = artifact.propNaming.find(({ id }) => id === 'decorative-cover-mark');
  assert.equal(convention?.name, 'coverMark');
  assert.equal(convention?.status, 'approved');
  assert.deepEqual(convention?.components, ['ArticleFeatureCover']);
});

test('ProjectCard statusBadge is an optional source-derived slot with three private layout recipes', () => {
  const artifact = read('packages/system/design-system.json');
  const card = artifact.components.find(({ name }) => name === 'ProjectCard');
  assert.ok(card);
  const prop = card.props.find(({ name }) => name === 'statusBadge');
  assert.ok(prop);
  assert.equal(prop.type, 'ReactNode');
  assert.equal(prop.required, false);
  assert.equal(prop.default, null);
  assert.match(prop.description, /non-interactive status node/);
  assert.match(prop.description, /header row at the inline end/);
  assert.ok(!card.props.some(({ name }) => name === 'statusClassName'));
  for (const field of ['variants', 'anatomy']) {
    const names = card[field].map(({ name }) => name);
    for (const recipe of ['projectCardHeaderVariants', 'projectCardLeadVariants', 'projectCardBadgeVariants']) {
      assert.ok(names.includes(recipe), `${field} lists ${recipe}`);
    }
  }
  assert.deepEqual(
    card.parts.map(({ name }) => name),
    ['ProjectCardBackdrop', 'ProjectCardCode', 'ProjectCardFooter', 'ProjectCardMark', 'ProjectCardTags']
  );
  // The card never imports Badge: the consumer composes it, so no composition edge appears.
  assert.deepEqual(
    card.composedOf.map(({ name }) => name),
    ['Chip']
  );
  assert.deepEqual(card.classNameAllows, [
    'inline-size',
    'max-inline-size',
    'max-width',
    'min-inline-size',
    'min-width',
    'width'
  ]);
  const naming = artifact.propNaming.find(({ id }) => id === 'leading-status-badge');
  assert.ok(naming);
  assert.deepEqual(naming.components, ['NowCard', 'ProjectCard']);
});

test('ProjectCardFooter documents one to three supplied actions without adding a prop, recipe or export', () => {
  const artifact = read('packages/system/design-system.json');
  const card = artifact.components.find(({ name }) => name === 'ProjectCard');
  assert.ok(card);
  const footer = card.parts.find(({ name }) => name === 'ProjectCardFooter');
  assert.ok(footer);
  assert.match(footer.description, /one to three supplied Button or Link actions/);
  assert.match(footer.children, /one to three supplied Button or Link actions/);
  assert.match(footer.children, /enforced at runtime/);
  assert.doesNotMatch(`${footer.description} ${footer.children}`, /single (?:supplied )?action|exactly one Link/);
  // The footer recipe is private and not part of the artifact, and the part list and composition are unchanged.
  assert.deepEqual(
    card.parts.map(({ name }) => name),
    ['ProjectCardBackdrop', 'ProjectCardCode', 'ProjectCardFooter', 'ProjectCardMark', 'ProjectCardTags']
  );
  assert.deepEqual(
    card.composedOf.map(({ name }) => name),
    ['Chip']
  );
  for (const field of ['variants', 'anatomy']) {
    assert.ok(!card[field].some(({ name }) => name === 'projectCardFootVariants'), `${field} omits the footer recipe`);
  }
});

test('StepMeter publishes three source-derived props, two private recipes and the approved step-count convention', () => {
  const artifact = read('packages/system/design-system.json');
  const meter = artifact.components.find(({ name }) => name === 'StepMeter');
  assert.ok(meter);
  assert.equal(meter.package, '@egdev/ui');
  assert.equal(meter.source, 'packages/ui/src/atoms/step-meter/types.ts');
  assert.deepEqual(
    meter.props.map(({ name }) => name),
    ['label', 'steps', 'value']
  );
  const label = meter.props.find(({ name }) => name === 'label');
  const steps = meter.props.find(({ name }) => name === 'steps');
  const value = meter.props.find(({ name }) => name === 'value');
  assert.deepEqual([label.type, label.required, label.default], ['string', true, null]);
  assert.deepEqual([value.type, value.required, value.default], ['number', true, null]);
  assert.deepEqual([steps.type, steps.required, steps.default], ['number', false, '4']);
  assert.match(label.description, /Accessible name of the image, never rendered visibly/);
  assert.match(value.description, /floored to an integer and clamped/);
  assert.match(steps.description, /integer from 1 to 10/);
  for (const name of [
    'children',
    'role',
    'aria-label',
    'aria-labelledby',
    'aria-hidden',
    'aria-live',
    'title',
    'tabIndex'
  ]) {
    assert.ok(!meter.props.some((prop) => prop.name === name), `StepMeter must not publish ${name}`);
  }
  assert.deepEqual(
    meter.variants.map(({ name }) => name),
    ['stepMeterStepVariants', 'stepMeterVariants']
  );
  const step = new Set(
    meter.variants
      .find(({ name }) => name === 'stepMeterStepVariants')
      .classes.join(' ')
      .split(/\s+/)
  );
  for (const utility of [
    'eg-step-meter__step',
    'w-3.5',
    'h-3.75',
    '[clip-path:polygon(0_0,100%_47.6%,100%_100%,0_52.4%)]',
    'bg-alpha-red-22',
    'data-[state=filled]:bg-fg-brand-default',
    'transition-none',
    'forced-colors:forced-color-adjust-none',
    'forced-colors:data-[state=filled]:bg-[color:CanvasText]',
    'forced-colors:data-[state=empty]:bg-transparent'
  ]) {
    assert.ok(step.has(utility), `The step recipe lists ${utility}`);
  }
  // The atom imports neither Surface nor Pixel and has no parts, no stylesheet role and no className allowance.
  assert.deepEqual(meter.parts, []);
  assert.deepEqual(meter.composedOf, []);
  assert.deepEqual(meter.surfaceUsage, []);
  assert.equal(Object.hasOwn(meter, 'classNameAllows'), false);
  const naming = artifact.propNaming.find(({ id }) => id === 'step-count');
  assert.ok(naming);
  assert.equal(naming.name, 'steps');
  // The registry promoted the entry with its own scoped receipt, so the artifact publishes the approved status.
  assert.equal(naming.status, 'approved');
  assert.deepEqual(naming.components, ['StepMeter']);
  for (const id of ['accessible-name', 'primary-value']) {
    const reused = artifact.propNaming.find((item) => item.id === id);
    assert.equal(reused.status, 'approved', id);
    assert.ok(reused.components.includes('StepMeter'), id);
  }
});

test('EmptyState publishes its five own props, the static unpainted part recipes, the className allowance and the reused conventions (#573)', () => {
  const artifact = read('packages/system/design-system.json');
  const emptyState = artifact.components.find(({ name }) => name === 'EmptyState');
  assert.ok(emptyState, 'the artifact lists EmptyState');
  assert.equal(emptyState.package, '@egdev/ui');
  assert.equal(emptyState.source, 'packages/ui/src/molecules/empty-state/types.ts');
  assert.deepEqual(
    emptyState.props.map(({ name }) => name),
    ['actions', 'description', 'icon', 'level', 'title']
  );
  const prop = (name) => emptyState.props.find((item) => item.name === name);
  assert.deepEqual([prop('title').type, prop('title').required, prop('title').default], ['string', true, null]);
  assert.deepEqual([prop('level').type, prop('level').required, prop('level').default], ['enum', false, '3']);
  assert.match(prop('level').description, /never h1/);
  for (const name of ['description', 'icon', 'actions']) {
    assert.deepEqual([prop(name).required, prop(name).default], [false, null], name);
  }
  // No content, role, accessible name, ref or asChild: the root is a passive generic container.
  for (const name of [
    'children',
    'role',
    'aria-live',
    'aria-label',
    'aria-labelledby',
    'ref',
    'asChild',
    'className'
  ]) {
    assert.ok(!emptyState.props.some((item) => item.name === name), `EmptyState must not publish ${name}`);
  }
  // The root allows outer layout and width constraints only: the six sorted width properties.
  assert.deepEqual(emptyState.classNameAllows, [
    'inline-size',
    'max-inline-size',
    'max-width',
    'min-inline-size',
    'min-width',
    'width'
  ]);
  // Five private part recipes, built from static string literals: the approved inventory and nothing else.
  assert.deepEqual(
    emptyState.variants.map(({ name }) => name),
    [
      'emptyStateActionsVariants',
      'emptyStateDescriptionVariants',
      'emptyStateIconVariants',
      'emptyStateTitleVariants',
      'emptyStateVariants'
    ]
  );
  const recipes = Object.fromEntries(
    emptyState.variants.map(({ name, classes }) => [name, classes.join(' ').split(/\s+/).filter(Boolean)])
  );
  assert.deepEqual(recipes.emptyStateVariants, [
    'eg-empty-state',
    'flex',
    'min-w-0',
    'flex-col',
    'items-center',
    'gap-3',
    'px-4',
    'py-8',
    'text-center',
    'font-sans'
  ]);
  assert.deepEqual(recipes.emptyStateIconVariants, ['inline-flex', 'shrink-0', 'text-fg-muted']);
  assert.deepEqual(recipes.emptyStateTitleVariants, [
    'm-0',
    'font-sans',
    'text-heading-small',
    'text-fg-default',
    'wrap-anywhere'
  ]);
  assert.deepEqual(recipes.emptyStateDescriptionVariants, [
    'm-0',
    'max-w-[var(--bp-sm)]',
    'font-sans',
    'text-body-default',
    'text-fg-secondary',
    'wrap-anywhere'
  ]);
  assert.deepEqual(recipes.emptyStateActionsVariants, [
    'flex',
    'min-w-0',
    'max-w-full',
    'flex-wrap',
    'items-center',
    'justify-center',
    'gap-2'
  ]);
  // The block paints nothing: no background, border, shadow, ring, outline, backdrop, filter or motion utility.
  for (const [name, classes] of Object.entries(recipes)) {
    for (const utility of classes) {
      assert.doesNotMatch(
        utility,
        /^(?:bg|border|shadow|ring|outline|backdrop|filter|transition|animate|transform|rounded)\b/,
        `${name} lists the paint utility ${utility}`
      );
    }
  }
  // It composes the Icon itself; the Button or Link action is supplied and never counted as composition.
  assert.deepEqual(emptyState.composedOf, [
    { name: 'Icon', source: 'packages/ui/src/molecules/empty-state/EmptyState.tsx' }
  ]);
  assert.deepEqual(emptyState.parts, []);
  assert.deepEqual(emptyState.surfaceUsage, []);
  // The five reused conventions keep their approved status and list EmptyState beside the other components.
  for (const id of ['heading-title', 'heading-level', 'content-description', 'trailing-actions', 'leading-icon']) {
    const convention = artifact.propNaming.find((item) => item.id === id);
    assert.equal(convention.status, 'approved', id);
    assert.ok(convention.components.includes('EmptyState'), id);
  }
  assert.deepEqual(
    artifact.catalog.find(({ name }) => name === 'EmptyState'),
    {
      name: 'EmptyState',
      level: 'molecule',
      package: '@egdev/ui',
      radix: '—',
      composes: ['Icon; consumer Button/Link action'],
      action: 'nuevo',
      available: true,
      surface: 'common'
    }
  );
});

test('Countdown publishes its optional action, passive timer contract and static footer recipes (#622)', () => {
  const artifact = read('packages/system/design-system.json');
  const countdown = artifact.components.find(({ name }) => name === 'Countdown');
  assert.equal(countdown.source, 'packages/ui/src/atoms/countdown/types.ts');
  const prop = (name) => countdown.props.find((item) => item.name === name);
  assert.equal(countdown.props.length, 11);
  assert.match(prop('actions').type, /ReactElement.*\| null/);
  assert.equal(prop('actions').required, false);
  assert.equal(prop('actions').default, null);
  assert.match(prop('actions').description, /One caller-owned Button or Link/);
  assert.equal(prop('deadline').required, true);
  assert.equal(prop('deadlineText').required, true);
  assert.equal(prop('label').default, 'Next event in');
  const recipe = (name) => countdown.variants.find((item) => item.name === name)?.classes;
  assert.deepEqual(recipe('countdownDateVariants'), ['mt-3 block font-sans text-body-default']);
  assert.deepEqual(recipe('countdownFooterVariants'), ['mt-3 flex flex-wrap items-center gap-x-3 gap-y-2']);
  assert.deepEqual(recipe('countdownFooterDateVariants'), ['mt-0 ms-auto min-w-0 wrap-anywhere text-end']);
  assert.deepEqual(countdown.parts, []);
  assert.deepEqual(countdown.composedOf, []);
  assert.deepEqual(countdown.surfaceUsage, []);
  assert.equal(artifact.catalog.find(({ name }) => name === 'Countdown')?.level, 'atom');
  const entry = artifact.propNaming.find(({ id }) => id === 'trailing-actions');
  assert.equal(entry.name, 'actions');
  assert.equal(entry.status, 'approved');
  assert.ok(entry.components.includes('Countdown'));
});

test('Breadcrumb publishes its three own props, the six static part recipes, the entry type and the reused conventions (#570)', () => {
  const artifact = read('packages/system/design-system.json');
  const breadcrumb = artifact.components.find(({ name }) => name === 'Breadcrumb');
  assert.ok(breadcrumb, 'the artifact lists Breadcrumb');
  assert.equal(breadcrumb.package, '@egdev/ui');
  assert.equal(breadcrumb.source, 'packages/ui/src/molecules/breadcrumb/types.ts');
  assert.deepEqual(
    breadcrumb.props.map(({ name }) => name),
    ['items', 'label', 'onNavigate']
  );
  const prop = (name) => breadcrumb.props.find((item) => item.name === name);
  assert.deepEqual([prop('label').type, prop('label').required, prop('label').default], ['string', true, null]);
  assert.deepEqual([prop('items').required, prop('items').default], [true, null]);
  assert.deepEqual([prop('onNavigate').required, prop('onNavigate').default], [false, null]);
  assert.match(prop('label').description, /never rendered visibly/);
  // No content, role, accessible-name override, ref, asChild or className row: the landmark is named by label alone.
  for (const name of [
    'children',
    'role',
    'aria-label',
    'aria-labelledby',
    'dangerouslySetInnerHTML',
    'ref',
    'asChild',
    'className'
  ]) {
    assert.ok(!breadcrumb.props.some((item) => item.name === name), `Breadcrumb must not publish ${name}`);
  }
  // No @classNameAllows tag: className supports the DS046 base placement list only, so no extra property is allowed.
  assert.equal(Object.hasOwn(breadcrumb, 'classNameAllows'), false);
  // Six private part recipes, built from static string literals: the approved inventory and nothing else.
  assert.deepEqual(
    breadcrumb.variants.map(({ name }) => name),
    [
      'breadcrumbCurrentVariants',
      'breadcrumbLinkVariants',
      'breadcrumbListVariants',
      'breadcrumbSeparatorVariants',
      'breadcrumbStepVariants',
      'breadcrumbVariants'
    ]
  );
  const recipes = Object.fromEntries(
    breadcrumb.variants.map(({ name, classes }) => [name, classes.join(' ').split(/\s+/).filter(Boolean)])
  );
  assert.deepEqual(recipes.breadcrumbVariants, ['eg-breadcrumb', 'min-w-0', 'wrap-anywhere']);
  assert.deepEqual(recipes.breadcrumbListVariants, [
    'm-0',
    'p-0',
    'list-none',
    'flex',
    'flex-wrap',
    'items-center',
    'gap-x-2',
    'gap-y-1'
  ]);
  assert.deepEqual(recipes.breadcrumbStepVariants, ['flex', 'min-h-14', 'min-w-0', 'items-center', 'gap-2']);
  assert.deepEqual(recipes.breadcrumbLinkVariants, ['self-stretch']);
  assert.deepEqual(recipes.breadcrumbCurrentVariants, ['font-sans', 'text-label-default', 'text-fg-default']);
  assert.deepEqual(recipes.breadcrumbSeparatorVariants, ['self-center', '-rotate-90', 'text-fg-muted']);
  // The trail paints nothing: no background, border, shadow, ring, outline, backdrop, filter or motion utility.
  for (const [name, classes] of Object.entries(recipes)) {
    for (const utility of classes) {
      assert.doesNotMatch(
        utility,
        /^(?:bg|border|shadow|ring|outline|backdrop|filter|transition|animate|duration|ease|transform|rounded)\b/,
        `${name} lists the paint or motion utility ${utility}`
      );
    }
  }
  // It composes the exported Link and Icon itself; no Surface, no Radix part and no part marker.
  assert.deepEqual(breadcrumb.composedOf.map(({ name }) => name).sort(), ['Icon', 'Link']);
  for (const composed of breadcrumb.composedOf) {
    assert.equal(composed.source, 'packages/ui/src/molecules/breadcrumb/Breadcrumb.tsx');
  }
  assert.deepEqual(breadcrumb.parts, []);
  assert.deepEqual(breadcrumb.surfaceUsage, []);
  // The entry type is a source-derived naming type owned by Breadcrumb, in the same source file.
  const entry = artifact.types.find(({ name }) => name === 'BreadcrumbItem');
  assert.ok(entry, 'the artifact lists the BreadcrumbItem naming type');
  assert.equal(entry.owner, 'Breadcrumb');
  assert.equal(entry.source, 'packages/ui/src/molecules/breadcrumb/types.ts');
  // The three reused conventions keep their approved status and list Breadcrumb beside the other components.
  for (const id of ['collection-items', 'accessible-name', 'navigation-intent']) {
    const convention = artifact.propNaming.find((item) => item.id === id);
    assert.equal(convention.status, 'approved', id);
    assert.ok(convention.components.includes('Breadcrumb'), id);
  }
  assert.ok(artifact.propNaming.find(({ id }) => id === 'accessible-name').components.includes('BreadcrumbItem'));
  assert.deepEqual(
    artifact.catalog.find(({ name }) => name === 'Breadcrumb'),
    {
      name: 'Breadcrumb',
      level: 'molecule',
      package: '@egdev/ui',
      radix: '— (native nav, ordered list and links)',
      composes: ['Link, Icon'],
      action: 'nuevo',
      available: true,
      surface: 'common'
    }
  );
});

test('DetailHeader publishes its nine own props, the nine static part recipes, the width allowance and its conventions (#572)', () => {
  const artifact = read('packages/system/design-system.json');
  const header = artifact.components.find(({ name }) => name === 'DetailHeader');
  assert.ok(header, 'the artifact lists DetailHeader');
  assert.equal(header.package, '@egdev/ui');
  assert.equal(header.source, 'packages/ui/src/molecules/detail-header/types.ts');
  assert.deepEqual(
    header.props.map(({ name }) => name),
    ['eyebrow', 'lede', 'level', 'links', 'messages', 'metadata', 'newTabText', 'tags', 'title']
  );
  const prop = (name) => header.props.find((item) => item.name === name);
  // Only the required title lacks a default, and only the two constants publish one.
  assert.equal(prop('title').required, true);
  for (const name of ['eyebrow', 'lede', 'level', 'links', 'messages', 'metadata', 'newTabText', 'tags']) {
    assert.equal(prop(name).required, false, name);
  }
  assert.deepEqual(
    header.props.map(({ name, default: value }) => [name, value]).filter(([, value]) => value !== null),
    [
      ['level', '1'],
      ['newTabText', '(opens in a new tab)']
    ]
  );
  assert.equal(prop('newTabText').type, 'string');
  assert.equal(prop('tags').type, 'string[]');
  assert.match(prop('links').type, /DetailHeaderLink\[\]/);
  assert.match(prop('metadata').type, /DetailHeaderMetadataItem\[\]/);
  assert.match(prop('messages').type, /DetailHeaderMessages/);
  assert.match(prop('title').description, /page heading/);
  // No content, role, accessible-name override, inline style, ref or asChild row: the heading names the content.
  for (const name of [
    'children',
    'role',
    'aria-label',
    'aria-labelledby',
    'dangerouslySetInnerHTML',
    'style',
    'ref',
    'asChild'
  ]) {
    assert.ok(!header.props.some((item) => item.name === name), `DetailHeader must not publish ${name}`);
  }
  // The root className contract is the six width and size properties, sorted and unique.
  assert.deepEqual(header.classNameAllows, [
    'inline-size',
    'max-inline-size',
    'max-width',
    'min-inline-size',
    'min-width',
    'width'
  ]);
  // Nine private part recipes, built from static string literals: the approved inventory and nothing else.
  assert.deepEqual(
    header.variants.map(({ name }) => name),
    [
      'detailHeaderLinkItemVariants',
      'detailHeaderLinksVariants',
      'detailHeaderMetaEntryVariants',
      'detailHeaderMetaVariants',
      'detailHeaderTagLabelVariants',
      'detailHeaderTagsVariants',
      'detailHeaderTermVariants',
      'detailHeaderValueVariants',
      'detailHeaderVariants'
    ]
  );
  const recipes = Object.fromEntries(
    header.variants.map(({ name, classes }) => [name, classes.join(' ').split(/\s+/).filter(Boolean)])
  );
  assert.deepEqual(recipes.detailHeaderVariants, ['eg-detail-header', 'flex', 'min-w-0', 'flex-col', 'gap-6']);
  assert.deepEqual(recipes.detailHeaderMetaVariants, [
    'eg-detail-header__meta',
    'm-0',
    'flex',
    'min-w-0',
    'flex-wrap',
    'gap-x-8',
    'gap-y-4'
  ]);
  assert.deepEqual(recipes.detailHeaderMetaEntryVariants, ['flex', 'min-w-0', 'flex-col', 'gap-1']);
  assert.deepEqual(recipes.detailHeaderTermVariants, [
    'm-0',
    'font-display',
    'text-label-eyebrow',
    'uppercase',
    'text-fg-muted'
  ]);
  assert.deepEqual(recipes.detailHeaderValueVariants, [
    'm-0',
    'min-w-0',
    'font-sans',
    'text-body-default',
    'text-fg-default',
    'wrap-anywhere'
  ]);
  assert.deepEqual(recipes.detailHeaderTagsVariants, [
    'eg-detail-header__tags',
    'm-0',
    'flex',
    'min-w-0',
    'list-none',
    'flex-wrap',
    'gap-1.5',
    'p-0'
  ]);
  assert.deepEqual(recipes.detailHeaderLinksVariants, [
    'eg-detail-header__links',
    'm-0',
    'flex',
    'min-w-0',
    'list-none',
    'flex-wrap',
    'gap-x-6',
    'gap-y-3',
    'p-0'
  ]);
  assert.deepEqual(recipes.detailHeaderLinkItemVariants, ['min-w-0', 'wrap-anywhere']);
  assert.deepEqual(recipes.detailHeaderTagLabelVariants, ['whitespace-normal', 'wrap-anywhere']);
  // The header paints nothing: no background, border, shadow, ring, outline, backdrop, filter or motion utility.
  for (const [name, classes] of Object.entries(recipes)) {
    for (const utility of classes) {
      assert.doesNotMatch(
        utility,
        /^(?:bg|border|shadow|ring|outline|backdrop|filter|transition|animate|duration|ease|transform|rounded)\b/,
        `${name} lists the paint or motion utility ${utility}`
      );
    }
  }
  // It composes the exported SectionHeader, Chip and Link itself; no Surface, no Radix part and no part marker.
  assert.deepEqual(header.composedOf.map(({ name }) => name).sort(), ['Chip', 'Link', 'SectionHeader']);
  for (const composed of header.composedOf) {
    assert.equal(composed.source, 'packages/ui/src/molecules/detail-header/DetailHeader.tsx');
  }
  assert.deepEqual(header.parts, []);
  assert.deepEqual(header.surfaceUsage, []);
  // Three new conventions, approved by their own receipt; each lists DetailHeader as its only component.
  for (const [id, name] of [
    ['content-metadata', 'metadata'],
    ['content-tags', 'tags'],
    ['external-links', 'links']
  ]) {
    const convention = artifact.propNaming.find((item) => item.id === id);
    assert.ok(convention, id);
    assert.equal(convention.name, name, id);
    assert.equal(convention.status, 'approved', id);
    assert.deepEqual(convention.components, ['DetailHeader'], id);
  }
  // The six reused conventions keep their approved status and list DetailHeader beside the other components.
  for (const id of [
    'heading-title',
    'heading-level',
    'heading-eyebrow',
    'section-lede',
    'localized-messages',
    'new-tab-notice'
  ]) {
    const convention = artifact.propNaming.find((item) => item.id === id);
    assert.equal(convention.status, 'approved', id);
    assert.ok(convention.components.includes('DetailHeader'), id);
  }
  assert.deepEqual(
    artifact.catalog.find(({ name }) => name === 'DetailHeader'),
    {
      name: 'DetailHeader',
      level: 'molecule',
      package: '@egdev/ui',
      radix: '—',
      composes: ['SectionHeader, Chip, Link'],
      action: 'nuevo',
      available: true,
      surface: 'web'
    }
  );
});

test('Pagination publishes its six own props, the seven static part recipes, its two new conventions and the reused ones (#571)', () => {
  const artifact = read('packages/system/design-system.json');
  const pagination = artifact.components.find(({ name }) => name === 'Pagination');
  assert.ok(pagination, 'the artifact lists Pagination');
  assert.equal(pagination.package, '@egdev/ui');
  assert.equal(pagination.source, 'packages/ui/src/molecules/pagination/types.ts');
  assert.deepEqual(
    pagination.props.map(({ name }) => name),
    ['getHref', 'label', 'messages', 'onNavigate', 'pageCount', 'value']
  );
  const prop = (name) => pagination.props.find((item) => item.name === name);
  // The four own inputs are required; none of the six has a constant default.
  assert.deepEqual([prop('label').type, prop('label').required], ['string', true]);
  assert.deepEqual([prop('value').type, prop('value').required], ['number', true]);
  assert.deepEqual([prop('pageCount').type, prop('pageCount').required], ['number', true]);
  assert.equal(prop('getHref').required, true);
  assert.match(prop('getHref').type, /\(page: number\) => string/);
  assert.equal(prop('onNavigate').required, false);
  // The artifact prints the checker's expanded form, which adds the default type argument of MouseEvent.
  assert.match(
    prop('onNavigate').type,
    /\(page: number, event: MouseEvent<HTMLAnchorElement(?:, MouseEvent)?>\) => void/
  );
  assert.equal(prop('messages').required, false);
  assert.match(prop('messages').type, /PaginationMessages/);
  for (const { name, default: value } of pagination.props) {
    assert.equal(value, null, `${name} has no constant default`);
  }
  assert.match(prop('label').description, /never rendered visibly/);
  assert.match(prop('getHref').description, /crawlable link/);
  // No content, role, accessible-name override, ref, asChild, uncontrolled value or change callback row.
  for (const name of [
    'children',
    'role',
    'aria-label',
    'aria-labelledby',
    'dangerouslySetInnerHTML',
    'ref',
    'asChild',
    'className',
    'style',
    'defaultValue',
    'onValueChange'
  ]) {
    assert.ok(!pagination.props.some((item) => item.name === name), `Pagination must not publish ${name}`);
  }
  // No @classNameAllows tag: className supports the DS046 base placement list only, so no extra property is allowed.
  assert.equal(Object.hasOwn(pagination, 'classNameAllows'), false);
  // Seven private part recipes, built from static string literals: the approved inventory and nothing else.
  assert.deepEqual(
    pagination.variants.map(({ name }) => name),
    [
      'paginationEllipsisVariants',
      'paginationIconVariants',
      'paginationItemVariants',
      'paginationLinkVariants',
      'paginationListVariants',
      'paginationPlaceholderVariants',
      'paginationVariants'
    ]
  );
  const recipes = Object.fromEntries(
    pagination.variants.map(({ name, classes }) => [name, classes.join(' ').split(/\s+/).filter(Boolean)])
  );
  assert.deepEqual(recipes.paginationVariants, ['eg-pagination']);
  assert.deepEqual(recipes.paginationListVariants, [
    'm-0',
    'p-0',
    'list-none',
    'flex',
    'flex-wrap',
    'items-center',
    'justify-center',
    'gap-1'
  ]);
  assert.deepEqual(recipes.paginationItemVariants, [
    'box-border',
    'inline-flex',
    'min-h-10',
    'min-w-10',
    'items-center',
    'justify-center',
    'gap-2',
    'rounded-md',
    'border',
    'border-solid',
    'border-transparent',
    'px-2',
    'pointer-coarse:min-h-14',
    'pointer-coarse:min-w-14',
    'font-display',
    'text-meta'
  ]);
  assert.deepEqual(recipes.paginationLinkVariants, [
    'text-fg-secondary',
    'no-underline',
    'transition-colors',
    'duration-(--duration-fast)',
    'ease-(--ease-out)',
    'motion-reduce:transition-none',
    'hover:bg-surface-2',
    'hover:text-fg-default',
    'aria-[current=page]:border-state-selected',
    'aria-[current=page]:[background:var(--gradient-chip-active),var(--color-surface-1)]',
    'aria-[current=page]:shadow-[var(--shadow-edge-strong)]',
    'aria-[current=page]:text-fg-default',
    'focus-visible:outline-none',
    'focus-visible:shadow-focus',
    'aria-[current=page]:focus-visible:shadow-focus',
    'forced-colors:focus-visible:outline-solid',
    'forced-colors:focus-visible:outline-(length:--focus-width)',
    'forced-colors:focus-visible:outline-[color:Highlight]',
    'forced-colors:aria-[current=page]:outline-solid',
    'forced-colors:aria-[current=page]:outline-(length:--focus-width)',
    'forced-colors:aria-[current=page]:outline-[color:Highlight]',
    'tabular-nums',
    'uppercase'
  ]);
  assert.deepEqual(recipes.paginationEllipsisVariants, ['text-fg-muted']);
  assert.deepEqual(recipes.paginationPlaceholderVariants, [
    'uppercase',
    'text-fg-secondary',
    'data-[disabled]:opacity-45'
  ]);
  assert.deepEqual(recipes.paginationIconVariants, ['rtl:rotate-180']);
  // Only the link recipe carries the selected-pill paint (R1), and only behind aria-current; the root, the row, the
  // ellipsis and the arrows paint nothing, and no recipe moves, animates or scales.
  const paint =
    /^(?:bg|border|shadow|ring|outline|backdrop|filter|transition|animate|duration|ease|transform|rounded)\b/;
  for (const name of [
    'paginationVariants',
    'paginationListVariants',
    'paginationEllipsisVariants',
    'paginationIconVariants',
    'paginationPlaceholderVariants'
  ]) {
    for (const utility of recipes[name]) {
      assert.doesNotMatch(utility, paint, `${name} lists the paint or motion utility ${utility}`);
    }
  }
  for (const utility of recipes.paginationLinkVariants.filter((name) =>
    /state-selected|gradient-chip|edge-strong/.test(name)
  )) {
    assert.ok(utility.startsWith('aria-[current=page]:'), `${utility} must sit behind aria-current`);
  }
  for (const classes of Object.values(recipes)) {
    for (const utility of classes) {
      assert.doesNotMatch(utility, /(?:^|:)(?:animate|transform|translate|scale|skew)\b/, utility);
    }
  }
  // It composes the exported Icon itself; no Surface, no Radix part and no part marker.
  assert.deepEqual(
    pagination.composedOf.map(({ name }) => name),
    ['Icon']
  );
  assert.equal(pagination.composedOf[0].source, 'packages/ui/src/molecules/pagination/Pagination.tsx');
  assert.deepEqual(pagination.parts, []);
  assert.deepEqual(pagination.surfaceUsage, []);
  // Two new conventions, approved by their own receipt; each lists Pagination as its only component.
  for (const [id, name] of [
    ['page-count', 'pageCount'],
    ['page-href', 'getHref']
  ]) {
    const convention = artifact.propNaming.find((item) => item.id === id);
    assert.ok(convention, id);
    assert.equal(convention.name, name, id);
    assert.equal(convention.status, 'approved', id);
    assert.deepEqual(convention.components, ['Pagination'], id);
  }
  // The four reused conventions keep their approved status and list Pagination beside the other components.
  for (const id of ['accessible-name', 'primary-value', 'localized-messages', 'navigation-intent']) {
    const convention = artifact.propNaming.find((item) => item.id === id);
    assert.equal(convention.status, 'approved', id);
    assert.ok(convention.components.includes('Pagination'), id);
  }
  assert.deepEqual(
    artifact.catalog.find(({ name }) => name === 'Pagination'),
    {
      name: 'Pagination',
      level: 'molecule',
      package: '@egdev/ui',
      radix: '— (native nav, list and anchors)',
      composes: ['Icon'],
      action: 'nuevo',
      available: true,
      surface: 'common'
    }
  );
});

test('Grid and GridItem publish their own props with the constant defaults, the static axis recipes, the four new conventions and the reused ones, and leave Stack unchanged (#395)', () => {
  const artifact = read('packages/system/design-system.json');
  const grid = artifact.components.find(({ name }) => name === 'Grid');
  const item = artifact.components.find(({ name }) => name === 'GridItem');
  assert.ok(grid, 'the artifact lists Grid');
  assert.ok(item, 'the artifact lists GridItem');
  for (const part of [grid, item]) {
    assert.equal(part.package, '@egdev/ui');
    assert.equal(part.source, 'packages/ui/src/primitives/grid/types.ts');
    // Both parts merge onto one child through Slot; neither paints, so no Surface.
    assert.deepEqual(
      part.composedOf.map(({ name }) => name),
      ['Slot']
    );
    assert.equal(part.composedOf[0].source, 'packages/ui/src/primitives/grid/Grid.tsx');
    assert.deepEqual(part.surfaceUsage, []);
  }
  // The generator lists the sibling component of the same file as a part of the first one, and no part of GridItem.
  assert.deepEqual(
    grid.parts.map(({ name, source }) => [name, source]),
    [['GridItem', 'packages/ui/src/primitives/grid/Grid.tsx']]
  );
  assert.deepEqual(item.parts, []);
  // Own props only: `children` and the native div attributes are inherited, not redeclared.
  assert.deepEqual(
    grid.props.map(({ name }) => name),
    ['alignItems', 'asChild', 'collapseBelow', 'columnCount', 'gap']
  );
  assert.deepEqual(
    item.props.map(({ name }) => name),
    ['asChild', 'rowSpan', 'span']
  );
  const defaults = (component) => Object.fromEntries(component.props.map(({ name, default: value }) => [name, value]));
  // A constant default only where the hook applies one; the optional collapse and spans have none.
  assert.deepEqual(defaults(grid), {
    alignItems: 'stretch',
    asChild: 'false',
    collapseBelow: null,
    columnCount: '1',
    gap: '4'
  });
  assert.deepEqual(defaults(item), { asChild: 'false', rowSpan: null, span: null });
  for (const part of [grid, item]) {
    for (const prop of part.props) {
      assert.equal(prop.required, false, `${part.name}.${prop.name} is optional`);
      assert.ok(prop.description.length > 0, `${part.name}.${prop.name} is described`);
    }
  }
  assert.match(grid.props.find(({ name }) => name === 'collapseBelow').description, /at and below/);
  assert.match(grid.props.find(({ name }) => name === 'collapseBelow').description, /inclusive/);
  // The inline axis maps are listed, so every utility is visible to a consumer of the artifact.
  const classes = (component, recipeName) => {
    const recipe = component.variants.find(({ name }) => name === recipeName);
    assert.ok(recipe, `${component.name} lists ${recipeName}`);
    return recipe.classes.join(' ').split(/\s+/).filter(Boolean);
  };
  const gridClasses = classes(grid, 'gridVariants');
  for (const utility of [
    'eg-grid',
    'grid',
    'min-w-0',
    'grid-cols-1',
    'grid-cols-12',
    'gap-0',
    'gap-24',
    'items-baseline',
    '[@media(width<=860px)]:grid-cols-1',
    '[@media(width<=860px)]:[&>*]:col-auto',
    '[@media(width<=860px)]:[&>*]:row-auto',
    '[@media(width<=1080px)]:grid-cols-1',
    '[@media(width<=1080px)]:[&>*]:col-auto',
    '[@media(width<=1080px)]:[&>*]:row-auto'
  ]) {
    assert.ok(gridClasses.includes(utility), `gridVariants lists ${utility}`);
  }
  const itemClasses = classes(item, 'gridItemVariants');
  for (const utility of [
    'eg-grid-item',
    'min-w-0',
    'col-span-1',
    'col-span-7',
    'col-span-12',
    'row-span-2',
    'row-span-4'
  ]) {
    assert.ok(itemClasses.includes(utility), `gridItemVariants lists ${utility}`);
  }
  // Nothing in either recipe can reorder content or paint.
  for (const utility of [...gridClasses, ...itemClasses]) {
    assert.doesNotMatch(
      utility.split(':').at(-1),
      /^(?:order|col-start|col-end|row-start|row-end|grid-flow)-/,
      utility
    );
  }
  // Stack is unchanged: same props, defaults and base recipe.
  const stack = artifact.components.find(({ name }) => name === 'Stack');
  assert.deepEqual(defaults(stack), { alignItems: 'stretch', asChild: 'false', gap: '4', justifyContent: 'start' });
  assert.equal(stack.variants[0].name, 'stackVariants');
  assert.deepEqual(stack.variants[0].classes, ['eg-stack flex min-w-0 flex-col flex-nowrap']);
  // Four new conventions, approved by their own receipt, each owned by its Grid part; the reused ones list both.
  for (const [id, name, components] of [
    ['grid-columns', 'columnCount', ['Grid']],
    ['layout-collapse-below', 'collapseBelow', ['Grid']],
    ['grid-item-span', 'span', ['GridItem']],
    ['grid-item-row-span', 'rowSpan', ['GridItem']]
  ]) {
    const convention = artifact.propNaming.find((entry) => entry.id === id);
    assert.ok(convention, id);
    assert.equal(convention.name, name, id);
    assert.equal(convention.status, 'approved', id);
    assert.deepEqual(convention.components, components, id);
  }
  for (const [id, components] of [
    ['layout-gap', ['Grid']],
    ['cross-axis-alignment', ['Grid']],
    ['slot-composition', ['Grid', 'GridItem']]
  ]) {
    const convention = artifact.propNaming.find((entry) => entry.id === id);
    assert.equal(convention.status, 'approved', id);
    for (const component of components) {
      assert.ok(convention.components.includes(component), `${id} lists ${component}`);
    }
  }
  assert.equal(artifact.propNaming.find(({ id }) => id === 'table-columns').name, 'columns');
  assert.deepEqual(
    artifact.catalog.find(({ name }) => name === 'Grid / GridItem'),
    {
      name: 'Grid / GridItem',
      level: 'primitive',
      package: '@egdev/ui',
      radix: 'Slot',
      composes: [],
      action: 'nuevo',
      available: true,
      surface: 'common'
    }
  );
});

test('Embed publishes its six own props, the four static recipes, the Surface well it composes, its new convention and the reused ones (#574)', () => {
  const artifact = read('packages/system/design-system.json');
  const embed = artifact.components.find(({ name }) => name === 'Embed');
  assert.ok(embed, 'the artifact lists Embed');
  assert.equal(embed.package, '@egdev/ui');
  assert.equal(embed.source, 'packages/ui/src/atoms/embed/types.ts');
  // The six own props, merged across the two union branches; the native iframe picks come from node_modules.
  assert.deepEqual(
    embed.props.map(({ name }) => name),
    ['children', 'fallback', 'label', 'loading', 'ratio', 'src']
  );
  const prop = (name) => embed.props.find((item) => item.name === name);
  assert.deepEqual([prop('label').type, prop('label').required], ['string', true]);
  assert.deepEqual([prop('ratio').type, prop('ratio').required], ['number', false]);
  assert.deepEqual([prop('src').type, prop('src').required], ['string', false]);
  assert.equal(prop('fallback').required, false);
  assert.equal(prop('children').required, false);
  // The artifact names an enum prop by its docgen type; the allowed values are pinned by the Controls suite.
  assert.equal(prop('loading').type, 'enum');
  assert.equal(prop('loading').required, false);
  // Only the two constants carry a default.
  assert.deepEqual(
    embed.props.map(({ name, default: value }) => [name, value]),
    [
      ['children', null],
      ['fallback', null],
      ['label', null],
      ['loading', 'lazy'],
      ['ratio', '16 / 9'],
      ['src', null]
    ]
  );
  assert.match(prop('label').description, /never rendered visibly/);
  assert.match(prop('src').description, /http: and https: URLs are accepted/);
  assert.match(prop('fallback').description, /There is no built-in text/);
  // No title, role, naming attribute, handler, inline style, ref, asChild or appearance axis is published.
  for (const name of [
    'title',
    'role',
    'aria-label',
    'aria-labelledby',
    'aria-hidden',
    'aria-busy',
    'tabIndex',
    'style',
    'dangerouslySetInnerHTML',
    'onClick',
    'onKeyDown',
    'onError',
    'srcDoc',
    'ref',
    'asChild',
    'className',
    'variant',
    'size',
    'tone'
  ]) {
    assert.ok(!embed.props.some((item) => item.name === name), `Embed must not publish ${name}`);
  }
  // No @classNameAllows tag: className supports the DS046 base placement list only, so no extra property is allowed.
  assert.equal(Object.hasOwn(embed, 'classNameAllows'), false);
  // Four private static recipes: the approved inventory and nothing else, and no stylesheet part.
  assert.deepEqual(
    embed.variants.map(({ name }) => name),
    ['embedFallbackVariants', 'embedFrameVariants', 'embedLoadingVariants', 'embedVariants']
  );
  const recipes = Object.fromEntries(
    embed.variants.map(({ name, classes }) => [name, classes.join(' ').split(/\s+/).filter(Boolean)])
  );
  assert.deepEqual(recipes.embedVariants, ['eg-embed', 'min-w-0', 'overflow-hidden']);
  assert.deepEqual(recipes.embedLoadingVariants, [
    'absolute',
    'inset-0',
    'grid',
    'place-items-center',
    'text-fg-muted'
  ]);
  assert.deepEqual(recipes.embedFrameVariants, ['relative', 'block', 'size-full', 'border-0']);
  assert.deepEqual(recipes.embedFallbackVariants, [
    'box-border',
    'grid',
    'size-full',
    'place-items-center',
    'p-6',
    'text-center',
    'font-sans',
    'text-body-default',
    'text-fg-muted'
  ]);
  // Nothing in the recipes paints Material, transitions, transforms or animates: the Material is the Surface well.
  for (const classes of Object.values(recipes)) {
    for (const utility of classes) {
      assert.doesNotMatch(
        utility,
        /^(?:bg|shadow|ring|backdrop|filter|transition|animate|duration|ease|transform|translate|scale|rotate|rounded)\b/,
        utility
      );
    }
  }
  assert.deepEqual(embed.parts, []);
  // It composes the exported AspectRatio and Spinner (read from the JSX tags) and one Surface well recipe in the hook.
  assert.deepEqual(embed.composedOf.map(({ name }) => name).sort(), ['AspectRatio', 'Spinner']);
  for (const { source } of embed.composedOf) {
    assert.equal(source, 'packages/ui/src/atoms/embed/Embed.tsx');
  }
  assert.deepEqual(embed.surfaceUsage, [
    {
      source: 'packages/ui/src/atoms/embed/useEmbed.ts',
      arguments: "{ tone: 'well', padding: 'none', radius: 'xl' }"
    }
  ]);
  // The new convention is approved by its own receipt and lists Embed as its only component.
  const fallback = artifact.propNaming.find((item) => item.id === 'unavailable-content-fallback');
  assert.ok(fallback);
  assert.equal(fallback.name, 'fallback');
  assert.equal(fallback.status, 'approved');
  assert.deepEqual(fallback.components, ['Embed']);
  // The two reused conventions keep their approved status and list Embed beside the other components.
  for (const id of ['accessible-name', 'aspect-ratio']) {
    const convention = artifact.propNaming.find((item) => item.id === id);
    assert.equal(convention.status, 'approved', id);
    assert.ok(convention.components.includes('Embed'), id);
  }
  // src, children, loading and the iframe attributes are native or general: no convention names them.
  assert.ok(!artifact.propNaming.some((item) => item.name === 'src' && item.components.includes('Embed')));
  assert.deepEqual(
    artifact.catalog.find(({ name }) => name === 'Embed'),
    {
      name: 'Embed',
      level: 'atom',
      package: '@egdev/ui',
      radix: 'AspectRatio',
      // Like every multi-part cell of the catalog, the composition is one comma-separated entry.
      composes: ['Spinner, Surface recipe'],
      action: 'nuevo',
      available: true,
      surface: 'web'
    }
  );
});

test('The four scenes publish titleVariant and only Hero and Closing cap show in Pulso (#560, #613, #737)', () => {
  const artifact = read('packages/system/design-system.json');
  const pulsoShowCap =
    '[:root[data-eg-register=pulso]_&>.eg-heading]:[font-size:min(var(--text-title-show),var(--text-display-show))]';
  // The own props of each scene before #560, plus the one new prop, in the artifact's alphabetical order.
  const scenes = [
    [
      'Hero',
      ['accent', 'children', 'eyebrow', 'id', 'lede', 'level', 'media', 'social', 'title'],
      'heroHeadingVariants'
    ],
    ['Closing', ['accent', 'children', 'eyebrow', 'id', 'lede', 'level', 'media', 'title'], 'closingHeadingVariants'],
    ['ChapterBreak', ['accent', 'eyebrow', 'id', 'lede', 'level', 'media', 'title']],
    ['LabStage', ['accent', 'children', 'eyebrow', 'id', 'lede', 'level', 'media', 'title']]
  ];
  for (const [name, previous, cappedHeadingRecipe] of scenes) {
    const scene = artifact.components.find((item) => item.name === name);
    assert.ok(scene, `the artifact lists ${name}`);
    assert.deepEqual(
      scene.props.map((item) => item.name),
      [...previous, 'titleVariant'],
      name
    );
    const prop = scene.props.find((item) => item.name === 'titleVariant');
    assert.equal(prop.type, 'enum', name);
    assert.equal(prop.required, false, name);
    assert.equal(prop.default, 'hero', name);
    assert.equal(prop.deprecated, false, name);
    assert.match(prop.description, /hero/, name);
    assert.match(prop.description, /show/, name);
    if (cappedHeadingRecipe) {
      const heading = scene.variants.find(({ name }) => name === cappedHeadingRecipe);
      assert.deepEqual(
        heading?.classes.filter((classes) => classes.includes('text-title-')),
        [pulsoShowCap],
        name
      );
      assert.match(
        prop.description,
        new RegExp(`Under the Pulso document register, ${name} caps \`show\` at the display-show step`),
        name
      );
    }
    if (name === 'Hero') {
      const copy = scene.variants.find(({ name }) => name === 'heroCopyVariants');
      assert.ok(copy?.classes.includes('[@media(width>860px)]:[:root[data-eg-register=pulso]_&]:[align-self:start]'));
    }
    // Heading owns the recipes. Only the exact approved cap may use a title-size token in these scenes.
    for (const recipe of scene.variants) {
      for (const classes of recipe.classes) {
        if (recipe.name !== cappedHeadingRecipe || classes !== pulsoShowCap) {
          assert.doesNotMatch(classes, /text-title-/, `${name} ${recipe.name}`);
        }
      }
      assert.doesNotMatch(recipe.name, /title/i, `${name} ${recipe.name}`);
    }
  }
  const convention = artifact.propNaming.find((item) => item.id === 'heading-title-variant');
  assert.ok(convention, 'the artifact lists the heading-title-variant convention');
  assert.equal(convention.name, 'titleVariant');
  assert.equal(convention.status, 'approved');
  assert.deepEqual(convention.components, ['ChapterBreak', 'Closing', 'Hero', 'LabStage']);
});

test('NowCard footer documents one optional StepMeter without a prop, part or composition change', () => {
  const artifact = read('packages/system/design-system.json');
  const card = artifact.components.find(({ name }) => name === 'NowCard');
  assert.ok(card);
  // v0.3 is documentation only: it adds no part and no composition edge. v0.4 (#564) adds the one optional
  // statusPresentation prop, pinned by its own test below.
  assert.deepEqual(
    card.props.map(({ name }) => name),
    ['children', 'level', 'size', 'statusBadge', 'statusPresentation', 'title']
  );
  assert.deepEqual(
    card.parts.map(({ name }) => name),
    ['NowCardBody', 'NowCardDetail', 'NowCardFooter']
  );
  assert.deepEqual(card.composedOf, []);
  assert.deepEqual(card.classNameAllows, [
    'inline-size',
    'max-inline-size',
    'max-width',
    'min-inline-size',
    'min-width',
    'width'
  ]);
  const footer = card.parts.find(({ name }) => name === 'NowCardFooter');
  assert.match(footer.children, /optionally one StepMeter/);
  assert.match(footer.children, /at most one other child/);
  assert.match(footer.children, /never inspects, reorders or limits its children/);
  assert.ok(!artifact.components.some(({ name }) => name === 'NowCardMeter'));
});

test('NowCard publishes statusPresentation, the amended slot text and the band recipe axis, and its convention lists the card (#564)', () => {
  const artifact = read('packages/system/design-system.json');
  const card = artifact.components.find(({ name }) => name === 'NowCard');
  assert.ok(card);
  const prop = card.props.find(({ name }) => name === 'statusPresentation');
  assert.ok(prop, 'the artifact lists statusPresentation');
  assert.equal(prop.type, 'enum');
  assert.equal(prop.required, false);
  assert.equal(prop.default, 'badge');
  assert.equal(prop.deprecated, false);
  assert.match(prop.description, /`badge`/);
  assert.match(prop.description, /`band`/);
  assert.match(prop.description, /no\s+effect\s+without\s+`statusBadge`/);
  // The slot text says what it holds in each presentation and no longer claims the card never owns a tone.
  const slot = card.props.find(({ name }) => name === 'statusBadge');
  assert.match(slot.description, /statusPresentation='band'/);
  assert.match(slot.description, /instead\s+of\s+a\s+Badge/);
  assert.doesNotMatch(slot.description, /no tone ownership/);
  // The private recipe gains the presentation axis, an inert size axis and two compounds; the pill classes are kept.
  const recipe = card.anatomy.find(({ name }) => name === 'nowCardBadgeVariants');
  assert.ok(recipe, 'the artifact lists the badge recipe anatomy');
  assert.deepEqual(Object.keys(recipe.variants), ['presentation', 'size']);
  assert.deepEqual(Object.keys(recipe.variants.presentation), ['badge', 'band']);
  assert.equal(recipe.compounds.length, 2);
  const classes = card.variants.find(({ name }) => name === 'nowCardBadgeVariants').classes;
  assert.equal(classes[0], 'eg-now-card__badge flex');
  assert.ok(classes.includes('px-6 pt-6 pb-3'));
  const band = classes.find((value) => /(^|\s)uppercase(\s|$)/.test(value));
  assert.ok(band?.includes('bg-alpha-red-12'));
  assert.ok(band.split(' ').includes('text-primitive-red-250'));
  assert.ok(classes.includes('mx-6') && classes.includes('mx-4'));
  // The band adds no part, export or composition edge.
  assert.deepEqual(
    card.parts.map(({ name }) => name),
    ['NowCardBody', 'NowCardDetail', 'NowCardFooter']
  );
  assert.deepEqual(card.composedOf, []);
  assert.ok(!artifact.components.some(({ name }) => name === 'NowCardBand' || name === 'NowCardTag'));
  const convention = artifact.propNaming.find((item) => item.id === 'leading-status-presentation');
  assert.ok(convention, 'the artifact lists the leading-status-presentation convention');
  assert.equal(convention.name, 'statusPresentation');
  assert.equal(convention.status, 'approved');
  assert.deepEqual(convention.components, ['NowCard']);
});

test('Heading and Text expose only their own and shared recipes', () => {
  const artifact = read('packages/system/design-system.json');
  const heading = artifact.components.find(({ name }) => name === 'Heading');
  const text = artifact.components.find(({ name }) => name === 'Text');
  for (const field of ['variants', 'anatomy']) {
    assert.deepEqual(
      heading[field].map(({ name }) => name),
      ['accentVariants', 'headingVariants'],
      field
    );
    assert.deepEqual(
      text[field].map(({ name }) => name),
      ['accentVariants', 'textBodyVariants', 'textVariants'],
      field
    );
  }
  assert.ok(
    heading.anatomy.every(({ name, variants }) => name !== 'textBodyVariants' && !Object.hasOwn(variants, 'truncate'))
  );
  for (const name of ['textBodyVariants', 'textVariants']) {
    assert.ok(Object.hasOwn(text.anatomy.find((recipe) => recipe.name === name).variants, 'truncate'), name);
  }
  assert.ok(
    text.anatomy
      .find(({ name }) => name === 'textVariants')
      .compounds.some(({ conditions }) => conditions.variant === 'eyebrow' && conditions.truncate === 'true')
  );
});

test('Text publishes both eyebrow ink recipes without a global tone default or a Heading change', () => {
  const { components } = read('packages/system/design-system.json');
  const text = components.find(({ name }) => name === 'Text');
  const heading = components.find(({ name }) => name === 'Heading');
  const tone = text.props.find(({ name }) => name === 'tone');
  assert.equal(tone.required, false);
  assert.equal(tone.default, null);
  assert.match(tone.description, /eyebrow.*solid flood/);
  const recipe = text.variants.find(({ name }) => name === 'textVariants');
  assert.ok(recipe.classes.includes('text-fg-secondary before:bg-fg-brand-default'));
  assert.ok(recipe.classes.includes('text-fg-on-flood before:bg-fg-on-flood'));
  const headingTone = heading.props.find(({ name }) => name === 'tone');
  assert.equal(headingTone.default, 'canvas');
  assert.doesNotMatch(headingTone.description, /eyebrow/);
});

test('AlertDialog placement and pending are attributed only to the affected public parts', () => {
  const artifact = read('packages/system/design-system.json');
  const root = artifact.components.find(({ name }) => name === 'AlertDialog');
  const content = artifact.components.find(({ name }) => name === 'AlertDialogContent');
  const dialog = artifact.components.find(({ name }) => name === 'Dialog');
  const dialogContent = artifact.components.find(({ name }) => name === 'DialogContent');
  const pending = root.props.find(({ name }) => name === 'pending');
  assert.ok(pending);
  assert.equal(pending.type, 'boolean');
  assert.equal(pending.required, false);
  assert.equal(pending.default, 'false');
  const dialogPending = dialog.props.find(({ name }) => name === 'pending');
  assert.ok(dialogPending);
  assert.equal(dialogPending.type, 'boolean');
  assert.equal(dialogPending.required, false);
  assert.equal(dialogPending.default, 'false');
  assert.ok(!root.props.some(({ name }) => name === 'container' || name === 'overlayScope'));
  assert.ok(!content.props.some(({ name }) => name === 'pending'));
  assert.ok(!dialogContent.props.some(({ name }) => name === 'pending'));
  for (const name of ['container', 'overlayScope']) {
    const prop = content.props.find((item) => item.name === name);
    assert.ok(prop, name);
    assert.equal(prop.required, false, name);
    assert.equal(prop.default, null, name);
  }
  for (const id of ['portal-container', 'dialog-overlay-scope']) {
    assert.ok(artifact.propNaming.find((entry) => entry.id === id).components.includes('AlertDialogContent'), id);
  }
  const naming = artifact.propNaming.find(({ id }) => id === 'modal-action-pending');
  assert.equal(naming.name, 'pending');
  assert.equal(naming.status, 'approved');
  assert.deepEqual(naming.components, ['AlertDialog', 'Dialog']);
});

test('compound components expose the recipes used by their individual hooks', () => {
  const { components } = read('packages/system/design-system.json');
  const names = (name, field) =>
    components.find((component) => component.name === name)[field].map((item) => item.name);
  const expected = [
    ['ListItem', ['listItemVariants']],
    ['ListItemActions', ['listItemPartVariants']],
    ['ListItemTitle', ['listItemPartVariants']],
    ['Collapsible', ['collapsibleVariants']],
    ['CollapsibleHeader', ['collapsibleActionsVariants', 'collapsibleHeaderVariants']],
    ['CollapsibleTrigger', ['collapsibleCaretVariants', 'collapsibleLabelVariants', 'collapsibleTriggerVariants']],
    ['CollapsibleContent', ['collapsibleContentVariants']],
    ['Dialog', []],
    ['DialogTrigger', []],
    ['DialogClose', ['dialogCloseVariants']],
    [
      'DialogContent',
      [
        'dialogBodyVariants',
        'dialogDescriptionVariants',
        'dialogDismissVariants',
        'dialogFootVariants',
        'dialogHeadVariants',
        'dialogHeaderActionsVariants',
        'dialogOverlayLayout',
        'dialogPanelVariants',
        'dialogScrimVariants',
        'dialogSheetBodyMinimumVariants',
        'dialogSheetClampTitleVariants',
        'dialogSheetFullVariants',
        'dialogSheetHeadVariants',
        'dialogSheetOverflowVariants',
        'dialogStatusVariants',
        'dialogTitleRowVariants',
        'dialogTitleVariants'
      ]
    ],
    ['AlertDialog', []],
    ['AlertDialogContent', ['alertDialogHeadVariants', 'alertDialogIconVariants', 'alertDialogTitleRowVariants']]
  ];
  for (const [name, recipes] of expected) {
    for (const field of ['variants', 'anatomy']) {
      assert.deepEqual(names(name, field), recipes, `${name} ${field}`);
    }
  }
});

test('Dialog sheet options and scoped naming are derived without changing sibling APIs', () => {
  const artifact = read('packages/system/design-system.json');
  const component = (name) => {
    const result = artifact.components.find((entry) => entry.name === name);
    assert.ok(result, name);
    return result;
  };
  const dialog = component('DialogContent');
  assert.deepEqual(
    dialog.props.map(({ name }) => name).sort(),
    [
      'actions',
      'actionsPlacement',
      'bodyPadding',
      'children',
      'container',
      'description',
      'dismissLabel',
      'headerLayout',
      'onCloseAutoFocus',
      'overlayScope',
      'size',
      'statusText',
      'title',
      'titleOverflow',
      'variant'
    ].sort()
  );
  const closeAutoFocus = dialog.props.find(({ name }) => name === 'onCloseAutoFocus');
  assert.equal(closeAutoFocus.type, '((event: Event) => void)');
  assert.equal(closeAutoFocus.required, false);
  assert.equal(closeAutoFocus.default, null);
  assert.match(closeAutoFocus.description, /missing or hidden/);
  assert.deepEqual(namingCore(artifact.propNaming.find(({ id }) => id === 'close-auto-focus')), {
    id: 'close-auto-focus',
    name: 'onCloseAutoFocus',
    status: 'approved',
    components: ['DialogContent', 'PopoverContent']
  });
  for (const [name, value] of [
    ['actionsPlacement', 'footer'],
    ['titleOverflow', 'default']
  ]) {
    const prop = dialog.props.find((item) => item.name === name);
    assert.equal(prop.type, 'enum');
    assert.equal(prop.required, false);
    assert.equal(prop.default, value);
  }
  assert.match(dialog.props.find(({ name }) => name === 'size').description, /omitted sheet size remains capped/i);
  assert.equal(dialog.classNameAllows, undefined);
  for (const [id, name] of [
    ['dialog-title-overflow', 'titleOverflow'],
    ['dialog-action-placement', 'actionsPlacement']
  ]) {
    const entry = artifact.propNaming.find((item) => item.id === id);
    assert.equal(entry.name, name);
    assert.equal(entry.status, 'proposed');
    assert.deepEqual(entry.components, ['DialogContent']);
  }
  for (const sibling of ['AlertDialogContent', 'CommandPalette']) {
    assert.ok(!component(sibling).props.some(({ name }) => ['titleOverflow', 'actionsPlacement'].includes(name)));
  }
  for (const sibling of ['Dialog', 'DialogClose', 'DialogTrigger', 'AlertDialogContent', 'CommandPalette']) {
    assert.ok(!component(sibling).props.some(({ name }) => name === 'onCloseAutoFocus'), sibling);
  }
});

test('LiveBandVod publishes additive preview props and records its composition', () => {
  const { catalog, components, propNaming } = read('packages/system/design-system.json');
  const vod = components.find(({ name }) => name === 'LiveBandVod');
  assert.deepEqual(
    vod.props.map(({ name, required, default: value }) => [name, required, value]),
    [
      ['children', true, null],
      ['durationText', false, null],
      ['href', true, null],
      ['thumbnail', false, null]
    ]
  );
  assert.equal(vod.props.find(({ name }) => name === 'durationText').type, 'string');
  assert.match(vod.props.find(({ name }) => name === 'thumbnail').type, /Pick<PhotoFrameProps, (?=.*"src")(?=.*"alt")/);
  assert.deepEqual(
    vod.composedOf.map(({ name }) => name),
    ['Icon', 'PhotoFrame']
  );
  assert.ok(catalog.some(({ name }) => name === 'LiveBand'));
  assert.ok(!catalog.some(({ name }) => name === 'LiveBandVod'));
  for (const [id, name] of [
    ['recording-thumbnail', 'thumbnail'],
    ['recording-duration-text', 'durationText']
  ]) {
    const convention = propNaming.find((entry) => entry.id === id);
    assert.equal(convention.name, name);
    assert.equal(convention.status, 'approved');
    assert.deepEqual(convention.components, ['LiveBandVod']);
  }
  for (const { name, props } of components) {
    if (name.startsWith('LiveBand') && name !== 'LiveBandVod') {
      assert.deepEqual(
        props.map((prop) => prop.name),
        ['children'],
        name
      );
    }
  }
});

test('shared hooks attribute only the selected part and preserve public recipe exports', () => {
  const { components } = read('packages/system/design-system.json');
  const expected = [
    ['BlogGridFeature', ['blogGridFeatureVariants']],
    ['BlogGridRow', ['blogGridRowVariants']],
    ['LiveBandList', ['liveBandListVariants']],
    ['LiveBandRow', ['liveBandRowVariants']],
    ['PanelHeader', ['panelHeaderVariants']],
    ['PanelBody', ['panelBodyVariants']],
    ['PanelFooter', ['panelFooterVariants']],
    ['TopBarBrand', ['topBarBrandVariants']],
    ['TopBarSearchCompact', ['topBarCompactVariants']],
    ['TopBarMobileTrigger', ['topBarCompactVariants']],
    ['Surface', ['surfaceVariants']],
    ['surfaceVariants', ['surfaceVariants']],
    ['Button', ['buttonIconVariants', 'buttonVariants', 'pulsoCtaVariants']]
  ];
  for (const [name, recipes] of expected) {
    const item = components.find((component) => component.name === name);
    for (const field of ['variants', 'anatomy']) {
      assert.deepEqual(
        item[field].map((recipe) => recipe.name),
        recipes,
        `${name} ${field}`
      );
    }
  }
});

test('object-backed recipes and exported recipe collections retain their anatomy', () => {
  const { components } = read('packages/system/design-system.json');
  const names = (name) => components.find((component) => component.name === name).anatomy.map((recipe) => recipe.name);
  const radio = [
    'radioGroupIndicatorVariants',
    'radioGroupItemVariants',
    'radioGroupLabelVariants',
    'radioGroupRootVariants',
    'radioGroupRowVariants'
  ];
  const shell = [
    'appShellBodyVariants',
    'appShellBottomVariants',
    'appShellMainVariants',
    'appShellRootVariants',
    'appShellSideVariants',
    'appShellSkipLinkVariants',
    'appShellSkipRowVariants'
  ];
  assert.deepEqual(names('RadioGroup'), radio);
  assert.deepEqual(names('radioGroupVariants'), radio);
  assert.deepEqual(names('AppShell'), shell);
  assert.deepEqual(names('appShellVariants'), shell);
  assert.deepEqual(names('SelectTile'), [
    'badge',
    'card',
    'check',
    'control',
    'fallback',
    'image',
    'label',
    'media',
    'meta',
    'root'
  ]);
  assert.deepEqual(names('ColorSwatchGroup'), [
    'badge',
    'customFrame',
    'customInput',
    'customLabel',
    'group',
    'item',
    'legend',
    'optionLabel',
    'output',
    'patch',
    'ring',
    'root',
    'row',
    'spectrum'
  ]);
});

test('recipe attribution follows aliased and newly called recipes without modifying the artifact', () => {
  const loader = `
    import fs from 'node:fs';
    import { syncBuiltinESMExports } from 'node:module';
    import { resolve } from 'node:path';
    const read = fs.readFileSync;
    const write = fs.writeFileSync;
    const hook = resolve('packages/ui/src/primitives/text/useHeading.ts');
    const artifact = resolve('packages/system/design-system.json');
    fs.readFileSync = function (path, options) {
      const value = read.call(this, path, options);
      if (typeof path !== 'string' || resolve(path) !== hook) return value;
      const changed = value.toString()
        .replace('headingVariants, textForegroundClasses', 'headingVariants as headingAlias, textForegroundClasses, textBodyVariants')
        .replace('headingVariants({ variant,', 'textBodyVariants(), headingAlias({ variant,');
      return typeof value === 'string' ? changed : Buffer.from(changed);
    };
    fs.writeFileSync = function (path, value, ...rest) {
      if (typeof path === 'string' && resolve(path) === artifact) { process.stdout.write(value); return; }
      return write.call(this, path, value, ...rest);
    };
    syncBuiltinESMExports();
  `;
  const before = readFileSync('packages/system/design-system.json', 'utf8');
  const result = spawnSync(
    process.execPath,
    [
      '--import',
      `data:text/javascript;base64,${Buffer.from(loader).toString('base64')}`,
      'scripts/build-artifact.mjs',
      '--write'
    ],
    { encoding: 'utf8', timeout: 120_000, maxBuffer: 4_000_000 }
  );
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, '');
  assert.equal(readFileSync('packages/system/design-system.json', 'utf8'), before);
  const heading = JSON.parse(result.stdout).components.find(({ name }) => name === 'Heading');
  for (const field of ['variants', 'anatomy']) {
    assert.deepEqual(
      heading[field].map(({ name }) => name),
      ['accentVariants', 'headingVariants', 'textBodyVariants']
    );
  }
});

test('factored Text body recipes retain their classes in the artifact', () => {
  const artifact = read('packages/system/design-system.json');
  const text = artifact.components.find(({ name }) => name === 'Text');
  const flattened = text.variants.find(({ name }) => name === 'textBodyVariants');
  for (const name of ['text-body-default', 'text-body-large', 'text-body-muted']) {
    assert.ok(flattened.classes.includes(name), name);
  }
  const recipe = text.anatomy.find(({ name }) => name === 'textBodyVariants');
  for (const [variant, name] of [
    ['body', 'text-body-default'],
    ['body-large', 'text-body-large'],
    ['lede', 'text-body-muted']
  ]) {
    assert.ok(
      recipe.variants.variant[variant].some((id) => artifact.anatomyUtilities[id].className === name),
      variant
    );
  }
});

test('--check detects typography role font drift without writing', () => {
  const before = readFileSync('packages/system/design-system.json', 'utf8');
  const result = spawnSync(
    process.execPath,
    [
      '--import',
      './scripts/fixtures/design-system-artifact/typography-drift.mjs',
      'scripts/build-artifact.mjs',
      '--check'
    ],
    { encoding: 'utf8', timeout: 120_000 }
  );
  assert.equal(result.status, 1, result.stderr);
  assert.equal(result.stdout, '');
  assert.equal(result.stderr, 'design-system.json is stale; run pnpm artifact --write\n');
  assert.equal(readFileSync('packages/system/design-system.json', 'utf8'), before);
});

test('Storybook hidden own props do not appear in Chip', () => {
  const chip = read('packages/system/design-system.json').components.find(({ name }) => name === 'Chip');
  assert.ok(!chip.props.some(({ name }) => name === 'type'));
  assert.ok(!chip.props.some(({ name }) => name === 'aria-pressed'));
});

test('Chip link recipe lists the current-state utilities and the merged aria-current declaration stays out of props (#576)', () => {
  const chip = read('packages/system/design-system.json').components.find(({ name }) => name === 'Chip');
  const recipe = chip.variants.find(({ name }) => name === 'chipVariants');
  assert.equal(recipe.classes.length, 4);
  const [base, toggle, , link] = recipe.classes.map((value) => value.split(/\s+/).filter(Boolean));
  // The link entry keeps its 11 v0.2 utilities and gains the 19 of recipe R1.
  assert.equal(link.length, 30);
  for (const utility of [
    'aria-[current=page]:border-state-selected',
    'aria-[current=true]:border-state-selected',
    'aria-[current=true]:[background:var(--gradient-chip-active),var(--color-surface-1)]',
    'aria-[current=true]:shadow-[var(--shadow-edge-strong)]',
    'aria-[current=true]:text-fg-default',
    'aria-[current=true]:focus-visible:shadow-focus',
    'forced-colors:focus-visible:outline-[color:Highlight]',
    'forced-colors:aria-[current=true]:outline-[color:Highlight]'
  ]) {
    assert.ok(link.includes(utility), `link recipe lists ${utility}`);
  }
  // The shared base and the toggle recipe carry no current-state utility.
  assert.equal(
    [...base, ...toggle].some((value) => value.includes('aria-[current')),
    false
  );
  // The merged union row of aria-current starts at React's AriaAttributes, so the own-prop filter drops it.
  assert.ok(!chip.props.some(({ name }) => name === 'aria-current'));
});

test('CVA recipes include class values, not default variant names', () => {
  const button = read('packages/system/design-system.json').components.find(({ name }) => name === 'Button');
  const recipe = button.variants.find(({ name }) => name === 'buttonVariants');
  assert.ok(recipe.classes.some((value) => value.includes('eg-btn')));
  assert.ok(!recipe.classes.includes('primary'));
  assert.ok(!recipe.classes.includes('md'));
});

test('template and section layout includes source-backed slots and section recipes', () => {
  const artifact = read('packages/system/design-system.json');
  const component = (name) => artifact.components.find((item) => item.name === name);
  const section = component('SectionShell');
  const classes = (ids) => ids.map((id) => artifact.anatomyUtilities[id]);
  const wrap = section.anatomy.find(({ name }) => name === 'sectionShellWrapVariants');
  assert.ok(
    classes(wrap.base).some(
      ({ className, tokens }) => className === 'max-w-[var(--content-max)]' && tokens.includes('--content-max')
    )
  );
  const root = section.anatomy.find(({ name }) => name === 'sectionShellVariants');
  assert.ok(
    classes(root.variants.register.show).some(({ className }) => className.includes('--gradient-section-show'))
  );
  assert.ok(
    component('WebTemplate').layout.some(
      ({ source, expression }) => source.endsWith('WebTemplate.tsx') && expression.includes('page.content')
    )
  );
  assert.ok(
    component('WebSection').layout.some(
      ({ source, expression }) =>
        source.endsWith('useWebSection.ts') && expression.includes('[header, media, body, actions, social]')
    )
  );
});

test('SectionShell publishes the opt-in height policy, anatomy axis and scoped usage (SS2-04)', () => {
  const artifact = read('packages/system/design-system.json');
  const section = artifact.components.find(({ name }) => name === 'SectionShell');
  assert.deepEqual(
    section.props.map(({ name }) => name),
    ['children', 'height', 'register', 'wrap']
  );
  const height = section.props.find(({ name }) => name === 'height');
  assert.equal(height.type, 'enum');
  assert.equal(height.required, false);
  assert.equal(height.default, 'viewport');
  const root = section.anatomy.find(({ name }) => name === 'sectionShellVariants');
  const axis = root.variants.height;
  assert.deepEqual(Object.keys(axis).sort(), ['content', 'viewport']);
  const utilityNames = (ids) => ids.map((id) => artifact.anatomyUtilities[id].className).sort();
  assert.deepEqual(utilityNames(axis.content), ['min-h-0', 'pt-8']);
  assert.deepEqual(utilityNames(axis.viewport), [
    'min-h-[var(--section-min-height)]',
    'pt-[calc(var(--nav-height)+var(--space-8))]'
  ]);
  const convention = artifact.propNaming.find(({ id }) => id === 'section-height');
  assert.equal(convention?.name, 'height');
  assert.equal(convention.status, 'approved');
  assert.deepEqual(convention.components, ['SectionShell']);
});

test('layout extracts CSS declarations, custom-property assignments and unresolved dynamic classes', () => {
  const result = spawnSync(
    process.execPath,
    ['--import', './scripts/fixtures/design-system-artifact/layout-extra.mjs', 'scripts/build-artifact.mjs', '--write'],
    { encoding: 'utf8', timeout: 120_000, maxBuffer: 4_000_000 }
  );
  assert.equal(result.status, 0, result.stderr);
  const artifact = JSON.parse(result.stdout);
  const layout = artifact.components.find(({ name }) => name === 'WebSection').layout;
  const facts = layout.flatMap((item) =>
    item.classes.map((id) => ({ ...artifact.anatomyUtilities[id], source: item.source }))
  );
  assert.ok(
    facts.some(
      ({ className, tokens, source }) =>
        className.includes('max-width: var(--content-max)') &&
        tokens.includes('--content-max') &&
        source.endsWith('web-section.css')
    )
  );
  assert.ok(layout.some(({ expression }) => expression.includes('@media (min-width: 42rem) > .eg-web-section')));
  assert.ok(facts.some(({ className, unresolved }) => className.includes('--unknown-gap') && unresolved));
  assert.ok(
    facts.some(
      ({ className, unresolved, source }) =>
        className.includes('--eg-zone-x') &&
        className.includes('props.offset') &&
        unresolved &&
        source.endsWith('useWebSection.ts')
    )
  );
  assert.ok(facts.some(({ className, unresolved }) => className === 'props.dynamicLayout' && unresolved));
  assert.ok(facts.some(({ className, unresolved }) => className === 'section.dynamicClass' && unresolved));
  const text = renderSystemMd(artifact);
  assert.match(text, /props\.dynamicLayout → unresolved/);
  assert.match(text, /--eg-zone-x[^\n]*unresolved/);
});

test('--check detects section wrapper width drift without writing', () => {
  const before = readFileSync('packages/system/design-system.json', 'utf8');
  const result = spawnSync(
    process.execPath,
    ['--import', './scripts/fixtures/design-system-artifact/layout-drift.mjs', 'scripts/build-artifact.mjs', '--check'],
    { encoding: 'utf8', timeout: 120_000 }
  );
  assert.equal(result.status, 1, result.stderr);
  assert.equal(result.stdout, '');
  assert.equal(result.stderr, 'design-system.json is stale; run pnpm artifact --write\n');
  assert.equal(readFileSync('packages/system/design-system.json', 'utf8'), before);
});

test('Button anatomy identifies its shared rounded-md token and size-specific spacing', () => {
  const artifact = read('packages/system/design-system.json');
  const button = artifact.components.find(({ name }) => name === 'Button');
  const recipe = button.anatomy.find(({ name }) => name === 'buttonVariants');
  const facts = (ids) => ids.map((id) => artifact.anatomyUtilities[id]);
  assert.ok(
    facts(recipe.base).some(({ className, tokens }) => className === 'rounded-md' && tokens.includes('--radius-md'))
  );
  assert.ok(
    facts(recipe.variants.size.md).some(
      ({ className, tokens }) => className === 'py-3' && tokens.includes('--spacing-3')
    )
  );
  assert.ok(
    facts(recipe.variants.size.sm).some(
      ({ className, tokens }) => className === 'px-4' && tokens.includes('--spacing-4')
    )
  );
  assert.ok(
    facts(recipe.variants.variant.dark).some(({ className, tokens }) => className === 'shadow-none' && !tokens.length)
  );
});

test('Tabs publishes its optional trailing action slot using the approved convention (#732)', () => {
  const artifact = read('packages/system/design-system.json');
  const tabs = artifact.components.find(({ name }) => name === 'Tabs');
  const action = tabs.props.find(({ name }) => name === 'actions');
  assert.equal(action.type, 'ReactNode');
  assert.equal(action.required, false);
  assert.equal(action.default, null);
  assert.match(action.description, /outside the tablist/);
  const convention = artifact.propNaming.find(({ id }) => id === 'trailing-actions');
  assert.equal(convention.name, 'actions');
  assert.equal(convention.status, 'approved');
  assert.ok(namingCore(convention).components.includes('Tabs'));
});

test('Tabs edge-fade compounds expand without unresolved identifiers', () => {
  const artifact = read('packages/system/design-system.json');
  const tabs = artifact.components.find(({ name }) => name === 'Tabs');
  const recipe = tabs.anatomy.find(({ name }) => name === 'tabsListVariants');
  const facts = (ids) => ids.map((id) => artifact.anatomyUtilities[id]);
  const underline = recipe.compounds.find(({ conditions }) => conditions.variant === 'underline');
  const fullWidth = recipe.compounds.filter(
    ({ conditions }) => conditions.variant === "['segmented', 'outline']" && conditions.fullWidth === 'true'
  );
  const classes = [
    ...recipe.base,
    ...Object.values(recipe.variants).flatMap((values) => Object.values(values).flat()),
    ...recipe.compounds.flatMap(({ classes }) => classes)
  ];
  assert.equal(fullWidth.length, 2);
  assert.ok(
    !facts(classes).some(({ className }) => className === 'tabsEdgeFade'),
    'tabsEdgeFade is no longer unresolved'
  );
  assert.deepEqual(facts(underline.classes), []);
  assert.deepEqual(facts(fullWidth[1].classes), []);
});

test('same-file literal constants produce the same anatomy as inline classes', () => {
  const fixture = [
    "import { artifactExternalClass } from '../../primitives/text/types';",
    "const artifactString = 'p-3 shadow-edge';",
    'const artifactTemplate = `px-4 gap-2`;',
    "const artifactNested = ['py-2', ['rounded-md', `font-sans`]];",
    "let artifactMutable = 'p-5';",
    "const artifactCall = String('p-6');",
    'const artifactSubstituted = `p-${3}`;',
    'const artifactAlias = artifactString;',
    "const artifactMixed = ['p-7', artifactString];",
    'const artifactCycle = [artifactCycle];',
    "const artifactShadowed = 'p-9';",
    "export const artifactFixtureVariants = cva('', { variants: { fixture: {",
    '  string: artifactString,',
    "  inlineString: 'p-3 shadow-edge',",
    '  template: artifactTemplate,',
    '  inlineTemplate: `px-4 gap-2`,',
    '  nested: artifactNested,',
    "  inlineNested: ['py-2', ['rounded-md', `font-sans`]],",
    "  arrayMember: ['p-2', artifactString],",
    "  inlineArrayMember: ['p-2', 'p-3 shadow-edge'],",
    "  inlineShadow: 'p-4',",
    '  imported: artifactExternalClass,',
    '  mutable: artifactMutable,',
    '  call: artifactCall,',
    '  substituted: artifactSubstituted,',
    '  alias: artifactAlias,',
    '  mixed: artifactMixed,',
    '  cycle: artifactCycle,',
    "  directCall: String('p-6'),",
    '  directTemplate: `p-${3}`',
    '} } });',
    "export function artifactFixtureShadow() { const artifactShadowed = 'p-4'; const artifactShadowVariants = cva(artifactShadowed); return artifactShadowVariants(); }"
  ].join('\n');
  const loader = `
    import fs from 'node:fs';
    import { syncBuiltinESMExports } from 'node:module';
    import { resolve } from 'node:path';
    const read = fs.readFileSync;
    const write = fs.writeFileSync;
    const button = resolve('packages/ui/src/atoms/button/types.ts');
    const hook = resolve('packages/ui/src/atoms/button/useButton.ts');
    const external = resolve('packages/ui/src/primitives/text/types.ts');
    const artifact = resolve('packages/system/design-system.json');
    fs.readFileSync = function (path, options) {
      const value = read.call(this, path, options);
      if (typeof path !== 'string') return value;
      const target = resolve(path);
      if (target === hook) {
        const source = value.toString();
        const call = 'cn(buttonVariants({ variant, size, labelWrap }),';
        if (!source.includes(call)) throw new Error('Missing Button fixture hook call');
        const changed = "import { artifactFixtureVariants, artifactFixtureShadow } from './types';\\n" +
          source.replace(call, 'cn(artifactFixtureVariants(), artifactFixtureShadow(), buttonVariants({ variant, size, labelWrap }),');
        return typeof value === 'string' ? changed : Buffer.from(changed);
      }
      const addition = target === button ? ${JSON.stringify(fixture)} :
        target === external ? "\\nexport const artifactExternalClass = 'p-8';\\n" : null;
      if (addition === null) return value;
      const changed = value.toString() + '\\n' + addition;
      return typeof value === 'string' ? changed : Buffer.from(changed);
    };
    fs.writeFileSync = function (path, value, ...rest) {
      if (typeof path === 'string' && resolve(path) === artifact) {
        process.stdout.write(value);
        return;
      }
      return write.call(this, path, value, ...rest);
    };
    syncBuiltinESMExports();
  `;
  const before = readFileSync('packages/system/design-system.json', 'utf8');
  const result = spawnSync(
    process.execPath,
    [
      '--import',
      `data:text/javascript;base64,${Buffer.from(loader).toString('base64')}`,
      'scripts/build-artifact.mjs',
      '--write'
    ],
    { encoding: 'utf8', timeout: 120_000, maxBuffer: 4_000_000 }
  );
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, '');
  assert.equal(readFileSync('packages/system/design-system.json', 'utf8'), before);
  const artifact = JSON.parse(result.stdout);
  const button = artifact.components.find(({ name }) => name === 'Button');
  const recipe = button.anatomy.find(({ name }) => name === 'artifactFixtureVariants');
  const values = recipe.variants.fixture;
  const facts = (ids) => ids.map((id) => artifact.anatomyUtilities[id]);
  const unresolved = (className) => [{ className, tokens: [], unresolved: true }];
  for (const [key, className] of [
    ['imported', 'artifactExternalClass'],
    ['mutable', 'artifactMutable'],
    ['call', 'artifactCall'],
    ['substituted', 'artifactSubstituted'],
    ['alias', 'artifactAlias'],
    ['mixed', 'artifactMixed'],
    ['cycle', 'artifactCycle'],
    ['directCall', "String('p-6')"],
    ['directTemplate', '`p-${3}`']
  ]) {
    assert.deepEqual(facts(values[key]), unresolved(className), key);
  }
  assert.deepEqual(facts(values.inlineString), [
    { className: 'p-3', tokens: ['--spacing-3'], unresolved: false },
    { className: 'shadow-edge', tokens: ['--shadow-edge'], unresolved: false }
  ]);
  assert.deepEqual(facts(values.inlineNested), [
    { className: 'py-2', tokens: ['--spacing-2'], unresolved: false },
    { className: 'rounded-md', tokens: ['--radius-md'], unresolved: false },
    { className: 'font-sans', tokens: ['--font-sans'], unresolved: false }
  ]);
  for (const [actual, inline] of [
    ['string', 'inlineString'],
    ['template', 'inlineTemplate'],
    ['nested', 'inlineNested'],
    ['arrayMember', 'inlineArrayMember']
  ]) {
    assert.deepEqual(facts(values[actual]), facts(values[inline]), actual);
  }
  const shadow = button.anatomy.find(({ name }) => name === 'artifactShadowVariants');
  assert.deepEqual(facts(shadow.base), facts(values.inlineShadow));
});

test('--check accepts the current artifact without writing', () => {
  const before = readFileSync('packages/system/design-system.json', 'utf8');
  const result = spawnSync(process.execPath, ['scripts/build-artifact.mjs', '--check'], {
    encoding: 'utf8',
    timeout: 120_000
  });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, '');
  assert.equal(result.stderr, '');
  assert.equal(readFileSync('packages/system/design-system.json', 'utf8'), before);
});

test('Surface anatomy retains compound conditions and source-proven composition', () => {
  const artifact = read('packages/system/design-system.json');
  const { components } = artifact;
  const surface = components.find(({ name }) => name === 'Surface');
  const recipe = surface.anatomy.find(({ name }) => name === 'surfaceVariants');
  assert.ok(
    recipe.compounds.some(
      ({ conditions, classes }) =>
        conditions.elevation === '1' &&
        classes.some((id) => artifact.anatomyUtilities[id].tokens.includes('--shadow-elev-1'))
    )
  );
  const card = components.find(({ name }) => name === 'CommunityCard');
  assert.ok(card.surfaceUsage.some(({ arguments: args }) => args.includes("tone: 'surface-1'")));
});

test('CommunityCard publishes the scoped image part, four required inputs and fit recipe', () => {
  const { components } = read('packages/system/design-system.json');
  const card = components.find(({ name }) => name === 'CommunityCard');
  const mark = components.find(({ name }) => name === 'CommunityCardMark');
  const image = components.find(({ name }) => name === 'CommunityCardMarkImage');
  assert.ok(image);
  assert.equal(image.source, card.source);
  assert.ok(mark.parts.some(({ name }) => name === image.name));
  assert.deepEqual(
    image.props.map(({ name, type, required, default: value }) => [name, type, required, value]),
    [
      ['alt', 'string', true, null],
      ['height', 'number', true, null],
      ['src', 'string', true, null],
      ['width', 'number', true, null]
    ]
  );
  const fit = image.variants.find(({ name }) => name === 'communityCardMarkImageVariants')?.classes[0].split(' ');
  for (const utility of ['eg-community-card__mark-image', 'max-h-16', 'max-w-full', 'object-contain', 'shrink']) {
    assert.ok(fit?.includes(utility), utility);
  }
});

test('--check detects Button radius source drift without changing files', () => {
  const result = spawnSync(
    process.execPath,
    ['--import', './scripts/fixtures/design-system-artifact/radius-drift.mjs', 'scripts/build-artifact.mjs', '--check'],
    { encoding: 'utf8', timeout: 120_000 }
  );
  assert.equal(result.status, 1, result.stderr);
  assert.equal(result.stdout, '');
  assert.equal(result.stderr, 'design-system.json is stale; run pnpm artifact --write\n');
});

test('mixed known and unknown token references are explicitly unresolved', () => {
  const result = spawnSync(
    process.execPath,
    ['--import', './scripts/fixtures/design-system-artifact/mixed.mjs', 'scripts/build-artifact.mjs', '--write'],
    { encoding: 'utf8', timeout: 120_000, maxBuffer: 4_000_000 }
  );
  assert.equal(result.status, 0, result.stderr);
  const artifact = JSON.parse(result.stdout);
  const fact = artifact.anatomyUtilities.find(({ className }) => className.includes('--unknown-mixed'));
  assert.deepEqual(fact.tokens, ['--shadow-edge']);
  assert.equal(fact.unresolved, true);
});

test('shipped system JSON siblings stay strictly below one MiB each', () => {
  const root = new URL('../packages/system/', import.meta.url);
  const manifest = JSON.parse(readFileSync(new URL('package.json', root), 'utf8'));
  const shipped = ['package.json'];
  for (const entry of manifest.files) {
    if (entry.endsWith('.json')) {
      shipped.push(entry);
    } else if (statSync(new URL(entry, root)).isDirectory()) {
      shipped.push(
        ...readdirSync(new URL(`${entry}/`, root), { recursive: true })
          .filter((path) => path.endsWith('.json'))
          .map((path) => `${entry}/${path}`)
      );
    }
  }
  for (const path of shipped.filter((path) => path !== 'design-system.json')) {
    const bytes = readFileSync(new URL(path, root));
    assert.ok(bytes.length < 1_048_576, `${path}: ${bytes.length} bytes must be below 1 MiB`);
  }
});

test('anatomy utilities are shared and the artifact stays below one MiB', () => {
  const bytes = readFileSync(new URL('../packages/system/design-system.json', import.meta.url));
  assert.ok(bytes.length < 1_048_576, `design-system.json: ${bytes.length} bytes must be below 1 MiB`);
  const artifact = JSON.parse(bytes);
  assert.equal(
    new Set(artifact.anatomyUtilities.map(({ className }) => className)).size,
    artifact.anatomyUtilities.length
  );
  assert.ok(artifact.components.find(({ name }) => name === 'Button').anatomy[0].base.every(Number.isInteger));
});

test('all L9 naming types retain their source and owner', () => {
  const artifact = read('packages/system/design-system.json');
  const usages = read('skills/_shared/prop-naming.json').flatMap((entry) => entry.usages);
  // Explicit owner inventory: the independent oracle for the builder's owner inference.
  // Every registry naming type must appear here, so a new type requires a reviewed owner.
  const owners = new Map([
    ['BreadcrumbItem', 'Breadcrumb'],
    ['CalendarGridEntry', 'CalendarGrid'],
    ['CarouselItem', 'Carousel'],
    ['ChipGroupOption', 'ChipGroup'],
    ['ColorSwatchGroupOption', 'ColorSwatchGroup'],
    ['CommandPaletteItem', 'CommandPalette'],
    ['FooterNavigationItem', 'FooterNavigation'],
    ['GaugeGroupRing', 'GaugeGroup'],
    ['LanguageSwitcherItem', 'LanguageSwitcher'],
    ['MenuEntry', 'Menu'],
    ['MenuSubmenuItem', 'Menu'],
    ['NavListAction', 'NavList'],
    ['SelectTileOption', 'SelectTile'],
    ['SocialLinkItem', 'SocialLinks'],
    ['TabBarItem', 'TabBar'],
    ['TerminalCardRow', 'TerminalCard'],
    ['Toast', 'Toast'],
    ['TopBarMobileNavigation', 'TopBar']
  ]);
  // Naming types are the registry usages whose component is not a public component export.
  const publicNames = new Set(artifact.components.map(({ name }) => name));
  const registryTypes = [...new Set(usages.map(({ component }) => component))]
    .filter((name) => !publicNames.has(name))
    .sort();
  assert.ok(registryTypes.length > 0);
  assert.deepEqual(artifact.types.map(({ name }) => name).sort(), registryTypes);
  assert.deepEqual([...owners.keys()].sort(), registryTypes);
  for (const entry of artifact.types) {
    assert.equal(entry.owner, owners.get(entry.name), entry.name);
    const sources = usages.filter((usage) => usage.component === entry.name).map((usage) => usage.source.path);
    assert.ok(sources.length > 0);
    assert.ok(
      sources.every((source) => source === entry.source),
      entry.name
    );
    assert.ok(existsSync(resolve(entry.source)), entry.source);
  }
});

test('--check rejects stale artifact bytes without modifying the worktree', () => {
  const result = spawnSync(
    process.execPath,
    ['--import', './scripts/fixtures/design-system-artifact/stale.mjs', 'scripts/build-artifact.mjs', '--check'],
    { encoding: 'utf8', timeout: 120_000 }
  );
  assert.equal(result.status, 1, result.stderr);
  assert.equal(result.stdout, '');
  assert.equal(result.stderr, 'design-system.json is stale; run pnpm artifact --write\n');
});

test('--check detects a part removed from source without writing the artifact', () => {
  const before = readFileSync('packages/system/design-system.json', 'utf8');
  const result = spawnSync(
    process.execPath,
    ['--import', './scripts/fixtures/design-system-artifact/removed-part.mjs', 'scripts/build-artifact.mjs', '--check'],
    { encoding: 'utf8', timeout: 120_000 }
  );
  assert.equal(result.status, 1, result.stderr);
  assert.equal(result.stdout, '');
  assert.equal(result.stderr, 'design-system.json is stale; run pnpm artifact --write\n');
  assert.equal(readFileSync('packages/system/design-system.json', 'utf8'), before);
});

test('the generator publishes only authored scope rows and preserves byte-identical default facts', () => {
  const path = 'packages/tokens/src/theme.css';
  const selector = ':root[data-eg-register="pulso"]';
  const source = readFileSync(path, 'utf8').split(selector)[0];
  const fixture = `${source}
    ${selector} { --z-scoped: var(--color-bg-canvas); --color-bg-canvas: var(--color-primitive-black); }
    @supports not (color: color-mix(in srgb, black, transparent)) {
      ${selector} { --z-scoped: var(--color-surface-1); }
    }`;
  const result = artifactWithFiles(new Map([[path, fixture]]));
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, '');
  const candidate = JSON.parse(result.stdout);
  assert.equal(candidate.schemaVersion, '1.0.0');
  assert.deepEqual(candidate.tokenScopes, [
    {
      selector,
      overrides: [
        { name: '--color-bg-canvas', value: 'var(--color-primitive-black)' },
        { name: '--z-scoped', value: 'var(--color-bg-canvas)' }
      ]
    }
  ]);
  const base = artifactWithFiles(new Map([[path, source]]));
  assert.equal(base.status, 0, base.stderr);
  assert.equal(base.stderr, '');
  assert.ok(!Object.hasOwn(JSON.parse(base.stdout), 'tokenScopes'));
  const rowTypography = [
    ['--text-row-description', '13px'],
    ['--text-row-description--font-weight', '400'],
    ['--text-row-description--line-height', '1.45'],
    ['--text-row-label', '15px'],
    ['--text-row-label--font-weight', '500'],
    ['--text-row-label--line-height', '1.35']
  ].map(([name, value]) => ({ name, value, group: 'theme' }));
  const isRowToken = ({ name }) => rowTypography.some((row) => row.name === name);
  const microTypography = [
    ['--text-micro', '10px'],
    ['--text-micro--font-weight', '600'],
    ['--text-micro--letter-spacing', '-0.08em'],
    ['--text-micro--line-height', '1.2']
  ].map(([name, value]) => ({ name, value, group: 'theme' }));
  const isMicroToken = ({ name }) => /^--text-micro(?:--|$)/.test(name);
  const isLayerToken = ({ name }) => name.startsWith('--z-index-');
  const brandInk = { name: '--color-primitive-red-250', value: '#FF7A93', group: 'theme' };
  const isBrandInk = ({ name }) => name === brandInk.name;
  const layers = extractGroupedDeclarations(source)
    .filter(isLayerToken)
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const overlayFallback = { name: '--color-surface-overlay', value: 'var(--color-surface-2)', group: 'theme' };
  for (const artifact of [candidate, JSON.parse(base.stdout), read('packages/system/design-system.json')]) {
    assert.deepEqual(artifact.tokens.filter(isRowToken), rowTypography);
    assert.deepEqual(artifact.tokens.filter(isMicroToken), microTypography);
    assert.deepEqual(artifact.tokens.filter(isLayerToken), layers);
    assert.deepEqual(artifact.tokens.filter(isBrandInk), [brandInk]);
    assert.deepEqual(
      artifact.tokens.filter(({ name }) => name === overlayFallback.name),
      [overlayFallback],
      '#728: the default fact is the solid fallback, not the conditional 93% fill'
    );
    // #752 adds four micro rows, independently asserted above.
    assert.equal(artifact.tokens.length, 325 + layers.length);
    // Exact 314 sorted default rows, independent of checkout history. After the var-based
    // --shadow-focus pin (Pulso T2b), #728 changes only --color-surface-overlay (theme):
    // rgba(35, 36, 40, 0.84) → var(--color-surface-2). Scoped overlay inks are not default facts.
    const original = artifact.tokens.filter(
      (row) => !isRowToken(row) && !isMicroToken(row) && !isLayerToken(row) && !isBrandInk(row)
    );
    assert.equal(
      createHash('sha256').update(JSON.stringify(original)).digest('hex'),
      'a7e9dc4411d134d41e9a52d6b69aac3ecd784ffe03f9846a4d8ebdc6811add49'
    );
  }
});

test('the website scale, width and motto measure are scope facts, never new or revalued app tokens', () => {
  const artifact = read('packages/system/design-system.json');
  const source = extractTokenDeclarations(readFileSync('packages/tokens/src/theme.css', 'utf8')).filter(
    ({ conditions }) => conditions.every((condition) => condition === COLOR_MIX_SUPPORT)
  );
  const scope = artifact.tokenScopes.find(({ selector }) => selector === PULSO_SELECTOR);
  assert.ok(scope);
  // #780 indexes the supported Pulso canvas mix, not the solid no-mix fallback.
  assert.equal(scope.overrides.length, 93);
  assert.deepEqual(
    scope.overrides.filter(({ name }) => name === '--color-surface-overlay'),
    [{ name: '--color-surface-overlay', value: 'color-mix(in srgb, var(--color-bg-canvas) 93%, transparent)' }]
  );
  // #698: four owner-approved Pulso-scoped tokens (L3, L4); scope facts that never reach the app token list.
  for (const [name, value] of Object.entries({
    '--color-bg-pulso-icon-button': 'rgba(255, 255, 255, .03)',
    '--text-pulso-nav-link': '15px',
    '--text-pulso-nav-link--font-weight': '600',
    '--size-pulso-dock-row-min': '41px'
  })) {
    assert.equal(scope.overrides.find((entry) => entry.name === name)?.value, value, name);
    assert.ok(!artifact.tokens.some((entry) => entry.name === name), name);
  }
  const posterShadow = '--shadow-pulso-tip-poster';
  assert.equal(scope.overrides.find(({ name }) => name === posterShadow)?.value, '0 20px 50px 0 rgba(0, 0, 0, .6)');
  assert.ok(!artifact.tokens.some(({ name }) => name === posterShadow));
  assert.equal(
    scope.overrides.some(({ name }) => name === '--color-ambient-bg'),
    false
  );
  assert.equal(artifact.tokens.find(({ name }) => name === '--color-ambient-bg')?.value, '#060103');
  assert.equal(scope.overrides.find(({ name }) => name === '--container-footer-motto')?.value, '18ch');
  assert.ok(!artifact.tokens.some(({ name }) => name === '--container-footer-motto'));
  assert.equal(scope.overrides.filter(({ name }) => name.startsWith('--text-')).length, 31);
  for (const { name, value } of scope.overrides) {
    assert.equal(source.find((entry) => entry.selector === PULSO_SELECTOR && entry.name === name)?.value, value, name);
  }
  for (const [name, app, pulso] of [
    ['--color-fg-brand-raised', 'var(--color-primitive-red-neon)', 'var(--color-primitive-red-250)'],
    ['--color-surface-2', 'var(--color-primitive-graphite-850)', '#2C1119'],
    ['--content-max', '1024px', '1200px'],
    ['--text-body-default', '12.8px', '16px'],
    ['--text-title-section', 'clamp(32px, 4.48vw, 51.2px)', 'clamp(40px, 5.6vw, 64px)']
  ]) {
    assert.equal(artifact.tokens.find((entry) => entry.name === name)?.value, app, name);
    assert.equal(scope.overrides.find((entry) => entry.name === name)?.value, pulso, name);
  }
});

test('artifact schema and total ordering match the contract', () => {
  const artifact = read('packages/system/design-system.json');
  const keys = (item, expected) => assert.deepEqual(Object.keys(item).sort(), expected.slice().sort());
  const sorted = (items, key) =>
    assert.deepEqual(
      items.map((item) => item[key]),
      items.map((item) => item[key]).sort()
    );
  keys(artifact, [
    'name',
    'assets',
    'schemaVersion',
    'packages',
    'catalog',
    'components',
    'anatomyUtilities',
    'typographyRoles',
    'compositionRecipes',
    'types',
    'tokens',
    ...(artifact.tokenScopes ? ['tokenScopes'] : []),
    'materialRecipes',
    'propNaming'
  ]);
  for (const scope of artifact.tokenScopes ?? []) {
    keys(scope, ['selector', 'overrides']);
    sorted(scope.overrides, 'name');
    assert.ok(scope.overrides.length > 0);
    for (const entry of scope.overrides) {
      keys(entry, ['name', 'value']);
    }
  }
  if (artifact.tokenScopes) {
    sorted(artifact.tokenScopes, 'selector');
  }
  assert.match(artifact.schemaVersion, /^\d+\.\d+\.\d+$/);
  const optional = {
    components: ['classNameAllows', 'summary'],
    catalog: ['status', 'exports', 'replacement', 'specPath', 'legacyName'],
    propNaming: ['meaning', 'aliases']
  };
  for (const [field, key, fields] of [
    ['packages', 'name', ['name', 'version']],
    ['catalog', 'name', ['name', 'level', 'package', 'radix', 'composes', 'action', 'available', 'surface']],
    [
      'components',
      'name',
      [
        'name',
        'package',
        'source',
        'props',
        'variants',
        'parts',
        'anatomy',
        'layout',
        'surfaceUsage',
        'composedOf',
        'surface'
      ]
    ],
    ['types', 'name', ['name', 'owner', 'source']],
    ['tokens', 'name', ['name', 'value', 'group']],
    ['materialRecipes', 'id', ['id', 'semantics', 'tokens']],
    ['propNaming', 'id', ['id', 'name', 'status', 'components']]
  ]) {
    sorted(artifact[field], key);
    for (const item of artifact[field]) {
      keys(item, [...fields, ...(optional[field] ?? []).filter((key) => Object.hasOwn(item, key))]);
    }
  }
  for (const item of artifact.components) {
    if (Object.hasOwn(item, 'classNameAllows')) {
      assert.ok(item.classNameAllows.length > 0);
      assert.deepEqual(item.classNameAllows, [...new Set(item.classNameAllows)].sort());
    }
    sorted(item.parts, 'name');
    for (const part of item.parts) {
      keys(part, ['name', 'source', 'description', 'children']);
    }
    sorted(item.props, 'name');
    sorted(item.variants, 'name');
    for (const prop of item.props) {
      keys(prop, [
        'name',
        'type',
        'required',
        'default',
        'description',
        'deprecated',
        ...(Object.hasOwn(prop, 'values') ? ['values'] : [])
      ]);
    }
    for (const variant of item.variants) {
      keys(variant, ['name', 'classes']);
    }
  }
  assert.throws(() => keys({ ...artifact, unexpected: true }, Object.keys(artifact)));
});

test('every catalog availability is joined to the correct package exports', () => {
  const artifact = read('packages/system/design-system.json');
  const catalog = read('docs/catalog.json').filter((row) => row.destino === 'ui');
  const exports = new Set(artifact.components.map((entry) => `${entry.package}:${entry.name}`));
  const expected = catalog
    .map((row) => ({
      name: row.nombre,
      package: `@egdev/${row.destino}`,
      available: row.nombre.split(/\s*\/\s*/).every((name) => exports.has(`@egdev/${row.destino}:${name}`))
    }))
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const actual = artifact.catalog.map(({ name, package: pkg, available }) => ({ name, package: pkg, available }));
  assert.deepEqual(actual, expected);
  assert.throws(() =>
    assert.deepEqual([{ ...actual[0], available: !actual[0].available }, ...actual.slice(1)], expected)
  );
});

test('naming usages resolve and recipes are present', () => {
  const artifact = read('packages/system/design-system.json');
  const registry = read('skills/_shared/prop-naming.json');
  const names = new Set([...artifact.components, ...artifact.types].map(({ name }) => name));
  for (const { usages } of registry) {
    for (const usage of usages) {
      assert.ok(names.has(usage.component), `Missing ${usage.component}`);
    }
  }
  assert.ok(artifact.materialRecipes.length > 0);
});

test('public output tracks exports, sources, catalog, recipes and token declarations', () => {
  const artifact = read('packages/system/design-system.json');
  const expectedTokens = extractGroupedDeclarations(
    readFileSync(new URL('../packages/tokens/src/theme.css', import.meta.url), 'utf8')
  );
  const sorted = (items) => [...items].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const assertTokens = (candidate) => assert.deepEqual(candidate.tokens, sorted(expectedTokens));
  assertTokens(artifact);
  assert.throws(() => assertTokens({ ...artifact, tokens: artifact.tokens.slice(1) }));
  const catalog = read('docs/catalog.json').filter((row) => row.destino === 'ui');
  const assertCatalog = (candidate) =>
    assert.deepEqual(candidate.catalog.map((row) => row.name).sort(), catalog.map((row) => row.nombre).sort());
  assertCatalog(artifact);
  assert.throws(() => assertCatalog({ ...artifact, catalog: artifact.catalog.slice(1) }));
  const { program, checker, barrel } = uiTypeChecker();
  const names = checker
    .getExportsOfModule(checker.getSymbolAtLocation(program.getSourceFile(barrel)))
    .filter((item) => {
      const target = item.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(item) : item;
      return Boolean(target.flags & ts.SymbolFlags.Value);
    })
    .map((item) => item.name)
    .sort();
  const assertExports = (candidate) => assert.deepEqual(candidate.components.map((entry) => entry.name).sort(), names);
  assertExports(artifact);
  assert.throws(() => assertExports({ ...artifact, components: artifact.components.slice(1) }));
  for (const entry of artifact.types) {
    assert.ok(existsSync(resolve(entry.source)), entry.source);
  }
  const material = readFileSync(new URL('../docs/MATERIAL.md', import.meta.url), 'utf8').toLowerCase();
  const tokens = new Set(artifact.tokens.map((entry) => entry.name));
  for (const recipe of artifact.materialRecipes) {
    assert.ok(material.includes(recipe.id.toLowerCase()), recipe.id);
    for (const token of recipe.tokens) {
      assert.ok(tokens.has(token), token);
    }
  }
});

test('own props match docgen for every exported props alias and reject removal or type drift', () => {
  const artifact = read('packages/system/design-system.json');
  const config = ts.readConfigFile(resolve('tsconfig.json'), ts.sys.readFile);
  const options = ts.parseJsonConfigFileContent(config.config, ts.sys, process.cwd()).options;
  const virtualPath = resolve('__artifact_props_test__.ts');
  const sourceText = artifact.components
    .map((component, index) =>
      component.source.endsWith('/types.ts')
        ? `declare const p${index}: import('./${component.source.replace(/\.ts$/, '')}').${component.name}Props;`
        : ''
    )
    .join('\n');
  const host = ts.createCompilerHost(options);
  const getSource = host.getSourceFile.bind(host);
  host.getSourceFile = (file, version, ...rest) =>
    file === virtualPath ? ts.createSourceFile(file, sourceText, version, true) : getSource(file, version, ...rest);
  const program = ts.createProgram([virtualPath], options, host);
  const checker = program.getTypeChecker();
  const parser = new docgen.Parser(program, {
    shouldIncludePropTagMap: true,
    savePropValueAsString: true,
    shouldExtractLiteralValuesFromEnum: true,
    shouldRemoveUndefinedFromOptional: true
  });
  let checked = 0;
  for (const statement of program.getSourceFile(virtualPath).statements) {
    if (!ts.isVariableStatement(statement)) {
      continue;
    }
    for (const declaration of statement.declarationList.declarations) {
      const index = Number(declaration.name.getText().slice(1));
      const component = artifact.components[index];
      const actual = Object.values(parser.getPropsInfo(checker.getSymbolAtLocation(declaration.name)))
        .filter(
          (prop) =>
            (!prop.parent || resolve(prop.parent.fileName) === resolve(component.source)) &&
            !(component.name === 'Chip' && ['type', 'aria-pressed'].includes(prop.name))
        )
        .map((prop) => ({
          name: prop.name,
          type: prop.type.name,
          required: prop.required,
          default: prop.defaultValue?.value ?? null
        }))
        .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
      const observed = component.props.map(({ name, type, required, default: value }) => ({
        name,
        type,
        required,
        default: value
      }));
      // Literal-union member order depends on the TypeScript program the extractor sees; compare it order-insensitively.
      const unionOrderFree = (props) =>
        props.map((prop) => ({
          ...prop,
          type: prop.type.replace(/"[^"]*"(?:\s*\|\s*"[^"]*")+/g, (union) =>
            union
              .split(/\s*\|\s*/)
              .sort()
              .join(' | ')
          )
        }));
      assert.deepEqual(unionOrderFree(observed), unionOrderFree(actual), component.name);
      if (actual.length) {
        assert.throws(() => assert.deepEqual(observed.slice(1), actual));
        assert.throws(() => assert.deepEqual([{ ...observed[0], type: 'changed' }, ...observed.slice(1)], actual));
        checked++;
      }
    }
  }
  assert.ok(checked > 0);
});

const headingTypes = 'packages/ui/src/primitives/text/types.ts';
const propValues = (artifact, component, name) =>
  artifact.components.find((entry) => entry.name === component).props.find((prop) => prop.name === name).values;

test('enum values are complete, typed and sorted independently of recipe axes', () => {
  const artifact = read('packages/system/design-system.json');
  const { program, checker } = uiTypeChecker();
  let enumCount = 0;
  let axisCount = 0;
  for (const component of artifact.components) {
    const source = program.getSourceFile(resolve(component.source));
    const module = source && checker.getSymbolAtLocation(source);
    const alias =
      module && checker.getExportsOfModule(module).find((symbol) => symbol.name === `${component.name}Props`);
    const type = alias && checker.getDeclaredTypeOfSymbol(alias);
    for (const prop of component.props) {
      const label = `${component.name}.${prop.name}`;
      if (prop.type !== 'enum') {
        assert.ok(!Object.hasOwn(prop, 'values'), label);
        continue;
      }
      enumCount++;
      const declared = checker.getTypeOfPropertyOfType(type, prop.name);
      const literals = (declared.isUnion() ? declared.types : [declared]).filter(
        (member) => !(member.flags & ts.TypeFlags.Undefined)
      );
      assert.ok(
        literals.length && literals.every((member) => member.isStringLiteral() || member.isNumberLiteral()),
        label
      );
      const expected = [...new Set(literals.map(({ value }) => value))];
      const numbers = expected.filter((value) => typeof value === 'number').sort((a, b) => a - b);
      const strings = expected.filter((value) => typeof value === 'string').sort();
      assert.deepEqual(prop.values, [...numbers, ...strings], label);
      const axes = component.anatomy.flatMap((recipe) => Object.keys(recipe.variants?.[prop.name] ?? {}));
      if (axes.length) {
        axisCount++;
        const stringsOfValues = new Set(prop.values.map(String));
        assert.ok(
          axes.every((value) => stringsOfValues.has(value)),
          label
        );
      }
    }
  }
  // #776 adds three enums that are also recipe axes: Table alignment, Kbd size, and ShortcutRecorder size.
  assert.equal(enumCount, 178);
  assert.equal(axisCount, 99);
  assert.deepEqual(propValues(artifact, 'ColorSwatchGroup', 'size'), ['md', 'sm']);
  assert.deepEqual(propValues(artifact, 'GaugeGroup', 'density'), ['compact', 'default']);
  assert.deepEqual(propValues(artifact, 'Heading', 'level'), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(propValues(artifact, 'Text', 'variant'), [
    'body',
    'body-large',
    'display',
    'eyebrow',
    'hero',
    'inverse',
    'lede',
    'section',
    'show'
  ]);
});

test('the generator rejects a non-literal member of a docgen enum', () => {
  const source = readFileSync(headingTypes, 'utf8');
  const required = source.replace('level?: HeadingLevel;', 'level: HeadingLevel | undefined;');
  assert.notEqual(required, source);
  const result = artifactWithFiles(new Map([[headingTypes, required]]));
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /Error: Enum prop Heading\.level has a non-literal member: [^\n]*undefined/);
});

test('adding an enum literal publishes it and makes --check reject the previous bytes', () => {
  const source = readFileSync(headingTypes, 'utf8');
  const moreValues = source.replace('5 | 6;', "5 | 6 | -2 | 10 | 'a' | 'Z';");
  assert.notEqual(moreValues, source);
  const files = new Map([[headingTypes, moreValues]]);
  const current = artifactWithFiles(files);
  assert.equal(current.status, 0, current.stderr);
  assert.equal(current.stderr, '');
  const checked = artifactWithFiles(files, '--check');
  assert.deepEqual(
    [checked.status, checked.stdout, checked.stderr],
    [1, '', 'design-system.json is stale; run pnpm artifact --write\n']
  );
  assert.deepEqual(propValues(JSON.parse(current.stdout), 'Heading', 'level'), [-2, 1, 2, 3, 4, 5, 6, 10, 'Z', 'a']);
});

test('component summaries are the first documented sentence of PascalCase exports', () => {
  const { components } = read('packages/system/design-system.json');
  const { program, checker, barrel } = uiTypeChecker();
  const exports = checker.getExportsOfModule(checker.getSymbolAtLocation(program.getSourceFile(barrel)));
  const documentation = (symbol) => {
    const target = symbol?.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
    return target ? ts.displayPartsToString(target.getDocumentationComment(checker)).trim() : '';
  };
  const undocumented = [];
  for (const component of components) {
    const label = component.name;
    if (!/^[A-Z]/.test(label)) {
      assert.ok(!Object.hasOwn(component, 'summary'), label);
      continue;
    }
    const value = exports.find(({ name }) => name === label);
    const module = checker.getSymbolAtLocation(program.getSourceFile(resolve(component.source)));
    const props = checker.getExportsOfModule(module).find(({ name }) => name === `${label}Props`);
    const docs = documentation(value) || documentation(props);
    if (!docs) {
      assert.ok(!Object.hasOwn(component, 'summary'), label);
      undocumented.push(label);
      continue;
    }
    const expected = docs
      .split(/\s+/)
      .join(' ')
      .split(/(?<=[.!?]) /, 1)[0];
    assert.equal(component.summary, expected, label);
    assert.ok(component.summary.length <= 200, label);
  }
  assert.deepEqual(undocumented, ['Slot', 'Slottable']);
});

test('the generator rejects a 201-character first sentence instead of truncating the summary', () => {
  const path = 'packages/ui/src/primitives/text/Heading.tsx';
  const source = readFileSync(path, 'utf8');
  const long = source.replace(/\/\*\*[\s\S]*?\*\//, `/** ${'x'.repeat(200)}. */`);
  assert.notEqual(long, source);
  const result = artifactWithFiles(new Map([[path, long]]));
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /Error: Component summary for Heading exceeds 200 characters \(201\)/);
});

test('catalog status accounts for every unavailable row and keeps each legacy name', () => {
  const { catalog, components } = read('packages/system/design-system.json');
  const source = read('docs/catalog.json')
    .filter((row) => row.destino === 'ui')
    .sort((a, b) => (a.nombre < b.nombre ? -1 : a.nombre > b.nombre ? 1 : 0));
  const replacementRecords = new Map([
    ['GaugeDock', ['docs/components/gauge-dock/RETIRED.md', ['GaugeGroup', 'MeterRow']]],
    ['HoverCard', ['docs/components/hover-card/RETIRED.md', ['Popover']]],
    ['ModuleRail', ['docs/components/module-rail/RETIRED.md', ['Sidebar', 'NavList']]]
  ]);
  const names = new Set(components.map(({ name }) => name));
  assert.equal(catalog.length, source.length);
  for (const [index, row] of catalog.entries()) {
    const { actual, nombre, nivel, accion } = source[index];
    const legacy = actual !== '—' && actual !== nombre ? { legacyName: actual } : {};
    assert.equal(row.name, nombre);
    const familyPattern = new RegExp(`^(?:${nombre}[A-Z]|use${nombre}$)`);
    const family = [...names].filter((name) => familyPattern.test(name)).sort();
    const record = replacementRecords.get(nombre);
    const enrichment = {};
    if (!row.available) {
      if (record) {
        const [specPath, replacement] = record;
        assert.ok(existsSync(specPath));
        assert.ok(replacement.every((name) => names.has(name)));
        Object.assign(enrichment, { status: 'retired', specPath, replacement });
      } else if (family.length) {
        Object.assign(enrichment, { status: 'family', exports: family });
      } else if (nivel === 'recipe') {
        enrichment.status = 'composition';
      } else {
        assert.equal(accion, 'absorber', nombre);
        enrichment.status = 'absorbed';
      }
    }
    const published = Object.fromEntries(
      Object.entries(row).filter(([key]) =>
        ['status', 'exports', 'replacement', 'specPath', 'legacyName'].includes(key)
      )
    );
    assert.deepEqual(published, { ...legacy, ...enrichment }, nombre);
  }
  assert.equal(catalog.filter((row) => Object.hasOwn(row, 'status')).length, 14);
  assert.equal(catalog.filter((row) => Object.hasOwn(row, 'legacyName')).length, 21);
});

const catalogSource = 'docs/catalog.json';
const hoverCardRecord = 'docs/components/hover-card/RETIRED.md';
for (const [label, path, source, error] of [
  [
    'an unclassified unavailable row',
    catalogSource,
    JSON.stringify([
      ...read(catalogSource),
      { nombre: 'UnbuiltFixture', destino: 'ui', nivel: 'atom', compone: '—', surface: 'common' }
    ]),
    /Error: Unclassified unavailable catalog row: UnbuiltFixture/
  ],
  [
    'a retirement record without a replacement line',
    hoverCardRecord,
    '# HoverCard — retired\n',
    /Error: Missing or invalid \*\*Replacement:\*\* line in docs\/components\/hover-card\/RETIRED\.md/
  ],
  [
    'a retirement replacement that is not exported',
    hoverCardRecord,
    '**Replacement:** `UnbuiltFixture`\n',
    /Error: Non-exported component: UnbuiltFixture/
  ],
  [
    'a retirement record for an available component',
    'docs/components/button/RETIRED.md',
    '**Replacement:** `IconButton`\n',
    /Error: Exported component Button has a retirement record: docs\/components\/button\/RETIRED\.md/
  ]
]) {
  test(`catalog rejects ${label}`, () => {
    const result = artifactWithFiles(new Map([[path, source]]));
    assert.equal(result.status, 1, result.stderr);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, error);
  });
}

const registrySource = 'skills/_shared/prop-naming.json';

test('prop naming publishes registry meanings verbatim and omits empty aliases', () => {
  const { propNaming } = read('packages/system/design-system.json');
  const registry = new Map(read(registrySource).map((row) => [row.id, row]));
  assert.equal(propNaming.length, registry.size);
  for (const row of propNaming) {
    const { meaning, aliases } = registry.get(row.id);
    assert.equal(row.meaning, meaning, row.id);
    if (aliases.length) {
      assert.deepEqual(row.aliases, [...aliases].sort(), row.id);
    } else {
      assert.ok(!Object.hasOwn(row, 'aliases'), row.id);
    }
    assert.ok(!Object.hasOwn(row, 'whenToUse') && !Object.hasOwn(row, 'avoid'), row.id);
  }
});

test('prop naming publishes non-empty alias lists in code-unit order', () => {
  const registry = read(registrySource);
  const id = 'field-message-content';
  const convention = registry.find((row) => row.id === id);
  convention.aliases = ['aFixtureAlias', 'ZFixtureAlias'];
  const result = artifactWithFiles(new Map([[registrySource, JSON.stringify(registry)]]));
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, '');
  const row = JSON.parse(result.stdout).propNaming.find((item) => item.id === id);
  assert.deepEqual(row.aliases, ['ZFixtureAlias', 'aFixtureAlias']);
  assert.equal(row.meaning, convention.meaning);
});

test('artifact contains the complete token source', () => {
  const artifact = read('packages/system/design-system.json');
  const source = extractGroupedDeclarations(
    readFileSync(new URL('../packages/tokens/src/theme.css', import.meta.url), 'utf8')
  );
  assert.ok(source.length > 0);
  assert.equal(artifact.tokens.length, source.length);
  assert.equal(new Set(artifact.tokens.map(({ name }) => name)).size, source.length);
  assert.deepEqual(new Set(artifact.tokens.map(({ group }) => group)), new Set(['theme', 'root', 'inline']));
  assert.deepEqual(new Set(source.map(({ group }) => group)), new Set(['theme', 'root', 'inline']));
});

test('the Logo drift fixture targets text present in the artwork', () => {
  const source = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
  const [, needle] =
    source('scripts/fixtures/design-system-artifact/logo-drift.mjs').match(/\.replace\('([^']+)'/) ?? [];
  assert.ok(needle, 'fixture replace target not found');
  assert.ok(source('packages/ui/src/atoms/logo/logo-artwork.ts').includes(needle), `artwork lacks ${needle}`);
});
