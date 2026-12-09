import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { waitFor, within } from 'storybook/test';
import { Link } from '../../atoms/link';
import { SectionNav } from './SectionNav';
import type { SectionNavProps } from './types';

const items = [
  { id: 'overview', label: 'Overview', href: '#overview' },
  { id: 'work', label: 'Work', href: '#work' },
  { id: 'contact', label: 'Contact', href: '#contact' }
];
const manySections = Array.from({ length: 12 }, (_, index) => ({
  id: `section-${index + 1}`,
  label: `Section ${index + 1}`,
  href: `#section-${index + 1}`
}));
/**
 * ## Description
 * Host-driven section navigation. The host supplies destinations, accessible names and equivalent progress text.
 *
 * ## Usage guidelines
 * Set `data-eg-register="pulso"` on the website's `html` element, not on a subtree. Include the visible padded
 * number and current name in the disclosure label and name the actual next destination. Reserve page clearance
 * for the dock. Fixed and portalled glass both require a certified document root; an uncertified backdrop
 * stays opaque. Without the Pulso register, the app presentation is unchanged.
 */
const meta = {
  title: 'Organisms/SectionNav',
  component: SectionNav,
  tags: ['autodocs'],
  excludeStories: ['mountSectionNavPreview'],
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <div className='min-h-[calc(var(--space-24)*6)] pb-24'>
        <Story />
      </div>
    )
  ],
  args: {
    label: 'Page sections',
    disclosureLabel: '01 Overview — open section index',
    nextLabel: 'Go to work',
    items,
    activeId: 'overview',
    value: 33
  }
} satisfies Meta<typeof SectionNav>;
export default meta;
type Story = StoryObj<typeof meta>;
/** Default host-driven navigation. */
export const Default: Story = {
  // TODO(#728): The approved Grafito neon numbers fall below AA on the overlay.
  parameters: { a11y: { test: 'todo' } }
};
/** Host acknowledges open requests. */
export const Controlled: Story = {
  // TODO(#728): The approved Grafito neon numbers fall below AA on the overlay.
  parameters: { a11y: { test: 'todo' } },
  render: function Example(args) {
    const [open, setOpen] = useState(false);
    return <SectionNav {...args} open={open} onOpenChange={setOpen} />;
  }
};
/** The final destination wraps to the first. */
export const LastWrap: Story = {
  // TODO(#728): The approved Grafito neon numbers fall below AA on the overlay.
  parameters: { a11y: { test: 'todo' } },
  args: { activeId: 'contact', disclosureLabel: '03 Contact — open section index', nextLabel: 'Go to overview' }
};
/** No destinations means no controls. */
export const Empty: Story = { args: { items: [] } };
/** An unknown identity does not select a section. */
export const Unmatched: Story = { args: { activeId: 'unknown', disclosureLabel: 'Open section index' } };
/** Host hides the region after moving focus. */
export const Hidden: Story = { args: { hidden: true } };
/** Long localized names remain host supplied. */
export const LongLocalizedNames: Story = {
  // TODO(#728): The approved Grafito neon numbers fall below AA on the overlay.
  parameters: { a11y: { test: 'todo' } },
  args: {
    disclosureLabel: '01 Overview — open the navigation index for all sections on this page',
    nextLabel: 'Go to the next destination with a longer localized name'
  }
};
/** The host provides the visible equivalent of the decorative edge. */
export const Progress: Story = {
  // TODO(#728): The approved Grafito neon numbers fall below AA on the overlay.
  parameters: { a11y: { test: 'todo' } },
  render: (args) => (
    <>
      <p>Page progress: 33%</p>
      <Link href='#overview' arrow={false}>
        Overview
      </Link>
      <SectionNav {...args} />
    </>
  )
};
/** Open the index and hover or focus its controls to inspect their states. */
export const Hover: Story = {
  // TODO(#728): The approved Grafito neon numbers fall below AA on the overlay.
  parameters: { a11y: { test: 'todo' } },
  args: { defaultOpen: true }
};
/** Twelve sections with the tenth current: the open index shows zero-padded numbers across the 09 and 10 boundary. */
export const ManySections: Story = {
  // TODO(#728): The approved Grafito neon numbers fall below AA on the overlay.
  parameters: { a11y: { test: 'todo' } },
  args: {
    items: manySections,
    activeId: 'section-10',
    disclosureLabel: '10 Section 10 — open section index',
    nextLabel: 'Go to section 11',
    value: 83,
    defaultOpen: true
  }
};
/** View the navigation in a narrow host and resize the viewport to inspect fixed positioning. */
export const Responsive: Story = {
  // TODO(#728): The approved Grafito neon numbers fall below AA on the overlay.
  parameters: { a11y: { test: 'todo' } },
  render: (args) => (
    <div className='w-full max-w-[calc(var(--space-24)*5)]'>
      <SectionNav {...args} />
    </div>
  )
};

