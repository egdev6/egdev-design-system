import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { selectSurface, surfaces as systemSurfaces } from '@egdev/system';
import { excerptOf } from '../dist/capability/matches.js';
import { createFolder, foldCandidates, needTerms, words } from '../dist/capability/normalize.js';
import { SYNONYM_LIMIT, SYNONYMS } from '../dist/capability/synonyms.js';
import { surfaces } from '../dist/capability/types.js';
import { createFindCapability } from '../dist/tools/find-capability.js';
import { artifactWith, catalogRow, exportRow, makeArtifact, prop, token } from './capability-fixture.mjs';

const find = (args, artifact = makeArtifact()) => {
  const outcome = createFindCapability(artifact)(args);
  assert.equal(outcome.ok, true, outcome.message);
  return outcome.value;
};
const label = (match) => {
  switch (match.kind) {
    case 'prop':
      return `prop ${match.component}.${match.prop}`;
    case 'variant':
      return `variant ${match.component}.${match.variant.axis}=${match.variant.value}`;
    case 'token':
      return `token ${match.token.name}`;
    default:
      return `${match.kind} ${match.component}`;
  }
};
const labels = (result) => result.matches.map(label);
const codes = (result) => result.caveats.map((caveat) => caveat.code);
const reversed = (artifact) => ({
  ...artifact,
  components: [...artifact.components].reverse(),
  catalog: [...artifact.catalog].reverse(),
  tokens: [...artifact.tokens].reverse(),
  compositionRecipes: [...artifact.compositionRecipes].reverse()
});

const guidance = {
  found:
    'Matches found in the installed artifact. Confirm with get_component before using one: a match shows that a name exists, not that it meets your need.',
  composition:
    'The catalog documents this as a composition of existing components, not a standalone export. Compose them',
  notExported:
    'The catalog lists this but @egdev/ui 4.5.6 does not export it: it may be retired, absorbed into another component or not built yet, and the artifact does not say which. Check its row in the catalog (https://github.com/egdev6/egdev-design-system/blob/main/docs/CATALOGO.md; `main` can be newer than the installed release) before deciding.',
  candidates:
    'Only partial matches. Inspect the closest with get_component; if none covers the need, follow the CATALOGACION order (reuse, variant, compose, extract, new) before requesting.',
  unverifiable:
    'The artifact does not publish enough data to confirm or refute this claim (see checks). Inspect the component source or docs, or ask the design-system maintainers',
  notFoundNeed:
    'Nothing in the installed artifact matched. This does not prove the need cannot be met by composing existing parts: check the composition guide in get_design_system_md, then consider a consumer request (draft_consumer_request) that describes the outcome, not a solution.',
  notFoundClaim:
    'The claim does not hold in the installed artifact (see checks); partial matches show where the missing piece exists elsewhere. If the need is real and no alternative covers it, consider a consumer request (draft_consumer_request) that describes the outcome, not a solution.'
};

test('surface scopes the answer through the filter of @egdev/system, and never falls back to the full inventory', () => {
  assert.deepEqual([...surfaces], [...systemSurfaces]);
  const artifact = makeArtifact();
  for (const row of artifact.components) {
    row.surface = row.name === 'Footer' ? 'web' : 'common';
  }
  const run = createFindCapability(artifact, selectSurface);
  const names = (args) => run(args).value.matches.map((match) => match.component);
  assert.ok(names({ component: 'Footer' }).includes('Footer'));
  assert.ok(names({ component: 'Footer', surface: 'web' }).includes('Footer'));
  assert.ok(!names({ component: 'Footer', surface: 'app' }).includes('Footer'));
  assert.throws(
    () => createFindCapability(artifact)({ component: 'Footer', surface: 'app' }),
    /needs a surface filter/
  );
});

test('omitting surface preserves complete #789 base outcomes, even with marks on the fixture', () => {
  const artifact = makeArtifact();
  for (const row of [...artifact.components, ...artifact.catalog]) {
    row.surface = row.name === 'Footer' ? 'web' : row.name.startsWith('TopBar') ? 'app' : 'common';
  }
  const run = createFindCapability(artifact);
  const responses = [
    { need: 'progress bar' },
    { component: 'Button', prop: 'variant', variant: 'primary' },
    { need: '--content-max', register: 'pulso' },
    { need: 'Toast' },
    { register: 'pulso' }
  ].map(run);
  assert.equal(
    createHash('sha256').update(JSON.stringify(responses)).digest('hex'),
    'cd15a4c48e5ccc5d462e921d4cfae97a16122057a039f6ef1f5a570b6883ec01'
  );
});

test('normalization splits identifiers, strips diacritics and keeps only [a-z0-9] words', () => {
  assert.deepEqual(words('topBar'), ['top', 'bar']);
  assert.deepEqual(words('TopBar'), ['top', 'bar']);
  assert.deepEqual(words('top-bar'), ['top', 'bar']);
  assert.deepEqual(words('--color-focus-ring'), ['color', 'focus', 'ring']);
  assert.deepEqual(words('URLInput'), ['url', 'input']);
  assert.deepEqual(words('useToast'), ['use', 'toast']);
  assert.deepEqual(words('Café Crème'), ['cafe', 'creme']);
  assert.deepEqual(words('--color-alpha-black-25'), ['color', 'alpha', 'black', '25']);
  assert.deepEqual(words('日本語のボタン'), []);
});

test('need terms drop stop words and duplicates and keep at most twelve words', () => {
  assert.deepEqual(needTerms('I need a progress bar for the settings page'), ['progress', 'bar', 'settings', 'page']);
  assert.deepEqual(needTerms('bar bar BAR'), ['bar']);
  assert.deepEqual(needTerms('the of and'), []);
  assert.deepEqual(needTerms('a component with a variant prop option'), []);
  const long = needTerms('one two three four five six seven eight nine ten eleven twelve thirteen fourteen');
  assert.equal(long.length, 12);
  assert.deepEqual(long.slice(-1), ['twelve']);
});

test('plural folding is validated against the vocabulary and never stems', () => {
  assert.ok(foldCandidates('focus').includes('focu'), 'a candidate is only a candidate');
  const fold = createFolder(new Set(['focus', 'radius', 'tab', 'tabs', 'entry', 'entries', 'box', 'boxes']));
  assert.deepEqual([...fold('focus')], ['focus']);
  assert.deepEqual([...fold('radius')], ['radius']);
  assert.deepEqual([...fold('tab')].sort(), ['tab', 'tabs']);
  assert.deepEqual([...fold('tabs')].sort(), ['tab', 'tabs']);
  assert.deepEqual([...fold('entries')].sort(), ['entries', 'entry']);
  assert.deepEqual([...fold('entry')].sort(), ['entries', 'entry']);
  assert.deepEqual([...fold('boxes')].sort(), ['box', 'boxes']);
  assert.deepEqual([...fold('zzz')], []);
});

