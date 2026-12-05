import type { CapabilityIndex } from './build-index.js';
import {
  catalogDraft,
  clip,
  exportDraft,
  propDraft,
  reasons,
  recipeDraft,
  round2,
  type SynonymUse,
  tokenDraft,
  variantDraft
} from './matches.js';
import { compareCodeUnits, foldCandidates, needTerms, words } from './normalize.js';
import { SYNONYMS } from './synonyms.js';
import { type Confidence, LIMITS, type MatchDraft, type MatchKind } from './types.js';

type ResolvedSynonym = {
  term: string;
  target: string;
  targetForms: ReadonlySet<string>[];
  kinds: readonly MatchKind[] | undefined;
};

// A need, prepared once per call: its words, the vocabulary words each term can stand for, the synonyms that
// apply to it, and whether an export or catalog name already explains it.
export type Query = {
  terms: string[];
  needWords: string[];
  forms: ReadonlySet<string>[];
  synonyms: ResolvedSynonym[][];
  explained: boolean[];
};

export function createQuery(index: CapabilityIndex, need: string): Query {
  const terms = needTerms(need);
  const forms = terms.map((term) => index.fold(term));
  const synonyms = terms.map((term) => {
    const resolved: ResolvedSynonym[] = [];
    for (const entry of SYNONYMS) {
      if (entry.term !== term && !foldCandidates(term).includes(entry.term)) {
        continue;
      }
      for (const target of entry.targets) {
        const targetWords = words(target);
        resolved.push({
          term,
          target: targetWords.join(' '),
          targetForms: targetWords.map((word) => index.fold(word)),
          kinds: entry.kinds
        });
      }
    }
    return resolved;
  });
  const names = [...index.exports.map((entry) => entry.words), ...index.catalogNameWords];
  const explained = forms.map((termForms) => names.some((list) => list.some((word) => termForms.has(word))));
  return { terms, needWords: words(need), forms, synonyms, explained };
}

type EntryHit = { matchedTerms: string[]; synonyms: SynonymUse[]; matchedWords: number };

function hitEntry(
  entryWords: readonly string[],
  kind: MatchKind,
  query: Query,
  allowed?: readonly boolean[]
): EntryHit | undefined {
  const matchedWords = new Set<number>();
  const matchedTerms: string[] = [];
  const synonyms: SynonymUse[] = [];
  for (const [i, term] of query.terms.entries()) {
    if (allowed !== undefined && allowed[i] !== true) {
      continue;
    }
    const forms = query.forms[i];
    let direct = false;
    for (const [position, word] of entryWords.entries()) {
      if (forms?.has(word)) {
        direct = true;
        matchedWords.add(position);
      }
    }
    if (direct) {
      matchedTerms.push(term);
      continue;
    }
    for (const synonym of query.synonyms[i] ?? []) {
      if (synonym.kinds !== undefined && !synonym.kinds.includes(kind)) {
        continue;
      }
      const positions = synonym.targetForms.map((targetForms) => entryWords.findIndex((word) => targetForms.has(word)));
      if (positions.every((position) => position >= 0)) {
        for (const position of positions) {
          matchedWords.add(position);
        }
        matchedTerms.push(term);
        synonyms.push({ term, target: synonym.target });
        break;
      }
    }
  }
  return matchedTerms.length === 0 ? undefined : { matchedTerms, synonyms, matchedWords: matchedWords.size };
}

const sameWords = (a: readonly string[], b: readonly string[]): boolean =>
  a.length === b.length && a.every((word, position) => word === b[position]);

const NON_COMPONENT: ReadonlySet<MatchKind> = new Set<MatchKind>(['hook', 'recipe-helper', 'utility']);

// A label, not a probability. `exact`: the need is the identifier; `strong`: every term hits identifier words
// directly; `partial`: some terms, or every term but at least one through a synonym. Hooks, helpers and
// utilities never exceed partial, so "toast" cannot be found through `useToast` alone.
function confidenceOf(hit: EntryHit, entryWords: readonly string[], kind: MatchKind, query: Query): Confidence {
  if (hit.synonyms.length > 0 || hit.matchedTerms.length < query.terms.length || NON_COMPONENT.has(kind)) {
    return 'partial';
  }
  return sameWords(query.needWords, entryWords) || sameWords(query.terms, entryWords) ? 'exact' : 'strong';
}

