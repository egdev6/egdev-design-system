/// <reference types="vite/client" />
import type { Meta, StoryObj } from '@storybook/react-vite';
import cover from '../../../../../docs/components/photo-frame/v0.3/fixtures/diagnostic.svg?url';
import { Carousel } from '../carousel';
import { TipCard } from './TipCard';

/**
 * ## Description
 * A passive 2:3 tip poster for short technical tips, quick posts or cover cards in web views.
 * It carries a fixed-proportion cover image, an optional category badge and one mono technical
 * label that wraps below the cover on the raised Material frame by default.
 *
 * ## Dependencies
 * - PhotoFrame: renders the cover and reserves the 2:3 proportion through its numeric ratio.
 * - Badge (solid brand): renders the optional category word in the caption row.
 * - Surface recipes: the raised frame composes `surfaceVariants` internally.
 *
 * ## Usage guidelines
 * The poster is passive: no tab stop, no hover zoom, no active glow and no coverflow offsets;
 * moving through a collection belongs to the host (a Carousel or the documented TipsSlider
 * recipe). The 2:3 proportion is fixed by the component — consumers set the width through
 * `className`, which supports outer layout only. Labels wrap without truncation.
 * Opt into `variant="overlay"` to place the caption over the lower edge. The Pulso document
 * register uses a near-black frame and local caption scrim; other registers and reduced
 * transparency keep an opaque caption. A short badge and heading share a row when they fit;
 * a longer caption can grow below the cover without changing its 2:3 ratio.
 */
const meta: Meta<typeof TipCard> = {
  title: 'Molecules/TipCard',
  component: TipCard,
  tags: ['autodocs'],
  parameters: {
    layout: 'padded'
  }
};

export default meta;

type Story = StoryObj<typeof TipCard>;

const args = {
  title: 'Ship faster with agents',
  badge: 'Tip',
  src: cover,
  alt: 'Diagnostic grid cover of the ship-faster tip'
};

/** Required cover and label plus the solid brand category badge, preserving every default. */
export const Default: Story = { args };

/** The caption row keeps the mono label alone when no badge is supplied. */
export const WithoutBadge: Story = { args: { ...args, badge: undefined } };

/** The native heading rank changes the outline position, never the mono label typography. */
export const HeadingRanks: Story = {
  render: () => (
    <div className='flex max-w-xl flex-row flex-wrap gap-6'>
      <div className='w-56'>
        <TipCard {...args} title='Section child' level={3} />
      </div>
      <div className='w-56'>
        <TipCard {...args} title='Nested group' level={4} />
      </div>
    </div>
  )
};

/** The card fixes the 2:3 cover proportion; only the consumer-supplied width changes. */
export const Ratios: Story = {
  render: () => (
    <div className='flex max-w-3xl flex-row flex-wrap items-start gap-6'>
      <div className='w-48'>
        <TipCard {...args} title='Narrow poster' />
      </div>
      <div className='w-72'>
        <TipCard {...args} title='Wide poster' />
      </div>
    </div>
  )
};

/** The nine cover crop alignments; the crop never mirrors the image. */
export const FocalPoints: Story = {
  render: () => (
    <div className='grid max-w-4xl grid-cols-3 gap-6'>
      {(
        ['center', 'top', 'bottom', 'left', 'right', 'left-top', 'right-top', 'left-bottom', 'right-bottom'] as const
      ).map((focalPoint) => (
        <TipCard key={focalPoint} {...args} title={`Crop: ${focalPoint}`} focalPoint={focalPoint} />
      ))}
    </div>
  )
};

/** A long technical label wraps at word boundaries; it is never ellipsised or clamped. */
export const LongLabel: Story = {
  args: {
    ...args,
    title: 'A deliberately long technical label that wraps across several lines in a narrow poster'
  },
  render: (props) => (
    <div className='w-48'>
      <TipCard {...props} />
    </div>
  )
};

/** Two consumer widths keep the same reserved 2:3 cover and caption row. */
export const Widths: Story = {
  render: () => (
    <div className='flex max-w-2xl flex-row flex-wrap items-start gap-6'>
      <div className='w-48'>
        <TipCard {...args} title='Poster at 12rem' />
      </div>
      <div className='w-80'>
        <TipCard {...args} title='Poster at 20rem' />
      </div>
    </div>
  )
};

/** A short category and heading share the lower edge of the poster in the default register. */
export const Overlay: Story = {
  args: { ...args, variant: 'overlay', title: 'Ship faster' },
  render: (props) => (
    <div className='w-72 max-w-full'>
      <TipCard {...props} />
    </div>
  )
};

/** The Pulso overlay keeps short and wrapped captions legible without filtering the poster image. */
export const PulsoOverlay: Story = {
  args: { ...args, variant: 'overlay', title: 'Ship faster' },
  parameters: { docs: { story: { inline: false } } },
  beforeEach: ({ viewMode }) => {
    if (
      typeof document === 'undefined' ||
      viewMode !== 'story' ||
      !document.location.pathname.endsWith('/iframe.html')
    ) {
      return;
    }
    const root = document.documentElement;
    const attribute = 'data-eg-register';
    const previous = root.getAttribute(attribute);
    root.setAttribute(attribute, 'pulso');
    return () => {
      if (previous === null) {
        root.removeAttribute(attribute);
      } else {
        root.setAttribute(attribute, previous);
      }
    };
  },
  render: (props) => (
    <div className='flex flex-wrap items-start gap-6'>
      <TipCard {...props} className='w-72 max-w-full' />
      <TipCard
        {...props}
        title='Keep the whole caption readable as the poster gets narrower'
        className='w-40 max-w-full'
      />
    </div>
  )
};

/** The caption wraps and grows into the well below a narrow poster. */
export const OverlayLongLabel: Story = {
  args: {
    ...args,
    variant: 'overlay',
    title: 'Keep technical titles legible when the poster is narrow and the caption needs several lines'
  },
  render: (props) => (
    <div className='w-40 max-w-full'>
      <TipCard {...props} />
    </div>
  )
};

/** Carousel owns the current frame and keyboard navigation; its posters remain passive. */
export const OverlayRail: Story = {
  render: () => (
    <Carousel
      label='Technical tips'
      trackLayout='rail'
      variant='current-emphasis'
      defaultValue='Test the result'
      items={['Ship faster', 'Test the result', 'Keep notes'].map((title) => ({
        value: title,
        label: title,
        children: <TipCard {...args} title={title} alt={`Diagnostic grid cover for ${title}`} variant='overlay' />
      }))}
    />
  )
};
