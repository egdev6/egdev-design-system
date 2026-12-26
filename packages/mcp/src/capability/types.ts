// Shared vocabulary of the find_capability tool (#702). Everything here is a plain type or a fixed limit: the
// capability modules import no `node:` module and touch no file, network or clock.
/** Same values as `surfaces` in `@egdev/system`; local so the capability modules import only their own files. */
export const surfaces = ['web', 'app'] as const;
export type Surface = (typeof surfaces)[number];

export type ExportKind = 'component' | 'part' | 'hook' | 'recipe-helper' | 'utility';
export type MatchKind = ExportKind | 'prop' | 'variant' | 'token' | 'composition' | 'catalog';
export type Confidence = 'exact' | 'strong' | 'partial' | 'weak';
export type Status = 'found' | 'composition' | 'not_exported' | 'candidates' | 'unverifiable' | 'not_found';
export type CheckResult =
  | 'found'
  | 'found_elsewhere'
  | 'family'
  | 'composition'
  | 'not_exported'
  | 'not_found'
  | 'unverifiable'
  | 'not_applicable';
export type CaveatCode =
  | 'UNMATCHED_TERMS'
  | 'NO_SEARCHABLE_TERMS'
  | 'SYNONYM_USED'
  | 'ENUM_VALUES_UNPUBLISHED'
  | 'UNKNOWN_REGISTER'
  | 'NON_COMPONENT_EXPORT'
  | 'DEPRECATED_MATCH';

export type Availability =
  | { state: 'available'; package: string }
  | { state: 'family'; exports: string[] }
  | { state: 'composition' | 'absorbed'; composes?: string[]; components?: string[] }
  | { state: 'retired'; replacement: string[]; recordUrl?: string }
  | { state: 'not_exported' };

export type Convention = { id: string; status: string; meaning?: string };

export type Match = {
  rank: number;
  kind: MatchKind;
  component?: string;
  prop?: string;
  variant?: { axis: string; value: string };
  token?: { name: string; group: string; value: string };
  level?: string;
  source?: string;
  excerpt?: string;
  valuesKnown?: boolean;
  convention?: Convention;
  deprecated?: boolean;
  registerValue?: string;
  registerValues?: string[];
  confidence: Confidence;
  coverage?: number;
  matchedTerms?: string[];
  why: string[];
  availability: Availability;
};
// A match before it is ranked: the fields are the same, the rank is assigned once the list is final.
export type MatchDraft = Omit<Match, 'rank'>;

export type Check = { hint: 'component' | 'prop' | 'variant'; value: string; result: CheckResult; detail?: string };
export type Caveat = { code: CaveatCode; message: string };
export type Searched = {
  exports: number;
  props: number;
  variantValues: number;
  catalogRows: number;
  recipes: number;
  tokens: number;
};

export type FindCapabilityArgs = {
  surface?: Surface | undefined;
  need?: string | undefined;
  component?: string | undefined;
  prop?: string | undefined;
  variant?: string | undefined;
  register?: string | undefined;
};

export type FindCapabilityResult = {
  designSystem: { name: string; schemaVersion: string; packages: { name: string; version: string }[] };
  query: {
    need: string | null;
    component: string | null;
    prop: string | null;
    variant: string | null;
    register: string | null;
    surface?: Surface;
    terms: string[];
    mode: 'discovery' | 'claim';
  };
  available: boolean;
  status: Status;
  matches: Match[];
  unmatchedTerms: string[];
  checks?: Check[];
  caveats: Caveat[];
  searched: Searched;
  omitted: number;
  guidance: string;
};

// The fixed output bounds of the tool (documented in the proposal, "Determinism and limits").
export const LIMITS = {
  terms: 12,
  matches: 8,
  strong: 5,
  partial: 3,
  weak: 3,
  tokens: 5,
  why: 3,
  whyLength: 160,
  excerpt: 120,
  familyExports: 5,
  otherComponents: 4
} as const;
