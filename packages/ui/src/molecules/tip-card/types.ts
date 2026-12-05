import { cva } from 'class-variance-authority';
import type { ComponentPropsWithoutRef } from 'react';
import type { PhotoFrameFocalPoint } from '../../atoms/photo-frame';

export type { PhotoFrameFocalPoint };

/** Native heading rank for the document outline, independent of the mono label typography. */
export type TipCardLevel = 2 | 3 | 4 | 5 | 6;

type TipCardNativeProps = Omit<
  ComponentPropsWithoutRef<'article'>,
  | 'children'
  | 'title'
  | 'className'
  | 'role'
  | 'tabIndex'
  | 'contentEditable'
  | 'dangerouslySetInnerHTML'
  | 'aria-label'
  | 'aria-labelledby'
  | 'aria-disabled'
  | 'aria-selected'
  | 'aria-pressed'
  | 'aria-live'
>;

/** Passive 2:3 tip poster. className supports external layout only, merged last;
 * appearance, spacing and parts remain owned. Use className for grid placement, margin and width.
 * The poster carries no children: every content slot (cover, badge, heading) is prop-driven.
 * No ref, asChild or activation API.
 * @classNameAllows width min-width max-width inline-size min-inline-size max-inline-size
 */
export type TipCardProps = TipCardNativeProps & {
  /**
   * Visible technical label in the caption row and the complete article name. Blank titles warn
   * in development and render nothing.
   * @control text
   */
  title: string;
  /**
   * Native heading rank only; the mono label typography never follows the rank.
   * @default 3
   * @control select
   */
  level?: TipCardLevel;
  /**
   * Optional category word rendered as a solid brand Badge before the heading in reading order.
   * Whitespace-only renders no badge and leaves no empty pill.
   * @control text
   */
  badge?: string;
  /**
   * Cover image resource handed to PhotoFrame. Required: the poster is content, never decorative.
   * @control text
   */
  src: string;
  /**
   * Cover alternative text carrying the real post text. Required and non-empty in practice: the
   * poster never depends on the category badge for meaning.
   * @control text
   */
  alt: string;
  /**
   * Static cover crop alignment inside the 2:3 viewport; crop only, never a mirror.
   * @default center
   * @control select
   */
  focalPoint?: PhotoFrameFocalPoint;
  /**
   * Caption treatment. Default places the caption below the cover. Overlay places it at the
   * lower edge and lets long captions extend below the cover. Pulso uses a local gradient
   * scrim with an opaque fallback; other registers use the opaque Material tone.
   * Unrecognised values use the default treatment.
   * @default default
   * @control select
   */
  variant?: 'default' | 'overlay';
  /**
   * Outer layout only (grid placement, margin, width); appearance stays with the recipes.
   * @control text
   */
  className?: string;
};

/** Raised Material poster frame over the surface-1 recipe; the layout and passivity neutralizers
 * (no transform, no transition, flat opaque geometry) also override the legacy coverflow rules on
 * the stable root regardless of inherited --ad/--d host variables. */
export const tipCardVariants = cva(
  'eg-tip-card flex min-w-0 flex-col gap-3 transform-none transition-none opacity-100 transform-flat',
  {
    variants: {
      variant: {
        default: '',
        overlay: [
          '[:root[data-eg-register=pulso]_&]:bg-primitive-neutral-950',
          '[:root[data-eg-register=pulso]_&]:bg-none',
          '[:root[data-eg-register=pulso]_&]:border-alpha-red-22',
          '[:root[data-eg-register=pulso]_&]:shadow-[var(--shadow-pulso-tip-poster)]',
          'forced-colors:[:root[data-eg-register=pulso]_&]:bg-[color:Canvas]',
          'forced-colors:[:root[data-eg-register=pulso]_&]:text-[color:CanvasText]',
          'forced-colors:[:root[data-eg-register=pulso]_&]:border-[color:CanvasText]',
          'forced-colors:[:root[data-eg-register=pulso]_&]:shadow-none'
        ]
      }
    },
    defaultVariants: { variant: 'default' }
  }
);

/** The middle track is shared. The cover sizes the top track; extra caption height grows the bottom track. */
export const tipCardStageVariants = cva([
  'isolate grid min-w-0 grid-cols-1 grid-rows-[auto_var(--space-16)_auto] overflow-hidden',
  '[:root[data-eg-register=pulso]_&]:bg-primitive-neutral-950',
  '[:root[data-eg-register=pulso]_&]:border-transparent',
  '[:root[data-eg-register=pulso]_&]:shadow-none',
  'forced-colors:[:root[data-eg-register=pulso]_&]:bg-[color:Canvas]'
]);

export const tipCardCoverVariants = cva('col-start-1 row-start-1 row-end-3');

/** Position and image resets keep both captions in flow and remove the legacy gradient. */
export const tipCardCapVariants = cva(
  'eg-tip-card__cap relative inset-auto p-0 bg-none flex flex-col items-start gap-1.5 min-w-0',
  {
    variants: {
      variant: {
        default: '',
        overlay: [
          'z-raised col-start-1 row-start-2 row-end-4 self-end flex-row flex-wrap items-center justify-start px-2 py-1 bg-surface-0 forced-colors:bg-[color:Canvas] forced-colors:text-[color:CanvasText]',
          // The local fade ends where the full-strength backing begins; wrapped text never enters the fade.
          '[:root[data-eg-register=pulso]_&]:bg-[color:var(--eg-tip-caption-scrim,var(--color-primitive-neutral-950))]',
          '[:root[data-eg-register=pulso]_&]:before:absolute [:root[data-eg-register=pulso]_&]:before:bottom-full [:root[data-eg-register=pulso]_&]:before:inset-x-0 [:root[data-eg-register=pulso]_&]:before:h-10 [:root[data-eg-register=pulso]_&]:before:pointer-events-none',
          // Glass applies by default inside these gates (see Surface). Reduced transparency and forced colors
          // override on the same chain, so they share its specificity and are emitted later. Never negate the preference.
          '[@supports_(color:color-mix(in_srgb,currentColor,transparent))]:[:root[data-eg-register=pulso]_&]:[--eg-tip-caption-scrim:color-mix(in_srgb,var(--color-primitive-black)_85%,transparent)]',
          '[@media(prefers-reduced-transparency:reduce),(forced-colors:active)]:[@supports_(color:color-mix(in_srgb,currentColor,transparent))]:[:root[data-eg-register=pulso]_&]:[--eg-tip-caption-scrim:initial]',
          '[@supports_(color:color-mix(in_srgb,currentColor,transparent))]:[:root[data-eg-register=pulso]_&]:before:bg-[image:linear-gradient(transparent,var(--eg-tip-caption-scrim)_55%)]',
          '[@media(prefers-reduced-transparency:reduce),(forced-colors:active)]:[@supports_(color:color-mix(in_srgb,currentColor,transparent))]:[:root[data-eg-register=pulso]_&]:before:bg-none',
          'forced-colors:[:root[data-eg-register=pulso]_&]:bg-[color:Canvas]'
        ]
      }
    },
    defaultVariants: { variant: 'default' }
  }
);

/** Mono technical label that wraps at word boundaries; the rank never changes this typography. */
export const tipCardTitleVariants = cva('font-mono text-label-default text-fg-default wrap-anywhere');
