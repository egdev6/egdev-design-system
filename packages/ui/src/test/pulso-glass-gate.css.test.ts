// @vitest-environment node
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { build } from 'vite';
import { beforeAll, describe, expect, it } from 'vitest';
import { pulsoNowTagVariants } from '../atoms/badge/types';
import { pulsoCtaVariants } from '../atoms/button/types';
import { pulsoStaticChipVariants } from '../atoms/chip/types';
import { iconButtonVariants } from '../atoms/icon-button/types';
import { photoFrameLabelVariants } from '../atoms/photo-frame/types';
import { searchTriggerVariants } from '../atoms/search-trigger/types';
import { articleFeatureBadgeVariants } from '../molecules/article-feature/types';
import { languageSwitcherLinkVariants, languageSwitcherVariants } from '../molecules/language-switcher/types';
import { listItemVariants } from '../molecules/list-item/types';
import { tipCardCapVariants } from '../molecules/tip-card/types';
import { blogGridRowVariants } from '../organisms/blog-grid/types';
import { sectionNavPanelVariants, sectionNavPillVariants } from '../organisms/section-nav/types';
import { topBarVariants } from '../organisms/top-bar/types';
import { pulsoGlassCardVariants } from '../primitives/surface/types';

// #698 S1. Every Pulso glass recipe applies by default inside its bounded / support gates. Browsers without
// `prefers-reduced-transparency` (Firefox) therefore get glass; where the feature exists, a mirrored override
// restores the opaque fallback, and forced colors keep system paint. Each override repeats the glass selector
// and variant chain, so it has the same specificity and Tailwind emits it after the glass rule; the rule for
// both preferences at once is emitted last, so system paint wins when both are active.
const REDUCED = '[@media(prefers-reduced-transparency:reduce)]';
const REDUCED_OR_FORCED = '[@media(prefers-reduced-transparency:reduce),(forced-colors:active)]';
const FORCED = 'forced-colors';
const BACKDROP = '[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]';
const COLOR_MIX = '[@supports_(color:color-mix(in_srgb,currentColor,transparent))]';
const ALPHA = '[@supports(background-color:rgba(0,0,0,.62))]';
const BOUND = ':is([data-eg-pulso-glass=bounded],[data-eg-pulso-glass=bounded]_*)';
const PULSO = ':root[data-eg-register=pulso]';
const BOUNDED_ROOT = ':root[data-eg-register=pulso][data-eg-pulso-glass=bounded]';

type Row = {
  /** Variant chain shared by the glass rule and its overrides. */
  chain: string;
  glass: string;
  /** Opaque value under reduced transparency; null when the preference leaves the glass value as is. */
  reduced: string | null;
  /** System value under forced colors. */
  forced: string;
};
type Recipe = { name: string; classes: string; rows: Row[] };

const same = (chain: string, glass: string, opaque: string): Row => ({ chain, glass, reduced: opaque, forced: opaque });

const cardGate = `${BACKDROP}:[${PULSO}_&${BOUND}]`;
const topBarGate = `${BACKDROP}:[${BOUNDED_ROOT}_&]:data-[state=glass]`;
const dockGate = `${BACKDROP}:[${BOUNDED_ROOT}_.eg-section-nav_&]`;
const dockHover = `${dockGate}:[&:is(:hover,:has(>_[data-state=open]))]`;
const listGate = `${BACKDROP}:[${PULSO}_&>a[data-variant=editorial][data-state=default]${BOUND}]`;
const listHover = `${BACKDROP}:[${PULSO}_&>a[data-variant=editorial][data-state=default]${BOUND}:hover]`;
const rowOwner = `&.eg-list-item[data-variant=editorial][data-state=default]${BOUND}`;
const buttonBound = `${BACKDROP}:[${PULSO}_&${BOUND}]`;
const enabled = '[&:not([aria-disabled=true]):not(:disabled):not(:active)]';
const glow = '[&:not([aria-disabled=true]):not(:disabled):not(:active):not(:focus-visible)]';
const button = `[${PULSO}_&]`;

