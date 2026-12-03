/// <reference types="vite/client" />
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import diagnostic from '../../../../../docs/components/photo-frame/v0.3/fixtures/diagnostic.svg?url';
import { PhotoFrame } from './PhotoFrame';
import type { PhotoFrameProps } from './types';

/**
 * ## Description
 * Passive editorial media. The host owns image rights, useful alt and crop. Overlay captions stay selectable,
 * with a local matte and decorative diamond in Pulso and a solid plate when transparency is reduced.
 * Layout className applies only to the figure; no appearance overrides are supported.
 */
const meta: Meta<typeof PhotoFrame> = { title: 'Atoms/PhotoFrame', component: PhotoFrame, tags: ['autodocs'] };
export default meta;
type Story = StoryObj<typeof PhotoFrame>;
const args = { src: diagnostic, alt: 'Diagnostic grid with labelled edges and quadrants' };
/** Required resource and alternative only. */
export const Default: Story = { args };
/** Caption follows the media, outside the cropped viewport. */
export const WithCaption: Story = { args: { ...args, imageCaption: 'Diagnostic crop fixture, not a photograph.' } };
/** Explicit empty alternative for decorative media. */
export const Decorative: Story = { args: { ...args, alt: '', imageCaption: 'Decorative grid' } };
/** Framed media has a resting tilt, removed by reduced motion. */
export const Framed: Story = { args: { ...args, variant: 'framed', imageCaption: 'Framed diagnostic grid' } };
/** Portrait proportions exercise horizontal cropping. */
export const Portrait: Story = { args: { ...args, ratio: 'portrait', focalPoint: 'left' } };

const overlayArgs = { ...args, captionPlacement: 'overlay', imageCaption: 'Studio context' } as const;

/** A short overlay label sits at the logical lower edge over a neutral frame. */
export const CaptionOverlay: Story = { args: overlayArgs };
/** The frame leans, but the selectable caption stays level. Emulate reduced motion to level the frame. */
export const FramedOverlay: Story = { args: { ...overlayArgs, variant: 'framed' } };
/** A localized caption wraps and flows past a constrained image instead of being clipped. */
export const LongRtlOverlay: Story = {
  args: {
    ...overlayArgs,
    dir: 'rtl',
    lang: 'en-GB',
    className: 'max-w-40',
    imageCaption: 'A studio photograph with a longer description of the colour workshop and the neighbourhood gallery.'
  }
};
/** The same overlay request stays below when the host supplies the frame height. */
export const BelowFallback: Story = {
  args: { ...overlayArgs, ratio: 'auto' },
  render: (props) => (
    <div className='grid h-96'>
      <PhotoFrame {...props} />
    </div>
  )
};

function PulsoPhotoPreview(props: PhotoFrameProps) {
  const [body, setBody] = useState<HTMLElement | null>(null);
  return (
    <>
      <iframe
        className='h-128 w-full border-0'
        title='Photo frame in the Pulso register'
        srcDoc={'<!doctype html><html lang="en" data-eg-register="pulso"><body class="m-0 bg-bg-canvas"></body></html>'}
        onLoad={({ currentTarget }) => {
          const preview = currentTarget.contentDocument;
          if (preview) {
            // Reuse the actual preview cascade in this document without changing the enclosing register.
            const styles = currentTarget.ownerDocument.head.querySelectorAll('style, link[rel="stylesheet"]');
            preview.head.append(...Array.from(styles, (style) => style.cloneNode(true)));
            setBody(preview.body);
          }
        }}
      />
      {body &&
        createPortal(
          <div className='mx-auto max-w-80 p-6'>
            <PhotoFrame {...props} />
          </div>,
          body
        )}
    </>
  );
}

/** One signature treatment: a level portrait with the Pulso rim and halo in an isolated document. */
export const PulsoPortrait: Story = {
  args: { ...overlayArgs, variant: 'accented', ratio: 'portrait' },
  render: (props) => <PulsoPhotoPreview {...props} />
};

/** A framed studio image settles on fine-pointer hover. Its overlay caption stays level even as the media tilts. */
export const PulsoFramed: Story = {
  args: { ...overlayArgs, variant: 'framed', ratio: 'landscape' },
  render: (props) => <PulsoPhotoPreview {...props} />
};

/** Square proportions retain the full square diagnostic source. */
export const Square: Story = { args: { ...args, ratio: 'square' } };
/** Request metadata is passed to the image, not the figure. */
export const ResponsiveImage: Story = { args: { ...args, srcSet: `${diagnostic} 1x`, sizes: '100vw' } };
/** Request eager loading when the host needs it. */
export const EagerImage: Story = { args: { ...args, loading: 'eager' } };
/** Caption is omitted without leaving a gap. */
export const WithoutCaption: Story = { args };
/** Long captions wrap in normal flow. */
export const LongCaption: Story = {
  args: {
    ...args,
    imageCaption:
      'A deliberately long diagnostic caption that wraps in a narrow layout without being clipped by the image viewport.'
  }
};
/** The three viewport ratios share one diagnostic resource. */
export const Ratios: Story = {
  args,
  render: () => (
    <div className='grid grid-cols-3 gap-6'>
      {(['square', 'portrait', 'landscape'] as const).map((ratio) => (
        <PhotoFrame key={ratio} {...args} ratio={ratio} imageCaption={ratio} />
      ))}
    </div>
  )
};
/** The diagnostic grid exposes horizontal and vertical cover choices, including the four corners. */
export const FocalPoints: Story = {
  args,
  render: () => (
    <div className='grid grid-cols-3 gap-6'>
      {(['portrait', 'landscape', 'square'] as const).flatMap((ratio) =>
        (
          ['left', 'center', 'right', 'top', 'bottom', 'left-top', 'right-top', 'left-bottom', 'right-bottom'] as const
        ).map((focalPoint) => (
          <PhotoFrame
            key={`${ratio}-${focalPoint}`}
            {...args}
            ratio={ratio}
            focalPoint={focalPoint}
            imageCaption={`${ratio} / ${focalPoint}`}
          />
        ))
      )}
    </div>
  )
};
/** `auto` stretches the figure to the definite height its host supplies, shown here as a stretched grid cell;
 * the component adds `h-full min-h-0` to the root, so no consumer utility is needed. A host without a
 * definite height collapses the media: the component adds no other fallback.
 */
