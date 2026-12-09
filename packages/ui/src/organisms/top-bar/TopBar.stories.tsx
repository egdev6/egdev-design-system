import type { Meta, StoryObj } from '@storybook/react-vite';
import { type ReactNode, useLayoutEffect, useRef, useState } from 'react';
import { action } from 'storybook/actions';
import { Button } from '../../atoms/button';
import { Icon } from '../../atoms/icon';
import { IconButton } from '../../atoms/icon-button';
import { Link } from '../../atoms/link';
import { Logo } from '../../atoms/logo';
import { StatusDot } from '../../atoms/status-dot';
import { Dialog, DialogContent, DialogTrigger } from '../../molecules/dialog';
import { Menu } from '../../molecules/menu';
import {
  TopBar,
  TopBarBrand,
  TopBarEnd,
  TopBarMobileTrigger,
  TopBarSearchCompact,
  TopBarSearchFull,
  TopBarUserMenu
} from './TopBar';
import type { TopBarItem, TopBarMobileNavigation } from './types';

const items: TopBarItem[] = [
  { id: 'home', label: 'Home', href: '#home', 'aria-current': 'page' },
  { id: 'about', label: 'About', href: '#about' }
];
const brand = (
  <TopBarBrand>
    <span className='inline-flex items-center'>
      <Link href='#home' arrow={false}>
        <span aria-hidden='true'>
          <Logo variant='mark' size='sm' />
        </span>
        <span className='flex flex-col'>
          <span className='font-display text-heading-small uppercase text-fg-default'>Studio</span>{' '}
          <span className='text-label-default font-[var(--text-body-muted--font-weight)] text-fg-secondary'>
            Design system
          </span>
        </span>
      </Link>
      <span aria-hidden='true' className='w-10 shrink-0' />
    </span>
  </TopBarBrand>
);
const status = (
  <TopBarEnd>
    <span className='inline-flex items-center gap-2 text-label-default font-[var(--text-body-muted--font-weight)] text-fg-secondary'>
      <StatusDot state='running' /> Online
    </span>
  </TopBarEnd>
);
/**
 * ## Description
 * Fixed site navigation with consumer-owned brand, destinations and controls.
 *
 * ## Dependencies
 * The examples compose Link, Logo, StatusDot, Button, Dialog and Menu.
 *
 * ## Usage guidelines
 * Supply direct parts or fragments; one brand is required, but a home link is optional.
 * Transparent and content are the runtime defaults. Scroll selects glass unless the host supplies
 * data-state. Reserve nav-height once and ensure backdrop contrast. Supply localized names to opt into
 * compact navigation, or keep managing the dialog and resize focus when supplying a custom trigger.
 * On the Pulso document root, content caps the usable width inside the gutters; full remains uncapped.
 * Pulso scrolled glass has a red bottom line. Uncertified fixed backdrops stay opaque without changing layout.
 */
const meta = {
  title: 'Organisms/TopBar',
  component: TopBar,
  tags: ['autodocs'],
  args: { label: 'Main navigation', items, children: brand }
} satisfies Meta<typeof TopBar>;
export default meta;
type Story = StoryObj<typeof TopBar>;

