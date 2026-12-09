import { cva } from 'class-variance-authority';
import type { ComponentPropsWithoutRef } from 'react';

/** Platform-neutral modifiers in canonical order: Ctrl, Alt, Shift, Meta (including Win/Super). */
export type ShortcutModifier = 'ctrl' | 'alt' | 'shift' | 'meta';

/** One or more unique ordered modifiers and one non-modifier DOM key. */
export type ShortcutRecorderValue = {
  readonly modifiers: readonly [ShortcutModifier, ...ShortcutModifier[]];
  /** Layout-sensitive key: ASCII letters are lowercase, a space is Space, named keys are unchanged. */
  readonly key: string;
};

/** Built-in text and keycap formatters; provide non-empty localized overrides. */
export type ShortcutRecorderMessages = {
  /** Standalone accessible name and pointer title of the record action. */
  record: string;
  /** Visible name of the clear action. */
  clear: string;
  /** Readout when there is no shortcut. */
  empty: string;
  /** Prompt while the component is listening for a key. */
  recording: string;
  /** Inline guidance after an unusable key press. */
  invalid: string;
  /** Announcement when recording ends without a capture. */
  canceled: string;
  /** Capture acknowledgment, independent of application acceptance or registration. */
  captured: string;
  /** Display/spoken label for one modifier; does not change the stored value. */
  modifierLabel: (modifier: ShortcutModifier) => string;
  /** Display/spoken label for a non-modifier key; does not change the stored value. */
  keyLabel: (key: string) => string;
};

type RecordButtonAttributes = Pick<
  ComponentPropsWithoutRef<'button'>,
  'id' | 'aria-labelledby' | 'aria-describedby' | 'aria-invalid'
>;

/**
 * Records one combination on demand; the application owns availability and registration.
 * Inherited id and ARIA attributes reach the native record button for stacked Field composition.
 * className supports root placement (margins, alignment and flex/grid item placement), merged last
 * with cn for recognized utility conflicts. No public part overrides, ref or asChild.
 */
export type ShortcutRecorderProps = RecordButtonAttributes &
  Pick<ComponentPropsWithoutRef<'div'>, 'className'> & {
    /**
     * Use sm for compact record and clear controls and tighter keycaps. md keeps the original appearance.
     * @default md
     * @control select
     */
    size?: 'sm' | 'md';
    /**
     * Controlled normalized shortcut; null means none. Omit for an uncontrolled recorder.
     * @control false
     * @controlReason The structured chord-or-null union is not a scalar control; see WithField.
     */
    value?: ShortcutRecorderValue | null;
    /**
     * Initial normalized value when uncontrolled, read once. Ignored in controlled mode.
     * @default null
     * @control false
     * @controlReason The structured chord-or-null union is not a scalar control; see WithShortcut.
     */
    defaultValue?: ShortcutRecorderValue | null;
    /**
     * Receives each successful capture or null on clear, never a prop update or canceled attempt.
     * @control false
     * @controlReason Callback functions cannot be edited in a control; see WithShortcut and WithField.
     */
    onValueChange?: (value: ShortcutRecorderValue | null) => void;
    /**
     * Consumer validation text for the record button; empty or omitted means no local error.
     * @control text
     */
    error?: string;
    /**
     * Optional text and keycap formatter overrides; omitted entries use the English defaults.
     * @control false
     * @controlReason This dictionary includes non-serializable keycap formatters; see CustomCopy.
     */
    messages?: Partial<ShortcutRecorderMessages>;
  };

/** Structural layout only; the reused atoms own Material and typography. */
export const shortcutRecorderVariants = cva('eg-shortcut-recorder flex min-w-0 flex-wrap items-start gap-4');
export const shortcutRecorderStatusVariants = cva('flex min-w-0 flex-col gap-2');
export const shortcutRecorderKeysVariants = cva('flex flex-wrap items-center gap-1');
export const shortcutRecorderActionsVariants = cva('flex min-w-0 flex-wrap items-center', {
  variants: { size: { sm: 'gap-4', md: 'gap-3' } }
});