const FIELD = { export: 0, catalog: 1, recipe: 2, prop: 3, token: 4, variant: 5, description: 6 } as const;

function tierOf(confidence: Confidence): number {
  switch (confidence) {
    case 'exact':
      return 0;
    case 'strong':
      return 1;
    case 'partial':
      return 2;
    default:
      return 3;
  }
}

function kindRankOf(kind: MatchKind): number {
  switch (kind) {
    case 'component':
      return 0;
    case 'part':
      return 1;
    case 'composition':
    case 'catalog':
      return 2;
    case 'prop':
      return 3;
    case 'token':
      return 4;
    case 'variant':
      return 5;
    case 'hook':
      return 6;
    case 'recipe-helper':
      return 7;
    default:
      return 8;
  }
}

export type Candidate = {
  confidence: Confidence;
  hits: number;
  field: number;
  kind: MatchKind;
  unmatched: number;
  name: string;
  synonyms: SynonymUse[];
  draft: MatchDraft;
};

// The ranking is a fixed tuple, never a score: confidence tier, coverage, field class, kind, the identifier words
// no term matched (so `Dialog` precedes `AlertDialog`), then code-unit order of the names.
function compareCandidates(a: Candidate, b: Candidate): number {
  return (
    tierOf(a.confidence) - tierOf(b.confidence) ||
    b.hits - a.hits ||
    a.field - b.field ||
    kindRankOf(a.kind) - kindRankOf(b.kind) ||
    a.unmatched - b.unmatched ||
    compareCodeUnits(a.name, b.name) ||
    compareCodeUnits(a.kind, b.kind)
  );
}

function scoresOf(hit: EntryHit, query: Query) {
  return { coverage: round2(hit.matchedTerms.length / query.terms.length), matchedTerms: hit.matchedTerms };
}

function exportCandidates(index: CapabilityIndex, query: Query): Candidate[] {
  const candidates: Candidate[] = [];
  for (const entry of index.exports) {
    const hit = hitEntry(entry.words, entry.kind, query);
    if (hit === undefined) {
      continue;
    }
    const confidence = confidenceOf(hit, entry.words, entry.kind, query);
    const subject = `export name "${entry.name}"`;
    candidates.push({
      confidence,
      hits: hit.matchedTerms.length,
      field: FIELD.export,
      kind: entry.kind,
      unmatched: entry.words.length - hit.matchedWords,
      name: entry.name,
      synonyms: hit.synonyms,
      draft: exportDraft(entry, confidence, reasons(subject, hit.matchedTerms, hit.synonyms), scoresOf(hit, query))
    });
  }
  return candidates;
}

// Only rows that are not exported: a row for an exported component only adds its level to the export match.
function catalogCandidates(index: CapabilityIndex, query: Query): Candidate[] {
  const candidates: Candidate[] = [];
  for (const row of index.catalogRowsByKey.values()) {
    const hit = hitEntry(row.words, 'catalog', query);
    if (hit === undefined) {
      continue;
    }
    const confidence = confidenceOf(hit, row.words, 'catalog', query);
    const subject = `catalog row "${row.name}" (${row.level})`;
    candidates.push({
      confidence,
      hits: hit.matchedTerms.length,
      field: FIELD.catalog,
      kind: 'catalog',
      unmatched: row.words.length - hit.matchedWords,
      name: row.name,
      synonyms: hit.synonyms,
      draft: catalogDraft(row, confidence, reasons(subject, hit.matchedTerms, hit.synonyms), scoresOf(hit, query))
    });
  }
  return candidates;
}

function recipeCandidates(index: CapabilityIndex, query: Query): Candidate[] {
  const candidates: Candidate[] = [];
  for (const recipe of index.recipes) {
    const hit = hitEntry(recipe.words, 'composition', query);
    if (hit === undefined) {
      continue;
    }
    const confidence = confidenceOf(hit, recipe.words, 'composition', query);
    const subject = `composition recipe "${recipe.id}"`;
    candidates.push({
      confidence,
      hits: hit.matchedTerms.length,
      field: FIELD.recipe,
      kind: 'composition',
      unmatched: recipe.words.length - hit.matchedWords,
      name: recipe.id,
      synonyms: hit.synonyms,
      draft: recipeDraft(recipe, confidence, reasons(subject, hit.matchedTerms, hit.synonyms), scoresOf(hit, query))
    });
  }
  return candidates;
}