const recipes: Recipe[] = [
  {
    name: 'Surface Pulso glass card',
    classes: pulsoGlassCardVariants({ hoverPaint: true }),
    rows: [
      {
        chain: cardGate,
        glass: 'bg-bg-glass',
        reduced: 'bg-primitive-neutral-950',
        forced: 'bg-[color:Canvas]'
      },
      same(cardGate, 'backdrop-blur-[var(--blur-glass)]', 'backdrop-filter-none'),
      same(cardGate, 'shadow-[var(--shadow-card)]', 'shadow-none'),
      same(`${cardGate}:hover`, 'shadow-[var(--shadow-glow-active)]', 'shadow-none')
    ]
  },
  {
    name: 'TopBar glass state',
    classes: topBarVariants(),
    rows: [
      {
        chain: topBarGate,
        glass: 'bg-[color:var(--color-surface-pulso-topbar)]',
        reduced: 'bg-primitive-neutral-950',
        forced: 'bg-[color:Canvas]'
      },
      same(
        topBarGate,
        '[backdrop-filter:blur(var(--blur-glass))_saturate(var(--saturation-pulso-topbar))]',
        '[backdrop-filter:none]'
      ),
      same(
        topBarGate,
        '[-webkit-backdrop-filter:blur(var(--blur-glass))_saturate(var(--saturation-pulso-topbar))]',
        '[-webkit-backdrop-filter:none]'
      )
    ]
  },
  {
    name: 'SearchTrigger in the TopBar',
    classes: searchTriggerVariants(),
    rows: [
      {
        chain: `${BACKDROP}:[${BOUNDED_ROOT}_.eg-topbar_&]`,
        glass: 'bg-[color:var(--color-bg-pulso-search)]',
        reduced: 'bg-primitive-neutral-950',
        forced: 'bg-[color:ButtonFace]'
      }
    ]
  },
  {
    name: 'SectionNav dock pill',
    classes: sectionNavPillVariants(),
    rows: [
      {
        chain: dockGate,
        glass: 'bg-[color:var(--color-surface-pulso-dock)]',
        reduced: 'bg-primitive-neutral-950',
        forced: 'bg-[color:Canvas]'
      },
      same(dockGate, '[backdrop-filter:blur(var(--blur-glass))]', '[backdrop-filter:none]'),
      same(dockGate, '[-webkit-backdrop-filter:blur(var(--blur-glass))]', '[-webkit-backdrop-filter:none]'),
      {
        chain: dockGate,
        glass: 'shadow-[var(--shadow-pulso-dock-elevation),var(--shadow-glow-base)]',
        reduced: 'shadow-[var(--shadow-pulso-dock-elevation)]',
        forced: 'shadow-none'
      },
      {
        chain: dockHover,
        glass: 'shadow-[var(--shadow-pulso-dock-elevation),var(--shadow-glow-active)]',
        reduced: 'shadow-[var(--shadow-pulso-dock-elevation)]',
        forced: 'shadow-none'
      }
    ]
  },
  {
    name: 'SectionNav dock list',
    classes: sectionNavPanelVariants(),
    rows: [
      {
        chain: `${BACKDROP}:[${BOUNDED_ROOT}_&.eg-popover]`,
        glass: 'bg-[color:var(--color-surface-pulso-dock-list)]',
        reduced: 'bg-primitive-neutral-950',
        forced: 'bg-[color:Canvas]'
      },
      same(
        `${BACKDROP}:[${BOUNDED_ROOT}_&.eg-popover]`,
        '[backdrop-filter:blur(var(--blur-glass))]',
        '[backdrop-filter:none]'
      ),
      same(
        `${BACKDROP}:[${BOUNDED_ROOT}_&.eg-popover]`,
        '[-webkit-backdrop-filter:blur(var(--blur-glass))]',
        '[-webkit-backdrop-filter:none]'
      )
    ]
  },
  {
    name: 'BlogGrid row link',
    classes: blogGridRowVariants(),
    rows: [
      {
        chain: listGate,
        glass: 'bg-[color:var(--color-surface-pulso-row)]',
        reduced: 'bg-primitive-neutral-950',
        forced: 'bg-[color:Canvas]'
      },
      {
        chain: listHover,
        glass: 'bg-[color:var(--color-surface-pulso-row-hover)]',
        reduced: 'bg-primitive-neutral-950',
        forced: 'bg-[color:Canvas]'
      },
      same(listGate, '[backdrop-filter:blur(var(--blur-glass))]', '[backdrop-filter:none]'),
      same(listGate, '[-webkit-backdrop-filter:blur(var(--blur-glass))]', '[-webkit-backdrop-filter:none]')
    ]
  },
  {
    name: 'ListItem editorial row',
    classes: listItemVariants({ editorialRow: true }),
    rows: [
      {
        chain: `${BACKDROP}:[${PULSO}_${rowOwner}]`,
        glass: 'bg-[color:var(--color-surface-pulso-row)]',
        reduced: 'bg-primitive-neutral-950',
        forced: 'bg-[color:Canvas]'
      },
      same(`${BACKDROP}:[${PULSO}_${rowOwner}]`, '[backdrop-filter:blur(var(--blur-glass))]', '[backdrop-filter:none]'),
      same(
        `${BACKDROP}:[${PULSO}_${rowOwner}]`,
        '[-webkit-backdrop-filter:blur(var(--blur-glass))]',
        '[-webkit-backdrop-filter:none]'
      ),
      {
        chain: `${BACKDROP}:[${PULSO}_${rowOwner}:is(a):hover]`,
        glass: 'bg-[color:var(--color-surface-pulso-row-hover)]',
        reduced: 'bg-primitive-neutral-950',
        forced: 'bg-[color:Canvas]'
      }
    ]
  },
  {
    name: 'PhotoFrame overlay caption plate',
    classes: photoFrameLabelVariants({ placement: 'overlay' }),
    rows: [
      {
        chain: `${ALPHA}:[${PULSO}_&]`,
        glass: '[background:var(--color-bg-pulso-photo-caption,var(--color-surface-2))]',
        reduced: '[background:var(--gradient-sheen)_var(--color-surface-2)]',
        forced: '[background:Canvas]'
      },
      same(`${ALPHA}:[${PULSO}_&]`, 'border-0', 'border'),
      same(`${ALPHA}:[${PULSO}_&]`, 'shadow-none', 'shadow-edge')
    ]
  },
  {
    // #698 S2: the Pulso .hs fills (rest: --color-bg-pulso-icon-button, owner decision L3); the opaque default
    // under them is the plain near-black rule.
    name: 'IconButton outline fills',
    classes: iconButtonVariants({ variant: 'outline' }),
    rows: [
      {
        chain: `${BACKDROP}:[${PULSO}_&${BOUND}]`,
        glass: 'bg-[color:var(--color-bg-pulso-icon-button)]',
        reduced: 'bg-primitive-neutral-950',
        forced: 'bg-[color:ButtonFace]'
      },
      {
        chain: `${BACKDROP}:[${PULSO}_&${BOUND}:not([data-disabled]):hover:not(:active)]`,
        glass: 'bg-bg-brand-subtle',
        reduced: 'bg-primitive-neutral-950',
        forced: 'bg-[color:ButtonFace]'
      }
    ]
  },
  {
    name: 'Button primary CTA hover glow',
    classes: pulsoCtaVariants({ variant: 'primary' }),
    rows: [same(`${button}:${glow}:hover`, '[box-shadow:var(--shadow-cta-hover)]', '[box-shadow:none]')]
  },
  {
    name: 'Button secondary',
    classes: pulsoCtaVariants({ variant: 'secondary' }),
    rows: [
      {
        chain: `${button}:${enabled}:hover`,
        glass: 'border-primitive-red-neon',
        reduced: null,
        forced: 'border-[color:ButtonText]'
      },
      {
        chain: buttonBound,
        glass: 'bg-alpha-red-12',
        reduced: 'bg-primitive-neutral-950',
        forced: 'bg-[color:ButtonFace]'
      },
      {
        chain: `${buttonBound}:[&:not([aria-disabled=true]):active]`,
        glass: 'bg-alpha-red-15',
        reduced: 'bg-primitive-neutral-950',
        forced: 'bg-[color:ButtonFace]'
      },
      {
        chain: `${buttonBound}:${enabled}:hover`,
        glass: 'bg-alpha-red-22',
        reduced: 'bg-primitive-neutral-950',
        forced: 'bg-[color:ButtonFace]'
      },
      same(`${buttonBound}:${glow}:hover`, '[box-shadow:var(--shadow-glow-base)]', '[box-shadow:none]')
    ]
  },
  {
    name: 'Chip static tags and topics',
    classes: pulsoStaticChipVariants(),
    rows: [
      {
        chain: String.raw`${BACKDROP}:[${PULSO}_&:where(.eg-project-card\_\_tags_*)${BOUND}]`,
        glass: 'bg-[color:var(--color-bg-pulso-chip)]',
        reduced: 'bg-primitive-neutral-950',
        forced: 'bg-[color:Canvas]'
      },
      {
        chain: `${BACKDROP}:[${PULSO}_&:where(.eg-notes>:first-child_*)${BOUND}]`,
        glass: 'bg-[color:var(--color-bg-pulso-topic)]',
        reduced: 'bg-primitive-neutral-950',
        forced: 'bg-[color:Canvas]'
      }
    ]
  },
  {
    name: 'Badge NowCard status tag',
    classes: pulsoNowTagVariants(),
    rows: [
      {
        chain: String.raw`${BACKDROP}:[${PULSO}_.eg-now-card\_\_badge_&${BOUND}]`,
        glass: 'bg-alpha-red-12',
        reduced: 'bg-primitive-neutral-950',
        forced: 'bg-[color:Canvas]'
      }
    ]
  },
  {
    name: 'TipCard overlay caption scrim',
    classes: tipCardCapVariants({ variant: 'overlay' }),
    rows: [
      same(
        `${COLOR_MIX}:[${PULSO}_&]`,
        '[--eg-tip-caption-scrim:color-mix(in_srgb,var(--color-primitive-black)_85%,transparent)]',
        '[--eg-tip-caption-scrim:initial]'
      ),
      same(
        `${COLOR_MIX}:[${PULSO}_&]:before`,
        'bg-[image:linear-gradient(transparent,var(--eg-tip-caption-scrim)_55%)]',
        'bg-none'
      )
    ]
  },
  {
    name: 'ArticleFeature generative cover badge',
    classes: articleFeatureBadgeVariants({ generative: true }),
    rows: [
      {
        chain: `${BACKDROP}:[${PULSO}_&${BOUND}]`,
        glass: 'bg-alpha-red-12',
        reduced: 'bg-primitive-neutral-950',
        forced: 'bg-[color:Canvas]'
      }
    ]
  },
  {
    name: 'LanguageSwitcher group',
    classes: languageSwitcherVariants(),
    rows: [
      {
        chain: `${BACKDROP}:[${PULSO}_&${BOUND}]`,
        glass: 'bg-[color:var(--color-bg-pulso-chip)]',
        reduced: 'bg-primitive-neutral-950',
        forced: 'bg-[color:Canvas]'
      }
    ]
  },
  {
    // #698 S5: the current language reads as the Pulso secondary style (red .12 fill).
    name: 'LanguageSwitcher current link',
    classes: languageSwitcherLinkVariants(),
    rows: [
      {
        chain: `${BACKDROP}:[${PULSO}_.eg-language-switcher_&[aria-current=true]${BOUND}]`,
        glass: 'bg-alpha-red-12',
        reduced: 'bg-primitive-neutral-950',
        forced: 'bg-[color:Canvas]'
      }
    ]
  }
];

