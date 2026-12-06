import { cva } from 'class-variance-authority';
import type { ComponentPropsWithoutRef, ReactNode } from 'react';

/** One consumer-authored localized destination. Its URL is trusted and stays in the current browsing context. */
export type LanguageSwitcherItem = {
  /**
   * Native URL to the localized destination. The consumer owns alternate-page mapping.
   * @control text
   */
  href: string;
  /**
   * Nonblank full language name. It names the link even when visually hidden.
   * @control text
   */
  label: string;
  /**
   * BCP 47 language tag of the link label, passed through for pronunciation.
   * @control text
   */
  lang: string;
  /**
   * BCP 47 target resource language tag. When omitted, the anchor uses this item's lang.
   * @control text
   */
  hrefLang?: string;
  /**
   * Optional noninteractive decorative artwork. Never the sole identifier.
   * @control false
   * @controlReason ReactNode artwork is not a scalar control; see Bilingual, TextOnly and FlagsOnly.
   */
  icon?: ReactNode;
  /**
   * Mark the locale in use, not the current page. The host marks at most one item.
   * @control select
   */
  'aria-current'?: 'true';
};

/**
 * Named pair of native locale links. className supports outer margin, alignment and flex/grid placement
 * with recognized utility merge conflicts only. No part overrides, ref or asChild.
 */
export type LanguageSwitcherProps = Omit<
  ComponentPropsWithoutRef<'div'>,
  | 'children'
  | 'role'
  | 'aria-label'
  | 'aria-labelledby'
  | 'tabIndex'
  | 'style'
  | 'contentEditable'
  | 'dangerouslySetInnerHTML'
  | 'defaultValue'
  | 'onChange'
> & {
  /**
   * Localized, nonblank accessible name of the group.
   * @control text
   */
  label: string;
  /**
   * Ordered pair of distinct destinations. Invalid or ambiguous destination data renders no group.
   * @control false
   * @controlReason A tuple of structured destinations, optionally containing ReactNode artwork, is not a scalar control; see Bilingual and TextOnly.
   */
  items: readonly [LanguageSwitcherItem, LanguageSwitcherItem];
  /**
   * Visually hides both locale names without changing the links' accessible names, and omits the current check.
   * Supply decorative artwork for both destinations in this mode.
   * @control boolean
   * @default false
   */
  hideLabel?: boolean;
};

// Keep the Surface well outside Pulso. Use the same qualified fill gate as the static Pulso chip.
export const languageSwitcherVariants = cva([
  'eg-language-switcher w-fit min-w-0 max-w-full',
  '[:root[data-eg-register=pulso]_&]:bg-primitive-neutral-950',
  '[:root[data-eg-register=pulso]_&]:bg-none',
  '[:root[data-eg-register=pulso]_&]:border-border-subtle',
  '[:root[data-eg-register=pulso]_&]:shadow-none',
  // Glass applies by default inside these gates (see Surface). Reduced transparency and forced colors
  // override on the same chain, so they share its specificity and are emitted later. Never negate the preference.
  '[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso]_&:is([data-eg-pulso-glass=bounded],[data-eg-pulso-glass=bounded]_*)]:bg-[color:var(--color-bg-pulso-chip)]',
  '[@media(prefers-reduced-transparency:reduce)]:[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso]_&:is([data-eg-pulso-glass=bounded],[data-eg-pulso-glass=bounded]_*)]:bg-primitive-neutral-950',
  'forced-colors:[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso]_&:is([data-eg-pulso-glass=bounded],[data-eg-pulso-glass=bounded]_*)]:bg-[color:Canvas]',
  'forced-colors:[@media(prefers-reduced-transparency:reduce)]:[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso]_&:is([data-eg-pulso-glass=bounded],[data-eg-pulso-glass=bounded]_*)]:bg-[color:Canvas]',
  'forced-colors:[:root[data-eg-register=pulso]_&]:bg-[color:Canvas]',
  'forced-colors:[:root[data-eg-register=pulso]_&]:text-[color:CanvasText]',
  'forced-colors:[:root[data-eg-register=pulso]_&]:border-[color:CanvasText]'
]);
export const languageSwitcherListVariants = cva('m-0 list-none p-1');
export const languageSwitcherItemVariants = cva('min-w-0 max-w-full');

