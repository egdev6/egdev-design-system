import { cva } from 'class-variance-authority';
import type { ComponentPropsWithoutRef, ReactElement, ReactNode } from 'react';

/** Passive editorial layout; className supports outer placement only, not appearance overrides. */
export type BlogGridProps = Omit<ComponentPropsWithoutRef<'div'>, 'children' | 'dangerouslySetInnerHTML'> & {
  /**
   * One feature and rows part, followed by an optional archive part.
   * @control false
   * @controlReason Non-serializable ReactNode composition; see the Default story.
   */
  children: ReactNode;
};

/** Feature slot: supply one whole-card ArticleFeature link. */
export type BlogGridFeatureProps = {
  /**
   * The consumer's featured article element.
   * @control false
   * @controlReason Non-serializable ReactElement composition; see the Default story.
   */
  children: ReactElement;
};

/** List slot: supply zero or more keyed BlogGridRow parts. */
export type BlogGridRowsProps = {
  /**
   * Editorial rows in reading order; an empty collection omits the list.
   * @control false
   * @controlReason Non-serializable ReactNode composition; see the EmptyRows story.
   */
  children: ReactNode;
};

/** Row slot: supply one editorial ListItem slotted onto an anchor. */
export type BlogGridRowProps = {
  /**
   * One editorial ListItem rendered as an anchor.
   * @control false
   * @controlReason Non-serializable ReactElement composition; see the ComposedLinks story.
   */
  children: ReactElement;
};

/** Archive slot: supply one independent named link. */
export type BlogGridArchiveProps = {
  /**
   * The standalone archive link.
   * @control false
   * @controlReason Non-serializable ReactElement composition; see the ComposedLinks story.
   */
  children: ReactElement;
};

