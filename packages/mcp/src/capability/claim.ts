import type { CapabilityIndex, ExportEntry, PropEntry } from './build-index.js';
import { catalogDraft, clip, exportDraft, legacyMatch, propDraft, recipeDraft, variantDraft } from './matches.js';
import { compareCodeUnits, wordKey, words } from './normalize.js';
import { type Check, type CheckResult, LIMITS, type MatchDraft, type Status } from './types.js';

// Claim mode: exact hints (`component`, `prop`, `variant`) are checked in order and each gets a `checks[]`
// entry. The claim's status is the conjunction of the checks, so "Button + variant + danger" fails although
// `Button` exists. Where the artifact cannot confirm or refute a hint the check says `unverifiable`, never
// `not_found`.
export type ClaimArgs = { component?: string | undefined; prop?: string | undefined; variant?: string | undefined };
export type ClaimOutcome = { checks: Check[]; drafts: MatchDraft[]; status: Status; nonComponent: boolean };

// The exports a prop or variant is looked up on: the component and its parts, or a family's exports. `own` names
// the entries that are the component itself, so a hit on a part can say `on DialogContent`.
type Scope = { entries: ExportEntry[]; own: ReadonlySet<string> };

const KIND_LABEL: Record<string, string> = { hook: 'a hook', 'recipe-helper': 'a recipe helper', utility: 'a utility' };
const NOT_A_COMPONENT: ReadonlySet<string> = new Set(['hook', 'recipe-helper', 'utility']);
const byName = (a: { name: string }, b: { name: string }): number => compareCodeUnits(a.name, b.name);

function listOf(names: readonly string[], limit: number): string {
  return names.length <= limit
    ? names.join(', ')
    : `${names.slice(0, limit).join(', ')}, … (${names.length - limit} more)`;
}

function withParts(index: CapabilityIndex, entries: readonly ExportEntry[]): ExportEntry[] {
  const scope = new Map<string, ExportEntry>();
  for (const entry of entries) {
    scope.set(entry.name, entry);
    for (const part of entry.parts) {
      const found = index.exportsByName.get(part);
      if (found !== undefined) {
        scope.set(found.name, found);
      }
    }
  }
  return [...scope.values()].sort(byName);
}

type ComponentCheck = { check: Check; drafts: MatchDraft[]; scope?: Scope; nonComponent: boolean };

function checkComponent(index: CapabilityIndex, hint: string): ComponentCheck {
  const legacy = legacyMatch(index, hint);
  if (legacy !== undefined) {
    return {
      check: {
        hint: 'component',
        value: hint,
        result: legacy.absorbed ? 'not_exported' : 'found_elsewhere',
        detail: `legacy name for ${legacy.successor}`
      },
      drafts: legacy.drafts,
      nonComponent: false
    };
  }
  const key = wordKey(hint);
  const entry = index.exportsByKey.get(key);
  if (entry !== undefined) {
    const nonComponent = NOT_A_COMPONENT.has(entry.kind);
    const check: Check = { hint: 'component', value: hint, result: 'found' };
    if (nonComponent) {
      check.detail = `${entry.name} is ${KIND_LABEL[entry.kind] ?? 'not a component'}, not a component`;
    }
    return {
      check,
      drafts: [
        exportDraft(entry, nonComponent ? 'partial' : 'exact', [`component hint equals export name "${entry.name}"`])
      ],
      scope: { entries: withParts(index, [entry]), own: new Set([entry.name]) },
      nonComponent
    };
  }
  const row = index.catalogRowsByKey.get(key);
  if (row !== undefined) {
    const why = [`component hint equals catalog row "${row.name}"`];
    const composes = row.composes.join('; ');
    let result: CheckResult = 'not_exported';
    let detail = 'listed in the catalog but not exported by @egdev/ui';
    let scope: Scope | undefined;
    if (row.class === 'family') {
      const family = row.exports.flatMap((name) => index.exportsByName.get(name) ?? []);
      result = 'family';
      detail = `exports: ${row.exports.join(', ')}`;
      scope = { entries: withParts(index, family), own: new Set() };
    } else if (row.class === 'composition') {
      result = 'composition';
      detail = composes === '' ? 'a documented composition of existing components' : `composes: ${composes}`;
    } else if (row.class === 'absorbed') {
      detail = composes === '' ? 'absorbed into another component' : `absorbed into: ${composes}`;
    } else if (row.class === 'retired') {
      detail = row.replacement.length ? `retired; use ${listOf(row.replacement, 5)}` : 'retired';
    }
    return {
      check: { hint: 'component', value: hint, result, detail },
      drafts: [catalogDraft(row, 'exact', why)],
      ...(scope === undefined ? {} : { scope }),
      nonComponent: false
    };
  }
  const recipe = index.recipesByKey.get(key);
  if (recipe !== undefined) {
    return {
      check: {
        hint: 'component',
        value: hint,
        result: 'composition',
        detail: `components: ${recipe.components.join(', ')}`
      },
      drafts: [recipeDraft(recipe, 'exact', [`component hint equals composition recipe "${recipe.id}"`])],
      nonComponent: false
    };
  }
  return { check: { hint: 'component', value: hint, result: 'not_found' }, drafts: [], nonComponent: false };
}

