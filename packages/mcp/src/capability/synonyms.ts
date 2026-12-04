import type { MatchKind } from './types.js';

// The only knowledge the tool holds outside the artifact (#702 D6): a hand-written table of at most
// SYNONYM_LIMIT entries. A synonym hit is named in `why` and never exceeds `partial`. `targets` are alternative
// phrases: the entry matches when every word of one phrase is found in an identifier. `kinds` limits the entry
// to some match kinds. Every target is validated against the installed artifact by
// tests/capability-invariants.test.mjs, so a rename in the design system fails a test instead of the lookup.
export type Synonym = { term: string; targets: string[]; kinds?: MatchKind[] };

export const SYNONYM_LIMIT = 40;

export const SYNONYMS: readonly Synonym[] = [
  { term: 'modal', targets: ['dialog'] },
  { term: 'popup', targets: ['popover'] },
  { term: 'dropdown', targets: ['select', 'menu'] },
  { term: 'snackbar', targets: ['toast'] },
  { term: 'loader', targets: ['spinner'] },
  { term: 'accordion', targets: ['collapsible'] },
  { term: 'textbox', targets: ['input'] },
  { term: 'pager', targets: ['pagination'] },
  { term: 'navbar', targets: ['top bar'] },
  { term: 'error', targets: ['danger'], kinds: ['token'] }
];
