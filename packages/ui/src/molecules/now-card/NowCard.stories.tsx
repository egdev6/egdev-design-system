import type { Meta, StoryObj } from '@storybook/react-vite';
import { Badge } from '../../atoms/badge';
import { Icon } from '../../atoms/icon';
import { IconButton } from '../../atoms/icon-button';
import { Link } from '../../atoms/link';
import { StepMeter } from '../../atoms/step-meter';
import { NowCard, NowCardBody, NowCardDetail, NowCardFooter } from './NowCard';

/**
 * ## Description
 * Passive current-status article for "what I am doing now" strips: an optional status badge, a
 * generated heading, free body copy and a footer band holding one supporting detail and/or one
 * action. The card never polls, schedules or announces; the consumer supplies every word, date
 * and control.
 *
 * ## Dependencies
 * Surface's elevated recipe supplies the Material frame and the surface-0 footer band; Badge,
 * Link and IconButton are consumer compositions the card never requires.
 *
 * ## Usage guidelines
 * Supply the status badge through the statusBadge slot: the card renders it itself as its first
 * content, before the heading (badge → title → copy, as the web card reads). For a full-width
 * status band, set `statusPresentation='band'` and supply the label words instead of a Badge; the
 * card owns the band's brand tint. The body holds copy only. Keep at most one action in the footer
 * and mark emphasized detail values with <b> (wrap real instants in <time dateTime>). Density never
 * clamps or hides supplied content, so consumers shorten their own copy. The card adds no tab stop,
 * no hover motion and no live region.
 *
 * Set `data-eg-register='pulso'` on the host document's `<html>` before first paint for glass with a
 * transparent footer and paint-only hover. Use `data-eg-pulso-glass='bounded'` only over a reviewed,
 * uniformly dark backdrop; otherwise the card stays opaque. Both densities keep their title steps
 * and the same slots. An unmarked document keeps the Grafito frame and footer.
 */
const meta: Meta<typeof NowCard> = {
  title: 'Molecules/NowCard',
  component: NowCard,
  tags: ['autodocs'],
  args: { title: 'Currently building' }
};
export default meta;
type Story = StoryObj<typeof NowCard>;

/** Badge slot, copy and a banded footer with a detail and an underlined link. */
export const Default: Story = {
  render: () => (
    <NowCard
      title='Currently building'
      statusBadge={
        <Badge tone='brand' variant='soft'>
          Building
        </Badge>
      }
    >
      <NowCardBody>
        <p>Porting the web catalog molecules into the design system.</p>
      </NowCardBody>
      <NowCardFooter>
        <NowCardDetail>
          Layer (c) <b>in review</b>
        </NowCardDetail>
        <Link href='#building' variant='underlined'>
          Follow along
        </Link>
      </NowCardFooter>
    </NowCard>
  )
};

/** Compare a certified dark host with the opaque fallback; hover changes paint, not behavior. */
export const PulsoGlass: Story = {
  args: {
    title: 'Currently building',
    statusBadge: (
      <Badge tone='brand' variant='soft'>
        Building
      </Badge>
    ),
    children: (
      <>
        <NowCardBody>
          <p>Documenting the latest components.</p>
        </NowCardBody>
        <NowCardFooter>
          <NowCardDetail>
            Next: <b>Review</b>
          </NowCardDetail>
        </NowCardFooter>
      </>
    )
  },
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
  render: (args) => (
    <div className='grid max-w-3xl gap-8 bg-primitive-neutral-950 p-8 min-[48rem]:grid-cols-2'>
      <div data-eg-pulso-glass='bounded'>
        <NowCard {...args} />
      </div>
      <NowCard {...args} title='Opaque fallback' />
    </div>
  )
};

/** The status pill is a plain Badge composition in the leading slot; the card never bakes a tone. */
export const WithBadge: Story = {
  render: () => (
    <NowCard
      title='Currently exploring'
      statusBadge={
        <Badge tone='brand' variant='soft' icon={<Icon name='compass' />}>
          Exploring
        </Badge>
      }
    >
      <NowCardBody>
        <p>Testing token-backed density presets for compact card strips.</p>
      </NowCardBody>
    </NowCard>
  )
};

