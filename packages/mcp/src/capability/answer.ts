import type { CapabilityIndex } from './build-index.js';
import { runClaim } from './claim.js';
import { finalizeMatch, legacyMatch, repositoryFileUrl } from './matches.js';
import { compareCodeUnits, wordKey, words } from './normalize.js';
import { createQuery, discover } from './search.js';
import {
  type Caveat,
  type FindCapabilityArgs,
  type FindCapabilityResult,
  LIMITS,
  type Match,
  type MatchDraft,
  type Status
} from './types.js';

const CATALOG_URL = repositoryFileUrl('docs/CATALOGO.md');

// Explain a known retirement or absorption; older artifacts without a published status keep the catalog link.
function guidanceFor(
  index: CapabilityIndex,
  status: Status,
  mode: 'discovery' | 'claim',
  first: Match | undefined
): string {
  const availability = first?.availability;
  if ((status === 'not_exported' || status === 'candidates') && availability?.state === 'retired') {
    const replacement = availability.replacement.length ? ` Use ${availability.replacement.join(', ')}.` : '';
    const record =
      availability.recordUrl === undefined
        ? `Check the catalog (${CATALOG_URL}).`
        : `See the retirement record (${availability.recordUrl}; \`main\` can be newer than the installed release).`;
    return `${first?.component ?? 'This catalog entry'} is retired.${replacement} ${record}`;
  }
  switch (status) {
    case 'found':
      return 'Matches found in the installed artifact. Confirm with get_component before using one: a match shows that a name exists, not that it meets your need.';
    case 'composition':
      return 'The catalog documents this as a composition of existing components, not a standalone export. Compose them (see availability.composes or availability.components on the match, and the composition guide in get_design_system_md); no consumer request is needed.';
    case 'not_exported':
      if (
        availability?.state === 'absorbed' &&
        first?.component !== undefined &&
        index.catalogRowsByKey.get(wordKey(first.component))?.status === 'absorbed'
      ) {
        const owners = availability.composes?.join('; ') || 'another component';
        return `${first.component} was absorbed into ${owners}. Inspect the receiving component before requesting a replacement.`;
      }
      return `The catalog lists this but @egdev/ui ${index.uiVersion ?? '(installed version)'} does not export it: it may be retired, absorbed into another component or not built yet, and the artifact does not say which. Check its row in the catalog (${CATALOG_URL}; \`main\` can be newer than the installed release) before deciding. Follow any replacement it names, and request only if nothing listed covers the need.`;
    case 'candidates':
      return 'Only partial matches. Inspect the closest with get_component; if none covers the need, follow the CATALOGACION order (reuse, variant, compose, extract, new) before requesting.';
    case 'unverifiable':
      return 'The artifact does not publish enough data to confirm or refute this claim (see checks). Inspect the component source or docs, or ask the design-system maintainers; assume nothing.';
    default:
      return mode === 'claim'
        ? 'The claim does not hold in the installed artifact (see checks); partial matches show where the missing piece exists elsewhere. If the need is real and no alternative covers it, consider a consumer request (draft_consumer_request) that describes the outcome, not a solution.'
        : 'Nothing in the installed artifact matched. This does not prove the need cannot be met by composing existing parts: check the composition guide in get_design_system_md, then consider a consumer request (draft_consumer_request) that describes the outcome, not a solution.';
  }
}

// Discovery status follows the rank-1 match. `found` needs an exact or strong match that is exported (or a family
// with exports); catalog rows alone, synonym hits, descriptions, hooks, helpers and utilities never produce it.
function discoveryStatus(first: MatchDraft | undefined): Status {
  if (first === undefined) {
    return 'not_found';
  }
  if (first.confidence === 'partial' || first.confidence === 'weak') {
    return 'candidates';
  }
  switch (first.availability.state) {
    case 'available':
    case 'family':
      return 'found';
    case 'composition':
      return 'composition';
    default:
      return 'not_exported';
  }
}

const draftKey = (draft: MatchDraft): string =>
  [
    draft.kind,
    draft.component ?? '',
    draft.prop ?? '',
    draft.variant ? `${draft.variant.axis}=${draft.variant.value}` : '',
    draft.token?.name ?? ''
  ].join('\u0000');

// `register` changes no ranking: it only adds the value a matching token scope overrides and the values of a
// `register` anatomy axis.
function withRegister(index: CapabilityIndex, draft: MatchDraft, register: string | undefined): MatchDraft {
  if (register === undefined) {
    return draft;
  }
  const decorated: MatchDraft = { ...draft };
  if (draft.token !== undefined) {
    const value = index.registers.scopes.get(wordKey(register))?.get(draft.token.name);
    if (value !== undefined) {
      decorated.registerValue = value;
    }
  }
  const owner = draft.component === undefined ? undefined : index.exportsByName.get(draft.component);
  if (owner !== undefined && owner.registerValues.length > 0) {
    decorated.registerValues = [...owner.registerValues];
  }
  return decorated;
}

