import type { Meta, StoryObj } from '@storybook/react-vite';
import { Flag } from './Flag';

/**
 * ## Description
 * A decorative national flag drawn as inline SVG, independent of platform emoji fonts.
 *
 * ## Usage guidelines
 * Provide a text or accessible name outside the artwork. In LanguageSwitcher, pass Flag as the
 * item's icon and keep its full language label, even with hideLabel. The artwork keeps its inks
 * in forced colors; the frame switches to a system-color outline.
 */
const meta: Meta<typeof Flag> = {
  title: 'Atoms/Flag',
  component: Flag,
  tags: ['autodocs']
};

export default meta;
type Story = StoryObj<typeof Flag>;

/** Spain's red and yellow bands, simplified without the coat of arms at icon-slot size. */
export const Spain: Story = { args: { code: 'es' } };

/** The United Kingdom's Union Jack in the same 3:2 frame, with its offset diagonals. */
export const UnitedKingdom: Story = { args: { code: 'gb' } };