/**
 * With `statusPresentation='band'` the card paints the status as a full-width, uppercase, brand-tinted band across the
 * top. Supply the label words and, optionally, a decorative Icon: a Badge would paint a second pill inside the band.
 * The default presentation keeps the Badge as supplied.
 */
export const WithStatusBand: Story = {
  render: () => (
    <div className='grid gap-4'>
      <NowCard
        title='Currently building'
        statusPresentation='band'
        statusBadge={
          <>
            <Icon name='hammer' size='sm' />
            Building
          </>
        }
      >
        <NowCardBody>
          <p>Porting the web catalog molecules into the design system.</p>
        </NowCardBody>
        <NowCardFooter>
          <NowCardDetail>
            Layer (c) <b>in review</b>
          </NowCardDetail>
        </NowCardFooter>
      </NowCard>
      <NowCard
        title='Currently exploring'
        size='sm'
        statusPresentation='band'
        statusBadge={
          <>
            <Icon name='compass' size='sm' />
            Exploring
          </>
        }
      >
        <NowCardBody>
          <p>Testing token-backed density presets for compact card strips.</p>
        </NowCardBody>
        <NowCardFooter>
          <NowCardDetail>
            Density <b>sm</b>
          </NowCardDetail>
        </NowCardFooter>
      </NowCard>
    </div>
  )
};

/** A footer action keeps its native anchor semantics, hover and focus treatment. */
export const WithLink: Story = {
  render: () => (
    <NowCard title='Currently writing'>
      <NowCardBody>
        <p>Drafting the layer (c) catalog notes.</p>
      </NowCardBody>
      <NowCardFooter>
        <NowCardDetail>
          Draft <b>v0.2</b>
        </NowCardDetail>
        <Link href='#writing' variant='underlined'>
          Read the draft
        </Link>
      </NowCardFooter>
    </NowCard>
  )
};

/** Localize the full date line in the host. A single icon-only link retains the destination without a text link. */
export const WithNextDate: Story = {
  render: () => (
    <NowCard
      title='Currently streaming'
      statusBadge={
        <Badge tone='brand' variant='soft'>
          Streaming
        </Badge>
      }
    >
      <NowCardBody>
        <p>Live coding session on the design system.</p>
      </NowCardBody>
      <NowCardFooter>
        <NowCardDetail>
          Next:{' '}
          <b>
            <time dateTime='2026-11-05T18:00:00Z'>Thu, Nov 5, 2026 at 18:00 UTC</time>
          </b>
        </NowCardDetail>
        <IconButton asChild={true} label='Open stream' variant='outline' icon={<Icon name='twitch' />}>
          <a href='#stream' />
        </IconButton>
      </NowCardFooter>
    </NowCard>
  )
};

/**
 * A footer may hold one StepMeter beside its supporting detail or action: the companion sits on the leading edge and
 * the meter on the trailing edge. The meter is an informative named image, so its label states the level in words
 * and does not repeat the card title. The card never inspects, reorders or limits its footer children, so keeping at
 * most one other child next to the meter is the consumer's rule. The card renders no meter itself and has no prop
 * for it.
 */
export const WithStepMeter: Story = {
  render: () => (
    <div className='grid gap-4'>
      <NowCard
        title='Currently building'
        statusBadge={
          <Badge tone='brand' variant='soft'>
            Building
          </Badge>
        }
      >
        <NowCardBody>
          <p>Porting the web catalog molecules into the design system.</p>
        </NowCardBody>
        <NowCardFooter>
          <Link href='#building' variant='underlined'>
            Follow along
          </Link>
          <StepMeter label='High progress' value={3} />
        </NowCardFooter>
      </NowCard>
      <NowCard title='Currently streaming'>
        <NowCardBody>
          <p>Live coding session on the design system.</p>
        </NowCardBody>
        <NowCardFooter>
          <IconButton label='Open stream' variant='outline' icon={<Icon name='twitch' />} />
          <StepMeter label='Low progress' value={1} />
        </NowCardFooter>
      </NowCard>
      <NowCard title='Currently shipping'>
        <NowCardBody>
          <p>Releasing the first public version.</p>
        </NowCardBody>
        <NowCardFooter>
          <NowCardDetail>
            Released <b>v0.1</b>
          </NowCardDetail>
          <StepMeter label='Full progress' value={4} />
        </NowCardFooter>
      </NowCard>
      <NowCard title='Currently exploring' size='sm'>
        <NowCardBody>
          <p>Compact strip density with a link and a meter.</p>
        </NowCardBody>
        <NowCardFooter>
          <Link href='#exploring' variant='underlined'>
            Follow along
          </Link>
          <StepMeter label='High progress' value={3} />
        </NowCardFooter>
      </NowCard>
      <NowCard title='Currently writing' size='sm'>
        <NowCardBody>
          <p>Another compact card at an earlier level.</p>
        </NowCardBody>
        <NowCardFooter>
          <Link href='#writing' variant='underlined'>
            Read the draft
          </Link>
          <StepMeter label='Low progress' value={1} />
        </NowCardFooter>
      </NowCard>
    </div>
  )
};

