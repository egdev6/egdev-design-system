import { cva } from 'class-variance-authority';
import type { ComponentPropsWithoutRef, ReactElement, ReactNode } from 'react';
import type { PhotoFrameProps } from '../../atoms/photo-frame';

type Protected =
  | 'children'
  | 'dangerouslySetInnerHTML'
  | 'role'
  | 'style'
  | 'tabIndex'
  | 'contentEditable'
  | 'accessKey'
  | 'aria-hidden'
  | 'aria-live'
  | 'aria-pressed'
  | 'aria-selected'
  | 'aria-disabled';
type PassiveNative<T> = Omit<T, Protected | Extract<keyof T, `on${string}`>>;
/** Passive field; className is for outer width, margin and placement only.
 * @classNameAllows width min-width max-width inline-size min-inline-size max-inline-size
 */
export type LiveBandFieldProps = PassiveNative<ComponentPropsWithoutRef<'div'>> & {
  /** Text and framed photo in source order.
   * @control false
   * @controlReason ReactNode composition is not serializable; see Default and FieldOnly.
   */
  children: ReactNode;
};
/** Passive recordings grid; className is for outer layout only. */
export type LiveBandStreamsProps = PassiveNative<ComponentPropsWithoutRef<'div'>> & {
  /** Featured recording then list.
   * @control false
   * @controlReason ReactNode composition is not serializable; see Default and StreamsOnly.
   */
  children: ReactNode;
};
/** One native recording link; consumers provide noninteractive named content and a valid destination. */
export type LiveBandVodProps = Omit<PassiveNative<ComponentPropsWithoutRef<'a'>>, 'className' | 'href'> & {
  /** Native destination supplied by the host.
   * @control text
   */
  href: string;
  /** Noninteractive, visibly named recording content. With managed media, provide only the body
   * and do not duplicate the image, play glyph or duration in it.
   * @control false
   * @controlReason ReactNode composition is not serializable; see Default and WithRecordingPreview.
   */
  children: ReactNode;
  /** Optional 16:9 recording preview. A blank source or whitespace-only alt omits the preview.
   * Use an explicit empty alt only when the image is decorative.
   * @control false
   * @controlReason The structured src/alt pair is not one supported control; see WithRecordingPreview.
   */
  thumbnail?: Pick<PhotoFrameProps, 'src' | 'alt'>;
  /** Plain localized recording length. Nonblank text is trimmed and rendered once with the
   * preview or after the body when no preview is present.
   * @control text
   */
  durationText?: string;
};
/** Passive list column with heading, rows and optional independent archive. */
export type LiveBandListProps = {
  /** Heading, rows and optional archive in source order.
   * @control false
   * @controlReason ReactNode composition is not serializable; see Default and EmptyRows.
   */
  children: ReactNode;
};
/** Semantic list, omitted for an ordinary empty collection. */
export type LiveBandRowsProps = PassiveNative<ComponentPropsWithoutRef<'ul'>> & {
  /** Zero or more keyed LiveBandRow parts.
   * @control false
   * @controlReason ReactNode composition is not serializable; see Default and EmptyRows.
   */
  children: ReactNode;
};
/** One list item containing an editorial-divided ListItem slotted onto an anchor. */
export type LiveBandRowProps = {
  /** A single non-nested editorial link composition.
   * @control false
   * @controlReason ReactElement composition is not serializable; see Default and Keyboard.
   */
  children: ReactElement;
};
export const liveBandFieldVariants = cva(
  'eg-live-band static grid min-w-0 items-center gap-10 grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] [@media(width<=860px)]:grid-cols-1'
);
export const liveBandStreamsVariants = cva(
  'grid min-w-0 items-start gap-7 grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] [@media(width<=1080px)]:grid-cols-1'
);
export const liveBandVodVariants = cva(
  [
    'block min-w-0 focus-visible:outline-none focus-visible:shadow-focus',
    '[:root[data-eg-register=pulso]_&]:bg-transparent [:root[data-eg-register=pulso]_&]:bg-none [:root[data-eg-register=pulso]_&]:border-0',
    '[:root[data-eg-register=pulso]_&:not(:focus-visible)]:[box-shadow:none]'
  ],
  {
    variants: {
      managed: {
        true: 'forced-colors:focus-visible:outline-solid forced-colors:focus-visible:outline-(length:--focus-width) forced-colors:focus-visible:outline-offset-(--focus-offset) forced-colors:focus-visible:outline-[color:Highlight]',
        false: ''
      }
    }
  }
);
export const liveBandVodContainerVariants = cva('@container isolate [:root[data-eg-register=pulso]_&]:mb-3.5');
// Half of the 16:9 reservation is 28.125% of its width. Leave half the play plate plus
// a spacing step clear; extra duration height grows in the auto row above the overlap.
export const liveBandVodMediaVariants = cva(
  'grid grid-cols-1 grid-rows-[auto_clamp(0px,calc(28.125cqi_-_var(--space-7)),var(--space-8))_auto]'
);
export const liveBandVodFrameVariants = cva('relative col-start-1 row-start-2 row-end-4 min-w-0');
// Only Pulso gives the inner Surface a box; Grafito retains the existing grid and play positioning.
export const liveBandVodSurfaceVariants = cva(
  'contents [:root[data-eg-register=pulso]_&]:block [:root[data-eg-register=pulso]_&]:border-alpha-red-22'
);
const forcedMarkerColors =
  'forced-colors:forced-color-adjust-none forced-colors:bg-none forced-colors:bg-[color:Canvas] forced-colors:text-[color:CanvasText] forced-colors:border-[color:CanvasText]';
export const liveBandVodPlayVariants = cva([
  'pointer-events-none absolute inset-0 m-auto grid size-10 max-w-full max-h-full place-items-center',
  forcedMarkerColors
]);
export const liveBandVodDurationVariants = cva(
  ['min-w-0 max-w-full whitespace-normal wrap-anywhere px-2 py-1 font-display text-meta', forcedMarkerColors],
  {
    variants: {
      placement: {
        media: 'relative col-start-1 row-start-1 row-end-3 self-end justify-self-end me-2',
        body: 'w-fit'
      }
    }
  }
);
export const liveBandListVariants = cva('min-w-0');
export const liveBandRowsVariants = cva('min-w-0 m-0 p-0 list-none');
export const liveBandRowVariants = cva('min-w-0');
