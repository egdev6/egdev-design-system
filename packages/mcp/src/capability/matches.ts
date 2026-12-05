import type {
  CapabilityIndex,
  CatalogRow,
  ExportEntry,
  PropEntry,
  RecipeEntry,
  TokenEntry,
  VariantEntry
} from './build-index.js';
import { wordKey } from './normalize.js';
import { type Availability, type Confidence, LIMITS, type Match, type MatchDraft } from './types.js';

// A synonym that was needed to reach an entry: `modal` was read as `dialog`.
export type SynonymUse = { term: string; target: string };

export const repositoryFileUrl = (path: string): string =>
  `https://github.com/egdev6/egdev-design-system/blob/main/${path}`;

export const clip = (text: string, length: number = LIMITS.whyLength): string =>
  text.length <= length ? text : `${text.slice(0, length - 1).trimEnd()}…`;

// The first sentence of a description without its closing period, one line, at most LIMITS.excerpt characters
// (plus an ellipsis when cut): a pointer to the contract, never the contract itself.
export function excerptOf(text: string): string | undefined {
  const flat = text.replace(/\s+/g, ' ').trim();
  if (flat === '') {
    return undefined;
  }
  const end = flat.search(/[.!?](?:\s|$)/);
  const sentence = (end === -1 ? flat : flat.slice(0, end + 1)).replace(/\.$/, '');
  if (sentence.length <= LIMITS.excerpt) {
    return sentence;
  }
  const cut = sentence.slice(0, LIMITS.excerpt);
  const space = cut.lastIndexOf(' ');
  return `${(space > LIMITS.excerpt / 3 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

// At most LIMITS.why templated reasons: what matched, then the synonyms that were needed.
export function reasons(subject: string, matchedTerms: readonly string[], synonyms: readonly SynonymUse[]): string[] {
  const list = [`${subject} matches: ${matchedTerms.join(', ')}`];
  for (const use of synonyms) {
    list.push(`synonym "${use.term}" read as "${use.target}"`);
  }
  return list.slice(0, LIMITS.why).map((reason) => clip(reason));
}

export const round2 = (value: number): number => Math.round(value * 100) / 100;

const FIELD_ORDER = [
  'kind',
  'component',
  'prop',
  'variant',
  'token',
  'level',
  'source',
  'excerpt',
  'valuesKnown',
  'convention',
  'deprecated',
  'registerValue',
  'registerValues',
  'confidence',
  'coverage',
  'matchedTerms',
  'why',
  'availability'
] as const;

// A fixed key order and no undefined values, so equal matches serialize to equal bytes.
export function finalizeMatch(draft: MatchDraft, rank: number): Match {
  const ordered: Record<string, unknown> = { rank };
  for (const key of FIELD_ORDER) {
    const value = draft[key];
    if (value !== undefined) {
      ordered[key] = value;
    }
  }
  return ordered as Match;
}

export type Scores = { coverage?: number; matchedTerms?: string[] };

export function exportDraft(
  entry: ExportEntry,
  confidence: Confidence,
  why: string[],
  scores: Scores = {}
): MatchDraft {
  return {
    kind: entry.kind,
    component: entry.name,
    level: entry.level,
    source: entry.source,
    excerpt: excerptOf(entry.summary),
    confidence,
    ...scores,
    why,
    availability: { state: 'available', package: entry.package }
  };
}

export function propDraft(entry: PropEntry, confidence: Confidence, why: string[], scores: Scores = {}): MatchDraft {
  return {
    kind: 'prop',
    component: entry.component,
    prop: entry.name,
    excerpt: excerptOf(entry.description),
    valuesKnown: entry.type === 'enum' ? entry.values !== undefined : undefined,
    convention: entry.convention,
    deprecated: entry.deprecated ? true : undefined,
    confidence,
    ...scores,
    why,
    availability: { state: 'available', package: entry.package }
  };
}

export function tokenDraft(entry: TokenEntry, confidence: Confidence, why: string[], scores: Scores = {}): MatchDraft {
  return {
    kind: 'token',
    token: { name: entry.name, group: entry.group, value: entry.value },
    confidence,
    ...scores,
    why,
    availability: { state: 'available', package: '@egdev/tokens' }
  };
}

export function variantDraft(
  entry: VariantEntry,
  confidence: Confidence,
  why: string[],
  scores: Scores = {}
): MatchDraft {
  return {
    kind: 'variant',
    component: entry.component,
    variant: { axis: entry.axis, value: entry.value },
    confidence,
    ...scores,
    why,
    availability: { state: 'available', package: entry.package }
  };
}

export function catalogAvailability(row: CatalogRow): Availability {
  switch (row.class) {
    case 'family':
      return { state: 'family', exports: row.exports.slice(0, LIMITS.familyExports) };
    case 'composition':
      return { state: 'composition', composes: row.composes };
    case 'absorbed':
      return { state: 'absorbed', composes: row.composes };
    case 'retired':
      return {
        state: 'retired',
        replacement: row.replacement,
        ...(row.specPath === undefined ? {} : { recordUrl: repositoryFileUrl(row.specPath) })
      };
    default:
      return { state: 'not_exported' };
  }
}

export function catalogDraft(row: CatalogRow, confidence: Confidence, why: string[], scores: Scores = {}): MatchDraft {
  return {
    kind: 'catalog',
    component: row.name,
    level: row.level,
    confidence,
    ...scores,
    why,
    availability: catalogAvailability(row)
  };
}

// Match a legacy label by the same normalized key as a catalog name, but keep exact current spellings
// usable when they normalize to the same words (FieldMessage vs the legacy label "Field message").
export function legacyMatch(index: CapabilityIndex, text: string, scores: Scores = {}) {
  const key = wordKey(text);
  const name = text.trim();
  if (index.exportsByName.has(name) || index.catalogRowsByKey.get(key)?.name === name) {
    return undefined;
  }
  const row = index.legacyRowsByKey.get(key);
  if (row === undefined) {
    return undefined;
  }
  const why = [clip(`legacy name "${row.name}" points to "${row.successor}"`)];
  const absorbed = row.catalog?.class === 'absorbed';
  const drafts =
    row.catalog === undefined
      ? row.successor.split(/\s*\/\s*/).flatMap((name) => {
          const entry = index.exportsByName.get(name);
          return entry === undefined ? [] : [exportDraft(entry, 'partial', why, scores)];
        })
      : [catalogDraft(row.catalog, absorbed ? 'exact' : 'partial', why, scores)];
  return drafts.length ? { drafts, absorbed, successor: row.successor } : undefined;
}

export function recipeDraft(
  entry: RecipeEntry,
  confidence: Confidence,
  why: string[],
  scores: Scores = {}
): MatchDraft {
  return {
    kind: 'composition',
    component: entry.id,
    excerpt: excerptOf(entry.guidance),
    confidence,
    ...scores,
    why,
    availability: { state: 'composition', components: entry.components }
  };
}
