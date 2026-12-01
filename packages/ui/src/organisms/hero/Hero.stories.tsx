import type { Meta, StoryObj } from '@storybook/react-vite';
import { type ReactNode, useLayoutEffect } from 'react';
import { Button } from '../../atoms/button';
import { Icon } from '../../atoms/icon';
import { SocialLinks } from '../../molecules/social-links';
import { SectionShell } from '../../templates/section-shell';
import { Hero } from './Hero';

/**
 * A passive scene hosted in a named show section. `titleVariant` chooses the heading's size recipe, and `show` also
 * drops the accent glow.
 */
const meta = {
  title: 'Organisms/Hero',
  component: Hero,
  tags: ['autodocs'],
  args: { title: 'Build together', level: 1 },
  decorators: [
    (Story) => (
      <SectionShell register='show' wrap={true} aria-label='Introduction'>
        <Story />
      </SectionShell>
    )
  ]
} satisfies Meta<typeof Hero>;
export default meta;
type Story = StoryObj<typeof meta>;
const media = <img src='brand/egdev-logo.png' alt='' className='block h-full w-full object-contain' />;
const social = (
  <SocialLinks
    size='lg'
    label='Project profiles'
    caption='Follow the project'
    items={[
      { id: 'github', href: 'https://example.org/profile', label: 'Project profile', icon: <Icon name='github' /> }
    ]}
  />
);
/** Required props only. */
export const Default: Story = {};
/** Consumer-supplied copy, actions, profiles and decorative media. */
export const FullScene: Story = {
  args: {
    eyebrow: 'Introduction',
    title: 'Build ',
    accent: 'together',
    lede: 'Make meaningful things.',
    media,
    social,
    children: (
      <>
        <Button size='lg'>Explore</Button>
        <Button size='lg' variant='secondary'>
          Learn more
        </Button>
      </>
    )
  }
};
/** Copy fills the available width without media. */
export const NoMedia: Story = { args: { lede: 'A scene without media.' } };
/** Decorative consumer image and no actions. */
export const MediaOnlyDecoration: Story = { args: { media } };
/**
 * The smaller `show` heading recipe beside decorative media and two actions. Its accent does not glow. It narrows the
 * risk of a long word breaking inside itself and does not remove it, so shorten the copy for wider viewports.
 */
export const ShowTitle: Story = {
  args: {
    eyebrow: 'Introduction',
    title: 'Build something extraordinary ',
    accent: 'together',
    lede: 'Make meaningful things.',
    titleVariant: 'show',
    media,
    children: (
      <>
        <Button size='lg'>Explore</Button>
        <Button size='lg' variant='secondary'>
          Learn more
        </Button>
      </>
    )
  }
};
// This story uses its Canvas document, including the separate Canvas iframe embedded in Docs.
function PulsoDocument({ children }: { children: ReactNode }) {
  useLayoutEffect(() => {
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
  }, []);
  return children;
}

/**
 * The website opts in on `html[data-eg-register="pulso"]` before first paint. With `show`, Hero's heading
 * stays fluid up to 96px. Copy starts beside taller media above 860px; at narrower widths, art still
 * appears first. The consumer supplies the round profile links through `social`.
 */
export const PulsoScene: Story = {
  parameters: { docs: { story: { inline: false } } },
  decorators: [
    (Story, { viewMode }) =>
      viewMode === 'story' ? (
        <PulsoDocument>
          <Story />
        </PulsoDocument>
      ) : (
        <Story />
      )
  ],
  args: {
    eyebrow: 'Introduction',
    title: 'Build ',
    accent: 'more',
    titleVariant: 'show',
    lede: 'Explore a collection of small, practical experiments.',
    media,
    children: (
      <>
        <Button asChild={true} size='lg'>
          <a href='https://example.org/work'>Explore work</a>
        </Button>
        <Button asChild={true} size='lg' variant='secondary'>
          <a href='https://example.org/about'>About the project</a>
        </Button>
      </>
    ),
    social: (
      <SocialLinks
        label='Project profiles'
        caption='Follow along'
        variant='outline'
        size='lg'
        inline={true}
        items={(
          [
            ['github', 'Source code', 'code'],
            ['youtube', 'Video archive', 'videos'],
            ['twitch', 'Live channel', 'live'],
            ['x', 'Short updates', 'updates'],
            ['linkedin', 'Professional network', 'network'],
            ['instagram', 'Photo journal', 'photos']
          ] as const
        ).map(([name, label, slug]) => ({
          id: slug,
          label,
          href: `https://example.org/profiles/${slug}`,
          icon: <Icon name={name} />
        }))}
      />
    )
  }
};

/** One independent action. */
export const OneAction: Story = { args: { children: <Button size='lg'>Explore</Button> } };
/** Two distinct independent actions. */
export const TwoActions: Story = {
  args: {
    children: (
      <>
        <Button size='lg'>Explore</Button>
        <Button size='lg' variant='secondary'>
          Learn more
        </Button>
      </>
    )
  }
};
/** Long copy exercises responsive wrapping. */
export const LongLocalizedContent: Story = {
  args: {
    title: 'A longer introduction for a multilingual and collaborative project',
    lede: 'Long descriptions remain in normal document flow and adapt to the available space.',
    media
  }
};
/** Multiple host sections use unique heading identifiers. */
export const MultipleSections: Story = {
  render: () => (
    <>
      <SectionShell register='show' wrap={true} aria-labelledby='scene-one'>
        <Hero id='scene-one' title='First scene' level={2} />
      </SectionShell>
      <SectionShell register='show' wrap={true} aria-labelledby='scene-two'>
        <Hero id='scene-two' title='Second scene' level={2} />
      </SectionShell>
    </>
  )
};
/** Resize the canvas to inspect the scene at both local boundaries. */
export const Responsive: Story = {
  args: { media, lede: 'Resize to inspect the layout.', children: <Button size='lg'>Explore</Button> }
};
