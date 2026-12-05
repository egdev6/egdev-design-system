import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('./m3-audit-prepass.mjs', import.meta.url));
const src = 'packages/ui/src';
const chip = `${src}/atoms/audit-chip`;
const exceptions = 'scripts/m3-audit-prepass.exceptions.json';
const compiled = `${src}/styles/compiled.css`;
const artifact = 'packages/system/design-system.json';
const usage = 'Usage: node scripts/m3-audit-prepass.mjs [--json] [--unit <Name>]\n';
const base = {
  [`${src}/index.ts`]: "export * from './atoms/audit-chip';\n",
  [`${src}/lib/cn.ts`]: "export const cn = (...args: string[]) => args.join(' ');\n",
  [`${chip}/index.ts`]: "export { AuditChip } from './AuditChip';\n",
  [`${chip}/types.ts`]: [
    "import { cva } from 'class-variance-authority';",
    "export const variants = cva('eg-audit-chip p-3 z-2 text-[var(--color-ink)]');"
  ].join('\n'),
  [`${chip}/useAuditChip.ts`]: [
    "import { cn } from '../../lib/cn';",
    "import { variants } from './types';",
    'export const useAuditChip = (className?: string) => ({ rootProps: { className: cn(variants(), className) } });'
  ].join('\n'),
  [`${chip}/AuditChip.tsx`]: [
    "import { useAuditChip } from './useAuditChip';",
    'export const AuditChip = ({ className }: { className?: string }) => {',
    '  const { rootProps } = useAuditChip(className);',
    '  return <div {...rootProps} />;',
    '};'
  ].join('\n'),
  [`${chip}/AuditChip.test.tsx`]: 'export const test = true;',
  [`${chip}/AuditChip.stories.tsx`]: [
    "import { AuditChip as Example } from './AuditChip';",
    "const meta = { title: 'Atoms/AuditChip', component: Example };",
    'export default meta;',
    'export const Default = {};'
  ].join('\n'),
  'packages/tokens/src/theme.css': '@theme { --color-ink: #000; --font-sans: sans-serif; --spacing: 0.25rem; }'
};

function fixture(t, changes = {}) {
  const cwd = mkdtempSync('/var/tmp/m3-audit-prepass-');
  t.after(() => rmSync(cwd, { force: true, recursive: true }));
  for (const [file, contents] of Object.entries({ ...base, ...changes })) {
    if (contents !== null) {
      const path = join(cwd, file);
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, contents);
    }
  }
  return cwd;
}

function tree(root) {
  function entries(dir) {
    return readdirSync(dir, { withFileTypes: true })
      .sort((a, b) => (a.name < b.name ? -1 : Number(a.name > b.name)))
      .map((entry) => {
        const path = join(dir, entry.name);
        return [entry.name, entry.isDirectory() ? entries(path) : readFileSync(path, 'utf8')];
      });
  }
  return entries(root);
}

function run(cwd, ...args) {
  const before = tree(cwd);
  const { status, stdout, stderr, error } = spawnSync(process.execPath, [cli, ...args], { cwd, encoding: 'utf8' });
  assert.ifError(error);
  assert.deepEqual(tree(cwd), before, 'every invocation leaves its inputs and directories unchanged');
  return { status, stdout, stderr };
}

function report(cwd, ...args) {
  const result = run(cwd, '--json', ...args);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, '');
  return JSON.parse(result.stdout);
}

function signals(document, rule) {
  return document.findings
    .filter((finding) => finding.rule === rule)
    .map(({ part, file, line, severity }) => [part, file, line, severity]);
}

