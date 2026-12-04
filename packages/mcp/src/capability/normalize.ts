import { LIMITS } from './types.js';

// Text is NFKD-normalized, stripped of combining marks and lowercased; identifiers are split at camelCase,
// PascalCase and non-alphanumeric boundaries. A word is [a-z0-9]+, so non-Latin text has no words at all.
export function words(text: string): string[] {
  const plain = text.normalize('NFKD').replace(/\p{M}/gu, '');
  const spaced = plain.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2');
  return spaced.toLowerCase().match(/[a-z0-9]+/g) ?? [];
}

// A fixed English stop list: articles, prepositions, pronouns, auxiliaries and the words that only describe the
// question ("component", "prop", "variant", "option"). It is part of the tool contract and never learns anything.
const STOP_WORDS: ReadonlySet<string> = new Set([
  'a',
  'about',
  'an',
  'and',
  'any',
  'are',
  'as',
  'at',
  'be',
  'but',
  'by',
  'can',
  'component',
  'components',
  'could',
  'do',
  'does',
  'for',
  'from',
  'i',
  'in',
  'is',
  'it',
  'its',
  'like',
  'my',
  'need',
  'needs',
  'of',
  'on',
  'option',
  'options',
  'or',
  'our',
  'please',
  'prop',
  'props',
  'should',
  'some',
  'that',
  'the',
  'there',
  'this',
  'to',
  'variant',
  'variants',
  'want',
  'wants',
  'we',
  'will',
  'with',
  'would',
  'you',
  'your'
]);

// The words actually searched for a need: stop words and repeats dropped, at most LIMITS.terms kept.
export function needTerms(text: string): string[] {
  const terms: string[] = [];
  for (const word of words(text)) {
    if (!STOP_WORDS.has(word) && !terms.includes(word)) {
      terms.push(word);
      if (terms.length === LIMITS.terms) {
        break;
      }
    }
  }
  return terms;
}

// Words that differ from `word` only by a trailing s, es or ies/y. Candidates only: createFolder keeps the ones
// that exist in the vocabulary, so `focus` never becomes `focu` and `radius` never becomes `radiu`.
export function foldCandidates(word: string): string[] {
  const forms = [word];
  if (word.length >= 3) {
    forms.push(`${word}s`, `${word}es`);
    if (word.endsWith('y')) {
      forms.push(`${word.slice(0, -1)}ies`);
    }
  }
  if (word.length >= 4) {
    if (word.endsWith('ies')) {
      forms.push(`${word.slice(0, -3)}y`);
    }
    if (word.endsWith('es')) {
      forms.push(word.slice(0, -2));
    }
    if (word.endsWith('s')) {
      forms.push(word.slice(0, -1));
    }
  }
  return forms;
}

export type Folder = (word: string) => ReadonlySet<string>;

// The vocabulary words a query word can stand for: itself and its singular or plural forms, when they exist.
export function createFolder(vocabulary: ReadonlySet<string>): Folder {
  const memo = new Map<string, ReadonlySet<string>>();
  return (word) => {
    let forms = memo.get(word);
    if (forms === undefined) {
      forms = new Set(foldCandidates(word).filter((form) => vocabulary.has(form)));
      memo.set(word, forms);
    }
    return forms;
  };
}

// Code-unit order, the same on every platform and locale (never localeCompare).
export function compareCodeUnits(a: string, b: string): number {
  if (a < b) {
    return -1;
  }
  return a > b ? 1 : 0;
}

// Words as one comparable string, so `top-bar`, `topBar` and `TopBar` are the same hint.
export function wordKey(text: string): string {
  return words(text).join(' ');
}
