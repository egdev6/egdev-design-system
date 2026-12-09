import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Button, Checkbox, Input, Link, Select, Slider, Switch, Textarea } from '../../index';
import { Field } from './Field';

/**
 * ## Description
 * A label, FieldMessage hint or error, and optional secondary description, counter and readout
 * for one consumer-owned form control.
 *
 * ## Dependencies
 * Label and VisuallyHidden provide naming and hidden text. FieldMessage owns message appearance. Radix Slot merges attributes onto
 * Input, Textarea, Select, Slider, Checkbox, Switch or a stacked ShortcutRecorder without duplicating their recipes.
 * ShortcutRecorder forwards these relationships to its record button; see Molecules/ShortcutRecorder/With Field.
 *
 * ## Usage guidelines
 * Validation and value state belong to the consumer. Error replaces hint, without a live region.
 * The aside stays visible and described independently of an error. Its links and buttons can
 * be focused after the control; never put the only route to an action in the aside.
 * hintTone changes only guidance presentation; semantic messages include decorative icons.
 * With an error, the child must omit aria-invalid entirely or supply true/'true'; explicit
 * undefined, null, false and other conflicts are unsupported and retain Slot child precedence.
 * Slider needs its own matching label. Both choice layouts omit readout/counter; groups need a fieldset.
 * Choice-trailing puts text first; its visible label is the coarse-pointer target. When hidden,
 * the consumer must provide an equivalent usable target. Blank root space does not toggle.
 * className supports root width, margins and outer grid placement. In any layout, a root-scoping
 * class may target eg-label, eg-field-message and eg-field-readout for token-backed typography.
 * CSS cascade determines precedence, not cn. Control internals, geometry and colors are not override surfaces.
 */
const meta: Meta<typeof Field> = {
  title: 'Molecules/Field',
  component: Field,
  tags: ['autodocs'],
  args: { label: 'Title', children: <Input /> }
};
export default meta;
type Story = StoryObj<typeof Field>;

/** Required inputs only; preserves stacked and visible-label defaults. */
export const WithInput: Story = {};

/** Persistent guidance becomes the control's accessible description. */
export const WithHint: Story = { args: { hint: 'Use a short, descriptive title.' } };

/** Error replaces the hint and accompanies, rather than follows from, an over-limit counter; both share the bottom row. */
export const Invalid: Story = {
  args: {
    label: 'Post',
    hint: 'Keep it brief.',
    error: 'Shorten the post to 280 characters.',
    counter: { value: 294, max: 280 },
    children: <Input defaultValue='A post that exceeds the limit' />
  }
};

/** The path, guide and working reset stay available while the field reports an error. */
export const WithAside: Story = {
  args: { label: 'Settings path', hint: 'Enter a path or type the default shown below.' },
  render: function SettingsPath(args) {
    const defaultPath = '~/.config/quorb/settings.json';
    const [path, setPath] = useState('');
    return (
      <Field
        {...args}
        error={path.trim() ? undefined : 'Enter a settings path.'}
        aside={
          <>
            Default: <code>{defaultPath}</code>.{' '}
            <Link href='https://specifications.freedesktop.org/basedir-spec/latest/' arrow={false}>
              Configuration directory guide
            </Link>{' '}
            <Button type='button' variant='neutral' size='lg' onClick={() => setPath(defaultPath)}>
              Reset to default
            </Button>
          </>
        }
      >
        <Input value={path} onChange={(event) => setPath(event.currentTarget.value)} />
      </Field>
    );
  }
};

/** The consumer derives length; with no message, the counter occupies the bottom row alone at the end. */
export const Counter: Story = {
  args: {
    label: 'Comment',
    counter: { value: 36, max: 1250 },
    children: <Textarea defaultValue='A short comment for the release notes' />
  }
};

/** A real Select trigger is named by the label, not by its placeholder. */
export const WithSelect: Story = {
  args: {
    label: 'Visibility',
    hint: 'Choose who can see this.',
    children: (
      <Select
        options={[
          { value: 'public', label: 'Public' },
          { value: 'private', label: 'Private' }
        ]}
        defaultValue='public'
      />
    )
  }
};

/** A multiline control shares the same label and guidance rhythm as Input. */
export const WithTextarea: Story = {
  args: { label: 'Comment', hint: 'Plain text only.', children: <Textarea rows={4} /> }
};

/** Slider owns its accessible name; the linked output is a visible consumer-derived value. */
export const WithSlider: Story = {
  args: { label: 'Ring size', readout: '56 px', children: <Slider label='Ring size' defaultValue={56} /> }
};

/** Hidden text remains the accessible name through VisuallyHidden. */
export const HiddenLabel: Story = {
  args: { label: 'Search', hideLabel: true, children: <Input placeholder='Search' /> }
};

/** Checkbox comes before its clickable label; coarse pointers receive the larger row target. */
export const ChoiceCheckbox: Story = {
  args: { label: 'Remember this device', layout: 'choice', hint: 'Only on a private device.', children: <Checkbox /> }
};

/** Switch uses the same choice layout without inventing a group or an additional focus stop. */
export const ChoiceSwitch: Story = {
  args: { label: 'Notifications', layout: 'choice', hint: 'Receive release updates.', children: <Switch /> }
};

/** A text-first setting leaves the Switch's value and interaction with the consumer. */
export const TrailingSwitch: Story = {
  args: { label: 'Notifications', layout: 'choice-trailing', hint: 'Receive release updates.', children: <Switch /> }
};

