import { cva } from 'class-variance-authority';
import type { ComponentPropsWithoutRef, ReactElement, ReactNode } from 'react';

/** Read-only slide content with a stable identity across reorders. No nested controls or autoplay. */
export type CarouselItem = {
  /**
   * Non-empty unique slide identity, not its numeric position.
   * @control text
   */
  value: string;
  /**
   * Non-empty accessible slide name, included in the position formatter.
   * @control text
   */
  label: string;
  /**
   * Read-only content; no links, controls, tab stops or automatically playing media.
   * @control false
   * @controlReason ReactNode is not serializable; see Default for Surface content.
   */
  children: ReactNode;
};

/** Independent localizable text keys; omitted or blank text uses its English fallback. */
export type CarouselMessages = {
  /**
   * Accessible name of the previous control.
   * @control text
   */
  previousSlide: string;
  /**
   * Accessible name of the next control.
   * @control text
   */
  nextSlide: string;
  /**
   * Carousel group role description, separate from its visible name.
   * @control text
   */
  carousel: string;
  /**
   * Slide group role description, separate from its position and name.
   * @control text
   */
  slide: string;
  /**
   * Keyboard instructions associated with the root and every slide.
   * @control text
   */
  instructions: string;
  /**
   * Empty collection text.
   * @control text
   */
  empty: string;
  /**
   * One-based position and item name; must return meaningful non-empty text.
   * @control false
   * @controlReason A formatter function is not serializable; see Localized.
   */
  position: (current: number, total: number, itemLabel: string) => string;
};

/**
 * Manual sequential navigation of read-only slides. Never drive periodic value changes to simulate
 * autoplay. className supports root width, margins and layout placement only, not internal paint.
 * No ref, asChild or imperative navigation API; do not switch control modes during an instance.
 * @classNameAllows width min-width max-width inline-size min-inline-size max-inline-size
 */
export type CarouselProps = Omit<
  ComponentPropsWithoutRef<'div'>,
  | 'children'
  | 'defaultValue'
  | 'onChange'
  | 'role'
  | 'aria-label'
  | 'aria-labelledby'
  | 'aria-roledescription'
  | 'tabIndex'
> & {
  /**
   * Ordered slides with non-empty unique values and names. Invalid collections render safely empty.
   * @control false
   * @controlReason Defined entries contain ReactNode content; see Default, Empty and DynamicItems.
   */
  items: CarouselItem[];
  /**
   * Non-empty visible and accessible collection name, without repeating its role description.
   * @control text
   */
  label: string;
  /**
   * Controlled accepted identity. Missing or unknown identities resolve to the first available item.
   * @control text
   */
  value?: string;
  /**
   * Initial uncontrolled identity; absence or an unknown identity resolves to the first item.
   * Later changes do not reset the current item.
   * @control text
   */
  defaultValue?: string;
  /**
   * One request for a changed identity per user navigation or settled scroll; never for prop updates.
   * @control false
   * @controlReason Callback functions are not serializable; see Controlled for acceptance and events.
   */
  onValueChange?: (value: string) => void;
  /**
   * Partial localizable dictionary. Each omitted or blank text falls back independently to English.
   * @control false
   * @controlReason The dictionary includes a formatter function; see Localized.
   */
  messages?: Partial<CarouselMessages>;
  /**
   * Track spacing and scrollbar presentation. `rail` centers the current item, can reveal neighbors and keeps the
   * platform scrollbar unless `hideScrollbar` is enabled. In Pulso, give the rail the available section width;
   * only its header and progress use the inset content row. `full-width` always hides the scrollbar with native
   * scrolling and inset focus. Only accepted rail navigation from previous/next or Arrow/Home/End keys scrolls
   * smoothly; it stays instant under reduced motion. Initial positioning and resize corrections stay instant.
   * @control select
   * @default default
   */
  trackLayout?: 'default' | 'full-width' | 'rail';
  /**
   * Fade both horizontal edges of the rail. The fade clears when the viewport contains focus, in forced colors
   * or when reduced transparency is requested. Ignored on other layouts.
   * @control boolean
   * @default false
   */
  fadeEdges?: boolean;
  /**
   * Hide the rail's native scrollbar without disabling scrolling or navigation. Ignored on other layouts.
   * @control boolean
   * @default false
   */
  hideScrollbar?: boolean;
  /**
   * Recede and turn non-current, unfocused posters in a 3D rail. Flat in reduced motion and forced colors.
   * Replaces the Pulso backing dimming, not the current-emphasis frame. Ignored on other layouts.
   * @control boolean
   * @default false
   */
  coverflow?: boolean;
  /**
   * Visual treatment of the slides. `current-emphasis` reserves a border and frames the current slide with a brand
   * border and glow. Without coverflow, the Pulso rail also dims neighboring TipCards' decorative backing, not their
   * artwork, labels or focus. `full-width` resolves to `default`.
   * @control select
   * @default default
   */
  variant?: 'default' | 'current-emphasis';
  /**
   * One named Link or Button after the controls, available with any layout even when empty. Omit it or pass `null`
   * or `false` for no slot. The consumer owns activation and focus if it disappears or becomes disabled.
   * @control false
   * @controlReason A React element cannot be configured with a serialized control; see RailWithAction.
   */
  actions?: ReactElement | null | false;
};

