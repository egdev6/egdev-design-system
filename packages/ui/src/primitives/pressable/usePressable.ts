'use client';

import type { ComponentPropsWithoutRef, MouseEvent } from 'react';
import { cn } from '@/lib/cn';
import type { SlotProps } from '../slot';
import { type PressableProps, pressableVariants } from './types';

type PressableModel =
  | { asChild: false; rootProps: ComponentPropsWithoutRef<'button'> }
  | { asChild: true; rootProps: SlotProps & { 'data-disabled'?: '' } };

function preventActivation(event: MouseEvent<HTMLElement>): void {
  event.preventDefault();
  event.stopPropagation();
}

/** Resolve the root recipe and preserve native behavior; only disabled Slot activation needs a guard. */
export function usePressable({
  asChild = false,
  className,
  disabled,
  label,
  radius,
  ...rest
}: PressableProps): PressableModel {
  const ariaLabel = rest['aria-label'];
  const rootProps = {
    ...rest,
    type: undefined,
    'aria-label': ariaLabel?.trim() ? ariaLabel : label,
    className: cn(pressableVariants({ radius }), className)
  };

  if (asChild) {
    return {
      asChild,
      rootProps: disabled
        ? {
            ...rootProps,
            'aria-disabled': true,
            'data-disabled': '',
            tabIndex: -1,
            // Slot runs child handlers first within each phase; guard before bubbling activation.
            onClickCapture: preventActivation,
            onAuxClickCapture: preventActivation
          }
        : rootProps
    };
  }

  return {
    asChild,
    rootProps: { ...rootProps, type: ('type' in rest ? rest.type : undefined) ?? 'button', disabled }
  };
}