// Reset both links' warm paint and keep the independent focus cue. Only the native current option is painted:
// the Pulso secondary style (red .12 fill, red .45 border) with the white ink of Chip's current recipe.
export const languageSwitcherLinkVariants = cva(
  [
    'group/language-link max-w-full',
    '[:root[data-eg-register=pulso]_.eg-language-switcher_&]:bg-transparent',
    '[:root[data-eg-register=pulso]_.eg-language-switcher_&]:bg-none',
    '[:root[data-eg-register=pulso]_.eg-language-switcher_&]:border-border-subtle',
    '[:root[data-eg-register=pulso]_.eg-language-switcher_&]:shadow-none',
    '[:root[data-eg-register=pulso]_.eg-language-switcher_&:not([aria-current=true])]:hover:border-border-hairline-strong',
    '[:root[data-eg-register=pulso]_.eg-language-switcher_&[aria-current=true]]:bg-primitive-neutral-950',
    '[:root[data-eg-register=pulso]_.eg-language-switcher_&[aria-current=true]]:border-border-brand',
    // Glass applies by default inside these gates (see Surface). Reduced transparency and forced colors
    // override on the same chain, so they share its specificity and are emitted later. Never negate the preference.
    '[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso]_.eg-language-switcher_&[aria-current=true]:is([data-eg-pulso-glass=bounded],[data-eg-pulso-glass=bounded]_*)]:bg-alpha-red-12',
    '[@media(prefers-reduced-transparency:reduce)]:[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso]_.eg-language-switcher_&[aria-current=true]:is([data-eg-pulso-glass=bounded],[data-eg-pulso-glass=bounded]_*)]:bg-primitive-neutral-950',
    'forced-colors:[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso]_.eg-language-switcher_&[aria-current=true]:is([data-eg-pulso-glass=bounded],[data-eg-pulso-glass=bounded]_*)]:bg-[color:Canvas]',
    'forced-colors:[@media(prefers-reduced-transparency:reduce)]:[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso]_.eg-language-switcher_&[aria-current=true]:is([data-eg-pulso-glass=bounded],[data-eg-pulso-glass=bounded]_*)]:bg-[color:Canvas]',
    '[@media_(not_(forced-colors:active))]:[:root[data-eg-register=pulso]_.eg-language-switcher_&:focus-visible]:shadow-[var(--shadow-focus)]',
    'motion-reduce:[:root[data-eg-register=pulso]_.eg-language-switcher_&]:transition-none',
    'forced-colors:[:root[data-eg-register=pulso]_.eg-language-switcher_&]:bg-[color:Canvas]',
    'forced-colors:[:root[data-eg-register=pulso]_.eg-language-switcher_&[aria-current=true]]:bg-[color:Canvas]',
    'forced-colors:[:root[data-eg-register=pulso]_.eg-language-switcher_&]:text-[color:LinkText]',
    'forced-colors:[:root[data-eg-register=pulso]_.eg-language-switcher_&]:border-[color:CanvasText]',
    'forced-colors:[:root[data-eg-register=pulso]_.eg-language-switcher_&[aria-current=true]]:border-[color:CanvasText]',
    'forced-colors:[:root[data-eg-register=pulso]_.eg-language-switcher_&:not([aria-current=true])]:hover:border-[color:CanvasText]'
  ],
  {
    variants: {
      hideLabel: { true: 'min-w-14 justify-center' }
    }
  }
);
export const languageSwitcherLabelVariants = cva('inline-flex min-w-14 items-center justify-center gap-1');
export const languageSwitcherTextVariants = cva(null, {
  variants: {
    hideLabel: {
      false: 'min-w-0 whitespace-normal wrap-anywhere forced-colors:group-focus-visible/language-link:underline',
      true: 'sr-only'
    }
  },
  defaultVariants: { hideLabel: false }
});
export const languageSwitcherCheckVariants = cva(
  'hidden size-3.5 shrink-0 group-aria-[current=true]/language-link:block'
);