test('resolves aliased and nested re-exports, including type-only stars, without discovering private units', (t) => {
  const cwd = fixture(t, {
    'tsconfig.json': '{"compilerOptions":{"paths":{"@units/*":["./packages/ui/src/atoms/*"]}}}',
    [`${src}/index.ts`]: [
      "export * from './public';",
      "export type * from './type-only';",
      "export { cn } from './lib/cn';"
    ].join('\n'),
    [`${src}/public.ts`]:
      "export { AuditChip as PublicChip, ChipPart, helper, SHAPE, variants } from '@units/audit-chip';\n",
    [`${src}/type-only.ts`]: "export { Private } from './atoms/private/Private';",
    [`${src}/atoms/private/Private.tsx`]: 'export const Private = () => <div />;',
    [`${chip}/index.ts`]: "export * from './parts';\nexport { helper, SHAPE, variants } from './types';",
    [`${chip}/types.ts`]: `${base[`${chip}/types.ts`]}\nexport const helper = 1;\nexport const SHAPE = 'private';`,
    [`${chip}/parts.ts`]: "export { AuditChip, ChipPart } from './AuditChip';",
    [`${chip}/AuditChip.tsx`]: `${base[`${chip}/AuditChip.tsx`]}\nexport const ChipPart = () => <span />;`,
    [`${chip}/AuditChip.stories.tsx`]: [
      "import { AuditChip as Example, ChipPart as ExamplePart } from './AuditChip';",
      'const meta = { component: Example, subcomponents: { ExamplePart } };',
      'export default meta;',
      'export const Default = {};'
    ].join('\n')
  });

  const actual = report(cwd);
  assert.deepEqual(
    actual.units.map(({ name, level, path, parts }) => [name, level, path, parts]),
    [['AuditChip', 'atoms', chip, ['ChipPart', 'PublicChip']]]
  );
  assert.deepEqual(signals(actual, 'public-export'), [
    [null, `${chip}/types.ts`, 3, 'candidate'],
    [null, `${chip}/types.ts`, 4, 'candidate']
  ]);
  assert.deepEqual(signals(actual, 'story-coverage'), []);
  assert.deepEqual(report(cwd, '--unit', 'PublicChip'), actual);
});

test('flags missing and comment-only or empty-export roles, and extra internal files, but not legitimate part files', (t) => {
  const cwd = fixture(t, {
    [`${chip}/AuditChip.test.tsx`]: '// No test yet',
    [`${chip}/types.ts`]: 'export {};',
    [`${chip}/useAuditChip.ts`]: null,
    [`${chip}/index.ts`]: "export { AuditChip } from './AuditChip';\nexport { ChipPart } from './ChipPart';",
    [`${chip}/ChipPart.tsx`]: "export const ChipPart = () => <span className='eg-chip-part' />;",
    [`${chip}/ChipPart.stories.tsx`]: "import { ChipPart } from './ChipPart';\nexport default { component: ChipPart };",
    [`${chip}/engine.ts`]: 'export const internal = 42;'
  });
  const result = report(cwd);
  assert.deepEqual(signals(result, 'file-role'), [
    [null, `${chip}/AuditChip.test.tsx`, 1, 'mismatch'],
    [null, `${chip}/types.ts`, 1, 'mismatch'],
    [null, `${chip}/useAuditChip.ts`, 1, 'mismatch']
  ]);
  assert.deepEqual(signals(result, 'extra-file'), [[null, `${chip}/engine.ts`, 1, 'candidate']]);
  assert.deepEqual(signals(result, 'story-coverage'), []);
});

