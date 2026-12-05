import { cva } from 'class-variance-authority';
import type { ComponentPropsWithoutRef, MouseEvent, ReactNode } from 'react';

/** One native page destination; the host owns uniqueness and the current page. */
export type TopBarItem = {
  /** Stable, non-empty key. @control text */
  id: string;
  /** Visible, non-empty destination name. @control text */
  label: string;
  /** Non-empty native destination URL. @control text */
  href: string;
  /** The host marks at most one current page. @control select */
  'aria-current'?: 'page';
};

/** Localized settings for the built-in compact navigation sheet. */
export type TopBarMobileNavigation = {
  /** Non-blank accessible name of the compact menu button. @control text */
  label: string;
  /** Non-blank visible title that names the sheet. @control text */
  title: string;
  /** Non-blank accessible name of the dismiss button. @control text */
  dismissLabel: string;
  /**
   * Keep End in the bar, or move it after the destinations in the open compact sheet.
   * End stays in the wide bar and may remount when it moves.
   * @control select
   * @default bar
   */
  endPlacement?: 'bar' | 'sheet';
};

/** A fixed site header; className supports outer placement and stacking only.
 * @classNameAllows z-index
 */
export type TopBarProps = Omit<
  ComponentPropsWithoutRef<'header'>,
  'children' | 'role' | 'dangerouslySetInnerHTML' | 'label' | 'items' | 'onNavigate'
> & {
  /** Host-selected presentation; when absent, scroll selects glass over the initial background. */
  'data-state'?: 'transparent' | 'glass';
} & {
  /** Non-empty localized page navigation landmark name. @control text */
  label: string;
  /** Ordered destinations, including an empty list when appropriate. @control false
   * @controlReason Structured items cannot be edited as a scalar; see CurrentPage.
   */
  items: TopBarItem[];
  /** Notifies a native link click; the host may prevent default. @control false
   * @controlReason Callbacks cannot be serialized; see CurrentPage.
   */
  onNavigate?: (item: TopBarItem, event: MouseEvent<HTMLAnchorElement>) => void;
  /**
   * Opt-in compact navigation at container widths of 900px or less. Requires non-empty
   * items and all three localized names. A supplied TopBarMobileTrigger takes precedence.
   * @control false
   * @controlReason Structured navigation settings are not a scalar; see BuiltInMobileNavigation and MobileNavigationWithEnd.
   */
  mobileNavigation?: TopBarMobileNavigation;
  /**
   * Unscrolled backing; glass or an explicit data-state takes precedence.
   * @control select
   * @default transparent
   */
  initialBackground?: 'transparent' | 'solid';
  /**
   * Width of the inner row; the background remains full width in both modes.
   * In Pulso, content caps the usable width inside the gutters; full stays uncapped.
   * @control select
   * @default content
   */
  contentWidth?: 'content' | 'full';
  /** Direct TopBar parts, optionally wrapped in fragments; one brand is required. @control false
   * @controlReason React elements cannot be represented by a scalar control; see ComposedControls.
   */
  children: ReactNode;
};

/** Consumer-owned part content; End accepts arbitrary nodes, while controls retain their own semantics.
 * Adjacent md IconButtons need consumer-provided spacing of at least gap-5 under default
 * tokens, including between parts: leave one spacing token beyond their combined target outsets.
 * See IconButton size in packages/ui/src/atoms/icon-button/types.ts.
 */
export type TopBarPartProps = {
  /** Consumer-supplied content. @control false
   * @controlReason React elements cannot be represented by a scalar control; see ComposedControls.
   */
  children: ReactNode;
};

