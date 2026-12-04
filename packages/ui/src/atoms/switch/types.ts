import { cva } from 'class-variance-authority';
import type { ComponentPropsWithoutRef } from 'react';

export type SwitchSize = 'sm' | 'md' | 'lg';

/**
 * Native button attributes forwarded to the root; Radix owns state, type and content.
 * disabled and name are re-declared below with their documented controls, so the native
 * declarations are omitted to keep a single documented source per prop.
 */
export type SwitchNativeProps = Omit<
  ComponentPropsWithoutRef<'button'>,
  'checked' | 'defaultChecked' | 'onChange' | 'value' | 'type' | 'children' | 'disabled' | 'name'
>;

export type SwitchProps = SwitchNativeProps & {
  /**
   * Controlled on/off state. When omitted the switch is uncontrolled and starts from defaultChecked.
   * @control boolean
   */
  checked?: boolean;
  /**
   * Initial on/off state when uncontrolled.
   * @control boolean
   * @default false
   */
  defaultChecked?: boolean;
  /**
   * Called with the next state when the user toggles the switch; apply the immediate effect here.
   * @control false
   * @controlReason Event handler with no serializable value; see the Controlled story.
   */
  onCheckedChange?: (checked: boolean) => void;
  /**
   * Removes the switch from the Tab order and blocks toggling; dims it to 45% opacity.
   * @control boolean
   * @default false
   */
  disabled?: boolean;
  /**
   * Marks the switch as required for form validation.
   * @control boolean
   * @default false
   */
  required?: boolean;
  /**
   * Form field name submitted with the value while the switch is on. No field is submitted when omitted.
   * @control text
   */
  name?: string;
  /**
   * Value submitted with the form while the switch is on.
   * @control text
   * @default on
   */
  value?: string;
  /**
   * Track and thumb size preset. Invalid values use md. The host owns the 44px touch target at every size.
   * @control select
   * @default md
   */
  size?: SwitchSize;
};

/** Track: Material well when off, primary bevel and halo when on, with the focus ring winning in both states. */
export const switchVariants = cva(
  [
    'eg-switch relative inline-block shrink-0 box-border p-0 rounded-full border border-solid border-control-boundary bg-control-well shadow-[var(--shadow-well)] cursor-pointer',
    'transition-[background-color,border-color] ease-out duration-[var(--duration-fast)] motion-reduce:transition-none',
    'data-[state=checked]:bg-[image:var(--gradient-state-selected)] data-[state=checked]:border-state-selected data-[state=checked]:shadow-[var(--shadow-state-selected)]',
    'focus-visible:outline-none focus-visible:shadow-[var(--shadow-focus)] data-[state=checked]:focus-visible:shadow-[var(--shadow-focus)]',
    // #553: forced colors drops box-shadow, so a system-color line stands in for the focus indicator.
    'forced-colors:focus-visible:outline-solid forced-colors:focus-visible:outline-(length:--focus-width) forced-colors:focus-visible:outline-offset-(--focus-offset) forced-colors:focus-visible:outline-[color:Highlight]',
    // #219 option A: error lives inside the control. Unchecked errors tint the well; checked errors
    // keep their opaque primary fill, so only the danger border width and color apply there.
    'aria-invalid:border-status-danger aria-invalid:border-(length:--border-width-invalid) aria-invalid:bg-status-danger-bg',
    'aria-invalid:data-[state=checked]:border-status-danger aria-invalid:data-[state=checked]:border-(length:--border-width-invalid)',
    'disabled:opacity-45 disabled:pointer-events-none disabled:cursor-not-allowed'
  ],
  {
    variants: { size: { sm: 'w-7 h-4', md: 'w-9 h-5', lg: 'w-11 h-6' } },
    defaultVariants: { size: 'md' }
  }
);

/**
 * Thumb: knob inset at the inline start that travels toward the inline end and turns black when on.
 * The inset is logical and the travel is reversed in right-to-left contexts, so it mirrors (#432).
 */
export const switchThumbVariants = cva(
  'absolute top-0.5 start-0.5 rounded-full bg-fg-secondary transition-[translate,background-color] ease-out duration-[var(--duration-fast)] motion-reduce:transition-none data-[state=checked]:bg-on-selected',
  {
    variants: {
      size: {
        sm: 'size-2.5 data-[state=checked]:translate-x-3 rtl:data-[state=checked]:-translate-x-3',
        md: 'size-3.5 data-[state=checked]:translate-x-4 rtl:data-[state=checked]:-translate-x-4',
        lg: 'size-4.5 data-[state=checked]:translate-x-5 rtl:data-[state=checked]:-translate-x-5'
      }
    },
    defaultVariants: { size: 'md' }
  }
);