test('a need written as a singular or plural of a name matches through folding', () => {
  assert.deepEqual(labels(find({ need: 'tab' })).slice(0, 1), ['component Tabs']);
  assert.equal(find({ need: 'tab' }).matches[0].confidence, 'strong');
  assert.equal(find({ need: 'tabs' }).matches[0].confidence, 'exact');
  assert.deepEqual(labels(find({ need: 'bars progress' })).slice(0, 1), ['component ProgressBar']);
  assert.equal(find({ need: 'bars progress' }).matches[0].confidence, 'strong');
});

test('an exact name match answers found with the complete result shape', () => {
  const artifact = makeArtifact();
  const result = find({ need: 'progress bar' }, artifact);
  assert.deepEqual(Object.keys(result), [
    'designSystem',
    'query',
    'available',
    'status',
    'matches',
    'unmatchedTerms',
    'caveats',
    'searched',
    'omitted',
    'guidance'
  ]);
  assert.deepEqual(result.designSystem, {
    name: artifact.name,
    schemaVersion: artifact.schemaVersion,
    packages: artifact.packages
  });
  assert.deepEqual(result.query, {
    need: 'progress bar',
    component: null,
    prop: null,
    variant: null,
    register: null,
    terms: ['progress', 'bar'],
    mode: 'discovery'
  });
  assert.equal(result.available, true);
  assert.equal(result.status, 'found');
  assert.equal(result.guidance, guidance.found);
  assert.deepEqual(result.unmatchedTerms, []);
  assert.deepEqual(result.caveats, []);
  const [first] = result.matches;
  assert.equal(first.rank, 1);
  assert.equal(first.kind, 'component');
  assert.equal(first.component, 'ProgressBar');
  assert.equal(first.confidence, 'exact');
  assert.equal(first.coverage, 1);
  assert.deepEqual(first.matchedTerms, ['progress', 'bar']);
  assert.equal(first.level, 'atom');
  assert.equal(first.source, 'packages/ui/src/progressBar/types.ts');
  assert.deepEqual(first.availability, { state: 'available', package: '@egdev/ui' });
  assert.deepEqual(first.why, ['export name "ProgressBar" matches: progress, bar']);
  // `TopBar` shares the word `bar`: a partial match, ranked after the helper that covers both terms.
  assert.deepEqual(labels(result), ['component ProgressBar', 'recipe-helper progressBarVariants', 'component TopBar']);
  assert.deepEqual(
    result.matches.map((match) => match.confidence),
    ['exact', 'partial', 'partial']
  );
  assert.equal(result.matches[1].coverage, 1, 'helpers are capped at partial although every term hit');
  assert.equal(result.matches[2].coverage, 0.5);
  assert.deepEqual(result.unmatchedTerms, []);
});

test('searched counts describe what was indexed', () => {
  const artifact = makeArtifact();
  const triples = new Set();
  for (const component of artifact.components) {
    for (const entry of component.anatomy) {
      for (const [axis, values] of Object.entries(entry.variants)) {
        for (const value of Object.keys(values)) {
          triples.add(`${component.name}|${axis}|${value}`);
        }
      }
    }
  }
  assert.deepEqual(find({ need: 'progress bar' }, artifact).searched, {
    exports: artifact.components.length,
    props: artifact.components.reduce((count, component) => count + component.props.length, 0),
    variantValues: triples.size,
    catalogRows: artifact.catalog.length,
    recipes: artifact.compositionRecipes.length,
    tokens: artifact.tokens.length
  });
});

test('confidence labels follow the documented rules', () => {
  const rows = [
    ['progress bar', 'found', 'component ProgressBar', 'exact'],
    ['a progress bar please', 'found', 'component ProgressBar', 'exact'],
    ['bar progress', 'found', 'component ProgressBar', 'strong'],
    ['progress meter', 'candidates', 'component ProgressBar', 'partial'],
    ['popup', 'candidates', 'component Popover', 'partial'],
    ['keyboard trap', 'candidates', 'prop Popover.modal', 'weak']
  ];
  for (const [need, status, first, confidence] of rows) {
    const result = find({ need });
    assert.equal(result.status, status, need);
    assert.equal(label(result.matches[0]), first, need);
    assert.equal(result.matches[0].confidence, confidence, need);
    assert.equal(result.available, status === 'found', need);
  }
});

test('hooks, helpers and utilities never exceed partial and are labelled by kind', () => {
  const cn = find({ need: 'cn' });
  assert.equal(cn.status, 'candidates');
  assert.equal(cn.available, false);
  assert.equal(cn.matches[0].kind, 'utility');
  assert.equal(cn.matches[0].confidence, 'partial');
  assert.deepEqual(codes(cn), ['NON_COMPONENT_EXPORT']);
  const toast = find({ need: 'toast' });
  assert.equal(toast.matches.find((match) => match.component === 'useToast').kind, 'hook');
  assert.equal(toast.matches.find((match) => match.component === 'useToast').confidence, 'partial');
  assert.deepEqual(codes(toast), [], 'a hook among the matches is not a caveat unless it decides the answer');
});

test('a catalog row classified as a family counts as available and lists its exports', () => {
  const result = find({ need: 'toast' });
  assert.equal(result.status, 'found');
  assert.equal(result.available, true);
  assert.deepEqual(labels(result), ['catalog Toast', 'component ToastProvider', 'hook useToast']);
  assert.deepEqual(
    result.matches.map((match) => match.confidence),
    ['exact', 'strong', 'partial']
  );
  assert.equal(result.matches[0].level, 'molecule');
  assert.deepEqual(result.matches[0].availability, { state: 'family', exports: ['ToastProvider', 'useToast'] });
  assert.equal(result.omitted, 1, 'the description-only hit is counted as omitted');
});

