import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cleanup, render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it } from 'vitest';
import { Icon } from '../atoms/icon';
import { IconButton } from '../atoms/icon-button';
import type { IconButtonVariant } from '../atoms/icon-button/types';
import { beats, buildProductionCss, declared, findEmitted } from './css-output';

// #698 S2. Under the Pulso register the round outline IconButton paints Pulso `.hs` (pulso.html:669-673): a flat white
// .03 fill, a white .07 line, no sheen and no shadow; hover moves the line to red .45 and the fill to red .10. The
// Grafito recipe is untouched, so every added class is scoped to the Pulso document root and each state out-ranks
// the Grafito state rule it replaces. The translucent fills (glass) are covered by the gate table in
// pulso-glass-gate.css.test.ts.
const pulso = '[:root[data-eg-register=pulso]_&]';
const enabled = ':not([data-disabled])';
const rest = {
  border: `${pulso}:border-border-subtle`,
  fill: `${pulso}:bg-primitive-neutral-950`,
  sheen: `${pulso}:bg-none`,
  shadow: `${pulso}:[box-shadow:none]`,
  focus: `${pulso}:focus-visible:[box-shadow:var(--shadow-focus)]`
};
const states = {
  hoverBorder: `[:root[data-eg-register=pulso]_&${enabled}:hover]:border-border-brand`,
  hoverFill: `[:root[data-eg-register=pulso]_&${enabled}:hover:not(:active)]:bg-primitive-neutral-950`,
  hoverShadow: `[:root[data-eg-register=pulso]_&${enabled}:hover:not(:focus-visible):not(:active)]:[box-shadow:none]`,
  pressedFill: `[:root[data-eg-register=pulso]_&${enabled}:active]:bg-primitive-neutral-950`
};
// The Grafito outline recipe as shipped before #698; Pulso adds classes, never edits these.
const grafito = [
  'border',
  'rounded-full',
  'border-border-hairline-strong',
  'bg-surface-1',
  'bg-[image:var(--gradient-sheen)]',
  'shadow-[var(--shadow-edge),var(--shadow-elev-1)]',
  'text-fg-secondary',
  '[&:not([data-disabled]):hover]:border-border-brand',
  '[&:not([data-disabled]):hover:not(:active)]:bg-surface-2',
  '[&:not([data-disabled]):hover:not(:focus-visible):not(:active)]:shadow-[var(--shadow-edge-strong),var(--shadow-elev-1),var(--shadow-glow-base)]',
  '[&:not([data-disabled]):hover]:text-fg-default',
  '[&:not([data-disabled]):active]:bg-surface-3',
  '[&:not([data-disabled]):active:not(:focus-visible)]:shadow-btn-pressed'
];
const base = {
  hoverFill: grafito[8] ?? '',
  hoverGlow: grafito[9] ?? '',
  pressedFill: grafito[11] ?? '',
  pressedShadow: grafito[12] ?? '',
  focus: 'focus-visible:shadow-focus'
};

/** Classes the public component applies to its native button. */
function publicClasses(variant: IconButtonVariant): string[] {
  render(<IconButton label='GitHub' icon={<Icon name='github' />} variant={variant} size='lg' />);
  const classes = screen.getByRole('button', { name: 'GitHub' }).className.split(/\s+/);
  cleanup();
  return classes;
}

const theme = readFileSync(join(import.meta.dirname, '..', '..', '..', 'tokens', 'src', 'theme.css'), 'utf8');

let css: string;
beforeAll(async () => {
  css = await buildProductionCss();
}, 60_000);

// Tailwind resolves a theme color to `var(--token, fallback)`, so match the token reference, not the fallback.
const reference = (name: string) => new RegExp(`^var\\(--${name}[,)]`);

function rule(candidate: string) {
  const emitted = findEmitted(css, candidate);
  expect(emitted, `Missing compiled production rule ${candidate}`).toBeDefined();
  return emitted ?? { offset: 0, selector: '', conditions: [], declarations: '' };
}

