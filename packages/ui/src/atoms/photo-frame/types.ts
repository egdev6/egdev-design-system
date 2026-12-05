import { cva } from 'class-variance-authority';
import type { ComponentPropsWithoutRef } from 'react';

/** Reserved image proportions, or `auto` to reserve nothing and fill the host height. */
export type PhotoFrameRatio = 'square' | 'portrait' | 'landscape' | 'auto';
/** Material framing treatment. */
export type PhotoFrameVariant = 'default' | 'framed' | 'accented';
/** Place the same native caption below the image or across its lower edge. */
export type PhotoFrameCaptionPlacement = 'below' | 'overlay';
/** Cover alignment within the image viewport, including the four physical corners. */
export type PhotoFrameFocalPoint =
  | 'center'
  | 'top'
  | 'bottom'
  | 'left'
  | 'right'
  | 'left-top'
  | 'right-top'
  | 'left-bottom'
  | 'right-bottom';

/** How the image is scaled inside its reserved viewport: fill and crop, or show whole and letterbox. */
export type PhotoFrameFit = 'cover' | 'contain';

type PhotoFrameImageProps = Pick<
  ComponentPropsWithoutRef<'img'>,
  | 'srcSet'
  | 'sizes'
  | 'width'
  | 'height'
  | 'loading'
  | 'decoding'
  | 'crossOrigin'
  | 'referrerPolicy'
  | 'onLoad'
  | 'onError'
> & {
  /** Image resource; the caller supplies a non-empty source.
   * @control text
   */
  src: string;
  /** Image alternative; use an explicit empty string for decorative media.
   * @control text
   */
  alt: string;
};
type PhotoFrameNativeProps = Omit<
  ComponentPropsWithoutRef<'figure'>,
  | 'children'
  | 'dangerouslySetInnerHTML'
  | 'onLoad'
  | 'onError'
  | 'role'
  | 'tabIndex'
  | 'accessKey'
  | 'contentEditable'
  | 'onClick'
  | 'aria-label'
  | 'aria-labelledby'
  | 'aria-hidden'
  | 'aria-live'
>;

/** Passive editorial image with optional plain caption. Layout className applies to the figure only. */
export type PhotoFrameProps = PhotoFrameNativeProps &
  PhotoFrameImageProps & {
    /** Reserved viewport proportion. `square` is 1, `portrait` is 4/5 and `landscape` is 4/3;
     * `auto` reserves nothing, so the media fills the height the host layout gives the figure and
     * the host owns that definite height. `auto` also stretches the figure itself (`h-full min-h-0`)
     * so a grid, flex or block host can size it instead of the image's natural height. A number is
     * the width divided by the height and is
     * normalised by AspectRatio; unrepresentable numbers (zero, negative, NaN, infinite) fall back
     * to a square. Unrecognised strings fall back to landscape.
     * @default landscape
     * @control false
     * @controlReason The preset/numeric union is not a finite extracted enum, so no select control can render it; see the Ratios and AutoHeight stories.
     */
    ratio?: PhotoFrameRatio | number;
    /** Material framing treatment. `framed` leans unless reduced motion is requested, and in Pulso
     * settles on fine-pointer hover. `accented` stays level and adds a decorative rim and glow in
     * the Pulso document register only; elsewhere
     * it uses the neutral default paint. Unrecognised values fall back to default.
     * @default default
     * @control select
     */
    variant?: PhotoFrameVariant;
    /** Static cover alignment inside the viewport. Corners combine a horizontal and a vertical
     * physical keyword, so the crop never mirrors. Unrecognised values fall back to center.
     * @default center
     * @control select
     */
    focalPoint?: PhotoFrameFocalPoint;
    /** Static image scaling inside the reserved viewport. `cover` fills and crops; `contain` shows the
     * whole image and letterboxes the spare axis over the media Surface, without changing the reserved
     * size. `focalPoint` still aligns the letterboxed image. Unrecognised values fall back to cover.
     * @default cover
     * @control select
     */
    fit?: PhotoFrameFit;
    /** Optional plain caption; blank text omits the caption and its gap.
     * @control text
     */
    imageCaption?: string;
    /** Place a nonblank caption below the media or over its logical lower edge on a readable backing.
     * Pulso adds a decorative diamond and local matte, with an opaque fallback. Long text wraps
     * and can flow below the image. `auto`, reservations wider than 2:1, and
     * unrecognised values keep the below layout.
     * @default below
     * @control select
     */
    captionPlacement?: PhotoFrameCaptionPlacement;
  };

