'use client';

import { type ComponentPropsWithoutRef, type KeyboardEvent, type RefObject, useId, useRef, useState } from 'react';
import { cn } from '@/lib/cn';
import type { ButtonProps } from '../../atoms/button';
import type { IconButtonProps } from '../../atoms/icon-button';
import {
  type ShortcutRecorderMessages,
  type ShortcutRecorderProps,
  type ShortcutRecorderValue,
  shortcutRecorderActionsVariants,
  shortcutRecorderKeysVariants,
  shortcutRecorderStatusVariants,
  shortcutRecorderVariants
} from './types';

const modifierOrder = ['ctrl', 'alt', 'shift', 'meta'] as const;
const modifierLabels = { ctrl: 'Ctrl', alt: 'Alt', shift: 'Shift', meta: 'Meta' } as const;
const unavailableKeys = new Set([
  // UI Events modifier keys, including legacy names for the platform Meta key.
  'Alt',
  'AltGraph',
  'CapsLock',
  'Control',
  'Fn',
  'FnLock',
  'Hyper',
  'Meta',
  'NumLock',
  'OS',
  'ScrollLock',
  'Shift',
  'Super',
  'Symbol',
  'SymbolLock',
  'Win',
  // No usable key value is available for these events.
  '',
  'Dead',
  'Process',
  'Unidentified'
]);

const defaultMessages: ShortcutRecorderMessages = {
  record: 'Record shortcut',
  clear: 'Clear shortcut',
  empty: 'No shortcut',
  recording: 'Press the keys…',
  invalid: 'Use at least one modifier and one other key.',
  canceled: 'Recording canceled.',
  captured: 'Shortcut captured.',
  modifierLabel: (modifier) => modifierLabels[modifier],
  keyLabel: (key) => (/^[a-z]$/.test(key) ? key.toUpperCase() : key)
};

type Session = 'idle' | 'recording' | 'invalid' | 'canceled' | 'captured';
type Model = {
  rootProps: { className: string; 'data-state': 'idle' | 'empty' | 'recording' };
  statusProps: ComponentPropsWithoutRef<'div'>;
  keysClassName: string;
  actionsClassName: string;
  keycapSize: NonNullable<ShortcutRecorderProps['size']>;
  buttonSize: 'sm' | 'lg';
  keycaps: { key: string; text: string }[];
  empty: string;
  prompt: string | undefined;
  rejection: string | undefined;
  notice: string | undefined;
  error: string | undefined;
  recordProps: Omit<IconButtonProps, 'icon'> & { ref: RefObject<HTMLButtonElement | null> };
  clear: (Pick<ButtonProps, 'onClick'> & { text: string }) | undefined;
};

function combinationFrom(event: KeyboardEvent<HTMLButtonElement>): ShortcutRecorderValue | null {
  const [modifier, ...rest] = modifierOrder.filter((name) => event[`${name}Key`]);
  if (
    !modifier ||
    unavailableKeys.has(event.key) ||
    event.nativeEvent.isComposing ||
    event.getModifierState('AltGraph')
  ) {
    return null;
  }
  const key = event.key === ' ' ? 'Space' : event.key.replace(/^[A-Z]$/, (letter) => letter.toLowerCase());
  return { modifiers: [modifier, ...rest], key };
}

/** Own the edit session; the record button and Field's native label retain their own semantics. */
export function useShortcutRecorder({
  size = 'md',
  value,
  defaultValue = null,
  onValueChange,
  messages,
  error,
  className,
  'aria-describedby': describedBy,
  ...buttonAttributes
}: ShortcutRecorderProps): Model {
  const statusId = useId();
  const recordRef = useRef<HTMLButtonElement>(null);
  const [uncontrolledValue, setUncontrolledValue] = useState(defaultValue);
  const [session, setSession] = useState<Session>('idle');
  const current = value === undefined ? uncontrolledValue : value;
  const recording = session === 'recording' || session === 'invalid';
  const recordLabel = messages?.record ?? defaultMessages.record;
  const modifierLabel = messages?.modifierLabel ?? defaultMessages.modifierLabel;
  const keyLabel = messages?.keyLabel ?? defaultMessages.keyLabel;
  const description = describedBy?.trim();
  const notice =
    session === 'canceled'
      ? (messages?.canceled ?? defaultMessages.canceled)
      : session === 'captured'
        ? (messages?.captured ?? defaultMessages.captured)
        : undefined;

  const commit = (next: ShortcutRecorderValue | null) => {
    if (value === undefined) {
      setUncontrolledValue(next);
    }
    onValueChange?.(next);
  };

  return {
    rootProps: {
      className: cn(shortcutRecorderVariants(), className),
      'data-state': recording ? 'recording' : current ? 'idle' : 'empty'
    },
    statusProps: {
      className: cn(shortcutRecorderStatusVariants()),
      id: statusId,
      role: 'status',
      'aria-live': 'polite',
      'aria-atomic': true
    },
    keysClassName: cn(shortcutRecorderKeysVariants()),
    actionsClassName: cn(shortcutRecorderActionsVariants({ size })),
    keycapSize: size,
    // Medium keeps the earlier recorder's large-button appearance.
    buttonSize: size === 'sm' ? 'sm' : 'lg',
    keycaps: current
      ? [
          ...current.modifiers.map((modifier) => ({ key: modifier, text: modifierLabel(modifier) })),
          { key: 'key', text: keyLabel(current.key) }
        ]
      : [],
    empty: messages?.empty ?? defaultMessages.empty,
    prompt: recording ? (messages?.recording ?? defaultMessages.recording) : undefined,
    rejection: session === 'invalid' ? (messages?.invalid ?? defaultMessages.invalid) : undefined,
    notice,
    error,
    recordProps: {
      ...buttonAttributes,
      ref: recordRef,
      label: recordLabel,
      title: recordLabel,
      'aria-describedby': description ? `${description} ${statusId}` : statusId,
      'aria-invalid': error ? true : buttonAttributes['aria-invalid'],
      onClick: (event) => {
        if (!recording) {
          // A pointer click does not focus native buttons on every platform.
          event.currentTarget.focus();
          setSession('recording');
        }
      },
      onBlur: () => {
        if (recording) {
          setSession('canceled');
        }
      },
      onKeyDown: (event) => {
        const tabTraversal = event.key === 'Tab' && !event.ctrlKey && !event.altKey && !event.metaKey;
        if (!recording || event.defaultPrevented || tabTraversal) {
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        if (event.key === 'Escape') {
          setSession('canceled');
          return;
        }
        if (event.repeat) {
          return;
        }
        const next = combinationFrom(event);
        if (!next) {
          setSession('invalid');
          return;
        }
        setSession('captured');
        commit(next);
      }
    },
    clear: current
      ? {
          text: messages?.clear ?? defaultMessages.clear,
          onClick: () => {
            // Clear can remove its own button. Keep the next focus target in the same control.
            recordRef.current?.focus();
            setSession('idle');
            commit(null);
          }
        }
      : undefined
  };
}