test('distinguishes style and type syntax from comments, types, ARIA, and unrelated templates', (t) => {
  const source = `${chip}/AuditChip.tsx`;
  const cwd = fixture(t, {
    [`${chip}/index.ts`]: "export { AuditChip, ChipPart } from './AuditChip';\n",
    [source]: [
      "import { cva as make } from 'class-variance-authority';",
      "import { cn as merge } from '../../lib/cn';",
      "import { Root } from '@radix-ui/react-slot';",
      "import * as Toggle from '@radix-ui/react-toggle';",
      "import { Dialog } from 'radix-ui';",
      '// interface any id .is-text',
      "type Word = 'any';",
      'interface Found { color: any }',
      "const bad = make('eg-audit-chip p-[13px]', { defaultVariants: { tone: 'red' } });",
      'const label = `p-${42}`;',
      'export const AuditChip = () => <Toggle.Root aria-label={label} id="link" className={merge(bad(), `bg-${label}`, { "is-active": true })} />;',
      'export const ChipPart = () => <Root className="text-[13px]" data-state="active" />;'
    ].join('\n')
  });

  const actual = report(cwd);
  assert.deepEqual(signals(actual, 'ts-interface'), [[null, source, 8, 'mismatch']]);
  assert.deepEqual(signals(actual, 'ts-any'), [[null, source, 8, 'mismatch']]);
  assert.deepEqual(signals(actual, 'radix-import'), [
    [null, source, 3, 'mismatch'],
    [null, source, 5, 'mismatch']
  ]);
  assert.deepEqual(signals(actual, 'cva-location'), [[null, source, 9, 'mismatch']]);
  assert.deepEqual(signals(actual, 'dynamic-class'), [[null, source, 11, 'mismatch']]);
  assert.deepEqual(signals(actual, 'state-mirror'), [[null, source, 11, 'candidate']]);
  assert.deepEqual(signals(actual, 'cn-composition'), [['ChipPart', source, 12, 'candidate']]);
  assert.deepEqual(signals(actual, 'stable-root'), []);
  assert.deepEqual(signals(actual, 'id-selector'), []);
  assert.deepEqual(signals(actual, 'raw-spacing'), [[null, source, 9, 'candidate']]);
  assert.deepEqual(signals(actual, 'raw-font'), [[null, source, 12, 'candidate']]);
  assert.deepEqual(signals(actual, 'raw-color'), []);
  assert.deepEqual(signals(actual, 'story-coverage'), [['ChipPart', source, 12, 'candidate']]);
});

test('checks the rendered root rather than accepting a marker or cn() on a nested element', (t) => {
  const source = `${chip}/AuditChip.tsx`;
  const cwd = fixture(t, {
    [source]: [
      "import { cn } from '../../lib/cn';",
      'export const AuditChip = () => <div className="p-3"><span className={cn("eg-audit-chip")} /></div>;'
    ].join('\n')
  });
  assert.deepEqual(signals(report(cwd), 'stable-root'), [['AuditChip', source, 2, 'candidate']]);
  assert.deepEqual(signals(report(cwd), 'cn-composition'), [['AuditChip', source, 2, 'candidate']]);
});

test('audits authored CSS selectors and declarations using token families and local stacking bounds', (t) => {
  const css = `${chip}/audit-chip.css`;
  const extra = `${chip}/spare.css`;
  const cwd = fixture(t, {
    [css]: [
      '/* #comment { color: red !important; } */',
      '@layer components {',
      '  .eg-audit-chip[data-ticket="#text"] { color: var(--color-ink); padding: 1px; z-index: 9; }',
      '  #target, [id="other"] { color: #0af; padding: 13px 0; font: bold 1.3rem sans-serif; z-index: 10 !important; }',
      '  .eg-audit-chip.is-active { z-index: -10; background: url("#assets"); }',
      '  .bez \\#no-id { content: "#note !important"; }',
      '}',
      '.aside { color: currentColor; z-index: var(--z-index-overlay); }'
    ].join('\n'),
    [extra]: '/* no styles here */'
  });
  const actual = report(cwd);
  assert.deepEqual(signals(actual, 'id-selector'), [[null, css, 4, 'mismatch']]);
  assert.deepEqual(signals(actual, 'state-mirror'), [[null, css, 5, 'candidate']]);
  assert.deepEqual(signals(actual, 'raw-color'), [[null, css, 4, 'candidate']]);
  assert.deepEqual(signals(actual, 'raw-spacing'), [[null, css, 4, 'candidate']]);
  assert.deepEqual(signals(actual, 'raw-font'), [[null, css, 4, 'candidate']]);
  assert.deepEqual(signals(actual, 'raw-z-index'), [[null, css, 4, 'mismatch']]);
  assert.deepEqual(signals(actual, 'css-important'), [[null, css, 4, 'mismatch']]);
  assert.deepEqual(signals(actual, 'css-role'), [
    [null, css, 1, 'candidate'],
    [null, extra, 1, 'candidate']
  ]);
  assert.deepEqual(signals(actual, 'css-empty'), [[null, extra, 1, 'mismatch']]);
  assert.deepEqual(signals(actual, 'css-layer'), [[null, css, 8, 'candidate']]);
});

