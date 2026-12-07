import { cva } from 'class-variance-authority';
import type { ComponentPropsWithoutRef, HTMLAttributes, ReactElement, ReactNode, RefAttributes } from 'react';

/** Corner radius preset mapped to --radius-*; neither preset changes the action's dimensions. */
export type PressableRadius = 'md' | 'full';

type PressableOwnProps = {
  /**
   * Meaningful, non-blank accessible name. A non-blank native aria-label overrides it;
   * aria-labelledby keeps its standard precedence.
   * @control text
   */
  label: string;
  /**
   * Corner radius only. Full gives a circle around square content and a pill otherwise.
   * @default md
   * @control select
   */
  radius?: PressableRadius;
};

type PressableNativeProps = Omit<ComponentPropsWithoutRef<'button'>, 'children'> &
  PressableOwnProps & {
    /**
     * Merge onto one compatible host through Radix Slot instead of rendering a native button.
     * @default false
     * @control boolean
     */
    asChild?: false;
    /**
     * Phrasing content without nested controls or tab stops; sizes the button.
     * @control false
     * @controlReason Non-serializable ReactNode; see CompactOrb and RoundedTile.
     */
    children?: ReactNode;
  };

type PressableSlottedProps = Omit<HTMLAttributes<HTMLElement>, 'children'> &
  Pick<ComponentPropsWithoutRef<'button'>, 'disabled'> &
  PressableOwnProps & {
    /**
     * Merge onto one compatible host through Radix Slot instead of rendering a native button.
     * @control boolean
     */
    asChild: true;
    /**
     * One keyboard-operable host, such as a button or link, that spreads props and forwards its ref.
     * @control false
     * @controlReason Non-serializable ReactElement; see AsChildLink.
     */
    children: ReactElement;
  };

/**
 * Bare action; className supports only root placement utilities, not paint or sizing.
 * Slotted hosts own their element-specific attributes and must not override naming or disabled state.
 */
export type PressableProps = PressableNativeProps | PressableSlottedProps;

/** The native branch forwards a button ref; a slotted host can be another HTMLElement. */
export type PressableComponent = {
  (
    props:
      | (PressableNativeProps & RefAttributes<HTMLButtonElement>)
      | (PressableSlottedProps & RefAttributes<HTMLElement>)
  ): ReactNode;
  displayName?: string;
};

export const pressableVariants = cva(
  [
    'eg-pressable inline-flex size-fit items-center justify-center appearance-none cursor-pointer',
    'border-0 p-0 bg-transparent bg-none shadow-none text-inherit [font:inherit]',
    'focus-visible:outline-none focus-visible:[box-shadow:var(--shadow-focus)]',
    // #553: forced colors drops shadows, so hand off to a system-color outline.
    'forced-colors:focus-visible:outline-solid forced-colors:focus-visible:outline-(length:--focus-width) forced-colors:focus-visible:outline-offset-(--focus-offset) forced-colors:focus-visible:outline-[color:Highlight]',
    'disabled:opacity-45 disabled:pointer-events-none disabled:cursor-not-allowed',
    'data-disabled:opacity-45 data-disabled:pointer-events-none data-disabled:cursor-not-allowed',
    'motion-safe:transition-transform motion-safe:duration-(--duration-fast) motion-safe:ease-spring',
    'motion-safe:[&:not(:disabled):not([data-disabled]):not(:active)]:hover:-translate-y-(--border-width)',
    'motion-safe:[&:not(:disabled):not([data-disabled])]:active:translate-y-(--border-width)',
    'motion-safe:[&:not(:disabled):not([data-disabled])]:active:duration-(--duration-press)',
    'motion-safe:[&:not(:disabled):not([data-disabled])]:active:ease-snappy'
  ],
  {
    variants: { radius: { md: 'rounded-md', full: 'rounded-full' } },
    defaultVariants: { radius: 'md' }
  }
);
