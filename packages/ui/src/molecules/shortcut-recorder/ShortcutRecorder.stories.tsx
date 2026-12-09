import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { action } from 'storybook/actions';
import { Field } from '../field';
import { ShortcutRecorder } from './ShortcutRecorder';
import type { ShortcutRecorderValue } from './types';

/**
 * ## Description
 * Records one keyboard combination for an application setting. The app owns availability,
 * registration and any conversion to an accelerator.
 *
 * ## Dependencies
 * Kbd shows each key. IconButton and Button provide native actions; FieldMessage and
 * VisuallyHidden provide visible and nonvisual feedback.
 *
 * ## Usage guidelines
 * Activate the keyboard button, then press at least one modifier and one other key.
 * Escape or leaving the button cancels. Tab and Shift+Tab still move focus normally.
 * In stacked Field, the label and descriptions are linked to the record button automatically.
 * Use size="sm" to match compact settings actions. Use className only for root placement.
 */
const meta: Meta<typeof ShortcutRecorder> = {
  title: 'Molecules/ShortcutRecorder',
  component: ShortcutRecorder,
  tags: ['autodocs']
};
export default meta;
type Story = StoryObj<typeof ShortcutRecorder>;

/** Starts empty with the default English copy and no clear action. */
export const Default: Story = {};

/** A saved binding uses one keycap per key and can be replaced or cleared. */
export const WithShortcut: Story = {
  args: {
    defaultValue: { modifiers: ['ctrl', 'shift'], key: 'k' },
    onValueChange: action('Shortcut changed')
  }
};

/** Match compact settings actions while keeping the saved binding editable. */
export const Small: Story = {
  args: { size: 'sm', defaultValue: { modifiers: ['ctrl', 'shift'], key: 'k' } }
};

/** A consumer error stays visible independently of the recording prompt. */
export const Unavailable: Story = {
  args: {
    defaultValue: { modifiers: ['alt'], key: 'j' },
    error: 'Another application is using this shortcut.'
  }
};

/** A settings field provides the name and descriptions; the consumer controls the selected chord. */
export const WithField: Story = {
  render: function ShortcutField(args) {
    const [value, setValue] = useState<ShortcutRecorderValue | null>({ modifiers: ['ctrl'], key: 'k' });
    return (
      <Field
        label='Quick menu shortcut'
        hint='Use a combination that is not already assigned.'
        aside='Press Escape to cancel recording.'
      >
        <ShortcutRecorder {...args} value={value} onValueChange={setValue} />
      </Field>
    );
  }
};

/** Override only the copy an application needs, without changing its stored values. */
export const CustomCopy: Story = {
  args: {
    messages: {
      record: 'Set hotkey',
      empty: 'Not assigned',
      recording: 'Waiting for a key combination…',
      modifierLabel: (modifier) => ({ ctrl: 'Control', alt: 'Alt', shift: 'Shift', meta: 'Super' })[modifier]
    }
  }
};