/** A single footer child aligns to the leading edge; the footer is not stretched into an empty cell. */
export const WithSingleChild: Story = {
  render: () => (
    <NowCard title='Currently shipping'>
      <NowCardFooter>
        <NowCardDetail>
          Released <b>v0.1</b>
        </NowCardDetail>
      </NowCardFooter>
    </NowCard>
  )
};

/** Both densities render every supplied part; sm shrinks padding and the heading/body copy steps. */
export const Sizes: Story = {
  render: () => (
    <div className='grid gap-4'>
      <NowCard
        title='Currently building'
        size='md'
        statusBadge={
          <Badge tone='brand' variant='soft'>
            Building
          </Badge>
        }
      >
        <NowCardBody>
          <p>Standard-density card copy.</p>
        </NowCardBody>
        <NowCardFooter>
          <NowCardDetail>
            Size <b>md</b>
          </NowCardDetail>
        </NowCardFooter>
      </NowCard>
      <NowCard
        title='Currently building'
        size='sm'
        statusBadge={
          <Badge tone='brand' variant='soft'>
            Building
          </Badge>
        }
      >
        <NowCardBody>
          <p>Compact three-up strip copy that still renders in full.</p>
        </NowCardBody>
        <NowCardFooter>
          <NowCardDetail>
            Size <b>sm</b>
          </NowCardDetail>
        </NowCardFooter>
      </NowCard>
    </div>
  )
};

/** The rank never changes the visual step, only the outline. */
export const HeadingRanks: Story = {
  render: () => (
    <div className='grid gap-4'>
      <NowCard title='Ranked second' level={2}>
        <NowCardBody>
          <p>Heading rank two.</p>
        </NowCardBody>
      </NowCard>
      <NowCard title='Ranked fourth' level={4}>
        <NowCardBody>
          <p>Heading rank four.</p>
        </NowCardBody>
      </NowCard>
      <NowCard title='Ranked sixth' level={6}>
        <NowCardBody>
          <p>Heading rank six.</p>
        </NowCardBody>
      </NowCard>
    </div>
  )
};

/** Long copy and long details wrap at word boundaries; nothing is clamped, hidden or reordered. */
export const LongContent: Story = {
  render: () => (
    <div style={{ width: 240 }}>
      <NowCard title='Currently building a very long descriptive status title'>
        <NowCardBody>
          <p>
            Shipping an unusually long status sentence that must wrap at word boundaries inside a narrow grid column
            without ever being clamped, truncated or replaced by a tooltip.
          </p>
        </NowCardBody>
        <NowCardFooter>
          <NowCardDetail>
            Next milestone lands after the final review pass of the second batch{' '}
            <b>
              <time dateTime='2026-11-05T18:00:00Z'>Thu 18:00</time>
            </b>
          </NowCardDetail>
        </NowCardFooter>
      </NowCard>
    </div>
  )
};

/**
 * The card owns no transition, animation or hover movement: the pointer changes nothing and the
 * only motion belongs to the supplied action's own treatment.
 */
export const ReducedMotion: Story = {
  render: () => (
    <NowCard title='Currently building'>
      <NowCardBody>
        <p>Hover the card: no lift, no glow and no pointer cursor.</p>
      </NowCardBody>
      <NowCardFooter>
        <NowCardDetail>
          Passive <b>frame</b>
        </NowCardDetail>
        <Link href='#passive' variant='underlined'>
          Supplied action only
        </Link>
      </NowCardFooter>
    </NowCard>
  )
};
