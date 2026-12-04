import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { buildIndex } from '../dist/capability/build-index.js';
import { wordKey, words } from '../dist/capability/normalize.js';
import { SYNONYM_LIMIT, SYNONYMS } from '../dist/capability/synonyms.js';
import { createFindCapability } from '../dist/tools/find-capability.js';

// Invariants of find_capability over the real installed artifact, so the tests follow each release instead of
// hard-coding it: every expectation is derived from the artifact read directly here.
const artifact = JSON.parse(readFileSync(new URL('../../system/design-system.json', import.meta.url), 'utf8'));
const run = createFindCapability(artifact);
const find = (args) => {
  const outcome = run(args);
  assert.equal(outcome.ok, true, outcome.message);
  return outcome.value;
};
const nameOf = (match) => match.component ?? match.token?.name;
const codes = (result) => result.caveats.map((caveat) => caveat.code);
const pascal = artifact.components.filter((component) => /^[A-Z]/.test(component.name));
const familyOf = (name) =>
  artifact.components
    .map((component) => component.name)
    .filter(
      (candidate) =>
        candidate === `use${name}` ||
        (candidate.startsWith(name) && candidate.length > name.length && /^[A-Z]/.test(candidate.slice(name.length)))
    );
const axisValues = (component, axis) => {
  const values = [];
  for (const entry of component.anatomy ?? []) {
    for (const value of Object.keys(entry.variants?.[axis] ?? {})) {
      if (!values.includes(value)) {
        values.push(value);
      }
    }
  }
  return values;
};

test('invariant 1: every PascalCase export is found as a component hint, ranked first', () => {
  assert.ok(pascal.length > 100);
  for (const component of pascal) {
    const result = find({ component: component.name });
    assert.equal(result.status, 'found', component.name);
    assert.equal(result.available, true, component.name);
    assert.equal(result.matches[0].component, component.name, component.name);
    assert.equal(result.matches[0].confidence, 'exact', component.name);
  }
});

test('invariant 2: unexported catalog rows are classified, and only families count as available', () => {
  const rows = artifact.catalog.filter((row) => !row.available);
  assert.ok(rows.length > 0);
  const seen = new Map([
    ['family', 0],
    ['composition', 0],
    ['absorbed', 0],
    ['not_exported', 0]
  ]);
  for (const row of rows) {
    const family = familyOf(row.name);
    let expected = 'not_exported';
    let kind = 'not_exported';
    if (family.length > 0) {
      [expected, kind] = ['found', 'family'];
    } else if (row.level === 'recipe' || row.action === 'componer') {
      [expected, kind] = ['composition', 'composition'];
    } else if (row.action === 'absorber') {
      kind = 'absorbed';
    }
    const bucket = family.length > 0 ? 'family' : kind;
    seen.set(bucket, (seen.get(bucket) ?? 0) + 1);
    const claim = find({ component: row.name });
    assert.equal(claim.status, expected, row.name);
    assert.equal(claim.available, kind === 'family', row.name);
    assert.equal(claim.matches[0].kind, 'catalog', row.name);
    assert.equal(claim.matches[0].availability.state, kind, row.name);
    const discovery = find({ need: row.name });
    assert.equal(discovery.matches[0].kind, 'catalog', `${row.name}: need ranks the row first`);
    assert.equal(discovery.matches[0].component, row.name, row.name);
    assert.equal(discovery.matches[0].confidence, 'exact', row.name);
    assert.equal(discovery.status, expected, row.name);
  }
  for (const [kind, count] of seen) {
    assert.ok(count > 0, `the installed catalog exercises the ${kind} class`);
  }
});

test('invariant 3: every prop of every export is found as a prop hint', () => {
  let checked = 0;
  for (const component of artifact.components) {
    for (const prop of component.props) {
      const result = find({ component: component.name, prop: prop.name });
      assert.equal(result.status, 'found', `${component.name}.${prop.name}`);
      assert.equal(result.checks[1].result, 'found', `${component.name}.${prop.name}`);
      checked += 1;
    }
  }
  assert.ok(checked > 500);
});

test('invariant 4: every published enum value is found, and a made-up value lists the known ones', () => {
  let checked = 0;
  for (const component of artifact.components) {
    for (const prop of component.props.filter((entry) => entry.type === 'enum')) {
      const values = axisValues(component, prop.name);
      for (const value of values) {
        const result = find({ component: component.name, prop: prop.name, variant: value });
        assert.equal(result.status, 'found', `${component.name}.${prop.name}=${value}`);
        checked += 1;
      }
      if (values.length > 0) {
        const absent = find({ component: component.name, prop: prop.name, variant: 'no-such-value' });
        assert.equal(absent.status, 'not_found', `${component.name}.${prop.name}`);
        const detail = absent.checks[2].detail;
        assert.ok(detail.startsWith('known values: '), detail);
        assert.ok(detail.includes(values[0]), `${detail} lists ${values[0]}`);
      }
    }
  }
  assert.ok(checked > 200);
});

