import { cva } from 'class-variance-authority';
import type { ComponentPropsWithoutRef, ReactNode } from 'react';

/** Passive scene. className supports outer placement only, not appearance overrides. */
export type ClosingProps = Omit<
  ComponentPropsWithoutRef<'div'>,
  'children' | 'id' | 'role' | 'style' | 'dangerouslySetInnerHTML' | 'title'
> & {
  /**
   * Main heading text. Supply trailing whitespace when the accent needs a separator.
   * @control text
   */
  title: string;
  /**
   * Heading rank chosen by the host.
   * @control select
   */
  level: 1 | 2 | 3 | 4 | 5 | 6;
  /**
   * Display recipe of the scene's own heading: `hero` (default) or the smaller `show` step, so a long
   * title can fit its column. Under the Pulso document register, Closing caps `show` at the display-show step.
   * Independent of `level`; the accent glows only with `hero`.
   * @default hero
   * @control select
   */
  titleVariant?: 'hero' | 'show';
  /**
   * Optional context above the heading.
   * @control text
   */
  eyebrow?: string;
  /**
   * Optional trailing highlighted heading text.
   * @control text
   */
  accent?: string;
  /**
   * Optional introductory paragraph.
   * @control text
   */
  lede?: string;
  /**
   * One to three independent, named CTA controls, wrapped in the order supplied. In Pulso, pass
   * iconPosition='start' on supplied Buttons with decorative icons. Consumers own targets and accessibility.
   * @control false
   * @controlReason ReactNode controls cannot be serialized; see the ThreeActions story.
   */
  children: ReactNode;
  /**
   * Optional decorative, non-focusable media; never interactive or the sole source of meaning.
   * @control false
   * @controlReason ReactNode media cannot be serialized; see the DecorativeMedia story.
   */
  media?: ReactNode;
  /** Native heading ID, supplied uniquely by the host for its section label. */
  id?: string;
};

export const closingVariants = cva(
  'eg-closing box-border relative isolate w-full font-sans text-fg-default before:content-none'
);
export const closingGridVariants = cva('grid min-w-0 grid-cols-1 items-center gap-10', {
  variants: {
    // Two tracks only when media is supplied, so an absent slot leaves no empty column.
    media: {
      true: [
        'grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] [@media(width<=860px)]:grid-cols-1 [@media(width<=860px)]:gap-2',
        '[@media(width>860px)]:[:root[data-eg-register=pulso]_&]:gap-(--gap-pulso-closing-grid)'
      ],
      false: ''
    }
  },
  defaultVariants: { media: false }
});
export const closingCopyVariants = cva('min-w-0');
export const closingHeadingVariants = cva('mt-5 mb-7', {
  variants: {
    titleVariant: {
      hero: '',
      show: '[:root[data-eg-register=pulso]_&>.eg-heading]:[font-size:min(var(--text-title-show),var(--text-display-show))]'
    }
  }
});
export const closingLedeVariants = cva('m-0 max-w-[40ch] font-sans text-body-large text-fg-default wrap-break-word');
export const closingActionsVariants = cva('mt-8 flex flex-wrap gap-3');
export const closingMediaVariants = cva(
  'relative mx-auto aspect-square w-[min(100%,62vh)] min-w-0 [@media(width<=860px)]:order-first [@media(width<=860px)]:w-[min(100%,34svh,calc(var(--space-24)*4))]'
);
