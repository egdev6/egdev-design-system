import { cva } from 'class-variance-authority';
import type { ComponentPropsWithoutRef } from 'react';

export type AppIconSize = 'xs' | 'sm' | 'md' | 'lg';

type AppIconNativeProps = Omit<
  ComponentPropsWithoutRef<'span'>,
  | 'children'
  | 'role'
  | 'aria-label'
  | 'aria-labelledby'
  | 'aria-hidden'
  | 'tabIndex'
  | 'style'
  | 'dangerouslySetInnerHTML'
  | 'contentEditable'
  | 'onClick'
  | 'onKeyDown'
>;

/** Passive app identity. className supports outer margin, alignment and placement only. */
export type AppIconProps = AppIconNativeProps & {
  /**
   * Consumer-supplied app initials, rendered exactly as provided when the image is unavailable.
   * Supply one or two meaningful grapheme clusters, or three at size xs.
   * @control text
   */
  monogram: string;
  /**
   * Identity image source. Empty or whitespace-only values show the monogram instead.
   * @control text
   */
  src?: string;
  /**
   * Accessible app name. An absent or blank label makes the icon decorative.
   * @control text
   */
  label?: string;
  /**
   * Square frame size. The xs preset is 20px in Grafito and Pulso.
   * @control select
   * @default md
   */
  size?: AppIconSize;
};

export const appIconVariants = cva('eg-app-icon relative inline-grid shrink-0 place-items-center overflow-hidden', {
  variants: {
    size: {
      // Both documented spacing scales resolve this frame to 20px.
      xs: 'size-6.25 [:root[data-eg-register=pulso]_&]:size-5',
      sm: 'size-8',
      md: 'size-10',
      lg: 'size-12'
    }
  },
  defaultVariants: { size: 'md' }
});

export const appIconImageVariants = cva('size-full object-contain object-center');
export const appIconFallbackVariants = cva('grid size-full place-items-center font-sans text-fg-default', {
  variants: {
    size: { xs: 'text-micro', sm: 'text-label-default', md: 'text-body-default', lg: 'text-body-default' },
    compactTracking: { true: null, false: null }
  },
  compoundVariants: [
    { size: 'xs', compactTracking: false, class: 'tracking-[var(--text-label-default--letter-spacing)]' }
  ],
  defaultVariants: { size: 'md', compactTracking: false }
});
