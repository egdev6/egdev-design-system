import type { Meta, StoryObj } from '@storybook/react-vite';
import { useLayoutEffect, useRef } from 'react';
import { Button } from '../../atoms/button';
import { Link } from '../../atoms/link';
import { CommunityCard, CommunityCardAction, CommunityCardMark, CommunityCardMarkImage } from './CommunityCard';
import type { CommunityCardProps } from './types';

/**
 * ## Description
 * A passive community card that invites readers into a community, server or collaboration as one
 * self-contained unit. It carries an optional two-line role line with a decorative diamond,
 * an optional consumer-supplied mark, a generated display heading, free body copy and one supplied
 * action pinned to the bottom edge.
 *
 * ## Dependencies
 * - Button / Link (consumer-supplied): the card's single interactive element lives in the action part.
 * - Surface recipes: Grafito uses a raised header band; Pulso puts all content on one glass plane.
 *
 * ## Usage guidelines
 * The card is passive: it adds no tab stop and never reacts to pointer hover; only the supplied
 * action is interactive. The mark must be one non-interactive element: named (`role="img"` with
 * `aria-label`, or `img` with `alt`) or decorative (`img alt=""`) when it repeats the visible name.
 * Place `CommunityCardMarkImage` in `CommunityCardMark`, with a non-blank `src`, explicit `alt`,
 * and positive integer intrinsic `width` and `height`. It contains the supplied art without cropping
 * and adds no wrapper, ref, native prop passthrough or appearance overrides. Use `alt=""` when art
 * repeats the heading. A supplied raw image or wordmark is still supported; non-image marks must
 * fit within 153.6 × 51.2 CSS pixels without distortion. The card neither paints nor clips the wordmark.
 * Card width and equal-height stretching are consumer layout; the pinned action aligns across stretched cards.
 * Pulso is selected on the document root, not through a card prop. Assert `data-eg-pulso-glass='bounded'`
 * only over a reviewed dark backdrop; otherwise the same frame stays opaque. Neither card gets extra
 * glow or hover. The 44ch measure applies to direct prose paragraphs, not the heading, mark or action.
 */
const meta: Meta<typeof CommunityCard> = {
  title: 'Molecules/CommunityCard',
  component: CommunityCard,
  subcomponents: {
    communityCardMark: CommunityCardMark,
    communityCardMarkImage: CommunityCardMarkImage,
    communityCardAction: CommunityCardAction
  },
  tags: ['autodocs'],
  parameters: {
    layout: 'padded'
  }
};

export default meta;

type Story = StoryObj<typeof CommunityCard>;

const logoSrc =
  'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 42"%3E%3Ccircle cx="20" cy="21" r="12" fill="%23e94560"/%3E%3Ccircle cx="44" cy="21" r="12" fill="none" stroke="%23e94560" stroke-width="4"/%3E%3C/svg%3E';

/** Consumer wordmark content: a boxed `role="img"` element the card never paints itself. */
const wordmark = (
  <CommunityCardMark>
    <span
      role='img'
      aria-label='Stack and Flow'
      className='flex size-16 shrink-0 items-center justify-center rounded-lg border border-border-hairline bg-surface-0 text-center font-display text-xs leading-tight [font-weight:var(--text-heading-section--font-weight)]'
    >
      STACK &amp; FLOW
    </span>
  </CommunityCardMark>
);

/** Uses every optional part: role line, boxed wordmark, copy and the pinned primary action. */
export const Default: Story = {
  args: {
    title: 'Stack and Flow',
    eyebrow: 'My community',
    children: (
      <>
        <p>Where members of the studio share work in progress, review each other and ship together.</p>
        {wordmark}
        <CommunityCardAction>
          <Button>Join the Discord</Button>
        </CommunityCardAction>
      </>
    )
  }
};

/** An image logo mark joins the card content through its alternative text. */
export const WithImageMark: Story = {
  args: {
    title: 'Gentleman Programming',
    eyebrow: 'Open community',
    children: (
      <>
        <p>Streams, builds and code reviews with a community of builders.</p>
        <CommunityCardMark>
          <img src={logoSrc} alt='Gentleman Programming' className='h-16 w-auto' />
        </CommunityCardMark>
        <CommunityCardAction>
          <Button>Join the Discord</Button>
        </CommunityCardAction>
      </>
    )
  }
};

