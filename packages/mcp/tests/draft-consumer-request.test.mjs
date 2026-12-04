import assert from 'node:assert/strict';
import test from 'node:test';
import { draftConsumerRequest } from '../dist/tools/draft-consumer-request.js';
import { makeArtifact } from './capability-fixture.mjs';

const artifact = makeArtifact();
const identity = { name: artifact.name, schemaVersion: artifact.schemaVersion, packages: artifact.packages };
const issue = 'https://github.com/example-org/example-app/issues/12';
const outcome =
  'The settings page shows numbered progress across three steps and exposes the current step to assistive technology.';
const base = {
  consumerApp: 'Example app',
  outcome,
  consumerIssue: issue,
  duplicateSearchDone: true,
  understandsDsDecides: true
};
const draft = (args) => {
  const result = draftConsumerRequest(artifact, args);
  assert.equal(result.ok, true, result.message);
  return result.value;
};
const warningCodes = (result) => result.warnings.map((warning) => warning.code);
const formUrl = 'https://github.com/egdev6/egdev-design-system/issues/new?template=consumer_request.yml';
const catalogacion = '[CATALOGACION.md](https://github.com/egdev6/egdev-design-system/blob/main/docs/CATALOGACION.md)';
const section = (heading, value) => `### ${heading}\n\n${value}`;
const body = ({ app, need, link, mitigation, boxes = ['x', 'x'] }) =>
  `${[
    section(
      'Pre-flight checks',
      `- [${boxes[0]}] I searched existing issues and found no duplicate.\n- [${boxes[1]}] I understand that the design system decides the solution using ${catalogacion}.`
    ),
    section('Consumer app', app),
    section('Interface outcome', need),
    section('Consumer issue link', link),
    section('Current mitigation', mitigation)
  ].join('\n\n')}\n`;

test('a complete draft is the form shape byte for byte, with the placeholder and the six next steps', () => {
  const mitigation =
    'The page shows plain text for now. Marker: TODO(egdev-design-system#TBD-show-numbered-progress-across-three), allowlist entry <localRepo>#TBD-show-numbered-progress-across-three.';
  const result = draft({
    ...base,
    mitigation,
    summary: 'show numbered progress across three steps'
  });
  assert.deepEqual(Object.keys(result), [
    'designSystem',
    'title',
    'body',
    'labels',
    'formUrl',
    'complete',
    'warnings',
    'pendingPlaceholder',
    'nextSteps'
  ]);
  assert.deepEqual(result.designSystem, identity);
  assert.equal(result.title, 'Consumer request: show numbered progress across three steps');
  assert.equal(result.body, body({ app: 'Example app', need: outcome, link: issue, mitigation }));
  assert.deepEqual(result.labels, ['enhancement']);
  assert.equal(result.formUrl, formUrl);
  assert.equal(result.complete, true);
  assert.deepEqual(result.warnings, []);
  assert.deepEqual(result.pendingPlaceholder, {
    slug: 'show-numbered-progress-across-three',
    codeMarker:
      '// TODO(egdev-design-system#TBD-show-numbered-progress-across-three): Replace with the design-system solution once released.',
    allowlistIssue: '<localRepo>#TBD-show-numbered-progress-across-three'
  });
  assert.deepEqual(result.nextSteps, [
    'Show this draft to the user and file it only with their approval; this tool does not open issues.',
    `Open ${formUrl} and paste each section into the matching field; the form applies the enhancement label.`,
    'Only the design-system-dependent part of the work waits at this request; the rest of the consumer PR can continue.',
    'Until the issue exists, mark affected code with pendingPlaceholder.codeMarker and an issue-backed allowlist entry; replace the placeholder with the real issue number before merging.',
    'This issue closes when the release that ships the change is published, not when the PR merges.',
    'The text is posted in egdev6/egdev-design-system: keep private or confidential details out.'
  ]);
});

