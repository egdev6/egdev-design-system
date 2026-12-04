import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { action } from 'storybook/actions';
import { Avatar } from '../../atoms/avatar';
import { Icon } from '../../atoms/icon';
import { IconButton } from '../../atoms/icon-button';
import { Logo } from '../../atoms/logo';
import { NavList } from '../../molecules/nav-list';
import { Sidebar } from './Sidebar';
import type { SidebarProps } from './types';

const navigation = (
  <NavList
    label='Workspace'
    items={[
      { id: 'home', label: 'Home', href: '#home', icon: 'compass', 'aria-current': 'page' },
      { id: 'activity', label: 'Activity', href: '#activity', icon: 'radio' },
      {
        kind: 'group',
        id: 'tools',
        label: 'Tools',
        items: [
          { kind: 'action', id: 'providers', label: 'Providers', icon: 'plug', count: 3, onSelect: action('onSelect') }
        ]
      },
      {
        kind: 'collapsible-group',
        id: 'archive',
        label: 'Archive',
        items: [{ id: 'saved', label: 'Saved', href: '#saved', icon: 'bookmark' }]
      }
    ]}
  />
);
const product = { name: 'Workspace', node: <Logo variant='mark' /> };
const footer = (
  <>
    <IconButton label='Account' icon={<Icon name='user' />} />
    <IconButton label='Settings' icon={<Icon name='settings' />} />
  </>
);

/**
 * ## Description
 * A host-sized navigation panel with an integrated icon-only IconButton, in its own bottom row above the footer,
 * that switches between the panel and an icon rail.
 *
 * ## Dependencies
 * ScrollArea keeps the body scrollable between the optional product header and the toggle row. Descendant
 * NavLists own their landmarks and display named groups as divider lines in the rail; expanding restores
 * their disclosures.
 *
 * ## Usage guidelines
 * The host owns routing, persistence and responsive visibility. For narrow viewports, compose Sidebar with
 * a link TabBar in AppShell's bottomNavigation slot. Collapsing only narrows the panel: the product mark,
 * navigation icons, toggle and footer items keep their inline-start position, and the rail is sized so the
 * navigation icons sit centered. The toggle draws panel-left-close when expanded and panel-left-open when
 * collapsed, and follows the navigation in focus order. A 32px product mark or footer control is centered in
 * the rail; other sizes start at the same edge. The footer does not wrap and stacks its direct items at the
 * inline start in the rail. Entries keep their vertical position as well: a rail divider takes the block size
 * of the caption it replaces. A closed disclosure shows its rows in the rail and a row with a tag badge is
 * taller expanded, so entries below those move. Reserve clearance for adjacent icon targets and use content
 * that fits at both widths.
 */
const meta: Meta<typeof Sidebar> = {
  title: 'Organisms/Sidebar',
  component: Sidebar,
  tags: ['autodocs'],
  decorators: [
    (Story) => (
      <div className='h-96'>
        <Story />
      </div>
    )
  ],
  args: { children: navigation, product }
};
export default meta;
type Story = StoryObj<typeof Sidebar>;

/** Expanded by default. The icon-only collapse control rests at the bottom of the panel; a group disclosure is independent. */
export const Default: Story = {};

/** Starts as an icon rail with count dots and a hairline for each named group. Every part sits where it does in the expanded panel; only the width differs. */
export const CollapsedRail: Story = { args: { defaultCollapsed: true, footer } };

/** The consumer acknowledges toggle requests; it can persist the same boolean outside Sidebar. */
export const Controlled: Story = {
  render: function ControlledSidebar(props: SidebarProps) {
    const [collapsed, setCollapsed] = useState(false);
    return (
      <Sidebar
        {...props}
        collapsed={collapsed}
        onCollapsedChange={(next) => {
          action('onCollapsedChange')(next);
          setCollapsed(next);
        }}
      />
    );
  }
};

/** The messages dictionary can provide separate, non-empty names for the two actions. */
export const LocalizedToggle: Story = {
  args: { messages: { collapse: 'Show fewer navigation details', expand: 'Show more navigation details' } }
};

/** Product artwork links home under the supplied accessible product name. */
export const LinkedProduct: Story = { args: { product: { ...product, href: '#home' } } };

/** The optional footer stays outside the scrolling navigation body, below the toggle row. */
export const WithFooter: Story = { args: { footer, product: { name: 'Community', node: <Avatar /> } } };
/** The body scrolls independently while the product, toggle row and footer remain pinned. */
export const Overflow: Story = {
  args: {
    footer,
    children: (
      <NavList
        label='Long navigation'
        items={Array.from({ length: 30 }, (_, i) => ({
          id: String(i),
          label: `Long navigation destination ${i + 1}`,
          href: `#item-${i}`
        }))}
      />
    )
  }
};
/** Omitting product identity omits the header; the scrolling navigation and the toggle row remain. */
export const WithoutProduct: Story = { args: { product: undefined } };

/** Long product names truncate without changing the supplied name. */
export const LongProductName: Story = {
  args: { product: { ...product, name: 'A very long product name that exceeds the available space' } }
};

/** The host direction reaches the navigation and its logical current marker. The rail anchors every part at the logical start edge; the panel glyphs stay physical by decision and are not mirrored. */
export const RTL: Story = { args: { dir: 'rtl' } };
