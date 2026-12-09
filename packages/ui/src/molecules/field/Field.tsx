'use client';

import * as SlotPrimitive from '@radix-ui/react-slot';
import type { FC } from 'react';
import { FieldMessage } from '../../atoms/field-message';
import { Label } from '../../primitives/label';
import { VisuallyHidden } from '../../primitives/visually-hidden';
import type { FieldProps } from './types';
import { useField } from './useField';

/** Label and descriptions for one consumer-owned control, independent of any form library. */
export const Field: FC<FieldProps> = (props) => {
  const field = useField(props);
  const messageNode = field.message ? (
    <div {...field.messageWrapperProps}>
      <FieldMessage {...field.messageProps}>{field.message}</FieldMessage>
    </div>
  ) : null;
  const counterNode = field.counter ? (
    <span {...field.counterProps}>
      {field.counter.value} / {field.counter.max}
    </span>
  ) : null;
  return (
    <div {...field.rootProps}>
      {field.choice && !field.trailing ? (
        <SlotPrimitive.Root {...field.controlProps}>{field.children}</SlotPrimitive.Root>
      ) : null}
      <div {...field.labelRowProps}>
        {field.hideLabel ? (
          <VisuallyHidden>
            <Label {...field.labelProps}>{field.label}</Label>
          </VisuallyHidden>
        ) : (
          <Label {...field.labelProps}>{field.label}</Label>
        )}
        {field.readout !== undefined ? <output {...field.readoutProps}>{field.readout}</output> : null}
      </div>
      {field.choice ? null : <SlotPrimitive.Root {...field.controlProps}>{field.children}</SlotPrimitive.Root>}
      {field.choice ? (
        messageNode
      ) : messageNode || counterNode ? (
        <div {...field.footerRowProps}>
          {messageNode}
          {counterNode}
        </div>
      ) : null}
      {field.trailing ? <SlotPrimitive.Root {...field.controlProps}>{field.children}</SlotPrimitive.Root> : null}
      {field.asideProps ? <FieldMessage {...field.asideProps} tone='description' data-field-aside='' /> : null}
    </div>
  );
};
