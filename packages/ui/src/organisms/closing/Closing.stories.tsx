import type { Meta, StoryObj } from '@storybook/react-vite';
import { type ReactNode, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '../../atoms/button';
import { Icon } from '../../atoms/icon';
import { SectionShell } from '../../templates/section-shell';
import { Closing } from './Closing';

const sceneActions = (size: 'md' | 'lg') => (
  <>
    <Button size={size} asChild={true} icon={<Icon name='arrow-right' />} iconPosition='start'>
      <a href='#explore'>Explore</a>
    </Button>
    <Button size={size} asChild={true} variant='secondary' icon={<Icon name='users' />} iconPosition='start'>
      <a href='#community'>Community</a>
    </Button>
    <Button size={size} asChild={true} variant='neutral' icon={<Icon name='github' />} iconPosition='start'>
      <a href='#source'>Source</a>
    </Button>
  </>
);
const image = <img alt='' src='brand/egdev-logo.png' className='block h-full w-full object-contain' />;

function SceneHost({ children }: { children: (id: string) => ReactNode }) {
  const headingId = useId();
  return (
    <SectionShell register='show' aria-labelledby={headingId}>
      {children(headingId)}
    </SectionShell>
  );
}

function PulsoSceneHost({ children }: { children: (id: string) => ReactNode }) {
  const [body, setBody] = useState<HTMLElement | null>(null);
  const headingId = useId();
  return (
    <>
      <iframe
        className='block h-[100svh] w-full border-0'
        title='Closing scene in the Pulso register'
        srcDoc='<!doctype html><html lang="en" data-eg-register="pulso"><body class="m-0 bg-canvas text-fg-default"></body></html>'
        onLoad={({ currentTarget }) => {
          const preview = currentTarget.contentDocument;
          if (preview) {
            const styles = currentTarget.ownerDocument.head.querySelectorAll('style, link[rel="stylesheet"]');
            preview.head.append(...Array.from(styles, (style) => style.cloneNode(true)));
            setBody(preview.body);
          }
        }}
      />
      {body &&
        createPortal(
          <SectionShell register='show' wrap={false} aria-labelledby={headingId}>
            <div className='box-border mx-auto max-w-[calc(var(--content-max)_+_2*var(--gutter))] px-[var(--gutter)]'>
              {children(headingId)}
            </div>
          </SectionShell>,
          body
        )}
    </>
  );
}

/**
 * ## Description
 * The host owns the section register, heading ID and decorative media. `titleVariant` chooses the heading's size
 * recipe, and `show` also drops the accent glow. Supply leading decorative icons explicitly on the Button actions;
 * the CTA row wraps controls as needed without reordering them.
 */
const meta = {
  title: 'Organisms/Closing',
  component: Closing,
  tags: ['autodocs'],
  args: { title: 'Keep building', level: 2, children: sceneActions('lg') },
  decorators: [
    (Story, context) => {
      const Host = context.parameters.pulsoDocument === true ? PulsoSceneHost : SceneHost;
      return <Host>{(id) => <Story args={{ ...context.args, id }} />}</Host>;
    }
  ]
} satisfies Meta<typeof Closing>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Required copy and consumer actions only. */
export const Default: Story = {};
/** Optional copy extends the heading. */
export const OptionalCopy: Story = {
  args: { eyebrow: 'Next', title: 'Build ', accent: 'together', lede: 'Make something meaningful.' }
};
/** Absent media creates no fallback. */
export const NoMedia: Story = {};
/** A decorative image is supplied by the host. */
export const DecorativeMedia: Story = { args: { media: image } };
/**
 * The smaller `show` heading recipe in the narrow copy column that decorative media creates. Its accent does not glow.
 * It narrows the risk of a long word breaking inside itself and does not remove it, so shorten the copy for wider
 * viewports.
 */
export const ShowTitle: Story = {
  args: {
    eyebrow: 'Next',
    title: 'Build something extraordinary ',
    accent: 'together',
    lede: 'Keep exploring.',
    titleVariant: 'show',
    media: image
  }
};
/** Long copy remains in normal flow. */
export const LongCopy: Story = {
  args: {
    title: 'A longer closing message for a changing world ',
    accent: 'built together',
    lede: 'Continue exploring ideas and making useful things with the people around you.'
  }
};
/** Three independent icon actions can wrap. */
export const ThreeActions: Story = { args: { media: image } };
/** Three explicitly leading Button icons; resize the scene until the final CTA wraps without changing Tab order. */
export const PulsoThreeActions: Story = {
  args: { media: image, children: sceneActions('md') },
  parameters: { layout: 'fullscreen', pulsoDocument: true }
};
/** Independent scenes use distinct heading IDs. */
export const MultipleScenes: Story = {
  render: (args) => (
    <>
      <Closing {...args} />
      <Closing {...args} id={`${args.id}-second`} title='Another scene' />
    </>
  )
};
/** Resize the canvas to inspect the responsive composition. */
export const Responsive: Story = {
  args: { eyebrow: 'Next', title: 'Build ', accent: 'together', lede: 'Keep exploring.', media: image }
};