type PropCheck = { check: Check; rows: PropEntry[]; elsewhere: boolean; drafts: MatchDraft[] };

function checkPropAlias(entries: readonly PropEntry[], hint: string, key: string): PropCheck | undefined {
  if (key === '') {
    return undefined;
  }
  const matches = entries.filter((entry) => entry.aliases.some((alias) => wordKey(alias) === key));
  if (matches.length === 0) {
    return undefined;
  }
  const names = matches.map((row) => `${row.component}.${row.name}`);
  return {
    check: { hint: 'prop', value: hint, result: 'found_elsewhere', detail: `naming alias for ${listOf(names, 6)}` },
    rows: [],
    elsewhere: true,
    drafts: matches
      .slice(0, LIMITS.otherComponents)
      .map((row, i) => propDraft(row, 'partial', [clip(`prop hint matches a naming alias for ${names[i]}`)]))
  };
}

function checkProp(index: CapabilityIndex, hint: string, component: ComponentCheck | undefined): PropCheck {
  const key = wordKey(hint);
  const matching = (entries: readonly PropEntry[]) => entries.filter((entry) => wordKey(entry.name) === key);
  if (component === undefined) {
    const rows = matching(index.props);
    if (rows.length === 0) {
      return (
        checkPropAlias(index.props, hint, key) ?? {
          check: { hint: 'prop', value: hint, result: 'not_found' },
          rows,
          elsewhere: true,
          drafts: []
        }
      );
    }
    const owners = [...new Set(rows.map((row) => row.component))];
    return {
      check: { hint: 'prop', value: hint, result: 'found_elsewhere', detail: `on ${listOf(owners, 6)}` },
      rows,
      elsewhere: true,
      drafts: rows
        .slice(0, LIMITS.otherComponents)
        .map((row) => propDraft(row, 'partial', [`prop hint equals prop "${row.name}" of "${row.component}"`]))
    };
  }
  const scope = component.scope;
  if (scope === undefined) {
    const detail = 'no exported component to look on';
    return {
      check: { hint: 'prop', value: hint, result: 'unverifiable', detail },
      rows: [],
      elsewhere: false,
      drafts: []
    };
  }
  const scopedProps = scope.entries.flatMap((entry) => entry.props);
  const found = matching(scopedProps);
  if (found.length === 0) {
    const alias = checkPropAlias(scopedProps, hint, key);
    if (alias !== undefined) {
      return alias;
    }
    const known = [...new Set(scope.entries.flatMap((entry) => entry.props.map((row) => row.name)))].sort(
      compareCodeUnits
    );
    const detail =
      known.length === 0 ? 'no props are published for this component' : `known props: ${listOf(known, 12)}`;
    return {
      check: { hint: 'prop', value: hint, result: 'not_found', detail },
      rows: [],
      elsewhere: false,
      drafts: []
    };
  }
  const own = found.filter((row) => scope.own.has(row.component));
  const rows = own.length > 0 ? own : found;
  const owner = [...scope.own][0];
  const check: Check = { hint: 'prop', value: hint, result: 'found' };
  if (own.length === 0) {
    check.detail = `on ${[...new Set(rows.map((row) => row.component))].join(', ')}`;
  }
  return {
    check,
    rows,
    elsewhere: false,
    drafts: rows.slice(0, LIMITS.otherComponents).map((row) => {
      const part = owner !== undefined && row.component !== owner ? ` (part of "${owner}")` : '';
      return propDraft(row, 'exact', [`prop hint equals prop "${row.name}" of "${row.component}"${part}`]);
    })
  };
}