test('a minimal draft leaves unticked boxes unticked, renders No response, derives the title and warns', () => {
  const result = draft({
    consumerApp: 'Example app',
    outcome: 'People can pick one of three plans and see which plan is currently selected.',
    consumerIssue: 'example-org/example-app#12'
  });
  assert.equal(
    result.title,
    'Consumer request: people can pick one of three plans and see which plan is currently selected'
  );
  assert.equal(
    result.body,
    body({
      app: 'Example app',
      need: 'People can pick one of three plans and see which plan is currently selected.',
      link: 'https://github.com/example-org/example-app/issues/12',
      mitigation: '_No response_',
      boxes: [' ', ' ']
    })
  );
  assert.equal(result.complete, false);
  assert.deepEqual(
    result.warnings.map((warning) => [warning.code, warning.field]),
    [
      ['PREFLIGHT_UNCONFIRMED', 'duplicateSearchDone'],
      ['PREFLIGHT_UNCONFIRMED', 'understandsDsDecides'],
      ['TITLE_DERIVED', 'summary']
    ]
  );
  assert.equal(result.pendingPlaceholder.slug, 'people-can-pick-one-of-three-plans-and');
});

test('exactly one unticked box is reported, with its own field, and the other stays ticked', () => {
  const result = draft({ ...base, summary: 'show progress', understandsDsDecides: false });
  assert.ok(result.body.includes('- [x] I searched existing issues and found no duplicate.'));
  assert.ok(result.body.includes('- [ ] I understand that the design system decides the solution using'));
  assert.equal(result.complete, false);
  assert.deepEqual(
    result.warnings.map((warning) => [warning.code, warning.field]),
    [['PREFLIGHT_UNCONFIRMED', 'understandsDsDecides']]
  );
});

test('values are trimmed, CRLF becomes LF, internal newlines and tabs are kept', () => {
  const result = draft({
    ...base,
    consumerApp: '  Example app  ',
    outcome: `  Line one of the outcome.\r\n\r\n\tIndented second line keeps its tab.\r\nThird line here.  `,
    mitigation: '\n  TODO(egdev-design-system#TBD-x) marker.\r\nSecond line.\n',
    summary: '  show progress  '
  });
  assert.ok(!result.body.includes('\r'));
  assert.ok(result.body.includes('### Consumer app\n\nExample app\n\n'));
  assert.ok(
    result.body.includes(
      '### Interface outcome\n\nLine one of the outcome.\n\n\tIndented second line keeps its tab.\nThird line here.\n\n'
    )
  );
  assert.ok(result.body.endsWith('### Current mitigation\n\nTODO(egdev-design-system#TBD-x) marker.\nSecond line.\n'));
  assert.equal(result.title, 'Consumer request: show progress');
});

test('the consumer issue shorthand is normalized and URLs are kept', () => {
  assert.ok(
    draft({ ...base, consumerIssue: 'owner-1/repo.name_2#345' }).body.includes(
      '\nhttps://github.com/owner-1/repo.name_2/issues/345\n'
    )
  );
  assert.ok(draft({ ...base, consumerIssue: `  ${issue}  ` }).body.includes(`\n${issue}\n`));
  const pull = 'https://github.com/example-org/example-app/pull/9';
  assert.ok(draft({ ...base, consumerIssue: pull }).body.includes(`\n${pull}\n`));
  assert.deepEqual(warningCodes(draft({ ...base, consumerIssue: pull, summary: 'x' })), []);
});

test('pending placeholder slugs follow the guard pattern, cut at the last dash within forty characters', () => {
  const slug = (summary) => draft({ ...base, summary }).pendingPlaceholder.slug;
  assert.equal(slug('show numbered progress across three steps'), 'show-numbered-progress-across-three');
  assert.equal(slug("Don't hide the user's name"), 'dont-hide-the-users-name');
  assert.equal(slug('Don’t hide the user’s name'), 'dont-hide-the-users-name');
  assert.equal(slug('  --Hello, World!!  '), 'hello-world');
  assert.equal(slug('Añadir café'), 'anadir-cafe');
  assert.equal(slug('x'.repeat(50)), 'x'.repeat(40));
  assert.equal(slug('aaaa-bbbb-cccc-dddd-eeee-ffff-gggg-hhhh-iiii'), 'aaaa-bbbb-cccc-dddd-eeee-ffff-gggg-hhhh');
  assert.equal(slug('aaaa-bbbb-cccc-dddd-eeee-ffff-gggg-hhhh iiii'), 'aaaa-bbbb-cccc-dddd-eeee-ffff-gggg-hhhh');
  assert.equal(slug('日本語'), 'request');
  assert.equal(slug('!!!'), 'request');
  for (const summary of ['A', 'show 3 steps', 'Tab / Shift+Tab order', 'x--y', 'a'.repeat(80)]) {
    const value = slug(summary);
    assert.match(value, /^[a-z0-9]+(?:-[a-z0-9]+)*$/, summary);
    assert.ok(value.length <= 40, summary);
  }
  const marker = draft({ ...base, summary: 'show progress' }).pendingPlaceholder;
  assert.equal(
    marker.codeMarker,
    `// TODO(egdev-design-system#TBD-${marker.slug}): Replace with the design-system solution once released.`
  );
  assert.equal(marker.allowlistIssue, `<localRepo>#TBD-${marker.slug}`);
});

