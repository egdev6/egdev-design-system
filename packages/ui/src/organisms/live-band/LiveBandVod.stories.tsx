/// <reference types="vite/client" />
import type { Meta, StoryObj } from '@storybook/react-vite';
import { type ReactNode, type SyntheticEvent, useState } from 'react';
import { createPortal } from 'react-dom';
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

function PulsoDocument({ children }: { children: ReactNode }) {
  const [body, setBody] = useState<HTMLBodyElement | null>(null);
  function load({ currentTarget }: SyntheticEvent<HTMLIFrameElement>) {
    const preview = currentTarget.contentDocument;
    if (!preview) {
      return;
    }
    const styles = currentTarget.ownerDocument.head.querySelectorAll('link[rel="stylesheet"], style');
    preview.head.append(...Array.from(styles, (sheet) => preview.importNode(sheet, true)));
    setBody(preview.querySelector('body'));
  }
  return (
    <>
      <iframe
        title='Pulso recording preview'
        width={640}
        height={480}
        className='block max-w-full border-0'
        srcDoc='<!doctype html><html lang="en" data-eg-register="pulso"><body class="m-0 p-4 bg-canvas text-fg-default"></body></html>'
        onLoad={load}
      />
      {body && createPortal(children, body)}
    </>
  );
}

/** Only the thumbnail is framed in Pulso. The title and date need no padded body wrapper. */
export const PulsoArchive: Story = {
  args: {
    thumbnail: { src: diagnostic, alt: '' },
    durationText: '1 hr 23 min',
    children: (
      <>
        <strong className='block'>Build a better workbench</strong>
        <time dateTime='2026-01-01'>January 1, 2026</time>
      </>
    )
  },
  render: (args) => (
    <PulsoDocument>
      <LiveBandVod {...args} />
    </PulsoDocument>
  )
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
