import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { testRepo } from './lib/test-repo.mjs';

const digest = (content) => createHash('sha256').update(content).digest('hex');
const stale = '0'.repeat(64);
const spec = 'docs/sample/spec.md';
const plan = 'docs/sample/implementation-plan.md';
const payload = '## 1. Scope\n\nUnicode stays exact: señal.\n';
const hash = digest(payload);
const usage = 'Usage: pnpm docs:hash [--check | --write] [paths…]\n';

function expectCli(actual, status, stdout = '', stderr = '') {
  assert.deepEqual(actual, { status, stdout, stderr });
}

function fixture(t) {
  return testRepo(t, ['docs-hash.mjs', 'lib/repo-files.mjs']);
}

function snapshot(value, scope = '<!-- contentSHA256-scope: ## 1. Scope -->', body = payload) {
  return `# Draft\n\n- **Snapshot identity:** \`version: 0.1\`; \`contentSHA256: ${value}\`\n${scope}\n\n${body}`;
}

test('docs:hash scans declared scopes, not borrowed hashes, and accepts common repo metadata forms', (t) => {
  const repo = fixture(t);
  const inherited = `- **Contract authority:** [spec](spec.md), \`contentSHA256: ${stale}\`.\n`;
  const planBody = '## 1. Gates\n\n```md\n## 1. Gates\n```\n';
  const planHash = digest(planBody);
  const note = 'docs/sample/hash-note.md';
  const legacy = 'docs/sample/legacy-spec.md';
  const comment = 'docs/sample/issue-comment.md';
  const files = {
    [note]:
      `- **contentSHA256:** sha256:${hash}\n` +
      '- **Hash definition:** SHA-256 from the actual heading matched by multiline `^## 1\\. Scope$` through EOF.\n\n' +
      payload,
    [plan]:
      `${inherited}- **Plan identity:** \`contentSHA256: ${planHash}\` — SHA-256 from the first level-two heading ` +
      '(“1. Gates”) through EOF, including the final LF.\n\n' +
      planBody,
    [legacy]: snapshot(
      hash,
      '- **Hash definition:** SHA-256 from the level-2 `1. Scope` heading line through EOF, including its final LF.'
    ),
    [comment]:
      `- \`contentSHA256: ${hash}\` (canonical payload from the exact \`## 1. Scope\` heading through EOF).\n\n` +
      payload,
    [spec]: snapshot(`sha256:${hash}`),
    'docs/sample/implementation-evidence.md': inherited
  };
  for (const [path, content] of Object.entries(files)) {
    repo.write(path, content);
  }
  expectCli(
    repo.run('docs-hash.mjs'),
    0,
    `${note}: sha256:${hash} (current)\n` +
      `${plan}: ${planHash} (current)\n` +
      `${comment}: ${hash} (current)\n` +
      `${legacy}: ${hash} (current)\n` +
      `${spec}: sha256:${hash} (current)\n` +
      'Summary: 5 current, 0 stale, 0 pending, 0 unparseable.\n'
  );
  for (const [path, content] of Object.entries(files)) {
    assert.equal(repo.read(path), content);
  }
});

test('docs:hash recognizes legacy Hash, Hash rule and Hash convention labels', (t) => {
  const repo = fixture(t);
  const purpose = payload.replace('## 1. Scope', '## 1. Purpose and scope');
  const files = {
    [spec]: snapshot(digest(purpose), '- **Hash:** SHA-256 from the purpose heading through EOF.', purpose),
    [plan]: snapshot(hash, '- **Hash rule:** SHA-256 beginning with the complete line `## 1. Scope` through EOF.'),
    'docs/amendment.md': snapshot(hash, '- **Hash convention:** SHA-256 from `## 1. Scope` through EOF.')
  };
  for (const [path, content] of Object.entries(files)) {
    repo.write(path, content);
  }
  expectCli(repo.run('docs-hash.mjs', '--check'), 0, 'Summary: 3 current, 0 stale, 0 pending, 0 unparseable.\n');
  for (const [path, content] of Object.entries(files)) {
    assert.equal(repo.read(path), content);
  }
});

