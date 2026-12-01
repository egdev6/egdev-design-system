import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from '../../atoms/button';
import { SectionPanel } from './SectionPanel';

/**
 * ## Description
 * A neutral named section for settings or other related content. The visible title names the region;
 * controls inside the body are supplied by the consumer.
 *
 * ## Dependencies
 * Surface supplies the Material paint. Heading provides the native rank and compact typography.
 * Text renders optional context above the heading.
 */
const meta: Meta<typeof SectionPanel> = {
  title: 'Molecules/SectionPanel',
  component: SectionPanel,
  tags: ['autodocs']
};

export default meta;
type Story = StoryObj<typeof SectionPanel>;

/** Uses the regular inset panel with only the required content. */
export const Default: Story = {
  args: { title: 'Preferences', children: <p>Choose how this workspace behaves.</p> }
};

/** Separates the head tonally while leaving the body action fully consumer-owned. */
export const Banded: Story = {
  args: { title: 'Notifications', variant: 'banded', children: <Button>Manage alerts</Button> }
};

/** Adds context above the title without changing the accessible region name. */
export const WithEyebrow: Story = {
  args: { title: 'Privacy', eyebrow: 'Account', children: <p>Review your sharing preferences.</p> }
};