test('composition, absorbed and not-exported catalog rows are classified, never reported as missing', () => {
  const composition = find({ need: 'user menu' });
  assert.equal(composition.status, 'composition');
  assert.equal(composition.available, false);
  assert.deepEqual(labels(composition), ['catalog UserMenu', 'part TopBarUserMenu', 'component Menu']);
  assert.deepEqual(composition.matches[0].availability, { state: 'composition', composes: ['Avatar, Menu'] });
  assert.ok(composition.guidance.startsWith(guidance.composition));
  assert.deepEqual(composition.unmatchedTerms, []);

  const absorbed = find({ need: 'list item row variant' });
  assert.equal(absorbed.status, 'not_exported');
  assert.equal(label(absorbed.matches[0]), 'catalog ListItem row variant');
  assert.deepEqual(absorbed.matches[0].availability, { state: 'absorbed', composes: ['ListItem'] });
  assert.equal(
    absorbed.matches.filter((match) => match.component === 'ListItem row variant').length,
    1,
    'three rows with one name are one match'
  );
  assert.ok(absorbed.guidance.startsWith(guidance.notExported));

  const retired = find({ need: 'hover card' });
  assert.equal(retired.status, 'not_exported');
  assert.equal(retired.available, false);
  assert.deepEqual(labels(retired), ['catalog HoverCard']);
  assert.deepEqual(retired.matches[0].availability, { state: 'not_exported' });
  assert.ok(retired.guidance.startsWith(guidance.notExported));
});

test('a documented composition recipe answers composition with its components and a guidance excerpt', () => {
  const result = find({ need: 'session preview' });
  assert.equal(result.status, 'composition');
  assert.equal(label(result.matches[0]), 'composition Session preview');
  assert.equal(result.matches[0].confidence, 'exact');
  assert.deepEqual(result.matches[0].availability, {
    state: 'composition',
    components: ['Surface', 'Badge', 'TerminalCard']
  });
  assert.equal(
    result.matches[0].excerpt,
    'When no existing organism fits, compose a Surface containing Badge and TerminalCard'
  );
});

test('parts rank below components and are suppressed when their parent matched at least as well', () => {
  assert.deepEqual(labels(find({ need: 'dialog' })), ['component Dialog', 'component AlertDialog']);
  assert.deepEqual(labels(find({ need: 'dialog content' })), [
    'part DialogContent',
    'component Dialog',
    'component AlertDialog'
  ]);
});

test('terms already explained by a name are not searched as variant values', () => {
  const icon = find({ need: 'icon' });
  assert.deepEqual(labels(icon), ['component Icon', 'prop Button.iconPosition']);
  assert.equal(icon.omitted, 1, 'only the description-only hit on Icon.name is left out');
  assert.ok(!labels(icon).some((entry) => entry.startsWith('variant ')), 'Indicator and Kicker values stay out');
  const danger = find({ need: 'danger' });
  assert.deepEqual(labels(danger), [
    'variant Badge.tone=danger',
    'variant Menu.tone=danger',
    'token --color-status-danger'
  ]);
  assert.equal(danger.status, 'found');
});

test('synonyms are named, capped at partial and never turn a need into found', () => {
  const modal = find({ need: 'modal dialog' });
  assert.equal(modal.status, 'candidates');
  assert.equal(modal.available, false);
  assert.deepEqual(labels(modal), ['component Dialog', 'component AlertDialog', 'prop Popover.modal']);
  assert.equal(modal.matches[0].confidence, 'partial');
  assert.equal(modal.matches[0].coverage, 1);
  assert.deepEqual(modal.matches[0].matchedTerms, ['modal', 'dialog']);
  assert.ok(modal.matches[0].why.some((entry) => entry.includes('"modal"') && entry.includes('"dialog"')));
  assert.deepEqual(codes(modal), ['SYNONYM_USED']);
  assert.ok(modal.guidance.startsWith(guidance.candidates));
  // Same tier and coverage: the export-name field class precedes the catalog-name class.
  assert.deepEqual(labels(find({ need: 'snackbar' })), ['component ToastProvider', 'hook useToast', 'catalog Toast']);
  assert.equal(find({ need: 'snackbar' }).status, 'candidates');
});

test('a synonym restricted to tokens only reaches tokens', () => {
  const error = find({ need: 'error color' });
  assert.deepEqual(labels(error), ['token --color-status-danger']);
  assert.equal(error.status, 'candidates');
  assert.equal(error.matches[0].confidence, 'partial');
  assert.deepEqual(codes(error), ['SYNONYM_USED']);
  assert.ok(!labels(find({ need: 'error' })).some((entry) => entry.startsWith('variant ')));
});

test('the synonym table stays small and well formed', () => {
  assert.equal(SYNONYM_LIMIT, 40);
  assert.ok(SYNONYMS.length >= 1 && SYNONYMS.length <= SYNONYM_LIMIT, `${SYNONYMS.length} entries`);
  const terms = SYNONYMS.map((entry) => entry.term);
  assert.equal(new Set(terms).size, terms.length, 'one entry per term');
  for (const entry of SYNONYMS) {
    assert.deepEqual(words(entry.term), [entry.term], `${entry.term}: a single normalized word`);
    assert.ok(entry.targets.length > 0 && entry.targets.every((target) => words(target).length > 0), entry.term);
  }
});

test('description-only hits are weak, need every term and never outrank or accompany stronger hits', () => {
  const weak = find({ need: 'keyboard trap' });
  assert.deepEqual(labels(weak), ['prop Popover.modal']);
  assert.equal(weak.matches[0].confidence, 'weak');
  assert.equal(weak.matches[0].coverage, 1);
  assert.equal(weak.matches[0].excerpt, 'Trap keyboard focus inside the popover while it is open');
  assert.equal(weak.status, 'candidates');
  assert.deepEqual(labels(find({ need: 'keyboard' })), ['prop Popover.modal']);
  const outranked = find({ need: 'keyboard popover' });
  assert.deepEqual(labels(outranked), ['component Popover']);
  assert.equal(outranked.omitted, 1, 'the weak candidate was left out because a stronger one exists');
  assert.deepEqual(
    labels(find({ need: 'keyboard chart' })),
    [],
    'one hit of two terms is too little for the weak tier'
  );
});

test('tokens need every term and rank by unmatched identifier words', () => {
  const result = find({ need: 'focus ring' });
  assert.equal(result.status, 'found');
  assert.deepEqual(labels(result), ['token --color-focus-ring', 'token --color-focus-ring-inverse']);
  assert.deepEqual(result.matches[0].token, {
    name: '--color-focus-ring',
    group: 'theme',
    value: 'var(--color-brand)'
  });
  assert.deepEqual(result.matches[0].availability, { state: 'available', package: '@egdev/tokens' });
  assert.deepEqual(labels(find({ need: 'focus ring chart' })), [], 'a token with one unmatched term is no match');
});