type VariantCheck = { check: Check; drafts: MatchDraft[] };

// The word normalizer drops punctuation; do not let an invented signed number match an unsigned enum value.
function variantKey(value: string): string {
  const text = value.trim();
  return /^[-+]?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(text) ? `#${text}` : wordKey(text);
}

function hasNamedUnionMember(type: string): boolean {
  const members = type.split(' | ');
  return members.length > 1 && members.some((member) => /^[A-Z][\w$]*(?:\.[A-Z][\w$]*)*$/.test(member));
}

const valueWhy = (component: string, axis: string, value: string): string =>
  `value "${value}" exists on axis "${axis}" of "${component}"`;

function axisDraft(index: CapabilityIndex, component: string, axis: string, value: string, exact: boolean) {
  const owner = index.exportsByName.get(component);
  return variantDraft(
    { component, package: owner?.package ?? '', axis, value, words: words(value) },
    exact ? 'exact' : 'partial',
    [valueWhy(component, axis, value)]
  );
}

// The same value on other components, as partial matches: where the missing piece exists elsewhere.
function elsewhereDrafts(index: CapabilityIndex, key: string, excluded: ReadonlySet<string>): MatchDraft[] {
  const drafts: MatchDraft[] = [];
  const seen = new Set<string>();
  for (const entry of index.variants) {
    if (variantKey(entry.value) !== key || excluded.has(entry.component) || seen.has(entry.component)) {
      continue;
    }
    seen.add(entry.component);
    drafts.push(axisDraft(index, entry.component, entry.axis, entry.value, false));
    if (drafts.length === LIMITS.otherComponents) {
      break;
    }
  }
  return drafts;
}

function unpublishedList(rows: readonly PropEntry[]): string {
  const names = rows
    .filter((row) => row.type === 'enum' && row.values === undefined)
    .map((row) => `${row.component}.${row.name}`);
  return listOf([...new Set(names)], 3);
}

