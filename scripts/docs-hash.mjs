import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { defaultRoot, evidencePath, generatedPath, requireValid, sha256 } from './lib/repo-files.mjs';

const usage = 'Usage: pnpm docs:hash [--check | --write] [paths…]';
const ownField = /^(?:[-*] +)?(?:\*\*(?:[a-z][a-z -]* )?identity:\*\*|`?(?:\*\*)?contentSHA256\b)/i;
const field = /(?:\*\*contentSHA256:\*\*|\*\*contentSHA256\*\*:|\bcontentSHA256:)[ \t]*/gi;
const scopeMarker = /^<!-- contentSHA256-scope:/;
const hashDefinition = /^(?:[-*] +)?\*\*Hash(?: definition| convention| rule)?:\*\*/i;
const headingLine = /^#{1,6} \S.*$/;

function* markdownFiles(directory) {
  for (const entry of readdirSync(generatedPath(defaultRoot, directory), { withFileTypes: true })) {
    if (entry.name.startsWith('.')) {
      continue;
    }
    const path = `${directory}/${entry.name}`;
    if (entry.isDirectory()) {
      yield* markdownFiles(path);
    } else if (entry.isFile() && path.endsWith('.md')) {
      yield path;
    }
  }
}

// Keep source offsets for byte-preserving header edits. Fenced examples are not declarations or scope headings.
function markdownLines(source) {
  const lines = [];
  let fence;
  let offset = 0;
  for (const raw of source.split('\n')) {
    const line = raw.replace(/\r$/, '');
    const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (fence) {
      if (marker && marker[1][0] === fence[0] && marker[1].length >= fence.length && !marker[2].trim()) {
        fence = undefined;
      }
    } else if (marker) {
      fence = marker[1];
    } else {
      lines.push({ line, offset });
    }
    offset += raw.length + 1;
  }
  return lines;
}

function declaredHeading(line) {
  if (scopeMarker.test(line)) {
    return /^<!-- contentSHA256-scope: (#{1,6} \S.*?) -->$/.exec(line)?.[1];
  }
  const range = /\b(?:from|beginning with) (.+?)\b(?:through|to) EOF\b/i.exec(line)?.[1].trim();
  if (!range) {
    return;
  }
  // Earlier specs explicitly name their conventional purpose heading without quoting it.
  if (/^the purpose heading$/i.test(range)) {
    return '## 1. Purpose and scope';
  }
  const quoted = [...range.matchAll(/`([^`]+)`|“([^”]+)”/g)];
  if (quoted.length !== 1) {
    return;
  }
  const heading = quoted[0][1] ?? quoted[0][2];
  if (headingLine.test(heading)) {
    return heading;
  }
  // Legacy docs also quote a level-2 title or a literal anchored pattern. Do not execute document regexes.
  const anchored = /^\/?\^(#{1,6} .+)\$(?:\/m)?$/.exec(heading)?.[1];
  if (anchored && !/[\\.^$*+?()[\]{}|]/.test(anchored.replaceAll('\\.', ''))) {
    return anchored.replaceAll('\\.', '.');
  }
  if (/\blevel-(?:2|two)\b/i.test(range)) {
    return `## ${heading}`;
  }
}

function inspect(source, explicit) {
  const lines = markdownLines(source);
  const fields = lines.flatMap(({ line, offset }) =>
    ownField.test(line) ? [...line.matchAll(field)].map((match) => ({ line, offset, match })) : []
  );
  if (fields.length === 0 && !explicit) {
    return;
  }
  requireValid(fields.length > 0, 'No contentSHA256 declaration.');
  requireValid(fields.length === 1, 'Expected one contentSHA256 declaration.');
  const [{ line, offset, match }] = fields;
  const tail = line.slice(match.index + match[0].length);
  const value = /^`?((?:sha256:)?(?:[a-f0-9]{64}(?=[`.;,\s]|$)|Pending\b[^`;.]*))/i.exec(tail)?.[1].trimEnd();
  requireValid(value, 'Expected a SHA-256 digest or PENDING.');
  const start = offset + match.index + match[0].length + Number(tail.startsWith('`'));

  const definitions = lines.filter(
    (item) => item.offset === offset || scopeMarker.test(item.line) || hashDefinition.test(item.line)
  );
  const defined = definitions.map((item) => ({ ...item, heading: declaredHeading(item.line) }));
  const headings = new Set(defined.map(({ heading }) => heading).filter(Boolean));
  requireValid(headings.size > 0, 'No supported hash scope is declared.');
  requireValid(headings.size === 1, 'Conflicting hash scope declarations.');
  const [heading] = headings;
  const starts = lines.filter((item) => item.line === heading);
  requireValid(starts.length === 1, `Expected one whole-line scope heading: ${heading}`);
  const payloadAt = starts[0].offset;
  requireValid(
    offset < payloadAt && defined.every((item) => item.offset < payloadAt || !item.heading),
    'Hash declaration and scope must precede the payload.'
  );
  requireValid(
    defined.every((item) => !scopeMarker.test(item.line) || item.heading),
    'Invalid hash scope marker.'
  );
  const payload = source.slice(payloadAt);
  requireValid(payload.endsWith('\n') && !payload.includes('\r'), 'Hash payload must use LF and end with a final LF.');
  const digest = sha256(payload);
  const next = value.toLowerCase().startsWith('sha256:') ? digest : digest.slice('sha256:'.length);
  return {
    previous: value,
    next,
    status: value === next ? 'current' : /^(?:sha256:)?Pending\b/i.test(value) ? 'pending' : 'stale',
    updated: () => source.slice(0, start) + next + source.slice(start + value.length)
  };
}

