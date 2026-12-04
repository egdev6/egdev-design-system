import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { consumerRequestForm } from '../dist/request/form.js';
import { draftConsumerRequest } from '../dist/tools/draft-consumer-request.js';
import { makeArtifact } from './capability-fixture.mjs';
import { parseYaml, readForm } from './yaml-form.mjs';

const yamlPath = new URL('../../../.github/ISSUE_TEMPLATE/consumer_request.yml', import.meta.url);
const guardPath = new URL('../../cli/src/guard.mjs', import.meta.url);
const yaml = readFileSync(yamlPath, 'utf8');

// What the YAML says, in the shape the mirror describes (minus the tool-side `field` mapping).
const mirror = () => ({
  labels: consumerRequestForm.labels,
  elements: consumerRequestForm.elements.map((element) => {
    if (element.type === 'checkboxes') {
      return {
        type: element.type,
        id: element.id,
        label: element.label,
        options: element.options.map(({ label, required }) => ({ label, required }))
      };
    }
    return { type: element.type, id: element.id, label: element.label, required: element.required };
  }),
  note: consumerRequestForm.note
});

test('the form mirror equals consumer_request.yml: ids, types, labels, required flags, boxes, labels, note', () => {
  const form = readForm(yaml);
  assert.deepEqual(mirror(), { labels: form.labels, elements: form.elements, note: form.note });
  assert.deepEqual(consumerRequestForm.labels, ['enhancement']);
});

test('every form element is rendered in the draft body under its label, in form order', () => {
  const result = draftConsumerRequest(makeArtifact(), {
    consumerApp: 'Example app',
    outcome: 'People can pick one of three plans and see which plan is currently selected.',
    consumerIssue: 'example-org/example-app#12'
  });
  assert.equal(result.ok, true);
  const headings = [...result.value.body.matchAll(/^### (.+)$/gm)].map((match) => match[1]);
  assert.deepEqual(
    headings,
    readForm(yaml).elements.map((element) => element.label)
  );
  for (const element of consumerRequestForm.elements) {
    if (element.type === 'checkboxes') {
      for (const option of element.options) {
        assert.ok(result.value.body.includes(option.label), option.label);
      }
    }
  }
  for (const sentence of readForm(yaml).note) {
    assert.ok(result.value.nextSteps.includes(sentence), `nextSteps carry the form note: ${sentence}`);
  }
});

test('the parser fails closed on an unknown element type, key or construct', () => {
  const withType = yaml.replace('type: markdown', 'type: dropdown');
  assert.notEqual(withType, yaml);
  assert.throws(() => readForm(withType), /unknown element type "dropdown"/);
  const withKey = yaml.replace('      label: Consumer app\n', '      label: Consumer app\n      placeholder: x\n');
  assert.notEqual(withKey, yaml);
  assert.throws(() => readForm(withKey), /unknown key "placeholder"/);
  const withElementKey = yaml.replace('    id: consumer_app\n', '    id: consumer_app\n    visible: true\n');
  assert.throws(() => readForm(withElementKey), /unknown key "visible"/);
  const withTopKey = `${yaml}assignees: ["x"]\n`;
  assert.throws(() => readForm(`${yaml}assignees: [x]\n`), /unsupported flow or quoted value/);
  assert.throws(() => readForm(withTopKey), /unknown key "assignees"/);
  assert.throws(() => parseYaml('key: &anchor value\n'), /unsupported scalar/);
  assert.throws(() => parseYaml('a: 1\na: 2\n'), /duplicate key a/);
  assert.throws(() => parseYaml('not a mapping\n'), /expected "key: value"/);
});

test('the parser reads folded and literal block scalars, quoted strings and flow lists', () => {
  const document = parseYaml(
    [
      'labels: ["a", "b"]',
      'folded: >-',
      '  one',
      '  two',
      '',
      '  three',
      'literal: |',
      '  x',
      '  y',
      'quoted: "q: z"',
      'flag: true',
      ''
    ].join('\n')
  );
  assert.deepEqual(document, {
    labels: ['a', 'b'],
    folded: 'one two\nthree',
    literal: 'x\ny\n',
    quoted: 'q: z',
    flag: true
  });
});

test('the pending placeholder slug pattern is the one the consumer guard enforces', () => {
  const guard = readFileSync(guardPath, 'utf8');
  assert.ok(guard.includes('TBD-[a-z0-9]+(?:-[a-z0-9]+)*'), 'guard.mjs still validates TBD-<slug> with this pattern');
  const artifact = makeArtifact();
  const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  const marker = /^\/\/ TODO\(egdev-design-system#(TBD-[a-z0-9]+(?:-[a-z0-9]+)*|\d+)\):\s*\S/;
  assert.ok(
    guard.includes('^\\/\\/ TODO\\(egdev-design-system#(TBD-[a-z0-9]+(?:-[a-z0-9]+)*|\\d+)\\):\\s*\\S'),
    'the guard TODO shape'
  );
  for (const summary of [
    'show progress',
    "Don't break the user's flow",
    'x'.repeat(60),
    '日本語',
    'A very long summary phrase that needs to be cut at a word boundary'
  ]) {
    const outcome = draftConsumerRequest(artifact, {
      consumerApp: 'App',
      outcome: 'People can pick one of three plans and see which plan is currently selected.',
      consumerIssue: 'example-org/example-app#12',
      summary
    });
    const { slug, codeMarker, allowlistIssue } = outcome.value.pendingPlaceholder;
    assert.match(slug, slugPattern, summary);
    assert.match(codeMarker, marker, summary);
    assert.equal(codeMarker.match(marker)[1], `TBD-${slug}`);
    // The allowlist side: `<localRepo>#TBD-<slug>` is what the guard's pendingIssuePattern accepts for a repo name.
    assert.match(allowlistIssue.replace('<localRepo>', 'nexo'), /^nexo#TBD-[a-z0-9]+(?:-[a-z0-9]+)*$/, summary);
  }
});