function mentionedTerms(query: Query, descriptionWords: ReadonlySet<string>): string[] {
  return query.terms.filter((_term, i) => {
    const forms = query.forms[i];
    return forms !== undefined && [...forms].some((form) => descriptionWords.has(form));
  });
}

function summaryCandidates(index: CapabilityIndex, query: Query): Candidate[] {
  const candidates: Candidate[] = [];
  for (const entry of index.exports) {
    const mentioned = mentionedTerms(query, entry.summaryWords);
    if (mentioned.length < 2) {
      continue;
    }
    candidates.push({
      confidence: 'weak',
      hits: mentioned.length,
      field: FIELD.description,
      kind: entry.kind,
      unmatched: entry.words.length,
      name: entry.name,
      synonyms: [],
      draft: exportDraft(entry, 'weak', [clip(`summary of "${entry.name}" mentions: ${mentioned.join(', ')}`)], {
        coverage: round2(mentioned.length / query.terms.length),
        matchedTerms: mentioned
      })
    });
  }
  return candidates;
}

// Prop names are matched like identifiers. A prop with no identifier hit can still be a weak match through its
// description, which needs min(2, terms) distinct term hits: one hit for a one-word need, two otherwise.
function propCandidates(index: CapabilityIndex, query: Query): Candidate[] {
  const candidates: Candidate[] = [];
  const needed = Math.min(2, query.terms.length);
  for (const entry of index.props) {
    const name = `${entry.component}.${entry.name}`;
    const direct = hitEntry(entry.words, 'prop', query);
    const alias =
      direct === undefined
        ? entry.aliases
            .map((name) => {
              const terms = words(name);
              return { name, terms, hit: hitEntry(terms, 'prop', query) };
            })
            .find((candidate) => candidate.hit !== undefined)
        : undefined;
    const hit = direct ?? alias?.hit;
    if (hit !== undefined) {
      const spelling = alias?.terms ?? entry.words;
      const confidence = alias === undefined ? confidenceOf(hit, spelling, 'prop', query) : 'partial';
      const subject =
        alias === undefined
          ? `prop name "${entry.name}" of "${entry.component}"`
          : `naming alias "${alias.name}" for "${name}"`;
      candidates.push({
        confidence,
        hits: hit.matchedTerms.length,
        field: FIELD.prop,
        kind: 'prop',
        unmatched: spelling.length - hit.matchedWords,
        name,
        synonyms: hit.synonyms,
        draft: propDraft(entry, confidence, reasons(subject, hit.matchedTerms, hit.synonyms), scoresOf(hit, query))
      });
      continue;
    }
    const mentioned = mentionedTerms(query, entry.descriptionWords);
    if (mentioned.length >= needed) {
      candidates.push({
        confidence: 'weak',
        hits: mentioned.length,
        field: FIELD.description,
        kind: 'prop',
        unmatched: entry.words.length,
        name,
        synonyms: [],
        draft: propDraft(
          entry,
          'weak',
          [clip(`description of prop "${entry.name}" of "${entry.component}" mentions: ${mentioned.join(', ')}`)],
          { coverage: round2(mentioned.length / query.terms.length), matchedTerms: mentioned }
        )
      });
    }
  }
  return candidates;
}

// Tokens are matched by name and only with full term coverage: equal values do not mean equal meaning.
function tokenCandidates(index: CapabilityIndex, query: Query): Candidate[] {
  const candidates: Candidate[] = [];
  for (const entry of index.tokens) {
    const hit = hitEntry(entry.words, 'token', query);
    if (hit === undefined || hit.matchedTerms.length < query.terms.length) {
      continue;
    }
    const confidence = confidenceOf(hit, entry.words, 'token', query);
    const subject = `token name "${entry.name}"`;
    candidates.push({
      confidence,
      hits: hit.matchedTerms.length,
      field: FIELD.token,
      kind: 'token',
      unmatched: entry.words.length - hit.matchedWords,
      name: entry.name,
      synonyms: hit.synonyms,
      draft: tokenDraft(entry, confidence, reasons(subject, hit.matchedTerms, hit.synonyms), scoresOf(hit, query))
    });
  }
  return candidates;
}

