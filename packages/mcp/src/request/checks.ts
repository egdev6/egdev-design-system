import { consumerRequestForm, type FormElement, formHeadings, type TextField } from './form.js';

// Input normalization, validation, title and slug derivation, and the advisory warnings of
// draft_consumer_request. Nothing here reads a file, the network, a clock or the environment.
export type DraftArgs = {
  consumerApp: string;
  outcome: string;
  consumerIssue: string;
  mitigation?: string | undefined;
  summary?: string | undefined;
  duplicateSearchDone?: boolean | undefined;
  understandsDsDecides?: boolean | undefined;
};

export type WarningCode =
  | 'PREFLIGHT_UNCONFIRMED'
  | 'SOLUTION_LANGUAGE'
  | 'CODE_OR_API_SHAPE'
  | 'OUTCOME_TOO_SHORT'
  | 'CONSUMER_ISSUE_NOT_GITHUB'
  | 'CONSUMER_ISSUE_IS_DS_REPO'
  | 'MITIGATION_MARKER_MISSING'
  | 'TITLE_DERIVED'
  | 'FORM_HEADING_IN_VALUE';
export type Warning = { code: WarningCode; message: string; field?: string; excerpt?: string };

export const TITLE_PREFIX = 'Consumer request: ';
const SUMMARY_LIMIT = 80;
const SLUG_LIMIT = 40;

// Trimmed, with CRLF as LF; internal newlines and tabs are kept.
export const normalizeText = (value: string): string => value.replace(/\r\n/g, '\n').trim();

// Any control character other than newline and tab (a lone carriage return included).
function hasControlCharacter(value: string): boolean {
  for (const char of value) {
    const code = char.codePointAt(0) ?? 0;
    if ((code < 32 && code !== 9 && code !== 10) || (code >= 127 && code <= 159)) {
      return true;
    }
  }
  return false;
}

const SHORTHAND = /^([A-Za-z0-9][A-Za-z0-9-]{0,38})\/([A-Za-z0-9._-]+)#(\d+)$/;

// `owner/repo#number` becomes the issue URL; an https URL is kept; anything else is not a link.
export function normalizeIssueLink(value: string): string | undefined {
  const shorthand = SHORTHAND.exec(value);
  if (shorthand !== null) {
    const [, owner = '', repo = '', number = ''] = shorthand;
    return `https://github.com/${owner}/${repo}/issues/${number}`;
  }
  if (/\s/.test(value)) {
    return undefined;
  }
  try {
    return new URL(value).protocol === 'https:' ? value : undefined;
  } catch {
    return undefined;
  }
}

export type Normalized = {
  consumerApp: string;
  outcome: string;
  consumerIssue: string;
  mitigation: string;
  summary: string;
  duplicateSearchDone: boolean;
  understandsDsDecides: boolean;
};

export function normalizeArgs(args: DraftArgs): Normalized {
  return {
    consumerApp: normalizeText(args.consumerApp),
    outcome: normalizeText(args.outcome),
    consumerIssue: normalizeText(args.consumerIssue),
    mitigation: normalizeText(args.mitigation ?? ''),
    summary: (args.summary ?? '').replace(/\s+/g, ' ').trim(),
    duplicateSearchDone: args.duplicateSearchDone === true,
    understandsDsDecides: args.understandsDsDecides === true
  };
}

// Problems in form order; one plain-text line when joined. Warnings never block, problems always do.
export function findProblems(input: Normalized): string[] {
  const problems: string[] = [];
  for (const field of ['consumerApp', 'outcome'] as const) {
    if (input[field] === '') {
      problems.push(`${field} is required`);
    }
  }
  if (input.consumerIssue === '') {
    problems.push('consumerIssue is required');
  } else if (normalizeIssueLink(input.consumerIssue) === undefined) {
    problems.push('consumerIssue must be an https URL or owner/repo#number');
  }
  const texts = [input.consumerApp, input.outcome, input.consumerIssue, input.mitigation, input.summary];
  if (texts.some(hasControlCharacter)) {
    problems.push('text fields must not contain control characters');
  }
  return problems;
}