test('no-match needs answer an explicit not_found that says what it does not prove', () => {
  const result = find({ need: 'quantum flux capacitor' });
  assert.equal(result.status, 'not_found');
  assert.equal(result.available, false);
  assert.deepEqual(result.matches, []);
  assert.deepEqual(result.unmatchedTerms, ['quantum', 'flux', 'capacitor']);
  assert.deepEqual(result.caveats, [
    { code: 'UNMATCHED_TERMS', message: 'No name or value in the artifact matched: quantum, flux, capacitor.' }
  ]);
  assert.equal(result.omitted, 0);
  assert.equal(result.guidance, guidance.notFoundNeed);
});

test('a need without searchable words is a normal not_found with its own caveat', () => {
  for (const need of ['the of and', '日本語のボタン', '   ', '!!!']) {
    const result = find({ need });
    assert.equal(result.status, 'not_found', need);
    assert.deepEqual(result.query.terms, [], need);
    assert.deepEqual(result.matches, [], need);
    assert.deepEqual(codes(result), ['NO_SEARCHABLE_TERMS'], need);
  }
});

test('unmatched terms are listed and an unpublished enum caveat names the matched components', () => {
  const result = find({ need: 'icon download' });
  assert.equal(result.status, 'candidates');
  assert.equal(label(result.matches[0]), 'component Icon');
  assert.equal(result.matches[0].confidence, 'partial');
  assert.equal(result.matches[0].coverage, 0.5);
  assert.deepEqual(result.unmatchedTerms, ['download']);
  assert.deepEqual(codes(result), ['UNMATCHED_TERMS', 'ENUM_VALUES_UNPUBLISHED']);
  assert.ok(result.caveats[1].message.includes('Icon.name'));
});

test('ranking follows tier, coverage, field class, kind, unmatched words and code-unit order', () => {
  const fields = artifactWith({
    exports: [exportRow('DeltaBox'), exportRow('Host', { props: [prop('deltaStep', 'number', 'Step.')] })],
    catalog: [catalogRow('DeltaRow', 'molecule', { available: false })],
    recipes: [{ id: 'Delta Flow', guidance: 'Compose delta parts.', components: ['Surface'] }],
    tokens: [token('--delta-size', '4px')]
  });
  assert.deepEqual(labels(find({ need: 'delta' }, fields)), [
    'component DeltaBox',
    'catalog DeltaRow',
    'composition Delta Flow',
    'prop Host.deltaStep',
    'token --delta-size'
  ]);
  const kinds = artifactWith({
    exports: [
      exportRow('EchoCard'),
      exportRow('Host', { parts: ['EchoPart'] }),
      exportRow('EchoPart'),
      exportRow('useEcho'),
      exportRow('echoVariants'),
      exportRow('echoUtil')
    ]
  });
  assert.deepEqual(labels(find({ need: 'echo' }, kinds)), [
    'component EchoCard',
    'part EchoPart',
    'hook useEcho',
    'recipe-helper echoVariants',
    'utility echoUtil'
  ]);
  const unmatched = find({ need: 'dialog' });
  assert.deepEqual(labels(unmatched).slice(0, 2), ['component Dialog', 'component AlertDialog']);
  const names = artifactWith({
    exports: [exportRow('Host')],
    tokens: [token('--sigma-a', '1px'), token('--sigma-B', '2px'), token('--sigma-b', '3px')]
  });
  assert.deepEqual(labels(find({ need: 'sigma' }, names)), ['token --sigma-B', 'token --sigma-a', 'token --sigma-b']);
});

test('tiers and caps keep exact and strong at five, partial at three, eight in total, and count omissions', () => {
  const strong = artifactWith({ exports: 'ABCDEFGH'.split('').map((letter) => exportRow(`Panel${letter}`)) });
  const five = find({ need: 'panel' }, strong);
  assert.deepEqual(
    labels(five),
    ['PanelA', 'PanelB', 'PanelC', 'PanelD', 'PanelE'].map((name) => `component ${name}`)
  );
  assert.equal(five.omitted, 3);
  const withExact = artifactWith({
    exports: [exportRow('Panel'), ...'ABCDEFGH'.split('').map((letter) => exportRow(`Panel${letter}`))]
  });
  const exact = find({ need: 'panel' }, withExact);
  assert.deepEqual(
    labels(exact),
    ['Panel', 'PanelA', 'PanelB', 'PanelC', 'PanelD'].map((name) => `component ${name}`)
  );
  assert.equal(exact.omitted, 4);
  const partial = find({ need: 'panel rail' }, strong);
  assert.deepEqual(
    labels(partial),
    ['PanelA', 'PanelB', 'PanelC'].map((name) => `component ${name}`)
  );
  assert.equal(partial.omitted, 5);
  assert.equal(partial.status, 'candidates');
  const mixed = artifactWith({
    exports: [
      exportRow('PanelRail'),
      ...'ABCDEF'.split('').map((letter) => exportRow(`PanelRail${letter}`)),
      ...'ABCDEF'.split('').map((letter) => exportRow(`Panel${letter}`))
    ]
  });
  const eight = find({ need: 'panel rail' }, mixed);
  assert.equal(eight.matches.length, 8);
  assert.deepEqual(
    eight.matches.map((match) => match.confidence),
    ['exact', 'strong', 'strong', 'strong', 'strong', 'partial', 'partial', 'partial']
  );
  assert.deepEqual(
    eight.matches.map((match) => match.rank),
    [1, 2, 3, 4, 5, 6, 7, 8]
  );
  assert.equal(eight.omitted, 5);
});

test('the result does not depend on the order of the artifact arrays', () => {
  const artifact = makeArtifact();
  const needs = ['toast', 'dialog', 'modal dialog', 'danger', 'focus ring', 'user menu', 'size', 'icon', 'tab'];
  for (const need of needs) {
    assert.equal(JSON.stringify(find({ need }, reversed(artifact))), JSON.stringify(find({ need }, artifact)), need);
  }
  for (const args of [
    { component: 'Dialog', prop: 'size' },
    { component: 'Button', prop: 'variant', variant: 'danger' },
    { prop: 'size' },
    { variant: 'danger' },
    { component: 'Toast' }
  ]) {
    assert.equal(JSON.stringify(find(args, reversed(artifact))), JSON.stringify(find(args, artifact)), String(args));
  }
});