function checkVariant(
  index: CapabilityIndex,
  hint: string,
  component: ComponentCheck | undefined,
  prop: PropCheck | undefined
): VariantCheck {
  const key = variantKey(hint);
  const base = { hint: 'variant' as const, value: hint };
  if (prop !== undefined) {
    if (prop.rows.length === 0) {
      return {
        check: { ...base, result: 'unverifiable', detail: 'the prop was not found, so its values cannot be checked' },
        drafts: []
      };
    }
    const holders = prop.rows.filter((row) => row.values?.some((value) => variantKey(value) === key));
    if (holders.length > 0) {
      const drafts = holders.slice(0, LIMITS.otherComponents).flatMap((row) => {
        const axisValue = index.exportsByName
          .get(row.component)
          ?.axes.get(row.name)
          ?.find((v) => variantKey(v) === key);
        return axisValue === undefined ? [] : [axisDraft(index, row.component, row.name, axisValue, !prop.elsewhere)];
      });
      if (prop.elsewhere) {
        return {
          check: {
            ...base,
            result: 'found_elsewhere',
            detail: `on ${listOf([...new Set(holders.map((row) => row.component))], 6)}`
          },
          drafts
        };
      }
      const own = holders.every((row) => component?.scope?.own.has(row.component));
      const detail = own ? undefined : `on ${[...new Set(holders.map((row) => row.component))].join(', ')}`;
      return { check: { ...base, result: 'found', ...(detail === undefined ? {} : { detail }) }, drafts };
    }
    if (prop.rows.some((row) => row.type === 'enum' && row.values === undefined)) {
      const detail = `${unpublishedList(prop.rows)} is an enum whose values are not published in the artifact`;
      return { check: { ...base, result: 'unverifiable', detail }, drafts: [] };
    }
    const opaque = prop.rows.find((row) => row.values === undefined && hasNamedUnionMember(row.type));
    if (opaque !== undefined) {
      const detail = `${opaque.name} is of type ${opaque.type}; the artifact does not publish the named union's values`;
      return { check: { ...base, result: 'unverifiable', detail }, drafts: [] };
    }
    const published = [...new Set(prop.rows.flatMap((row) => row.values ?? []))];
    if (published.length === 0) {
      const row = prop.rows[0];
      const detail = `${row?.name ?? 'the prop'} is of type ${row?.type ?? 'unknown'}; it has no variant values`;
      return { check: { ...base, result: 'not_applicable', detail }, drafts: [] };
    }
    const excluded = new Set(prop.rows.map((row) => row.component));
    return {
      check: { ...base, result: 'not_found', detail: `known values: ${listOf(published, 20)}` },
      drafts: elsewhereDrafts(index, key, excluded)
    };
  }
  if (component !== undefined) {
    const scope = component.scope;
    if (scope === undefined) {
      return { check: { ...base, result: 'unverifiable', detail: 'no exported component to look on' }, drafts: [] };
    }
    const names = new Set(scope.entries.map((entry) => entry.name));
    const holders = index.variants.filter((entry) => names.has(entry.component) && variantKey(entry.value) === key);
    const first = holders[0];
    if (first !== undefined) {
      return {
        check: { ...base, result: 'found', detail: `axis "${first.axis}" of ${first.component}` },
        drafts: holders
          .slice(0, LIMITS.otherComponents)
          .map((entry) => axisDraft(index, entry.component, entry.axis, entry.value, true))
      };
    }
    const rows = scope.entries.flatMap((entry) => entry.props);
    if (rows.some((row) => row.type === 'enum' && row.values === undefined)) {
      const detail = `${unpublishedList(rows)} is an enum whose values are not published in the artifact`;
      return { check: { ...base, result: 'unverifiable', detail }, drafts: [] };
    }
    const published = [
      ...new Set(index.variants.filter((entry) => names.has(entry.component)).map((entry) => entry.value))
    ];
    const detail =
      published.length === 0
        ? 'no variant values are published for this component'
        : `known values: ${listOf(published, 20)}`;
    return { check: { ...base, result: 'not_found', detail }, drafts: elsewhereDrafts(index, key, names) };
  }
  const holders = index.variants.filter((entry) => variantKey(entry.value) === key);
  const first = holders[0];
  if (first === undefined) {
    return { check: { ...base, result: 'not_found' }, drafts: [] };
  }
  const owners = [...new Set(holders.map((entry) => `${entry.component} (${entry.axis})`))];
  return {
    check: { ...base, result: 'found_elsewhere', detail: `on ${listOf(owners, 6)}` },
    drafts: elsewhereDrafts(index, key, new Set())
  };
}

function statusOf(checks: readonly Check[], nonComponent: boolean): Status {
  const results = new Set(checks.map((check) => check.result));
  if (results.has('not_found')) {
    return 'not_found';
  }
  if (results.has('not_exported')) {
    return 'not_exported';
  }
  if (results.has('composition')) {
    return 'composition';
  }
  if (results.has('unverifiable')) {
    return 'unverifiable';
  }
  return results.has('found_elsewhere') || nonComponent ? 'candidates' : 'found';
}

export function runClaim(index: CapabilityIndex, args: ClaimArgs): ClaimOutcome {
  const checks: Check[] = [];
  const drafts: MatchDraft[] = [];
  const component = args.component === undefined ? undefined : checkComponent(index, args.component);
  if (component !== undefined) {
    checks.push(component.check);
    drafts.push(...component.drafts);
  }
  const prop = args.prop === undefined ? undefined : checkProp(index, args.prop, component);
  if (prop !== undefined) {
    checks.push(prop.check);
    drafts.push(...prop.drafts);
  }
  if (args.variant !== undefined) {
    const variant = checkVariant(index, args.variant, component, prop);
    checks.push(variant.check);
    drafts.push(...variant.drafts);
  }
  const nonComponent = component?.nonComponent ?? false;
  return { checks, drafts, status: statusOf(checks, nonComponent), nonComponent };
}