export const AutoHeight: Story = {
  args,
  render: () => (
    <div className='grid h-96 place-items-stretch'>
      <PhotoFrame {...args} ratio='auto' />
    </div>
  )
};
const tallScreenshotSvg = [
  "<svg xmlns='http://www.w3.org/2000/svg' width='300' height='900' viewBox='0 0 300 900'>",
  "<rect width='300' height='900' fill='#1f2937'/>",
  "<rect x='6' y='6' width='288' height='888' fill='none' stroke='#f9fafb' stroke-width='6'/>",
  "<rect x='20' y='20' width='260' height='60' fill='#3b82f6'/>",
  "<rect x='20' y='420' width='260' height='60' fill='#f59e0b'/>",
  "<rect x='20' y='820' width='260' height='60' fill='#10b981'/>",
  "<text x='150' y='58' font-size='28' text-anchor='middle' fill='#fff'>TOP</text>",
  "<text x='150' y='458' font-size='28' text-anchor='middle' fill='#fff'>MIDDLE</text>",
  "<text x='150' y='858' font-size='28' text-anchor='middle' fill='#fff'>BOTTOM</text>",
  '</svg>'
].join('');
const tallScreenshot = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(tallScreenshotSvg)}`;
const tallArgs = { src: tallScreenshot, alt: 'Tall screenshot with labelled top, middle and bottom bands' };
/** `cover` fills the viewport and crops a tall screenshot; `contain` shows it whole and letterboxes the spare axis
 * over the media Surface. Reserved size is identical in both columns. For tall images under `contain`, prefer
 * `portrait` or a numeric `ratio`: `landscape` shrinks them heavily. The last cell combines `contain` with
 * `framed` and `focalPoint='top'`.
 */
export const Fit: Story = {
  args: tallArgs,
  render: () => (
    <div className='grid grid-cols-2 gap-6 sm:grid-cols-4'>
      {(['cover', 'contain'] as const).map((fit) => (
        <PhotoFrame
          key={`portrait-${fit}`}
          {...tallArgs}
          ratio='portrait'
          fit={fit}
          imageCaption={`portrait / ${fit}`}
        />
      ))}
      {(['cover', 'contain'] as const).map((fit) => (
        <PhotoFrame key={`ratio-${fit}`} {...tallArgs} ratio={1 / 3} fit={fit} imageCaption={`1/3 / ${fit}`} />
      ))}
      <PhotoFrame {...tallArgs} ratio='landscape' fit='contain' imageCaption='landscape / contain (shrinks)' />
      <PhotoFrame
        {...tallArgs}
        ratio='portrait'
        fit='contain'
        variant='framed'
        focalPoint='top'
        imageCaption='framed / contain / top'
      />
    </div>
  )
};
/** Compare inherited foreground on different host contexts. */
export const HostContexts: Story = {
  args,
  render: () => (
    <div className='flex flex-col gap-6'>
      <div className='bg-surface-0 p-6 text-fg-default'>
        <PhotoFrame {...args} imageCaption='Canvas context' />
      </div>
      <div className='bg-surface-1 p-6 text-fg-default'>
        <PhotoFrame {...args} imageCaption='Raised context' />
      </div>
      <div className='bg-fg-brand-default p-6 text-fg-on-flood'>
        <PhotoFrame {...args} imageCaption='Flood context' />
      </div>
    </div>
  )
};
/** Emulate reduced motion in browser tools to inspect the resting frame tilt. */
export const ReducedMotion: Story = { args: { ...args, variant: 'framed', imageCaption: 'Reduced-motion comparison' } };
/** Legacy styles remain loaded beside the new utility recipe. */
export const LegacyCoexistence: Story = { args: { ...args, variant: 'framed', imageCaption: 'Legacy styles coexist' } };
/** The figure is passive and has no activation behavior. */
export const Passive: Story = { args: { ...args, imageCaption: 'Selectable plain caption' } };
/** Narrow host with a wrapping caption. */
export const Narrow: Story = {
  args: { ...args, imageCaption: 'A long diagnostic caption for a constrained host.', className: 'max-w-32' }
};
/** Caption remains in flow in a right-to-left host. */
export const RTL: Story = {
  args: { ...args, dir: 'rtl', imageCaption: 'Diagnostic caption in a right-to-left context.' }
};
/** The root accepts outer layout placement. */
export const ConsumerLayout: Story = {
  args: { ...args, className: 'mt-8 max-w-64 self-center', imageCaption: 'Host layout' }
};