test('the derived title takes the first sentence, strips Markdown, keeps acronyms and cuts at a word boundary', () => {
  const title = (text) => draft({ ...base, outcome: text }).title;
  assert.equal(
    title('**Bold** start, then more words follow here.'),
    'Consumer request: bold start, then more words follow here'
  );
  assert.equal(
    title('Show a [status badge](https://example.org/x) next to the title. A second sentence.'),
    'Consumer request: show a status badge next to the title'
  );
  assert.equal(
    title('URL previews open in a side panel on wide screens. More text.'),
    'Consumer request: URL previews open in a side panel on wide screens'
  );
  assert.equal(
    title('IconButton targets sit too close together on touch screens.'),
    'Consumer request: IconButton targets sit too close together on touch screens'
  );
  assert.equal(
    title('Line one is the sentence\nLine two is ignored for the title.'),
    'Consumer request: line one is the sentence'
  );
  assert.equal(
    title(
      'Alpha bravo charlie delta echo foxtrot golf hotel india juliet kilo lima mike november oscar papa quebec romeo sierra tango uniform victor whiskey xray yankee zulu'
    ),
    'Consumer request: alpha bravo charlie delta echo foxtrot golf hotel india juliet kilo lima mike'
  );
  assert.equal(title('***'), 'Consumer request: interface outcome');
  assert.equal(draft({ ...base, summary: 'x'.repeat(80) }).title.length, 98);
  assert.equal(draft({ ...base, summary: '   ' }).title.startsWith('Consumer request: the settings page'), true);
  assert.ok(warningCodes(draft({ ...base, summary: '   ' })).includes('TITLE_DERIVED'));
});

test('errors are one plain line in form order and never produce a draft', () => {
  const fail = (args) => {
    const result = draftConsumerRequest(artifact, args);
    assert.equal(result.ok, false);
    return result.message;
  };
  assert.equal(
    fail({ consumerApp: '  ', outcome: '\n\t', consumerIssue: 'not a link' }),
    'Invalid consumer request: consumerApp is required; outcome is required; consumerIssue must be an https URL or owner/repo#number'
  );
  assert.equal(
    fail({ ...base, consumerApp: ' ', consumerIssue: '  ' }),
    'Invalid consumer request: consumerApp is required; consumerIssue is required'
  );
  assert.equal(
    fail({ ...base, consumerIssue: 'http://github.com/example-org/example-app/issues/12' }),
    'Invalid consumer request: consumerIssue must be an https URL or owner/repo#number'
  );
  assert.equal(
    fail({ ...base, consumerIssue: 'owner/repo#abc' }),
    'Invalid consumer request: consumerIssue must be an https URL or owner/repo#number'
  );
  assert.equal(
    fail({ ...base, consumerApp: 'App\u0007' }),
    'Invalid consumer request: text fields must not contain control characters'
  );
  assert.equal(
    fail({ consumerApp: ' ', outcome, consumerIssue: 'nope', mitigation: 'bad\u0000', summary: 'ok' }),
    'Invalid consumer request: consumerApp is required; consumerIssue must be an https URL or owner/repo#number; text fields must not contain control characters'
  );
  assert.equal(
    fail({ ...base, outcome: 'lone carriage\rreturn is a control character' }),
    'Invalid consumer request: text fields must not contain control characters'
  );
  assert.equal(draft({ ...base, outcome: `${outcome}\tTabs and\nnewlines are fine.` }).complete, true);
});