// Named utilities used above; arbitrary `[property:value]` utilities derive their declaration.
const named: Record<string, RegExp> = {
  'bg-bg-glass': /background-color:\s*var\(--color-bg-glass[,)]/,
  'bg-primitive-neutral-950': /background-color:\s*var\(--color-primitive-neutral-950[,)]/,
  'bg-[color:Canvas]': /background-color:\s*Canvas/i,
  'bg-[color:ButtonFace]': /background-color:\s*ButtonFace/i,
  'bg-[color:var(--color-surface-pulso-topbar)]': /background-color:\s*var\(--color-surface-pulso-topbar\)/,
  'bg-[color:var(--color-bg-pulso-search)]': /background-color:\s*var\(--color-bg-pulso-search\)/,
  'bg-[color:var(--color-surface-pulso-dock)]': /background-color:\s*var\(--color-surface-pulso-dock\)/,
  'bg-[color:var(--color-surface-pulso-dock-list)]': /background-color:\s*var\(--color-surface-pulso-dock-list\)/,
  'bg-[color:var(--color-surface-pulso-row)]': /background-color:\s*var\(--color-surface-pulso-row\)/,
  'bg-[color:var(--color-surface-pulso-row-hover)]': /background-color:\s*var\(--color-surface-pulso-row-hover\)/,
  'bg-[color:var(--color-bg-pulso-chip)]': /background-color:\s*var\(--color-bg-pulso-chip\)/,
  'bg-[color:var(--color-bg-pulso-topic)]': /background-color:\s*var\(--color-bg-pulso-topic\)/,
  'bg-[color:var(--color-bg-pulso-icon-button)]': /background-color:\s*var\(--color-bg-pulso-icon-button\)/,
  'bg-alpha-red-12': /background-color:\s*var\(--color-alpha-red-12[,)]/,
  'bg-alpha-red-15': /background-color:\s*var\(--color-alpha-red-15[,)]/,
  'bg-alpha-red-22': /background-color:\s*var\(--color-alpha-red-22[,)]/,
  'bg-bg-brand-subtle': /background-color:\s*var\(--color-bg-brand-subtle[,)]/,
  'bg-none': /background-image:\s*none/,
  'bg-[image:linear-gradient(transparent,var(--eg-tip-caption-scrim)_55%)]':
    /background-image:\s*linear-gradient\(transparent,\s*var\(--eg-tip-caption-scrim\) 55%\)/,
  'backdrop-blur-[var(--blur-glass)]': /blur\(var\(--blur-glass\)\)/,
  'backdrop-filter-none': /backdrop-filter:\s*none/,
  'border-0': /border-width:\s*0/,
  border: /border-width:\s*1px/,
  'border-primitive-red-neon': /border-color:\s*var\(--color-primitive-red-neon[,)]/,
  'border-[color:ButtonText]': /border-color:\s*ButtonText/i,
  'shadow-none': /--tw-shadow:\s*0 0 #0000/,
  'shadow-edge': /--tw-shadow:\s*inset 0 1px 0 var\(--tw-shadow-color,\s*rgba\(255, 255, 255, 0\.07\)\)/,
  'shadow-[var(--shadow-card)]': /--tw-shadow:\s*var\(--shadow-card\)/,
  'shadow-[var(--shadow-glow-active)]': /--tw-shadow:\s*var\(--shadow-glow-active\)/,
  'shadow-[var(--shadow-pulso-dock-elevation)]': /--tw-shadow:\s*var\(--shadow-pulso-dock-elevation\);/,
  'shadow-[var(--shadow-pulso-dock-elevation),var(--shadow-glow-base)]':
    /--tw-shadow:\s*var\(--shadow-pulso-dock-elevation\),\s*var\(--shadow-glow-base\)/,
  'shadow-[var(--shadow-pulso-dock-elevation),var(--shadow-glow-active)]':
    /--tw-shadow:\s*var\(--shadow-pulso-dock-elevation\),\s*var\(--shadow-glow-active\)/
};

