// @vitest-environment node
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { build } from 'vite';
import { beforeAll, describe, expect, it } from 'vitest';
import { buttonVariants } from '../atoms/button/types';
import { gaugeCircleVariants } from '../atoms/gauge/types';
import { selectContentVariants } from '../atoms/select/types';
import { tooltipVariants } from '../atoms/tooltip/types';
import * as publicAPI from '../index';
import {
  breadcrumbCurrentVariants,
  breadcrumbLinkVariants,
  breadcrumbListVariants,
  breadcrumbSeparatorVariants,
  breadcrumbStepVariants,
  breadcrumbVariants
} from '../molecules/breadcrumb/types';
import { carouselSlideVariants, carouselTrackVariants } from '../molecules/carousel/types';
import {
  detailHeaderLinkItemVariants,
  detailHeaderLinksVariants,
  detailHeaderMetaEntryVariants,
  detailHeaderMetaVariants,
  detailHeaderTagLabelVariants,
  detailHeaderTagsVariants,
  detailHeaderTermVariants,
  detailHeaderValueVariants,
  detailHeaderVariants
} from '../molecules/detail-header/types';
import {
  dialogCloseVariants,
  dialogHeaderActionsVariants,
  dialogOverlayVariants,
  dialogScrimVariants,
  dialogSheetBodyMinimumVariants,
  dialogSheetClampTitleVariants,
  dialogSheetFullVariants,
  dialogSheetOverflowVariants
} from '../molecules/dialog/types';
import {
  emptyStateActionsVariants,
  emptyStateDescriptionVariants,
  emptyStateIconVariants,
  emptyStateTitleVariants,
  emptyStateVariants
} from '../molecules/empty-state/types';
import {
  navListCompactDotVariants,
  navListCompactRowVariants,
  navListDividerVariants,
  navListListVariants
} from '../molecules/nav-list/types';
import {
  paginationEllipsisVariants,
  paginationIconVariants,
  paginationItemVariants,
  paginationLinkVariants,
  paginationListVariants,
  paginationPlaceholderVariants,
  paginationVariants
} from '../molecules/pagination/types';
import { closingHeadingVariants } from '../organisms/closing/types';
import { heroHeadingVariants } from '../organisms/hero/types';
import { sidebarFooterVariants, sidebarVariants } from '../organisms/sidebar/types';
import { gridItemVariants, gridVariants } from '../primitives/grid/types';
import { proseVariants } from '../primitives/prose/types';
import { surfaceVariants } from '../primitives/surface/types';
import { textBodyVariants, textVariants } from '../primitives/text/types';
import { heavyTestTimeoutMs } from '../test/timeouts';

let css: string;

// Limited, comment-free emitted CSS: nonempty double-quoted charset strings (no escapes or
// line breaks), and comma-separated dotted ASCII layer names starting with a letter/underscore.
// This checks statement syntax/position, not encoding labels, reserved names or charset ordering.
function isImportPreamble(prefix: string): boolean {
  let position = 0;
  const skipWhitespace = () => {
    while (position < prefix.length && /[ \t\r\n\f]/.test(prefix[position] ?? '')) {
      position++;
    }
  };

  // The cursor only advances; all character tests and keyword lookups have bounded length.
  while (true) {
    skipWhitespace();
    if (position === prefix.length) {
      return true;
    }
    const charset = prefix.startsWith('@charset', position);
    if (!charset && !prefix.startsWith('@layer', position)) {
      return false;
    }
    position += charset ? 8 : 6;
    const keywordEnd = position;
    skipWhitespace();
    if (position === keywordEnd) {
      return false;
    }

    if (charset) {
      if (prefix[position] !== '"') {
        return false;
      }
      position++;
      const stringStart = position;
      while (position < prefix.length && prefix[position] !== '"') {
        if (/[\\\r\n\f]/.test(prefix[position] ?? '')) {
          return false;
        }
        position++;
      }
      if (position === stringStart || position === prefix.length) {
        return false;
      }
      position++;
    } else {
      while (true) {
        if (!/[A-Za-z_]/.test(prefix[position] ?? '')) {
          return false;
        }
        position++;
        while (position < prefix.length && /[A-Za-z0-9_-]/.test(prefix[position] ?? '')) {
          position++;
        }
        if (prefix[position] === '.') {
          position++;
          continue;
        }
        skipWhitespace();
        if (prefix[position] !== ',') {
          break;
        }
        position++;
        skipWhitespace();
      }
    }
    skipWhitespace();
    if (prefix[position] !== ';') {
      return false;
    }
    position++;
  }
}

describe('font import preamble validation', () => {
  it.each([
    '',
    ' \t\r\n\f',
    '@charset "UTF-8";',
    '@charset "semi;colon";',
    '@layer reset;',
    '@layer _reset-2, theme.components;',
    '@layer reset, theme.components, utilities;',
    ' \n@charset "UTF-8";\n@layer reset; @layer theme.components;\n'
  ])('accepts the supported preamble %j', (prefix) => {
    expect(isImportPreamble(prefix)).toBe(true);
  });

  it.each([
    'body { color: red; }',
    '@layer reset {}',
    '@media print {}',
    '@import "other.css";',
    '@charset "UTF-8"',
    '@layer reset',
    '@charset;',
    '@layer;',
    '@charset   ;',
    '@layer \t ;',
    '@charset "";',
    '@charset UTF-8;',
    '@charset "UTF-8;',
    '@charset "UTF-8" extra;',
    '@charset "UTF\n8";',
    '@charset "UTF\\8";',
    "@charset 'UTF-8';",
    '@layered reset;',
    '@charsetx "UTF-8";',
    '@layer reset,;',
    '@layer reset..theme;',
    '@layer reset.;',
    '@layer reset .theme;',
    '@layer 2reset;',
    '@layer reset theme;',
    '@layer "reset";',
    '@layer reset};',
    '@layer reset; body {}'
  ])('rejects the malformed or disallowed preamble %j', (prefix) => {
    expect(isImportPreamble(prefix)).toBe(false);
  });

  it('handles long whitespace and missing delimiters without backtracking', () => {
    const whitespace = ' '.repeat(100_000);
    expect(isImportPreamble(whitespace)).toBe(true);
    expect(isImportPreamble(`@layer ${whitespace};`)).toBe(false);
    expect(isImportPreamble(`@charset ${whitespace}`)).toBe(false);
    expect(isImportPreamble(`@charset "${'a'.repeat(100_000)}`)).toBe(false);
    expect(isImportPreamble(`@layer ${'a'.repeat(100_000)}`)).toBe(false);
    expect(isImportPreamble('@layer reset;\n'.repeat(10_000))).toBe(true);
  });
});

// Match emitted static selectors, not class strings in source files or a full CSS snapshot.
function rule(selector: string, source: string = css) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // The installed optimizer may emit both a fallback and an @supports rule for one selector.
  const matches = [...source.matchAll(new RegExp(`(?:^|[{}])\\s*${escaped}\\s*\\{([^}]+)\\}`, 'g'))];
  expect(matches.length, `Missing compiled preview rule ${selector}`).toBeGreaterThan(0);
  return matches.map((match) => match[1]).join('\n');
}

// Declarations of every flat rule whose selector list holds this exact selector, wherever it sits in the list.
// Selector lists split at their top-level commas only: `:where(:dir(rtl), [dir="rtl"])` keeps its own. The lookbehind
// is zero-width, so adjacent rules never consume each other's delimiter.
function emitted(selector: string, source: string = css) {
  const declarations: string[] = [];
  for (const [, list = '', body = ''] of source.matchAll(/(?<=^|[{}])\s*([^{}]+?)\s*\{([^{}]*)\}/g)) {
    const selectors: string[] = [];
    let depth = 0;
    let start = 0;
    for (const [index, character] of [...list].entries()) {
      if (character === '(' || character === '[') {
        depth += 1;
      } else if (character === ')' || character === ']') {
        depth -= 1;
      } else if (character === ',' && depth === 0) {
        selectors.push(list.slice(start, index).trim());
        start = index + 1;
      }
    }
    selectors.push(list.slice(start).trim());
    if (selectors.includes(selector)) {
      declarations.push(body);
    }
  }
  expect(declarations.length, `Missing compiled preview rule ${selector}`).toBeGreaterThan(0);
  return declarations.join('\n');
}

// Inner text of every matching conditional block, by brace matching; the rules inside stay flat.
function conditionBlocks(opening: RegExp, source = css): string[] {
  const blocks = [...source.matchAll(opening)].map(({ 0: header, index }) => {
    const start = index + header.length;
    let depth = 1;
    let end = start;
    while (depth > 0 && end < source.length) {
      const char = source[end];
      if (char === '{') {
        depth += 1;
      } else if (char === '}') {
        depth -= 1;
      }
      end += 1;
    }
    return source.slice(start, end - 1);
  });
  expect(blocks.length, `Missing ${opening} block`).toBeGreaterThan(0);
  return blocks;
}

function mediaBlocks(query: string): string[] {
  const header = `@media ${query} {`.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return conditionBlocks(new RegExp(header, 'g'));
}

// #698 S1: glass applies by default inside the support gate; there is no preference wrapper.
const pulsoGlassSupport = '[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]';
const pulsoGlassPrefix = `${pulsoGlassSupport}:`;

function boundedGlassRules() {
  return conditionBlocks(
    /@supports\s*\(\(-webkit-backdrop-filter:\s*blur\(0px\)\) or \(backdrop-filter:\s*blur\(0px\)\)\)\s*\{/g
  )
    .join('\n')
    .replaceAll('data-eg-register="pulso"', 'data-eg-register=pulso')
    .replaceAll('data-eg-pulso-glass="bounded"', 'data-eg-pulso-glass=bounded');
}

// Specificity (classes, attributes and pseudo-classes) of one compound selector as the optimizer emits it.
function specificity(selector: string): number {
  const bare = selector.replace(/\\./g, '_');
  const attributes = bare.match(/\[[^\]]*\]/g)?.length ?? 0;
  const withoutAttributes = bare.replace(/\[[^\]]*\]/g, '');
  const pseudoClasses = withoutAttributes.match(/(?<!:):[a-z-]+/g)?.length ?? 0;
  const classes = withoutAttributes.match(/\.[A-Za-z_][\w-]*/g)?.length ?? 0;
  return attributes + pseudoClasses + classes;
}

// A class name as a CSS selector: every character outside [\w-] is backslash-escaped, as the installed utility does.
function classSelector(token: string): string {
  return `.${token.replace(/[^\w-]/g, (character) => `\\${character}`)}`;
}

// The utility tokens of a production recipe string, to prove a pinned class is one the component itself composes
// instead of one that an unrelated component happens to emit.
function recipeTokens(recipe: string): string[] {
  return recipe.split(/\s+/);
}

// Index of the first rule whose selector is exactly this one, or -1; the same delimiters as `rule()`.
function ruleIndex(source: string, selector: string): number {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(`(?:^|[{}])\\s*${escaped}\\s*\\{`).exec(source);
  return match ? source.indexOf(selector, match.index) : -1;
}

// The installed optimizer lowers the range query `(width<=N)` to its inclusive legacy form `(max-width: N)`; the
// exclusive `(width < N)` would lower to a value below N, so a Grid rule in any other block is a regression.
const inclusiveQuery = (threshold: 860 | 1080) => `(max-width: ${threshold}px)`;

const gridSpanSelectors = [
  ...Array.from({ length: 12 }, (_, index) => `.col-span-${index + 1}`),
  ...Array.from({ length: 4 }, (_, index) => `.row-span-${index + 1}`)
];

// Selectors of the two child resets one Grid collapse query emits (`… > *`), derived from the production recipe.
function gridResetSelectors(threshold: 860 | 1080): string[] {
  return gridVariants({ collapseBelow: threshold })
    .split(/\s+/)
    .filter((token) => token.includes('@media') && token.includes('[&>*]'))
    .map((token) => `${classSelector(token)} > *`);
}

// What would break the Grid collapse in a built stylesheet: a reset emitted before a span rule or with less specificity.
function gridCollapseCascadeProblems(source: string): string[] {
  const problems: string[] = [];
  const positions = gridSpanSelectors.map((selector) => ruleIndex(source, selector));
  for (const [index, position] of positions.entries()) {
    if (position < 0) {
      problems.push(`missing ${gridSpanSelectors[index]}`);
    }
  }
  const lastSpan = Math.max(...positions);
  for (const threshold of [860, 1080] as const) {
    const selectors = gridResetSelectors(threshold);
    if (selectors.length !== 2) {
      problems.push(`expected two child resets for ${threshold}, got ${selectors.length}`);
    }
    for (const selector of selectors) {
      const position = ruleIndex(source, selector);
      if (position < 0) {
        problems.push(`missing ${selector}`);
        continue;
      }
      if (position < lastSpan) {
        problems.push(`${selector} is emitted before a span rule`);
      }
      for (const span of gridSpanSelectors) {
        if (specificity(selector) < specificity(span)) {
          problems.push(`${selector} has a lower specificity than ${span}`);
        }
      }
    }
  }
  return problems;
}

