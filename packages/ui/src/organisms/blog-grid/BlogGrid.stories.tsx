import type { Meta, StoryObj } from '@storybook/react-vite';
import { type ReactNode, useLayoutEffect } from 'react';
import { Link } from '../../atoms/link';
import { ArticleFeature, ArticleFeatureCover } from '../../molecules/article-feature';
import { ListItem, ListItemBody, ListItemContent, ListItemTitle } from '../../molecules/list-item';
import { SectionHeader } from '../../molecules/section-header';
import { SectionShell } from '../../templates/section-shell';
import { BlogGrid, BlogGridArchive, BlogGridFeature, BlogGridRow, BlogGridRows } from './BlogGrid';

/** Passive editorial layout. The host owns the section heading and named section. Supply independent links and place ListItem's asChild on the anchor, not the li. */
const meta = { title: 'Organisms/BlogGrid', component: BlogGrid, tags: ['autodocs'] } satisfies Meta<typeof BlogGrid>;
export default meta;
type Story = StoryObj<typeof meta>;

const feature = (
  <BlogGridFeature>
    <ArticleFeature
      href='#feature'
      title='Building a design system'
      description='A practical look at shared foundations and decisions.'
      actionLabel='Read article'
    >
      <ArticleFeatureCover badge='Featured' coverWord='/design' />
    </ArticleFeature>
  </BlogGridFeature>
);
const rows = (
  <BlogGridRows>
    {['A practical guide', 'Making space for ideas', 'An editorial workflow'].map((title, index) => (
      <BlogGridRow key={title}>
        <ListItem variant='editorial' asChild={true}>
          <a href={`#article-${index}`}>
            <ListItemBody>
              <ListItemTitle>{title}</ListItemTitle>
              <ListItemContent>Explore the ideas and decisions behind this article.</ListItemContent>
            </ListItemBody>
          </a>
        </ListItem>
      </BlogGridRow>
    ))}
  </BlogGridRows>
);
const archive = (
  <BlogGridArchive>
    <Link href='#archive'>All articles</Link>
  </BlogGridArchive>
);

/** Feature, semantic editorial rows and independent archive. */
export const Default: Story = {
  // TODO(#759): Axe checks the approved 7%-white decorative cover word as text; the cover recipe needs separate review.
  parameters: { a11y: { test: 'todo' } },
  args: {
    children: (
      <>
        {feature}
        {rows}
        {archive}
      </>
    )
  }
};
/** Empty rows omit the list but preserve the archive. */
export const EmptyRows: Story = {
  // TODO(#759): Axe checks the approved 7%-white decorative cover word as text; the cover recipe needs separate review.
  parameters: { a11y: { test: 'todo' } },
  args: {
    children: (
      <>
        {feature}
        <BlogGridRows>{[]}</BlogGridRows>
        {archive}
      </>
    )
  }
};
/** The archive is optional. */
export const WithoutArchive: Story = {
  // TODO(#759): Axe checks the approved 7%-white decorative cover word as text; the cover recipe needs separate review.
  parameters: { a11y: { test: 'todo' } },
  args: {
    children: (
      <>
        {feature}
        {rows}
      </>
    )
  }
};
/** Each editorial ListItem is slotted onto its own anchor, separate from the other links. */
export const ComposedLinks: Story = {
  ...Default,
  // TODO(#759): Axe checks the approved 7%-white decorative cover word as text; the cover recipe needs separate review.
  parameters: { a11y: { test: 'todo' } }
};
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

/** Hover or tab to a row on a certified in-flow background. The native anchor, not its li, owns the paint. */
export const PulsoEditorialRow: Story = {
  parameters: { layout: 'fullscreen', docs: { story: { inline: false } } },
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
    children: (
      <BlogGridRows>
        <BlogGridRow>
          <ListItem variant='editorial' asChild={true}>
            <a href='#article'>
              <ListItemBody>
                <ListItemTitle>A practical guide</ListItemTitle>
                <ListItemContent>Explore the decisions behind this article.</ListItemContent>
              </ListItemBody>
            </a>
          </ListItem>
        </BlogGridRow>
      </BlogGridRows>
    )
  },
  render: ({ children }) => (
    <div className='min-h-dvh bg-primitive-neutral-950 p-16' data-eg-pulso-glass='bounded'>
      {children}
    </div>
  )
};

/** Inspect the layout above the viewport breakpoint. */
export const Wide: Story = {
  ...Default,
  // TODO(#759): Axe checks the approved 7%-white decorative cover word as text; the cover recipe needs separate review.
  parameters: { a11y: { test: 'todo' } }
};
/** Inspect natural row heights at or below the breakpoint. */
export const Narrow: Story = {
  ...Default,
  // TODO(#759): Axe checks the approved 7%-white decorative cover word as text; the cover recipe needs separate review.
  parameters: { a11y: { test: 'todo' } },
  args: { ...Default.args, className: 'max-w-sm' }
};
/** Long content remains consumer-owned and should wrap without clipping. */
export const LongContent: Story = {
  // TODO(#759): Axe checks the approved 7%-white decorative cover word as text; the cover recipe needs separate review.
  parameters: { a11y: { test: 'todo' } },
  args: {
    children: (
      <>
        {feature}
        <BlogGridRows>
          <BlogGridRow>
            <ListItem variant='editorial' asChild={true}>
              <a href='#long'>
                <ListItemBody>
                  <ListItemTitle>
                    A long editorial title that wraps across multiple lines without truncation in a narrow host
                  </ListItemTitle>
                </ListItemBody>
              </a>
            </ListItem>
          </BlogGridRow>
        </BlogGridRows>
        {archive}
      </>
    )
  }
};

/** Host composition: the host names the section with SectionShell and places SectionHeader above BlogGrid. */
export const HostComposition: Story = {
  // TODO(#759): Axe checks the approved 7%-white decorative cover word as text; the cover recipe needs separate review.
  parameters: { a11y: { test: 'todo' } },
  args: {
    children: (
      <>
        {feature}
        {rows}
        {archive}
      </>
    )
  },
  render: (args) => (
    <SectionShell aria-labelledby='blog-grid-story-heading'>
      <SectionHeader title='From the blog' titleId='blog-grid-story-heading' level={2} />
      <BlogGrid {...args} />
    </SectionShell>
  )
};