test('claims are a conjunction: a refuted variant fails the claim although the component exists', () => {
  const refuted = find({ component: 'Button', prop: 'variant', variant: 'danger' });
  assert.equal(refuted.status, 'not_found');
  assert.equal(refuted.available, false);
  assert.equal(refuted.query.mode, 'claim');
  assert.deepEqual(refuted.query.terms, []);
  assert.deepEqual(refuted.checks, [
    { hint: 'component', value: 'Button', result: 'found' },
    { hint: 'prop', value: 'variant', result: 'found' },
    { hint: 'variant', value: 'danger', result: 'not_found', detail: 'known values: primary, secondary, neutral, dark' }
  ]);
  assert.deepEqual(labels(refuted), [
    'component Button',
    'prop Button.variant',
    'variant Badge.tone=danger',
    'variant Menu.tone=danger'
  ]);
  assert.deepEqual(
    refuted.matches.map((match) => [match.rank, match.confidence]),
    [
      [1, 'exact'],
      [2, 'exact'],
      [3, 'partial'],
      [4, 'partial']
    ]
  );
  assert.equal(refuted.matches[0].level, 'atom');
  assert.deepEqual(refuted.matches[0].why, ['component hint equals export name "Button"']);
  assert.equal(refuted.matches[1].excerpt, 'Material treatment');
  assert.equal(refuted.matches[1].valuesKnown, true);
  assert.deepEqual(refuted.matches[1].why, ['prop hint equals prop "variant" of "Button"']);
  assert.deepEqual(refuted.matches[2].why, ['value "danger" exists on axis "tone" of "Badge"']);
  assert.deepEqual(codes(refuted), []);
  assert.equal(refuted.guidance, guidance.notFoundClaim);

  const confirmed = find({ component: 'Button', prop: 'variant', variant: 'dark' });
  assert.equal(confirmed.status, 'found');
  assert.equal(confirmed.available, true);
  assert.deepEqual(
    confirmed.checks.map((check) => check.result),
    ['found', 'found', 'found']
  );
  assert.deepEqual(labels(confirmed), ['component Button', 'prop Button.variant', 'variant Button.variant=dark']);
  assert.equal(confirmed.guidance, guidance.found);
});

test('prop claims look on the component and its parts and name the part', () => {
  const result = find({ component: 'Dialog', prop: 'size' });
  assert.equal(result.status, 'found');
  assert.deepEqual(result.checks, [
    { hint: 'component', value: 'Dialog', result: 'found' },
    { hint: 'prop', value: 'size', result: 'found', detail: 'on DialogContent' }
  ]);
  assert.equal(label(result.matches[0]), 'component Dialog');
  assert.equal(label(result.matches[1]), 'prop DialogContent.size');
  assert.deepEqual(find({ component: 'Dialog', prop: 'size', variant: 'lg' }).checks[2].result, 'found');
  const xl = find({ component: 'Dialog', prop: 'size', variant: 'xl' });
  assert.equal(xl.status, 'not_found');
  assert.equal(xl.checks[2].detail, 'known values: sm, md, lg');
  const missing = find({ component: 'Button', prop: 'nope' });
  assert.equal(missing.status, 'not_found');
  assert.equal(missing.checks[1].result, 'not_found');
  assert.ok(missing.checks[1].detail.startsWith('known props: '));
  assert.ok(missing.checks[1].detail.includes('variant'));
  assert.equal(find({ component: 'Button', prop: 'size' }).matches[1].convention.id, 'control-size');
  assert.equal(
    find({ component: 'Button', prop: 'size' }).matches[1].excerpt,
    'Control size',
    'the excerpt is the first sentence without its period'
  );
  assert.deepEqual(find({ component: 'Button', prop: 'size' }).matches[1].convention, {
    id: 'control-size',
    status: 'approved'
  });
});

test('variant claims use anatomy axis values, true and false for booleans, and say when nothing is published', () => {
  assert.equal(find({ component: 'Button', prop: 'loading', variant: 'true' }).status, 'found');
  const maybe = find({ component: 'Popover', prop: 'modal', variant: 'maybe' });
  assert.equal(maybe.status, 'not_found');
  assert.equal(maybe.checks[2].detail, 'known values: true, false');
  assert.equal(find({ component: 'Popover', prop: 'modal', variant: 'true' }).status, 'found');

  const unpublished = find({ component: 'Icon', prop: 'name', variant: 'download' });
  assert.equal(unpublished.status, 'unverifiable');
  assert.equal(unpublished.available, false);
  assert.equal(unpublished.checks[2].result, 'unverifiable');
  assert.ok(unpublished.checks[2].detail.includes('Icon.name'));
  assert.equal(unpublished.matches[1].valuesKnown, false);
  assert.deepEqual(codes(unpublished), []);
  assert.ok(unpublished.guidance.startsWith(guidance.unverifiable));

  const notApplicable = find({ component: 'Button', prop: 'label', variant: 'anything' });
  assert.equal(notApplicable.checks[2].result, 'not_applicable');
  assert.equal(notApplicable.status, 'found', 'not_applicable passes the conjunction, as approved');
});

test('older artifacts retain their exact lookup results for the enriched surfaces', () => {
  const run = createFindCapability(makeArtifact());
  const queries = [
    { component: 'Toast' },
    { component: 'HoverCard' },
    { component: 'ListItem row variant' },
    { component: 'Button', prop: 'variant', variant: 'danger' },
    { component: 'Icon', prop: 'name', variant: 'download' },
    { need: 'keyboard trap' },
    { need: 'icon download' },
    { component: 'Button', prop: 'size' }
  ];
  const digest = createHash('sha256')
    .update(JSON.stringify(queries.map(run)))
    .digest('hex');
  assert.equal(digest, '651eca740e5abe77ca490c240a9bbc43f58751fe843a8caa648ae0cc751e16d7');
});