test('SOLUTION_LANGUAGE flags prescriptive outcomes and spares outcome descriptions', () => {
  const prescriptive = [
    'Add a new prop `tone` to Button so it can render a warning style.',
    'Button should have a `danger` variant.',
    'Implement `<Stepper steps={3} />` for the onboarding flow.',
    'Create a new component called Stepper for numbered progress.',
    'The Card must accept an extra `footer` prop.',
    'Introduce an additional variant for compact density.',
    'Expose a new API for reading the current step.',
    'Avatar should support a `size` option with three values.'
  ];
  const descriptive = [
    'Users can add items to the cart; the component list stays visible.',
    'Two adjacent IconButton targets are too close together.',
    'The settings page shows numbered progress across three steps.',
    'A keyboard user can reach every action in the toolbar without a mouse.',
    'The current page is announced to screen readers in the footer navigation.',
    'People can compare two plans side by side on small screens.',
    'Long project titles stay readable in the card header.'
  ];
  for (const text of prescriptive) {
    const codes = warningCodes(draft({ ...base, outcome: text, summary: 'x' }));
    assert.ok(codes.includes('SOLUTION_LANGUAGE') || codes.includes('CODE_OR_API_SHAPE'), text);
  }
  for (const text of descriptive) {
    const codes = warningCodes(draft({ ...base, outcome: `${text} Plus a few more words.`, summary: 'x' }));
    assert.ok(!codes.includes('SOLUTION_LANGUAGE') && !codes.includes('CODE_OR_API_SHAPE'), text);
  }
  const flagged = draft({ ...base, outcome: 'Please add a NEW PROP called tone to the Button.', summary: 'x' });
  const warning = flagged.warnings.find((entry) => entry.code === 'SOLUTION_LANGUAGE');
  assert.equal(warning.field, 'outcome');
  assert.ok(warning.excerpt.toLowerCase().includes('new prop') && warning.excerpt.length <= 60, warning.excerpt);
  assert.equal(flagged.complete, true, 'warnings never block');
});

test('CODE_OR_API_SHAPE flags fenced code, JSX tags and prop syntax, and spares plain angle brackets', () => {
  const shaped = [
    'Render this:\n```tsx\n<Stepper />\n```\nin the settings page for every user.',
    'Use <Stepper steps={3} /> in the settings page for every user.',
    'Use <Stepper/> in the settings page for every single user.',
    'Use <Stepper>three steps</Stepper> in the settings page for every user.',
    'The page needs size="lg" on the control for every single user here.',
    'The page needs steps={3} on the control for every single user here.'
  ];
  const plain = [
    'When a < b and c > d the settings page still shows the current step.',
    'The note says "size = large" in plain words for every single user here.',
    'Add items with the plus key and see the count change in the header.'
  ];
  for (const text of shaped) {
    const result = draft({ ...base, outcome: text, summary: 'x' });
    const warning = result.warnings.find((entry) => entry.code === 'CODE_OR_API_SHAPE');
    assert.ok(warning, text);
    assert.equal(warning.field, 'outcome');
    assert.ok(warning.excerpt.length <= 60, text);
  }
  for (const text of plain) {
    assert.ok(!warningCodes(draft({ ...base, outcome: text, summary: 'x' })).includes('CODE_OR_API_SHAPE'), text);
  }
});

test('OUTCOME_TOO_SHORT needs eight words', () => {
  assert.ok(
    warningCodes(draft({ ...base, outcome: 'one two three four five six seven', summary: 'x' })).includes(
      'OUTCOME_TOO_SHORT'
    )
  );
  assert.ok(
    !warningCodes(draft({ ...base, outcome: 'one two three four five six seven eight', summary: 'x' })).includes(
      'OUTCOME_TOO_SHORT'
    )
  );
});

