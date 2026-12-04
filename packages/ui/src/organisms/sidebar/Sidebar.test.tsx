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

/** 16 spacing steps plus the two 1px Surface borders; derived in the Sidebar v0.5 spec. */
const RAIL_WIDTH = 'data-[state=collapsed]:w-[calc(var(--space-16)_+_var(--border-width)*2)]';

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
    expect(screen.getByRole('link', { name: 'Home' })).toHaveFocus();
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
      RAIL_WIDTH,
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

  it('keeps a decorative consumer image out of the home link name and orders the toggle row and footer after scrolling content', () => {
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
    expect(root.children).toHaveLength(4);
    expect(root.children[0]).toContainElement(link);
    expect(root.children[1]).toHaveClass('relative', 'min-h-0', 'flex-1', 'overflow-hidden');
    expect(root.children[1]).toContainElement(screen.getByRole('link', { name: 'Body' }));
    expect(root.children[2]).toContainElement(screen.getByRole('button', { name: 'Collapse sidebar' }));
    expect(root.children[3]).toContainElement(screen.getByRole('button', { name: 'Account' }));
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

describe('Sidebar v0.5 bottom toggle (S9, L5)', () => {
  const identity = { name: 'Workspace', node: <span>W</span>, href: '/home' };
  const navigation = (
    <NavList
      label='Primary'
      items={[
        { id: 'home', label: 'Home', href: '#home' },
        { id: 'tools', label: 'Tools', href: '#tools' }
      ]}
    />
  );
  const glyphPaths = (toggle: HTMLElement) =>
    [...toggle.querySelectorAll('svg path')].map((path) => path.getAttribute('d'));
  const follows = (first: Node, second: Node) =>
    Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);

  it.each([false, true])(
    'places the toggle after the navigation body and before the footer, outside the header (collapsed: %s)',
    (collapsed) => {
      const { container } = render(
        <Sidebar
          defaultCollapsed={collapsed}
          product={identity}
          footer={<button type='button'>Account</button>}
          messages={{ collapse: 'Collapse', expand: 'Expand' }}
        >
          {navigation}
        </Sidebar>
      );
      const root = container.firstElementChild as HTMLElement;
      const toggle = screen.getByRole('button', { name: collapsed ? 'Expand' : 'Collapse' });
      const body = document.getElementById(toggle.getAttribute('aria-controls') ?? '');
      const product = screen.getByRole('link', { name: 'Workspace' });
      const home = screen.getByRole('link', { name: 'Home' });
      const tools = screen.getByRole('link', { name: 'Tools' });
      const account = screen.getByRole('button', { name: 'Account' });
      expect(root.firstElementChild).toContainElement(product);
      expect(root.firstElementChild).not.toContainElement(toggle);
      expect(body).not.toContainElement(toggle);
      expect(body).toContainElement(home);
      expect(follows(product, home)).toBe(true);
      expect(follows(tools, toggle)).toBe(true);
      expect(follows(toggle, account)).toBe(true);
      expect(toggle.parentElement?.nextElementSibling).toBe(account.parentElement);
      expect(body?.nextElementSibling).toBe(toggle.parentElement);
    }
  );

  it('rests at the bottom of the panel when there is no footer, and omits the empty header', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {
      /* suppress the expected blank-name warning */
    });
    const { container, rerender } = render(<Sidebar>{navigation}</Sidebar>);
    const root = container.firstElementChild as HTMLElement;
    const toggle = screen.getByRole('button', { name: 'Collapse sidebar' });
    const content = screen.getByRole('navigation', { name: 'Primary' }).parentElement as HTMLElement;
    expect(root.children).toHaveLength(2);
    expect(root.lastElementChild).toContainElement(toggle);
    expect(root.firstElementChild).not.toContainElement(toggle);
    expect(content).toHaveClass('pt-4');

    rerender(<Sidebar product={{ name: ' ', node: <span>W</span> }}>{navigation}</Sidebar>);
    expect(root.children).toHaveLength(2);
    expect(screen.getByRole('navigation', { name: 'Primary' }).parentElement).toHaveClass('pt-4');

    rerender(<Sidebar product={identity}>{navigation}</Sidebar>);
    expect(root.children).toHaveLength(3);
    expect(root.firstElementChild).toContainElement(screen.getByRole('link', { name: 'Workspace' }));
    expect(screen.getByRole('navigation', { name: 'Primary' }).parentElement).not.toHaveClass('pt-4');
    warn.mockRestore();
  });

  it('keeps a token-spaced row between the toggle and the footer without adding a visible label', () => {
    render(
      <Sidebar footer={<button type='button'>Account</button>}>
        <a href='#content'>Content</a>
      </Sidebar>
    );
    const toggle = screen.getByRole('button', { name: 'Collapse sidebar' });
    const row = toggle.parentElement as HTMLElement;
    const footer = screen.getByRole('button', { name: 'Account' }).parentElement;
    expect(row.nextElementSibling).toBe(footer);
    expect(row).toHaveClass('pb-4');
    expect(row.children).toHaveLength(1);
    expect(row.children[0]).toBe(toggle);
  });

  it('draws panel-left-close when expanded and panel-left-open when collapsed, with the name visually hidden', () => {
    const sidebar = (collapsed: boolean) => <Sidebar collapsed={collapsed}>Body</Sidebar>;
    const { rerender } = render(sidebar(false));
    const toggle = screen.getByRole('button', { name: 'Collapse sidebar' });
    expect(glyphPaths(toggle)).toEqual(['M3 4h18v16H3zM9 4v16', 'm15 10-2 2 2 2']);
    expect(toggle.querySelectorAll('svg')).toHaveLength(1);
    expect(toggle.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(within(toggle).getByText('Collapse sidebar')).toHaveStyle({ clip: 'rect(0px, 0px, 0px, 0px)' });
    expect(screen.queryByText('Expand sidebar')).not.toBeInTheDocument();

    rerender(sidebar(true));
    expect(screen.getByRole('button', { name: 'Expand sidebar' })).toBe(toggle);
    expect(glyphPaths(toggle)).toEqual(['M3 4h18v16H3zM9 4v16', 'm13 10 2 2-2 2']);
    expect(toggle.querySelectorAll('svg')).toHaveLength(1);
    expect(within(toggle).getByText('Expand sidebar')).toHaveStyle({ clip: 'rect(0px, 0px, 0px, 0px)' });
    expect(screen.queryByText('Collapse sidebar')).not.toBeInTheDocument();
  });

  it('shows the localized name as a Tooltip description from the bottom toggle in both states', async () => {
    const user = userEvent.setup();
    const messages = { collapse: 'Shrink navigation', expand: 'Widen navigation' };
    const { rerender } = render(
      <Sidebar collapsed={false} messages={messages}>
        Body
      </Sidebar>
    );
    await user.tab();
    const toggle = screen.getByRole('button', { name: 'Shrink navigation' });
    expect(toggle).toHaveFocus();
    expect(await screen.findByRole('tooltip', { name: 'Shrink navigation' })).toBeInTheDocument();
    expect(toggle).toHaveAccessibleDescription('Shrink navigation');
    expect(toggle).toHaveAccessibleName('Shrink navigation');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    expect(toggle).toHaveFocus();

    rerender(
      <Sidebar collapsed={true} messages={messages}>
        Body
      </Sidebar>
    );
    await user.tab({ shift: true });
    await user.tab();
    expect(toggle).toHaveFocus();
    expect(await screen.findByRole('tooltip', { name: 'Widen navigation' })).toBeInTheDocument();
    expect(toggle).toHaveAccessibleDescription('Widen navigation');
    expect(toggle).toHaveAccessibleName('Widen navigation');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });

  it('moves focus through product, navigation, toggle and footer in reading order, and back', async () => {
    const user = userEvent.setup();
    render(
      <Sidebar product={identity} footer={<button type='button'>Account</button>}>
        {navigation}
      </Sidebar>
    );
    const order = [
      screen.getByRole('link', { name: 'Workspace' }),
      screen.getByRole('link', { name: 'Home' }),
      screen.getByRole('link', { name: 'Tools' }),
      screen.getByRole('button', { name: 'Collapse sidebar' }),
      screen.getByRole('button', { name: 'Account' })
    ];
    for (const element of order) {
      await user.tab();
      expect(element).toHaveFocus();
    }
    for (const element of order.slice(0, -1).reverse()) {
      await user.tab({ shift: true });
      expect(element).toHaveFocus();
    }
  });
});

