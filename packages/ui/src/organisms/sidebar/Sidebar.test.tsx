import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Icon } from '../../atoms/icon';
import { IconButton } from '../../atoms/icon-button';
import { Sidebar } from '../../index';
import { NavList } from '../../molecules/nav-list';

class ResizeObserverMock {
  observe() {
    /* jsdom has no layout observer */
  }
  unobserve() {
    /* jsdom has no layout observer */
  }
  disconnect() {
    /* jsdom has no layout observer */
  }
}
vi.stubGlobal('ResizeObserver', ResizeObserverMock);

describe('Sidebar', () => {
  it('composes labelled navigation, consumer identity and footer without its own landmark or route logic', () => {
    const { container } = render(
      <Sidebar
        product={{ name: 'Workspace', node: <span>W</span>, href: '/home' }}
        footer={<button type='button'>Account</button>}
      >
        <NavList label='Primary' items={[{ id: 'home', label: 'Home', href: '/home', 'aria-current': 'page' }]} />
        <NavList label='Secondary' items={[]} />
      </Sidebar>
    );
    const root = container.firstElementChild;
    expect(root?.tagName).toBe('DIV');
    expect(root).toHaveClass('eg-sidebar', 'eg-surface', 'h-full', 'w-75', 'bg-surface-1', 'shadow-edge');
    expect(root?.lastElementChild).toHaveClass('eg-surface', 'bg-surface-0', 'border-border-hairline', 'shadow-edge');
    expect(screen.getAllByRole('navigation')).toHaveLength(2);
    expect(screen.getByRole('navigation', { name: 'Primary' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Secondary' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Workspace' })).toHaveAttribute('href', '/home');
    expect(screen.getByText('W')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('button', { name: 'Account' })).toBeInTheDocument();
    expect(root).not.toHaveAttribute('role');
  });

  it('toggles the same native control with Tab, Enter and Space, keeping the controlled body mounted', async () => {
    const user = userEvent.setup();
    const onCollapsedChange = vi.fn();
    const onSubmit = vi.fn();
    const { container } = render(
      <form onSubmit={onSubmit}>
        <Sidebar onCollapsedChange={onCollapsedChange}>
          <NavList label='Workspace' items={[{ id: 'home', label: 'Home', href: '#home', icon: 'compass' }]} />
        </Sidebar>
      </form>
    );
    const root = container.querySelector('.eg-sidebar');
    const toggle = screen.getByRole('button', { name: 'Collapse sidebar' });
    const controlledId = toggle.getAttribute('aria-controls');
    const body = document.getElementById(controlledId ?? '');
    const nav = screen.getByRole('navigation', { name: 'Workspace' });
    expect(toggle).toHaveClass('eg-icon-btn');
    expect(toggle).toHaveAttribute('type', 'button');
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(body).toContainElement(nav);
    expect(root).toHaveAttribute('data-state', 'expanded');
    expect(onCollapsedChange).not.toHaveBeenCalled();

    await user.tab();
    expect(toggle).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('button', { name: 'Expand sidebar' })).toBe(toggle);
    expect(toggle).toHaveFocus();
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(toggle).toHaveAttribute('aria-controls', controlledId);
    expect(root).toHaveAttribute('data-state', 'collapsed');
    expect(body).toContainElement(nav);
    expect(onCollapsedChange).toHaveBeenCalledExactlyOnceWith(true);

    await user.keyboard(' ');
    expect(screen.getByRole('button', { name: 'Collapse sidebar' })).toBe(toggle);
    expect(toggle).toHaveFocus();
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(root).toHaveAttribute('data-state', 'expanded');
    expect(onCollapsedChange.mock.calls).toEqual([[true], [false]]);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('reads defaultCollapsed once, keeps rail identity and makes width motion opt out under reduced motion', async () => {
    const user = userEvent.setup();
    const sidebar = (defaultCollapsed: boolean) => (
      <Sidebar
        defaultCollapsed={defaultCollapsed}
        className='w-80'
        product={{ name: 'Workspace', node: <span>W</span>, href: '#home' }}
        footer={<button type='button'>Account</button>}
      >
        Body
      </Sidebar>
    );
    const { container, rerender } = render(sidebar(true));
    const root = container.firstElementChild as HTMLElement;
    const toggle = within(root).getByRole('button', { name: 'Expand sidebar' });
    const product = within(root).getByRole('link', { name: 'Workspace' });
    const account = within(root).getByRole('button', { name: 'Account' });
    expect(root).toHaveAttribute('data-state', 'collapsed');
    expect(root).toHaveClass(
      'w-80',
      'data-[state=collapsed]:w-19',
      'transition-[width]',
      'duration-[var(--duration-base)]',
      'motion-reduce:transition-none'
    );
    expect(product).toHaveAttribute('href', '#home');
    expect(screen.queryByText('Workspace')).not.toBeInTheDocument();
    rerender(sidebar(false));
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await user.click(toggle);
    expect(root).toHaveAttribute('data-state', 'expanded');
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Workspace')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Workspace' })).toBe(product);
    expect(screen.getByRole('button', { name: 'Account' })).toBe(account);
  });

  it('requests controlled changes, respects explicit false and resolves localized labels per state', async () => {
    const user = userEvent.setup();
    const onCollapsedChange = vi.fn();
    const sidebar = (collapsed: boolean, expand?: string) => (
      <Sidebar
        collapsed={collapsed}
        defaultCollapsed={true}
        onCollapsedChange={onCollapsedChange}
        messages={{ collapse: 'Shrink navigation', expand }}
      >
        Body
      </Sidebar>
    );
    const { rerender } = render(sidebar(false));
    const control = screen.getByRole('button', { name: 'Shrink navigation' });
    expect(control).toHaveAttribute('aria-expanded', 'true');
    expect(onCollapsedChange).not.toHaveBeenCalled();
    await user.click(control);
    expect(onCollapsedChange).toHaveBeenCalledExactlyOnceWith(true);
    expect(control).toHaveAttribute('aria-expanded', 'true');
    expect(control).toHaveAccessibleName('Shrink navigation');
    expect(control).toHaveFocus();

    rerender(sidebar(true, ' '));
    expect(control).toHaveAttribute('aria-expanded', 'false');
    expect(control).toHaveAccessibleName('Expand sidebar');
    rerender(sidebar(true, 'Widen navigation'));
    expect(control).toHaveAccessibleName('Widen navigation');
    expect(control).toHaveFocus();
    expect(onCollapsedChange).toHaveBeenCalledOnce();
    await user.click(control);
    expect(onCollapsedChange.mock.calls).toEqual([[true], [false]]);
    expect(control).toHaveAttribute('aria-expanded', 'false');
    expect(control).toHaveAccessibleName('Widen navigation');
  });

  it('spaces adjacent md footer actions while keeping them after body content', async () => {
    const user = userEvent.setup();
    const first = vi.fn();
    const second = vi.fn();
    const { container } = render(
      <Sidebar
        footer={
          <>
            <IconButton label='Account' icon={<Icon name='user' />} onClick={first} />
            <IconButton label='Settings' icon={<Icon name='user' />} onClick={second} />
          </>
        }
      >
        <a href='#content'>Content</a>
      </Sidebar>
    );
    const account = screen.getByRole('button', { name: 'Account' });
    const settings = screen.getByRole('button', { name: 'Settings' });
    expect(account.parentElement).toBe(settings.parentElement);
    expect(account.parentElement).toHaveClass('gap-5', 'eg-surface');
    expect(account.parentElement).not.toHaveClass('gap-2');
    expect(container.firstElementChild?.lastElementChild).toBe(account.parentElement);
    expect(screen.getByRole('link', { name: 'Content' })).toBeInTheDocument();
    await user.click(account);
    await user.click(settings);
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('keeps composed links and disclosure triggers compact inside the Sidebar', () => {
    render(
      <Sidebar>
        <NavList
          label='Primary'
          items={[
            { id: 'home', label: 'Home', href: '/home' },
            { kind: 'collapsible-group', id: 'tools', label: 'Tools', items: [] }
          ]}
        />
      </Sidebar>
    );
    const link = screen.getByRole('link', { name: 'Home' });
    const trigger = screen.getByRole('button', { name: 'Tools' });
    for (const target of [link, trigger]) {
      expect(target).toHaveClass('min-w-[calc(var(--space-1)*7.5)]');
      expect(target.className).not.toMatch(/(?:^|\s)min-h-/);
    }
    expect(link).toHaveClass('py-[calc(var(--space-1)*2.1875)]');
    expect(trigger).toHaveClass('py-[calc(var(--space-1)*1.5625)]');
  });

  it('omits absent and invalid identity and absent footer, while preserving supplied content', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {
      /* suppress expected warning */
    });
    const { container, rerender } = render(
      <Sidebar>
        <a href='/a'>A</a>
      </Sidebar>
    );
    expect(screen.getByRole('link', { name: 'A' })).toBeInTheDocument();
    expect(container.querySelector('header, footer')).toBeNull();
    rerender(<Sidebar product={{ name: ' ', node: <span>W</span> }}>Body</Sidebar>);
    expect(screen.queryByText('W')).toBeNull();
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('keeps a decorative consumer image out of the home link name and orders the footer after scrolling content', () => {
    const { container } = render(
      <Sidebar
        product={{ name: 'Workspace', href: '/home', node: <img src='/logo.svg' alt='Extra artwork' /> }}
        footer={<button type='button'>Account</button>}
      >
        <a href='/body'>Body</a>
      </Sidebar>
    );
    const link = screen.getByRole('link', { name: 'Workspace' });
    expect(link).toHaveAttribute('href', '/home');
    expect(screen.queryByRole('img')).toBeNull();
    expect(container.textContent?.match(/Workspace/g)).toHaveLength(1);
    const root = container.firstElementChild as HTMLElement;
    expect(root.children).toHaveLength(3);
    expect(root.children[1]).toHaveClass('relative', 'min-h-0', 'flex-1', 'overflow-hidden');
    expect(root.children[1]).toContainElement(screen.getByRole('link', { name: 'Body' }));
    expect(root.children[2]).toContainElement(screen.getByRole('button', { name: 'Account' }));
  });

  it('renders a passive product name once without creating a home link', () => {
    render(<Sidebar product={{ name: 'Workspace', node: <span>W</span> }}>Body</Sidebar>);
    expect(screen.getByText('Workspace')).toBeVisible();
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.getByText('W').closest('[aria-hidden=true]')).toBeInTheDocument();
  });

  it('preserves explicit RTL through the scroll area for child navigation', () => {
    const { container } = render(
      <Sidebar dir='rtl' data-owner='app'>
        <NavList label='Primary' items={[{ id: 'home', label: 'Home', href: '#home', 'aria-current': 'page' }]} />
      </Sidebar>
    );
    const root = container.firstElementChild;
    const nav = screen.getByRole('navigation', { name: 'Primary' });
    const link = screen.getByRole('link', { name: 'Home' });
    expect(root).toHaveAttribute('dir', 'rtl');
    expect(root).toHaveAttribute('data-owner', 'app');
    expect(nav.closest('[dir]')).toHaveAttribute('dir', 'rtl');
    expect(link.closest('[dir]')).toHaveAttribute('dir', 'rtl');
    expect(link).toHaveAttribute('aria-current', 'page');
  });

  it('preserves native direction passthrough and Radix defaults for unspecified or auto direction', () => {
    const navigation = <NavList label='Primary' items={[{ id: 'home', label: 'Home', href: '#home' }]} />;
    const { container, rerender } = render(<Sidebar data-owner='app'>{navigation}</Sidebar>);
    const root = container.firstElementChild;
    expect(root).not.toHaveAttribute('dir');
    expect(screen.getByRole('link', { name: 'Home' }).closest('[dir]')).toHaveAttribute('dir', 'ltr');
    rerender(
      <Sidebar dir='ltr' data-owner='app'>
        {navigation}
      </Sidebar>
    );
    expect(root).toHaveAttribute('dir', 'ltr');
    expect(root).toHaveAttribute('data-owner', 'app');
    expect(screen.getByRole('link', { name: 'Home' }).closest('[dir]')).toHaveAttribute('dir', 'ltr');
    rerender(
      <Sidebar dir='auto' data-owner='app'>
        {navigation}
      </Sidebar>
    );
    expect(root).toHaveAttribute('dir', 'auto');
    expect(screen.getByRole('link', { name: 'Home' }).closest('[dir]')).toHaveAttribute('dir', 'ltr');
  });

  it('uses a non-tabbable Radix viewport and supports layout classes and native attributes', () => {
    const { container } = render(
      <Sidebar className='w-80' dir='rtl' data-example='yes'>
        Body
      </Sidebar>
    );
    const root = container.firstElementChild;
    expect(root).toHaveClass('eg-sidebar', 'w-80');
    expect(root).not.toHaveClass('w-75');
    expect(root).toHaveAttribute('dir', 'rtl');
    expect(root).toHaveAttribute('data-example', 'yes');
    const viewport = container.querySelector('[data-radix-scroll-area-viewport]');
    expect(viewport).toBeInTheDocument();
    expect(viewport).not.toHaveAttribute('tabindex');
  });
});