/** A reference-style solid header with a current page and passive status in its end slot. */
export const Default: Story = {
  args: {
    initialBackground: 'solid',
    children: (
      <>
        {brand}
        {status}
      </>
    )
  }
};
/** Scroll the page to see the transparent backing become glass, then return to the top. */
export const ScrollGlass: Story = {
  render: (args) => (
    <>
      <TopBar {...args} />
      <div className='h-dvh' />
      <div className='h-dvh' />
    </>
  )
};
/** Full width retains the same gutters while the background remains full-bleed. */
export const FullWidth: Story = {
  args: {
    contentWidth: 'full',
    children: (
      <>
        {brand}
        {status}
      </>
    )
  }
};
/** The free end slot can contain passive content without any other utility parts. */
export const TrailingSlot: Story = {
  args: {
    items: [],
    children: (
      <>
        {brand}
        {status}
      </>
    )
  }
};
/** The host marks the current destination while native navigation remains unchanged. */
export const CurrentPage: Story = {
  args: { items: [{ id: 'about', label: 'About', href: '#about', 'aria-current': 'page' }] }
};
/** The host may explicitly select the overlay regardless of scroll. */
export const Glass: Story = { render: (args) => <TopBar {...args} data-state='glass' /> };
/** Compact controls appear when the bar container is at most 900px wide. */
export const Compact: Story = {
  args: {
    children: (
      <>
        {brand}
        <TopBarSearchCompact>
          <Button variant='neutral' size='lg'>
            Search
          </Button>
        </TopBarSearchCompact>
        <TopBarMobileTrigger>
          <Button variant='neutral' size='lg'>
            Menu
          </Button>
        </TopBarMobileTrigger>
      </>
    )
  }
};
/**
 * The full and compact launchers must provide equivalent actions.
 *
 * At a measured TopBar container width of 899 or 900 CSS px, Tab through compact
 * search and Menu; the desktop links are hidden. At 901 px, Tab through the
 * desktop links and full search instead; the compact controls are hidden.
 * For installed apps that also use effects, follow the
 * [dual-package CSS setup](https://github.com/egdev6/egdev-design-system/blob/main/docs/distribution/install.md#component-stylesheets).
 */
export const ComposedControls: Story = {
  args: {
    children: (
      <>
        {brand}
        <TopBarSearchFull>
          <Button variant='neutral' size='lg'>
            Search
          </Button>
        </TopBarSearchFull>
        <TopBarSearchCompact>
          <Button variant='neutral' size='lg'>
            Search
          </Button>
        </TopBarSearchCompact>
        <TopBarUserMenu>
          <Button variant='neutral' size='lg'>
            Account
          </Button>
        </TopBarUserMenu>
        <TopBarMobileTrigger>
          <Button variant='neutral' size='lg'>
            Menu
          </Button>
        </TopBarMobileTrigger>
      </>
    )
  }
};
/** The host owns the dialog and must handle resize while its trigger is hidden. */
export const MobileDialog: Story = {
  render: function MobileDialogStory(args) {
    const [open, setOpen] = useState(false);
    return (
      <Dialog open={open} onOpenChange={setOpen}>
        <TopBar {...args} data-state={open ? 'glass' : 'transparent'}>
          {brand}
          <TopBarMobileTrigger>
            <DialogTrigger asChild={true}>
              <Button variant='neutral' size='lg'>
                Menu
              </Button>
            </DialogTrigger>
          </TopBarMobileTrigger>
        </TopBar>
        <DialogContent title='Mobile navigation'>
          <Link href='#home' arrow={false}>
            Home
          </Link>
          <Link href='#about' arrow={false}>
            About
          </Link>
        </DialogContent>
      </Dialog>
    );
  }
};
const mobileNavigation: TopBarMobileNavigation = {
  label: 'Open site menu',
  title: 'Site menu',
  dismissLabel: 'Close site menu'
};

/** At 900px or less, open the compact sheet to reach the same destinations and current page. */
export const BuiltInMobileNavigation: Story = {
  args: { mobileNavigation, onNavigate: action('navigate') }
};

/** End stays inline on wide headers and follows the destinations in the open compact sheet. */
export const MobileNavigationWithEnd: Story = {
  args: {
    mobileNavigation: { ...mobileNavigation, endPlacement: 'sheet' },
    children: (
      <>
        {brand}
        <TopBarSearchCompact>
          <IconButton label='Search' icon={<Icon name='search' />} size='lg' />
        </TopBarSearchCompact>
        <TopBarEnd>
          <Link href='#languages' arrow={false}>
            Language preferences
          </Link>
        </TopBarEnd>
        <TopBarUserMenu>
          <IconButton label='Account' icon={<Icon name='user' />} size='lg' />
        </TopBarUserMenu>
      </>
    )
  }
};

// These stories use their own Canvas iframe (including in Docs), not a subtree register.
const pulsoParameters = { layout: 'fullscreen', docs: { story: { inline: false } } } as const;