test('published enum values override same-name axes for claims and discovery', () => {
  const artifact = artifactWith({
    exports: [
      exportRow('Mark', {
        props: [
          prop('variant', 'enum', '', { values: ['full', 'wordmark'] }),
          prop('level', 'enum', '', { values: [1, 2, 10] })
        ],
        axes: { variant: ['axis-only', 'full'], register: ['grafito'] }
      })
    ]
  });
  const result = find({ component: 'Mark', prop: 'variant', variant: 'wordmark' }, artifact);
  assert.equal(result.status, 'found');
  assert.equal(result.available, true);
  assert.deepEqual(result.checks[2], { hint: 'variant', value: 'wordmark', result: 'found' });
  assert.equal(result.matches[1].valuesKnown, true);
  assert.deepEqual(labels(result), ['component Mark', 'prop Mark.variant', 'variant Mark.variant=wordmark']);
  for (const prop of ['variant', undefined]) {
    const stale = find({ component: 'Mark', prop, variant: 'axis-only' }, artifact);
    assert.equal(stale.status, 'not_found');
    assert.equal(stale.available, false);
  }
  assert.deepEqual(find({ component: 'Mark', prop: 'variant', variant: 'axis-only' }, artifact).checks[2], {
    hint: 'variant',
    value: 'axis-only',
    result: 'not_found',
    detail: 'known values: full, wordmark'
  });
  for (const value of ['wordmark', 'grafito']) {
    assert.equal(find({ need: value }, artifact).status, 'found');
  }
  assert.equal(find({ need: 'axis-only' }, artifact).status, 'not_found');
  assert.equal(find({ component: 'Mark', prop: 'level', variant: '2' }, artifact).status, 'found');
  assert.deepEqual(find({ component: 'Mark', prop: 'level', variant: '-2' }, artifact).checks[2], {
    hint: 'variant',
    value: '-2',
    result: 'not_found',
    detail: 'known values: 1, 2, 10'
  });
});

test('published catalog status and family exports take priority over name inference', () => {
  const artifact = artifactWith({
    exports: [exportRow('GroupPart'), exportRow('Other')],
    catalog: [
      catalogRow('Group', 'recipe', { available: false, status: 'family', exports: ['Other'] }),
      catalogRow('GroupPart', 'atom', { available: true }),
      catalogRow('Other', 'atom'),
      catalogRow('GroupPlan', 'molecule', { available: false, status: 'composition', composes: ['Other'] })
    ]
  });
  for (const hint of [{ component: 'Group' }, { need: 'Group' }]) {
    const result = find(hint, artifact);
    assert.equal(result.status, 'found');
    assert.equal(result.available, true);
    assert.deepEqual(result.matches[0].availability, { state: 'family', exports: ['Other'] });
  }
  const inferred = structuredClone(artifact);
  delete inferred.catalog[0].exports;
  assert.deepEqual(find({ component: 'Group' }, inferred).matches[0].availability, {
    state: 'family',
    exports: ['GroupPart']
  });
  const composition = find({ component: 'GroupPlan' }, artifact);
  assert.equal(composition.status, 'composition');
  assert.deepEqual(composition.matches[0].availability, { state: 'composition', composes: ['Other'] });
});

test('retired matches give the replacement and record without claiming availability', () => {
  const artifact = makeArtifact();
  const record = 'docs/components/hover-card/RETIRED.md';
  const recordUrl = `https://github.com/egdev6/egdev-design-system/blob/main/${record}`;
  Object.assign(
    artifact.catalog.find((row) => row.name === 'HoverCard'),
    {
      status: 'retired',
      replacement: ['Popover'],
      specPath: record
    }
  );
  for (const hint of [{ component: 'HoverCard', prop: 'side' }, { need: 'hover card' }]) {
    const answer = find(hint, artifact);
    assert.equal(answer.status, 'not_exported');
    assert.equal(answer.available, false);
    assert.deepEqual(answer.matches[0].availability, { state: 'retired', replacement: ['Popover'], recordUrl });
    assert.ok(answer.guidance.includes(recordUrl));
    assert.match(answer.guidance, /retired.*Popover/);
    assert.doesNotMatch(answer.guidance, /does not say which/);
    if (answer.checks) {
      assert.deepEqual(
        answer.checks.map(({ result }) => result),
        ['not_exported', 'unverifiable']
      );
    }
  }
});

test('legacy hints point to successors without claiming availability or merging absorbed rows', () => {
  const absorbed = (legacyName, owner) =>
    catalogRow('Old row', 'molecule', { available: false, legacyName, status: 'absorbed', composes: [owner] });
  const artifact = artifactWith({
    exports: ['FieldMessage', 'Input', 'Notice', 'Panel', 'Toast', 'Popover'].map((name) => exportRow(name)),
    catalog: [
      catalogRow('Input', 'atom', { legacyName: 'Field (input)' }),
      catalogRow('FieldMessage', 'atom', { legacyName: 'Field message' }),
      catalogRow('OldOverlay', 'atom', {
        available: false,
        status: 'retired',
        legacyName: 'OldOverlayAlias',
        replacement: ['Popover'],
        specPath: 'docs/components/old-overlay/RETIRED.md'
      }),
      absorbed('ArticleItem', 'Notice'),
      absorbed('NoteItem', 'Panel'),
      absorbed('StreamItem', 'Toast')
    ]
  });
  for (const [legacy, successor, status] of [
    ['Field (input)', 'Input', 'candidates'],
    ['Field message', 'FieldMessage', 'candidates'],
    ['OldOverlayAlias', 'OldOverlay', 'candidates'],
    ['ArticleItem', 'Old row', 'not_exported'],
    ['note-item', 'Old row', 'not_exported'],
    ['StreamItem', 'Old row', 'not_exported']
  ]) {
    for (const args of [{ component: legacy }, { need: legacy }]) {
      const result = find(args, artifact);
      assert.equal(result.status, status, legacy);
      assert.equal(result.available, false, legacy);
      assert.equal(result.matches[0].component, successor, legacy);
      if (legacy === 'OldOverlayAlias') {
        assert.deepEqual(result.matches[0].availability.replacement, ['Popover']);
        assert.match(result.guidance, /retired.*Popover/);
      }
    }
  }
  for (const [legacy, owner] of [
    ['ArticleItem', 'Notice'],
    ['note-item', 'Panel'],
    ['StreamItem', 'Toast']
  ]) {
    const result = find({ component: legacy }, artifact);
    assert.deepEqual(result.matches[0].availability, { state: 'absorbed', composes: [owner] });
    assert.ok(result.guidance.includes(`absorbed into ${owner}`));
    assert.doesNotMatch(result.guidance, /does not say which/);
  }
  assert.equal(find({ component: 'FieldMessage' }, artifact).status, 'found');
  assert.equal(find({ need: 'FieldMessage' }, artifact).status, 'found');
});

