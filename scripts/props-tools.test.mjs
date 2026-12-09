import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { testRepo } from './lib/test-repo.mjs';

const digest = (bytes) => `sha256:${createHash('sha256').update(bytes).digest('hex')}`;
const json = (data) => `${JSON.stringify(data, null, 2)}\n`;
const hashConvention = (convention) => digest(JSON.stringify(convention, Object.keys(convention).sort()));
const registryPath = 'skills/_shared/prop-naming.json';
const viewPath = 'docs/prop-naming.md';
const sourceA = 'src/a.ts';
const sourceB = 'src/b.ts';
const sourceC = 'src/c.ts';
const unreferenced = 'src/unused.ts';
const previousReference = 'docs/previous.json';
const reference = 'docs/amendment.json';
const priorText = 'export type Props = {};\n';
const ownerChoice = 'Approve the file selection wording.';
const channel = 'odd/tasks/file-selection.md#log';
const date = '2026-12-09';
const original = {
  id: 'file-selection',
  name: 'files',
  meaning: 'Selected files.',
  whenToUse: 'For selection.',
  avoid: 'Other inputs.',
  status: 'approved',
  aliases: [],
  exceptions: []
};
const edited = { ...original, meaning: 'Selected files in display order.', avoid: 'Unordered inputs.' };
const scope = `convention:${original.id}`;
const priorHash = hashConvention(original);
const previousBytes = `${json({ entries: [{ scope, contentHash: priorHash, convention: original }] })}\n`;
const amendedHash = hashConvention(edited);

function usage(component, path, symbol) {
  return { component, type: 'File[]', status: 'existing', source: { path, symbol, revision: digest(priorText) } };
}

function fixture(t, changes = original) {
  const repo = testRepo(t, ['prop-naming.mjs', 'props-rebase.mjs', 'props-receipt.mjs', 'lib/repo-files.mjs']);
  const registry = [
    {
      ...changes,
      approval: { reference: previousReference, scope, contentHash: priorHash },
      usages: [usage('A', sourceA, 'AProps'), usage('B', sourceB, 'BProps')]
    },
    {
      ...original,
      id: 'secondary-input',
      name: 'extras',
      status: 'proposed',
      approval: null,
      usages: [usage('A', sourceA, 'AProps.extras'), usage('C', sourceC, 'CProps')]
    }
  ];
  repo.write(registryPath, json(registry));
  repo.write(previousReference, previousBytes);
  repo.write(viewPath, 'Recognizable generated view.\n');
  repo.write(channel.split('#')[0], `# File selection\n\n## Log\n\n- L1: ${ownerChoice}\n`);
  for (const path of [sourceA, sourceB, sourceC, unreferenced]) {
    repo.write(path, priorText);
  }
  return { ...repo, registry };
}

function expectCli(actual, status, stdout = '', stderr = '') {
  assert.deepEqual(actual, { status, stdout, stderr });
}

function expectNoReceipt(repo, output = reference) {
  assert.equal(repo.exists(output), false);
  assert.equal(repo.read(registryPath), json(repo.registry));
  assert.equal(repo.read(previousReference), previousBytes);
  assert.equal(repo.read(viewPath), 'Recognizable generated view.\n');
}

function receiptArgs({
  id = original.id,
  output = reference,
  choice = ownerChoice,
  link = channel,
  decisionDate = date
} = {}) {
  const args = [id, '--reference', output, '--owner-choice', choice, '--channel', link];
  return decisionDate === null ? args : [...args, '--date', decisionDate];
}

test('rebase prints every changed pin for exactly the named files and leaves other stale sources alone', (t) => {
  const repo = fixture(t);
  const bytesA = Buffer.from('export type AProps = { label: "señal" };\r\n', 'utf8');
  const bytesC = Buffer.from([0x61, 0x0a, 0xff]);
  const revisionA = digest(bytesA);
  const revisionC = digest(bytesC);
  repo.write(sourceA, bytesA);
  repo.write(sourceB, 'Changed but not named.\n');
  repo.write(sourceC, bytesC);
  expectCli(
    repo.run('props-rebase.mjs', sourceA, sourceC, sourceA),
    0,
    `file-selection A/AProps (${sourceA}): ${digest(priorText)} → ${revisionA}\n` +
      `secondary-input A/AProps.extras (${sourceA}): ${digest(priorText)} → ${revisionA}\n` +
      `secondary-input C/CProps (${sourceC}): ${digest(priorText)} → ${revisionC}\n`
  );
  repo.registry[0].usages[0].source.revision = revisionA;
  repo.registry[1].usages[0].source.revision = revisionA;
  repo.registry[1].usages[1].source.revision = revisionC;
  expectNoReceipt(repo);
});

test('rebase is a byte-for-byte no-op for current paths and rejects any unknown or uncited path before writing', (t) => {
  const repo = fixture(t);
  expectCli(repo.run('props-rebase.mjs', sourceA), 0, 'Named source pins are already current.\n');
  expectNoReceipt(repo);
  repo.write(sourceA, 'Stale source.\n');
  for (const [path, message] of [
    ['src/missing.ts', 'Unknown source file: src/missing.ts'],
    [unreferenced, `No usage cites source file: ${unreferenced}`]
  ]) {
    expectCli(repo.run('props-rebase.mjs', sourceA, path), 1, '', `${message}\n`);
    expectNoReceipt(repo);
  }
  expectCli(repo.run('props-rebase.mjs'), 1, '', 'Usage: pnpm props:rebase <path…>\n');
  expectNoReceipt(repo);
});

