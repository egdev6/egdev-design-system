'use client';

import { forwardRef, type Ref } from 'react';
import { Slot } from '../slot';
import type { PressableComponent, PressableProps } from './types';
import { usePressable } from './usePressable';

const PressableRoot = forwardRef<HTMLElement, PressableProps>((props, ref) => {
  const pressable = usePressable(props);
  return pressable.asChild ? (
    <Slot {...pressable.rootProps} ref={ref} />
  ) : (
    <button {...pressable.rootProps} ref={ref as Ref<HTMLButtonElement>} />
  );
});

PressableRoot.displayName = 'Pressable';

/** Content-sized native action or slotted host with a required name and no surface paint. */
export const Pressable: PressableComponent = PressableRoot;