// The iframe imports this fixture in its own realm so Radix portals into its own body.
export function mountSectionNavPreview(args: SectionNavProps) {
  const host = document.getElementById('sample');
  if (host) {
    const certified = document.documentElement.getAttribute('data-eg-pulso-glass') === 'bounded';
    createRoot(host).render(
      <>
        <main className={certified ? 'sr-only' : undefined}>
          {args.items.map((item) => (
            <h2 key={item.id} id={item.href.slice(1)}>
              {item.label}
            </h2>
          ))}
          <p>Page progress: {args.value}%</p>
        </main>
        <SectionNav {...args} />
      </>
    );
  }
}

const scriptValue = (value: string | SectionNavProps) => JSON.stringify(value).replaceAll('<', '\\u003c');

const previewTitle = 'Pulso document with section navigation';
const waitForPulsoPreview: NonNullable<Story['play']> = async ({ args, canvas }) => {
  const frame = canvas.getByTitle(previewTitle);
  if (!(frame instanceof HTMLIFrameElement)) {
    throw new Error('Expected the Pulso preview iframe');
  }
  await waitFor(() => {
    const body = frame.contentDocument?.body;
    if (!body) {
      throw new Error('The Pulso preview document has not loaded');
    }
    within(body).getByRole('navigation', { name: args.label });
  });
};

function pulsoPreview({ compact = false, bright = false } = {}) {
  return (args: SectionNavProps) => {
    const styles = [...document.querySelectorAll('link[rel="stylesheet"], style')]
      .map((node) => node.outerHTML)
      .join('');
    const backdrop = bright
      ? '<style>body{background:var(--color-primitive-white);color:var(--color-primitive-black)}</style>'
      : '<style>body{background:var(--color-primitive-neutral-950)}</style>';
    const certified = bright ? '' : ' data-eg-pulso-glass="bounded"';
    // The iframe needs the fixture alone, not Vitest's generated story tests in a second realm.
    const fixtureUrl = new URL(import.meta.url);
    fixtureUrl.searchParams.set('section-nav-preview', '');
    const html = `<!doctype html><html lang="en" data-eg-register="pulso"${certified}${compact ? ' dir="rtl"' : ''}>
      <head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">${styles}${backdrop}</head>
      <body><div id="sample"></div><script type="module">
        import { mountSectionNavPreview } from ${scriptValue(fixtureUrl.href)};
        mountSectionNavPreview(${scriptValue(args)});
      </script></body></html>`;
    return (
      <iframe
        title={previewTitle}
        className='block max-w-full border-0'
        width={compact ? 390 : 760}
        height={440}
        srcDoc={html}
      />
    );
  };
}

/** The last section's next link wraps to Overview with a fixed upward cue. */
export const PulsoWrap: Story = {
  render: pulsoPreview(),
  play: waitForPulsoPreview,
  args: { activeId: 'contact', disclosureLabel: '03 Contact — show section index', nextLabel: 'Go to Overview' }
};

/**
 * The certified dark fixture paints the open list separately. Every row shows its Pixel and zone number with the
 * Pulso radius and ink, 41px tall for fine pointers (touch keeps the 56px minimum); the current location keeps its
 * underline, tint and white ink.
 */
export const PulsoOpen: Story = {
  render: pulsoPreview(),
  play: waitForPulsoPreview,
  args: { defaultOpen: true, disclosureLabel: '01 Overview — show section index', nextLabel: 'Go to Work' }
};

const longName = 'Documentation and resources for teams working in different locations';

/** A long localized label wraps at a compact width; the arrow remains an independent target in RTL. */
export const PulsoCompact: Story = {
  render: pulsoPreview({ compact: true }),
  play: waitForPulsoPreview,
  args: {
    items: [{ id: 'guide', label: longName, href: '#guide' }, ...items],
    activeId: 'guide',
    disclosureLabel: `01 ${longName} — show section index`,
    nextLabel: 'Go to Overview'
  }
};

/** The localized disclosure is visible when no section is current. */
export const PulsoUnmatched: Story = {
  render: pulsoPreview({ compact: true }),
  play: waitForPulsoPreview,
  args: { activeId: 'unmatched', disclosureLabel: 'Explore all sections in this guide' }
};

/** Use these opaque fallbacks over a bright backdrop, with or without a transparency preference. */
export const PulsoPreferences: Story = {
  ...PulsoWrap,
  render: pulsoPreview({ bright: true })
};