test('summaries supply an excerpt and only weak discovery evidence after two distinct hits', () => {
  const artifact = artifactWith({
    exports: [exportRow('Badge', { summary: 'Marks quarantined specimens.' }), exportRow('Panel')]
  });
  assert.equal(find({ component: 'Badge' }, artifact).matches[0].excerpt, 'Marks quarantined specimens');
  const weak = find({ need: 'quarantined specimens' }, artifact);
  assert.equal(weak.status, 'candidates');
  assert.equal(weak.available, false);
  assert.deepEqual(labels(weak), ['component Badge']);
  assert.equal(weak.matches[0].confidence, 'weak');
  assert.equal(weak.matches[0].excerpt, 'Marks quarantined specimens');
  assert.deepEqual(weak.matches[0].matchedTerms, ['quarantined', 'specimens']);
  assert.equal(find({ need: 'specimens specimens' }, artifact).status, 'not_found');
  assert.deepEqual(labels(find({ need: 'panel quarantined specimens' }, artifact)), ['component Panel']);
});

test('naming meanings annotate a real prop and aliases never claim that a prop is available', () => {
  const artifact = makeArtifact();
  const meaning = 'Physical size of the control.';
  Object.assign(artifact.propNaming[0], {
    meaning,
    aliases: ['controlExtent'],
    components: ['Button', 'Icon', 'Spinner']
  });
  const actual = find({ component: 'Button', prop: 'size' }, artifact);
  assert.equal(actual.status, 'found');
  assert.deepEqual(actual.matches[1].convention, { id: 'control-size', status: 'approved', meaning });
  const alias = find({ component: 'Button', prop: 'controlExtent' }, artifact);
  assert.equal(alias.status, 'candidates');
  assert.equal(alias.available, false);
  assert.equal(alias.matches[1].confidence, 'partial');
  assert.equal(alias.matches[1].prop, 'size');
  assert.deepEqual(alias.matches[1].convention, actual.matches[1].convention);
  const need = find({ need: 'control extent' }, artifact);
  assert.equal(need.status, 'candidates');
  assert.deepEqual(labels(need), ['prop Button.size', 'prop Icon.size']);
  assert.ok(need.matches.every((match) => match.confidence === 'partial'));
  for (const prop of ['size', 'controlExtent']) {
    assert.equal(find({ component: 'Spinner', prop }, artifact).status, 'not_found');
  }
});

test('hints are compared on normalized words and checked against exports before catalog rows', () => {
  assert.equal(find({ component: 'top-bar' }).matches[0].component, 'TopBar');
  assert.equal(find({ component: 'topBar' }).status, 'found');
  assert.equal(find({ component: 'BUTTON' }).status, 'found');
  assert.equal(find({ component: 'Button', prop: 'icon-position' }).status, 'found');
});

test('catalog classes answer claims about components that are not plain exports', () => {
  const family = find({ component: 'Toast' });
  assert.equal(family.status, 'found');
  assert.equal(family.available, true);
  assert.equal(family.checks[0].result, 'family');
  assert.deepEqual(family.matches[0].availability, { state: 'family', exports: ['ToastProvider', 'useToast'] });
  assert.equal(family.matches[0].kind, 'catalog');
  const familyProp = find({ component: 'Toast', prop: 'children' });
  assert.equal(familyProp.status, 'found');
  assert.equal(familyProp.checks[1].detail, 'on ToastProvider');

  const composition = find({ component: 'UserMenu' });
  assert.equal(composition.status, 'composition');
  assert.equal(composition.checks[0].result, 'composition');
  assert.deepEqual(composition.matches[0].availability, { state: 'composition', composes: ['Avatar, Menu'] });

  const absorbed = find({ component: 'ListItem row variant' });
  assert.equal(absorbed.status, 'not_exported');
  assert.equal(absorbed.checks[0].result, 'not_exported');
  assert.deepEqual(absorbed.matches[0].availability, { state: 'absorbed', composes: ['ListItem'] });

  const retired = find({ component: 'HoverCard' });
  assert.equal(retired.status, 'not_exported');
  assert.deepEqual(retired.matches[0].availability, { state: 'not_exported' });

  const recipe = find({ component: 'Session preview' });
  assert.equal(recipe.status, 'composition');
  assert.equal(recipe.matches[0].kind, 'composition');
});

test('claim statuses follow not_found, not_exported, composition, unverifiable in that order', () => {
  const retired = find({ component: 'HoverCard', prop: 'size' });
  assert.deepEqual(
    retired.checks.map((check) => check.result),
    ['not_exported', 'unverifiable']
  );
  assert.equal(retired.status, 'not_exported');
  assert.equal(find({ component: 'UserMenu', prop: 'size' }).status, 'composition');
  const missing = find({ component: 'Nope', prop: 'size' });
  assert.equal(missing.status, 'not_found');
  assert.deepEqual(missing.matches, []);
  assert.deepEqual(
    missing.checks.map((check) => check.result),
    ['not_found', 'unverifiable']
  );
  assert.equal(missing.guidance, guidance.notFoundClaim);
});

test('hints without a component are searched across every export and never answer found', () => {
  const prop = find({ prop: 'size' });
  assert.equal(prop.status, 'candidates');
  assert.equal(prop.available, false);
  assert.equal(prop.checks[0].result, 'found_elsewhere');
  assert.equal(prop.checks[0].detail, 'on Button, DialogContent, Icon');
  assert.deepEqual(labels(prop).slice(0, 3), ['prop Button.size', 'prop DialogContent.size', 'prop Icon.size']);
  assert.equal(find({ prop: 'nope' }).status, 'not_found');
  const variant = find({ variant: 'danger' });
  assert.equal(variant.status, 'candidates');
  assert.equal(variant.checks[0].result, 'found_elsewhere');
  assert.ok(variant.checks[0].detail.includes('Badge'));
  const absent = find({ variant: 'zzz' });
  assert.equal(absent.status, 'not_found');
  assert.equal(absent.checks[0].result, 'not_found');
});

test('a hook named as the component is labelled and capped, never found', () => {
  const result = find({ component: 'useToast' });
  assert.equal(result.status, 'candidates');
  assert.equal(result.available, false);
  assert.equal(result.matches[0].kind, 'hook');
  assert.equal(result.matches[0].confidence, 'partial');
  assert.deepEqual(codes(result), ['NON_COMPONENT_EXPORT']);
});

test('a need given with hints adds discovery matches after the claim matches', () => {
  const result = find({ component: 'Button', need: 'dialog' });
  assert.equal(result.query.mode, 'claim');
  assert.deepEqual(result.query.terms, ['dialog']);
  assert.deepEqual(labels(result), ['component Button', 'component Dialog', 'component AlertDialog']);
  assert.deepEqual(
    result.matches.map((match) => match.rank),
    [1, 2, 3]
  );
});