export const defaultCarouselMessages: CarouselMessages = {
  previousSlide: 'Previous slide',
  nextSlide: 'Next slide',
  carousel: 'carousel',
  slide: 'slide',
  instructions: 'Use Left and Right Arrow keys to change slide. Home and End go to the first and last slide.',
  empty: 'No slides',
  position: (current, total, itemLabel) => `${current} of ${total}: ${itemLabel}`
};

export const carouselVariants = cva('eg-carousel group min-w-0 flex flex-col gap-4 font-sans text-fg-default');
const pulsoRailRow = '[:root[data-eg-register=pulso]_&]:w-[calc(100%_-_min(50%,2*var(--gutter)))]';

export const carouselHeaderVariants = cva('flex flex-wrap items-center justify-between gap-4', {
  variants: {
    trackLayout: {
      default: '',
      'full-width': '',
      rail: [
        pulsoRailRow,
        '[:root[data-eg-register=pulso]_&]:self-center [:root[data-eg-register=pulso]_&]:max-w-(--content-max)'
      ]
    }
  },
  defaultVariants: { trackLayout: 'default' }
});
export const carouselLabelVariants = cva('font-display text-label-eyebrow uppercase text-fg-secondary');
export const carouselControlsVariants = cva('flex items-center gap-3');
export const carouselActionsVariants = cva('min-w-0 max-w-full');
export const carouselCounterVariants = cva('font-display text-meta tabular-nums text-fg-secondary');
export const carouselCurrentVariants = cva('text-fg-default');
const hiddenScrollbar = '[scrollbar-width:none] [&::-webkit-scrollbar]:hidden';

export const carouselRailFadeVariants = cva([
  'mask-[var(--mask-pulso-rail-edge,linear-gradient(90deg,transparent,var(--color-primitive-black)_12%,var(--color-primitive-black)_88%,transparent))]',
  'focus-within:mask-none [@media(prefers-reduced-transparency:reduce),(forced-colors:active)]:mask-none'
]);

export const carouselCoverflowViewportVariants = cva('min-w-0');
// Only the inner poster moves. The parent is the stable snap, focus and measurement box.
export const carouselCoverflowContentVariants = cva([
  'h-full transform-3d backface-hidden',
  '[:where(:not([aria-current=true]):not(:focus-within))>&]:transform-[translateZ(calc(var(--eg-rail-ad)*-120px))_rotateY(calc(var(--eg-rail-d)*-14deg))_scale(calc(1_-_var(--eg-rail-ad)*.1))]',
  '[:where(:not([aria-current=true]):not(:focus-within))>&]:opacity-[calc(1_-_var(--eg-rail-ad)*.45)]',
  '[:where(:not([aria-current=true]):not(:focus-within))>&_img]:[filter:brightness(calc(1_-_var(--eg-rail-ad)*.35))]',
  '[@media(prefers-reduced-motion:reduce),(forced-colors:active)]:transform-none [@media(prefers-reduced-motion:reduce),(forced-colors:active)]:opacity-100 [@media(prefers-reduced-motion:reduce),(forced-colors:active)]:[&_img]:filter-none'
]);