function run(args) {
  if (args.length === 1 && args[0] === '--help') {
    console.log(usage);
    return 0;
  }
  const flags = args.filter((arg) => arg.startsWith('-'));
  requireValid(flags.length <= 1 && flags.every((flag) => ['--check', '--write'].includes(flag)), usage);
  const [mode] = flags;
  const requested = args.filter((arg) => !arg.startsWith('-'));
  const explicit = requested.length > 0;
  requireValid(mode !== '--write' || explicit, '--write requires explicit Markdown paths.');
  const paths = explicit ? new Set(requested) : new Set([...markdownFiles('docs')].sort());
  const found = [];
  const count = { current: 0, stale: 0, pending: 0, unparseable: 0 };
  for (const path of paths) {
    try {
      requireValid(path.endsWith('.md'), 'Expected a Markdown path.');
      const target = evidencePath(defaultRoot, path);
      if (mode === '--write') {
        generatedPath(defaultRoot, path);
      }
      const bytes = readFileSync(target);
      const source = bytes.toString('utf8');
      requireValid(bytes.equals(Buffer.from(source, 'utf8')), 'Expected a UTF-8 document.');
      const result = inspect(source, explicit);
      if (result) {
        count[result.status] += 1;
        found.push({ path, target, ...result });
      }
    } catch (error) {
      count.unparseable += 1;
      console.error(`${path}: unparseable: ${error.message}`);
    }
  }
  let written = 0;
  for (const { path, target, status, previous, next, updated } of found) {
    if (!mode) {
      console.log(`${path}: ${next} (${status})`);
    } else if (status !== 'current') {
      if (mode === '--check') {
        console.log(`${path}: ${previous} → ${next} (${status})`);
      } else if (count.unparseable === 0) {
        writeFileSync(target, updated());
        written += 1;
        console.log(`${path}: ${previous} → ${next} (written)`);
      }
    }
  }
  const summary = Object.entries(count)
    .map(([status, total]) => `${total} ${status}`)
    .join(', ');
  console.log(`Summary: ${summary}${mode === '--write' ? `, ${written} written` : ''}.`);
  return count.unparseable > 0 || (mode === '--check' && (count.stale > 0 || count.pending > 0)) ? 1 : 0;
}

try {
  process.exitCode = run(process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