describe('Storybook preview CSS', () => {
  it('emits the ProgressBar custom fill and its later system-color override (#724)', () => {
    const fill = classSelector('bg-[color:var(--eg-progress-fill)]');
    const systemPaint = classSelector('forced-colors:bg-[color:CanvasText]');
    const forced = mediaBlocks('(forced-colors: active)').join('\n');
    expect(rule(fill)).toMatch(/background-color:\s*var\(--eg-progress-fill\)\s*;/);
    expect(rule(systemPaint, forced)).toMatch(/background-color:\s*canvastext\s*;/i);
    expect(rule(classSelector('forced-colors:forced-color-adjust-none'), forced)).toMatch(
      /forced-color-adjust:\s*none/
    );
    expect(rule(classSelector('forced-colors:shadow-none'), forced)).toMatch(/--tw-shadow:\s*0 0 #0000/);
    expect(ruleIndex(css, systemPaint)).toBeGreaterThan(ruleIndex(css, fill));
  });

  it('LV-03 emits a bounded upper-edge intersection with in-flow VOD duration wrapping', () => {
    expect(rule(classSelector('@container'))).toMatch(/container-type:\s*inline-size/);
    const rows = classSelector('grid-rows-[auto_clamp(0px,calc(28.125cqi_-_var(--space-7)),var(--space-8))_auto]');
    expect(rule(rows)).toMatch(
      /grid-template-rows:\s*auto\s+clamp\(0px,\s*calc\(28\.125cqi\s*-\s*var\(--space-7\)\),\s*var\(--space-8\)\)\s+auto/
    );
    expect(rule('.row-start-2')).toMatch(/grid-row-start:\s*2/);
    expect(rule('.row-end-4')).toMatch(/grid-row-end:\s*4/);
    expect(rule('.row-start-1')).toMatch(/grid-row-start:\s*1/);
    expect(rule('.row-end-3')).toMatch(/grid-row-end:\s*3/);
    expect(rule('.justify-self-end')).toMatch(/justify-self:\s*(?:flex-)?end\b/);
    expect(rule('.me-2')).toMatch(/margin-inline-end:\s*var\(--space-2\)/);
    expect(rule('.whitespace-normal')).toMatch(/white-space:\s*normal/);
    expect(rule('.wrap-anywhere')).toMatch(/overflow-wrap:\s*anywhere/);
  });

  it('LV-04 emits opaque VOD treatment and token/system-color focus paint', () => {
    const forced = mediaBlocks('(forced-colors: active)').join('\n');
    expect(rule(classSelector('forced-colors:bg-[color:Canvas]'), forced)).toMatch(/background-color:\s*canvas/i);
    expect(rule(classSelector('forced-colors:text-[color:CanvasText]'), forced)).toMatch(/color:\s*canvastext/i);
    expect(
      rule(`${classSelector('forced-colors:focus-visible:outline-[color:Highlight]')}:focus-visible`, forced)
    ).toMatch(/outline-color:\s*highlight/i);
    expect(rule('.bg-surface-2')).toMatch(/background-color:\s*var\(--color-surface-2\b/);
    expect(rule('.pointer-events-none')).toMatch(/pointer-events:\s*none/);
    expect(rule(`${classSelector('focus-visible:shadow-focus')}:focus-visible`)).toMatch(
      /box-shadow:\s*[^;]*var\(--tw-shadow\)/
    );
  });

  const communityClasses = () => {
    const html = renderToStaticMarkup(createElement(publicAPI.CommunityCard, { title: 'Gentleman Programming' }));
    return [...html.matchAll(/\bclass="([^"]+)"/g)].flatMap(
      ([, classes]) => classes?.replaceAll('&gt;', '>').replaceAll('&amp;', '&').split(' ') ?? []
    );
  };

  it('emits the CommunityCard structural band with no independent paint in Pulso', () => {
    const classes = communityClasses();
    for (const [utility, declaration] of [
      ['border-0', /border-width:\s*0(?:px)?\s*;/],
      ['bg-transparent', /background-color:\s*#0000;/],
      ['bg-none', /background-image:\s*none/],
      ['shadow-none', /--tw-shadow:\s*0 0 #0000/],
      ['h-auto', /height:\s*auto/]
    ] as const) {
      expect(classes).toContain(pulsoScope + utility);
      expect(pulsoRule(utility)).toMatch(declaration);
    }
  });

  it('emits the CommunityCard single glass plane only with a bounded backdrop', () => {
    const scope = '[data-eg-pulso-glass=bounded]';
    const host = `:is(${scope}, ${scope} *)`;
    const glass = `${pulsoGlassPrefix}[:root[data-eg-register=pulso]_&:is(${scope},${scope}_*)]:`;
    const classes = communityClasses();
    const certified = boundedGlassRules();
    expect(classes).toContain(`${pulsoScope}bg-primitive-neutral-950`);
    expect(pulsoRule('bg-primitive-neutral-950')).toMatch(/background-color:\s*var\(--color-primitive-neutral-950[,)]/);
    for (const [utility, declaration] of [
      ['bg-bg-glass', /background-color:\s*var\(--color-bg-glass[,)]/],
      ['backdrop-blur-[var(--blur-glass)]', /blur\(var\(--blur-glass\)\)/],
      ['shadow-[var(--shadow-card)]', /--tw-shadow:\s*var\(--shadow-card\)/]
    ] as const) {
      expect(classes).toContain(glass + utility);
      expect(emitted(`:root[data-eg-register=pulso] ${classSelector(glass + utility)}${host}`, certified)).toMatch(
        declaration
      );
    }
    expect(classes.some((utility) => utility.includes('--shadow-pulso-glow'))).toBe(false);
  });

  it('emits the CommunityCard scoped title size and leading and the direct-copy measure', () => {
    const classes = communityClasses();
    for (const [utility, declaration] of [
      ['text-heading-section', /font-size:\s*var\(--text-heading-section[,)]/],
      ['leading-(--leading-pulso-community-title)', /line-height:\s*var\(--leading-pulso-community-title\)/]
    ] as const) {
      expect(classes).toContain(pulsoScope + utility);
      expect(pulsoRule(utility)).toMatch(declaration);
    }
    const copy = '[:root[data-eg-register=pulso]_&>p]:max-w-(--measure-pulso-community-copy)';
    expect(classes).toContain(copy);
    expect(
      emitted(
        `:root[data-eg-register=pulso] ${classSelector(copy)} > p`,
        css.replaceAll('data-eg-register="pulso"', 'data-eg-register=pulso')
      )
    ).toMatch(/max-width:\s*var\(--measure-pulso-community-copy\)/);
  });

  it('emits the public CommunityCard mark image containment and intrinsic sizing utilities', () => {
    const Image = publicAPI.CommunityCardMarkImage;
    expect(Image).toBeTypeOf('function');
    const html = renderToStaticMarkup(createElement(Image, { src: '/diagnostic.svg', alt: '', width: 96, height: 48 }));
    const classes = /<img[^>]+class="([^"]+)"/.exec(html)?.[1]?.split(' ');
    for (const [utility, declaration] of [
      ['w-auto', /width:\s*auto/],
      ['h-auto', /height:\s*auto/],
      ['min-w-0', /min-width:\s*(?:var\(--space-0\)|0)/],
      ['max-w-full', /max-width:\s*100%/],
      ['max-h-16', /max-height:\s*var\(--space-16\)/],
      ['shrink', /flex-shrink:\s*1/],
      ['object-contain', /object-fit:\s*contain/]
    ] as const) {
      expect(classes).toContain(utility);
      expect(rule(`.${utility}`)).toMatch(declaration);
    }
  });

  it('emits PhotoFrame bounded overlap and additive glow alongside the legacy rules (PF6-02/03)', () => {
    const overlap = classSelector('[margin-block-start:max(-12.5%,calc(-1*var(--space-12)))]');
    const glow = classSelector('after:[box-shadow:var(--shadow-pulso-glow,none)]');
    expect(rule(overlap)).toMatch(/margin-block-start:[^;]*--space-12/);
    const glowStart = css.indexOf(glow);
    expect(glowStart, `Missing compiled preview rule ${glow}`).toBeGreaterThanOrEqual(0);
    const glowRule = css.slice(glowStart, css.indexOf('}', glowStart));
    expect(glowRule).toMatch(/:after\s*\{[^}]*box-shadow:\s*var\(--shadow-pulso-glow,\s*none\)/);
    expect(rule('.wrap-anywhere')).toMatch(/overflow-wrap:\s*anywhere/);
    expect(css.indexOf('.eg-photo')).toBeLessThan(css.indexOf('@layer utilities {'));
  });

  it('emits marker-free sheet opt-in utilities from the production Dialog recipes', () => {
    expect(rule('.line-clamp-2')).toMatch(/-webkit-line-clamp:\s*2/);
    expect(rule('.wrap-anywhere')).toMatch(/overflow-wrap:\s*anywhere/);
    expect(rule('.basis-0')).toMatch(/flex-basis:/);
    expect(rule('.box-border')).toMatch(/box-sizing:\s*border-box/);
    expect(rule('.max-w-none')).toMatch(/max-width:\s*none/);
    for (const recipe of [
      dialogSheetClampTitleVariants(),
      dialogSheetFullVariants(),
      dialogSheetOverflowVariants(),
      dialogSheetBodyMinimumVariants(),
      dialogHeaderActionsVariants()
    ]) {
      expect(recipe).not.toMatch(/\beg-dialog/);
    }
  });

  it('compiles Text flood ink, AlertDialog paint and series colors without scanning stories', {
    timeout: heavyTestTimeoutMs
  }, async () => {
    const result = await build({
      configFile: false,
      envDir: false,
      plugins: [tailwindcss({ optimize: false })],
      logLevel: 'warn',
      build: {
        write: false,
        minify: false,
        cssMinify: false,
        rolldownOptions: {
          input: fileURLToPath(new URL('../styles/compiled.css', import.meta.url))
        }
      }
    });
    const assets = (Array.isArray(result) ? result : [result]).flatMap((output) =>
      'output' in output ? output.output : []
    );
    const stylesheet = assets.find((asset) => asset.type === 'asset' && asset.fileName.endsWith('.css'));
    if (stylesheet?.type !== 'asset') {
      throw new Error('The production UI CSS build must emit a stylesheet');
    }
    const production = String(stylesheet.source);
    expect(production).toMatch(/\.absolute\s*\{[^}]*position:\s*absolute/);
    expect(production).toMatch(/\.fixed\s*\{[^}]*position:\s*fixed/);
    expect(production).toMatch(/\.inset-0\s*\{[^}]*inset:\s*(?:var\(--space-0\)|0)/);
    expect(production).toContain(String.raw`.bg-bg-scrim\/72`);
    const pendingSelector = String.raw`.aria-disabled\:\[\&\:not\(\:disabled\)\]\:pointer-events-auto`;
    const pendingPosition = production.indexOf(pendingSelector);
    expect(pendingPosition).toBeGreaterThanOrEqual(0);
    expect(production.slice(pendingPosition, pendingPosition + 250)).toMatch(/pointer-events:\s*auto/);
    expect(dialogCloseVariants({ pending: true })).toBe('aria-disabled:[&:not(:disabled)]:pointer-events-auto');
    expect(dialogCloseVariants({ pending: false })).toBe('');
    expect(dialogOverlayVariants({ scope: 'container', flush: false }).split(' ')).toContain('absolute');
    expect(dialogOverlayVariants({ scope: 'viewport', flush: false }).split(' ')).toContain('fixed');
    expect(dialogScrimVariants()).not.toContain('eg-');
    expect(rule('.text-fg-on-flood', production)).toMatch(/color:\s*var\(--color-fg-on-flood[,)]/);
    expect(rule(String.raw`.before\:bg-fg-on-flood::before`, production)).toMatch(
      /background-color:\s*var\(--color-fg-on-flood[,)]/
    );
    expect(rule('.bg-bg-flood', production)).toMatch(/background-color:\s*var\(--color-bg-flood[,)]/);
    expect(rule(classSelector('bg-[color:var(--eg-progress-fill)]'), production)).toMatch(
      /background-color:\s*var\(--eg-progress-fill\)\s*;/
    );
    expect(rule(classSelector('[--eg-gauge-fill:var(--eg-gauge-ring-color)]'), production)).toMatch(
      /--eg-gauge-fill:\s*var\(--eg-gauge-ring-color\)\s*;/
    );
    expect(rule('.bg-none', production)).toMatch(/background-image:\s*none/);
  });

  it('emits the TipCard overlap track, opaque fallback and scoped Pulso scrim (TC-02/03, TC3-01/02)', () => {
    expect(rule(classSelector('grid-rows-[auto_var(--space-16)_auto]'))).toMatch(
      /grid-template-rows:\s*auto var\(--space-16\) auto/
    );
    expect(rule('.bg-surface-0')).toMatch(/background-color:\s*var\(--color-surface-0[,)]/);
    expect(rule('.bg-none')).toMatch(/background-image:\s*none/);
    const forced = mediaBlocks('(forced-colors: active)').join('\n');
    expect(rule(classSelector('forced-colors:bg-[color:Canvas]'), forced)).toMatch(/background-color:\s*canvas/i);
    expect(rule(classSelector('forced-colors:text-[color:CanvasText]'), forced)).toMatch(/color:\s*canvastext/i);

    const root = ':root[data-eg-register=pulso]';
    const scope = `[${root}_&]:`;
    const normalize = (source: string) => source.replaceAll('data-eg-register="pulso"', 'data-eg-register=pulso');
    const pulsoRule = (utility: string, prefix = '', source = css, suffix = '') =>
      emitted(`${root} ${classSelector(prefix + scope + utility)}${suffix}`, normalize(source));
    expect(pulsoRule('bg-primitive-neutral-950')).toMatch(/background-color:\s*var\(--color-primitive-neutral-950[,)]/);
    expect(pulsoRule('border-alpha-red-22')).toMatch(/border-color:\s*var\(--color-alpha-red-22[,)]/);
    expect(pulsoRule('shadow-[var(--shadow-pulso-tip-poster)]')).toMatch(
      /--tw-shadow:\s*var\(--shadow-pulso-tip-poster\)/
    );
    expect(pulsoRule('bg-[color:var(--eg-tip-caption-scrim,var(--color-primitive-neutral-950))]')).toMatch(
      /background-color:\s*var\(--eg-tip-caption-scrim,\s*var\(--color-primitive-neutral-950\)\)/
    );
    expect(pulsoRule('bg-[color:Canvas]', 'forced-colors:', forced)).toMatch(/background-color:\s*Canvas/i);
    const supportsMix = '[@supports_(color:color-mix(in_srgb,currentColor,transparent))]';
    const scrimGate = `${supportsMix}:`;
    const scrim = conditionBlocks(
      /@supports\s*\(color:\s*color-mix\(in srgb,\s*currentcolor,\s*transparent\)\)\s*\{/gi
    ).join('\n');
    expect(
      pulsoRule(
        '[--eg-tip-caption-scrim:color-mix(in_srgb,var(--color-primitive-black)_85%,transparent)]',
        scrimGate,
        scrim
      )
    ).toMatch(/--eg-tip-caption-scrim:\s*color-mix\(in srgb,\s*var\(--color-primitive-black\) 85%,\s*transparent\)/);
    // The preview optimizer serializes the pseudo-element as :before.
    expect(
      pulsoRule(
        'before:bg-[image:linear-gradient(transparent,var(--eg-tip-caption-scrim)_55%)]',
        scrimGate,
        scrim,
        ':before'
      )
    ).toMatch(/background-image:\s*linear-gradient\(transparent,\s*var\(--eg-tip-caption-scrim\) 55%\)/);
  });

  it('compiles compact Heading metrics and display family from existing tokens', () => {
    const compact = rule('.text-heading-small');
    for (const [property, token] of [
      ['font-size', '--text-heading-small'],
      ['line-height', '--text-heading-small--line-height'],
      ['font-weight', '--text-heading-small--font-weight'],
      ['letter-spacing', '--text-heading-small--letter-spacing']
    ]) {
      expect(compact).toMatch(new RegExp(`${property}:[^;]*var\\(${token}[,)]`));
    }
    expect(rule('.font-display')).toMatch(/font-family:\s*var\(--font-display[,)]/);
  });
  it('compiles Text body typography, semantic foregrounds and descendant emphasis', () => {
    for (const size of ['body-default', 'body-large', 'body-muted']) {
      expect(rule(`.text-${size}`)).toMatch(new RegExp(`font-size:\\s*var\\(--text-${size}[,)]`));
    }
    for (const color of ['fg-default', 'fg-secondary', 'fg-muted', 'status-warning', 'status-danger', 'fg-on-flood']) {
      expect(rule(`.text-${color}`)).toMatch(new RegExp(`color:\\s*var\\(--color-${color}[,)]`));
    }
    const selector = String.raw`.\[\&_strong\]\:\[font-weight\:var\(--text-heading-small--font-weight\)\]`;
    const index = css.indexOf(selector);
    expect(index).toBeGreaterThanOrEqual(0);
    expect(css.slice(index, index + 300)).toMatch(
      /strong[\s\S]*font-weight:\s*var\(--text-heading-small--font-weight\)/
    );
  });
  it('compiles Text truncation and eyebrow utilities from the static Text recipes', () => {
    expect(rule('.block')).toMatch(/display:\s*block/);
    expect(rule('.min-w-0')).toMatch(/min-width:\s*var\(--space-0[,)]/);
    const truncate = rule('.truncate');
    expect(truncate).toMatch(/overflow:\s*hidden/);
    expect(truncate).toMatch(/text-overflow:\s*ellipsis/);
    expect(truncate).toMatch(/white-space:\s*nowrap/);
    for (const [selector, declaration] of [
      [String.raw`.before\:inline-block`, /display:\s*inline-block/],
      [String.raw`.before\:me-2\.5`, /margin-inline-end:\s*calc\(var\(--space-1\)\s*\*\s*2\.5\)/]
    ] as const) {
      const index = css.indexOf(selector);
      expect(index, selector).toBeGreaterThanOrEqual(0);
      expect(css.slice(index, index + 500)).toMatch(declaration);
    }
    for (const name of ['block', 'min-w-0', 'truncate']) {
      expect(textVariants({ variant: 'eyebrow', truncate: true }).split(/\s+/)).toContain(name);
      expect(textBodyVariants({ variant: 'body', truncate: true }).split(/\s+/)).toContain(name);
    }
    for (const name of ['before:inline-block', 'before:me-2.5']) {
      expect(textVariants({ variant: 'eyebrow', truncate: true }).split(/\s+/)).toContain(name);
    }
  });

  it('compiles Collapsible retained presence, spacing and motion reset selectors', () => {
    expect(rule('.p-2')).toMatch(/padding:\s*var\(--space-2[,)]/);
    const transitionReset = css.indexOf(String.raw`.\[transition-property\:none\]`);
    expect(transitionReset).toBeGreaterThanOrEqual(0);
    expect(css.slice(transitionReset, transitionReset + 250)).toMatch(/transition-property:\s*none/);
    const closed = css.indexOf(String.raw`.data-\[state\=closed\]\:hidden`);
    expect(closed).toBeGreaterThanOrEqual(0);
    expect(css.slice(closed, closed + 200)).toMatch(/display:\s*none/);
    for (const selector of [
      String.raw`.data-\[state\=closed\]\:hidden`,
      String.raw`.\[\&\:not\(\[aria-disabled\=true\]\)\:active\]\:translate-none`,
      String.raw`.\[\&\:not\(\[aria-disabled\=true\]\)\:active\]\:scale-100`,
      String.raw`.group-data-\[state\=open\]\/collapsible\:rotate-0`,
      String.raw`.\[\&\>\:first-child\]\:grow`,
      String.raw`.\[\&\>\:first-child\]\:basis-14`,
      String.raw`.\[\&\>\:first-child\]\:min-w-14`
    ]) {
      expect(css.includes(selector), selector).toBe(true);
    }
  });
  it.each([
    ['sm', 7, 4, '2.5', 3],
    ['md', 9, 5, '3.5', 4],
    ['lg', 11, 6, '4.5', 5]
  ] as const)('compiles Switch %s geometry and signed travel (#432)', (_size, width, height, knob, travel) => {
    const space = (step: number | string) => {
      const escaped = String(step).replace('.', '\\.');
      return `(?:var\\(--space-${escaped}\\)|calc\\(var\\(--space-1\\)\\s*\\*\\s*${escaped}\\))`;
    };
    for (const [part, axis, step] of [
      [`w-${width}`, 'width', width],
      [`h-${height}`, 'height', height],
      [`size-${knob}`, 'width', knob],
      [`size-${knob}`, 'height', knob]
    ] as const) {
      expect(rule(classSelector(part))).toMatch(new RegExp(`${axis}:\\s*${space(step)}`));
    }
    expect(rule(classSelector('start-0.5'))).toMatch(/inset-inline-start:\s*calc\(var\(--space-1\)\s*\*\s*0?\.5\)/);
    const checked = '[data-state="checked"]';
    const positive = classSelector(`data-[state=checked]:translate-x-${travel}`);
    const negative = classSelector(`rtl:data-[state=checked]:-translate-x-${travel}`);
    expect(rule(`${positive}${checked}`)).toMatch(new RegExp(`--tw-translate-x:\\s*${space(travel)}`));
    const rtl = `${negative}:where(:dir(rtl), [dir="rtl"], [dir="rtl"] *)${checked}`;
    expect(rule(rtl)).toMatch(new RegExp(`--tw-translate-x:\\s*calc\\(var\\(--space-${travel}\\)\\s*\\*\\s*-1\\)`));
  });
  it('emits Button label wrapping utilities from the production scan', () => {
    expect(rule('.whitespace-normal')).toMatch(/white-space:\s*normal/);
    expect(rule('.wrap-anywhere')).toMatch(/overflow-wrap:\s*anywhere/);
    expect(rule('.text-center')).toMatch(/text-align:\s*center/);
    for (const utility of ['whitespace-normal', 'wrap-anywhere', 'text-center']) {
      expect(buttonVariants({ labelWrap: true }).split(/\s+/)).toContain(utility);
    }
  });
  it('emits PageHeader intrinsic geometry, token typography and constrained story layout', () => {
    expect(rule(String.raw`.basis-\[calc\(var\(--space-24\)\*3\)\]`)).toMatch(
      /flex-basis:\s*calc\(var\(--space-24\)\s*\*\s*3\)/
    );
    expect(rule(String.raw`.max-w-\[calc\(var\(--space-24\)\*3\)\]`)).toMatch(
      /max-width:\s*calc\(var\(--space-24\)\s*\*\s*3\)/
    );
    expect(rule('.gap-x-6')).toMatch(/column-gap:\s*var\(--space-6[,)]/);
    expect(rule('.gap-y-4')).toMatch(/row-gap:\s*var\(--space-4[,)]/);
    expect(rule('.text-heading-small')).toMatch(/font-size:\s*var\(--text-heading-small[,)]/);
    expect(rule('.text-label-eyebrow')).toMatch(/font-size:\s*var\(--text-label-eyebrow[,)]/);
    expect(rule('.text-body-default')).toMatch(/font-size:\s*var\(--text-body-default[,)]/);
    expect(rule('.text-fg-secondary')).toMatch(/color:\s*var\(--color-fg-secondary[,)]/);
    expect(rule('.gap-3')).toMatch(/gap:\s*var\(--space-3[,)]/);
    expect(rule('.items-start')).toMatch(/align-items:\s*flex-start/);
    expect(rule('.flex-none')).toMatch(/flex:\s*none/);
    expect(rule('.flex-1')).toMatch(/flex:\s*1/);
    expect(rule('.wrap-anywhere')).toMatch(/overflow-wrap:\s*anywhere/);
    expect(css).not.toMatch(/\.eg-page-header\s*[,{]/);
  });
  beforeAll(async () => {
    const result = await build({
      configFile: false,
      envDir: false,
      plugins: [tailwindcss()],
      logLevel: 'warn',
      build: {
        write: false,
        minify: false,
        cssMinify: false,
        rolldownOptions: {
          input: fileURLToPath(new URL('../../../../.storybook/preview.css', import.meta.url))
        }
      }
    });
    const assets = (Array.isArray(result) ? result : [result]).flatMap((output) =>
      'output' in output ? output.output : []
    );
    const stylesheet = assets.find((asset) => asset.type === 'asset' && asset.fileName.endsWith('.css'));
    if (stylesheet?.type !== 'asset') {
      throw new Error('The actual Storybook preview must emit a CSS asset');
    }
    css = String(stylesheet.source).replace(/\/\*[\s\S]*?\*\//g, '');
  });

  it('emits red-250 brand ink for the shared tags and the Pulso-only featured tag (#726, #727)', () => {
    const ink = /color:\s*var\(--color-primitive-red-250[,)]/;
    expect(rule('.text-primitive-red-250')).toMatch(ink);
    expect(pulsoRule('text-primitive-red-250')).toMatch(ink);
  });

  it('compiles the marked ArticleFeature cover spacing, flexible word clip and fixed mark', () => {
    expect(rule('.gap-2')).toMatch(/gap:\s*var\(--space-2[,)]/);
    expect(rule('.flex-1')).toMatch(/flex:\s*1\b/);
    expect(rule('.min-w-0')).toMatch(/min-width:\s*var\(--space-0[,)]/);
    expect(rule('.overflow-hidden')).toMatch(/overflow:\s*hidden/);
    expect(rule('.whitespace-nowrap')).toMatch(/white-space:\s*nowrap/);
    expect(rule('.shrink-0')).toMatch(/flex-shrink:\s*0\b/);
  });

  it.each([
    ['.w-75', /width:\s*calc\(var\(--space-1\)\s*\*\s*75\)/],
    [String.raw`.min-w-\[calc\(var\(--space-1\)\*7\.5\)\]`, /min-width:\s*calc\(var\(--space-1\)\s*\*\s*7\.5\)/],
    [String.raw`.py-\[calc\(var\(--space-1\)\*1\.5625\)\]`, /padding-block:\s*calc\(var\(--space-1\)\s*\*\s*1\.5625\)/],
    [String.raw`.mt-\[calc\(var\(--space-1\)\*5\.625\)\]`, /margin-top:\s*calc\(var\(--space-1\)\s*\*\s*5\.625\)/],
    [String.raw`.mb-\[calc\(var\(--space-1\)\*1\.875\)\]`, /margin-bottom:\s*calc\(var\(--space-1\)\s*\*\s*1\.875\)/],
    ['.gap-0', /gap:\s*var\(--space-0[,)]/],
    [String.raw`.px-\[calc\(var\(--space-1\)\*2\.5\)\]`, /padding-inline:\s*calc\(var\(--space-1\)\s*\*\s*2\.5\)/],
    [String.raw`.py-\[calc\(var\(--space-1\)\*2\.1875\)\]`, /padding-block:\s*calc\(var\(--space-1\)\s*\*\s*2\.1875\)/],
    [String.raw`.gap-\[calc\(var\(--space-1\)\*3\.125\)\]`, /gap:\s*calc\(var\(--space-1\)\s*\*\s*3\.125\)/],
    [
      String.raw`.border-s-\[length\:calc\(var\(--space-1\)\*0\.625\)\]`,
      /border-inline-start-width:\s*calc\(var\(--space-1\)\s*\*\s*0?\.625\)/
    ],
    ['.border-bg-flood', /border-color:\s*var\(--color-bg-flood[,)]/],
    ['.border-transparent', /border-color:\s*(?:transparent|#0000(?:0000)?)/],
    [String.raw`.size-\(--icon-size\)`, /width:\s*var\(--icon-size\)/]
  ])('emits NavList/Sidebar token geometry for %s', (selector, declaration) => {
    expect(rule(selector)).toMatch(declaration);
  });

  it('emits the Countdown footer spacing, wrapping and logical date alignment in the real preview', () => {
    expect(rule('.mt-3')).toMatch(/margin-top:\s*var\(--space-3[,)]/);
    expect(rule('.gap-x-3')).toMatch(/column-gap:\s*var\(--space-3[,)]/);
    expect(rule('.gap-y-2')).toMatch(/row-gap:\s*var\(--space-2[,)]/);
    expect(rule('.flex-wrap')).toMatch(/flex-wrap:\s*wrap/);
    expect(rule('.ms-auto')).toMatch(/margin-inline-start:\s*auto/);
    expect(rule('.text-end')).toMatch(/text-align:\s*end/);
    expect(rule('.wrap-anywhere')).toMatch(/overflow-wrap:\s*anywhere/);
  });

  it('emits the Sidebar width transition and NavList rail geometry', () => {
    // Every pinned utility is read from the production recipe that composes it, so a pin cannot pass on a class that
    // only an unrelated component emits.
    const railWidth = 'data-[state=collapsed]:w-[calc(var(--space-16)_+_var(--border-width)*2)]';
    for (const token of [
      railWidth,
      'transition-[width]',
      'duration-[var(--duration-base)]',
      'ease-[var(--ease-out)]',
      'motion-reduce:transition-none'
    ]) {
      expect(recipeTokens(sidebarVariants()), token).toContain(token);
    }
    const flat = css.replaceAll('data-state="collapsed"', 'data-state=collapsed');
    expect(rule(`${classSelector(railWidth)}[data-state=collapsed]`, flat)).toMatch(
      /width:\s*calc\(var\(--space-16\)\s*\+\s*var\(--border-width\)\s*\*\s*2\)/
    );
    expect(rule(classSelector('transition-[width]'))).toMatch(/transition-property:\s*width\s*;/);
    expect(rule(classSelector('duration-[var(--duration-base)]'))).toMatch(
      /transition-duration:\s*var\(--duration-base\)/
    );
    expect(emitted(classSelector('ease-[var(--ease-out)]'))).toMatch(/transition-timing-function:\s*var\(--ease-out\)/);
    expect(
      emitted(
        classSelector('motion-reduce:transition-none'),
        mediaBlocks('(prefers-reduced-motion: reduce)').join('\n')
      )
    ).toMatch(/transition-property:\s*none/);
    for (const [recipe, utility, declaration] of [
      [navListListVariants(), 'gap-1', /gap:\s*var\(--space-1[,)]/],
      [navListCompactDotVariants(), 'size-2', /width:\s*var\(--space-2[,)]/],
      [navListCompactDotVariants(), 'size-2', /height:\s*var\(--space-2[,)]/],
      [navListCompactDotVariants(), 'end-1', /inset-inline-end:\s*var\(--space-1[,)]/],
      [navListCompactDotVariants(), 'bottom-1', /bottom:\s*var\(--space-1[,)]/],
      [navListDividerVariants(), 'bg-clip-content', /background-clip:\s*content-box/],
      [navListDividerVariants(), 'bg-border-hairline', /background-color:\s*var\(--color-border-hairline[,)]/]
    ] as const) {
      expect(recipeTokens(recipe), utility).toContain(utility);
      expect(emitted(`.${utility}`), utility).toMatch(declaration);
    }
  });

  it('emits the compact NavList row heights, the divider blocks and the Sidebar footer column geometry', () => {
    for (const [recipe, utility, declaration] of [
      [
        navListCompactRowVariants(),
        'min-h-[calc(var(--space-1)*4.375_+_var(--text-nav-row)*var(--text-label-default--line-height))]',
        /min-height:\s*calc\(var\(--space-1\)\s*\*\s*4\.375\s*\+\s*var\(--text-nav-row\)\s*\*\s*var\(--text-label-default--line-height\)\)/
      ],
      [
        navListCompactRowVariants({ current: true }),
        'min-h-[calc(var(--space-1)*4.375_+_var(--text-nav-row)*var(--text-label-default--line-height)_+_var(--border-width)*2)]',
        /min-height:\s*calc\(var\(--space-1\)\s*\*\s*4\.375\s*\+\s*var\(--text-nav-row\)\s*\*\s*var\(--text-label-default--line-height\)\s*\+\s*var\(--border-width\)\s*\*\s*2\)/
      ],
      [
        navListDividerVariants(),
        'h-[calc(var(--text-nav-group)*var(--text-nav-group--line-height))]',
        /height:\s*calc\(var\(--text-nav-group\)\s*\*\s*var\(--text-nav-group--line-height\)\)/
      ],
      [
        navListDividerVariants(),
        'py-[calc((var(--text-nav-group)*var(--text-nav-group--line-height)_-_var(--border-width))_/_2)]',
        /padding-block:\s*calc\(\(var\(--text-nav-group\)\s*\*\s*var\(--text-nav-group--line-height\)\s*-\s*var\(--border-width\)\)\s*\/\s*2\)/
      ],
      [
        navListDividerVariants({ kind: 'collapsible-group' }),
        'h-[calc(var(--text-nav-group)*var(--text-nav-group--line-height)_+_var(--space-1)*3.125)]',
        /height:\s*calc\(var\(--text-nav-group\)\s*\*\s*var\(--text-nav-group--line-height\)\s*\+\s*var\(--space-1\)\s*\*\s*3\.125\)/
      ],
      [
        navListDividerVariants({ kind: 'collapsible-group' }),
        'py-[calc((var(--text-nav-group)*var(--text-nav-group--line-height)_+_var(--space-1)*3.125_-_var(--border-width))_/_2)]',
        /padding-block:\s*calc\(\(var\(--text-nav-group\)\s*\*\s*var\(--text-nav-group--line-height\)\s*\+\s*var\(--space-1\)\s*\*\s*3\.125\s*-\s*var\(--border-width\)\)\s*\/\s*2\)/
      ],
      [
        sidebarFooterVariants(),
        'px-[calc(var(--space-3)_-_var(--border-width))]',
        /padding-inline:\s*calc\(var\(--space-3\)\s*-\s*var\(--border-width\)\)/
      ]
    ] as const) {
      expect(recipeTokens(recipe), utility).toContain(utility);
      expect(emitted(classSelector(utility)), utility).toMatch(declaration);
    }
    const collapsedSidebar = String.raw`:is(:where(.group\/sidebar)[data-state="collapsed"] *)`;
    for (const [utility, declaration] of [
      ['group-data-[state=collapsed]/sidebar:flex-col', /flex-direction:\s*column/],
      ['group-data-[state=collapsed]/sidebar:items-start', /align-items:\s*flex-start/]
    ] as const) {
      expect(recipeTokens(sidebarFooterVariants()), utility).toContain(utility);
      expect(emitted(`${classSelector(utility)}${collapsedSidebar}`), utility).toMatch(declaration);
    }
  });

  it('emits the NavList typography, Surface and attribute-driven hover/current paint', () => {
    const surfacePadding = css.indexOf('.p-0 {');
    const rowPaddingX = css.indexOf(String.raw`.px-\[calc\(var\(--space-1\)\*2\.5\)\] {`);
    const rowPaddingY = css.indexOf(String.raw`.py-\[calc\(var\(--space-1\)\*2\.1875\)\] {`);
    expect(surfacePadding).toBeGreaterThanOrEqual(0);
    expect(rowPaddingX).toBeGreaterThan(surfacePadding);
    expect(rowPaddingY).toBeGreaterThan(surfacePadding);
    expect(rule('.text-nav-row')).toMatch(/font-size:\s*var\(--text-nav-row[,)]/);
    expect(rule('.text-nav-count')).toMatch(/font-size:\s*var\(--text-nav-count[,)]/);
    expect(rule('.font-mono')).toMatch(/font-family:\s*var\(--font-mono[,)]/);
    expect(rule(String.raw`.leading-\[var\(--text-nav-group--line-height\)\]`)).toContain(
      'var(--text-nav-group--line-height)'
    );
    expect(rule(String.raw`.font-\[var\(--text-label-default--font-weight\)\]`)).toContain(
      'var(--text-label-default--font-weight)'
    );
    const firstGroup = css.indexOf(String.raw`.group-\[\:nth-child\(1_of_\[data-nav-group\]\)\]\/nav-group\:mt-`);
    expect(firstGroup).toBeGreaterThanOrEqual(0);
    expect(css.slice(firstGroup, firstGroup + 500)).toMatch(/:nth-child\(1\s+of\s+\[data-nav-group\]\)/);
    expect(css.slice(firstGroup, firstGroup + 500)).toMatch(/margin-top:\s*calc\(var\(--space-1\)\s*\*\s*1\.25\)/);
    const group = rule('.text-nav-group');
    expect(group).toMatch(/font-size:\s*var\(--text-nav-group[,)]/);
    expect(group).toContain('var(--text-nav-group--line-height');
    expect(group).toContain('var(--text-nav-group--letter-spacing');
    expect(rule(String.raw`.leading-\[var\(--text-label-default--line-height\)\]`)).toContain(
      'var(--text-label-default--line-height)'
    );
    expect(rule(String.raw`.tracking-\[var\(--text-label-default--letter-spacing\)\]`)).toContain(
      'var(--text-label-default--letter-spacing)'
    );
    expect(rule(String.raw`.font-\[var\(--text-body-muted--font-weight\)\]`)).toContain(
      'var(--text-body-muted--font-weight)'
    );
    expect(rule(String.raw`.font-\[var\(--text-label-eyebrow--font-weight\)\]`)).toContain(
      'var(--text-label-eyebrow--font-weight)'
    );
    expect(rule(String.raw`.size-\(--icon-size\)`)).toMatch(/height:\s*var\(--icon-size\)/);
    expect(rule('.bg-surface-2')).toMatch(/background-color:\s*var\(--color-surface-2[,)]/);
    expect(rule(String.raw`.bg-\[image\:var\(--gradient-sheen\)\]`)).toContain('var(--gradient-sheen)');
    const edge = rule('.shadow-edge');
    expect(edge).toMatch(/--tw-shadow:\s*inset 0 1px 0/);
    expect(edge).not.toContain('--shadow-elev-');
    expect(rule('.border-0')).toMatch(/border-width:\s*0(?:px)?\s*;/);
    expect(css.indexOf(String.raw`.border-s-\[length\:calc\(var\(--space-1\)\*0\.625\)\] {`)).toBeGreaterThan(
      css.indexOf('.border-0 {')
    );
    const hover = css.indexOf(String.raw`.hover\:bg-surface-2`);
    expect(hover).toBeGreaterThanOrEqual(0);
    expect(css.slice(hover, hover + 300)).toMatch(/background-color:\s*var\(--color-surface-2[,)]/);
    for (const current of ['page', 'true']) {
      const row = classSelector(`aria-[current=${current}]:text-fg-default`);
      const marker = classSelector(`group-aria-[current=${current}]/nav-link:block`);
      expect(css).toContain(row);
      expect(css).toContain(marker);
      expect(css.slice(css.indexOf(row)).split('}')[0]).toMatch(/color:\s*var\(--color-fg-default\b/);
      expect(css.slice(css.indexOf(marker)).split('}')[0]).toMatch(/display:\s*block/);
    }
    expect(css).toContain(String.raw`.focus-visible\:outline-\[var\(--color-focus-ring-inverse\)\]`);
    expect(rule('.w-full')).toMatch(/width:\s*100%/);
    expect(rule('.text-start')).toMatch(/text-align:\s*start/);
    expect(rule(classSelector('font-[family-name:inherit]'))).toMatch(/font-family:\s*inherit/);
    expect(rule('.bg-transparent')).toMatch(/background-color:\s*(?:transparent|#0000)/);
  });

  it('emits TopBar v0.3 typography, bottom indicator, Surface backing and state overrides', () => {
    const text = rule('.text-body-large');
    expect(text).toContain('var(--text-body-large');
    expect(text).toContain('var(--text-body-large--line-height');
    expect(text).toContain('var(--text-body-large--font-weight');
    expect(text).toContain('var(--text-body-large--letter-spacing');
    expect(rule('.gap-8')).toMatch(/gap:\s*var\(--space-8[,)]/);
    expect(rule('.bg-surface-1')).toContain('var(--color-surface-1');
    expect(rule(String.raw`.bg-\[image\:var\(--gradient-sheen\)\]`)).toContain('var(--gradient-sheen)');
    for (const selector of [
      String.raw`.after\:-bottom-px`,
      String.raw`.after\:h-\[calc\(var\(--space-1\)\*0\.625\)\]`,
      String.raw`.after\:w-full`,
      String.raw`.aria-\[current\=page\]\:after\:bg-bg-flood`,
      String.raw`.aria-\[current\=page\]\:font-\[var\(--text-label-default--font-weight\)\]`,
      String.raw`.data-\[state\=glass\]\:bg-none`,
      String.raw`.data-\[state\=transparent\]\:bg-none`,
      String.raw`.data-\[state\=transparent\]\:bg-transparent`
    ]) {
      expect(css, selector).toContain(selector);
    }
    const declarationAfter = (selector: string) => css.slice(css.indexOf(selector), css.indexOf(selector) + 700);
    expect(declarationAfter(String.raw`.after\:h-\[calc\(var\(--space-1\)\*0\.625\)\]`)).toMatch(
      /height:\s*calc\(var\(--space-1\)\s*\*\s*0?\.625\)/
    );
    expect(declarationAfter(String.raw`.aria-\[current\=page\]\:after\:bg-bg-flood`)).toContain('--color-bg-flood');
    expect(
      declarationAfter(String.raw`.aria-\[current\=page\]\:font-\[var\(--text-label-default--font-weight\)\]`)
    ).toContain('--text-label-default--font-weight');
  });

  it('compiles the TerminalCard Pulso rim, default width and transparent bar', () => {
    expect(pulsoRule('border-alpha-red-22').trim()).toMatch(
      /^border-color:\s*var\(--color-alpha-red-22(?:,[^;]*)?\)\s*;$/
    );
    expect(pulsoRule('bg-primitive-neutral-950')).toMatch(/background-color:\s*var\(--color-primitive-neutral-950[,)]/);
    const compiled = css.replaceAll('data-eg-register="pulso"', 'data-eg-register=pulso');
    const width = '[:where(:root[data-eg-register=pulso]_&)]:w-[min(100%,var(--container-pulso-terminal))]';
    expect(emitted(`:where(:root[data-eg-register=pulso] ${classSelector(width)})`, compiled)).toMatch(
      /width:\s*min\(100%,\s*var\(--container-pulso-terminal\)\)/
    );
    for (const [value, declaration] of [
      ['bg-transparent', /background-color:\s*#0000;/],
      ['border-b-border-subtle', /border-bottom-color:\s*var\(--color-border-subtle[,)]/]
    ] as const) {
      const token = `[:root[data-eg-register=pulso]_.eg-terminal-card_&]:${value}`;
      expect(emitted(`:root[data-eg-register=pulso] .eg-terminal-card ${classSelector(token)}`, compiled)).toMatch(
        declaration
      );
    }
  });

  it('compiles the shared Hero and Closing Pulso Heading cap (#613, #737)', () => {
    const cap =
      '[:root[data-eg-register=pulso]_&>.eg-heading]:[font-size:min(var(--text-title-show),var(--text-display-show))]';
    for (const [name, headingVariants] of [
      ['Hero', heroHeadingVariants],
      ['Closing', closingHeadingVariants]
    ] as const) {
      expect(recipeTokens(headingVariants({ titleVariant: 'show' })), `${name} show wrapper`).toContain(cap);
      expect(recipeTokens(headingVariants({ titleVariant: 'hero' })), `${name} hero wrapper`).not.toContain(cap);
    }
    const compiled = css.replaceAll('data-eg-register="pulso"', 'data-eg-register=pulso');
    const selector = `:root[data-eg-register=pulso] ${classSelector(cap)} > .eg-heading`;
    expect(rule(selector, compiled).replace(/\s+/g, '')).toBe(
      'font-size:min(var(--text-title-show),var(--text-display-show));'
    );
    expect(specificity(selector)).toBeGreaterThan(specificity('.text-title-show'));
    const show = rule('.text-title-show');
    expect(show).toMatch(/font-size:\s*var\(--text-title-show[,)]/);
    for (const companion of ['line-height', 'letter-spacing', 'font-weight']) {
      expect(show).toContain(`var(--text-title-show--${companion}`);
    }
  });

  it('HE3-02 compiles logical copy alignment only above the existing 860px threshold in Pulso', () => {
    const start = '[@media(width>860px)]:[:root[data-eg-register=pulso]_&]:[align-self:start]';
    const selector = `:root[data-eg-register=pulso] ${classSelector(start)}`;
    const queries = [...css.matchAll(/@media ([^{}]*\b860[^{}]*?)\s*\{/g)].map(([, query]) => query ?? '');
    const split = queries.find((query) =>
      /^(?:\(width>860px\)|\(860px<width\)|notalland\((?:width<=|max-width:)860px\))$/.test(query.replace(/\s+/g, ''))
    );
    expect(split, `Emitted queries around 860px: ${queries.join('; ')}`).toBeDefined();
    const wide = mediaBlocks(split ?? '')
      .join('\n')
      .replaceAll('data-eg-register="pulso"', 'data-eg-register=pulso');
    expect(rule(selector, wide).trim()).toBe('align-self: start;');
    expect(rule('.items-center')).toContain('align-items: center');
  });

  const pulsoScope = '[:root[data-eg-register=pulso]_&]:';
  const pulsoRule = (utility: string, source = css, leadingVariants = '') =>
    emitted(
      `:root[data-eg-register=pulso] ${classSelector(leadingVariants + pulsoScope + utility)}`,
      source.replaceAll('data-eg-register="pulso"', 'data-eg-register=pulso')
    );

  it('emits document-scoped anatomy and direction without requiring nav ancestry (SN4-01–03)', () => {
    expect(pulsoRule('hidden')).toMatch(/display:\s*none/);
    expect(pulsoRule('normal-case')).toMatch(/text-transform:\s*none/);
    expect(pulsoRule('rotate-180')).toMatch(/rotate:\s*180deg/);
  });

  it('emits the Pulso dock row finish and the 41px row minimum for fine pointers only (#698 S6, SN5-05)', () => {
    expect(pulsoRule('rounded-md')).toMatch(/border-radius:\s*var\(--radius-md[,)]/);
    expect(pulsoRule('box-border')).toMatch(/box-sizing:\s*border-box/);
    expect(pulsoRule('px-3')).toMatch(/padding-inline:\s*var\(--space-3[,)]/);
    expect(pulsoRule('py-2')).toMatch(/padding-block:\s*var\(--space-2[,)]/);
    expect(pulsoRule('text-fg-secondary')).toMatch(/(?:^|[\s;])color:\s*var\(--color-fg-secondary[,)]/);
    expect(pulsoRule('tracking-(--text-label-default--letter-spacing)')).toMatch(
      /letter-spacing:\s*var\(--text-label-default--letter-spacing[,)]/
    );
    const fine = mediaBlocks('(pointer: fine)').join('\n');
    const minimum = 'pointer-fine:min-h-(--size-pulso-dock-row-min)';
    expect(pulsoRule(minimum, fine)).toMatch(/min-height:\s*var\(--size-pulso-dock-row-min\)/);
    // Touch keeps the 56px minimum: the 41px rule exists only inside the fine-pointer query.
    expect(() => pulsoRule(minimum, css.replace(fine, ''))).toThrow(/Missing compiled preview rule/);
  });

  it('emits the local dock type and hit areas at the inclusive boundary', () => {
    expect(pulsoRule('text-[length:var(--text-pulso-dock-number)]')).toMatch(
      /font-size:\s*var\(--text-pulso-dock-number\)/
    );
    expect(pulsoRule('text-[length:var(--text-pulso-dock-name)]')).toMatch(
      /font-size:\s*var\(--text-pulso-dock-name\)/
    );
    expect(pulsoRule('min-h-[calc(var(--space-12)+var(--space-1))]')).toMatch(
      /min-height:\s*calc\(var\(--space-12\)\s*\+\s*var\(--space-1\)\)/
    );
    const compact = mediaBlocks('(max-width: 520px)').join('\n');
    const compactRule = (value: string) => pulsoRule(value, compact, '[@media(width<=520px)]:');
    expect(compactRule('text-[length:var(--text-body-default)]')).toMatch(/font-size:\s*var\(--text-body-default\)/);
    expect(compactRule('min-h-[calc(var(--space-12)-var(--space-1)/2)]')).toMatch(
      /min-height:\s*calc\(var\(--space-12\)\s*-\s*var\(--space-1\)\s*\/\s*2\)/
    );
    expect(compactRule('min-h-[calc(var(--space-12)-var(--space-1)/2-2*var(--border-width))]')).toMatch(
      /min-height:\s*calc\(var\(--space-12\)\s*-\s*var\(--space-1\)\s*\/\s*2\s*-\s*2\s*\*\s*var\(--border-width\)\)/
    );
    expect(pulsoRule('min-w-[calc(var(--space-12)-var(--space-1))]')).toMatch(
      /min-width:\s*calc\(var\(--space-12\)\s*-\s*var\(--space-1\)\)/
    );
    expect(pulsoRule('wrap-anywhere')).toMatch(/overflow-wrap:\s*anywhere/);
  });

  it('emits the Pulso border and motion-safe token-timed name entry (SN4-05)', () => {
    expect(pulsoRule('border-alpha-red-22')).toContain('var(--color-alpha-red-22');
    const motion = mediaBlocks('(prefers-reduced-motion: no-preference)').join('\n');
    expect(pulsoRule('motion-safe:transition-[opacity,translate]', motion)).toContain('opacity');
    expect(pulsoRule('motion-safe:duration-[var(--duration-base)]', motion)).toContain('var(--duration-base');
    expect(pulsoRule('motion-safe:ease-[var(--ease-out)]', motion)).toContain('var(--ease-out');
    expect(pulsoRule('motion-safe:starting:opacity-0', motion)).toMatch(/opacity:\s*0/);
    expect(pulsoRule('motion-safe:starting:translate-y-1', motion)).toContain('var(--space-1');
    expect(motion).toContain('@starting-style');
  });

  it('TB5-02 emits a Pulso row cap that adds both logical gutters to the usable width', () => {
    const cap = '[:root[data-eg-register=pulso]_&]:max-w-[calc(var(--content-max)+2*var(--gutter))]';
    const normalized = css.replaceAll('data-eg-register="pulso"', 'data-eg-register=pulso');
    expect(emitted(`:root[data-eg-register=pulso] ${classSelector(cap)}`, normalized)).toMatch(
      /max-width:\s*calc\(var\(--content-max\)\s*\+\s*(?:2\s*\*\s*var\(--gutter\)|var\(--gutter\)\s*\*\s*2)\)/
    );
    expect(rule(classSelector('max-w-[var(--content-max)]'))).toMatch(/max-width:\s*var\(--content-max\)/);
    expect(rule(classSelector('px-[var(--gutter)]'))).toMatch(/padding-inline:\s*var\(--gutter\)/);
    expect(rule(classSelector('h-[var(--nav-height)]'))).toMatch(/height:\s*var\(--nav-height\)/);
  });

  it('emits TopBar bounded glass and the independent opaque and forced-color rules', () => {
    const root = ':root[data-eg-register=pulso]';
    const bounded = `${root}[data-eg-pulso-glass=bounded]`;
    const glassRule = (value: string, scope = root, variants = '', source = css) => {
      const token = `${variants}[${scope}_&]:data-[state=glass]:${value}`;
      return emitted(
        `${scope} ${classSelector(token)}[data-state="glass"]`,
        source
          .replaceAll('data-eg-register="pulso"', 'data-eg-register=pulso')
          .replaceAll('data-state=glass', 'data-state="glass"')
      );
    };
    const allowed = boundedGlassRules();
    expect(glassRule('bg-[color:var(--color-surface-pulso-topbar)]', bounded, pulsoGlassPrefix, allowed)).toMatch(
      /background-color:\s*var\(--color-surface-pulso-topbar\)/
    );
    for (const property of ['backdrop-filter', '-webkit-backdrop-filter']) {
      const filter = 'blur(var(--blur-glass))_saturate(var(--saturation-pulso-topbar))';
      expect(glassRule(`[${property}:${filter}]`, bounded, pulsoGlassPrefix, allowed)).toContain(
        `${property}: blur(var(--blur-glass)) saturate(var(--saturation-pulso-topbar));`
      );
      expect(glassRule(`[${property}:none]`)).toContain(`${property}: none;`);
    }
    expect(glassRule('border-b-alpha-red-22')).toMatch(/border-bottom-color:\s*var\(--color-alpha-red-22[,)]/);
    expect(glassRule('bg-primitive-neutral-950')).toMatch(/background-color:\s*var\(--color-primitive-neutral-950[,)]/);
    expect(glassRule('shadow-none')).toMatch(/--tw-shadow:\s*0 0 #0000/);
    const forced = mediaBlocks('(forced-colors: active)').join('\n');
    expect(glassRule('bg-[color:Canvas]', root, 'forced-colors:', forced)).toMatch(/background-color:\s*canvas;/i);
    const reduced = mediaBlocks('(prefers-reduced-transparency: reduce)')
      .join('\n')
      .replaceAll('data-state=glass', 'data-state="glass"');
    const fallback = classSelector('[@media(prefers-reduced-transparency:reduce)]:data-[state=glass]:bg-surface-2');
    expect(emitted(`${fallback}[data-state="glass"]`, reduced)).toMatch(
      /background-color:\s*var\(--color-surface-2[,)]/
    );
  });

  it('compiles solid/no-filter guards for the generic Pulso overlay recipes', () => {
    for (const recipe of [surfaceVariants({ tone: 'overlay' }), selectContentVariants(), tooltipVariants()]) {
      const prefix =
        '[@supports_not_((color:color-mix(in_srgb,black,transparent))_and_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px))))]:[:root[data-eg-register=pulso]_&]:';
      expect(recipe.split(/\s+/)).toEqual(
        expect.arrayContaining([`${prefix}bg-surface-2`, `${prefix}backdrop-filter-none`])
      );
      const optimized = css.replaceAll('data-eg-register="pulso"', 'data-eg-register=pulso');
      const compiled = (value: string) =>
        emitted(`:root[data-eg-register=pulso] ${classSelector(prefix + value)}`, optimized);
      expect(compiled('bg-surface-2')).toContain('var(--color-surface-2');
      expect(compiled('backdrop-filter-none')).toMatch(/backdrop-filter:\s*none/);
    }
    expect(css).toMatch(/@supports not[^{]+color-mix[^{]+-webkit-backdrop-filter/);
  });

  it('TB-AC06 emits TopBar compact destination targets, current underline and focus rules', () => {
    const panel = String.raw`.\[\:has\(\>_\&\)\]\:z-modal`;
    const escaped = panel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const backdrop = css.match(new RegExp(String.raw`^\s*(\*?:has\(\s*>\s*${escaped}\))\s*\{`, 'm'))?.[1];
    expect(backdrop).toBeDefined();
    expect(emitted(backdrop ?? '')).toMatch(/z-index:\s*var\(--z-index-modal,\s*400\)\s*;/);
    const logicalEnd = String.raw`.supports-\[justify-self\:self-end\]\:\[justify-self\:self-end\]`;
    expect(rule(logicalEnd)).toMatch(/justify-self:\s*self-end/);
    expect(css.indexOf(logicalEnd)).toBeGreaterThan(css.indexOf('.justify-self-end {'));
    expect(emitted(String.raw`.aria-\[current\=page\]\:underline[aria-current="page"]`)).toMatch(
      /text-decoration-line:\s*underline/
    );
    expect(rule('.min-h-14')).toMatch(/min-height:\s*var\(--space-14[,)]/);
    expect(rule('.min-w-14')).toMatch(/min-width:\s*var\(--space-14[,)]/);
    expect(rule('.wrap-anywhere')).toMatch(/overflow-wrap:\s*anywhere/);
    expect(rule(String.raw`.focus-visible\:outline-focus-ring:focus-visible`)).toContain('--color-focus-ring');
    expect(rule(String.raw`.focus-visible\:-outline-offset-\(--focus-width\):focus-visible`)).toContain(
      '--focus-width'
    );
  });

  it('LS-AC06 emits the switcher inset, label geometry and separate current and forced-colors focus cues', () => {
    const cue = classSelector('group-aria-[current=true]/language-link:block');
    expect(css.includes(cue), `Missing compiled current cue ${cue}`).toBe(true);
    expect(css.slice(css.indexOf(cue)).split('}')[0]).toMatch(
      /\[aria-current=["']?true["']?\][^{]*\{[^}]*display:\s*block/
    );
    const focus = classSelector('forced-colors:group-focus-visible/language-link:underline');
    const forcedColors = mediaBlocks('(forced-colors: active)').join('\n');
    expect(forcedColors.includes(focus), `Missing compiled focus underline ${focus}`).toBe(true);
    expect(forcedColors.slice(forcedColors.indexOf(focus)).split('}')[0]).toMatch(
      /:focus-visible[^{]*\{[^}]*text-decoration-line:\s*underline/
    );
    expect(rule('.min-w-14')).toMatch(/min-width:\s*var\(--space-14[,)]/);
    expect(rule('.p-1')).toMatch(/padding:\s*var\(--space-1[,)]/);
    expect(rule('.wrap-anywhere')).toMatch(/overflow-wrap:\s*anywhere/);
    const coarse = mediaBlocks('(pointer: coarse)').join('\n');
    expect(emitted(classSelector('pointer-coarse:min-h-14'), coarse)).toMatch(/min-height:\s*var\(--space-14[,)]/);
  });

  it('compiles Toast floating elevation, viewport sizing, swipe and reduced-motion utilities', () => {
    expect(rule(String.raw`.shadow-\[var\(--shadow-edge-strong\)\,var\(--shadow-elev-3\)\]`)).toMatch(
      /--tw-shadow:\s*var\(--shadow-edge-strong\),\s*var\(--shadow-elev-3\)/
    );
    expect(rule(String.raw`.w-\[min\(calc\(100vw-2\*var\(--space-6\)\)\,calc\(var\(--space-24\)\*4\)\)\]`)).toMatch(
      /width:\s*min\(calc\(100vw\s*-\s*2\s*\*\s*var\(--space-6\)\)/
    );
    for (const selector of [
      String.raw`.starting\:opacity-0`,
      String.raw`.data-\[swipe\=move\]\:translate-x-\[var\(--radix-toast-swipe-move-x\)\]`,
      String.raw`.data-\[swipe\=cancel\]\:translate-x-0`,
      String.raw`.data-\[swipe\=cancel\]\:transition-transform`,
      String.raw`.motion-reduce\:transition-none`,
      String.raw`.motion-reduce\:data-\[swipe\=cancel\]\:transition-none`
    ]) {
      expect(css).toContain(selector);
    }
    expect(css).toContain('@starting-style');
    expect(rule('.bottom-6')).toMatch(/bottom:\s*var\(--space-6[,)]/);
    expect(rule('.end-6')).toMatch(/inset-inline-end:\s*var\(--space-6[,)]/);
  });

  it('compiles Timeline viewport caps, legacy geometry resets and inset focus from static CVA', () => {
    for (const multiplier of [2, 3, 4]) {
      expect(rule(`.max-h-\\[calc\\(var\\(--space-24\\)\\*${multiplier}\\)\\]`)).toMatch(
        new RegExp(String.raw`max-height:\s*calc\(var\(--space-24\)\s*\*\s*${multiplier}\)`)
      );
    }
    expect(rule('.block')).toMatch(/display:\s*block/);
    expect(rule('.whitespace-normal')).toMatch(/white-space:\s*normal/);
    expect(rule('.\\[overflow-wrap\\:anywhere\\]')).toMatch(/overflow-wrap:\s*anywhere/);
    expect(rule('.focus-visible\\:-outline-offset-\\(--focus-width\\):focus-visible')).toMatch(
      /outline-offset:\s*calc\(var\(--focus-width\)\s*\*\s*-1\)/
    );
  });

  it('no longer compiles retired HoverCard bounds or root utilities (#220)', () => {
    expect(css).not.toMatch(/--radix-hover-card-content-available-(?:width|height)/);
    expect(css).not.toMatch(/\.eg-hover-card\s*[,{]/);
  });

  it('compiles SocialLinks resets, caption typography and delegated wrapping layouts alongside legacy styles', () => {
    expect(rule('.list-none')).toMatch(/list-style-type:\s*none/);
    expect(rule('.shrink-0')).toMatch(/flex-shrink:\s*0/);
    expect(rule('.text-label-eyebrow')).toMatch(/font-size:\s*var\(--text-label-eyebrow[,)]/);
    expect(rule('.text-label-eyebrow')).toMatch(
      /letter-spacing:\s*(?:var\(--tw-tracking,\s*)?var\(--text-label-eyebrow--letter-spacing[,)]/
    );
    expect(rule('.text-fg-secondary')).toMatch(/color:\s*var\(--color-fg-secondary[,)]/);
    expect(rule('.font-display')).toMatch(/font-family:\s*var\(--font-display[,)]/);
    for (const gap of [1, 2, 3, 4]) {
      expect(rule(`.gap-${gap}`)).toMatch(new RegExp(`gap:\\s*var\\(--space-${gap}[,)]`));
    }
    expect(rule('.flex-wrap')).toMatch(/flex-wrap:\s*wrap/);
    expect(rule('.flex-row')).toMatch(/flex-direction:\s*row/);
    expect(css).toMatch(/\.eg-social__list>li|\.eg-social__list\s*>\s*li/);
  });

  it('compiles MeterRow wrapping, typography and key utilities from its production CVA source', () => {
    expect(rule('.gap-x-3')).toMatch(/column-gap:\s*var\(--space-3[,)]/);
    expect(rule('.gap-y-1')).toMatch(/row-gap:\s*var\(--space-1[,)]/);
    expect(rule(String.raw`.\[overflow-wrap\:anywhere\]`)).toMatch(/overflow-wrap:\s*anywhere/);
    expect(rule('.text-label-default')).toMatch(/font-size:\s*var\(--text-label-default[,)]/);
    expect(rule(String.raw`.leading-\[var\(--text-body-default--line-height\)\]`)).toMatch(
      /line-height:\s*var\(--text-body-default--line-height[,)]/
    );
    expect(rule(String.raw`.font-\[var\(--text-body-muted--font-weight\)\]`)).toMatch(
      /font-weight:\s*var\(--text-body-muted--font-weight[,)]/
    );
    expect(rule('.bg-fg-brand-default')).toMatch(/background-color:\s*var\(--color-fg-brand-default[,)]/);
    expect(rule('.bg-fg-muted')).toMatch(/background-color:\s*var\(--color-fg-muted[,)]/);
  });

  it('compiles Notice tint opacity, token typography and responsive basis from molecule sources', () => {
    for (const color of ['fg-secondary', 'status-info', 'status-success', 'status-warning', 'status-danger']) {
      for (const [prefix, opacity] of [
        ['border', 30],
        ['from', 11],
        ['to', 4]
      ] as const) {
        const emitted = rule(`.${prefix}-${color}\\/${opacity}`);
        expect(emitted).toContain(`var(--color-${color}`);
        expect(emitted).toContain(`${opacity}%, transparent)`);
      }
    }
    expect(rule('.bg-linear-to-b')).toMatch(/background-image:\s*linear-gradient/);
    expect(rule(String.raw`.basis-\[calc\(var\(--space-24\)\*2\.5\)\]`)).toMatch(
      /flex-basis:\s*calc\(var\(--space-24\)\s*\*\s*2\.5\)/
    );
    expect(rule('.text-body-default')).toContain('var(--text-body-default');
    expect(rule('.text-label-default')).toContain('var(--text-label-default');
    expect(rule('.flex-wrap')).toMatch(/flex-wrap:\s*wrap/);
  });

  it('compiles Gauge geometry and the static utilities that make its ring valid', () => {
    expect(rule('.inline-flex')).toMatch(/display:\s*inline-flex\s*;/);
    expect(rule('.w-auto')).toMatch(/width:\s*auto\s*;/);
    expect(rule('.h-auto')).toMatch(/height:\s*auto\s*;/);
    expect(rule('.relative')).toMatch(/position:\s*relative\s*;/);
    expect(rule('.border-0')).toMatch(/border-(?:width|style):/);
    for (const size of ['space-4', 'space-10', 'space-14', 'space-20', 'eg-gauge-size']) {
      for (const [prefix, property] of [
        ['w', 'width'],
        ['h', 'height']
      ]) {
        expect(rule(`.${prefix}-\\[var\\(--${size}\\)\\]`)).toMatch(
          new RegExp(`${property}:\\s*var\\(--${size}\\)\\s*;`)
        );
      }
    }
    for (const stroke of ['3px', '4px', '6px']) {
      expect(rule(`.\\[--eg-gauge-stroke\\:${stroke}\\]`)).toContain(`--eg-gauge-stroke: ${stroke};`);
    }
    expect(rule(String.raw`.\[--eg-gauge-stroke\:calc\(var\(--eg-gauge-size\)\/14\)\]`)).toMatch(
      /--eg-gauge-stroke:\s*calc\(var\(--eg-gauge-size\)\s*\/\s*14\)\s*;/
    );
    expect(rule(String.raw`.\[--eg-gauge-fill\:var\(--color-fg-brand-default\)\]`)).toMatch(
      /--eg-gauge-fill:\s*var\(--color-fg-brand-default\)\s*;/
    );
    expect(rule(String.raw`.\[--eg-gauge-track\:--alpha\(var\(--color-fg-default\)\/10\%\)\]`)).toMatch(
      /--eg-gauge-track:\s*color-mix\(in oklab,\s*var\(--color-fg-default\)\s*10%,\s*transparent\)\s*;/
    );
    expect(css).not.toMatch(/--alpha\s*\(/);
    const arc = rule('.eg-gauge-arc');
    expect(arc).toMatch(/position:\s*absolute\s*;/);
    expect(arc).toMatch(/inset:\s*0\s*;/);
    expect(arc).toMatch(
      /background:\s*conic-gradient\(var\(--eg-gauge-fill\) calc\(var\(--eg-gauge-value\) \* 1%\), var\(--eg-gauge-track\) 0\)\s*;/
    );
    expect(arc).toMatch(/mask:\s*radial-gradient\([^;]*var\(--eg-gauge-stroke\)/);
    expect(rule('.eg-gauge-center')).toMatch(/inset:\s*30%\s*;/);
  });

  it.each([
    ['box-border', '.box-border', /box-sizing:\s*border-box\s*;/],
    ['p-0', '.p-0', /padding:\s*var\(--space-0\)\s*;/],
    ['border-0', '.border-0', /border-width:\s*0(?:px)?\s*;/],
    ['border-solid', '.border-solid', /border-style:\s*solid\s*;/],
    [
      'border-[var(--color-border-hairline)]',
      String.raw`.border-\[var\(--color-border-hairline\)\]`,
      /border-color:\s*var\(--color-border-hairline\)\s*;/
    ],
    [
      'rounded-[var(--radius-full)]',
      String.raw`.rounded-\[var\(--radius-full\)\]`,
      /border-radius:\s*var\(--radius-full\)\s*;/
    ],
    ['bg-transparent', '.bg-transparent', /background-color:\s*(?:transparent|#0000(?:0000)?)\s*;/],
    ['bg-none', '.bg-none', /background-image:\s*none\s*;/],
    ['[box-shadow:none]', String.raw`.\[box-shadow\:none\]`, /box-shadow:\s*none\s*;/],
    [
      'text-fg-default',
      '.text-fg-default',
      /color:\s*var\(--color-fg-default(?:,\s*var\(--color-primitive-white\))?\)\s*;/
    ]
  ])('emits the native Gauge transparent-frame utility %s', (utility, selector, declaration) => {
    // Inspect the exact emitted utility, not a legacy or retired component's Material recipe.
    expect(rule(selector)).toMatch(declaration);
    expect(gaugeCircleVariants().split(/\s+/)).toContain(utility);
  });

  it('compiles both ColorSwatchGroup sizes and the visually hidden live output', () => {
    for (const step of [10, 12, 14]) {
      const size = rule(`.size-${step}`);
      const length = String.raw`(?:var\(--space-${step}\)|calc\(var\(--(?:spacing|space-1)\)\s*\*\s*${step}\))`;
      expect(size).toMatch(new RegExp(String.raw`width:\s*${length}\s*;`));
      expect(size).toMatch(new RegExp(String.raw`height:\s*${length}\s*;`));
    }
    for (const gap of [2, 3]) {
      expect(rule(`.gap-${gap}`)).toMatch(new RegExp(`gap:\\s*var\\(--space-${gap}[,)]`));
    }
    const hidden = rule('.sr-only');
    expect(hidden).toMatch(/position:\s*absolute\s*;/);
    expect(hidden).toMatch(/clip-path:\s*inset\(50%\)\s*;/);
    expect(hidden).not.toMatch(/display:\s*none|visibility:\s*hidden/);
  });

  it('compiles GaugeGroup slot and shared-center geometry alongside the Gauge engine', () => {
    expect(rule('.eg-gauge-group-slot')).toMatch(/position:\s*absolute\s*;/);
    expect(rule('.eg-gauge-group-slot')).toMatch(/inset:\s*var\(--eg-gauge-group-slot-inset\)/);
    expect(rule('.eg-gauge-group-center')).toMatch(/inset:\s*var\(--eg-gauge-group-center-inset\)/);
    expect(rule('.eg-gauge-group-center')).toMatch(/display:\s*grid\s*;/);
    const arc = rule('.eg-gauge-arc');
    expect(arc).toMatch(/conic-gradient\(var\(--eg-gauge-fill\)[^;]+var\(--eg-gauge-track\)/);
    expect(arc).toMatch(/mask:\s*radial-gradient\(/);
    expect(rule(classSelector('[--eg-gauge-fill:var(--eg-gauge-ring-color)]'))).toMatch(
      /--eg-gauge-fill:\s*var\(--eg-gauge-ring-color\)\s*;/
    );
    expect(css).toMatch(/--eg-gauge-group-slot-inset:\s*var\(--space-0\)/);
    expect(css).toMatch(/--eg-gauge-group-slot-inset:\s*calc\(var\(--space-1\)\s*\+\s*var\(--space-1\)\)/);
    expect(css).toMatch(/--eg-gauge-group-slot-inset:\s*calc\(\(var\(--space-1\)\s*\+\s*var\(--space-1\)\)\s*\*\s*2\)/);
    for (const inset of [1, 3, 5]) {
      expect(css).toContain(`--eg-gauge-group-center-inset: var(--space-${inset})`);
    }
    expect(rule(classSelector('w-[var(--eg-gauge-group-size)]'))).toContain('width: var(--eg-gauge-group-size)');
    expect(rule(classSelector('h-[var(--eg-gauge-group-size)]'))).toContain('height: var(--eg-gauge-group-size)');
    expect(rule(classSelector('[--eg-gauge-stroke:calc(var(--eg-gauge-group-size)/14)]'))).toMatch(
      /--eg-gauge-stroke:\s*calc\(var\(--eg-gauge-group-size\)\s*\/\s*14\)/
    );
    for (const [part, factors] of [
      ['slot', [2, 4, 1.5, 3]],
      ['center', [3, 5, 2.5, 4]]
    ] as const) {
      const inset = `--eg-gauge-group-${part}-inset`;
      for (const factor of factors) {
        const declaration = `${inset}:calc(var(--eg-gauge-stroke)*${factor})`;
        expect(rule(classSelector(`[${declaration}]`)).replace(/\s+/g, '')).toContain(`${declaration};`);
      }
    }
    expect(rule(classSelector('[--eg-gauge-group-center-inset:var(--eg-gauge-stroke)]'))).toContain(
      '--eg-gauge-group-center-inset: var(--eg-gauge-stroke)'
    );
    expect(rule('.sr-only')).toMatch(/position:\s*absolute\s*;/);
    expect(rule('.sr-only')).toMatch(/clip-path:\s*inset\(50%\)\s*;/);
  });

  it('emits Field disabled opacity only for disabled descendants outside the aside', () => {
    const selector = classSelector('group-has-[:is(:disabled,[data-disabled]):not([data-field-aside]_*)]:opacity-45');
    const header = /:has\(:is\(:disabled,\s*\[data-disabled\]\):not\(\[data-field-aside\]\s+\*\)\)/;
    const start = css.indexOf(selector);
    expect(start).toBeGreaterThanOrEqual(0);
    const opening = css.indexOf('{', start);
    expect(css.slice(start, opening)).toMatch(header);
    expect(css.slice(opening, css.indexOf('}', opening))).toMatch(/opacity:\s*(?:0?\.45|45%)\s*;/);
  });

  it('no longer compiles retired GaugeDock axis or separator utilities (#220)', () => {
    expect(css).not.toMatch(/eg-gauge-dock/);
    expect(css).not.toContain(String.raw`.data-\[orientation\=vertical\]\:h-6`);
    expect(css).not.toContain(String.raw`.data-\[orientation\=horizontal\]\:w-6`);
  });

  it('keeps Gauge independent of Surface imports and class identities', () => {
    for (const file of ['Gauge.tsx', 'types.ts', 'useGauge.ts']) {
      const source = readFileSync(new URL(`../atoms/gauge/${file}`, import.meta.url), 'utf8');
      expect(source).not.toMatch(/(?:from\s*['"][^'"]*surface|\beg-surface\b|<Surface\b)/i);
    }
  });

  it('preserves the original half-pixel inner-edge smoothing without changing the stroke origin', () => {
    const arc = rule('.eg-gauge-arc');
    expect(arc).toMatch(/transparent calc\(100% - var\(--eg-gauge-stroke\)\)/);
    expect(arc).toMatch(/(?:black|#000(?:000)?) calc\(100% - var\(--eg-gauge-stroke\) \+ 0?\.5px\)/);
  });

  it('compiles SectionPanel tonal paint, band geometry and compact type without a stylesheet (AC-06)', () => {
    for (const [token, declaration] of [
      ['bg-surface-1', /background-color:\s*var\(--color-surface-1/],
      ['bg-surface-2', /background-color:\s*var\(--color-surface-2/],
      ['border-x-0', /border-inline-width:\s*0/],
      ['border-b', /border-bottom-width:\s*1px/],
      ['rounded-t-xl', /border-top-left-radius:\s*var\(--radius-xl/],
      ['py-3.5', /padding-block:\s*calc\(var\(--(?:space-1|spacing)\)\s*\*\s*3\.5\)/],
      ['px-6', /padding-inline:\s*var\(--space-6/],
      ['pt-5', /padding-top:\s*var\(--space-5/],
      ['p-5', /padding:\s*var\(--space-5/],
      ['text-heading-small', /font-size:\s*var\(--text-heading-small/]
    ] as const) {
      expect(rule(classSelector(token)), token).toMatch(declaration);
    }
    expect(css).not.toMatch(/\.eg-section-panel[\w-]*\s*[{,]/);
  });

  it('compiles ModuleCard production states and molecule story layout without a stylesheet', () => {
    expect(rule('.col-span-full')).toMatch(/grid-column:\s*1\s*\/\s*-1/);
    expect(rule('.grid-cols-2')).toMatch(/grid-template-columns:/);
    expect(rule('.transform-none')).toMatch(/transform:\s*none/);
    expect(rule('.overflow-visible')).toMatch(/overflow:\s*visible/);
    for (const selector of [
      String.raw`.data-\[state\=stopped\]\:bg-transparent`,
      String.raw`.data-\[state\=stopped\]\:bg-none`,
      String.raw`.data-\[state\=stopped\]\:shadow-none`,
      String.raw`.data-\[state\=stopped\]\:border-dashed`,
      String.raw`.data-\[tone\=overlay\]\:bg-none`,
      String.raw`.group-data-\[tone\=overlay\]\/module-card\:px-5`
    ]) {
      expect(css, selector).toContain(selector);
    }
    const preview = readFileSync(new URL('../../../../.storybook/preview.css', import.meta.url), 'utf8');
    expect(preview).toContain('@source "../packages/ui/src/molecules/**/*.stories.tsx";');
    expect(preview).toContain('@source "../packages/ui/src/templates/app-shell/AppShell.stories.tsx";');
  });

  it('emits the SectionShell height and gutter utilities above the retained legacy section rule (SS2-02)', () => {
    const componentsLayer = css.indexOf('@layer components {');
    const utilityLayer = css.indexOf('@layer utilities {');
    expect(componentsLayer).toBeGreaterThanOrEqual(0);
    expect(utilityLayer).toBeGreaterThan(componentsLayer);
    expect(rule('.eg-section', css.slice(componentsLayer, utilityLayer))).toMatch(
      /min-height:\s*var\(--section-min-height\)/
    );
    const utilities = css.slice(utilityLayer);
    for (const [token, declaration] of [
      ['min-h-[var(--section-min-height)]', /min-height:\s*var\(--section-min-height\)/],
      ['pt-[calc(var(--nav-height)+var(--space-8))]', /padding-top:\s*calc\(var\(--nav-height\) \+ var\(--space-8\)\)/],
      ['min-h-0', /min-height:\s*(?:var\(--space-0\)|0(?:px)?)\s*;/],
      ['pt-8', /padding-top:\s*var\(--space-8\)/],
      ['pb-8', /padding-bottom:\s*var\(--space-8\)/],
      ['max-w-[var(--content-max)]', /max-width:\s*var\(--content-max\)/],
      ['px-[var(--gutter)]', /padding-inline:\s*var\(--gutter\)/]
    ] as const) {
      expect(rule(classSelector(token), utilities)).toMatch(declaration);
    }
  });

  it('emits the AppShell literal viewport threshold and docking utilities from the template scan', () => {
    // #130 D3–D5: the approved threshold is a literal arbitrary media variant, so a missing
    // at-rule must fail loudly instead of silently producing no CSS.
    for (const selector of [String.raw`.min-\[56rem\]\:block`, String.raw`.min-\[56rem\]\:hidden`]) {
      expect(css, selector).toContain(selector);
    }
    expect(css).toContain(String.raw`.max-\[56rem\]\:hidden`);
    const threshold = css.indexOf(String.raw`.min-\[56rem\]\:block`);
    const prelude = css.slice(Math.max(0, threshold - 200), threshold).replace(/\s+/g, ' ');
    expect(prelude, prelude).toMatch(/\(width\s*>=\s*56rem\)|\(min-width:\s*56rem\)/);
    expect(rule('.sticky')).toMatch(/position:\s*sticky/);
    expect(rule('.h-dvh')).toMatch(/height:\s*100dvh/);
    expect(rule('.min-w-0')).toMatch(/min-width:\s*var\(--space-0[,)]/);
  });

  it('emits the available-width Footer cap only on a direct Text under the Pulso root (FT5-02/04)', () => {
    const utility =
      '[:root[data-eg-register=pulso]_&>.eg-text]:[max-inline-size:min(100%,var(--container-footer-motto,100%))]';
    const flat = css.replaceAll('data-eg-register="pulso"', 'data-eg-register=pulso').replaceAll(' > ', '>');
    expect(emitted(`:root[data-eg-register=pulso] ${classSelector(utility)}>.eg-text`, flat)).toMatch(
      /max-inline-size:\s*min\(100%,\s*var\(--container-footer-motto,\s*100%\)\)/
    );
  });

  it('compiles the Footer HostFade host utility only because the preview scans the story source (#565)', () => {
    // HostFade documents the host-owned fade: the host hides the footer's own wash through the stable eg-footer marker.
    // Production code never uses this utility, so it exists only when the preview scans Footer.stories.tsx.
    expect(rule(String.raw`.\[\&_\.eg-footer\]\:bg-transparent .eg-footer`)).toMatch(
      /background-color:\s*(?:transparent|#0000(?:0000)?)/
    );
    const preview = readFileSync(new URL('../../../../.storybook/preview.css', import.meta.url), 'utf8');
    expect(preview).toContain('@source "../packages/ui/src/organisms/footer/Footer.stories.tsx";');
  });

  it('compiles the Prose measure and every descendant selector from the production recipe (#569)', () => {
    // Every utility of the recipe is emitted as `.<escaped class> <target>`; each row names the property it must set
    // and the token it must read. The completeness check below fails if a recipe utility has no row.
    const escapeClass = (token: string) => `.${token.replace(/[^\w-]/g, (character) => `\\${character}`)}`;
    const space = (step: string) => `var\\(--space-${step}[,)]`;
    const color = (token: string) => `color:\\s*var\\(--color-${token}[,)]`;
    const face = (token: string) => `font-family:\\s*var\\(--font-${token}[,)]`;
    const step = (token: string) => `font-size:\\s*var\\(--text-${token}[,)]`;
    const weight = 'font-weight:\\s*var\\(--text-heading-small--font-weight\\)';
    const focus = 'box-shadow:\\s*var\\(--shadow-focus\\)';
    const noOutline = 'outline-style:\\s*none';
    // #553: the system-color line that stands in for the box-shadow ring in forced colors.
    const forcedStyle = 'outline-style:\\s*solid';
    const forcedWidth = 'outline-width:\\s*var\\(--focus-width\\)';
    const forcedOffset = 'outline-offset:\\s*var\\(--focus-offset\\)';
    const forcedColor = 'outline-color:\\s*[Hh]ighlight';
    const rows: readonly (readonly [token: string, target: string, declaration: string])[] = [
      ['max-w-prose', '', 'max-width:\\s*var\\(--container-prose,\\s*65ch\\)'],
      ['box-border', '', 'box-sizing:\\s*border-box'],
      ['min-w-0', '', `min-width:\\s*${space('0')}`],
      ['font-sans', '', face('sans')],
      ['wrap-break-word', '', 'overflow-wrap:\\s*break-word'],
      ['text-pretty', '', 'text-wrap:\\s*pretty'],
      ['text-body-large', '', step('body-large')],
      ['text-body-default', '', step('body-default')],
      ['[&>:first-child]:mt-0', '> :first-child', `margin-top:\\s*${space('0')}`],
      ['[&>:last-child]:mb-0', '> :last-child', `margin-bottom:\\s*${space('0')}`],
      ['[&_h2]:m-0', 'h2', `margin:\\s*${space('0')}`],
      ['[&_h2]:mt-12', 'h2', `margin-top:\\s*${space('12')}`],
      ['[&_h2]:mb-4', 'h2', `margin-bottom:\\s*${space('4')}`],
      ['[&_h2]:font-display', 'h2', face('display')],
      ['[&_h2]:uppercase', 'h2', 'text-transform:\\s*uppercase'],
      ['[&_h2]:text-balance', 'h2', 'text-wrap:\\s*balance'],
      ['[&_h2]:text-heading-section', 'h2', step('heading-section')],
      ['[&_h2]:text-fg-default', 'h2', color('fg-default')],
      ['[&_h3]:m-0', 'h3', `margin:\\s*${space('0')}`],
      ['[&_h3]:mt-8', 'h3', `margin-top:\\s*${space('8')}`],
      ['[&_h3]:mb-3', 'h3', `margin-bottom:\\s*${space('3')}`],
      ['[&_h3]:font-sans', 'h3', face('sans')],
      ['[&_h3]:normal-case', 'h3', 'text-transform:\\s*none'],
      ['[&_h3]:text-balance', 'h3', 'text-wrap:\\s*balance'],
      ['[&_h3]:text-heading-small', 'h3', step('heading-small')],
      ['[&_h3]:text-fg-default', 'h3', color('fg-default')],
      ['[&_h4]:m-0', 'h4', `margin:\\s*${space('0')}`],
      ['[&_h4]:mt-6', 'h4', `margin-top:\\s*${space('6')}`],
      ['[&_h4]:mb-2', 'h4', `margin-bottom:\\s*${space('2')}`],
      ['[&_h4]:font-sans', 'h4', face('sans')],
      ['[&_h4]:normal-case', 'h4', 'text-transform:\\s*none'],
      ['[&_h4]:text-balance', 'h4', 'text-wrap:\\s*balance'],
      ['[&_h4]:text-body-large', 'h4', step('body-large')],
      ['[&_h4]:text-fg-default', 'h4', color('fg-default')],
      ['[&_h4]:[font-weight:var(--text-heading-small--font-weight)]', 'h4', weight],
      ['[&_p]:m-0', 'p', `margin:\\s*${space('0')}`],
      ['[&_p]:mb-5', 'p', `margin-bottom:\\s*${space('5')}`],
      ['[&_a]:text-link-default', 'a', color('link-default')],
      ['[&_a]:underline', 'a', 'text-decoration-line:\\s*underline'],
      ['[&_a]:underline-offset-(--space-1)', 'a', 'text-underline-offset:\\s*var\\(--space-1\\)'],
      ['[&_a:hover]:no-underline', 'a:hover', 'text-decoration-line:\\s*none'],
      ['[&_a:focus-visible]:outline-none', 'a:focus-visible', noOutline],
      ['[&_a:focus-visible]:rounded-sm', 'a:focus-visible', 'border-radius:\\s*var\\(--radius-sm[,)]'],
      ['[&_a:focus-visible]:[box-shadow:var(--shadow-focus)]', 'a:focus-visible', focus],
      ['forced-colors:[&_a:focus-visible]:outline-solid', 'a:focus-visible', forcedStyle],
      ['forced-colors:[&_a:focus-visible]:outline-(length:--focus-width)', 'a:focus-visible', forcedWidth],
      ['forced-colors:[&_a:focus-visible]:outline-offset-(--focus-offset)', 'a:focus-visible', forcedOffset],
      ['forced-colors:[&_a:focus-visible]:outline-[color:Highlight]', 'a:focus-visible', forcedColor],
      ['[&_strong]:[font-weight:var(--text-heading-small--font-weight)]', 'strong', weight],
      ['[&_ul]:m-0', 'ul', `margin:\\s*${space('0')}`],
      ['[&_ul]:mb-5', 'ul', `margin-bottom:\\s*${space('5')}`],
      ['[&_ul]:ps-7', 'ul', `padding-inline-start:\\s*${space('7')}`],
      ['[&_ul]:list-disc', 'ul', 'list-style-type:\\s*disc'],
      ['[&_ol]:m-0', 'ol', `margin:\\s*${space('0')}`],
      ['[&_ol]:mb-5', 'ol', `margin-bottom:\\s*${space('5')}`],
      ['[&_ol]:ps-7', 'ol', `padding-inline-start:\\s*${space('7')}`],
      ['[&_ol]:list-decimal', 'ol', 'list-style-type:\\s*decimal'],
      ['[&_li]:mt-2', 'li', `margin-top:\\s*${space('2')}`],
      ['[&_li:first-child]:mt-0', 'li:first-child', `margin-top:\\s*${space('0')}`],
      ['[&_li::marker]:text-fg-muted', 'li::marker', color('fg-muted')],
      ['[&_blockquote]:m-0', 'blockquote', `margin:\\s*${space('0')}`],
      ['[&_blockquote]:my-8', 'blockquote', `margin-block:\\s*${space('8')}`],
      ['[&_blockquote]:ps-4.5', 'blockquote', `padding-inline-start:\\s*calc\\(var\\(--space-1\\)\\s*\\*\\s*4\\.5\\)`],
      ['[&_blockquote]:text-fg-secondary', 'blockquote', color('fg-secondary')],
      [
        '[&_blockquote]:border-s-[length:calc(var(--border-width)*2)]',
        'blockquote',
        'border-inline-start-width:\\s*calc\\(var\\(--border-width\\)\\s*\\*\\s*2\\)'
      ],
      ['[&_blockquote]:border-fg-brand-default', 'blockquote', 'border-color:\\s*var\\(--color-fg-brand-default[,)]'],
      ['[&_code]:font-mono', 'code', face('mono')],
      ['[&_code]:text-code', 'code', step('code')],
      ['[&_code:not(pre_code)]:text-fg-brand-default', 'code:not(pre code)', color('fg-brand-default')],
      ['[&_code:not(pre_code)]:text-fg-brand-raised', 'code:not(pre code)', color('fg-brand-raised')],
      ['[&_pre]:my-6', 'pre', `margin-block:\\s*${space('6')}`],
      ['[&_pre]:overflow-x-auto', 'pre', 'overflow-x:\\s*auto'],
      ['[&_pre]:rounded-md', 'pre', 'border-radius:\\s*var\\(--radius-md[,)]'],
      ['[&_pre]:border', 'pre', 'border-width:\\s*1px'],
      ['[&_pre]:border-border-hairline', 'pre', 'border-color:\\s*var\\(--color-border-hairline[,)]'],
      ['[&_pre]:bg-surface-0', 'pre', 'background-color:\\s*var\\(--color-surface-0[,)]'],
      ['[&_pre]:p-4', 'pre', `padding:\\s*${space('4')}`],
      ['[&_pre]:shadow-[var(--shadow-well)]', 'pre', '--tw-shadow:\\s*var\\(--shadow-well\\)'],
      ['[&_pre]:font-mono', 'pre', face('mono')],
      ['[&_pre]:text-code', 'pre', step('code')],
      ['[&_pre]:text-fg-secondary', 'pre', color('fg-secondary')],
      ['[&_pre:focus-visible]:outline-none', 'pre:focus-visible', noOutline],
      ['[&_pre:focus-visible]:[box-shadow:var(--shadow-focus)]', 'pre:focus-visible', focus],
      ['forced-colors:[&_pre:focus-visible]:outline-solid', 'pre:focus-visible', forcedStyle],
      ['forced-colors:[&_pre:focus-visible]:outline-(length:--focus-width)', 'pre:focus-visible', forcedWidth],
      ['forced-colors:[&_pre:focus-visible]:outline-offset-(--focus-offset)', 'pre:focus-visible', forcedOffset],
      ['forced-colors:[&_pre:focus-visible]:outline-[color:Highlight]', 'pre:focus-visible', forcedColor],
      ['[&_img]:block', 'img', 'display:\\s*block'],
      ['[&_img]:h-auto', 'img', 'height:\\s*auto'],
      ['[&_img]:max-w-full', 'img', 'max-width:\\s*100%'],
      ['[&_img]:rounded-md', 'img', 'border-radius:\\s*var\\(--radius-md[,)]'],
      ['[&_figure]:m-0', 'figure', `margin:\\s*${space('0')}`],
      ['[&_figure]:my-8', 'figure', `margin-block:\\s*${space('8')}`],
      ['[&_figcaption]:mt-2', 'figcaption', `margin-top:\\s*${space('2')}`],
      ['[&_figcaption]:text-body-default', 'figcaption', step('body-default')],
      ['[&_figcaption]:text-fg-muted', 'figcaption', color('fg-muted')],
      ['[&_table]:my-8', 'table', `margin-block:\\s*${space('8')}`],
      ['[&_table]:w-full', 'table', 'width:\\s*100%'],
      ['[&_table]:border-collapse', 'table', 'border-collapse:\\s*collapse'],
      ['[&_th]:border-b', 'th', 'border-bottom-width:\\s*1px'],
      ['[&_th]:border-border-default', 'th', 'border-color:\\s*var\\(--color-border-default[,)]'],
      ['[&_th]:bg-surface-2', 'th', 'background-color:\\s*var\\(--color-surface-2[,)]'],
      ['[&_th]:px-4', 'th', `padding-inline:\\s*${space('4')}`],
      ['[&_th]:py-2.5', 'th', 'padding-block:\\s*calc\\(var\\(--space-1\\)\\s*\\*\\s*2\\.5\\)'],
      ['[&_th]:text-start', 'th', 'text-align:\\s*start'],
      ['[&_th]:font-display', 'th', face('display')],
      ['[&_th]:text-label-eyebrow', 'th', step('label-eyebrow')],
      ['[&_th]:uppercase', 'th', 'text-transform:\\s*uppercase'],
      ['[&_th]:text-fg-muted', 'th', color('fg-muted')],
      ['[&_td]:border-b', 'td', 'border-bottom-width:\\s*1px'],
      ['[&_td]:border-border-subtle', 'td', 'border-color:\\s*var\\(--color-border-subtle[,)]'],
      ['[&_td]:px-4', 'td', `padding-inline:\\s*${space('4')}`],
      ['[&_td]:py-3', 'td', `padding-block:\\s*${space('3')}`],
      ['[&_td]:text-start', 'td', 'text-align:\\s*start'],
      ['[&_td]:align-top', 'td', 'vertical-align:\\s*top'],
      ['[&_td]:wrap-break-word', 'td', 'overflow-wrap:\\s*break-word'],
      ['[&_td]:text-body-default', 'td', step('body-default')],
      ['[&_td]:text-fg-secondary', 'td', color('fg-secondary')],
      ['[&_hr]:m-0', 'hr', `margin:\\s*${space('0')}`],
      ['[&_hr]:my-10', 'hr', `margin-block:\\s*${space('10')}`],
      ['[&_hr]:border-0', 'hr', 'border-width:\\s*0'],
      ['[&_hr]:border-t', 'hr', 'border-top-width:\\s*1px'],
      ['[&_hr]:border-solid', 'hr', 'border-style:\\s*solid'],
      ['[&_hr]:border-border-hairline', 'hr', 'border-color:\\s*var\\(--color-border-hairline[,)]']
    ];
    const recipe = new Set(
      (['sm', 'md'] as const)
        .flatMap((size) => (['canvas', 'raised'] as const).map((tone) => proseVariants({ size, tone })))
        .flatMap((classes) => classes.split(' '))
        .filter((token) => token !== 'eg-prose')
    );
    expect([...recipe].sort()).toEqual(rows.map(([token]) => token).sort());
    for (const [token, target, declaration] of rows) {
      const selector = target === '' ? escapeClass(token) : `${escapeClass(token)} ${target}`;
      expect(rule(selector), token).toMatch(new RegExp(declaration));
    }
    // The forced-colors utilities must also be emitted inside the forced-colors block, so normal mode is untouched.
    const forced = mediaBlocks('(forced-colors: active)').join('\n');
    const forcedRows = rows.filter(([token]) => token.startsWith('forced-colors:'));
    expect(forcedRows).toHaveLength(8);
    for (const [token, target, declaration] of forcedRows) {
      expect(rule(`${escapeClass(token)} ${target}`, forced), token).toMatch(new RegExp(declaration));
    }
    // The root marker is public API but carries no rule of its own: Prose has no stylesheet.
    expect(css).not.toMatch(/\.eg-prose\b/);
  });

  it('emits every EmptyState recipe utility from the production recipes and no rule for its marker (#573)', () => {
    // Every utility of the five part recipes is emitted with the property and token the approved recipe names; the
    // completeness check below fails if a recipe utility has no row.
    const escapeClass = (token: string) => `.${token.replace(/[^\w-]/g, (character) => `\\${character}`)}`;
    const space = (step: string) => `var\\(--space-${step}[,)]`;
    const rows: readonly (readonly [token: string, declaration: string])[] = [
      ['flex', 'display:\\s*flex'],
      ['inline-flex', 'display:\\s*inline-flex'],
      ['flex-col', 'flex-direction:\\s*column'],
      ['flex-wrap', 'flex-wrap:\\s*wrap'],
      ['items-center', 'align-items:\\s*center'],
      ['justify-center', 'justify-content:\\s*center'],
      ['shrink-0', 'flex-shrink:\\s*0'],
      ['min-w-0', `min-width:\\s*${space('0')}`],
      ['max-w-full', 'max-width:\\s*100%'],
      ['text-center', 'text-align:\\s*center'],
      ['gap-3', `gap:\\s*${space('3')}`],
      ['gap-2', `gap:\\s*${space('2')}`],
      ['px-4', `padding-inline:\\s*${space('4')}`],
      ['py-8', `padding-block:\\s*${space('8')}`],
      ['m-0', `margin:\\s*${space('0')}`],
      ['wrap-anywhere', 'overflow-wrap:\\s*anywhere'],
      ['font-sans', 'font-family:\\s*var\\(--font-sans[,)]'],
      ['text-heading-small', 'font-size:\\s*var\\(--text-heading-small[,)]'],
      ['text-body-default', 'font-size:\\s*var\\(--text-body-default[,)]'],
      ['text-fg-default', 'color:\\s*var\\(--color-fg-default[,)]'],
      ['text-fg-secondary', 'color:\\s*var\\(--color-fg-secondary[,)]'],
      ['text-fg-muted', 'color:\\s*var\\(--color-fg-muted[,)]'],
      ['max-w-[var(--bp-sm)]', 'max-width:\\s*var\\(--bp-sm\\)']
    ];
    const recipe = new Set(
      [
        emptyStateVariants(),
        emptyStateIconVariants(),
        emptyStateTitleVariants(),
        emptyStateDescriptionVariants(),
        emptyStateActionsVariants()
      ]
        .flatMap((classes) => classes.split(' '))
        .filter((token) => token !== 'eg-empty-state')
    );
    expect([...recipe].sort()).toEqual(rows.map(([token]) => token).sort());
    for (const [token, declaration] of rows) {
      expect(rule(escapeClass(token)), token).toMatch(new RegExp(declaration));
    }
    // The block paints nothing and ships no stylesheet: its public marker carries no rule of its own.
    expect(css).not.toMatch(/\.eg-empty-state\b/);
  });

  it('emits every Breadcrumb recipe utility from the production recipes and no rule for its marker (#570)', () => {
    // Every utility of the six part recipes is emitted with the property and token the approved recipe names; the
    // completeness check below fails if a recipe utility has no row.
    const escapeClass = (token: string) => `.${token.replace(/[^\w-]/g, (character) => `\\${character}`)}`;
    const space = (step: string) => `var\\(--space-${step}[,)]`;
    const rows: readonly (readonly [token: string, declaration: string])[] = [
      ['min-w-0', `min-width:\\s*${space('0')}`],
      ['wrap-anywhere', 'overflow-wrap:\\s*anywhere'],
      ['m-0', `margin:\\s*${space('0')}`],
      ['p-0', `padding:\\s*${space('0')}`],
      ['list-none', 'list-style-type:\\s*none'],
      ['flex', 'display:\\s*flex'],
      ['flex-wrap', 'flex-wrap:\\s*wrap'],
      ['items-center', 'align-items:\\s*center'],
      ['gap-x-2', `column-gap:\\s*${space('2')}`],
      ['gap-y-1', `row-gap:\\s*${space('1')}`],
      ['gap-2', `gap:\\s*${space('2')}`],
      ['min-h-14', `min-height:\\s*${space('14')}`],
      ['self-stretch', 'align-self:\\s*stretch'],
      ['self-center', 'align-self:\\s*center'],
      ['font-sans', 'font-family:\\s*var\\(--font-sans[,)]'],
      ['text-label-default', 'font-size:\\s*var\\(--text-label-default[,)]'],
      ['text-fg-default', 'color:\\s*var\\(--color-fg-default[,)]'],
      ['text-fg-muted', 'color:\\s*var\\(--color-fg-muted[,)]'],
      ['-rotate-90', 'rotate:\\s*-90deg']
    ];
    const recipe = new Set(
      [
        breadcrumbVariants(),
        breadcrumbListVariants(),
        breadcrumbStepVariants(),
        breadcrumbLinkVariants(),
        breadcrumbCurrentVariants(),
        breadcrumbSeparatorVariants()
      ]
        .flatMap((classes) => classes.split(' '))
        .filter((token) => token !== 'eg-breadcrumb')
    );
    expect([...recipe].sort()).toEqual(rows.map(([token]) => token).sort());
    for (const [token, declaration] of rows) {
      expect(rule(escapeClass(token)), token).toMatch(new RegExp(declaration));
    }
    // The type step carries the line height and weight of the label token too, not only its size.
    expect(rule('.text-label-default')).toMatch(/line-height:[^;}]*--text-label-default--line-height/);
    expect(rule('.text-label-default')).toMatch(/font-weight:[^;}]*--text-label-default--font-weight/);
    // The trail paints nothing and ships no stylesheet: its public marker carries no rule of its own.
    expect(css).not.toMatch(/\.eg-breadcrumb\b/);
  });

  it('emits every DetailHeader recipe utility from the production recipes and no rule for its markers (#572)', () => {
    // Every utility of the nine recipes is emitted with the property and token the approved recipe names; the
    // completeness check below fails if a recipe utility has no row.
    const escapeClass = (token: string) => `.${token.replace(/[^\w-]/g, (character) => `\\${character}`)}`;
    const space = (step: string) => `var\\(--space-${step}[,)]`;
    const rows: readonly (readonly [token: string, declaration: string])[] = [
      ['flex', 'display:\\s*flex'],
      ['min-w-0', `min-width:\\s*${space('0')}`],
      ['flex-col', 'flex-direction:\\s*column'],
      ['flex-wrap', 'flex-wrap:\\s*wrap'],
      ['gap-6', `gap:\\s*${space('6')}`],
      ['gap-1', `gap:\\s*${space('1')}`],
      // The 1.5 step is derived from the --space-1 token, not a token of its own: the utility Chip and the ProjectCard
      // tag list already ship.
      ['gap-1.5', 'gap:\\s*calc\\(var\\(--space-1\\)\\s*\\*\\s*1\\.5\\)'],
      ['gap-x-8', `column-gap:\\s*${space('8')}`],
      ['gap-x-6', `column-gap:\\s*${space('6')}`],
      ['gap-y-4', `row-gap:\\s*${space('4')}`],
      ['gap-y-3', `row-gap:\\s*${space('3')}`],
      ['m-0', `margin:\\s*${space('0')}`],
      ['p-0', `padding:\\s*${space('0')}`],
      ['list-none', 'list-style-type:\\s*none'],
      ['font-display', 'font-family:\\s*var\\(--font-display[,)]'],
      ['font-sans', 'font-family:\\s*var\\(--font-sans[,)]'],
      ['text-label-eyebrow', 'font-size:\\s*var\\(--text-label-eyebrow[,)]'],
      ['text-body-default', 'font-size:\\s*var\\(--text-body-default[,)]'],
      ['uppercase', 'text-transform:\\s*uppercase'],
      ['text-fg-muted', 'color:\\s*var\\(--color-fg-muted[,)]'],
      ['text-fg-default', 'color:\\s*var\\(--color-fg-default[,)]'],
      ['whitespace-normal', 'white-space:\\s*normal'],
      ['wrap-anywhere', 'overflow-wrap:\\s*anywhere']
    ];
    const recipe = new Set(
      [
        detailHeaderVariants(),
        detailHeaderMetaVariants(),
        detailHeaderMetaEntryVariants(),
        detailHeaderTermVariants(),
        detailHeaderValueVariants(),
        detailHeaderTagsVariants(),
        detailHeaderTagLabelVariants(),
        detailHeaderLinksVariants(),
        detailHeaderLinkItemVariants()
      ]
        .flatMap((classes) => classes.split(' '))
        .filter((token) => !token.startsWith('eg-detail-header'))
    );
    expect([...recipe].sort()).toEqual(rows.map(([token]) => token).sort());
    for (const [token, declaration] of rows) {
      expect(rule(escapeClass(token)), token).toMatch(new RegExp(declaration));
    }
    // The two type steps carry the line height and weight of their token too, not only the size.
    for (const step of ['label-eyebrow', 'body-default']) {
      expect(rule(`.text-${step}`)).toMatch(new RegExp(`line-height:[^;}]*--text-${step}--line-height`));
      expect(rule(`.text-${step}`)).toMatch(new RegExp(`font-weight:[^;}]*--text-${step}--font-weight`));
    }
    // The header paints nothing and ships no stylesheet: none of its four markers carries a rule of its own.
    expect(css).not.toMatch(/\.eg-detail-header\b/);
  });

  it('keeps the colours DetailHeader owns at 4.5:1 or better on solid surface-0 to surface-3 (DH-12)', () => {
    const theme = readFileSync(fileURLToPath(new URL('../../../tokens/src/theme.css', import.meta.url)), 'utf8');
    const declared = (name: string) => new RegExp(`${name}:\\s*([^;]+);`).exec(theme)?.[1]?.trim();
    // Resolve a token through its var() aliases down to a plain hex value; anything else cannot be measured here.
    const hex = (name: string): string => {
      let value = declared(name);
      for (let hops = 0; hops < 6 && value?.startsWith('var(') === true; hops += 1) {
        value = declared(/^var\((--[\w-]+)\)$/.exec(value)?.[1] ?? '');
      }
      expect(value, `${name} must resolve to a plain hex colour`).toMatch(/^#[0-9A-Fa-f]{6}$/);
      return value ?? '';
    };
    const luminance = (colour: string) => {
      const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((start) => {
        const channel = Number.parseInt(colour.slice(start, start + 2), 16) / 255;
        return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
    };
    const contrast = (foreground: string, background: string) => {
      const [light = 0, dark = 0] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
      return (light + 0.05) / (dark + 0.05);
    };
    // The colour utilities of the term and the value recipes: a text-* utility whose token is a colour, not a size.
    const owned = [
      ...new Set(
        [detailHeaderTermVariants(), detailHeaderValueVariants()]
          .flatMap((classes) => classes.split(' '))
          .filter((token) => token.startsWith('text-'))
          .map((token) => token.slice('text-'.length))
          .filter((name) => declared(`--color-${name}`) !== undefined && declared(`--text-${name}`) === undefined)
      )
    ].sort();
    expect(owned).toEqual(['fg-default', 'fg-muted']);
    const expected: Record<string, number[]> = {
      'fg-default': [18.26, 17.02, 15.5, 13.55],
      'fg-muted': [7.17, 6.69, 6.09, 5.32]
    };
    for (const name of owned) {
      const foreground = hex(`--color-${name}`);
      for (const [tone, surface] of ['surface-0', 'surface-1', 'surface-2', 'surface-3'].entries()) {
        const ratio = contrast(foreground, hex(`--color-${surface}`));
        expect(ratio, `${name} on ${surface}`).toBeGreaterThanOrEqual(4.5);
        // The figures of the approved spec, computed here from the resolved tokens, to two decimals.
        expect(ratio, `${name} on ${surface}`).toBeCloseTo(expected[name]?.[tone] ?? 0, 2);
      }
    }
  });

  it('emits every Pagination recipe utility with its token declaration, in the right media block, and no rule for its marker (#571, E1)', () => {
    const escapeClass = (token: string) => `.${token.replace(/[^\w-]/g, (character) => `\\${character}`)}`;
    // Split a class name into its variants and its base utility at the top-level colons only: the arbitrary values
    // `[background:var(…)]` and `(length:--focus-width)` keep their own colon.
    const splitVariants = (token: string) => {
      const parts: string[] = [];
      let depth = 0;
      let start = 0;
      for (const [index, character] of [...token].entries()) {
        if (character === '[' || character === '(') {
          depth += 1;
        } else if (character === ']' || character === ')') {
          depth -= 1;
        } else if (character === ':' && depth === 0) {
          parts.push(token.slice(start, index));
          start = index + 1;
        }
      }
      // The last segment is the base utility; everything before it is a variant.
      parts.push(token.slice(start));
      return parts;
    };
    // How the installed optimizer serializes each variant: a selector suffix, a media block, or both.
    const variantShape: Record<string, { suffix?: string; media?: string }> = {
      hover: { suffix: ':hover', media: '(hover: hover)' },
      'focus-visible': { suffix: ':focus-visible' },
      'aria-[current=page]': { suffix: '[aria-current="page"]' },
      'data-[disabled]': { suffix: '[data-disabled]' },
      rtl: { suffix: ':where(:dir(rtl), [dir="rtl"], [dir="rtl"] *)' },
      'forced-colors': { media: '(forced-colors: active)' },
      'pointer-coarse': { media: '(pointer: coarse)' },
      'motion-reduce': { media: '(prefers-reduced-motion: reduce)' }
    };
    // The focus ring is the system token, resolved inline by the installed utility: derive it from theme.css.
    const theme = readFileSync(fileURLToPath(new URL('../../../tokens/src/theme.css', import.meta.url)), 'utf8');
    const focusRing = /--shadow-focus:\s*([^;]+);/.exec(theme)?.[1]?.trim();
    expect(focusRing, '--shadow-focus must exist in theme.css').toBeDefined();
    const tokenRing = (focusRing ?? '')
      .split(/\s*,\s*/)
      .map((layer) =>
        layer.replace(
          /(#[0-9A-Fa-f]{3,8}|var\(--[\w-]+\))$/,
          (color) => `var(--tw-shadow-color, ${color.startsWith('#') ? color.toLowerCase() : color})`
        )
      )
      .join(', ');
    const space = (step: string) => `var\\(--space-${step}[,)]`;
    const rows: readonly (readonly [token: string, declaration: RegExp])[] = [
      ['m-0', new RegExp(`margin:\\s*${space('0')}`)],
      ['p-0', new RegExp(`padding:\\s*${space('0')}`)],
      ['list-none', /list-style-type:\s*none/],
      ['flex', /display:\s*flex/],
      ['flex-wrap', /flex-wrap:\s*wrap/],
      ['items-center', /align-items:\s*center/],
      ['justify-center', /justify-content:\s*center/],
      ['gap-1', new RegExp(`gap:\\s*${space('1')}`)],
      ['gap-2', new RegExp(`gap:\\s*${space('2')}`)],
      ['box-border', /box-sizing:\s*border-box/],
      ['inline-flex', /display:\s*inline-flex/],
      ['min-h-10', new RegExp(`min-height:\\s*${space('10')}`)],
      ['min-w-10', new RegExp(`min-width:\\s*${space('10')}`)],
      ['rounded-md', /border-radius:\s*var\(--radius-md[,)]/],
      ['border', /border-width:\s*1px/],
      ['border-solid', /border-style:\s*solid/],
      ['border-transparent', /border-color:\s*(?:transparent|#0000(?:0000)?)/],
      ['px-2', new RegExp(`padding-inline:\\s*${space('2')}`)],
      ['pointer-coarse:min-h-14', new RegExp(`min-height:\\s*${space('14')}`)],
      ['pointer-coarse:min-w-14', new RegExp(`min-width:\\s*${space('14')}`)],
      ['font-display', /font-family:\s*var\(--font-display[,)]/],
      ['text-meta', /font-size:\s*var\(--text-meta[,)]/],
      ['text-meta', /line-height:[^;}]*--text-meta--line-height/],
      ['text-meta', /letter-spacing:[^;}]*--text-meta--letter-spacing/],
      ['text-meta', /font-weight:[^;}]*--text-meta--font-weight/],
      ['tabular-nums', /--tw-numeric-spacing:\s*tabular-nums/],
      ['uppercase', /text-transform:\s*uppercase/],
      ['text-fg-secondary', /color:\s*var\(--color-fg-secondary[,)]/],
      ['text-fg-muted', /color:\s*var\(--color-fg-muted[,)]/],
      ['no-underline', /text-decoration-line:\s*none/],
      ['transition-colors', /transition-property:\s*color,\s*background-color,\s*border-color/],
      ['duration-(--duration-fast)', /transition-duration:\s*var\(--duration-fast\)/],
      ['ease-(--ease-out)', /transition-timing-function:\s*var\(--ease-out\)/],
      ['motion-reduce:transition-none', /transition-property:\s*none/],
      ['hover:bg-surface-2', /background-color:\s*var\(--color-surface-2[,)]/],
      ['hover:text-fg-default', /color:\s*var\(--color-fg-default[,)]/],
      ['aria-[current=page]:border-state-selected', /border-color:\s*var\(--color-state-selected[,)]/],
      [
        'aria-[current=page]:[background:var(--gradient-chip-active),var(--color-surface-1)]',
        /background:\s*var\(--gradient-chip-active\),\s*var\(--color-surface-1\)/
      ],
      ['aria-[current=page]:shadow-[var(--shadow-edge-strong)]', /--tw-shadow:\s*var\(--shadow-edge-strong\)/],
      ['aria-[current=page]:shadow-[var(--shadow-edge-strong)]', /box-shadow:[^;}]*var\(--tw-shadow\)/],
      ['aria-[current=page]:text-fg-default', /color:\s*var\(--color-fg-default[,)]/],
      ['focus-visible:outline-none', /outline-style:\s*none/],
      ['focus-visible:shadow-focus', new RegExp(`--tw-shadow:\\s*${tokenRing.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`)],
      ['focus-visible:shadow-focus', /box-shadow:[^;}]*var\(--tw-shadow\)/],
      [
        'aria-[current=page]:focus-visible:shadow-focus',
        new RegExp(`--tw-shadow:\\s*${tokenRing.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`)
      ],
      ['aria-[current=page]:focus-visible:shadow-focus', /box-shadow:[^;}]*var\(--tw-shadow\)/],
      ['forced-colors:focus-visible:outline-solid', /outline-style:\s*solid/],
      ['forced-colors:focus-visible:outline-(length:--focus-width)', /outline-width:\s*var\(--focus-width\)/],
      ['forced-colors:focus-visible:outline-[color:Highlight]', /outline-color:\s*highlight/i],
      ['forced-colors:aria-[current=page]:outline-solid', /outline-style:\s*solid/],
      ['forced-colors:aria-[current=page]:outline-(length:--focus-width)', /outline-width:\s*var\(--focus-width\)/],
      ['forced-colors:aria-[current=page]:outline-[color:Highlight]', /outline-color:\s*highlight/i],
      ['data-[disabled]:opacity-45', /opacity:\s*\.45/],
      ['rtl:rotate-180', /rotate:\s*180deg/]
    ];
    const recipe = new Set(
      [
        paginationVariants(),
        paginationListVariants(),
        paginationItemVariants(),
        paginationLinkVariants({ kind: 'page' }),
        paginationLinkVariants({ kind: 'step' }),
        paginationEllipsisVariants(),
        paginationPlaceholderVariants(),
        paginationIconVariants()
      ]
        .flatMap((classes) => classes.split(' '))
        .filter((token) => token !== 'eg-pagination')
    );
    // Completeness: a recipe utility without a row fails here, and so does a row without a recipe utility.
    expect([...recipe].sort()).toEqual([...new Set(rows.map(([token]) => token))].sort());
    for (const [token, declaration] of rows) {
      const variants = splitVariants(token).slice(0, -1);
      const selector = `${escapeClass(token)}${variants.map((variant) => variantShape[variant]?.suffix ?? '').join('')}`;
      for (const variant of variants) {
        expect(variantShape[variant], `${token}: unknown variant ${variant}`).toBeDefined();
      }
      const media = variants.map((variant) => variantShape[variant]?.media).filter((query) => query !== undefined);
      expect(media.length, `${token} sits in at most one media block`).toBeLessThanOrEqual(1);
      const source = media[0] === undefined ? css : mediaBlocks(media[0]).join('\n');
      expect(emitted(selector, source), `${token} (${selector})`).toMatch(declaration);
    }
    // No stylesheet: nothing in the compiled preview selects the stable marker.
    expect(css).not.toMatch(/\.eg-pagination\b/);
  });

  it('keeps the Pagination focus ring above the current-page shadow by specificity and the outline rules after outline-none (#571, E2)', () => {
    const plain = String.raw`.focus-visible\:shadow-focus:focus-visible`;
    const currentOnly = String.raw`.aria-\[current\=page\]\:shadow-\[var\(--shadow-edge-strong\)\][aria-current="page"]`;
    const compound = String.raw`.aria-\[current\=page\]\:focus-visible\:shadow-focus[aria-current="page"]:focus-visible`;
    // A plain aria utility ties with the focus rule, so only the compound rule is a guarantee that the ring wins.
    expect(specificity(currentOnly)).toBe(specificity(plain));
    expect(specificity(compound)).toBeGreaterThan(specificity(plain));
    expect(specificity(compound)).toBeGreaterThan(specificity(currentOnly));
    // The compound ring is the same token ring as the plain one, painted through the same box-shadow property.
    const ring = /--tw-shadow:\s*([^;]+);/;
    expect(ring.exec(emitted(compound))?.[1]).toBe(ring.exec(emitted(plain))?.[1]);
    expect(emitted(compound)).toMatch(/box-shadow:[^;}]*var\(--tw-shadow\)/);
    expect(emitted(currentOnly)).toMatch(/--tw-shadow:\s*var\(--shadow-edge-strong\)/);
    // The compound is also emitted last, so the ring would win even a tie.
    expect(css.indexOf(compound)).toBeGreaterThan(css.indexOf(currentOnly));
    expect(css.indexOf(compound)).toBeGreaterThan(css.indexOf(plain));
    // The recipe pairs the compound with the plain ring, so both utilities are always emitted together.
    const link = paginationLinkVariants({ kind: 'page' }).split(/\s+/);
    expect(link).toContain('focus-visible:shadow-focus');
    expect(link).toContain('aria-[current=page]:focus-visible:shadow-focus');
    // Forced colours: the outline rules share the specificity of `outline-none` while focused, so they must come after.
    const none = css.indexOf(String.raw`.focus-visible\:outline-none:focus-visible`);
    expect(none).toBeGreaterThanOrEqual(0);
    const forcedFocus = String.raw`.forced-colors\:focus-visible\:outline-solid:focus-visible`;
    expect(specificity(forcedFocus)).toBe(specificity(String.raw`.focus-visible\:outline-none:focus-visible`));
    for (const selector of [
      forcedFocus,
      String.raw`.forced-colors\:focus-visible\:outline-\(length\:--focus-width\):focus-visible`,
      String.raw`.forced-colors\:focus-visible\:outline-\[color\:Highlight\]:focus-visible`
    ]) {
      expect(css.indexOf(selector), selector).toBeGreaterThan(none);
    }
    // The forced-colours rules live inside the forced-colors block and nowhere else.
    expect(mediaBlocks('(forced-colors: active)').join('\n')).toContain(forcedFocus);
    // The current page keeps its own paint while hovered: the hover background is emitted before it and ties it.
    const hover = String.raw`.hover\:bg-surface-2:hover`;
    const currentBackground = String.raw`.aria-\[current\=page\]\:\[background\:var\(--gradient-chip-active\)\,var\(--color-surface-1\)\][aria-current="page"]`;
    expect(specificity(currentBackground)).toBe(specificity(hover));
    expect(css.indexOf(currentBackground)).toBeGreaterThan(css.indexOf(hover));
    // Every other state rule outranks its rest rule outright: the current page text, border and ring.
    expect(
      specificity(String.raw`.aria-\[current\=page\]\:border-state-selected[aria-current="page"]`)
    ).toBeGreaterThan(specificity('.border-transparent'));
    expect(specificity(String.raw`.aria-\[current\=page\]\:text-fg-default[aria-current="page"]`)).toBeGreaterThan(
      specificity('.text-fg-secondary')
    );
  });

  it('emits every Grid utility with its declaration, the collapse rules inside their inclusive media blocks, and no rule for its markers (#395, E1)', () => {
    for (const count of [1, 2, 3, 4, 12] as const) {
      expect(gridVariants({ columnCount: count }).split(/\s+/), `columnCount ${count}`).toContain(`grid-cols-${count}`);
      expect(rule(`.grid-cols-${count}`), `grid-cols-${count}`).toMatch(
        new RegExp(`grid-template-columns:\\s*repeat\\(${count},\\s*minmax\\(0,\\s*1fr\\)\\)`)
      );
    }
    expect(rule('.grid')).toMatch(/display:\s*grid/);
    expect(rule('.min-w-0')).toMatch(/min-width:\s*(?:0\b|var\(--space-0[,)])/);
    for (const gap of [0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 12, 14, 16, 20, 24] as const) {
      expect(gridVariants({ gap }).split(/\s+/), `gap ${gap}`).toContain(`gap-${gap}`);
      expect(rule(`.gap-${gap}`), `gap-${gap}`).toMatch(new RegExp(`gap:\\s*var\\(--space-${gap}[,)]`));
    }
    for (const [alignItems, declaration] of [
      ['start', 'flex-start'],
      ['center', 'center'],
      ['end', 'flex-end'],
      ['stretch', 'stretch'],
      ['baseline', 'baseline']
    ] as const) {
      expect(gridVariants({ alignItems }).split(/\s+/), alignItems).toContain(`items-${alignItems}`);
      expect(rule(`.items-${alignItems}`), `items-${alignItems}`).toMatch(
        new RegExp(`align-items:\\s*${declaration}\\s*(?:;|$)`)
      );
    }
    for (const span of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const) {
      expect(gridItemVariants({ span }).split(/\s+/), `span ${span}`).toContain(`col-span-${span}`);
      expect(rule(`.col-span-${span}`), `col-span-${span}`).toMatch(
        new RegExp(`grid-column:\\s*span ${span} / span ${span}`)
      );
    }
    for (const rowSpan of [1, 2, 3, 4] as const) {
      expect(gridItemVariants({ rowSpan }).split(/\s+/), `rowSpan ${rowSpan}`).toContain(`row-span-${rowSpan}`);
      expect(rule(`.row-span-${rowSpan}`), `row-span-${rowSpan}`).toMatch(
        new RegExp(`grid-row:\\s*span ${rowSpan} / span ${rowSpan}`)
      );
    }
    // Each threshold lives in its own inclusive block (the optimizer's `max-width` form): the column count falls to
    // one and the child placement resets.
    for (const threshold of [860, 1080] as const) {
      const tokens = gridVariants({ collapseBelow: threshold })
        .split(/\s+/)
        .filter((token) => token.includes('@media'));
      expect(tokens, `collapse ${threshold}`).toHaveLength(3);
      const blocks = mediaBlocks(inclusiveQuery(threshold)).join('\n');
      const token = (ending: string) => {
        const found = tokens.find((candidate) => candidate.endsWith(ending));
        expect(found, `${threshold} ${ending}`).toBeDefined();
        return found ?? '';
      };
      expect(rule(classSelector(token(':grid-cols-1')), blocks)).toMatch(
        /grid-template-columns:\s*repeat\(1,\s*minmax\(0,\s*1fr\)\)/
      );
      expect(rule(`${classSelector(token(':col-auto'))} > *`, blocks)).toMatch(/grid-column:\s*auto/);
      expect(rule(`${classSelector(token(':row-auto'))} > *`, blocks)).toMatch(/grid-row:\s*auto/);
    }
    // The markers are public hooks, not styling hooks: nothing is emitted for them.
    expect(css).not.toMatch(/\.eg-grid(?:-item)?\s*[,{]/);
  });

  it('keeps the Grid collapse after every span rule at no lower specificity, only inside inclusive queries, and can fail when reordered (#395, E2)', () => {
    expect(gridCollapseCascadeProblems(css)).toEqual([]);
    // Every emission of a Grid collapse selector sits inside its own inclusive block, never under an exclusive query.
    for (const threshold of [860, 1080] as const) {
      const inside = mediaBlocks(inclusiveQuery(threshold)).join('\n');
      const selectors = [
        ...gridResetSelectors(threshold),
        classSelector(`[@media(width<=${threshold}px)]:grid-cols-1`)
      ];
      for (const selector of selectors) {
        const everywhere = css.split(selector).length - 1;
        expect(everywhere, selector).toBeGreaterThan(0);
        expect(inside.split(selector).length - 1, `${selector} must only be emitted inside its inclusive query`).toBe(
          everywhere
        );
      }
    }
    // The resets and the spans are one class each, so their specificity ties and only the source order decides.
    for (const threshold of [860, 1080] as const) {
      for (const selector of gridResetSelectors(threshold)) {
        expect(specificity(selector), selector).toBe(specificity('.col-span-7'));
      }
    }
    // The check can fail: the same stylesheet with the 860px block moved before the first span rule must be rejected.
    const reset = gridResetSelectors(860)[0] ?? '';
    const blockStart = css.lastIndexOf(`@media ${inclusiveQuery(860)} {`, ruleIndex(css, reset));
    expect(blockStart).toBeGreaterThanOrEqual(0);
    let depth = 0;
    let blockEnd = css.indexOf('{', blockStart);
    do {
      depth += css[blockEnd] === '{' ? 1 : css[blockEnd] === '}' ? -1 : 0;
      blockEnd += 1;
    } while (depth > 0 && blockEnd < css.length);
    const block = css.slice(blockStart, blockEnd);
    const without = css.slice(0, blockStart) + css.slice(blockEnd);
    const firstSpan = ruleIndex(without, '.col-span-1');
    expect(firstSpan).toBeGreaterThanOrEqual(0);
    const reordered = `${without.slice(0, firstSpan)}${block}\n${without.slice(firstSpan)}`;
    expect(
      gridCollapseCascadeProblems(reordered).some((problem) => /is emitted before a span rule/.test(problem))
    ).toBe(true);
  });

  it('compiles the Gauge story example layouts without requiring production story scanning', () => {
    expect(rule('.flex')).toMatch(/display:\s*flex\s*;/);
    expect(rule('.flex-wrap')).toMatch(/flex-wrap:\s*wrap\s*;/);
    expect(rule('.items-start')).toMatch(/align-items:\s*flex-start\s*;/);
    expect(rule('.gap-4')).toMatch(/gap:\s*var\(--space-4\)\s*;/);
    expect(css).not.toMatch(/@(reference|source|tailwind)\b/);
  });

  it('compiles the first molecule source with snap, dragging, token gap and slide-focus utilities', () => {
    expect(rule('.basis-full')).toMatch(/flex-basis:\s*100%/);
    expect(rule('.snap-center')).toMatch(/scroll-snap-align:\s*center/);
    expect(rule('.scroll-auto')).toMatch(/scroll-behavior:\s*auto/);
    expect(rule('.gap-7')).toMatch(/gap:\s*var\(--space-7[,)]/);
    expect(css).toContain(String.raw`.group-data-\[state\=dragging\]\:snap-none`);
    expect(css).toContain(String.raw`.group-data-\[state\=dragging\]\:cursor-grabbing`);
    expect(css).toContain(String.raw`.focus-visible\:shadow-\[var\(--shadow-focus\)\]`);
    expect(css).not.toMatch(/\.eg-carousel[^{]*\{/);
  });

  it('compiles SelectTile text-only logical clearance and content layout utilities', () => {
    expect(rule('.gap-1')).toMatch(/gap:\s*var\(--space-1[,)]/);
    expect(rule('.p-3')).toMatch(/padding:\s*var\(--space-3[,)]/);
    expect(rule('.pe-7')).toMatch(/padding-inline-end:\s*var\(--space-7[,)]/);
    expect(rule('.justify-center')).toMatch(/justify-content:\s*center/);
    expect(rule('.self-start')).toMatch(/align-self:\s*flex-start/);
    expect(rule('.px-1')).toMatch(/padding-inline:\s*var\(--space-1[,)]/);
    expect(rule('.min-h-14')).toMatch(/min-height:\s*(?:var\(--space-14[,)]|calc\(var\(--space-1\)\s*\*\s*14\))/);
    expect(rule('.wrap-anywhere')).toMatch(/overflow-wrap:\s*anywhere/);
  });

  it('compiles Carousel full-width scrolling, scrollbar hiding and inset focus utilities', () => {
    expect(rule('.gap-0')).toMatch(/gap:\s*var\(--space-0[,)]/);
    expect(rule('.p-0')).toMatch(/padding:\s*var\(--space-0[,)]/);
    expect(rule('.overflow-x-auto')).toMatch(/overflow-x:\s*auto/);
    expect(rule(String.raw`.\[scrollbar-width\:none\]`)).toMatch(/scrollbar-width:\s*none/);
    const webkit = css.indexOf(String.raw`.\[\&\:\:-webkit-scrollbar\]\:hidden`);
    expect(webkit).toBeGreaterThanOrEqual(0);
    expect(css.slice(webkit, webkit + 250)).toMatch(/::-webkit-scrollbar[\s\S]*display:\s*none/);
    expect(rule('.focus-visible\\:-outline-offset-\\(--focus-width\\):focus-visible')).toMatch(
      /outline-offset:\s*calc\(var\(--focus-width\)\s*\*\s*-1\)/
    );
    for (const selector of [
      String.raw`.focus-visible\:outline-solid`,
      String.raw`.focus-visible\:outline-\(length\:--focus-width\)`,
      String.raw`.focus-visible\:outline-focus-ring`
    ]) {
      expect(css).toContain(selector);
    }
  });

  it('emits the Carousel rail mask and scroll-linked 3D utilities (#731)', () => {
    expect(css).toMatch(
      /mask-image:\s*var\(--mask-pulso-rail-edge,\s*linear-gradient\(90deg,\s*transparent,\s*var\(--color-primitive-black\)\s+12%,\s*var\(--color-primitive-black\)\s+88%,\s*transparent\)\)/
    );
    expect(emitted(String.raw`.focus-within\:mask-none:focus-within`)).toMatch(/mask-image:\s*none/);
    expect(emitted(String.raw`.perspective-\[1400px\]`)).toMatch(/perspective:\s*1400px/);
    expect(emitted('.transform-3d')).toMatch(/transform-style:\s*preserve-3d/);
    expect(css).toMatch(
      /transform:\s*translateZ\(calc\(var\(--eg-rail-ad\)\s*\*\s*-120px\)\)\s*rotateY\(calc\(var\(--eg-rail-d\)\s*\*\s*-14deg\)\)/
    );
    expect(css).toMatch(/opacity:\s*calc\(1\s*-\s*var\(--eg-rail-ad\)\s*\*\s*0?\.45\)/);
    expect(css).toMatch(/filter:\s*brightness\(calc\(1\s*-\s*var\(--eg-rail-ad\)\s*\*\s*0?\.35\)\)/);
  });

  it('compiles the Carousel current-slide emphasis from existing tokens, painted only under aria-current', () => {
    // Reserved frame and glow room: geometry from the spacing and radius tokens.
    expect(rule('.px-6')).toMatch(/padding-inline:\s*var\(--space-6[,)]/);
    expect(rule('.pt-5')).toMatch(/padding-top:\s*var\(--space-5[,)]/);
    expect(rule('.pb-7')).toMatch(/padding-bottom:\s*var\(--space-7[,)]/);
    expect(rule('.p-2')).toMatch(/padding:\s*var\(--space-2[,)]/);
    expect(rule('.rounded-xl')).toMatch(/border-radius:\s*var\(--radius-xl[,)]/);
    expect(rule('.border')).toMatch(/border-width:\s*1px/);
    expect(rule('.border-solid')).toMatch(/border-style:\s*solid/);
    expect(rule('.border-transparent')).toMatch(/border-color:\s*(?:transparent|#0000(?:0000)?)/);
    // Brand border and glow exist only behind [aria-current="true"]; no unscoped rule is ever emitted.
    const border = String.raw`.aria-\[current\=true\]\:border-border-brand`;
    const glow = String.raw`.aria-\[current\=true\]\:shadow-\[var\(--shadow-glow-base\)\]`;
    expect(rule(`${border}[aria-current="true"]`)).toMatch(/border-color:\s*var\(--color-border-brand[,)]/);
    const glowRule = rule(`${glow}[aria-current="true"]`);
    expect(glowRule).toMatch(/--tw-shadow:\s*var\(--shadow-glow-base\)/);
    expect(glowRule).toMatch(/box-shadow:/);
    for (const selector of [border, glow]) {
      expect(css, selector).not.toMatch(new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*[,{]`));
    }
    // The token transition: instant on focus and removed under reduced motion.
    expect(rule('.transition-\\[border-color\\,box-shadow\\]')).toMatch(
      /transition-property:\s*border-color,\s*box-shadow/
    );
    expect(rule(String.raw`.duration-\[var\(--duration-base\)\]`)).toMatch(
      /transition-duration:\s*var\(--duration-base\)/
    );
    // The optimizer merges this utility with its `ease-(--ease-out)` twin into one grouped selector.
    const ease = css.indexOf(String.raw`.ease-\[var\(--ease-out\)\]`);
    expect(ease).toBeGreaterThanOrEqual(0);
    expect(css.slice(ease, ease + 200)).toMatch(/\{[^}]*transition-timing-function:\s*var\(--ease-out\)/);
    expect(rule(String.raw`.focus-visible\:transition-none:focus-visible`)).toMatch(/transition-property:\s*none/);
    expect(
      rule(String.raw`.motion-reduce\:transition-none`, mediaBlocks('(prefers-reduced-motion: reduce)').join('\n'))
    ).toMatch(/transition-property:\s*none/);
    // Forced colours: a system-colour outline on the current slide only, inside the forced-colors media block.
    const forced = mediaBlocks('(forced-colors: active)').join('\n');
    for (const [utility, declaration] of [
      ['outline-solid', /outline-style:\s*solid/],
      [String.raw`outline-\(length\:--focus-width\)`, /outline-width:\s*var\(--focus-width\)/],
      [String.raw`outline-\[color\:Highlight\]`, /outline-color:\s*highlight/i]
    ] as const) {
      const selector = String.raw`.forced-colors\:aria-\[current\=true\]\:${utility}[aria-current="true"]`;
      expect(rule(selector, forced), selector).toMatch(declaration);
    }
    // The story host that the stories use for the poster-wide scenario.
    expect(rule(String.raw`.max-w-\[calc\(var\(--space-24\)\*4\)\]`)).toMatch(
      /max-width:\s*calc\(var\(--space-24\)\s*\*\s*4\)/
    );
    expect(rule('.w-full')).toMatch(/width:\s*100%/);
  });

  it('emits centered rail geometry from one token-backed basis and logical, non-empty bookends', () => {
    const track = carouselTrackVariants({ trackLayout: 'rail', variant: 'current-emphasis' }).split(/\s+/);
    const utility = (prefix: string) => {
      const match = track.find((name) => name.startsWith(prefix));
      expect(match, prefix).toBeDefined();
      return `.${match?.replace(/[^\w-]/g, '\\$&')}`;
    };
    const basis = rule(utility('[--eg-carousel-rail-basis:'));
    expect(basis).toMatch(/--eg-carousel-rail-basis:\s*min\(/);
    expect(basis).toContain('var(--space-20)');
    expect(basis).toContain('var(--space-24)');
    for (const edge of ['before', 'after']) {
      const selector = utility(`not-empty:${edge}:flex-`);
      const start = css.indexOf(selector);
      expect(start, selector).toBeGreaterThanOrEqual(0);
      const fragment = css.slice(start + selector.length, start + selector.length + 350);
      expect(fragment).toMatch(new RegExp(`^:not\\(\\*?:empty\\)::?${edge}`));
      const declaration = fragment.slice(fragment.indexOf('{'), fragment.indexOf('}'));
      expect(declaration).toMatch(/content:\s*var\(--tw-content\)/);
      expect(declaration).toMatch(/flex:\s*0 0 calc\([^;]*var\(--eg-carousel-rail-basis\)/);
    }
    const siblingGap = utility('[&>*+*]:ms-7');
    expect(emitted(`${siblingGap} > * + *`).replace(/\s/g, '')).toContain('margin-inline-start:var(--space-7)');
    expect(rule(String.raw`.basis-\(--eg-carousel-rail-basis\)`)).toMatch(
      /flex-basis:\s*var\(--eg-carousel-rail-basis\)/
    );
  });

  it('emits a distinct rail focus cue in forced colors without forcing color adjustment', () => {
    const source = mediaBlocks('(forced-colors: active)').join('\n');
    const focus = String.raw`.forced-colors\:focus-visible\:outline-offset-\(--focus-width\):focus-visible`;
    const currentFocus = String.raw`.forced-colors\:aria-\[current\=true\]\:focus-visible\:outline-\[color\:CanvasText\][aria-current="true"]:focus-visible`;
    expect(emitted(focus, source)).toMatch(/outline-offset:\s*var\(--focus-width\)/);
    expect(emitted(currentFocus, source)).toMatch(/outline-color:\s*canvastext/i);
    const slide = carouselSlideVariants({ trackLayout: 'rail', variant: 'current-emphasis' });
    expect(slide).toContain('forced-colors:aria-[current=true]:focus-visible:outline-[color:CanvasText]');
    expect(slide).not.toContain('forced-color-adjust');
  });

  it('keeps the Carousel focus ring above the glow by specificity, not by source order', () => {
    const plain = String.raw`.focus-visible\:shadow-\[var\(--shadow-focus\)\]:focus-visible`;
    const glowOnly = String.raw`.aria-\[current\=true\]\:shadow-\[var\(--shadow-glow-base\)\][aria-current="true"]`;
    const compound = String.raw`.aria-\[current\=true\]\:focus-visible\:shadow-\[var\(--shadow-focus\)\,var\(--shadow-glow-base\)\][aria-current="true"]:focus-visible`;
    // A plain aria utility ties with the focus rule, so only the compound rule is a guarantee.
    expect(specificity(glowOnly)).toBe(specificity(plain));
    expect(specificity(compound)).toBeGreaterThan(specificity(plain));
    expect(specificity(compound)).toBeGreaterThan(specificity(glowOnly));
    const layers = rule(compound);
    expect(layers).toMatch(/--tw-shadow:\s*var\(--shadow-focus\),\s*var\(--shadow-glow-base\)/);
    expect(layers).toMatch(/box-shadow:/);
    // The slide recipe pairs the compound with the plain ring, so both utilities are always emitted together.
    const slide = carouselSlideVariants({ trackLayout: 'default', variant: 'current-emphasis' }).split(/\s+/);
    expect(slide).toContain('focus-visible:shadow-[var(--shadow-focus)]');
    expect(slide).toContain('aria-[current=true]:focus-visible:shadow-[var(--shadow-focus),var(--shadow-glow-base)]');
  });

  it('keeps the Carousel emphasis track padding below the slide gap by more than the alignment tolerance (C1)', () => {
    const theme = readFileSync(fileURLToPath(new URL('../../../tokens/src/theme.css', import.meta.url)), 'utf8');
    const space = (step: string) => {
      const value = Number(new RegExp(`--space-${step}:\\s*([\\d.]+)px`).exec(theme)?.[1]);
      expect(Number.isFinite(value), `--space-${step} must be a pixel token`).toBe(true);
      return value;
    };
    const names = carouselTrackVariants({ trackLayout: 'default', variant: 'current-emphasis' }).split(/\s+/);
    const padding = names.find((name) => /^px-\d+$/.test(name));
    const gap = names.find((name) => /^gap-\d+$/.test(name));
    expect(padding, 'the variant must add a horizontal padding utility on the track').toBeDefined();
    expect(gap, 'the default track keeps its token gap').toBeDefined();
    const paddingStep = (padding ?? '').slice('px-'.length);
    const gapStep = (gap ?? '').slice('gap-'.length);
    // ALIGN_TOLERANCE in useCarousel.ts: alignment drift below 0.5px is ignored.
    expect(space(paddingStep) + 0.5).toBeLessThan(space(gapStep));
    expect(rule(`.${padding}`)).toMatch(new RegExp(`padding-inline:\\s*var\\(--space-${paddingStep}[,)]`));
    expect(rule(`.${gap}`)).toMatch(new RegExp(`gap:\\s*var\\(--space-${gapStep}[,)]`));
  });

  it('preserves the external font import in a valid position and the existing body token bindings', () => {
    const fonts = /@import\s+(?:url\()?['"]https:\/\/fonts\.googleapis\.com\/css2\?[^'"]+['"]\)?\s*;/.exec(css);
    expect(fonts, 'Google Fonts must remain imported, not silently dropped by compilation').not.toBeNull();
    if (!fonts) {
      throw new Error('Missing external font import');
    }
    // Only charset/layer statements may precede imports, never style rules or layer blocks.
    expect(isImportPreamble(css.slice(0, fonts.index))).toBe(true);
    for (const family of ['Barlow+Condensed', 'Barlow', 'JetBrains+Mono']) {
      expect(fonts[0]).toContain(`family=${family}:`);
    }
    const body = rule('body');
    expect(body).toMatch(/margin:\s*0\s*;/);
    expect(body).toMatch(/background:\s*var\(--color-bg-canvas\)\s*;/);
    expect(body).toMatch(/color:\s*var\(--color-fg-default\)\s*;/);
    expect(body).toMatch(/font-family:\s*var\(--font-sans\)\s*;/);
  });
});