export const carouselTrackVariants = cva(
  'flex min-w-0 overflow-x-auto snap-x snap-mandatory scroll-auto group-data-[state=dragging]:snap-none group-data-[state=dragging]:cursor-grabbing',
  {
    variants: {
      trackLayout: {
        default: 'gap-7',
        'full-width': ['gap-0 p-0', hiddenScrollbar],
        // Keep the same symmetric endpoints in both registers. Pulso reserves inline room for the focus ring.
        rail: [
          '[--eg-carousel-rail-basis:min(calc(4*var(--space-20)),calc(100%_-_min(50%,var(--space-24))))] [&>*+*]:ms-7 not-empty:before:flex-[0_0_calc((100%_-_var(--eg-carousel-rail-basis))/2)] not-empty:after:flex-[0_0_calc((100%_-_var(--eg-carousel-rail-basis))/2)]',
          '[:root[data-eg-register=pulso]_&]:[--eg-carousel-rail-basis:min(var(--eg-carousel-poster-width,var(--size-pulso-rail-poster)),calc(100%_-_min(50%,var(--space-4))))]',
          '[@media(width<=700px)]:[:root[data-eg-register=pulso]_&]:[--eg-carousel-poster-width:var(--size-pulso-rail-poster-compact)]',
          '[@media(width>=961px)]:[:root[data-eg-register=pulso]_&]:[--eg-carousel-poster-width:var(--size-pulso-rail-poster-desktop)]',
          '[@media(width<=700px)]:[:root[data-eg-register=pulso]_&>*+*]:ms-4.5',
          '[@media(width<961px)]:[:root[data-eg-register=pulso]_&]:[padding-block:var(--space-7)_var(--space-10)]',
          '[@media(width>=961px)]:[:root[data-eg-register=pulso]_&]:[padding-block:var(--space-5)_var(--space-7)]'
        ]
      },
      variant: { default: '', 'current-emphasis': '' },
      hideScrollbar: { true: '', false: '' },
      coverflow: { true: '', false: '' }
    },
    // The old layout's padding never competes with emphasis padding and remains below the gap.
    compoundVariants: [
      { trackLayout: 'default', variant: 'default', class: 'p-2' },
      { trackLayout: 'default', variant: 'current-emphasis', class: 'px-6 pt-5 pb-7' },
      { trackLayout: 'rail', variant: 'default', class: 'py-4' },
      { trackLayout: 'rail', variant: 'current-emphasis', class: 'pt-6 pb-8' },
      { trackLayout: 'rail', hideScrollbar: true, class: hiddenScrollbar },
      {
        trackLayout: 'rail',
        coverflow: true,
        class:
          'perspective-[1400px] perspective-origin-center [@media(prefers-reduced-motion:reduce),(forced-colors:active)]:perspective-none'
      }
    ],
    defaultVariants: { trackLayout: 'default', variant: 'default', hideScrollbar: false, coverflow: false }
  }
);
export const carouselSlideVariants = cva('box-border min-w-0 shrink-0 snap-center rounded-lg outline-none', {
  variants: {
    trackLayout: {
      default: 'focus-visible:shadow-[var(--shadow-focus)]',
      'full-width':
        'focus-visible:outline-solid focus-visible:outline-(length:--focus-width) focus-visible:outline-focus-ring focus-visible:-outline-offset-(--focus-width)',
      rail: 'focus-visible:shadow-[var(--shadow-focus)] forced-colors:focus-visible:outline-solid forced-colors:focus-visible:outline-(length:--focus-width) forced-colors:focus-visible:outline-offset-(--focus-width) forced-colors:focus-visible:outline-[color:CanvasText]'
    },
    variant: { default: '', 'current-emphasis': '' },
    coverflow: { true: '', false: '' }
  },
  // Recipe R1 (spec v0.4): a transparent frame on every slide, painted only while the slide is `aria-current`.
  // `rounded-xl` replaces the base `rounded-lg`; the compound focus shadow lists the ring first so it paints above
  // the glow and, with one more selector than the plain focus rule, cannot lose to it. Forced colours drop shadows,
  // so the current slide gets a system-colour outline instead. Each utility is a static token-backed literal.
  compoundVariants: [
    { trackLayout: ['default', 'full-width'], class: 'basis-full' },
    { trackLayout: 'rail', class: 'basis-(--eg-carousel-rail-basis)' },
    {
      trackLayout: ['default', 'rail'],
      variant: 'current-emphasis',
      class:
        'rounded-xl border border-solid border-transparent transition-[border-color,box-shadow] duration-[var(--duration-base)] ease-[var(--ease-out)] focus-visible:transition-none motion-reduce:transition-none aria-[current=true]:border-border-brand aria-[current=true]:shadow-[var(--shadow-glow-base)] aria-[current=true]:focus-visible:shadow-[var(--shadow-focus),var(--shadow-glow-base)] forced-colors:aria-[current=true]:outline-solid forced-colors:aria-[current=true]:outline-(length:--focus-width) forced-colors:aria-[current=true]:outline-[color:Highlight]'
    },
    {
      trackLayout: 'rail',
      variant: 'current-emphasis',
      class: 'forced-colors:aria-[current=true]:focus-visible:outline-[color:CanvasText]'
    },
    { trackLayout: 'rail', coverflow: true, class: 'relative transform-3d aria-[current=true]:z-1 focus-within:z-1' },
    {
      trackLayout: 'rail',
      variant: 'current-emphasis',
      coverflow: false,
      class: [
        // A TipCard can contain raster text. Filter only its inherited Surface backing behind the media and caption.
        '[:root[data-eg-register=pulso]_&>article.eg-tip-card]:relative [:root[data-eg-register=pulso]_&>article.eg-tip-card]:isolate',
        '[:root[data-eg-register=pulso]_&>article.eg-tip-card]:before:content-none [:root[data-eg-register=pulso]_&>article.eg-tip-card]:before:absolute [:root[data-eg-register=pulso]_&>article.eg-tip-card]:before:inset-0 [:root[data-eg-register=pulso]_&>article.eg-tip-card]:before:-z-10 [:root[data-eg-register=pulso]_&>article.eg-tip-card]:before:rounded-[inherit]',
        '[:root[data-eg-register=pulso]_&>article.eg-tip-card]:before:pointer-events-none [:root[data-eg-register=pulso]_&>article.eg-tip-card]:before:bg-inherit [:root[data-eg-register=pulso]_&>article.eg-tip-card]:before:[background-image:inherit]',
        '[:root[data-eg-register=pulso]_&>article.eg-tip-card]:before:[filter:brightness(calc(1_-_var(--number-pulso-rail-dim-strength)))]',
        '[@media(prefers-reduced-motion:no-preference)_and_(forced-colors:none)]:[:root[data-eg-register=pulso]_&:not([aria-current=true]):not(:focus-within)>article.eg-tip-card]:before:content-[""]'
      ]
    }
  ],
  defaultVariants: { trackLayout: 'default', variant: 'default', coverflow: false }
});
export const carouselProgressVariants = cva('self-center w-full max-w-[calc(var(--space-20)*4)]', {
  variants: {
    trackLayout: {
      default: '',
      'full-width': '',
      rail: [pulsoRailRow, '[:root[data-eg-register=pulso]_&]:max-w-[min(var(--content-max),calc(var(--space-20)*4))]']
    }
  },
  defaultVariants: { trackLayout: 'default' }
});
export const carouselArrowVariants = cva('', {
  variants: { reversed: { true: 'rotate-180', false: 'rotate-0' } }
});