export const blogGridVariants = cva(
  'eg-blog-grid grid grid-cols-[minmax(0,7fr)_minmax(0,5fr)] grid-rows-[minmax(0,1fr)_auto] gap-x-5 gap-y-0 items-stretch min-w-0 [@media(width<=1080px)]:grid-cols-1 [@media(width<=1080px)]:grid-rows-none [@media(width<=1080px)]:gap-y-5'
);
export const blogGridFeatureVariants = cva(
  'min-w-0 col-start-1 row-start-1 row-span-2 [&>a]:h-full [@media(width<=1080px)]:col-auto [@media(width<=1080px)]:row-auto [@media(width<=1080px)]:[&>a]:h-auto'
);
export const blogGridRowsVariants = cva(
  'min-w-0 col-start-2 row-start-1 flex flex-col h-full gap-3 list-none m-0 p-0 [@media(width<=1080px)]:col-auto [@media(width<=1080px)]:row-auto [@media(width<=1080px)]:h-auto'
);
export const blogGridRowVariants = cva([
  'min-w-0 flex-1 [&>a]:h-full [@media(width<=1080px)]:flex-none [@media(width<=1080px)]:[&>a]:h-auto',
  // Paint belongs to the direct editorial link, not the li or shared ListItem.
  '[:root[data-eg-register=pulso]_&>a[data-variant=editorial][data-state=default]]:bg-primitive-neutral-950',
  '[:root[data-eg-register=pulso]_&>a[data-variant=editorial][data-state=default]]:bg-none',
  '[:root[data-eg-register=pulso]_&>a[data-variant=editorial][data-state=default]]:border-border-subtle',
  '[:root[data-eg-register=pulso]_&>a[data-variant=editorial][data-state=default]]:shadow-none',
  '[:root[data-eg-register=pulso]_&>a[data-variant=editorial][data-state=default]]:backdrop-filter-none',
  '[:root[data-eg-register=pulso]_&>a[data-variant=editorial][data-state=default]]:[-webkit-backdrop-filter:none]',
  '[:root[data-eg-register=pulso]_&>a[data-variant=editorial][data-state=default]:hover]:border-border-brand',
  '[:root[data-eg-register=pulso]_&>a[data-variant=editorial][data-state=default]:focus-visible]:shadow-focus',
  // Glass applies by default inside these gates (see Surface). Reduced transparency and forced colors
  // override on the same chain, so they share its specificity and are emitted later. Never negate the preference.
  '[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso]_&>a[data-variant=editorial][data-state=default]:is([data-eg-pulso-glass=bounded],[data-eg-pulso-glass=bounded]_*)]:bg-[color:var(--color-surface-pulso-row)]',
  '[@media(prefers-reduced-transparency:reduce)]:[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso]_&>a[data-variant=editorial][data-state=default]:is([data-eg-pulso-glass=bounded],[data-eg-pulso-glass=bounded]_*)]:bg-primitive-neutral-950',
  'forced-colors:[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso]_&>a[data-variant=editorial][data-state=default]:is([data-eg-pulso-glass=bounded],[data-eg-pulso-glass=bounded]_*)]:bg-[color:Canvas]',
  'forced-colors:[@media(prefers-reduced-transparency:reduce)]:[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso]_&>a[data-variant=editorial][data-state=default]:is([data-eg-pulso-glass=bounded],[data-eg-pulso-glass=bounded]_*)]:bg-[color:Canvas]',
  '[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso]_&>a[data-variant=editorial][data-state=default]:is([data-eg-pulso-glass=bounded],[data-eg-pulso-glass=bounded]_*):hover]:bg-[color:var(--color-surface-pulso-row-hover)]',
  '[@media(prefers-reduced-transparency:reduce)]:[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso]_&>a[data-variant=editorial][data-state=default]:is([data-eg-pulso-glass=bounded],[data-eg-pulso-glass=bounded]_*):hover]:bg-primitive-neutral-950',
  'forced-colors:[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso]_&>a[data-variant=editorial][data-state=default]:is([data-eg-pulso-glass=bounded],[data-eg-pulso-glass=bounded]_*):hover]:bg-[color:Canvas]',
  'forced-colors:[@media(prefers-reduced-transparency:reduce)]:[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso]_&>a[data-variant=editorial][data-state=default]:is([data-eg-pulso-glass=bounded],[data-eg-pulso-glass=bounded]_*):hover]:bg-[color:Canvas]',
  '[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso]_&>a[data-variant=editorial][data-state=default]:is([data-eg-pulso-glass=bounded],[data-eg-pulso-glass=bounded]_*)]:[backdrop-filter:blur(var(--blur-glass))]',
  '[@media(prefers-reduced-transparency:reduce),(forced-colors:active)]:[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso]_&>a[data-variant=editorial][data-state=default]:is([data-eg-pulso-glass=bounded],[data-eg-pulso-glass=bounded]_*)]:[backdrop-filter:none]',
  '[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso]_&>a[data-variant=editorial][data-state=default]:is([data-eg-pulso-glass=bounded],[data-eg-pulso-glass=bounded]_*)]:[-webkit-backdrop-filter:blur(var(--blur-glass))]',
  '[@media(prefers-reduced-transparency:reduce),(forced-colors:active)]:[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso]_&>a[data-variant=editorial][data-state=default]:is([data-eg-pulso-glass=bounded],[data-eg-pulso-glass=bounded]_*)]:[-webkit-backdrop-filter:none]',
  'forced-colors:[:root[data-eg-register=pulso]_&>a[data-variant=editorial][data-state=default]]:bg-[color:Canvas]',
  'forced-colors:[:root[data-eg-register=pulso]_&>a[data-variant=editorial][data-state=default]]:text-[color:LinkText]',
  'forced-colors:[:root[data-eg-register=pulso]_&>a[data-variant=editorial][data-state=default]]:border-[color:CanvasText]',
  'forced-colors:[:root[data-eg-register=pulso]_&>a[data-variant=editorial][data-state=default]:hover]:border-[color:CanvasText]',
  'forced-colors:[:root[data-eg-register=pulso]_&>a[data-variant=editorial][data-state=default]:focus-visible]:shadow-none',
  'forced-colors:[:root[data-eg-register=pulso]_&>a[data-variant=editorial][data-state=default]:focus-visible]:outline-solid',
  'forced-colors:[:root[data-eg-register=pulso]_&>a[data-variant=editorial][data-state=default]:focus-visible]:outline-(length:--focus-width)',
  'forced-colors:[:root[data-eg-register=pulso]_&>a[data-variant=editorial][data-state=default]:focus-visible]:outline-offset-(--focus-offset)',
  'forced-colors:[:root[data-eg-register=pulso]_&>a[data-variant=editorial][data-state=default]:focus-visible]:outline-[color:Highlight]'
]);
export const blogGridArchiveVariants = cva(
  'min-w-0 col-start-2 row-start-2 self-start mt-2 [@media(width<=1080px)]:col-auto [@media(width<=1080px)]:row-auto'
);