test('invariant 5: an enum prop without published values is unverifiable, never refuted', () => {
  let checked = 0;
  for (const component of artifact.components) {
    for (const prop of component.props.filter((entry) => entry.type === 'enum')) {
      if (axisValues(component, prop.name).length > 0) {
        continue;
      }
      const result = find({ component: component.name, prop: prop.name, variant: 'no-such-value' });
      assert.equal(result.status, 'unverifiable', `${component.name}.${prop.name}`);
      assert.equal(result.checks[2].result, 'unverifiable', `${component.name}.${prop.name}`);
      checked += 1;
    }
  }
  assert.ok(checked > 0);
});

const needs = [
  ...artifact.components.map((component) => words(component.name).join(' ')),
  ...artifact.catalog.map((row) => row.name),
  ...artifact.tokens.map((entry) => entry.name),
  ...new Set(artifact.components.flatMap((component) => component.props.map((prop) => prop.name))),
  'progress bar',
  'modal dialog',
  'icon download',
  'the of and',
  'a',
  '日本語のボタン',
  'кнопка',
  'zzzz qqqq',
  'quantum flux capacitor'
];

test('invariant 6: identical calls return identical text, across instances', () => {
  assert.ok(needs.length > 600, `${needs.length} needs`);
  const other = createFindCapability(JSON.parse(JSON.stringify(artifact)));
  for (const need of needs) {
    const first = JSON.stringify(run({ need }));
    assert.equal(JSON.stringify(run({ need })), first, need);
    assert.equal(JSON.stringify(other({ need })), first, need);
  }
});

test('invariants 7 and 8: available means a strong exported match, and every response is bounded', () => {
  const kinds = new Set(['hook', 'recipe-helper', 'utility']);
  for (const need of needs) {
    const result = find({ need });
    const text = JSON.stringify(result);
    assert.ok(Buffer.byteLength(text) <= 16 * 1024, `${need}: ${Buffer.byteLength(text)} bytes`);
    assert.ok(result.matches.length <= 8, need);
    assert.equal(result.available, result.status === 'found', need);
    if (result.available) {
      const first = result.matches[0];
      assert.ok(['exact', 'strong'].includes(first.confidence), need);
      assert.ok(['available', 'family'].includes(first.availability.state), need);
      assert.ok(!kinds.has(first.kind), `${need}: ${first.kind}`);
    }
    for (const match of result.matches) {
      assert.ok(match.why.length >= 1 && match.why.length <= 3, need);
      assert.ok(
        match.why.every((reason) => reason.length <= 160),
        need
      );
      assert.ok((match.excerpt ?? '').length <= 121, need);
    }
  }
});

const identity = (match) => (match === undefined ? null : [match.kind, nameOf(match), match.confidence]);
const table = [
  [{ need: 'progress bar' }, 'found', ['component', 'ProgressBar', 'exact'], []],
  [{ need: 'toast' }, 'found', ['catalog', 'Toast', 'exact'], []],
  [{ need: 'focus ring' }, 'found', ['token', '--color-focus-ring', 'strong'], []],
  [{ need: 'user menu' }, 'composition', ['catalog', 'UserMenu', 'exact'], []],
  [{ need: 'hover card' }, 'not_exported', ['catalog', 'HoverCard', 'exact'], []],
  [{ need: 'modal dialog' }, 'candidates', ['component', 'Dialog', 'partial'], ['SYNONYM_USED']],
  [
    { need: 'icon download' },
    'candidates',
    ['component', 'Icon', 'partial'],
    ['UNMATCHED_TERMS', 'ENUM_VALUES_UNPUBLISHED']
  ],
  [{ need: 'page header slot' }, 'candidates', ['component', 'PageHeader', 'partial'], []],
  [{ need: 'error color' }, 'candidates', ['token', '--color-status-danger', 'partial'], ['SYNONYM_USED']],
  [{ need: 'stepper' }, 'not_found', null, ['UNMATCHED_TERMS']],
  [{ need: 'date picker' }, 'not_found', null, ['UNMATCHED_TERMS']],
  [{ component: 'Button', prop: 'variant', variant: 'danger' }, 'not_found', ['component', 'Button', 'exact'], []],
  [{ component: 'Button', prop: 'variant', variant: 'dark' }, 'found', ['component', 'Button', 'exact'], []],
  [{ component: 'Icon', prop: 'name', variant: 'download' }, 'unverifiable', ['component', 'Icon', 'exact'], []],
  [{ component: 'Dialog', prop: 'size' }, 'found', ['component', 'Dialog', 'exact'], []],
  [{ component: 'ModuleRail' }, 'not_exported', ['catalog', 'ModuleRail', 'exact'], []]
];