function caveatsFor(
  index: CapabilityIndex,
  args: FindCapabilityArgs,
  terms: readonly string[],
  unmatched: readonly string[],
  synonyms: readonly { term: string; target: string }[],
  matches: readonly Match[],
  nonComponent: boolean
): Caveat[] {
  const caveats: Caveat[] = [];
  if (unmatched.length > 0) {
    caveats.push({
      code: 'UNMATCHED_TERMS',
      message:
        matches.length === 0
          ? `No name or value in the artifact matched: ${unmatched.join(', ')}.`
          : `No returned match covers: ${unmatched.join(', ')}.`
    });
  }
  const hints = [args.need, args.component, args.prop, args.variant].filter((hint) => hint !== undefined);
  if (hints.some((hint) => words(hint).length === 0) || (args.need !== undefined && terms.length === 0)) {
    caveats.push({
      code: 'NO_SEARCHABLE_TERMS',
      message: 'Nothing searchable was given: only stop words, punctuation or non-Latin text.'
    });
  }
  if (synonyms.length > 0) {
    const uses = synonyms.map((use) => `"${use.term}" was read as "${use.target}"`).join('; ');
    caveats.push({ code: 'SYNONYM_USED', message: `Synonym used: ${uses}.` });
  }
  if (unmatched.length > 0) {
    const owners = new Set<string>();
    for (const match of matches) {
      if (match.component !== undefined) {
        owners.add(match.component);
      }
      if (match.availability.state === 'family') {
        for (const name of match.availability.exports) {
          owners.add(name);
        }
      }
    }
    const unpublished = [...owners]
      .flatMap((name) => index.exportsByName.get(name)?.props ?? [])
      .filter((prop) => prop.type === 'enum' && prop.values === undefined)
      .map((prop) => `${prop.component}.${prop.name}`);
    const list = [...new Set(unpublished)].sort(compareCodeUnits).slice(0, 5);
    if (list.length > 0) {
      caveats.push({
        code: 'ENUM_VALUES_UNPUBLISHED',
        message: `The artifact does not publish the value list of: ${list.join(', ')}. A term that names one of those values cannot be matched.`
      });
    }
  }
  if (args.register !== undefined && !index.registers.keys.has(wordKey(args.register))) {
    caveats.push({
      code: 'UNKNOWN_REGISTER',
      message: `Unknown register "${args.register}"; known registers: ${index.registers.names.join(', ')}.`
    });
  }
  const first = matches[0];
  const firstIsNonComponent =
    first !== undefined && (first.kind === 'hook' || first.kind === 'recipe-helper' || first.kind === 'utility');
  if (nonComponent || firstIsNonComponent) {
    caveats.push({
      code: 'NON_COMPONENT_EXPORT',
      message: `${first?.component ?? args.component ?? 'The match'} is a hook, helper or utility export, not a component: it is never reported as an available match.`
    });
  }
  const deprecated = matches.filter((match) => match.deprecated === true);
  if (deprecated.length > 0) {
    caveats.push({
      code: 'DEPRECATED_MATCH',
      message: `Deprecated: ${deprecated.map((match) => `${match.component ?? ''}.${match.prop ?? ''}`).join(', ')}.`
    });
  }
  return caveats;
}

export function answer(index: CapabilityIndex, args: FindCapabilityArgs): FindCapabilityResult {
  const mode =
    args.component !== undefined || args.prop !== undefined || args.variant !== undefined ? 'claim' : 'discovery';
  const query = args.need === undefined ? undefined : createQuery(index, args.need);
  const claim = mode === 'claim' ? runClaim(index, args) : undefined;
  const terms = query?.terms ?? [];
  const legacy =
    args.need === undefined ? undefined : legacyMatch(index, args.need, { coverage: 1, matchedTerms: terms });
  const discovery =
    legacy === undefined
      ? query === undefined
        ? undefined
        : discover(index, query)
      : { drafts: legacy.drafts, omitted: 0, synonyms: [] };

  // The claim's matches come first; a need given with them adds discovery matches after them.
  const seen = new Set<string>();
  const drafts: MatchDraft[] = [];
  let trimmed = 0;
  for (const draft of [...(claim?.drafts ?? []), ...(discovery?.drafts ?? [])]) {
    const key = draftKey(draft);
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    if (drafts.length < LIMITS.matches) {
      drafts.push(draft);
    } else {
      trimmed += 1;
    }
  }
  const matches = drafts.map((draft, position) =>
    finalizeMatch(withRegister(index, draft, args.register), position + 1)
  );

  const covered = new Set(discovery?.drafts.flatMap((draft) => draft.matchedTerms ?? []));
  const unmatchedTerms = terms.filter((term) => !covered.has(term));
  const status = claim === undefined ? discoveryStatus(drafts[0]) : claim.status;
  const caveats = caveatsFor(
    index,
    args,
    terms,
    unmatchedTerms,
    discovery?.synonyms ?? [],
    matches,
    claim?.nonComponent ?? false
  );
  return {
    designSystem: index.designSystem,
    query: {
      need: args.need ?? null,
      component: args.component ?? null,
      prop: args.prop ?? null,
      variant: args.variant ?? null,
      register: args.register ?? null,
      ...(args.surface === undefined ? {} : { surface: args.surface }),
      terms,
      mode
    },
    available: status === 'found',
    status,
    matches,
    unmatchedTerms,
    ...(claim === undefined ? {} : { checks: claim.checks }),
    caveats,
    searched: index.searched,
    omitted: (discovery?.omitted ?? 0) + trimmed,
    guidance: guidanceFor(index, status, mode, matches[0])
  };
}