test('checks inline styles and arbitrary utilities while exact exceptions leave nearby violations visible', (t) => {
  const file = `${chip}/AuditChip.tsx`;
  const hook = `${chip}/useAuditChip.ts`;
  const css = `${chip}/audit-chip.css`;
  const marker = `'--eg-size': \`${'${size}'}px\``;
  const approved = [
    {
      rule: 'inline-style',
      file: hook,
      subject: marker,
      spec: 'docs/specs/audit-chip.md (v0.1)',
      reason: 'One numeric diameter.'
    },
    {
      rule: 'css-role',
      file: css,
      subject: 'stylesheet',
      spec: 'docs/specs/audit-chip.md (v0.1)',
      reason: 'Geometry only.'
    }
  ];
  const cwd = fixture(t, {
    [exceptions]: JSON.stringify(approved),
    [css]: '@layer components { .eg-audit-chip { z-index: 10; } }',
    [hook]: [
      'export const useAuditChip = (size: number) => ({',
      `  rootProps: { style: { ${marker}, color: '#123', '--eg-size-other': size } }`,
      '});'
    ].join('\n'),
    [file]: [
      "import { cn } from '../../lib/cn';",
      "import { useAuditChip } from './useAuditChip';",
      'export const AuditChip = ({ size = 8, style = {} }) => (',
      '  <div {...useAuditChip(size).rootProps} className={cn("eg-audit-chip p-[0px] gap-[1.25rem] font-[Arial] bg-[#123] z-[100] z-8 -z-10 z-auto z-overlay")}>',
      `    <span style={{ ${marker} }} />`,
      "    <i style={{ '--eg-size': '99px' }} />",
      '    <span style={style} />',
      '  </div>',
      ');'
    ].join('\n')
  });
  const actual = report(cwd);
  assert.deepEqual(signals(actual, 'inline-style'), [
    [null, file, 5, 'candidate'],
    [null, file, 6, 'candidate'],
    [null, hook, 2, 'candidate'],
    [null, hook, 2, 'mismatch']
  ]);
  assert.deepEqual(signals(actual, 'css-role'), []);
  assert.deepEqual(signals(actual, 'raw-spacing'), [[null, file, 4, 'candidate']]);
  assert.deepEqual(signals(actual, 'raw-font'), [[null, file, 4, 'candidate']]);
  assert.deepEqual(signals(actual, 'raw-color'), [
    [null, file, 4, 'candidate'],
    [null, hook, 2, 'candidate']
  ]);
  assert.deepEqual(signals(actual, 'raw-z-index'), [
    [null, file, 4, 'mismatch'],
    [null, css, 1, 'mismatch']
  ]);
});

test('checks Storybook declarations, artifact exposure, prop metadata, and production source registration', (t) => {
  const source = `${chip}/AuditChip.tsx`;
  const story = `${chip}/AuditChip.stories.tsx`;
  const types = `${chip}/types.ts`;
  const cwd = fixture(t, {
    [`${chip}/index.ts`]:
      "export { AuditChip, Shown, Hidden } from './AuditChip';\nexport type { AuditChipProps } from './types';",
    [source]: `${base[source]}\nexport const Shown = () => <b />;\nexport const Hidden = () => <i />;`,
    [story]: [
      "import { AuditChip as Example, Shown, Hidden } from './AuditChip';",
      'const meta = { component: Example };',
      'export default meta;',
      'const shown = <Shown />;',
      'const dead = <Hidden />;',
      'export const Composition = { render: () => <Example>{shown}</Example> };'
    ].join('\n'),
    [types]: [
      base[types],
      'export type AuditChipProps = {',
      '  /** @control text */',
      '  text: string;',
      '  inherited?: boolean;',
      '};'
    ].join('\n'),
    [compiled]: [
      '@source "../atoms/**/types.ts";',
      '@source not "../atoms/audit-chip/types.ts";',
      '@layer utilities { @tailwind utilities source(none); }'
    ].join('\n'),
    [artifact]: JSON.stringify({
      components: [{ package: '@egdev/ui', name: 'AuditChip', parts: [{ name: 'Shown' }] }]
    })
  });
  const actual = report(cwd);
  assert.deepEqual(signals(actual, 'story-coverage'), [['Hidden', source, 7, 'candidate']]);
  assert.deepEqual(signals(actual, 'artifact-export'), [['Hidden', source, 7, 'candidate']]);
  assert.deepEqual(signals(actual, 'prop-control'), [['AuditChip', types, 6, 'candidate']]);
  assert.deepEqual(signals(actual, 'cva-source'), [[null, types, 2, 'candidate']]);

  writeFileSync(join(cwd, compiled), '@source "../atoms/**/types.ts";\n@tailwind utilities source(none);');
  assert.deepEqual(signals(report(cwd), 'cva-source'), []);
});

