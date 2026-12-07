import type { Meta, StoryObj } from '@storybook/react-vite';
import { useId, useState } from 'react';
import { action } from 'storybook/actions';
import { GaugeGroup, type GaugeGroupItems } from '../../molecules/gauge-group';
import { Surface } from '../surface';
import { Pressable, type PressableProps } from './index';

/**
 * ## Description
 * Adds a native action and visible focus to caller-owned content without painting a button surface.
 *
 * ## Dependencies
 * Radix Slot applies the recipe to a compatible asChild host. GaugeGroup and Surface supply the
 * orb and tile content in the examples; neither is a dependency of Pressable itself.
 *
 * ## Usage guidelines
 * Provide a meaningful label even with decorative content. For a circle, use the full radius with square content.
 * Reserve space for the focus ring and size the content for a 44px touch target when needed.
 * Keep controls out of the content, and keep the readings accessible outside decorative art.
 * Use asChild only with a single keyboard-operable host that accepts props and forwards its ref.
 */
const meta: Meta<typeof Pressable> = {
  title: 'Primitives/Pressable',
  component: Pressable,
  tags: ['autodocs']
};

export default meta;
type Story = StoryObj<typeof Pressable>;

/** The native non-submit button uses the default rounded outline and reports activation. */
export const Default: Story = {
  args: { label: 'Open settings', children: 'Open settings', onClick: action('onClick') }
};

/** Disabled native action is dimmed, skipped by Tab and cannot activate. */
export const Disabled: Story = {
  args: { label: 'Preview unavailable', children: 'Preview unavailable', disabled: true, onClick: action('onClick') }
};

/** Slot keeps the link semantics and applies focus and feedback without adding a button wrapper. */
export const AsChildLink: Story = {
  args: { label: 'Read project notes', onClick: action('onClick') },
  render: (args) => (
    <Pressable {...args} asChild={true}>
      <a href='#project-notes'>Read project notes</a>
    </Pressable>
  )
};

const readings = [
  { label: 'Processor', value: 68, valueText: '68%' },
  { label: 'Memory', value: 52, valueText: '52%' },
  { label: 'Disk', value: 29, valueText: '29%' }
] satisfies GaugeGroupItems;

function OrbDisclosure(args: PressableProps) {
  const panelId = useId();
  const [expanded, setExpanded] = useState(false);
  return (
    <div className='flex flex-col items-start gap-3'>
      <Pressable
        {...args}
        asChild={false}
        aria-expanded={expanded}
        aria-controls={panelId}
        onClick={(event) => {
          setExpanded((open) => !open);
          args.onClick?.(event);
        }}
      >
        <svg aria-hidden='true' focusable='false' className='block size-14'>
          <foreignObject width='100%' height='100%'>
            <GaugeGroup label='System load' items={readings} size='sm' density='compact' hideList={true} center='IO' />
          </foreignObject>
        </svg>
      </Pressable>
      <dl id={panelId} hidden={!expanded}>
        {readings.map(({ label, valueText }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{valueText}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/**
 * The compact three-reading GaugeGroup supplies the diameter. SVG keeps its flow markup out of the
 * button's HTML content model and hides decorative art. Activating the orb exposes the separate readings.
 */
export const CompactOrb: Story = {
  args: { label: 'Performance readings', radius: 'full', onClick: action('onClick') },
  render: (args) => <OrbDisclosure {...args} />
};

/** The tile content supplies its own surface; the rounded action adds focus and motion, not paint. */
export const RoundedTile: Story = {
  args: { label: 'Review workspace', radius: 'md', onClick: action('onClick') },
  render: ({ ref: _ref, ...args }) => (
    <Pressable {...args} asChild={false}>
      <Surface asChild={true} tone='surface-1' elevation={0} radius='md' padding='sm'>
        <span className='inline-flex'>Review workspace</span>
      </Surface>
    </Pressable>
  )
};