// Variant values only answer terms that no export or catalog name already explains, so "icon" finds `Icon` and
// not every `variant="icon"`.
function variantCandidates(index: CapabilityIndex, query: Query): Candidate[] {
  const candidates: Candidate[] = [];
  const allowed = query.explained.map((explained) => !explained);
  if (!allowed.some(Boolean)) {
    return candidates;
  }
  for (const entry of index.variants) {
    const hit = hitEntry(entry.words, 'variant', query, allowed);
    if (hit === undefined) {
      continue;
    }
    const confidence = confidenceOf(hit, entry.words, 'variant', query);
    const subject = `variant value "${entry.value}" of axis "${entry.axis}" on "${entry.component}"`;
    candidates.push({
      confidence,
      hits: hit.matchedTerms.length,
      field: FIELD.variant,
      kind: 'variant',
      unmatched: entry.words.length - hit.matchedWords,
      name: `${entry.component}.${entry.axis}=${entry.value}`,
      synonyms: hit.synonyms,
      draft: variantDraft(entry, confidence, reasons(subject, hit.matchedTerms, hit.synonyms), scoresOf(hit, query))
    });
  }
  return candidates;
}

export type Discovery = { drafts: MatchDraft[]; omitted: number; synonyms: SynonymUse[] };

export function discover(index: CapabilityIndex, query: Query): Discovery {
  if (query.terms.length === 0) {
    return { drafts: [], omitted: 0, synonyms: [] };
  }
  const exported = exportCandidates(index, query);
  const hitsByExport = new Map(exported.map((candidate) => [candidate.name, candidate.hits]));
  // A part is dropped when its parent also matched with at least the part's coverage.
  const parts = exported.filter((candidate) => {
    if (candidate.kind !== 'part') {
      return true;
    }
    const parents = index.partParents.get(candidate.name) ?? [];
    return !parents.some((parent) => (hitsByExport.get(parent) ?? 0) >= candidate.hits);
  });
  const candidates = [
    ...parts,
    ...summaryCandidates(index, query),
    ...catalogCandidates(index, query),
    ...recipeCandidates(index, query),
    ...propCandidates(index, query),
    ...tokenCandidates(index, query),
    ...variantCandidates(index, query)
  ].sort(compareCandidates);

  // exact + strong at most 5, partial at most 3, weak only when nothing stronger exists (at most 3), tokens at
  // most 5, eight in total. Whatever the caps or the weak-tier rule leave out is counted in `omitted`.
  const hasStronger = candidates.some((candidate) => candidate.confidence !== 'weak');
  const counts = { strong: 0, partial: 0, weak: 0, tokens: 0 };
  const returned: Candidate[] = [];
  for (const candidate of candidates) {
    if (returned.length >= LIMITS.matches || (candidate.confidence === 'weak' && hasStronger)) {
      continue;
    }
    const tier =
      candidate.confidence === 'exact' || candidate.confidence === 'strong' ? 'strong' : candidate.confidence;
    if (counts[tier] >= LIMITS[tier] || (candidate.kind === 'token' && counts.tokens >= LIMITS.tokens)) {
      continue;
    }
    counts[tier] += 1;
    counts.tokens += candidate.kind === 'token' ? 1 : 0;
    returned.push(candidate);
  }
  const used = new Map<string, SynonymUse>();
  for (const candidate of returned) {
    for (const use of candidate.synonyms) {
      used.set(`${use.term}\u0000${use.target}`, use);
    }
  }
  return {
    drafts: returned.map((candidate) => candidate.draft),
    omitted: candidates.length - returned.length,
    synonyms: [...used.values()].sort(
      (a, b) => compareCodeUnits(a.term, b.term) || compareCodeUnits(a.target, b.target)
    )
  };
}
