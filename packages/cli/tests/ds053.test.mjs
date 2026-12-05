// DS053 (#703, #708) warns about hand-written values in app CSS where `@egdev/tokens` ships a token family:
// colors, font size and weight, px/rem spacing and radius, and z-index layers. It reads declarations, never text.
import assert from 'node:assert/strict';
import { rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { run } from '../src/cli.mjs';
import { createGuard } from '../src/guard.mjs';
import { NAMED_COLORS } from '../src/value-guard.mjs';
import { engine, npmViteFixture, runInProcess, treeHash, write } from './helpers.mjs';

const { checkDesignSystem } = createGuard(engine);
const scratch = [];
after(() => {
  for (const path of scratch) {
    rmSync(path, { recursive: true, force: true });
  }
});
const fixture = () => {
  const app = npmViteFixture();
  scratch.push(app.root);
  return app;
};
const source = (file, content) => ({ file, content });
const found = (result) => result.valueViolations ?? [];
const entry = (file, pattern, issue = 'egdev6/egdev-design-system#530') => ({
  file,
  pattern,
  issue,
  reason: 'Awaiting a bold body-default recipe.'
});

// The kinds the guard reports for each declaration of `css`, one entry per finding.
const reported = (css, file = 'src/view.css') =>
  found(checkDesignSystem([source(file, css)], [])).map(({ kinds }) => kinds);
// The kinds reported for the one declaration `text` written inside a rule.
const kindsOf = (text) => reported(`.view { ${text} }`);

test('S2 colors: a literal color anywhere in a color property or a custom property is reported, geometry is not', () => {
  assert.deepEqual(kindsOf('color: #ff0036'), [['color #ff0036']]);
  assert.deepEqual(kindsOf('background: #FFF'), [['color #FFF']]);
  assert.deepEqual(kindsOf('fill: rebeccapurple'), [['color rebeccapurple']]);
  assert.deepEqual(kindsOf('--brand: #ff0036'), [['color #ff0036']]);
  assert.deepEqual(kindsOf('border: 1px solid #ccc'), [['color #ccc']], 'only the color of a border shorthand');
  assert.deepEqual(kindsOf('box-shadow: 0 1px 2px rgba(0, 0, 0, 0.4)'), [['color rgba(0, 0, 0, 0.4)']]);
  assert.deepEqual(kindsOf('background: linear-gradient(red, blue)'), [['color red blue']]);
  assert.deepEqual(kindsOf('background-color: color-mix(in srgb, #fff 50%, transparent)'), [['color #fff']]);
  assert.deepEqual(
    kindsOf('color: #fff; background: #000'),
    [['color #fff'], ['color #000']],
    'one finding per declaration'
  );
  assert.deepEqual(kindsOf('box-shadow: 0 0 4px #fff, 0 0 8px #000'), [['color #fff #000']]);
  for (const [text, literal] of [
    ['color: #abc', '#abc'],
    ['color: #abcd', '#abcd'],
    ['color: #aabbcc', '#aabbcc'],
    ['color: #aabbccdd', '#aabbccdd'],
    ['color: RED', 'RED'],
    ['color: hsl(210 50% 40%)', 'hsl(210 50% 40%)'],
    ['color: oklch(0.7 0.1 250)', 'oklch(0.7 0.1 250)'],
    ['color: color(display-p3 1 0 0)', 'color(display-p3 1 0 0)'],
    ['outline: 2px solid #f00', '#f00'],
    ['filter: drop-shadow(0 0 4px rgb(0 0 0 / 50%))', 'rgb(0 0 0 / 50%)'],
    ['text-decoration: underline wavy red', 'red'],
    ['border-inline-start-color: tomato', 'tomato'],
    ['-webkit-tap-highlight-color: #fff0', '#fff0']
  ]) {
    assert.deepEqual(kindsOf(text), [[`color ${literal}`]], text);
  }
});

test('S2 colors: keywords, tokens, derived colors, fallbacks and non-hex lookalikes are never findings', () => {
  for (const text of [
    'color: var(--color-fg-default)',
    'color: currentColor',
    'color: inherit',
    'color: transparent',
    'color: CanvasText',
    'outline: 2px solid Highlight',
    'background: color-mix(in srgb, var(--color-surface-0) 40%, transparent)',
    'color: rgb(from var(--c) r g b / 50%)',
    'color: hsl(var(--h) 50% 50%)',
    'color: var(--accent, #ff0036)',
    'color: var(--accent, red)',
    'color: #fffff',
    'color: #gggggg',
    'filter: grayscale(1)',
    'filter: blur(4px)',
    'fill: none',
    'background-image: none',
    '--grayish: var(--gray-100)',
    '--label: "#fff"',
    '--hub-blur: 12px',
    '--qa-opacity: 0.8'
  ]) {
    assert.deepEqual(kindsOf(text), [], text);
  }
});

test('S2 the named color list holds the 148 CSS Color Level 4 names, each once, and no keyword', () => {
  assert.equal(NAMED_COLORS.size, 148);
  for (const name of ['red', 'rebeccapurple', 'gray', 'grey', 'lightgoldenrodyellow', 'yellowgreen', 'tan']) {
    assert.ok(NAMED_COLORS.has(name), name);
  }
  for (const keyword of ['transparent', 'currentcolor', 'inherit', 'none', 'canvastext', 'highlight', 'auto']) {
    assert.ok(!NAMED_COLORS.has(keyword), keyword);
  }
  assert.ok([...NAMED_COLORS].every((name) => name === name.toLowerCase()));
});

test('S2 font size: a px or rem length is reported, tokens, relative units and percentages are not', () => {
  assert.deepEqual(kindsOf('font-size: 14px'), [['font size 14px']]);
  assert.deepEqual(kindsOf('font-size: 0.875rem'), [['font size 0.875rem']]);
  assert.deepEqual(kindsOf('font-size: calc(10px + 1vw)'), [['font size 10px']]);
  assert.deepEqual(kindsOf('font-size: clamp(12px, 1vw, 20px)'), [['font size 12px 20px']]);
  for (const text of [
    'font-size: var(--text-body-large)',
    'font-size: inherit',
    'font-size: 1em',
    'font-size: 90%',
    'font-size: 0',
    'font-size: 1px',
    'font-size: larger',
    'font-size: calc(1em + var(--space-1))'
  ]) {
    assert.deepEqual(kindsOf(text), [], text);
  }
  assert.deepEqual(reported('html { font-size: 100% }'), []);
});

test('S2 font weight: any number or bold, bolder, lighter is reported, normal and recipe companions are not', () => {
  assert.deepEqual(kindsOf('font-weight: 700'), [['font weight 700']]);
  assert.deepEqual(kindsOf('font-weight: bold'), [['font weight bold']]);
  assert.deepEqual(kindsOf('font-weight: 650'), [['font weight 650']]);
  assert.deepEqual(kindsOf('font-weight: lighter'), [['font weight lighter']]);
  for (const text of [
    'font-weight: normal',
    'font-weight: inherit',
    'font-weight: var(--text-label-default--font-weight)',
    'font-weight: var(--w, 700)'
  ]) {
    assert.deepEqual(kindsOf(text), [], text);
  }
});

test('S2 the font shorthand is read for its weight and size; a recipe size and family are not findings', () => {
  assert.deepEqual(kindsOf('font: 700 var(--text-body-default)/1.2 var(--font-sans)'), [['font weight 700']]);
  assert.deepEqual(
    kindsOf('font: 700 12px/1.2 serif'),
    [['font size 12px', 'font weight 700']],
    'one finding, the classes in order'
  );
  assert.deepEqual(kindsOf('font: italic bold 1rem/1.5 Georgia, serif'), [['font size 1rem', 'font weight bold']]);
  assert.deepEqual(kindsOf('font: normal 14px "Helvetica Neue", sans-serif'), [['font size 14px']]);
  for (const text of [
    'font: var(--text-body-default) var(--font-sans)',
    'font: inherit',
    'font: caption',
    'font: normal 1em serif',
    'font: 100% var(--font-sans)'
  ]) {
    assert.deepEqual(kindsOf(text), [], text);
  }
});

test('S2 spacing: px and rem in padding, margin and gap are reported; 0, ±1px, tokens and other units are not', () => {
  assert.deepEqual(kindsOf('padding: 8px 16px'), [['spacing 8px 16px']]);
  assert.deepEqual(kindsOf('margin: -4px'), [['spacing -4px']]);
  assert.deepEqual(kindsOf('gap: 0.5rem'), [['spacing 0.5rem']]);
  assert.deepEqual(kindsOf('padding-inline: 12px'), [['spacing 12px']]);
  assert.deepEqual(kindsOf('padding: calc(var(--space-2) + 3px)'), [['spacing 3px']]);
  assert.deepEqual(kindsOf('row-gap: 10PX'), [['spacing 10PX']], 'units are case-insensitive');
  assert.deepEqual(kindsOf('margin-block-start: 2rem'), [['spacing 2rem']]);
  assert.deepEqual(kindsOf('grid-gap: 4px'), [['spacing 4px']]);
  for (const text of [
    'padding: 0',
    'margin: 0 auto',
    'padding: 1px',
    'margin: -1px 0 0',
    'padding: 0px',
    'padding: var(--space-4)',
    'padding: calc(var(--space-4) * 2)',
    'gap: var(--space-1, 4px)',
    'padding: 0.5em',
    'padding: 5%',
    'padding: 2vw',
    'margin: auto'
  ]) {
    assert.deepEqual(kindsOf(text), [], text);
  }
  assert.deepEqual(kindsOf('padding: 1rem'), [['spacing 1rem']], '1rem is not a hairline');
});

test('S2 radius: px and rem in border-radius and its longhands are reported; tokens, percentages and 0 are not', () => {
  assert.deepEqual(kindsOf('border-radius: 4px'), [['radius 4px']]);
  assert.deepEqual(kindsOf('border-top-left-radius: 9999px'), [['radius 9999px']]);
  assert.deepEqual(kindsOf('border-start-start-radius: 0.25rem'), [['radius 0.25rem']]);
  assert.deepEqual(kindsOf('border-radius: 0 0 4px 4px'), [['radius 4px 4px']]);
  for (const text of ['border-radius: var(--radius-md)', 'border-radius: 50%', 'border-radius: 0']) {
    assert.deepEqual(kindsOf(text), [], text);
  }
});

test('S2 properties without a token family are never findings: layout geometry, motion, opacity, line-height', () => {
  for (const text of [
    'width: 400px',
    'height: 44.8px',
    'top: 12px',
    'inset: 8px',
    'line-height: 1.2',
    'letter-spacing: 2px',
    'transition: 150ms',
    'opacity: .8',
    'border-width: 2px',
    'border-style: solid',
    'min-width: 320px',
    'flex-basis: 12rem',
    'grid-template-columns: 200px 1fr',
    'scroll-margin: 8px',
    'font-family: Georgia, serif'
  ]) {
    assert.deepEqual(kindsOf(text), [], text);
  }
});

test('S2 strings, url() and comments never match: a data URI, content and a url fragment hide their text', () => {
  assert.deepEqual(kindsOf('content: "#fff"'), []);
  assert.deepEqual(kindsOf(`background: url("data:image/svg+xml,%3Csvg fill='%23ff0036' stroke='#fff'/%3E")`), []);
  assert.deepEqual(kindsOf('fill: url(#clip)'), []);
  assert.deepEqual(kindsOf("background: url('a.png') no-repeat"), []);
  assert.deepEqual(kindsOf('color: var(--c) /* #fff */'), []);
  assert.deepEqual(kindsOf('/* color: #fff; padding: 8px */ color: var(--c)'), []);
  assert.deepEqual(kindsOf('font-family: "red", var(--font-sans)'), []);
});

test('S2 descriptor blocks and print styles are not styles: @font-face, @property, @page, @theme, @counter-style, @media print', () => {
  for (const css of [
    '@font-face { font-family: Brand; font-weight: 400 700; src: url(brand.woff2); }',
    '@property --x { syntax: "<color>"; inherits: false; initial-value: #fff; }',
    '@page { margin: 20mm; color: #000; }',
    '@theme { --color-brand: #ff0036; --radius-brand: 4px; }',
    '@theme inline { --color-accent: red; }',
    '@counter-style thumbs { system: cyclic; symbols: "👍"; padding: 8px; }',
    '@font-feature-values Font One { @styleset { nice-style: 12; } }',
    '@media print { body { color: #000; padding: 8px; } }',
    '@media print { @supports (display: grid) { .a { color: #000 } } }'
  ]) {
    assert.deepEqual(reported(css), [], css);
  }
});

test('S2 conditions are preludes, not declarations; the rules inside them are still read', () => {
  assert.deepEqual(reported('@media (max-width: 400px) { .a { color: var(--c) } }'), []);
  assert.deepEqual(
    reported('@supports (background: color-mix(in srgb, black 50%, transparent)) { .a { color: var(--c) } }'),
    []
  );
  assert.deepEqual(reported('@container (min-width: 20rem) { .a { margin: 0 } }'), []);
  assert.deepEqual(reported('@media screen and (min-width: 40rem) { .a { color: #fff } }'), [['color #fff']]);
  assert.deepEqual(reported('@media print, screen { .a { color: #fff } }'), [['color #fff']], 'not print only');
});

test('S2 declarations inside nested rules and at-rules are all read, with their own lines', () => {
  const css = [
    '@media (min-width: 40rem) {',
    '  .a { color: #111; }',
    '}',
    '@layer base {',
    '  .b { padding: 8px; }',
    '}',
    '.c {',
    '  color: var(--c);',
    '  &:hover { border-radius: 4px; }',
    '}',
    '@keyframes pulse {',
    '  from { color: #222; }',
    '  to { color: var(--c); }',
    '}'
  ].join('\n');
  assert.deepEqual(
    found(checkDesignSystem([source('src/view.css', css)], [])).map(({ line, snippet }) => `${line} ${snippet}`),
    ['2 color: #111', '5 padding: 8px', '9 border-radius: 4px', '12 color: #222']
  );
});

test('S2 a finding carries the file, the line, the normalized declaration and the token families', () => {
  const css = '.a {\n  color:   var(--c);\n  font:\n    700   12px/1.2   serif !important;\n  padding: 8px 16px;\n}\n';
  assert.deepEqual(found(checkDesignSystem([source('src/first-run/first-run.css', css)], [])), [
    {
      file: 'src/first-run/first-run.css',
      line: 3,
      snippet: 'font: 700 12px/1.2 serif',
      kinds: ['font size 12px', 'font weight 700'],
      families: ['--text-*', '--text-*--font-weight']
    },
    {
      file: 'src/first-run/first-run.css',
      line: 5,
      snippet: 'padding: 8px 16px',
      kinds: ['spacing 8px 16px'],
      families: ['--space-*']
    }
  ]);
  assert.deepEqual(
    found(
      checkDesignSystem([source('src/view.css', '.a { color: #fff; border-radius: 4px; background: #000 }')], [])
    ).map(({ families }) => families),
    [['--color-*'], ['--radius-*'], ['--color-*']]
  );
});

test('S2 the guard scans CSS under sourceDirectory outside themeDirectory only, modules included; TSX and other files never', () => {
  const css = '.a { color: #fff }';
  assert.equal(found(checkDesignSystem([source('src/theme/family.css', css)], [])).length, 0, 'themeDirectory');
  assert.equal(found(checkDesignSystem([source('src/theme/deep/x.css', css)], [])).length, 0);
  assert.equal(found(checkDesignSystem([source('other/view.css', css)], [])).length, 0, 'outside sourceDirectory');
  assert.equal(found(checkDesignSystem([source('src/view.module.css', css)], [])).length, 1, 'CSS modules');
  assert.equal(found(checkDesignSystem([source('src/a/b/view.css', css)], [])).length, 1);
  assert.equal(
    found(checkDesignSystem([source('src/View.tsx', 'export const A = () => <i style={{ color: "#fff" }} />;')], []))
      .length,
    0
  );
  assert.equal(found(checkDesignSystem([source('src/view.scss', css)], [])).length, 0);
  assert.equal(
    found(
      checkDesignSystem([source('web/theme/x.css', css), source('web/view.css', css)], [], {
        sourceDirectory: 'web',
        themeDirectory: 'web/theme/'
      })
    ).length,
    1,
    'the configured directories are used'
  );
});

test('S2 allowlist: an entry silences one occurrence, so two identical declarations need two entries', () => {
  const css = '.a { font-weight: 700 }\n.b { font-weight: 700 }\n';
  const file = 'src/view.css';
  const one = checkDesignSystem([source(file, css)], [entry(file, 'font-weight: 700')]);
  assert.deepEqual(
    found(one).map(({ line }) => line),
    [2],
    'the first occurrence is consumed, in source order'
  );
  assert.deepEqual(one.errors, []);
  const two = checkDesignSystem(
    [source(file, css)],
    [entry(file, 'font-weight: 700'), entry(file, 'font-weight: 700')]
  );
  assert.deepEqual(found(two), []);
  assert.deepEqual(two.errors, []);
  const wrongFile = checkDesignSystem([source(file, css)], [entry('src/other.css', 'font-weight: 700')]);
  assert.equal(found(wrongFile).length, 2);
  assert.deepEqual(wrongFile.errors, ['src/other.css: stale allowlist entry font-weight: 700; remove it']);
  const normalized = checkDesignSystem(
    [source(file, '.a {\n  padding:   8px\n    16px !important;\n}\n')],
    [entry(file, 'padding: 8px 16px')]
  );
  assert.deepEqual(found(normalized), [], 'the whitespace-normalized declaration without !important');
});

test('S2 allowlist: a stale entry, an invalid issue and a pending placeholder behave as for the other guard checks', () => {
  const file = 'src/view.css';
  const stale = checkDesignSystem([source(file, '.a { color: var(--c) }')], [entry(file, 'color: #fff')]);
  assert.deepEqual(found(stale), []);
  assert.deepEqual(stale.errors, ['src/view.css: stale allowlist entry color: #fff; remove it']);
  const invalid = checkDesignSystem([source(file, '.a { color: #fff }')], [entry(file, 'color: #fff', 'not-an-issue')]);
  assert.deepEqual(found(invalid), []);
  assert.deepEqual(invalid.errors, ['src/view.css: invalid issue for allowlist entry color: #fff']);
  const pending = checkDesignSystem(
    [source(file, '.a { color: #fff }')],
    [entry(file, 'color: #fff', 'nexo#TBD-brand-red')],
    { localRepo: 'nexo' }
  );
  assert.deepEqual(found(pending), []);
  assert.equal(pending.pendingIssueCount, 1);
  assert.deepEqual(pending.errors, []);
});

test('S2 a selector entry and a declaration entry cannot collide: each consumes only its own kind', () => {
  const file = 'src/view.css';
  const css = '.eg-button { color: #fff }\n';
  const result = checkDesignSystem([source(file, css)], [entry(file, '.eg-button')]);
  assert.deepEqual(result.violations, []);
  assert.equal(found(result).length, 1, 'the DS041 entry does not silence DS053');
  assert.deepEqual(result.errors, []);
});

test('S2 PRESERVE the result carries no valueViolations key when there are none, like the other optional lists', () => {
  const result = checkDesignSystem([source('src/view.css', '.a { color: var(--c); padding: var(--space-2) }')], []);
  assert.equal('valueViolations' in result, false);
  assert.deepEqual(result.violations, []);
  assert.deepEqual(result.appearanceViolations, []);
});

test('S2 the guard parses each CSS source once for every CSS check, and parses again when its content changes', () => {
  let parses = 0;
  const counting = {
    list: engine.postcss.list,
    parse: (css, options) => {
      parses += 1;
      return engine.postcss.parse(css, options);
    }
  };
  const { checkDesignSystem: check } = createGuard({ ts: engine.ts, postcss: counting });
  const app = source(
    'src/App.tsx',
    'import { Button } from \'@egdev/ui\';\nexport const App = () => <Button className="app-button">Go</Button>;\n'
  );
  const style = source('src/style.css', '.app-button { width: 40px; color: #fff; }\n.eg-button { margin: 0; }\n');
  const first = check([app, style], []);
  assert.equal(parses, 1, 'DS041, DS046, DS047 and DS053 share one parse');
  assert.equal(first.violations.length, 1, 'DS041 still reports the internal selector');
  assert.equal(first.appearanceViolations.length, 1, 'DS046 still reports the width on the UI component class');
  assert.deepEqual(
    found(first).map(({ snippet }) => snippet),
    ['color: #fff']
  );
  check([app, style], []);
  assert.equal(parses, 1, 'a second run over the same sources reuses the parsed roots');
  style.content = '.app-button { margin: 0; }\n.other { padding: 8px }\n';
  const second = check([app, style], []);
  assert.equal(parses, 2, 'changed content is parsed again');
  assert.deepEqual(
    found(second).map(({ snippet }) => snippet),
    ['padding: 8px'],
    'and the new content is what is read'
  );
  assert.equal(second.violations.length, 0);
  assert.equal(second.appearanceViolations.length, 0);
  const twins = check(
    [source('src/other.css', '.a { color: #fff }\n'), source('src/other.css', '.a { color: #000 }\n')],
    []
  );
  assert.equal(parses, 4, 'two source objects with the same file name are two parses');
  assert.deepEqual(
    found(twins).map(({ snippet }) => snippet),
    ['color: #fff', 'color: #000'],
    'and two independent results'
  );
});

const doctor = async (app, extra = []) => {
  const result = await runInProcess(run, ['doctor', app.argument, ...extra], app.root);
  return { ...result, lines: result.stdout.split('\n').filter((entry) => entry.startsWith('DS053')) };
};
const MESSAGE =
  'font-weight: 700 uses hand-written font weight 700: use --text-*--font-weight tokens or add an allowlist entry with an issue.';

test('S2 doctor reports DS053 as a warning with the exact text, the file and the line; it never changes the exit code', async () => {
  const app = fixture();
  write(
    join(app.project, 'src/first-run/first-run.css'),
    '.first-run {\n  color: var(--color-fg-default);\n\n  font-weight: 700;\n}\n'
  );
  const result = await doctor(app);
  assert.equal(result.status, 0, 'a warning alone exits 0');
  assert.equal(result.stderr, '');
  assert.deepEqual(result.lines, [`DS053 warning src/first-run/first-run.css:4: ${MESSAGE}`]);
  assert.match(result.stdout, /\n0 errors, 1 warning, \d+ skipped\.\n$/);
  const failing = await doctor(app, ['--fail-on-pending']);
  assert.equal(failing.status, 0, '--fail-on-pending does not touch DS053');
  assert.deepEqual(failing.lines, result.lines);
});

test('S2 doctor --json carries the finding as an ordinary warning object', async () => {
  const app = fixture();
  write(
    join(app.project, 'src/first-run/first-run.css'),
    '.first-run {\n  color: var(--c);\n\n  font-weight: 700;\n}\n'
  );
  const result = await runInProcess(run, ['doctor', app.argument, '--json'], app.root);
  assert.equal(result.status, 0);
  const document = JSON.parse(result.stdout);
  assert.deepEqual(
    document.findings.find(({ code }) => code === 'DS053'),
    { code: 'DS053', severity: 'warning', message: MESSAGE, file: 'src/first-run/first-run.css', line: 4 }
  );
  assert.equal(document.result, 'current');
});

test('S2 doctor: an allowlist entry resolves the finding, a stale entry is a DS042 error, a placeholder counts for DS043', async () => {
  const app = fixture();
  const css = 'src/first-run/first-run.css';
  write(join(app.project, css), '.first-run {\n  font-weight: 700;\n}\n');
  const allowlist = (entries) =>
    writeFileSync(
      join(app.project, 'src/design-system-allowlist.ts'),
      `export const designSystemAllowlist = ${JSON.stringify(entries, null, 2)};\n`
    );
  const entryFor = (issue) => ({
    file: css,
    pattern: 'font-weight: 700',
    issue,
    reason: 'Awaiting a bold body-default recipe.'
  });
  allowlist([entryFor('egdev6/egdev-design-system#530')]);
  const silenced = await doctor(app);
  assert.equal(silenced.status, 0);
  assert.deepEqual(silenced.lines, []);
  assert.ok(!silenced.stdout.includes('DS042'));
  write(join(app.project, css), '.first-run {\n  font-weight: var(--text-label-default--font-weight);\n}\n');
  const stale = await doctor(app);
  assert.equal(stale.status, 1, 'a stale entry is an error, the nudge to remove it');
  assert.match(
    stale.stdout,
    /DS042 error src\/first-run\/first-run\.css: Stale allowlist entry font-weight: 700; remove it\./
  );
  assert.deepEqual(stale.lines, []);
  write(join(app.project, css), '.first-run {\n  font-weight: 700;\n}\n');
  allowlist([entryFor('nexo#TBD-bold-body')]);
  const pending = await doctor(app);
  assert.equal(pending.status, 0);
  assert.deepEqual(pending.lines, []);
  assert.match(pending.stdout, /DS043 warning .*1 allowlist entry uses nexo#TBD-\* placeholders/);
  assert.equal((await doctor(app, ['--fail-on-pending'])).status, 1, 'only DS043 becomes an error');
});

test('S2 doctor: theme folder, exclude and unparseable CSS produce no DS053; an unparseable file is DS041 only', async () => {
  const app = fixture();
  write(join(app.project, 'src/theme/brand.css'), ':root { --brand: #ff0036; font-weight: 700; }\n');
  write(join(app.project, 'src/generated/out.css'), '.a { color: #fff }\n');
  write(join(app.project, 'src/broken.css'), '.a { color: #fff;\n');
  writeFileSync(
    join(app.project, 'egdev-ds.json'),
    `${JSON.stringify({ schemaVersion: 1, sourceDirectory: 'src', themeDirectory: 'src/theme/', localRepo: 'nexo', exclude: ['src/generated'] }, null, 2)}\n`
  );
  const result = await doctor(app);
  assert.deepEqual(result.lines, []);
  assert.match(result.stdout, /DS041 error src\/broken\.css:\d+: Cannot parse CSS: /);
  assert.equal(result.status, 1, 'the parse error is DS041');
  assert.ok(!result.stdout.includes('src/generated'));
});

const layerMessage = (declaration, literals) =>
  `${declaration} uses hand-written z-index ${literals}: use --z-index-* tokens or add an allowlist entry with an issue.`;

test('#708 doctor warns only on positive integer z-index literals at or above 10', async () => {
  const app = fixture();
  const flags = ['--fail-on-pending'];
  const runDoctor = () => runInProcess(run, ['doctor', app.argument, ...flags], app.root);
  const clean = await runDoctor();
  assert.match(clean.stdout, /^0 errors, 0 warnings, \d+ skipped\.$/m);
  const warnings = [
    ['z-index: 10', '10', ''],
    ['z-index: 50', '50', '@media (min-width: 40rem)'],
    ['z-index: 100', '100', '@layer base'],
    ['z-index: 9999', '9999', '@supports (position: sticky)'],
    ['Z-INDEX: +20', '+20', '.outer'],
    ['z-index: calc(var(--z-index-modal) + 100)', '100', '@keyframes reveal'],
    ['z-index: calc(var(--z-index-modal, calc(700 + 800)) + 100 + 20)', '100 20', '']
  ];
  const passed = [
    ...['auto', 'inherit', 'initial', 'unset', 'revert', 'revert-layer'].map((value) => `z-index: ${value}`),
    ...['0', '1', '2', '9', '-1', '-10', '-9999', '+9'].map((value) => `z-index: ${value}`),
    'z-index: var(--z-index-modal)',
    'z-index: var(--z-index-modal, 400)',
    'z-index: var(--hub-layer)',
    'z-index: calc(var(--z-index-modal) + 1)',
    'z-index: calc(var(--z-index-raised) * 2)',
    'z-index: calc(var(--z-index-modal) + -100 + 9.5)',
    'z-index: calc(12.0 + 1e+20)',
    'z-index: "100"',
    'z-index: url("asset-200")',
    '--layer: 50',
    '--z: 999'
  ];
  const exempt = [
    '@theme { --z-index-app-banner: 350; z-index: 999; }',
    '@font-face { z-index: 999; }',
    '@property --banner { z-index: 999; }',
    '@counter-style banner { z-index: 999; }',
    '@font-feature-values Banner { @styleset { z-index: 999; } }',
    '@page { z-index: 999; }',
    '@media print { .layer { z-index: 999; } }'
  ];
  const file = 'src/stacking.module.css';
  write(
    join(app.project, file),
    [
      ...warnings.map(([declaration, , context]) => {
        const rule = `${context.startsWith('@keyframes') ? 'from' : '.layer'} { ${declaration}; }`;
        return context ? `${context} { ${rule} }` : rule;
      }),
      ...passed.map((declaration) => `.layer { ${declaration}; }`),
      ...exempt
    ].join('\n')
  );
  for (const path of ['src/theme/extra.css', 'src/generated/extra.css', 'other/extra.css']) {
    write(join(app.project, path), '.layer { z-index: 999; }');
  }
  write(
    join(app.project, 'src/extra.tsx'),
    'export const Extra = () => <div className="z-50" style={{ zIndex: 50 }} />;'
  );
  writeFileSync(
    join(app.project, 'egdev-ds.json'),
    JSON.stringify({
      schemaVersion: 1,
      sourceDirectory: 'src',
      themeDirectory: 'src/theme/',
      exclude: ['src/generated']
    })
  );
  const before = treeHash(app.root);
  const expected = warnings.map(
    ([declaration, literals], i) => `DS053 warning ${file}:${i + 1}: ${layerMessage(declaration, literals)}`
  );
  assert.deepEqual(await runDoctor(), {
    status: 0,
    stdout: clean.stdout.replace(
      /^0 errors, 0 warnings,/m,
      `${expected.join('\n')}\n0 errors, ${expected.length} warnings,`
    ),
    stderr: ''
  });
  assert.equal(treeHash(app.root), before);
});

test('#708 doctor --json consumes one z-index allowlist occurrence and reports stale entries as DS042', async () => {
  const app = fixture();
  const runDoctor = () => runInProcess(run, ['doctor', app.argument, '--json'], app.root);
  const clean = JSON.parse((await runDoctor()).stdout);
  const file = 'src/stacking.css';
  const css = join(app.project, file);
  const pattern = 'z-index: 50';
  write(css, '.a { z-index:   50 !important; }\n.b { z-index: 50; }\n');
  write(
    join(app.project, 'src/design-system-allowlist.ts'),
    `export const designSystemAllowlist = ${JSON.stringify([entry(file, pattern, 'egdev6/egdev-design-system#708')])};\n`
  );
  const applied = {
    code: 'DS053',
    severity: 'warning',
    message: layerMessage(pattern, '50'),
    file,
    line: 2
  };
  const initial = treeHash(app.root);
  assert.deepEqual(await runDoctor(), {
    status: 0,
    stdout: `${JSON.stringify({ ...clean, findings: [...clean.findings, applied] }, null, 2)}\n`,
    stderr: ''
  });
  assert.equal(treeHash(app.root), initial);
  write(css, '.a { z-index: var(--z-index-modal); }\n');
  const fixed = treeHash(app.root);
  const stale = { code: 'DS042', severity: 'error', message: `Stale allowlist entry ${pattern}; remove it.`, file };
  const findings = [...clean.findings, stale].sort((a, b) => a.code.localeCompare(b.code));
  assert.deepEqual(await runDoctor(), {
    status: 1,
    stdout: `${JSON.stringify({ ...clean, findings, result: 'failed' }, null, 2)}\n`,
    stderr: ''
  });
  assert.equal(treeHash(app.root), fixed);
});

test('S2 PRESERVE a clean app prints no DS053 and doctor leaves the tree untouched', async () => {
  const app = fixture();
  const before = treeHash(app.root);
  const result = await doctor(app);
  assert.deepEqual(result.lines, []);
  assert.equal(result.status, 0);
  assert.equal(treeHash(app.root), before, 'doctor never writes');
});
