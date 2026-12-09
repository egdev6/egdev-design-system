import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { defaultRoot, evidencePath, generatedPath, jsonFile, requireValid, sha256 } from './lib/repo-files.mjs';
import { conventionChanges, conventionHash, readRegistryForUpdate, validateRegistryForUpdate } from './prop-naming.mjs';

const usage =
  'Usage: pnpm props:receipt <conventionId> --reference <path> --owner-choice <text> --channel <odd log link> [--date YYYY-MM-DD]';

function parseDecision(args) {
  const { positionals, values } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      reference: { type: 'string' },
      'owner-choice': { type: 'string' },
      channel: { type: 'string' },
      date: { type: 'string' }
    }
  });
  requireValid(positionals.length === 1, usage);
  for (const key of ['reference', 'owner-choice', 'channel']) {
    requireValid(values[key]?.trim(), `Missing --${key}`);
  }
  const { reference, 'owner-choice': ownerChoice, channel, date } = values;
  if (date !== undefined) {
    const time = Date.parse(date);
    requireValid(
      /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === date,
      `Invalid decision date: ${date}`
    );
  }
  requireValid(/^odd\/.+\.md#log$/.test(channel), `Expected an ODD log link: ${channel}`);
  const log = readFileSync(evidencePath(defaultRoot, channel.slice(0, -4)), 'utf8');
  requireValid(/^## Log[ \t]*\r?$/m.test(log), `No Log heading at: ${channel}`);
  requireValid(
    reference === reference.trim() && reference.endsWith('.json') && !reference.includes('#'),
    `Expected a new receipt JSON path: ${reference}`
  );
  return { id: positionals[0], reference, ownerChoice, channel, date };
}

function recordAmendment({ id, reference, ownerChoice, channel, date }) {
  const { path: registryPath, registry } = readRegistryForUpdate();
  const entry = registry.find((candidate) => candidate.id === id);
  requireValid(entry, `Unknown convention: ${id}`);
  requireValid(entry.status === 'approved' && entry.approval, `Convention must already be approved: ${id}`);
  const output = generatedPath(defaultRoot, reference);
  requireValid(!existsSync(output), `Receipt already exists: ${reference}`);

  const { approval, usages: _usages, ...convention } = entry;
  const { reference: previousReference } = approval;
  const scope = `convention:${id}`;
  requireValid(
    typeof previousReference === 'string' && previousReference.endsWith('.json') && !previousReference.includes('#'),
    `Previous approval must reference a local receipt JSON: ${id}`
  );
  const previousBytes = readFileSync(evidencePath(defaultRoot, previousReference));
  const previousReceipt = JSON.parse(previousBytes);
  const previousEntries = previousReceipt.entries?.filter((record) => record.scope === scope);
  const previous = previousEntries?.[0];
  const previousContentHash = previous?.convention && conventionHash(previous.convention);
  requireValid(
    previousEntries?.length === 1 &&
      previous.convention?.id === id &&
      previous.convention.status === 'approved' &&
      previous.contentHash === previousContentHash &&
      approval.contentHash === previousContentHash,
    `Previous receipt does not bind ${scope}: ${previousReference}`
  );

  validateRegistryForUpdate(registry, previous.convention);
  const changedFields = conventionChanges(previous.convention, convention);
  requireValid(changedFields.length > 0, `No semantic fields changed for ${id}.`);
  const contentHash = conventionHash(convention);
  const receipt = {
    kind: 'human-approval-record',
    nativeReviewApproval: false,
    authority: 'assistant-recorded-forwarded-owner-approval',
    decision: ownerChoice,
    evidence: {
      channel,
      ownerChoice,
      ...(date === undefined ? {} : { date }),
      interpretation: 'Scoped convention approval only; not native review authority.'
    },
    priorReceipts: [{ path: previousReference, wholeFileSHA256: sha256(previousBytes) }],
    previouslyProposedNowApproved: [],
    semanticAmendments: [{ id, previousReference, previousContentHash, changedFields }],
    entries: [{ scope, contentHash, convention }]
  };
  entry.approval = { reference, scope, contentHash };
  writeFileSync(output, jsonFile(receipt), { flag: 'wx' });
  writeFileSync(registryPath, jsonFile(registry));
  console.log(`Wrote ${reference} for ${id}; changed fields: ${changedFields.join(', ')}.`);
  console.log('Review the receipt and registry diff; run pnpm props:docs and pnpm test:props.');
}

try {
  const args = process.argv.slice(2);
  if (args.length === 1 && args[0] === '--help') {
    console.log(usage);
  } else {
    recordAmendment(parseDecision(args));
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