function declarationFor(utility: string): RegExp {
  const lookup = named[utility];
  if (lookup) {
    return lookup;
  }
  const arbitrary = /^\[(-{0,2}[a-z-]+):(.+)\]$/.exec(utility);
  if (!arbitrary?.[1] || !arbitrary[2]) {
    throw new Error(`No expected declaration for ${utility}`);
  }
  const value = arbitrary[2]
    .replaceAll('_', ' ')
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    .replace(/,/g, ',\\s*');
  return new RegExp(`${arbitrary[1]}:\\s*${value}`, 'i');
}

let css: string;

beforeAll(async () => {
  const result = await build({
    configFile: false,
    envDir: false,
    plugins: [tailwindcss({ optimize: false })],
    logLevel: 'warn',
    build: {
      write: false,
      minify: false,
      cssMinify: false,
      rolldownOptions: { input: fileURLToPath(new URL('../styles/compiled.css', import.meta.url)) }
    }
  });
  const assets = (Array.isArray(result) ? result : [result]).flatMap((output) =>
    'output' in output ? output.output : []
  );
  const stylesheet = assets.find((asset) => asset.type === 'asset' && asset.fileName.endsWith('.css'));
  if (stylesheet?.type !== 'asset') {
    throw new Error('Production UI CSS did not emit a stylesheet');
  }
  css = stylesheet.source.toString();
}, 60_000);