test('consumer issue warnings: not GitHub, and the design-system repository itself', () => {
  const codes = (consumerIssue) => warningCodes(draft({ ...base, consumerIssue, summary: 'x' }));
  assert.deepEqual(codes('https://gitlab.com/example/app/-/issues/3'), ['CONSUMER_ISSUE_NOT_GITHUB']);
  assert.deepEqual(codes('https://github.com/example-org/example-app'), ['CONSUMER_ISSUE_NOT_GITHUB']);
  assert.deepEqual(codes('https://github.com/example-org/example-app/issues/12#issuecomment-5'), []);
  assert.deepEqual(codes('example-org/example-app#12'), []);
  assert.deepEqual(codes('egdev6/egdev-design-system#12'), ['CONSUMER_ISSUE_IS_DS_REPO']);
  assert.deepEqual(codes('https://github.com/EGDEV6/Egdev-Design-System/issues/12'), ['CONSUMER_ISSUE_IS_DS_REPO']);
  const ds = draft({ ...base, consumerIssue: 'egdev6/egdev-design-system#12', summary: 'x' });
  assert.equal(ds.warnings[0].field, 'consumerIssue');
});

test('MITIGATION_MARKER_MISSING needs a code marker whenever a mitigation is given', () => {
  const codes = (mitigation) => warningCodes(draft({ ...base, mitigation, summary: 'x' }));
  assert.deepEqual(codes('Plain text for now.'), ['MITIGATION_MARKER_MISSING']);
  assert.deepEqual(codes('TODO(egdev-design-system#TBD-show-progress) and allowlist <localRepo>#TBD-*.'), []);
  assert.deepEqual(codes('TODO(egdev-design-system#712) and egdev6/egdev-design-system#712.'), []);
  assert.deepEqual(codes('   '), [], 'blank is the same as absent');
  assert.deepEqual(warningCodes(draft({ ...base, summary: 'x' })), []);
});

test('FORM_HEADING_IN_VALUE flags a line equal to one of the form headings', () => {
  const result = draft({ ...base, outcome: `${outcome}\n### Consumer app\nsecond`, summary: 'x' });
  const warning = result.warnings.find((entry) => entry.code === 'FORM_HEADING_IN_VALUE');
  assert.equal(warning.field, 'outcome');
  assert.equal(warning.excerpt, '### Consumer app');
  assert.ok(
    !warningCodes(draft({ ...base, outcome: `${outcome}\n### Something else`, summary: 'x' })).includes(
      'FORM_HEADING_IN_VALUE'
    )
  );
  assert.ok(
    !warningCodes(draft({ ...base, outcome: `${outcome} mentions ### Consumer app inline`, summary: 'x' })).includes(
      'FORM_HEADING_IN_VALUE'
    )
  );
  const mitigation = draft({
    ...base,
    mitigation: 'TODO(egdev-design-system#TBD-x)\n### Current mitigation',
    summary: 'x'
  });
  assert.equal(mitigation.warnings.find((entry) => entry.code === 'FORM_HEADING_IN_VALUE').field, 'mitigation');
});

test('warnings come in the documented order', () => {
  const result = draft({
    consumerApp: 'App',
    outcome: 'Add a new prop.\n### Consumer app',
    consumerIssue: 'https://gitlab.com/a/b/-/issues/1',
    mitigation: 'nothing'
  });
  assert.deepEqual(warningCodes(result), [
    'PREFLIGHT_UNCONFIRMED',
    'PREFLIGHT_UNCONFIRMED',
    'SOLUTION_LANGUAGE',
    'OUTCOME_TOO_SHORT',
    'CONSUMER_ISSUE_NOT_GITHUB',
    'MITIGATION_MARKER_MISSING',
    'TITLE_DERIVED',
    'FORM_HEADING_IN_VALUE'
  ]);
  assert.equal(result.complete, false);
});

test('drafts are deterministic, never mutate their input and never share mutable state', () => {
  const args = Object.freeze({ ...base, mitigation: 'TODO(egdev-design-system#TBD-x)', summary: 'show progress' });
  const first = draft(args);
  assert.equal(JSON.stringify(draft(args)), JSON.stringify(first));
  first.labels.push('mutated');
  first.nextSteps.push('mutated');
  first.warnings.push({ code: 'X', message: 'mutated' });
  const second = draft(args);
  assert.deepEqual(second.labels, ['enhancement']);
  assert.equal(second.nextSteps.length, 6);
  assert.deepEqual(second.warnings, []);
  assert.ok(Buffer.byteLength(JSON.stringify(second)) < 16 * 1024);
});

test('the draft never opens anything: the module only returns data', () => {
  const result = draftConsumerRequest(artifact, base);
  assert.deepEqual(Object.keys(result).sort(), ['ok', 'value']);
});
