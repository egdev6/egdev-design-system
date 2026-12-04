import { cva } from 'class-variance-authority';
import type { ComponentPropsWithoutRef, ReactNode } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'neutral' | 'dark';
export type ButtonSize = 'lg' | 'md' | 'sm';

/**
 * One labelled action. className supports root layout only (margin, alignment, placement,
 * width), merged last with cn; appearance overrides are unsupported. A slotted child must
 * spread props and forward its ref to a compatible link or button, without overriding state.
 * @classNameAllows width min-width max-width inline-size min-inline-size max-inline-size
 */
export type ButtonProps = Omit<ComponentPropsWithoutRef<'button'>, 'children'> & {
  /**
   * Non-empty visible action label; one compatible element when asChild is true.
   * @control false
   * @controlReason Non-serializable ReactNode; see Default and AsChildLink.
   */
  children: ReactNode;
  /**
   * Material treatment. neutral is the visible grey quiet action; use dark only on flood
   * backgrounds.
   * @control select
   * @default primary
   */
  variant?: ButtonVariant;
  /**
   * Minimum height uses spacing tokens: lg 44.8px, md 38.4px and sm 32px.
   * Use lg when the action must meet a 44px touch target.
   * @control select
   * @default md
   */
  size?: ButtonSize;
  /**
   * Optional decorative glyph, hidden from assistive technology. Button alone permits
   * start/end placement under its scoped leading-icon amendment; end is the default.
   * @control false
   * @controlReason ReactNode; see the WithIcon story.
   */
  icon?: ReactNode;
  /**
   * Side of the decorative icon slot, also used by the loading spinner.
   * @control select
   * @default end
   */
  iconPosition?: 'start' | 'end';
  /**
   * Pending operation: keeps focus, suppresses activation and replaces the icon with Spinner.
   * The consumer owns announcements. Explicit disabled takes precedence over focus retention.
   * @control boolean
   * @default false
   */
  loading?: boolean;
  /**
   * Compose onto one compatible child through Radix Slot. Native type is not forwarded.
   * Disabled children leave tab order; loading children remain focusable.
   * @control boolean
   * @default false
   */
  asChild?: boolean;
  /**
   * Wrap the visible label, including long unbroken words; the entire control grows and remains
   * clickable. Guaranteed for plain text and a compatible asChild link with plain text; other
   * children are best effort. Avoid labelWrap in attached ButtonGroups.
   * @control boolean
   * @default false
   */
  labelWrap?: boolean;
};

export const buttonVariants = cva(
  [
    'eg-btn group/button box-border m-0 inline-flex items-center justify-center border border-solid border-transparent rounded-md font-sans no-underline whitespace-nowrap cursor-pointer bg-transparent text-fg-default [text-shadow:none] transform-none translate-none scale-100',
    '[transition-property:background,color,box-shadow,border-color,translate,scale] [transition-duration:var(--duration-fast),var(--duration-fast),var(--duration-base),var(--duration-base),var(--duration-fast),var(--duration-fast)] [transition-timing-function:var(--ease-out),var(--ease-out),var(--ease-out),var(--ease-out),var(--ease-spring),var(--ease-spring)]',
    '[&:not([aria-disabled=true]):active]:translate-y-px [&:not([aria-disabled=true]):active]:scale-97 [&:not([aria-disabled=true]):active]:duration-(--duration-press) [&:not([aria-disabled=true]):active]:ease-(--ease-snappy)',
    'focus-visible:outline-none focus-visible:[box-shadow:var(--shadow-focus)] focus-visible:ring-0',
    // #553: forced colors drops the box-shadow focus indicator, so a system-color line takes over behind forced-colors.
    'forced-colors:focus-visible:outline-solid forced-colors:focus-visible:outline-(length:--focus-width) forced-colors:focus-visible:outline-offset-(--focus-offset) forced-colors:focus-visible:outline-[color:Highlight]',
    'data-disabled:opacity-45 data-disabled:pointer-events-none data-disabled:cursor-not-allowed data-disabled:shadow-none data-disabled:translate-none data-disabled:scale-100',
    'data-[state=loading]:pointer-events-auto data-[state=loading]:opacity-100 data-[state=loading]:cursor-progress data-[state=loading]:translate-none data-[state=loading]:scale-100',
    'data-disabled:data-[state=loading]:pointer-events-none data-disabled:data-[state=loading]:opacity-45 data-disabled:data-[state=loading]:cursor-not-allowed',
    'motion-reduce:transition-none motion-reduce:transform-none motion-reduce:translate-none motion-reduce:scale-100 motion-reduce:[&:not([aria-disabled=true]):active]:translate-none motion-reduce:[&:not([aria-disabled=true]):active]:scale-100'
  ],
  {
    variants: {
      variant: {
        primary:
          '[background-image:var(--gradient-btn-primary)] border-border-brand-strong text-action-primary-solid-fg [box-shadow:var(--shadow-btn-primary)] [&:not([aria-disabled=true]):not(:active):hover]:[background-image:var(--gradient-btn-primary-hover)] [&:not([aria-disabled=true]):not(:active):not(:focus-visible):hover]:[box-shadow:var(--shadow-btn-primary-hover)] [&:not([aria-disabled=true]):active]:bg-action-primary-solid-bg [&:not([aria-disabled=true]):active]:bg-none [&:not([aria-disabled=true]):not(:focus-visible):active]:[box-shadow:var(--shadow-btn-pressed)]',
        secondary:
          'bg-surface-1 [background-image:var(--gradient-btn-secondary)] border-border-brand text-action-primary-fg [box-shadow:var(--shadow-edge-strong),var(--shadow-elev-1)] [&:not([aria-disabled=true]):not(:active):hover]:[background-image:var(--gradient-btn-secondary-hover)] [&:not([aria-disabled=true]):not(:active):hover]:border-primitive-red-neon [&:not([aria-disabled=true]):not(:active):not(:focus-visible):hover]:[box-shadow:var(--shadow-edge-strong),var(--shadow-elev-1),var(--shadow-glow-base)] [&:not([aria-disabled=true]):active]:bg-alpha-red-15 [&:not([aria-disabled=true]):active]:bg-none [&:not([aria-disabled=true]):not(:focus-visible):active]:[box-shadow:var(--shadow-btn-pressed)]',
        neutral:
          'bg-surface-2 bg-[image:var(--gradient-sheen)] border-border-hairline shadow-(--shadow-edge) text-fg-default [transition-property:background,color,box-shadow,border-color,translate,scale,opacity] [transition-duration:var(--duration-fast),var(--duration-fast),var(--duration-base),var(--duration-base),var(--duration-fast),var(--duration-fast),var(--duration-fast)] [transition-timing-function:var(--ease-out),var(--ease-out),var(--ease-out),var(--ease-out),var(--ease-spring),var(--ease-spring),var(--ease-out)] [&:not([aria-disabled=true]):hover]:opacity-80 [&:not([aria-disabled=true]):active]:opacity-70',
        dark: 'bg-none shadow-none bg-primitive-black text-primitive-white [&:not([aria-disabled=true]):hover]:bg-primitive-neutral-900'
      },
      size: {
        lg: 'min-h-14 py-3 px-5.5 gap-2.5 text-cta-label',
        md: 'min-h-12 py-3 px-5.5 gap-2.5 text-cta-label',
        sm: 'min-h-10 py-2 px-4 gap-2 text-label-default [font-weight:var(--text-cta-label--font-weight)]'
      },
      labelWrap: { true: 'whitespace-normal wrap-anywhere text-center', false: '' }
    },
    defaultVariants: { variant: 'primary', size: 'md', labelWrap: false }
  }
);