describe('Sidebar v0.5 start-anchored rail (S9, L6)', () => {
  const collapsedPrefix = 'group-data-[state=collapsed]/sidebar:';
  /** --icon-size is 5 spacing steps in both registers (16px at 3.2px, 20px at 4px). */
  const iconSteps = 5;
  const plainPadding = /(?:^|\s)px-(\d+(?:\.\d+)?)(?:\s|$)/;
  const rowPadding = /px-\[calc\(var\(--space-1\)\*(\d+(?:\.\d+)?)\)\]/;
  const buttonSize = /(?:^|\s)size-(\d+)(?:\s|$)/;
  const physical =
    /(?:^|\s|:)(?:-?m[lr]|p[lr]|left|right|inset-[lr]|text-(?:left|right)|float-(?:left|right)|rounded-[lr]|border-[lr])(?:-|\s|$)/;
  const identity = { name: 'Workspace', node: <span>W</span>, href: '/home' };
  const navigation = (
    <NavList
      label='Primary'
      items={[
        { id: 'home', label: 'Home', href: '#home', 'aria-current': 'page' },
        { id: 'tools', label: 'Tools', href: '#tools', count: 2 }
      ]}
    />
  );
  const sidebar = (collapsed: boolean, dir?: 'rtl') => (
    <Sidebar dir={dir} collapsed={collapsed} product={identity} footer={<button type='button'>Account</button>}>
      {navigation}
    </Sidebar>
  );
  const parts = (container: HTMLElement) => {
    const root = container.firstElementChild as HTMLElement;
    const toggle = screen.getByRole('button', { name: /^(?:Collapse|Expand) sidebar$/ });
    return {
      root,
      toggle,
      header: root.children[0] as HTMLElement,
      content: screen.getByRole('navigation', { name: 'Primary' }).parentElement as HTMLElement,
      toggleRow: toggle.parentElement as HTMLElement,
      footer: screen.getByRole('button', { name: 'Account' }).parentElement as HTMLElement
    };
  };
  const steps = (element: Element, pattern: RegExp) => {
    const value = pattern.exec(element.className)?.[1];
    if (value === undefined) {
      throw new Error(`${pattern} does not match "${element.className}"`);
    }
    return Number(value);
  };
  const collapsedVariants = (element: Element) =>
    element.className
      .split(/\s+/)
      .filter((name) => name.startsWith(collapsedPrefix))
      .sort();

  it('gives the header, content, toggle row and footer one recipe in both states', () => {
    const { container, rerender } = render(sidebar(false));
    const recipes = () => {
      const { header, content, toggleRow, footer } = parts(container);
      return [header, content, toggleRow, footer].map((part) => part.className);
    };
    const expanded = recipes();
    rerender(sidebar(true));
    expect(recipes()).toEqual(expanded);
  });

  it('lets the collapsed state restack the footer only, never re-pad, re-center or re-align another part', () => {
    const { container } = render(sidebar(true));
    const { header, content, toggleRow, footer } = parts(container);
    expect(collapsedVariants(header)).toEqual([]);
    expect(collapsedVariants(content)).toEqual([]);
    expect(collapsedVariants(toggleRow)).toEqual([]);
    expect(collapsedVariants(footer)).toEqual([`${collapsedPrefix}flex-col`, `${collapsedPrefix}items-start`]);
    expect(footer).toHaveClass('items-center');
  });

  it('starts the header, content, footer and toggle on one column, 3 spacing steps from the inner edge', () => {
    const { container } = render(sidebar(true));
    const { header, content, footer, toggle, toggleRow } = parts(container);
    const column = steps(content, plainPadding);
    const link = screen.getByRole('link', { name: 'Home' });
    expect(column).toBe(3);
    expect(steps(header, plainPadding)).toBe(column);
    // The footer is a bordered Surface: it gives its own 1px border back so its items start on the column.
    expect(steps(footer, /px-\[calc\(var\(--space-(\d+)\)_-_var\(--border-width\)\)\]/)).toBe(column);
    expect(footer.className).not.toMatch(/(?:^|\s)px-\d/);
    // The large IconButton is 12 steps wide with a centered 5-step glyph: px-2 lands that glyph on the NavList icon column.
    const buttonSteps = steps(toggle, buttonSize);
    expect(buttonSteps).toBe(12);
    expect(steps(toggleRow, plainPadding) + (buttonSteps - iconSteps) / 2).toBe(column + steps(link, rowPadding));
  });

  it('sizes the collapsed rail so the icon column has equal insets on both sides', () => {
    const { container } = render(sidebar(true));
    const { root, content, toggle, toggleRow } = parts(container);
    const iconInset = steps(content, plainPadding) + steps(screen.getByRole('link', { name: 'Home' }), rowPadding);
    const rail = steps(root, /data-\[state=collapsed\]:w-\[calc\(var\(--space-(\d+)\)_\+_var\(--border-width\)\*2\)\]/);
    expect(root).toHaveClass(RAIL_WIDTH);
    expect(root).not.toHaveClass('data-[state=collapsed]:w-19');
    expect(rail).toBe(2 * iconInset + iconSteps);
    expect(rail - iconInset - iconSteps).toBe(iconInset);
    const toggleInset = steps(toggleRow, plainPadding);
    expect(rail - toggleInset - steps(toggle, buttonSize)).toBe(toggleInset);
  });

  it('keeps the expanded layouts unchanged apart from the shared column inset', () => {
    const { container } = render(sidebar(false));
    const { root, header, content, toggleRow, footer } = parts(container);
    expect(root).toHaveClass('eg-sidebar', 'box-border', 'flex', 'h-full', 'w-75', 'min-h-0', 'flex-col');
    expect(header).toHaveClass('flex', 'shrink-0', 'items-center', 'gap-3', 'pt-5', 'pb-4');
    expect(header).not.toHaveClass('px-4');
    expect(content).toHaveClass('pb-4');
    expect(toggleRow).toHaveClass('flex', 'shrink-0', 'pt-2', 'pb-4');
    expect(footer).toHaveClass(
      'eg-surface',
      'flex',
      'items-center',
      'gap-5',
      'py-3',
      'font-sans',
      'text-label-default',
      'text-fg-muted'
    );
    expect(footer).not.toHaveClass('px-4');
  });

  it('uses logical or symmetric properties only, so RTL mirrors the rail without overrides', () => {
    const { container } = render(sidebar(true, 'rtl'));
    const { root, header, content, toggleRow, footer } = parts(container);
    expect(root).toHaveAttribute('dir', 'rtl');
    for (const part of [root, header, content, toggleRow, footer]) {
      expect(part.className).not.toMatch(physical);
    }
  });

  it('adds no motion to the rail parts and keeps the reduced-motion width transition on the root', () => {
    const { container } = render(sidebar(true));
    const { root, header, content, toggleRow, footer } = parts(container);
    for (const part of [header, content, toggleRow, footer]) {
      expect(part.className).not.toMatch(/transition|animate|duration|ease-/);
    }
    expect(root).toHaveClass('transition-[width]', 'motion-reduce:transition-none');
  });
});