export const topBarVariants = cva(
  [
    'eg-topbar fixed inset-x-0 top-0 z-fixed box-border w-full [container-type:normal] [container-name:none] transition-none',
    'border-0 border-b border-solid [backdrop-filter:none] [-webkit-backdrop-filter:none]',
    'data-[state=transparent]:border-transparent data-[state=transparent]:bg-transparent data-[state=transparent]:bg-none data-[state=transparent]:shadow-none',
    'data-[state=glass]:bg-none data-[state=glass]:bg-surface-overlay data-[state=glass]:border-border-hairline-strong data-[state=glass]:shadow-[var(--shadow-edge-strong),var(--shadow-elev-3)]',
    'data-[state=glass]:[backdrop-filter:blur(var(--blur-overlay))_saturate(150%)] data-[state=glass]:[-webkit-backdrop-filter:blur(var(--blur-overlay))_saturate(150%)]',
    '[@media(prefers-reduced-transparency:reduce)]:data-[state=glass]:bg-surface-2 [@media(prefers-reduced-transparency:reduce)]:data-[state=glass]:[backdrop-filter:none] [@media(prefers-reduced-transparency:reduce)]:data-[state=glass]:[-webkit-backdrop-filter:none] motion-reduce:transition-none',
    '[:root[data-eg-register=pulso]_&]:data-[state=glass]:border-b-alpha-red-22',
    '[:root[data-eg-register=pulso]_&]:data-[state=glass]:bg-primitive-neutral-950',
    '[:root[data-eg-register=pulso]_&]:data-[state=glass]:shadow-none',
    '[:root[data-eg-register=pulso]_&]:data-[state=glass]:[backdrop-filter:none]',
    '[:root[data-eg-register=pulso]_&]:data-[state=glass]:[-webkit-backdrop-filter:none]',
    // A fixed surface may only take the bounded path when the document root attests to it.
    // Glass applies by default inside these gates (see Surface). Reduced transparency and forced colors
    // override on the same chain, so they share its specificity and are emitted later. Never negate the preference.
    '[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso][data-eg-pulso-glass=bounded]_&]:data-[state=glass]:bg-[color:var(--color-surface-pulso-topbar)]',
    '[@media(prefers-reduced-transparency:reduce)]:[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso][data-eg-pulso-glass=bounded]_&]:data-[state=glass]:bg-primitive-neutral-950',
    'forced-colors:[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso][data-eg-pulso-glass=bounded]_&]:data-[state=glass]:bg-[color:Canvas]',
    'forced-colors:[@media(prefers-reduced-transparency:reduce)]:[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso][data-eg-pulso-glass=bounded]_&]:data-[state=glass]:bg-[color:Canvas]',
    '[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso][data-eg-pulso-glass=bounded]_&]:data-[state=glass]:[backdrop-filter:blur(var(--blur-glass))_saturate(var(--saturation-pulso-topbar))]',
    '[@media(prefers-reduced-transparency:reduce),(forced-colors:active)]:[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso][data-eg-pulso-glass=bounded]_&]:data-[state=glass]:[backdrop-filter:none]',
    '[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso][data-eg-pulso-glass=bounded]_&]:data-[state=glass]:[-webkit-backdrop-filter:blur(var(--blur-glass))_saturate(var(--saturation-pulso-topbar))]',
    '[@media(prefers-reduced-transparency:reduce),(forced-colors:active)]:[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso][data-eg-pulso-glass=bounded]_&]:data-[state=glass]:[-webkit-backdrop-filter:none]',
    'forced-colors:[:root[data-eg-register=pulso]_&]:data-[state=glass]:bg-[color:Canvas]',
    'forced-colors:[:root[data-eg-register=pulso]_&]:data-[state=glass]:text-[color:CanvasText]',
    'forced-colors:[:root[data-eg-register=pulso]_&]:data-[state=glass]:border-b-[color:CanvasText]'
  ],
  {
    variants: {
      initialBackground: {
        transparent: 'border-transparent bg-transparent bg-none shadow-none',
        solid: 'border-border-hairline'
      }
    },
    defaultVariants: { initialBackground: 'transparent' }
  }
);
// Do not change the resolved state or solid initial backing. Only protect an otherwise
// transparent search/navigation host that has no document-root backdrop guarantee.
export const topBarPulsoBackingVariants = cva('', {
  variants: {
    initialBackground: {
      transparent: [
        '[@media_not_(forced-colors:active)]:[:root[data-eg-register=pulso]:not([data-eg-pulso-glass=bounded])_&:not([data-state=glass])]:bg-primitive-neutral-950',
        'forced-colors:[:root[data-eg-register=pulso]_&:not([data-state=glass])]:bg-[color:Canvas]'
      ],
      solid: [
        '[@media_not_(forced-colors:active)]:[:root[data-eg-register=pulso]:not([data-eg-pulso-glass=bounded])_&]:data-[state=transparent]:bg-primitive-neutral-950',
        'forced-colors:[:root[data-eg-register=pulso]_&]:data-[state=transparent]:bg-[color:Canvas]'
      ]
    }
  }
});