/** An inline diagnostic asset only; production artwork belongs to the consumer. */
const diagnosticMark = (width: number, height: number) => ({
  src: `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="Canvas"/><circle cx="50%" cy="50%" r="20%" fill="CanvasText"/></svg>`)}`,
  width,
  height
});

/** The named image part exposes its authored alternative independently of the card heading. */
export const WithMarkImagePart: Story = {
  args: {
    title: 'Open Studio',
    eyebrow: 'Open community',
    children: (
      <>
        <CommunityCardMark>
          <CommunityCardMarkImage {...diagnosticMark(120, 80)} alt='Circle badge' />
        </CommunityCardMark>
        <p>Share work in progress and review it together.</p>
        <CommunityCardAction>
          <Button>Join</Button>
        </CommunityCardAction>
      </>
    )
  }
};

/** A redundant square badge uses empty alt text while the heading continues to name the card. */
export const WithDecorativeMarkImagePart: Story = {
  args: {
    title: 'Open Studio',
    eyebrow: 'Open community',
    children: (
      <>
        <CommunityCardMark>
          <CommunityCardMarkImage {...diagnosticMark(96, 96)} alt='' />
        </CommunityCardMark>
        <p>Share work in progress and review it together.</p>
        <CommunityCardAction>
          <Button>Join</Button>
        </CommunityCardAction>
      </>
    )
  }
};

/** Narrow and wide cards constrain square, wide and tall art alongside a long relationship line. */
export const MarkImageFit: Story = {
  render: () => (
    <div className='grid grid-cols-2 items-stretch gap-6'>
      {(
        [
          ['Square', 96, 96],
          ['Wide', 288, 64],
          ['Tall', 64, 288]
        ] as const
      ).flatMap(([shape, width, height]) =>
        (['w-full max-w-48', 'w-full max-w-96'] as const).map((className) => (
          <CommunityCard
            key={`${shape}-${className}`}
            title={`${shape} diagnostic badge`}
            eyebrow='A long relationship line for a community that reviews work together'
            className={className}
          >
            <CommunityCardMark>
              <CommunityCardMarkImage {...diagnosticMark(width, height)} alt='' />
            </CommunityCardMark>
            <p>Shared description.</p>
            <CommunityCardAction>
              <Button>Join</Button>
            </CommunityCardAction>
          </CommunityCard>
        ))
      )}
    </div>
  )
};

/** The web's boxed `role="img"` wordmark, supplied exactly as consumer mark content. */
export const WithWordmarkMark: Story = {
  args: {
    title: 'Stack and Flow',
    eyebrow: 'My community',
    children: (
      <>
        <p>Where members of the studio share work in progress, review each other and ship together.</p>
        {wordmark}
        <CommunityCardAction>
          <Button>Join the Discord</Button>
        </CommunityCardAction>
      </>
    )
  }
};

/** A mark that repeats the visible name stays decorative and is announced only once. */
export const DecorativeMark: Story = {
  args: {
    title: 'Gentleman Programming',
    eyebrow: 'Open community',
    children: (
      <>
        <p>Streams, builds and code reviews with a community of builders.</p>
        <CommunityCardMark>
          <img src={logoSrc} alt='' className='h-16 w-auto' />
        </CommunityCardMark>
        <CommunityCardAction>
          <Button>Join the Discord</Button>
        </CommunityCardAction>
      </>
    )
  }
};

/** Without a role line the top row collapses to the mark; the band still renders. */
export const WithoutEyebrow: Story = {
  args: {
    title: 'Gentleman Programming',
    children: (
      <>
        <p>Streams, builds and code reviews with a community of builders.</p>
        <CommunityCardMark>
          <img src={logoSrc} alt='Gentleman Programming' className='h-16 w-auto' />
        </CommunityCardMark>
        <CommunityCardAction>
          <Button>Join the Discord</Button>
        </CommunityCardAction>
      </>
    )
  }
};

/** The single action can be a primary Button; the card itself stays passive. */
export const WithButton: Story = {
  args: {
    title: 'Stack and Flow',
    eyebrow: 'My community',
    children: (
      <>
        <p>Where members of the studio share work in progress, review each other and ship together.</p>
        <CommunityCardAction>
          <Button>Join the Discord</Button>
        </CommunityCardAction>
      </>
    )
  }
};

/** The single action can be a Link; external destinations keep consumer target and rel. */
export const WithLink: Story = {
  args: {
    title: 'Stack and Flow',
    eyebrow: 'My community',
    children: (
      <>
        <p>Where members of the studio share work in progress, review each other and ship together.</p>
        <CommunityCardAction>
          <Link href='#community' variant='underlined'>
            Join the Discord
          </Link>
        </CommunityCardAction>
      </>
    )
  }
};

/** The native heading rank changes the outline position, never the display typography. */
export const HeadingRanks: Story = {
  render: () => (
    <div className='flex max-w-xl flex-col gap-6'>
      <CommunityCard title='Section child' level={3} eyebrow='Open community'>
        <p>A card under a section heading.</p>
      </CommunityCard>
      <CommunityCard title='Nested group' level={4} eyebrow='Open community'>
        <p>A card nested one outline level deeper.</p>
      </CommunityCard>
    </div>
  )
};

/** Long copy and long names wrap at word boundaries; nothing is truncated or clamped. */
export const LongContent: Story = {
  render: () => (
    <div className='w-72'>
      <CommunityCard
        title='A very long community name that must wrap across several lines inside a narrow card'
        eyebrow='Open community'
      >
        <p>
          A long body paragraph describing the community, its weekly calls and how new members join, written so every
          line wraps at word boundaries without ever being clamped.
        </p>
        <CommunityCardAction>
          <Button>Join the Discord</Button>
        </CommunityCardAction>
      </CommunityCard>
    </div>
  )
};

/** Matched cards and a full label show the two-line visual limit without removing the source text. */
export const LongEyebrow: Story = {
  render: () => {
    const label = 'A long community relationship line that continues beyond two lines at narrow card widths';
    return (
      <div className='flex flex-col gap-6'>
        <p>{label}</p>
        <div className='grid grid-cols-2 items-stretch gap-6'>
          <CommunityCard title='With mark' eyebrow={label}>
            {wordmark}
            <p>Shared description.</p>
            <CommunityCardAction>
              <Button>Join</Button>
            </CommunityCardAction>
          </CommunityCard>
          <CommunityCard title='Without mark' eyebrow={label}>
            <p>Shared description.</p>
            <CommunityCardAction>
              <Button>Join</Button>
            </CommunityCardAction>
          </CommunityCard>
        </div>
      </div>
    );
  }
};

/** Card width is consumer layout; in a stretched grid the pinned actions align across unequal copy. */
export const Widths: Story = {
  render: () => (
    <div className='grid max-w-3xl grid-cols-2 items-stretch gap-6'>
      <CommunityCard title='Fixed width' eyebrow='Open community' className='w-72'>
        <p>A short description.</p>
        <CommunityCardAction>
          <Button>Join the Discord</Button>
        </CommunityCardAction>
      </CommunityCard>
      <CommunityCard title='Stretched by the grid' eyebrow='My community'>
        <p>
          A much longer description that makes this card taller, so the neighbouring card's pinned action aligns with
          this one at the bottom edge of the stretched row.
        </p>
        <CommunityCardAction>
          <Button>Join the Discord</Button>
        </CommunityCardAction>
      </CommunityCard>
    </div>
  )
};

const communityArgs = {
  title: 'Gentleman Programming',
  eyebrow: 'An open community for people who build the web together',
  children: (
    <>
      <CommunityCardMark>
        <CommunityCardMarkImage {...diagnosticMark(120, 80)} alt='Circle badge' />
      </CommunityCardMark>
      <p>Learn and share work together.</p>
      <CommunityCardAction>
        <Button size='lg' variant='neutral'>
          Join
        </Button>
      </CommunityCardAction>
    </>
  )
} satisfies CommunityCardProps;

const wideColumn = 'mx-auto my-8 w-full max-w-[calc((var(--content-max)-var(--space-6))/2)]';

function PulsoCanvas({ narrow, args }: { narrow?: boolean; args: CommunityCardProps }) {
  const host = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    // Canvas and non-inline Docs use their own preview document. Restore it on story exit.
    const root = host.current?.ownerDocument.documentElement;
    if (!root) {
      return;
    }
    const previous = root.getAttribute('data-eg-register');
    root.setAttribute('data-eg-register', 'pulso');
    return () => {
      if (previous === null) {
        root.removeAttribute('data-eg-register');
      } else {
        root.setAttribute('data-eg-register', previous);
      }
    };
  }, []);
  return (
    <div
      ref={host}
      data-eg-pulso-glass='bounded'
      className={
        narrow
          ? 'mx-auto my-8 w-full max-w-72 bg-primitive-neutral-950 p-4'
          : 'mx-auto my-8 grid w-full max-w-[var(--content-max)] gap-8 bg-primitive-neutral-950 p-8 [@media(width>760px)]:grid-cols-2'
      }
    >
      <CommunityCard {...args} />
      {!narrow && (
        <CommunityCard title='Open Studio' eyebrow='A space for makers'>
          <p>Bring a work in progress, share feedback, and make something together with the community.</p>
          <CommunityCardAction>
            <Link href='#studio'>Visit the studio</Link>
          </CommunityCardAction>
        </CommunityCard>
      )}
    </div>
  );
}

/** Co-visible cards on one dark host. Both use a single resting plane; transparency preferences can make it opaque. */
export const PulsoCommunity: Story = {
  args: communityArgs,
  parameters: { docs: { story: { inline: false } } },
  render: (args) => <PulsoCanvas args={args} />
};

/** The same content in a narrow column wraps without clamping the name or changing the mark. */
export const PulsoCommunityNarrow: Story = {
  ...PulsoCommunity,
  render: (args) => <PulsoCanvas narrow={true} args={args} />
};

/** Matched app fallback: Grafito keeps the inner divider, fluid title and ordinary raised shadow. */
export const GrafitoCommunity: Story = {
  args: communityArgs,
  render: (args) => (
    <div className={wideColumn}>
      <CommunityCard {...args} />
    </div>
  )
};