test('docs:hash computes without writes, checks failures, and writes only explicitly listed header values', (t) => {
  const repo = fixture(t);
  const planScope = '- **Hash definition:** SHA-256 of UTF-8 bytes from the `## 1. Scope` heading through EOF.';
  const unlisted = 'docs/sample/frozen-spec.md';
  const pending = 'Pending before finalization';
  const before = [snapshot(`sha256:${stale}`), snapshot(pending, planScope), snapshot(stale)];
  const originals = [spec, plan, unlisted];
  for (const [i, path] of originals.entries()) {
    repo.write(path, before[i]);
  }
  const summary = 'Summary: 0 current, 1 stale, 1 pending, 0 unparseable';
  expectCli(
    repo.run('docs-hash.mjs', spec, plan),
    0,
    `${spec}: sha256:${hash} (stale)\n${plan}: ${hash} (pending)\n${summary}.\n`
  );
  expectCli(
    repo.run('docs-hash.mjs', '--check', spec, plan),
    1,
    `${spec}: sha256:${stale} → sha256:${hash} (stale)\n${plan}: ${pending} → ${hash} (pending)\n${summary}.\n`
  );
  assert.deepEqual(originals.map(repo.read), before);
  expectCli(
    repo.run('docs-hash.mjs', '--write', spec, plan),
    0,
    `${spec}: sha256:${stale} → sha256:${hash} (written)\n` +
      `${plan}: ${pending} → ${hash} (written)\n${summary}, 2 written.\n`
  );
  assert.deepEqual(originals.map(repo.read), [snapshot(`sha256:${hash}`), snapshot(hash, planScope), before[2]]);
  expectCli(
    repo.run('docs-hash.mjs', '--check', spec, plan),
    0,
    'Summary: 2 current, 0 stale, 0 pending, 0 unparseable.\n'
  );
});

test('docs:hash reports unsupported scopes and refuses ambiguous, invalid or implicit writes', (t) => {
  const repo = fixture(t);
  const pending = snapshot('PENDING');
  const ambiguous = snapshot(stale, undefined, `${payload}\n${payload}`);
  const unspecified = snapshot(stale, '- The spec hash is listed above.');
  const noFinalLF = snapshot(stale, undefined, payload.trimEnd());
  const noDeclaration = 'docs/plain.md';
  const files = {
    [spec]: pending,
    [plan]: ambiguous,
    'docs/unspecified.md': unspecified,
    'docs/no-final-lf.md': noFinalLF,
    [noDeclaration]: '# Plain Markdown\n'
  };
  for (const [path, content] of Object.entries(files)) {
    repo.write(path, content);
  }
  expectCli(
    repo.run('docs-hash.mjs', '--check'),
    1,
    `${spec}: PENDING → ${hash} (pending)\nSummary: 0 current, 0 stale, 1 pending, 3 unparseable.\n`,
    'docs/no-final-lf.md: unparseable: Hash payload must use LF and end with a final LF.\n' +
      `${plan}: unparseable: Expected one whole-line scope heading: ## 1. Scope\n` +
      'docs/unspecified.md: unparseable: No supported hash scope is declared.\n'
  );
  expectCli(
    repo.run('docs-hash.mjs', '--write', spec, plan, noDeclaration),
    1,
    'Summary: 0 current, 0 stale, 1 pending, 2 unparseable, 0 written.\n',
    `${plan}: unparseable: Expected one whole-line scope heading: ## 1. Scope\n` +
      `${noDeclaration}: unparseable: No contentSHA256 declaration.\n`
  );
  expectCli(repo.run('docs-hash.mjs', '--write'), 1, '', '--write requires explicit Markdown paths.\n');
  expectCli(repo.run('docs-hash.mjs', '--check', '--write', spec), 1, '', usage);
  for (const [path, content] of Object.entries(files)) {
    assert.equal(repo.read(path), content);
  }
});
