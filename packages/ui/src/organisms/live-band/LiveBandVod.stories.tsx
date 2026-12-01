/// <reference types="vite/client" />
import type { Meta, StoryObj } from '@storybook/react-vite';
import diagnostic from '../../../../../docs/components/photo-frame/v0.3/fixtures/diagnostic.svg?url';
import { LiveBandVod } from './index';

/** One native recording link, with optional managed media and duration. */
const meta = {
  title: 'Organisms/LiveBand/VOD',
  component: LiveBandVod,
  tags: ['autodocs'],
  args: {
    href: '#recording',
    children: <strong className='block px-4 py-3 wrap-anywhere'>Build a better workbench</strong>
  }
} satisfies Meta<typeof LiveBandVod>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The original children-only recording link. */
export const Default: Story = {};

/** A 16:9 preview, decorative play glyph and visible recording length in the same link. */
export const WithRecordingPreview: Story = {
  args: { thumbnail: { src: diagnostic, alt: '' }, durationText: '1 hr 23 min' }
};

/** Long localized length grows into flow rather than covering play in a narrow host. */
export const LongDuration: Story = {
  args: {
    thumbnail: { src: diagnostic, alt: '' },
    durationText: 'One hour, twenty-three minutes and forty-five seconds'
  },
  decorators: [
    (Story) => (
      <div className='w-48 max-w-full'>
        <Story />
      </div>
    )
  ]
};