test('behavior on the installed artifact matches the approved table', () => {
  for (const [args, status, first, caveats] of table) {
    const result = find(args);
    const label = JSON.stringify(args);
    assert.equal(result.status, status, label);
    assert.deepEqual(identity(result.matches[0]), first, label);
    assert.deepEqual(codes(result), caveats, label);
    assert.equal(result.available, status === 'found', label);
  }
  const dialogSize = find({ component: 'Dialog', prop: 'size' });
  assert.deepEqual(dialogSize.checks[1], { hint: 'prop', value: 'size', result: 'found', detail: 'on DialogContent' });
  const danger = find({ component: 'Button', prop: 'variant', variant: 'danger' });
  assert.equal(danger.checks[2].result, 'not_found');
  assert.ok(danger.checks[2].detail.includes('primary'), danger.checks[2].detail);
  assert.ok(
    danger.matches.some((match) => match.kind === 'variant' && match.confidence === 'partial'),
    'partial matches show where `danger` does exist'
  );
  const toast = find({ need: 'toast' });
  assert.deepEqual(toast.matches[0].availability, { state: 'family', exports: ['ToastProvider', 'useToast'] });
  assert.equal(find({ need: 'icon download' }).matches[0].component, 'Icon');
});

test('register: a token overridden by the token scope reports its scoped value', () => {
  const scope = artifact.tokenScopes[0];
  const register = /data-eg-register="([^"]+)"/.exec(scope.selector)[1];
  const defaults = new Map(artifact.tokens.map((entry) => [entry.name, entry]));
  let checked = 0;
  for (const override of scope.overrides) {
    const token = defaults.get(override.name);
    if (token === undefined) {
      continue;
    }
    const result = find({ need: words(override.name).join(' '), register });
    const match = result.matches.find((entry) => entry.token?.name === override.name);
    assert.ok(match, override.name);
    assert.equal(match.registerValue, override.value, override.name);
    assert.equal(match.token.value, token.value, `${override.name} keeps its default value`);
    assert.ok(!codes(result).includes('UNKNOWN_REGISTER'), override.name);
    checked += 1;
  }
  assert.ok(checked > 10);
  const axis = artifact.components.find((component) => axisValues(component, 'register').length > 0);
  const registered = find({ component: axis.name, register });
  assert.deepEqual(registered.matches[0].registerValues, axisValues(axis, 'register'));
  assert.deepEqual(codes(find({ component: 'Button', register: 'no-such-register' })), ['UNKNOWN_REGISTER']);
});

test('synonyms: the table is small and every target resolves against the installed artifact', () => {
  assert.ok(SYNONYMS.length <= SYNONYM_LIMIT);
  const index = buildIndex(artifact);
  const kindsOfEntry = [
    ...index.exports.map((entry) => [entry.kind, entry.words]),
    ...index.catalogRows.map((row) => ['catalog', row.words]),
    ...index.recipes.map((recipe) => ['composition', recipe.words]),
    ...index.props.map((prop) => ['prop', prop.words]),
    ...index.tokens.map((token) => ['token', token.words]),
    ...index.variants.map((variant) => ['variant', variant.words])
  ];
  const unresolved = [];
  for (const synonym of SYNONYMS) {
    for (const target of synonym.targets) {
      const wanted = words(target);
      const resolves = kindsOfEntry.some(
        ([kind, entryWords]) =>
          (synonym.kinds === undefined || synonym.kinds.includes(kind)) &&
          wanted.every((word) => entryWords.includes(word))
      );
      if (!resolves) {
        unresolved.push(`${synonym.term} -> ${target}`);
      }
    }
  }
  assert.deepEqual(
    unresolved,
    [],
    'every synonym target must resolve to an export, catalog name, prop, variant value or token'
  );
  assert.ok(SYNONYMS.every((synonym) => wordKey(synonym.term) === synonym.term));
});

test('negative fixture: removing an export from the real artifact flips its answer', () => {
  const fixture = structuredClone(artifact);
  const removed = fixture.components.find((component) => component.name === 'ProgressBar');
  fixture.components = fixture.components.filter((component) => component !== removed);
  const flipped = createFindCapability(fixture)({ component: 'ProgressBar' });
  assert.equal(flipped.value.status, 'not_found', 'the catalog row alone never yields available: true');
  assert.equal(flipped.value.available, false);
  assert.equal(find({ component: 'ProgressBar' }).available, true);
});
