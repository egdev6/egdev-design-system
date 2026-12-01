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
   * Nonblank full visible link name, also used as its accessible name.
   * @control text
   */
  label: string;
  /**
   * BCP 47 language tag of the visible label, passed through for pronunciation.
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
   * @controlReason ReactNode artwork is not a scalar control; see Bilingual and TextOnly.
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
};

export const languageSwitcherVariants = cva('eg-language-switcher w-fit min-w-0 max-w-full');
export const languageSwitcherListVariants = cva('m-0 list-none p-1');
export const languageSwitcherItemVariants = cva('min-w-0 max-w-full');
export const languageSwitcherLinkVariants = cva('group/language-link max-w-full');
export const languageSwitcherLabelVariants = cva('inline-flex min-w-14 items-center justify-center gap-1');
export const languageSwitcherTextVariants = cva(
  'min-w-0 whitespace-normal wrap-anywhere forced-colors:group-focus-visible/language-link:underline'
);
export const languageSwitcherCheckVariants = cva(
  'hidden size-3.5 shrink-0 group-aria-[current=true]/language-link:block'
);