const stripMarkdown = (text: string): string =>
  text
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^[ \t]*(?:#{1,6}|>|[-+*])[ \t]+/, '')
    .replace(/[*`~]/g, '');

// At most SUMMARY_LIMIT characters, cut at a word boundary.
function fit(text: string, limit: number): string {
  if (text.length <= limit) {
    return text;
  }
  const window = text.slice(0, limit + 1);
  const space = window.lastIndexOf(' ');
  const head = space > 0 ? window.slice(0, space) : text.slice(0, limit);
  return head.replace(/[\s,;:–—-]+$/, '');
}

// The title phrase when none was given: the first sentence of the outcome with Markdown marks stripped and the
// first letter lowercased, unless the first word starts an acronym or an identifier (two or more capitals).
export function deriveSummary(outcome: string): string {
  const line = outcome.split('\n').find((candidate) => candidate.trim() !== '') ?? '';
  const flat = stripMarkdown(line).replace(/\s+/g, ' ').trim();
  const end = flat.search(/[.!?](?:\s|$)/);
  const sentence = (end === -1 ? flat : flat.slice(0, end)).replace(/[\s,;:–—-]+$/, '');
  if (sentence === '') {
    return 'interface outcome';
  }
  const first = sentence.split(' ')[0] ?? '';
  const capitals = (first.match(/\p{Lu}/gu) ?? []).length;
  const phrase = capitals >= 2 ? sentence : `${sentence.slice(0, 1).toLowerCase()}${sentence.slice(1)}`;
  return fit(phrase, SUMMARY_LIMIT) || 'interface outcome';
}

export const summaryFor = (input: Normalized): { summary: string; derived: boolean } =>
  input.summary === ''
    ? { summary: deriveSummary(input.outcome), derived: true }
    : { summary: fit(input.summary, SUMMARY_LIMIT), derived: false };

// Lowercase ASCII, apostrophes removed, other runs of non-alphanumerics turned into `-`, cut at the last `-`
// within SLUG_LIMIT characters, `request` when nothing is left. The same shape the consumer guard accepts for
// `TODO(egdev-design-system#TBD-<slug>)`: [a-z0-9]+(?:-[a-z0-9]+)*.
export function slugOf(summary: string): string {
  const slug = summary
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (slug.length <= SLUG_LIMIT) {
    return slug === '' ? 'request' : slug;
  }
  const head = slug.slice(0, SLUG_LIMIT);
  if (slug[SLUG_LIMIT] === '-') {
    return head;
  }
  const cut = head.lastIndexOf('-');
  return cut > 0 ? head.slice(0, cut) : head;
}

const SOLUTION_PATTERNS: readonly RegExp[] = [
  /\b(?:add|create|build|implement|introduce|expose|provide)\s+(?:(?:an?|the)\s+)?(?:new|extra|additional)\s+(?:\S+\s+){0,2}?(?:prop|variant|component|token|api|slot|option)s?\b/i,
  /\b(?:should|must|(?:needs?|has|have)\s+to)\s+(?:have|expose|accept|support|offer)\s+(?:(?:an?|the)\s+)?(?:\S+\s+){0,3}?(?:prop|variant|option)s?\b/i,
  /\b(?:new|extra|additional)\s+(?:prop|variant|component|token|api|slot)s?\b/i
];
const CODE_PATTERNS: readonly RegExp[] = [
  /```/,
  /<[A-Z][A-Za-z0-9.]*(?:\s|\/|>)/,
  /\b[A-Za-z_][\w-]*=(?:"[^"\n]*"|\{[^}\n]*\})/
];
const DS_REPOSITORY = /^https:\/\/github\.com\/egdev6\/egdev-design-system(?:[/?#]|$)/i;
const GITHUB_ISSUE = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/(?:issues|pull)\/\d+(?:[/?#]\S*)?$/;

// The text where a pattern starts, one line, at most 60 characters.
function excerptAt(text: string, index: number): string {
  const flat = text
    .slice(index, index + 80)
    .replace(/\s+/g, ' ')
    .trim();
  return flat.length <= 60 ? flat : `${flat.slice(0, 59).trimEnd()}…`;
}

function firstMatch(patterns: readonly RegExp[], text: string): string | undefined {
  for (const pattern of patterns) {
    const match = pattern.exec(text);
    if (match !== null) {
      return excerptAt(text, match.index);
    }
  }
  return undefined;
}

export function collectWarnings(input: Normalized, link: string, titleDerived: boolean): Warning[] {
  const warnings: Warning[] = [];
  if (!input.duplicateSearchDone) {
    warnings.push({
      code: 'PREFLIGHT_UNCONFIRMED',
      message:
        'The pre-flight box about searching existing issues is not ticked: search open and closed issues in egdev6/egdev-design-system, then set duplicateSearchDone to true.',
      field: 'duplicateSearchDone'
    });
  }
  if (!input.understandsDsDecides) {
    warnings.push({
      code: 'PREFLIGHT_UNCONFIRMED',
      message:
        'The pre-flight box about the design system deciding the solution is not ticked: set understandsDsDecides to true to confirm it.',
      field: 'understandsDsDecides'
    });
  }
  const solution = firstMatch(SOLUTION_PATTERNS, input.outcome);
  if (solution !== undefined) {
    warnings.push({
      code: 'SOLUTION_LANGUAGE',
      message:
        'The outcome reads like a proposed solution: describe what the interface must do and let the design system decide how (CATALOGACION.md).',
      field: 'outcome',
      excerpt: solution
    });
  }
  const code = firstMatch(CODE_PATTERNS, input.outcome);
  if (code !== undefined) {
    warnings.push({
      code: 'CODE_OR_API_SHAPE',
      message: 'The outcome contains code or an API shape: describe the outcome in plain words instead.',
      field: 'outcome',
      excerpt: code
    });
  }
  if (input.outcome.split(/\s+/).length < 8) {
    warnings.push({
      code: 'OUTCOME_TOO_SHORT',
      message: 'The outcome has fewer than 8 words: say what the interface must do and for whom.',
      field: 'outcome'
    });
  }
  if (!GITHUB_ISSUE.test(link)) {
    warnings.push({
      code: 'CONSUMER_ISSUE_NOT_GITHUB',
      message:
        'The consumer issue link is not a GitHub issue or pull request URL (https://github.com/<owner>/<repo>/issues/<number>).',
      field: 'consumerIssue'
    });
  }
  if (DS_REPOSITORY.test(link)) {
    warnings.push({
      code: 'CONSUMER_ISSUE_IS_DS_REPO',
      message:
        "The consumer issue link points at egdev6/egdev-design-system: the form asks for the issue in the consumer app's repository.",
      field: 'consumerIssue'
    });
  }
  if (input.mitigation !== '' && !input.mitigation.includes('TODO(egdev-design-system#')) {
    warnings.push({
      code: 'MITIGATION_MARKER_MISSING',
      message:
        'The mitigation has no TODO(egdev-design-system#...) code marker: add pendingPlaceholder.codeMarker to the affected code.',
      field: 'mitigation'
    });
  }
  if (titleDerived) {
    warnings.push({
      code: 'TITLE_DERIVED',
      message: 'No summary was given: the title was derived from the first sentence of the outcome.',
      field: 'summary'
    });
  }
  for (const element of consumerRequestForm.elements as FormElement[]) {
    if (element.type === 'checkboxes') {
      continue;
    }
    const field: TextField = element.field;
    const value = field === 'consumerIssue' ? link : input[field];
    const heading = formHeadings.find((candidate) => value.split('\n').some((line) => line.trimEnd() === candidate));
    if (heading !== undefined) {
      warnings.push({
        code: 'FORM_HEADING_IN_VALUE',
        message: `The ${field} value has a line equal to a form heading (${heading}), which can confuse tools that parse the issue.`,
        field,
        excerpt: heading
      });
    }
  }
  return warnings;
}