/** A text-first Checkbox uses the same native label relationship. */
export const TrailingCheckbox: Story = {
  args: {
    label: 'Remember this device',
    layout: 'choice-trailing',
    hint: 'Only on a private device.',
    children: <Checkbox />
  }
};

/** Field text and the disabled Switch each retain their own single dimming treatment. */
export const TrailingDisabled: Story = {
  // TODO(#759): The approved disabled Field dimming leaves non-interactive guidance below AA.
  parameters: { a11y: { test: 'todo' } },
  args: {
    label: 'Notifications',
    layout: 'choice-trailing',
    hint: 'Unavailable for this account.',
    children: <Switch disabled={true} />
  }
};

/** A narrow host exercises ordinary wrapping and a long unbroken label without resizing the control. */
export const TrailingLongText: Story = {
  args: {
    label: 'Notifications with an ExtraordinarilyLongUnbrokenPreferenceIdentifier',
    layout: 'choice-trailing',
    hint: 'Receive updates when this preference changes.',
    children: <Switch />
  },
  decorators: [
    (Story) => (
      <div className='w-48'>
        <Story />
      </div>
    )
  ]
};

/** The logical columns mirror in an RTL host; Switch thumb mirroring is tracked separately. */
export const TrailingRtl: Story = {
  args: { label: 'Updates', layout: 'choice-trailing', hint: 'Receive release updates.', children: <Switch /> },
  decorators: [
    (Story) => (
      <div dir='rtl'>
        <Story />
      </div>
    )
  ]
};

/** A consumer-scoped token typography rule targets only the two documented Field text roots. */
export const TrailingScopedTypography: Story = {
  args: {
    label: 'Notifications',
    layout: 'choice-trailing',
    hint: 'Receive release updates.',
    className: 'settings-choice',
    children: <Switch />
  },
  decorators: [
    (Story) => (
      <>
        <style>{`
        .settings-choice.eg-field .eg-label {
          font-family: var(--font-sans);
          font-size: var(--text-body-muted);
          font-weight: var(--text-body-muted--font-weight);
          line-height: var(--text-body-muted--line-height);
        }
        .settings-choice.eg-field .eg-field-message {
          font-family: var(--font-sans);
          font-size: var(--text-body-default);
          font-weight: var(--text-body-default--font-weight);
          line-height: var(--text-body-default--line-height);
        }
      `}</style>
        <Story />
      </>
    )
  ]
};

/** The opt-in row scale wraps long (including unbroken) text in narrow LTR and RTL hosts without resizing the Switch. */
export const TrailingRowScale: Story = {
  args: {
    label: 'Notifications with an ExtraordinarilyLongUnbrokenPreferenceIdentifier',
    layout: 'choice-trailing',
    hint: 'Receive a reminder when this device reconnects after being offline.',
    className: 'settings-row',
    children: <Switch />
  },
  decorators: [
    (Story) => (
      <>
        <style>{`
        .settings-row.eg-field .eg-label {
          font-size: var(--text-row-label);
          line-height: var(--text-row-label--line-height);
          font-weight: var(--text-row-label--font-weight);
        }
        .settings-row.eg-field .eg-field-message {
          font-size: var(--text-row-description);
          line-height: var(--text-row-description--line-height);
          font-weight: var(--text-row-description--font-weight);
        }
      `}</style>
        <div className='flex flex-wrap gap-4'>
          {(['ltr', 'rtl'] as const).map((dir) => (
            <div key={dir} className='w-48' dir={dir}>
              <Story />
            </div>
          ))}
        </div>
      </>
    )
  ]
};

/** The stacked Slider row scales its label, readout and guidance in both directions without styling the Slider. */
export const SliderRowScale: Story = {
  args: {
    label: 'Ring size',
    readout: '56 px',
    hint: 'Adjust the ring diameter.',
    className: 'settings-slider-row',
    children: <Slider label='Ring size' defaultValue={56} />
  },
  decorators: [
    (Story) => (
      <>
        <style>{`
        .settings-slider-row.eg-field .eg-label,
        .settings-slider-row.eg-field .eg-field-readout {
          font-size: var(--text-row-label);
          line-height: var(--text-row-label--line-height);
          font-weight: var(--text-row-label--font-weight);
        }
        .settings-slider-row.eg-field .eg-field-message {
          font-size: var(--text-row-description);
          line-height: var(--text-row-description--line-height);
          font-weight: var(--text-row-description--font-weight);
        }
      `}</style>
        <div className='flex flex-wrap gap-4'>
          {(['ltr', 'rtl'] as const).map((dir) => (
            <div key={dir} className='w-48' dir={dir}>
              <Story />
            </div>
          ))}
        </div>
      </>
    )
  ]
};

/** Field dims its own parts once; the disabled control owns its separate opacity. The hint and counter share the bottom row. */
export const Disabled: Story = {
  // TODO(#759): The approved disabled Field dimming leaves non-interactive guidance below AA.
  parameters: { a11y: { test: 'todo' } },
  args: {
    hint: 'Editing is unavailable.',
    readout: '0 characters',
    counter: { value: 0, max: 280 },
    children: <Input disabled={true} />
  }
};

/** Informational guidance never marks the control invalid. */
export const InformationalHint: Story = { args: { label: 'Email', hint: 'Use your primary email.', hintTone: 'info' } };
/** Warning appearance is not a validation error. */
export const WarningHint: Story = { args: { hint: 'Double-check this value.', hintTone: 'warning' } };
/** Success guidance is consumer-authored, not inferred from a value. */
export const SuccessHint: Story = { args: { hint: 'Looks good.', hintTone: 'success' } };