// This exception paints Button itself, not other components that use buttonVariants for structure.
// Glass applies by default inside these gates (see Surface). Reduced transparency and forced colors
// override on the same chain, so they share its specificity and are emitted later. Never negate the preference.
export const pulsoCtaVariants = cva('', {
  variants: {
    variant: {
      primary: [
        '[:root[data-eg-register=pulso]_&]:bg-action-primary-solid-bg',
        '[:root[data-eg-register=pulso]_&]:border-transparent',
        '[:root[data-eg-register=pulso]_&]:[&:not([aria-disabled=true]):not(:disabled):not(:active)]:hover:bg-action-primary-solid-bg-hover',
        '[:root[data-eg-register=pulso]_&]:[&:not([aria-disabled=true]):not(:disabled):not(:active):not(:focus-visible)]:hover:[box-shadow:var(--shadow-cta-hover)]',
        '[@media(prefers-reduced-transparency:reduce),(forced-colors:active)]:[:root[data-eg-register=pulso]_&]:[&:not([aria-disabled=true]):not(:disabled):not(:active):not(:focus-visible)]:hover:[box-shadow:none]'
      ],
      secondary: [
        '[:root[data-eg-register=pulso]_&]:bg-primitive-neutral-950',
        '[:root[data-eg-register=pulso]_&]:border-border-brand',
        '[:root[data-eg-register=pulso]_&]:[&:not([aria-disabled=true]):active]:bg-primitive-neutral-950',
        '[:root[data-eg-register=pulso]_&]:[&:not([aria-disabled=true]):not(:disabled):not(:active)]:hover:border-primitive-red-neon',
        'forced-colors:[:root[data-eg-register=pulso]_&]:[&:not([aria-disabled=true]):not(:disabled):not(:active)]:hover:border-[color:ButtonText]',
        '[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso]_&:is([data-eg-pulso-glass=bounded],[data-eg-pulso-glass=bounded]_*)]:bg-alpha-red-12',
        '[@media(prefers-reduced-transparency:reduce)]:[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso]_&:is([data-eg-pulso-glass=bounded],[data-eg-pulso-glass=bounded]_*)]:bg-primitive-neutral-950',
        'forced-colors:[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso]_&:is([data-eg-pulso-glass=bounded],[data-eg-pulso-glass=bounded]_*)]:bg-[color:ButtonFace]',
        'forced-colors:[@media(prefers-reduced-transparency:reduce)]:[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso]_&:is([data-eg-pulso-glass=bounded],[data-eg-pulso-glass=bounded]_*)]:bg-[color:ButtonFace]',
        '[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso]_&:is([data-eg-pulso-glass=bounded],[data-eg-pulso-glass=bounded]_*)]:[&:not([aria-disabled=true]):active]:bg-alpha-red-15',
        '[@media(prefers-reduced-transparency:reduce)]:[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso]_&:is([data-eg-pulso-glass=bounded],[data-eg-pulso-glass=bounded]_*)]:[&:not([aria-disabled=true]):active]:bg-primitive-neutral-950',
        'forced-colors:[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso]_&:is([data-eg-pulso-glass=bounded],[data-eg-pulso-glass=bounded]_*)]:[&:not([aria-disabled=true]):active]:bg-[color:ButtonFace]',
        'forced-colors:[@media(prefers-reduced-transparency:reduce)]:[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso]_&:is([data-eg-pulso-glass=bounded],[data-eg-pulso-glass=bounded]_*)]:[&:not([aria-disabled=true]):active]:bg-[color:ButtonFace]',
        '[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso]_&:is([data-eg-pulso-glass=bounded],[data-eg-pulso-glass=bounded]_*)]:[&:not([aria-disabled=true]):not(:disabled):not(:active)]:hover:bg-alpha-red-22',
        '[@media(prefers-reduced-transparency:reduce)]:[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso]_&:is([data-eg-pulso-glass=bounded],[data-eg-pulso-glass=bounded]_*)]:[&:not([aria-disabled=true]):not(:disabled):not(:active)]:hover:bg-primitive-neutral-950',
        'forced-colors:[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso]_&:is([data-eg-pulso-glass=bounded],[data-eg-pulso-glass=bounded]_*)]:[&:not([aria-disabled=true]):not(:disabled):not(:active)]:hover:bg-[color:ButtonFace]',
        'forced-colors:[@media(prefers-reduced-transparency:reduce)]:[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso]_&:is([data-eg-pulso-glass=bounded],[data-eg-pulso-glass=bounded]_*)]:[&:not([aria-disabled=true]):not(:disabled):not(:active)]:hover:bg-[color:ButtonFace]',
        '[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso]_&:is([data-eg-pulso-glass=bounded],[data-eg-pulso-glass=bounded]_*)]:[&:not([aria-disabled=true]):not(:disabled):not(:active):not(:focus-visible)]:hover:[box-shadow:var(--shadow-glow-base)]',
        '[@media(prefers-reduced-transparency:reduce),(forced-colors:active)]:[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso]_&:is([data-eg-pulso-glass=bounded],[data-eg-pulso-glass=bounded]_*)]:[&:not([aria-disabled=true]):not(:disabled):not(:active):not(:focus-visible)]:hover:[box-shadow:none]'
      ],
      neutral: '',
      dark: ''
    }
  },
  compoundVariants: [
    {
      variant: ['primary', 'secondary'],
      class: [
        '[:root[data-eg-register=pulso]_&]:bg-none',
        '[:root[data-eg-register=pulso]_&]:[box-shadow:none]',
        '[:root[data-eg-register=pulso]_&]:[&:is(:hover,:active):not([aria-disabled=true])]:bg-none',
        '[:root[data-eg-register=pulso]_&]:[&:is(:hover,:active):not([aria-disabled=true]):not(:focus-visible)]:[box-shadow:none]',
        '[:root[data-eg-register=pulso]_&]:focus-visible:[box-shadow:var(--shadow-focus)]',
        'forced-colors:[:root[data-eg-register=pulso]_&]:bg-[color:ButtonFace]',
        'forced-colors:[:root[data-eg-register=pulso]_&]:text-[color:ButtonText]',
        'forced-colors:[:root[data-eg-register=pulso]_&]:border-[color:ButtonText]',
        'forced-colors:[:root[data-eg-register=pulso]_&:is(:hover,:active):not([aria-disabled=true])]:border-[color:ButtonText]',
        'forced-colors:[:root[data-eg-register=pulso]_&]:[&:not([aria-disabled=true]):active]:bg-[color:ButtonFace]',
        'forced-colors:[:root[data-eg-register=pulso]_&]:focus-visible:[box-shadow:none]',
        'forced-colors:[:root[data-eg-register=pulso]_&]:focus-visible:outline-solid',
        'forced-colors:[:root[data-eg-register=pulso]_&]:focus-visible:outline-(length:--focus-width)',
        'forced-colors:[:root[data-eg-register=pulso]_&]:focus-visible:outline-offset-(--focus-offset)',
        'forced-colors:[:root[data-eg-register=pulso]_&]:focus-visible:outline-[color:Highlight]'
      ]
    }
  ]
});

export const buttonIconVariants = cva(
  'eg-btn__icon inline-flex flex-none items-center justify-center fill-none stroke-current stroke-(length:--icon-stroke) [stroke-linecap:round] [stroke-linejoin:round] transform-none translate-none motion-reduce:transition-none motion-reduce:transform-none motion-reduce:translate-none [&>svg]:block [&>svg]:size-full',
  {
    variants: { size: { lg: 'size-(--icon-size)', md: 'size-(--icon-size)', sm: 'size-4' } },
    defaultVariants: { size: 'md' }
  }
);
