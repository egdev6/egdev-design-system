import { cva } from 'class-variance-authority';
import type { ComponentPropsWithoutRef } from 'react';

/**
 * Native search launcher. Activation only requests search: the host owns the palette, its
 * shortcut registration and its dialog lifecycle. className supports root width, margins and
 * parent layout only, merged last with cn; appearance overrides are unsupported.
 * @classNameAllows width min-width max-width inline-size min-inline-size max-inline-size
 */
export type SearchTriggerProps = Omit<
  ComponentPropsWithoutRef<'button'>,
  'children' | 'type' | 'role' | 'aria-label' | 'aria-labelledby' | 'aria-pressed' | 'dangerouslySetInnerHTML'
> & {
  /**
   * Visible search label and accessible button name, also used in compact mode. A supplied
   * value must be non-empty.
   * @default Search…
   * @control text
   */
  label?: string;
  /**
   * Display-only keyboard hint shown in a decorative Kbd. Omitted unless the host supplies a
   * real binding; whitespace-only text is omitted too. It never registers a shortcut.
   * @control text
   */
  shortcut?: string;
  /**
   * Show only the search icon without changing the accessible name.
   * @default false
   * @control boolean
   */
  compact?: boolean;
};

/** Launcher layout over the Surface well recipe; resets every legacy .eg-search default. */
export const searchTriggerVariants = cva(
  [
    'eg-search inline-flex items-center gap-3 h-auto min-h-10 pointer-coarse:min-h-14 border-border-hairline-strong ps-3 pe-2 py-0 text-fg-muted font-sans text-label-default font-[var(--text-body-default--font-weight)] cursor-pointer',
    'transition-[border-color,color] duration-(--duration-fast) ease-(--ease-out) motion-reduce:transition-none',
    'enabled:hover:border-border-brand enabled:hover:text-fg-secondary focus-visible:outline-none focus-visible:shadow-focus',
    // #553: forced colors drops box-shadow, so a system-color line stands in for the focus indicator.
    'forced-colors:focus-visible:outline-solid forced-colors:focus-visible:outline-(length:--focus-width) forced-colors:focus-visible:outline-offset-(--focus-offset) forced-colors:focus-visible:outline-[color:Highlight]',
    'disabled:opacity-45 disabled:pointer-events-none disabled:cursor-not-allowed',
    '[:root[data-eg-register=pulso]_.eg-topbar_&]:bg-primitive-neutral-950',
    '[:root[data-eg-register=pulso]_.eg-topbar_&]:bg-none',
    '[:root[data-eg-register=pulso]_.eg-topbar_&]:border-border-subtle',
    '[:root[data-eg-register=pulso]_.eg-topbar_&]:text-primitive-neutral-500',
    '[:root[data-eg-register=pulso]_.eg-topbar_&]:shadow-none',
    '[:root[data-eg-register=pulso]_.eg-topbar_&]:enabled:hover:border-border-brand',
    '[:root[data-eg-register=pulso]_.eg-topbar_&]:enabled:hover:text-fg-secondary',
    '[:root[data-eg-register=pulso]_.eg-topbar_&]:focus-visible:shadow-focus',
    // Glass applies by default inside these gates (see Surface). Reduced transparency and forced colors
    // override on the same chain, so they share its specificity and are emitted later. Never negate the preference.
    '[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso][data-eg-pulso-glass=bounded]_.eg-topbar_&]:bg-[color:var(--color-bg-pulso-search)]',
    '[@media(prefers-reduced-transparency:reduce)]:[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso][data-eg-pulso-glass=bounded]_.eg-topbar_&]:bg-primitive-neutral-950',
    'forced-colors:[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso][data-eg-pulso-glass=bounded]_.eg-topbar_&]:bg-[color:ButtonFace]',
    'forced-colors:[@media(prefers-reduced-transparency:reduce)]:[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso][data-eg-pulso-glass=bounded]_.eg-topbar_&]:bg-[color:ButtonFace]',
    'forced-colors:[:root[data-eg-register=pulso]_.eg-topbar_&]:bg-[color:ButtonFace]',
    'forced-colors:[:root[data-eg-register=pulso]_.eg-topbar_&]:text-[color:ButtonText]',
    'forced-colors:[:root[data-eg-register=pulso]_.eg-topbar_&]:border-[color:ButtonText]',
    'forced-colors:[:root[data-eg-register=pulso]_.eg-topbar_&]:enabled:hover:text-[color:ButtonText]',
    'forced-colors:[:root[data-eg-register=pulso]_.eg-topbar_&]:enabled:hover:border-[color:ButtonText]',
    'forced-colors:[:root[data-eg-register=pulso]_.eg-topbar_&]:focus-visible:shadow-none',
    'forced-colors:[:root[data-eg-register=pulso]_.eg-topbar_&]:focus-visible:outline-solid',
    'forced-colors:[:root[data-eg-register=pulso]_.eg-topbar_&]:focus-visible:outline-(length:--focus-width)',
    'forced-colors:[:root[data-eg-register=pulso]_.eg-topbar_&]:focus-visible:outline-offset-(--focus-offset)',
    'forced-colors:[:root[data-eg-register=pulso]_.eg-topbar_&]:focus-visible:outline-[color:Highlight]'
  ],
  {
    variants: {
      compact: {
        false: 'min-w-48',
        true: 'min-w-0 w-10 pointer-coarse:w-14 p-0 justify-center'
      }
    },
    defaultVariants: { compact: false }
  }
);

/** Visible label part: never wraps. */
export const searchTriggerLabelVariants = cva('whitespace-nowrap');

/** Decorative trailing hint wrapper: logical margin pushes the unmodified Kbd to the end. */
export const searchTriggerHintVariants = cva('ms-auto');
