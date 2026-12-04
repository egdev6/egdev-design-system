import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { action } from 'storybook/actions';
import { Sidebar } from '../../organisms/sidebar';
import { NavList } from './NavList';
import type { NavListAction, NavListLink, NavListProps } from './types';

const destinations: NavListLink[] = [
  { id: 'overview', label: 'Overview', href: '#overview', icon: 'compass' },
  { id: 'activity', label: 'Activity', href: '#activity', icon: 'radio' }
];

function ControlledExample(props: NavListProps) {
  const [open, setOpen] = useState(false);
  return (
    <NavList
      {...props}
      items={[
        {
          kind: 'collapsible-group',
          id: 'controlled',
          label: 'Content',
          items: destinations,
          open,
          onOpenChange: (next) => {
            action('onOpenChange')(next);
            setOpen(next);
          }
        }
      ]}
    />
  );
}

/**
 * ## Description
 * Named in-flow destination links and in-view action buttons, with optional static groups and independent disclosures.
 *
 * ## Dependencies
 * Radix Collapsible owns disclosure state and relationships. Icon, Badge, StatusDot and
 * VisuallyHidden provide metadata; Surface gives the current row a sheen and light edge.
 * In the Sidebar rail, Tooltip describes each icon row without naming it.
 *
 * ## Usage guidelines
 * The host owns the panel, routing and current section. Mark at most one entry current:
 * use aria-current="page" for destination links or aria-current="true" for in-view actions.
 * Omit unavailable entries and keep ids stable. className supports outer layout, not appearance.
 * Optional lang and hrefLang describe each anchor independently, with no inferred values.
 * Intercept only unmodified primary clicks for client routing. External closure while a child
 * is focused requires application-owned focus restoration before hiding it.
 * A collapsed Sidebar supplies compact presentation without a NavList prop: group captions
 * become decorative divider lines, groups keep their accessible names, and all their rows are shown.
 * Compact rows keep the expanded row's padding and alignment, so each icon stays on the same inline-start
 * column when the Sidebar collapses. Entries are one spacing step apart in both widths, so hover fills never
 * touch, and a compact divider takes the block size of the caption it replaces, so entries keep their
 * vertical position. Expanding the Sidebar restores the original disclosures.
 */
const meta: Meta<typeof NavList> = {
  title: 'Molecules/NavList',
  component: NavList,
  tags: ['autodocs'],
  args: { label: 'Workspace', items: destinations }
};
export default meta;
type Story = StoryObj<typeof NavList>;

/** Native anchors with no current route or fabricated groups. */
export const Default: Story = {};

/** Label language and linked resource language are independent on both standalone and grouped anchors. */
export const LocalizedDestinations: Story = {
  args: {
    items: [
      { id: 'es', label: 'Guía', href: '#guide-es', lang: 'es' },
      {
        kind: 'group',
        id: 'guides',
        label: 'More guides',
        items: [
          { id: 'fr', label: 'French guide', href: '#guide-fr', hrefLang: 'fr' },
          { id: 'en', label: 'English guide', href: '#guide-en', lang: 'en', hrefLang: 'en-GB' }
        ]
      }
    ]
  }
};

/** Current-page Material is supplied by Surface, not a copied row recipe. */
export const CurrentPage: Story = {
  args: {
    items: [{ id: 'overview', label: 'Overview', href: '#overview', icon: 'compass', 'aria-current': 'page' }],
    onNavigate: action('onNavigate')
  }
};

const sections = [
  { id: 'alerts', label: 'Alerts', icon: 'bell', count: 3 },
  { id: 'providers', label: 'Providers', icon: 'layout-grid' },
  { id: 'appearance', label: 'Appearance', icon: 'palette' },
  { id: 'shortcuts', label: 'Shortcuts', icon: 'keyboard' },
  { id: 'updates', label: 'Updates', icon: 'refresh-cw' }
] satisfies Omit<NavListAction, 'kind' | 'onSelect'>[];

/** The host switches the current section without navigation. A separate destination stays a link. */
export const SectionActions: Story = {
  args: { label: 'Settings' },
  render: function SettingsSections(props) {
    const [current, setCurrent] = useState('alerts');
    return (
      <NavList
        {...props}
        items={[
          ...sections.map<NavListAction>((section) => ({
            ...section,
            kind: 'action',
            'aria-current': section.id === current ? 'true' : undefined,
            onSelect: () => {
              action('onSelect')(section.id);
              setCurrent(section.id);
            }
          })),
          { id: 'site', label: 'EGDEV website', href: 'https://egdev.es/' }
        ]}
      />
    );
  }
};