export const topBarContainerVariants = cva('@container w-full');
export const topBarRowVariants = cva(
  'box-border mx-auto flex h-[var(--nav-height)] w-full items-center gap-4 px-[var(--gutter)]',
  {
    variants: {
      contentWidth: {
        content:
          'max-w-[var(--content-max)] [:root[data-eg-register=pulso]_&]:max-w-[calc(var(--content-max)+2*var(--gutter))]',
        full: ''
      }
    },
    defaultVariants: { contentWidth: 'content' }
  }
);
export const topBarNavVariants = cva('h-full min-w-0 flex-1 @max-[900px]:hidden [@container_(width=900px)]:hidden');
export const topBarListVariants = cva('m-0 flex h-full list-none items-stretch gap-8 p-0');
export const topBarItemVariants = cva('h-full');
export const topBarLinkVariants = cva([
  'relative inline-flex h-full min-h-14 items-center font-sans text-body-large text-fg-secondary no-underline hover:text-fg-default aria-[current=page]:text-fg-default aria-[current=page]:font-[var(--text-label-default--font-weight)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus-ring after:absolute after:-bottom-px after:h-[calc(var(--space-1)*0.625)] after:w-full after:bg-transparent after:transition-colors motion-reduce:after:transition-none aria-[current=page]:after:bg-bg-flood',
  // Pulso nav metrics (pulso.html:96): 15px / 600 from the Pulso-scoped nav-link token pair.
  '[:root[data-eg-register=pulso]_&]:text-[length:var(--text-pulso-nav-link)]',
  '[:root[data-eg-register=pulso]_&]:[font-weight:var(--text-pulso-nav-link--font-weight)]',
  'forced-colors:[:root[data-eg-register=pulso]_&]:text-[color:LinkText]',
  'forced-colors:[:root[data-eg-register=pulso]_&]:aria-[current=page]:underline',
  'forced-colors:[:root[data-eg-register=pulso]_&]:focus-visible:outline-[color:Highlight]'
]);
export const topBarBrandVariants = cva('shrink-0');
export const topBarEndVariants = cva('ms-auto shrink-0');
export const topBarFullVariants = cva('@max-[900px]:hidden [@container_(width=900px)]:hidden');
export const topBarCompactVariants = cva('hidden @max-[900px]:block [@container_(width=900px)]:block');
export const topBarUserVariants = cva('shrink-0');

/** Put only this viewport sheet's overlay on the modal layer; align the sheet to its own direction. */
export const topBarSheetVariants = cva('supports-[justify-self:self-end]:[justify-self:self-end] [:has(>_&)]:z-modal');
export const topBarSheetListVariants = cva('m-0 grid list-none gap-2 p-0');
export const topBarSheetLinkVariants = cva(
  'box-border flex w-full min-h-14 min-w-14 items-center wrap-anywhere px-3 py-2 font-sans text-body-large text-fg-secondary no-underline hover:text-fg-default aria-[current=page]:text-fg-default aria-[current=page]:underline focus-visible:outline-solid focus-visible:outline-(length:--focus-width) focus-visible:outline-focus-ring focus-visible:-outline-offset-(--focus-width)'
);
export const topBarSheetEndVariants = cva('mt-4');