export const photoFrameRootVariants = cva(
  'eg-photo m-0 min-w-0 flex flex-col overflow-visible rounded-none bg-transparent bg-none shadow-none transform-none transition-none after:content-none',
  {
    variants: {
      caption: { none: 'gap-0', default: 'gap-3', framed: 'gap-10' },
      ratio: { preset: '', auto: 'h-full min-h-0' }
    },
    defaultVariants: { caption: 'none', ratio: 'preset' }
  }
);
export const photoFrameMediaVariants = cva('transition-none', {
  variants: {
    variant: {
      default: 'transform-none rotate-none',
      accented: [
        'transform-none rotate-none relative after:content-none',
        'after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit]',
        'after:border after:border-solid after:border-alpha-red-22 after:[box-shadow:var(--shadow-pulso-glow,none)]',
        'supports-[color:color-mix(in_srgb,black,transparent)]:[:root[data-eg-register=pulso]_&]:after:content-[""]',
        'forced-colors:after:hidden [@media(prefers-reduced-transparency:reduce)]:after:hidden'
      ],
      framed: [
        'p-1.5 rotate-[calc(var(--tilt-max)/3)] motion-reduce:rotate-none motion-reduce:transform-none motion-reduce:transition-none',
        '[@media(width<=860px)_and_(prefers-reduced-motion:no-preference)]:[:root[data-eg-register=pulso]_&]:rotate-[calc(var(--tilt-max)/4)]',
        '[@media(hover:hover)_and_(pointer:fine)_and_(prefers-reduced-motion:no-preference)]:[:root[data-eg-register=pulso]_&]:transition-[rotate,scale]',
        '[@media(hover:hover)_and_(pointer:fine)_and_(prefers-reduced-motion:no-preference)]:[:root[data-eg-register=pulso]_&]:duration-[var(--duration-base)]',
        '[@media(hover:hover)_and_(pointer:fine)_and_(prefers-reduced-motion:no-preference)]:[:root[data-eg-register=pulso]_&]:ease-[var(--ease-spring)]',
        '[@media(hover:hover)_and_(pointer:fine)_and_(prefers-reduced-motion:no-preference)]:[:root[data-eg-register=pulso]_&:hover]:rotate-none',
        '[@media(hover:hover)_and_(pointer:fine)_and_(prefers-reduced-motion:no-preference)]:[:root[data-eg-register=pulso]_&:hover]:[scale:var(--scale-pulso-photo-hover)]'
      ]
    },
    ratio: { preset: '', auto: 'h-full' }
  },
  defaultVariants: { variant: 'default', ratio: 'preset' }
});
export const photoFrameViewportVariants = cva('size-full overflow-hidden', {
  variants: { variant: { default: 'rounded-xl', framed: 'rounded-lg' } },
  defaultVariants: { variant: 'default' }
});
export const photoFrameImageVariants = cva(
  'eg-photo__img static inset-auto block size-full max-w-none object-cover filter-none',
  {
    variants: {
      fit: { cover: '', contain: 'object-contain' },
      focalPoint: {
        center: 'object-center',
        top: 'object-top',
        bottom: 'object-bottom',
        left: 'object-left',
        right: 'object-right',
        'left-top': 'object-left-top',
        'right-top': 'object-right-top',
        'left-bottom': 'object-left-bottom',
        'right-bottom': 'object-right-bottom'
      }
    },
    defaultVariants: { fit: 'cover', focalPoint: 'center' }
  }
);
export const photoFrameCaptionVariants = cva(
  'eg-photo__cap relative inset-auto z-auto m-0 block min-w-0 pointer-events-auto',
  {
    variants: {
      placement: {
        below: '',
        // Bound the overlap by both the token and a fraction of the available inline size.
        // The minimum block size prevents short labels from shrinking the figure below the media.
        overlay: [
          'z-raised flex items-start px-3 min-h-12 [margin-block-start:max(-12.5%,calc(-1*var(--space-12)))]',
          // One eyebrow line plus plate padding and the intended 16px inset; longer captions grow in flow.
          '[:root[data-eg-register=pulso]_&]:[--eg-photo-caption-overlap:calc(var(--text-label-eyebrow)*var(--text-label-eyebrow--line-height)_+_var(--space-7))]',
          '[:root[data-eg-register=pulso]_&]:[margin-block-start:max(-12.5%,calc(-1*var(--eg-photo-caption-overlap)))]',
          '[:root[data-eg-register=pulso]_&]:min-h-(--eg-photo-caption-overlap) [:root[data-eg-register=pulso]_&]:px-4.5'
        ]
      }
    },
    defaultVariants: { placement: 'below' }
  }
);
export const photoFrameLabelVariants = cva('eg-photo__label block min-w-0 font-display text-label-eyebrow uppercase', {
  variants: {
    placement: {
      below: 'text-inherit before:content-none',
      overlay: [
        'before:content-none px-3 py-1.5 wrap-anywhere',
        '[:root[data-eg-register=pulso]_&]:flex [:root[data-eg-register=pulso]_&]:items-center [:root[data-eg-register=pulso]_&]:gap-2.5',
        // The legacy bundle still turns this pseudo-element with `transform: rotate(45deg)`, and rotate-45 composes
        // with it (90 degrees, a square). Neutralize the legacy transform so the utility is the single diamond turn.
        '[:root[data-eg-register=pulso]_&]:before:content-[""] [:root[data-eg-register=pulso]_&]:before:size-2 [:root[data-eg-register=pulso]_&]:before:shrink-0 [:root[data-eg-register=pulso]_&]:before:transform-none [:root[data-eg-register=pulso]_&]:before:rotate-45 [:root[data-eg-register=pulso]_&]:before:bg-fg-brand-default',
        // Explicit alpha-support and preference guards leave the existing opaque Surface plate intact otherwise.
        // Glass applies by default inside these gates (see Surface). Reduced transparency and forced colors
        // override on the same chain, so they share its specificity and are emitted later. Never negate the preference.
        '[@supports(background-color:rgba(0,0,0,.62))]:[:root[data-eg-register=pulso]_&]:[background:var(--color-bg-pulso-photo-caption,var(--color-surface-2))]',
        '[@media(prefers-reduced-transparency:reduce)]:[@supports(background-color:rgba(0,0,0,.62))]:[:root[data-eg-register=pulso]_&]:[background:var(--gradient-sheen)_var(--color-surface-2)]',
        'forced-colors:[@supports(background-color:rgba(0,0,0,.62))]:[:root[data-eg-register=pulso]_&]:[background:Canvas]',
        'forced-colors:[@media(prefers-reduced-transparency:reduce)]:[@supports(background-color:rgba(0,0,0,.62))]:[:root[data-eg-register=pulso]_&]:[background:Canvas]',
        '[@supports(background-color:rgba(0,0,0,.62))]:[:root[data-eg-register=pulso]_&]:border-0',
        '[@media(prefers-reduced-transparency:reduce),(forced-colors:active)]:[@supports(background-color:rgba(0,0,0,.62))]:[:root[data-eg-register=pulso]_&]:border',
        '[@supports(background-color:rgba(0,0,0,.62))]:[:root[data-eg-register=pulso]_&]:shadow-none',
        '[@media(prefers-reduced-transparency:reduce),(forced-colors:active)]:[@supports(background-color:rgba(0,0,0,.62))]:[:root[data-eg-register=pulso]_&]:shadow-edge',
        'forced-colors:[:root[data-eg-register=pulso]_&]:[background:Canvas] forced-colors:[:root[data-eg-register=pulso]_&]:text-[color:CanvasText] forced-colors:[:root[data-eg-register=pulso]_&]:before:hidden'
      ]
    }
  },
  defaultVariants: { placement: 'below' }
});