describe('IconButton outline under the Pulso register (#698 S2)', () => {
  let outline: string[];
  beforeAll(() => {
    outline = publicClasses('outline');
  });

  it('paints the Pulso .hs rest state: white line, flat opaque-safe fill, no sheen, no shadow', () => {
    for (const candidate of Object.values(rest)) {
      expect(outline, candidate).toContain(candidate);
      expect(rule(candidate).selector.startsWith(':root[data-eg-register=pulso] &'), candidate).toBe(true);
      expect(rule(candidate).conditions, candidate).toEqual([]);
    }
    expect(declared(rule(rest.border).declarations, 'border-color')).toMatch(reference('color-border-subtle'));
    expect(declared(rule(rest.fill).declarations, 'background-color')).toMatch(
      reference('color-primitive-neutral-950')
    );
    expect(declared(rule(rest.sheen).declarations, 'background-image')).toBe('none');
    expect(declared(rule(rest.shadow).declarations, 'box-shadow')).toBe('none');
    expect(declared(rule(rest.focus).declarations, 'box-shadow')).toBe('var(--shadow-focus)');
  });

  it('takes the hover line to red .45, drops the glow and keeps the fill flat', () => {
    for (const candidate of Object.values(states)) {
      expect(outline, candidate).toContain(candidate);
      expect(rule(candidate).selector.startsWith(':root[data-eg-register=pulso] &'), candidate).toBe(true);
    }
    expect(declared(rule(states.hoverBorder).declarations, 'border-color')).toMatch(reference('color-border-brand'));
    expect(declared(rule(states.hoverFill).declarations, 'background-color')).toMatch(
      reference('color-primitive-neutral-950')
    );
    expect(declared(rule(states.hoverShadow).declarations, 'box-shadow')).toBe('none');
    expect(declared(rule(states.pressedFill).declarations, 'background-color')).toMatch(
      reference('color-primitive-neutral-950')
    );
  });

  it('out-ranks the Grafito state rules it replaces, and leaves press and focus feedback standing', () => {
    // Replaced: hover fill and glow, pressed fill.
    expect(beats(css, states.hoverFill, base.hoverFill)).toBe(true);
    expect(beats(css, states.hoverShadow, base.hoverGlow)).toBe(true);
    expect(beats(css, states.pressedFill, base.pressedFill)).toBe(true);
    // The hover line is the same brand line, restated above the Pulso rest line.
    expect(beats(css, states.hoverBorder, rest.border)).toBe(true);
    // Kept: the Material press shadow still beats the Pulso resting "no shadow".
    expect(beats(css, base.pressedShadow, rest.shadow)).toBe(true);
    // Restored: the Pulso resting "no shadow" must never remove the visible focus ring.
    expect(beats(css, rest.focus, rest.shadow)).toBe(true);
    expect(beats(css, rest.focus, base.focus)).toBe(true);
    // Negative controls: the ranking helper must also say no.
    expect(beats(css, rest.shadow, rest.focus)).toBe(false);
    expect(beats(css, base.hoverFill, states.hoverFill)).toBe(false);
  });

  it('fills bounded glass from the dedicated icon-button token, not a reused topic or chip token', () => {
    const fill =
      '[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso]_&:is([data-eg-pulso-glass=bounded],[data-eg-pulso-glass=bounded]_*)]:bg-[color:var(--color-bg-pulso-icon-button)]';
    expect(outline).toContain(fill);
    expect(rule(fill).selector.replaceAll(', ', ',')).toBe(
      ':root[data-eg-register=pulso] &:is([data-eg-pulso-glass=bounded],[data-eg-pulso-glass=bounded] *)'
    );
    expect(declared(rule(fill).declarations, 'background-color')).toBe('var(--color-bg-pulso-icon-button)');
    // The pair of reused tokens the first draft borrowed must not come back.
    expect(outline.join(' ')).not.toContain('--color-bg-pulso-topic');
    expect(outline.join(' ')).not.toContain('--color-bg-pulso-chip');
    // The token is declared once, in the Pulso scope only, with the white .03 value.
    const blocks = [...theme.matchAll(/:root\[data-eg-register="pulso"\][^{]*\{([^{}]*)\}/g)].map(
      (block) => block[1] ?? ''
    );
    expect(blocks.join('\n')).toMatch(/--color-bg-pulso-icon-button:\s*rgba\(255, 255, 255, \.03\);/);
    expect(blocks.reduce((text, block) => text.replace(block, ''), theme)).not.toContain(
      '--color-bg-pulso-icon-button'
    );
  });

  it('keeps the Grafito outline recipe and the other treatments unchanged', () => {
    // Every Grafito class is still applied, and nothing else is added outside the Pulso document root.
    for (const candidate of grafito) {
      expect(outline, candidate).toContain(candidate);
    }
    const known = new Set([...publicClasses('ghost'), ...grafito]);
    expect(
      outline.filter((candidate) => !known.has(candidate) && !candidate.includes('data-eg-register=pulso'))
    ).toEqual([]);
    expect(outline.some((candidate) => candidate.includes('data-eg-register=pulso'))).toBe(true);
    for (const variant of ['ghost', 'primary', 'secondary'] as const) {
      expect(publicClasses(variant).join(' '), variant).not.toContain('data-eg-register');
    }
  });
});