test('a responsive token-backed fixture produces no findings; Markdown and JSON agree and findings are stable', (t) => {
  const clean = fixture(t);
  const cleanReport = report(clean);
  assert.equal(cleanReport.summary.units, 1);
  assert.equal(cleanReport.summary.parts, 1);
  assert.deepEqual(cleanReport.findings, []);
  const noisy = fixture(t, {
    [`${chip}/AuditChip.test.tsx`]: '',
    [`${chip}/extra.ts`]: 'export const extra = true;',
    [`${chip}/types.ts`]: 'interface Tag { value: any }'
  });
  const json = run(noisy, '--json');
  assert.deepEqual(run(noisy, '--json'), json);
  const actual = JSON.parse(json.stdout);
  assert.equal(json.status, 0);
  assert.equal(json.stderr, '');
  assert.deepEqual(actual.summary.bySeverity, { mismatch: 3, candidate: 2 });
  assert.deepEqual(
    actual.findings.map(({ rule }) => rule),
    ['file-role', 'stable-root', 'extra-file', 'ts-any', 'ts-interface']
  );
  const md = run(noisy);
  assert.equal(md.status, 0);
  assert.equal(md.stderr, '');
  assert.match(md.stdout, /^# M3 audit pre-pass\n/);
  assert.match(md.stdout, /\| atoms \| 1 \| 1 \| 3 \| 2 \|/);
  assert.match(md.stdout, /## Findings by unit\n[\s\S]+### AuditChip/);
  for (const { reason, rule, file, line } of actual.findings) {
    assert.ok(reason.length > 0);
    assert.ok(md.stdout.includes(`${file}:${line}`));
    assert.ok(md.stdout.includes(rule));
  }
});

test('a pure upstream re-export remains in inventory without manufactured root or implementation files', (t) => {
  const slot = `${src}/primitives/slot`;
  const cwd = fixture(t, {
    [`${src}/index.ts`]: "export * from './primitives/slot';",
    [`${slot}/index.ts`]: "export { Slot, Slottable } from '@radix-ui/react-slot';",
    [`${slot}/Slot.stories.tsx`]: [
      "import { Slot, Slottable } from './index';",
      'export default { component: Slot, subcomponents: { Slottable } };',
      'export const Default = {};'
    ].join('\n')
  });
  const actual = report(cwd);
  assert.deepEqual(
    actual.units.map(({ name, parts }) => [name, parts]),
    [['Slot', ['Slot', 'Slottable']]]
  );
  assert.deepEqual(actual.findings, []);
});

test('no false positives for local component aliases, CVA recipe records, and generic story metadata', (t) => {
  const source = `${chip}/AuditChip.tsx`;
  const types = `${chip}/types.ts`;
  const cwd = fixture(t, {
    [`${chip}/index.ts`]: [
      "export { AuditChip } from './AuditChip';",
      "export { variants, composedRecipe } from './types';"
    ].join('\n'),
    [types]: [
      "import { cva } from 'class-variance-authority';",
      "import { cn } from '../../lib/cn';",
      "const root = cva(['eg-audit-chip', 'p-3 z-2 text-[var(--color-ink)]']);",
      'export const variants = { root };',
      'export function composedRecipe() { return cn(root()); }'
    ].join('\n'),
    [`${chip}/useAuditChip.ts`]: base[`${chip}/useAuditChip.ts`].replace('variants()', 'variants.root()'),
    [source]: [
      "import { useAuditChip } from './useAuditChip';",
      'const Actual = <Item,>(props: { item?: Item; className?: string }) => {',
      '  const { rootProps } = useAuditChip(props.className);',
      '  const { title, ...attributes } = rootProps;',
      '  return <div {...attributes} title={title} />;',
      '};',
      'export const AuditChip = Actual;'
    ].join('\n'),
    [`${chip}/AuditChip.stories.tsx`]: base[`${chip}/AuditChip.stories.tsx`].replace(
      'component: Example',
      'component: Example<number>'
    )
  });
  const actual = report(cwd);
  assert.deepEqual(
    actual.units.map(({ name, parts }) => [name, parts]),
    [['AuditChip', ['AuditChip']]]
  );
  assert.deepEqual(actual.findings, []);
});

test('traces utility fragments through local class aliases without flagging joins of complete tokens', (t) => {
  const file = `${chip}/AuditChip.tsx`;
  const cwd = fixture(t, {
    [file]: [
      "import { cn } from '../../lib/cn';",
      'export function AuditChip({ size = 3, className = "" }) {',
      '  const fragment = `p-${size}`;',
      '  const joined = `p-3 ${className}`;',
      '  const color = "text-" + size;',
      '  return <div className={cn("eg-audit-chip", fragment, joined, color)} />;',
      '}'
    ].join('\n')
  });
  assert.deepEqual(signals(report(cwd), 'dynamic-class'), [
    [null, file, 3, 'mismatch'],
    [null, file, 5, 'mismatch']
  ]);
});

test('reports attributable legacy state mirrors as candidates and leaves other stylesheet observations in scope', (t) => {
  const legacy = `${src}/styles/legacy/bundle.css`;
  const css = `${chip}/bad.css`;
  const cwd = fixture(t, {
    [legacy]: '.eg-elsewhere.is-active { color: red; }\n.eg-audit-chip.is-active { color: red; }',
    [css]: '.bad {',
    [exceptions]: JSON.stringify([
      {
        rule: 'state-mirror',
        file: legacy,
        subject: 'legacy .is-* selector',
        effect: 'review',
        spec: 'docs/specs/audit-chip.md (v0.1)',
        reason: 'Keep until parity.'
      }
    ])
  });
  const actual = report(cwd);
  assert.deepEqual(signals(actual, 'css-parse'), [[null, css, 1, 'candidate']]);
  assert.deepEqual(signals(actual, 'state-mirror'), [[null, legacy, 2, 'candidate']]);
  assert.equal(actual.exceptions.length, 1);
  assert.match(actual.findings.find(({ rule }) => rule === 'state-mirror').reason, /Keep until parity\.$/);
});

test('a marker-only CVA needs no production source registration', (t) => {
  const types = `${chip}/types.ts`;
  const unregistered = '@source "../molecules/**/types.ts";\n@tailwind utilities source(none);';
  const markerOnly = fixture(t, {
    [types]: "import { cva } from 'class-variance-authority';\nexport const variants = cva('eg-audit-chip');",
    [compiled]: unregistered
  });
  assert.deepEqual(signals(report(markerOnly), 'cva-source'), []);

  const withUtilities = fixture(t, { [compiled]: unregistered });
  assert.deepEqual(signals(report(withUtilities), 'cva-source'), [[null, types, 2, 'candidate']]);
});

test('help exits 0 and usage errors exit 2 with exact stderr and no stdout', (t) => {
  const cwd = fixture(t);
  assert.deepEqual(run(cwd, '--help'), { status: 0, stdout: usage, stderr: '' });
  for (const [args, message] of [
    [['--bogus'], 'Unknown argument: --bogus'],
    [['--unit'], '--unit requires a name'],
    [['--unit', ''], '--unit requires a name'],
    [['--unit', '--json'], '--unit requires a name'],
    [['--unit', 'Missing'], 'Unknown unit: Missing'],
    [['--json', '--json'], 'Duplicate option: --json'],
    [['--unit', 'AuditChip', '--unit', 'AuditChip'], 'Duplicate option: --unit']
  ]) {
    assert.deepEqual(run(cwd, ...args), { status: 2, stdout: '', stderr: `${message}\n${usage}` });
  }
});