test('receipt binds only the changed approval and records both predecessor hashes, exact scope and owner choice', (t) => {
  const repo = fixture(t, edited);
  expectCli(
    repo.run('props-receipt.mjs', ...receiptArgs()),
    0,
    `Wrote ${reference} for ${original.id}; changed fields: meaning, avoid.\n` +
      'Review the receipt and registry diff; run pnpm props:docs and pnpm test:props.\n'
  );
  assert.deepEqual(JSON.parse(repo.read(reference)), {
    kind: 'human-approval-record',
    nativeReviewApproval: false,
    authority: 'assistant-recorded-forwarded-owner-approval',
    decision: ownerChoice,
    evidence: {
      channel,
      ownerChoice,
      date,
      interpretation: 'Scoped convention approval only; not native review authority.'
    },
    priorReceipts: [{ path: previousReference, wholeFileSHA256: digest(previousBytes) }],
    previouslyProposedNowApproved: [],
    semanticAmendments: [
      { id: original.id, previousReference, previousContentHash: priorHash, changedFields: ['meaning', 'avoid'] }
    ],
    entries: [{ scope, contentHash: amendedHash, convention: edited }]
  });
  assert.equal(repo.read(previousReference), previousBytes);
  assert.equal(repo.read(viewPath), 'Recognizable generated view.\n');
  repo.registry[0].approval = { reference, scope, contentHash: amendedHash };
  assert.equal(repo.read(registryPath), json(repo.registry));

  const next = { ...edited, whenToUse: 'Only after the chooser closes.' };
  const nextReference = 'docs/next-amendment.json';
  repo.registry[0].whenToUse = next.whenToUse;
  repo.write(registryPath, json(repo.registry));
  const amendedBytes = repo.read(reference);
  expectCli(
    repo.run('props-receipt.mjs', ...receiptArgs({ output: nextReference, decisionDate: null })),
    0,
    `Wrote ${nextReference} for ${original.id}; changed fields: whenToUse.\n` +
      'Review the receipt and registry diff; run pnpm props:docs and pnpm test:props.\n'
  );
  const later = JSON.parse(repo.read(nextReference));
  assert.deepEqual(later.semanticAmendments, [
    { id: original.id, previousReference: reference, previousContentHash: amendedHash, changedFields: ['whenToUse'] }
  ]);
  assert.deepEqual(later.priorReceipts, [{ path: reference, wholeFileSHA256: digest(amendedBytes) }]);
  assert.equal(Object.hasOwn(later.evidence, 'date'), false);
  assert.deepEqual(later.entries, [{ scope, contentHash: hashConvention(next), convention: next }]);
  assert.equal(repo.read(reference), amendedBytes);
  repo.registry[0].approval = { reference: nextReference, scope, contentHash: hashConvention(next) };
  assert.equal(repo.read(registryPath), json(repo.registry));
});

test('receipt rejects unknown or proposed entries and missing or invalid decision evidence without writing', (t) => {
  const repo = fixture(t, edited);
  for (const [args, message] of [
    [receiptArgs({ id: 'unknown' }), 'Unknown convention: unknown'],
    [receiptArgs({ id: 'secondary-input' }), 'Convention must already be approved: secondary-input'],
    [receiptArgs({ link: 'odd/tasks/file-selection.md' }), 'Expected an ODD log link: odd/tasks/file-selection.md'],
    [receiptArgs({ decisionDate: '2026-02-29' }), 'Invalid decision date: 2026-02-29'],
    [receiptArgs({ choice: '' }), 'Missing --owner-choice']
  ]) {
    expectCli(repo.run('props-receipt.mjs', ...args), 1, '', `${message}\n`);
    expectNoReceipt(repo);
  }
});

test('receipt refuses to replace historical receipt bytes or record unchanged semantics', (t) => {
  const repo = fixture(t);
  expectCli(
    repo.run('props-receipt.mjs', ...receiptArgs({ output: previousReference })),
    1,
    '',
    `Receipt already exists: ${previousReference}\n`
  );
  expectNoReceipt(repo);
  expectCli(repo.run('props-receipt.mjs', ...receiptArgs()), 1, '', `No semantic fields changed for ${original.id}.\n`);
  expectNoReceipt(repo);
});

test('receipt rejects a predecessor that no longer binds the previous approval', (t) => {
  const repo = fixture(t, edited);
  const tampered = previousBytes.replace(original.meaning, 'Unreviewed predecessor.');
  repo.write(previousReference, tampered);
  expectCli(
    repo.run('props-receipt.mjs', ...receiptArgs()),
    1,
    '',
    `Previous receipt does not bind convention:${original.id}: ${previousReference}\n`
  );
  assert.equal(repo.exists(reference), false);
  assert.equal(repo.read(previousReference), tampered);
  assert.equal(repo.read(registryPath), json(repo.registry));
  assert.equal(repo.read(viewPath), 'Recognizable generated view.\n');
});

test('props:docs still regenerates only the view; props:check verifies the view and rejects stale pins', (t) => {
  const repo = fixture(t);
  expectCli(repo.run('prop-naming.mjs', '--write'), 0, '', 'Prop naming view regenerated.\n');
  expectCli(repo.run('prop-naming.mjs', '--check'), 0, '', 'Prop naming registry valid; view up to date.\n');
  const view = repo.read(viewPath);
  assert.match(view, /^# Prop naming registry\n/);
  repo.write(sourceA, 'Stale source.\n');
  for (const mode of ['--check', '--write']) {
    expectCli(repo.run('prop-naming.mjs', mode), 1, '', `Stale evidence revision: ${sourceA}\n`);
    assert.equal(repo.read(viewPath), view);
    assert.equal(repo.read(registryPath), json(repo.registry));
  }
});