function PulsoPreview({ children, bounded = false }: { children: ReactNode; bounded?: boolean }) {
  const preview = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const root = preview.current?.ownerDocument.documentElement;
    if (!root) {
      return;
    }
    const previous = root.getAttribute('data-eg-register');
    const previousBound = root.getAttribute('data-eg-pulso-glass');
    root.setAttribute('data-eg-register', 'pulso');
    if (bounded) {
      root.setAttribute('data-eg-pulso-glass', 'bounded');
    } else {
      root.removeAttribute('data-eg-pulso-glass');
    }
    return () => {
      if (previous === null) {
        root.removeAttribute('data-eg-register');
      } else {
        root.setAttribute('data-eg-register', previous);
      }
      if (previousBound === null) {
        root.removeAttribute('data-eg-pulso-glass');
      } else {
        root.setAttribute('data-eg-pulso-glass', previousBound);
      }
    };
  }, [bounded]);

  return (
    <div ref={preview}>
      {children}
      <div id='home' aria-hidden='true' className='h-dvh bg-primitive-neutral-950' />
      <div
        id='about'
        aria-hidden='true'
        className={bounded ? 'h-dvh bg-primitive-neutral-950' : 'h-dvh bg-fg-default'}
      />
    </div>
  );
}

/**
 * Scroll over bright and dark backdrops. This uncertified document keeps the
 * fixed search/navigation backing opaque, even when the header resolves to glass.
 */
export const PulsoScrollGlass: Story = {
  parameters: pulsoParameters,
  render: (args) => (
    <PulsoPreview>
      <TopBar {...args} />
    </PulsoPreview>
  )
};

/** Scroll a certified dark fixture to see the .55 fill, saturation and red bottom line. */
export const PulsoBoundedGlass: Story = {
  parameters: pulsoParameters,
  render: (args) => (
    <PulsoPreview bounded={true}>
      <TopBar {...args} />
    </PulsoPreview>
  )
};

/**
 * Open the built-in sheet in a compact viewport. An explicit glass state keeps the header treatment
 * visible without requiring scroll; the sheet keeps its own paint and moves End after the destinations.
 */
export const PulsoCompact: Story = {
  parameters: pulsoParameters,
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  args: {
    mobileNavigation: { ...mobileNavigation, endPlacement: 'sheet' },
    children: (
      <>
        <TopBarBrand>
          <Link href='#home' aria-label='Studio home' arrow={false}>
            <Logo variant='mark' size='sm' />
          </Link>
        </TopBarBrand>
        <TopBarSearchCompact>
          <IconButton label='Search' icon={<Icon name='search' />} size='lg' />
        </TopBarSearchCompact>
        {status}
        <TopBarUserMenu>
          <IconButton label='Account' icon={<Icon name='user' />} size='lg' />
        </TopBarUserMenu>
      </>
    )
  },
  render: (args) => (
    <PulsoPreview>
      <TopBar {...args} data-state='glass' />
    </PulsoPreview>
  )
};

/** In a short compact viewport, long destination names wrap and the sheet body scrolls. */
export const LongMobileNavigation: Story = {
  args: {
    mobileNavigation,
    items: Array.from({ length: 14 }, (_, index) => ({
      id: `guide-${index + 1}`,
      href: `#guide-${index + 1}`,
      label: `Guide ${index + 1}: Reference documentation and implementation examples for internationalized applications`
    }))
  }
};

/** Menu owns its portal, focus and dismissal. */
export const UserMenu: Story = {
  args: {
    children: (
      <>
        {brand}
        <TopBarUserMenu>
          <Menu items={[{ id: 'profile', kind: 'link', label: 'Profile', href: '#profile' }]}>
            <Button variant='neutral' size='lg'>
              Account
            </Button>
          </Menu>
        </TopBarUserMenu>
      </>
    )
  }
};
/** Long destination labels are consumer-owned and require real reflow testing. */
export const LongLabels: Story = {
  args: { items: [{ id: 'long', label: 'A longer destination label for localization', href: '#long' }] }
};
/** Change the fixed header width to exercise the container boundary. */
export const Widths: Story = {
  args: {
    className: 'w-[900px]',
    children: (
      <>
        {brand}
        <TopBarSearchFull>
          <Button variant='neutral' size='lg'>
            Full search
          </Button>
        </TopBarSearchFull>
        <TopBarSearchCompact>
          <Button variant='neutral' size='lg'>
            Compact search
          </Button>
        </TopBarSearchCompact>
      </>
    )
  }
};