/** Non-interactive captions label their nested lists. */
export const StaticGroups: Story = {
  args: { items: [{ kind: 'group', id: 'tools', label: 'Tools', items: destinations }] }
};

/** Groups open independently; the closed current child does not mark its trigger current. */
export const CollapsibleGroups: Story = {
  args: {
    items: [
      { kind: 'collapsible-group', id: 'content', label: 'Content', defaultOpen: true, items: destinations },
      {
        kind: 'collapsible-group',
        id: 'archive',
        label: 'Archive',
        items: [{ id: 'saved', label: 'Saved', href: '#saved', 'aria-current': 'page' }]
      }
    ]
  }
};

/** Expanded rows and two caption types show spacing, muted counts, and alignment after a standalone link. */
export const CompactGroups: Story = {
  args: {
    items: [
      { id: 'home', label: 'Home', href: '#home', icon: 'compass', count: 2, 'aria-current': 'page' },
      { kind: 'group', id: 'tools', label: 'Tools', count: 0, items: destinations },
      {
        kind: 'collapsible-group',
        id: 'archive',
        label: 'Archive',
        count: 12,
        defaultOpen: true,
        items: [{ id: 'saved', label: 'Saved', href: '#saved', icon: 'compass' }]
      }
    ]
  }
};

/** Both group captions become divider lines in the rail; focus or hover an icon to read its label. Icons keep their expanded position, and each divider keeps its caption's block size. */
export const CompactRail: Story = {
  decorators: [
    (Story) => (
      <div className='h-96'>
        <Sidebar defaultCollapsed={true}>
          <Story />
        </Sidebar>
      </div>
    )
  ],
  args: {
    label: 'Settings',
    items: [
      { id: 'overview', label: 'Overview', href: '#overview', icon: 'compass', 'aria-current': 'page' },
      {
        kind: 'group',
        id: 'connections',
        label: 'Connections',
        items: [
          { kind: 'action', id: 'providers', label: 'Providers', icon: 'plug', count: 3, onSelect: action('onSelect') }
        ]
      },
      {
        kind: 'collapsible-group',
        id: 'controls',
        label: 'Controls',
        items: [
          {
            kind: 'action',
            id: 'shortcuts',
            label: 'Shortcuts',
            icon: 'keyboard',
            count: 5,
            warning: 'Some shortcuts need attention',
            onSelect: action('onSelect')
          }
        ]
      }
    ]
  }
};

/** The owner acknowledges each requested state rather than mirroring incoming updates. */
export const ControlledGroups: Story = { render: ControlledExample };

/** Zero and raw counters alongside full-size neutral and brand Badge tags. */
export const CountsAndTags: Story = {
  args: {
    items: [
      { id: 'inbox', label: 'Inbox', href: '#inbox', count: 0, tag: { children: 'Beta' } },
      { id: 'projects', label: 'Projects', href: '#projects', count: 1200, tag: { children: 'New', tone: 'brand' } }
    ]
  }
};

/** Closed groups retain both the activity signal and supplied group count. */
export const GroupSignals: Story = {
  args: {
    items: [
      {
        kind: 'collapsible-group',
        id: 'live',
        label: 'Live',
        count: 4,
        signal: { state: 'live', text: 'Voting live' },
        items: destinations
      },
      { kind: 'group', id: 'queue', label: 'Queue', signal: { state: 'standby', text: 'Waiting for votes' }, items: [] }
    ]
  }
};

/** A decorative warning glyph has a readable equivalent in the link name. */
export const Warning: Story = {
  args: { items: [{ id: 'connection', label: 'Connection', href: '#connection', warning: 'Needs reconnection' }] }
};

/** Only the label truncates; the full accessible name and quantities remain available. */
export const LongLabels: Story = {
  args: {
    className: 'w-64',
    items: [
      { id: 'long', label: 'A very long destination name that exceeds its available width', href: '#long', count: 2 }
    ]
  }
};

/** RTL preserves the logical current marker and label-only truncation inside a narrow host. */
export const RTL: Story = {
  args: {
    dir: 'rtl',
    className: 'w-64',
    items: [
      {
        id: 'current',
        label: 'A very long current destination name for this workspace',
        href: '#current',
        icon: 'compass',
        'aria-current': 'page'
      },
      { kind: 'collapsible-group', id: 'archive', label: 'Archive', defaultOpen: true, items: destinations }
    ]
  }
};

/** Empty data has no fabricated destination or empty-state copy. */
export const Empty: Story = { args: { items: [] } };
