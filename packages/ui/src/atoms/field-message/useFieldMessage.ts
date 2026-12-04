import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import { cn } from '@/lib/cn';
import type { IconName } from '../icon';
import {
  type FieldMessageProps,
  type FieldMessageTone,
  fieldMessageIconVariants,
  fieldMessageTextVariants,
  fieldMessageVariants
} from './types';

const toneIcons: Record<FieldMessageTone, IconName | undefined> = {
  description: undefined,
  info: 'info',
  warning: 'alert',
  success: 'circle-check',
  error: 'circle-alert'
};

/** Share the omission rule with Field so it only references descriptions that render. */
export function hasFieldMessageContent(children: ReactNode): boolean {
  return children != null && typeof children !== 'boolean' && children !== '';
}

export type UseFieldMessageResult = {
  visible: boolean;
  rootTag: 'p' | 'div';
  contentTag: 'span' | 'div';
  children: ReactNode;
  icon: IconName | undefined;
  rootProps: ComponentPropsWithoutRef<'p'>;
  iconProps: { className: string };
  textProps: { className: string };
};

/** Derive visual parts only; leave ids, validation and announcements consumer-owned. */
export function useFieldMessage({
  children,
  tone = 'description',
  icon,
  className,
  ...rest
}: FieldMessageProps): UseFieldMessageResult {
  const plainText = typeof children === 'string';
  return {
    visible: hasFieldMessageContent(children),
    rootTag: plainText ? 'p' : 'div',
    contentTag: plainText ? 'span' : 'div',
    children,
    icon: icon ?? toneIcons[tone],
    rootProps: { ...rest, className: cn(fieldMessageVariants({ tone }), className) },
    iconProps: { className: cn(fieldMessageIconVariants()) },
    textProps: { className: cn(fieldMessageTextVariants()) }
  };
}