function closingBrace(opening: number) {
  let depth = 1;
  let cursor = opening + 1;
  for (; depth > 0 && cursor < css.length; cursor++) {
    depth += css[cursor] === '{' ? 1 : css[cursor] === '}' ? -1 : 0;
  }
  return cursor - 1;
}

function emitted(candidate: string) {
  const escaped = `.${candidate.replace(/[^\w-]/g, '\\$&')}`;
  const offset = css.indexOf(escaped);
  expect(offset, `Missing compiled production rule ${candidate}`).toBeGreaterThanOrEqual(0);
  const start = css.lastIndexOf('\n', offset) + 1;
  const opening = css.indexOf('{', offset);
  const selector = css
    .slice(start, opening)
    .trim()
    .replace(escaped, '&')
    .replaceAll('="pulso"', '=pulso')
    .replaceAll('="bounded"', '=bounded');
  const conditions = [...css.slice(0, start).matchAll(/^[\t ]*(@(?:media|supports)[^{}]+)\{/gm)]
    .filter((rule) => closingBrace(rule.index + rule[0].length - 1) > opening)
    .map((rule) => (rule[1] ?? '').replace(/\s/g, ''));
  return { offset, selector, conditions, declarations: css.slice(opening + 1, closingBrace(opening)) };
}

const hasPreference = (conditions: string[], preference: string) =>
  conditions.some((condition) => condition.startsWith('@media') && condition.includes(preference));

describe('Pulso glass gate (#698 S1)', () => {
  it('emits no negated reduced-transparency media query in the production stylesheet', () => {
    expect(css).not.toMatch(/\bnot\s*\(?\s*\(?\s*prefers-reduced-transparency/);
    expect(css).not.toMatch(/prefers-reduced-transparency:\s*no-preference/);
  });

  describe.each(recipes)('$name', ({ classes, rows }) => {
    const applied = classes.split(/\s+/);

    it.each(rows)(
      'applies glass without a preference wrapper, then restores opaque and system paint ($glass)',
      (row) => {
        const glass = `${row.chain}:${row.glass}`;
        expect(applied, glass).toContain(glass);
        const base = emitted(glass);
        expect(base.declarations).toMatch(declarationFor(row.glass));
        expect(hasPreference(base.conditions, 'prefers-reduced-transparency')).toBe(false);
        expect(hasPreference(base.conditions, 'forced-colors')).toBe(false);
        if (row.chain.includes('@supports')) {
          expect(base.conditions.some((condition) => condition.startsWith('@supports'))).toBe(true);
        }

        const system = `${FORCED}:${row.chain}:${row.forced}`;
        const bothPreferences = `${FORCED}:${REDUCED}:${row.chain}:${row.forced}`;
        const opaque = row.reduced === null ? null : `${REDUCED}:${row.chain}:${row.reduced}`;
        const merged = row.reduced === row.forced ? `${REDUCED_OR_FORCED}:${row.chain}:${row.forced}` : null;
        const overrides = merged ? [merged] : opaque === null ? [system] : [opaque, system, bothPreferences];

        for (const override of overrides) {
          expect(applied, override).toContain(override);
          const rule = emitted(override);
          // Same selector, so the same specificity; emitted later, so it wins the tie.
          expect(rule.selector, override).toBe(base.selector);
          expect(rule.offset, override).toBeGreaterThan(base.offset);
        }

        if (merged) {
          const rule = emitted(merged);
          expect(rule.declarations).toMatch(declarationFor(row.forced));
          expect(
            rule.conditions.some((condition) =>
              condition.startsWith('@media(prefers-reduced-transparency:reduce),(forced-colors:active)')
            )
          ).toBe(true);
          return;
        }
        const forcedRule = emitted(system);
        expect(forcedRule.declarations).toMatch(declarationFor(row.forced));
        expect(forcedRule.conditions).toContain('@media(forced-colors:active)');
        expect(hasPreference(forcedRule.conditions, 'prefers-reduced-transparency')).toBe(false);

        if (opaque !== null && row.reduced !== null) {
          const reducedRule = emitted(opaque);
          expect(reducedRule.declarations).toMatch(declarationFor(row.reduced));
          expect(reducedRule.conditions).toContain('@media(prefers-reduced-transparency:reduce)');
          expect(hasPreference(reducedRule.conditions, 'forced-colors')).toBe(false);
        }

        // Both preferences at once: system paint, emitted after both the opaque and the system rule.
        if (opaque !== null) {
          const both = emitted(bothPreferences);
          expect(both.declarations).toMatch(declarationFor(row.forced));
          expect(both.conditions).toEqual(
            expect.arrayContaining(['@media(forced-colors:active)', '@media(prefers-reduced-transparency:reduce)'])
          );
          expect(both.offset).toBeGreaterThan(forcedRule.offset);
          expect(both.offset).toBeGreaterThan(emitted(opaque).offset);
        }
      }
    );
  });
});