test('register adds scoped values and register axis values without changing the ranking', () => {
  const plain = find({ need: 'content max' });
  const scoped = find({ need: 'content max', register: 'pulso' });
  assert.deepEqual(labels(scoped), labels(plain));
  assert.equal(plain.matches[0].registerValue, undefined);
  assert.equal(scoped.matches[0].registerValue, '1200px');
  assert.equal(scoped.matches[0].token.value, '1024px', 'the token keeps its default value');
  assert.deepEqual(codes(scoped), []);
  assert.deepEqual(scoped.query.register, 'pulso');
  assert.equal(find({ need: 'content max', register: 'Pulso' }).matches[0].registerValue, '1200px');
  const footer = find({ component: 'Footer', register: 'grafito' });
  assert.deepEqual(footer.matches[0].registerValues, ['none', 'grafito']);
  assert.deepEqual(codes(footer), []);
  assert.equal(find({ component: 'Footer' }).matches[0].registerValues, undefined);
  assert.equal(find({ component: 'Button', register: 'pulso' }).matches[0].registerValues, undefined);
});

test('an unknown register adds a caveat with the sorted known list and nothing else', () => {
  const result = find({ component: 'Button', register: 'neon' });
  assert.equal(result.status, 'found');
  assert.deepEqual(codes(result), ['UNKNOWN_REGISTER']);
  assert.equal(result.caveats[0].message, 'Unknown register "neon"; known registers: grafito, none, pro, pulso, show.');
});

test('input errors: no query hint is an error with the documented text', () => {
  const run = createFindCapability(makeArtifact());
  for (const args of [{}, { register: 'pulso' }]) {
    assert.deepEqual(run(args), {
      ok: false,
      message: 'find_capability needs at least one of need, component, prop or variant'
    });
  }
});

test('repeat calls are byte-identical and neither calls nor instances mutate the artifact', () => {
  const artifact = makeArtifact();
  const snapshot = structuredClone(artifact);
  const first = createFindCapability(artifact);
  const second = createFindCapability(structuredClone(artifact));
  for (const args of [
    { need: 'toast' },
    { need: 'modal dialog' },
    { need: 'the of and' },
    { need: '日本語' },
    { component: 'Button', prop: 'variant', variant: 'danger' },
    { prop: 'size' },
    { component: 'Footer', register: 'zzz' }
  ]) {
    const text = JSON.stringify(first(args));
    assert.equal(JSON.stringify(first(args)), text);
    assert.equal(JSON.stringify(second(args)), text);
    assert.ok(text.length < 16 * 1024);
  }
  assert.deepEqual(artifact, snapshot);
});

test('the index is built lazily on the first call and reused afterwards', () => {
  const artifact = makeArtifact();
  let reads = 0;
  const watched = new Proxy(artifact, {
    get(target, key) {
      if (key === 'components') {
        reads += 1;
      }
      return target[key];
    }
  });
  const run = createFindCapability(watched);
  assert.equal(reads, 0, 'creating the tool reads no component');
  run({ need: 'toast' });
  const afterFirst = reads;
  assert.ok(afterFirst > 0);
  run({ need: 'dialog' });
  run({ component: 'Button' });
  assert.equal(reads, afterFirst, 'later calls reuse the cached index');
});

test('negative fixture: removing a component or a family export flips the answer', () => {
  const artifact = makeArtifact();
  assert.equal(find({ component: 'Button' }, artifact).status, 'found');
  const withoutButton = { ...artifact, components: artifact.components.filter((entry) => entry.name !== 'Button') };
  const gone = find({ component: 'Button' }, withoutButton);
  assert.equal(gone.status, 'not_found', 'a catalog row alone never yields available: true');
  assert.equal(gone.available, false);
  assert.equal(find({ need: 'progress bar' }, artifact).available, true);
  const withoutBar = { ...artifact, components: artifact.components.filter((entry) => entry.name !== 'ProgressBar') };
  assert.notEqual(
    label(find({ need: 'progress bar' }, withoutBar).matches[0] ?? { kind: 'none' }),
    'component ProgressBar'
  );

  assert.equal(find({ need: 'toast' }, artifact).status, 'found');
  const withoutFamily = {
    ...artifact,
    components: artifact.components.filter((entry) => !['ToastProvider', 'useToast'].includes(entry.name))
  };
  const flipped = find({ need: 'toast' }, withoutFamily);
  assert.equal(flipped.status, 'not_exported');
  assert.equal(flipped.available, false);
  assert.deepEqual(flipped.matches[0].availability, { state: 'not_exported' });
  assert.equal(find({ component: 'Toast' }, withoutFamily).status, 'not_exported');
});

test('every match carries at most three templated why strings of at most 160 characters', () => {
  const artifact = makeArtifact();
  for (const args of [
    { need: 'toast' },
    { need: 'modal dialog' },
    { need: 'focus ring color status danger inverse content max' },
    { component: 'Button', prop: 'variant', variant: 'danger' }
  ]) {
    for (const match of find(args, artifact).matches) {
      assert.ok(match.why.length >= 1 && match.why.length <= 3, label(match));
      for (const reason of match.why) {
        assert.ok(reason.length <= 160, reason);
      }
      if (match.excerpt !== undefined) {
        assert.ok(match.excerpt.length <= 121, match.excerpt);
      }
    }
  }
});

test('an excerpt is the first sentence without its period, on one line, cut at 120 characters', () => {
  assert.equal(excerptOf('Material treatment. neutral is the visible grey quiet action.'), 'Material treatment');
  assert.equal(
    excerptOf('Width divided by height.\nNon-positive values fall back to a square.'),
    'Width divided by height'
  );
  assert.equal(excerptOf('Is it open? Yes.'), 'Is it open?');
  assert.equal(excerptOf('  One\n   line   only  '), 'One line only');
  assert.equal(excerptOf('Version 1.2 is shown. More.'), 'Version 1.2 is shown');
  assert.equal(excerptOf('   '), undefined);
  const long = excerptOf(`${'word '.repeat(60)}end.`);
  assert.ok(long.length <= 121 && long.endsWith('…'), long);
  assert.ok(!long.endsWith(' …'), 'no space before the ellipsis');
  assert.equal(excerptOf('x'.repeat(200)).length, 121);
});
