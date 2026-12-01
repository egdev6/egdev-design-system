import type { Meta, StoryObj } from '@storybook/react-vite';
import { useId, useState } from 'react';
import { action } from 'storybook/actions';
import { Switch } from './Switch';

/**
 * ## Description
 * A bare on/off switch for settings with immediate effect. The default `md` track is 28.8 × 16px;
 * choose `sm` or `lg` to fit a smaller or larger placement. Off is a recessed well with a grey
 * thumb; on uses the selected gradient and halo and moves the black thumb to the end.
 *
 * ## Dependencies
 * Built on Radix Switch, which owns `role="switch"`, `aria-checked`, Space/Enter activation and
 * the hidden form input. No stylesheet is required.
 *
 * ## Usage guidelines
 * Always give it an accessible name: a native `<label htmlFor>`, `aria-labelledby` or `aria-label`.
 * Apply the effect in `onCheckedChange`; if it fails, revert the controlled `checked` value. Use
 * Checkbox for options saved later with a form and Toggle for pressed toolbar buttons. The
 * host owns the 44px touch target at every size. className supports root layout (margin, alignment) only.
 */
const meta: Meta<typeof Switch> = {
  title: 'Atoms/Switch',
  component: Switch,
  tags: ['autodocs']
};

export default meta;
type Story = StoryObj<typeof Switch>;

/** Uncontrolled switch starting off; only the accessible name and the change action are supplied. */
export const Default: Story = {
  args: { 'aria-label': 'Stream alerts', onCheckedChange: action('onCheckedChange') }
};

/** Consumer-owned state: the immediate effect is applied in onCheckedChange. */
export const Controlled: Story = {
  render: () => {
    const [visible, setVisible] = useState(true);
    const id = useId();
    return (
      <div className='flex items-center gap-3 font-sans text-body-default text-fg-default'>
        <Switch
          id={id}
          checked={visible}
          onCheckedChange={(next) => {
            setVisible(next);
            action('onCheckedChange')(next);
          }}
        />
        <label htmlFor={id}>Overlay {visible ? 'visible' : 'hidden'}</label>
      </div>
    );
  }
};

/** Disabled switches leave the Tab order, ignore clicks and dim to 45% in both states. */
export const Disabled: Story = {
  render: () => (
    <div className='flex items-center gap-4'>
      <Switch aria-label='Disabled off' disabled={true} />
      <Switch aria-label='Disabled on' disabled={true} defaultChecked={true} />
    </div>
  )
};

/** Off and on side by side, matching the specimen; Tab onto either to see the focus ring. */
export const States: Story = {
  render: () => (
    <div className='flex items-center gap-4'>
      <Switch aria-label='Off' />
      <Switch aria-label='On' defaultChecked={true} />
    </div>
  )
};

/** All three sizes on and off, with invalid examples at the extremes. Tab to inspect the focus ring. */
export const Sizes: Story = {
  render: () => (
    <div className='grid gap-y-2 font-sans text-body-default text-fg-default'>
      {(['sm', 'md', 'lg'] as const).flatMap((size) =>
        (size === 'md' ? [false] : [false, true]).map((invalid) => (
          <div key={`${size}-${invalid}`} className='flex flex-wrap gap-x-4'>
            {[false, true].map((checked) => (
              <label key={String(checked)} className='flex min-h-14 items-center gap-2'>
                <Switch size={size} defaultChecked={checked} aria-invalid={invalid || undefined} />
                {`${size} ${invalid ? 'invalid ' : ''}${checked ? 'on' : 'off'}`}
              </label>
            ))}
          </div>
        ))
      )}
    </div>
  )
};

/** Invalid in both states: the danger border doubles in width; the unchecked well is tinted. */
export const Invalid: Story = {
  render: () => (
    <div className='flex items-center gap-4'>
      <Switch aria-label='Invalid off' aria-invalid='true' />
      <Switch aria-label='Invalid on' aria-invalid='true' defaultChecked={true} />
    </div>
  )
};

/** A native label names the switch and toggles it when clicked, as Field's choice layout composes it. */
export const WithLabel: Story = {
  render: () => {
    const id = useId();
    return (
      <div className='flex items-center gap-3 font-sans text-body-default text-fg-default'>
        <Switch id={id} />
        <label htmlFor={id}>Play a sound on new followers</label>
      </div>
    );
  }
};
