import { composeStory } from '@storybook/react-vite';
import { fireEvent, render, renderHook, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { FormEvent, MouseEvent as ReactMouseEvent } from 'react';
import { describe, expect, expectTypeOf, it, vi } from 'vitest';
import type { NavListAction, NavListCollapsibleGroup, NavListEntry, NavListItem, NavListLink } from '../../index';
import { Icon, NavList, Sidebar } from '../../index';
import { useNavList } from '../nav-list/useNavList';
import meta, { SectionActions } from './NavList.stories';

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

const home: NavListLink = { id: 'home', label: 'Home', href: '#home', icon: 'compass' };
const group = (overrides: Partial<NavListCollapsibleGroup> = {}): NavListCollapsibleGroup => ({
  kind: 'collapsible-group',
  id: 'content',
  label: 'Content',
  items: [{ id: 'drafts', label: 'Drafts', href: '#drafts' }],
  ...overrides
});

describe('NavList public contract v0.3', () => {
  it('renders a named landmark, native lists and ordered anchors without menu semantics', () => {
    render(<NavList label='Workspace' items={[home, { id: 'settings', label: 'Settings', href: '#settings' }]} />);
    const nav = screen.getByRole('navigation', { name: 'Workspace' });
    expect(nav).toHaveClass('eg-nav-list');
    expect(
      within(nav)
        .getAllByRole('link')
        .map((link) => link.textContent)
    ).toEqual(['Home', 'Settings']);
    expect(within(nav).getByRole('list').tagName).toBe('UL');
    expect(nav.querySelector('[role]')).toBeNull();
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '#home');
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it.each([
    ['no metadata', {}],
    ['label language only', { lang: 'en-GB' }],
    ['target language only', { hrefLang: 'es-ES' }],
    ['both languages', { lang: 'en-GB', hrefLang: 'es-ES' }]
  ] as const)('preserves native rows and forwards %s through every row host', async (_scenario, metadata) => {
    const user = userEvent.setup();
    const onNavigate = vi.fn<NonNullable<React.ComponentProps<typeof NavList>['onNavigate']>>((_, event) =>
      event.preventDefault()
    );
    const rows = ['Standalone', 'Static row', 'Disclosed row'].map((label) => ({
      ...metadata,
      id: label,
      label,
      href: `#${label.toLowerCase().replaceAll(' ', '-')}`,
      'aria-current': label === 'Standalone' ? ('page' as const) : undefined
    }));
    render(
      <NavList
        label='Workspace'
        lang='fr'
        items={[
          ...rows.slice(0, 1),
          { kind: 'group', id: 'static', label: 'Static', items: rows.slice(1, 2) },
          group({ items: rows.slice(2) }),
          home
        ]}
        onNavigate={onNavigate}
      />
    );
    const nav = screen.getByRole('navigation', { name: 'Workspace' });
    const trigger = within(nav).getByRole('button', { name: 'Content' });
    expect(nav).toHaveAttribute('lang', 'fr');
    expect(nav).not.toHaveAttribute('hreflang');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(within(nav).queryByRole('link', { name: 'Disclosed row' })).not.toBeInTheDocument();
    await user.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(trigger).toHaveFocus();
    expect(onNavigate).not.toHaveBeenCalled();
    for (const [index, row] of rows.entries()) {
      const link = within(nav).getByRole('link', { name: row.label });
      expect(link.tagName).toBe('A');
      expect(link).toHaveAttribute('href', row.href);
      expect(link.getAttribute('lang')).toBe('lang' in metadata ? metadata.lang : null);
      expect(link.getAttribute('hreflang')).toBe('hrefLang' in metadata ? metadata.hrefLang : null);
      expect(link.getAttribute('aria-current')).toBe(row['aria-current'] ?? null);
      expect(link.classList.contains('eg-surface')).toBe(row['aria-current'] === 'page');
      expect(fireEvent.click(link)).toBe(false);
      expect(onNavigate).toHaveBeenCalledTimes(index + 1);
      expect(onNavigate.mock.calls[index]?.[0]).toBe(row);
      expect(onNavigate.mock.calls[index]?.[1].defaultPrevented).toBe(true);
    }
    const unaffected = within(nav).getByRole('link', { name: 'Home' });
    expect(unaffected).not.toHaveAttribute('lang');
    expect(unaffected).not.toHaveAttribute('hreflang');
    await user.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(within(nav).queryByRole('link', { name: 'Disclosed row' })).not.toBeInTheDocument();
    expect(onNavigate).toHaveBeenCalledTimes(rows.length);
  });

  it('composes a flat-edged Surface on the current anchor and clears it on update', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<NavList label='Workspace' items={[{ ...home, 'aria-current': 'page' }]} />);
    const link = screen.getByRole('link', { name: 'Home' });
    expect(link).toHaveAttribute('aria-current', 'page');
    expect(link).toHaveClass(
      'eg-surface',
      'bg-surface-2',
      'border',
      'border-solid',
      'border-transparent',
      'shadow-edge',
      'bg-[image:var(--gradient-sheen)]',
      'hover:bg-surface-2',
      'px-[calc(var(--space-1)*2.5)]',
      'py-[calc(var(--space-1)*2.1875)]'
    );
    expect(link).not.toHaveClass('border-border-hairline', 'shadow-[var(--shadow-edge),var(--shadow-elev-1)]');
    expect(screen.getByRole('navigation')).not.toHaveClass('eg-surface');
    expect(link).not.toHaveAttribute('aria-selected');
    await user.hover(link);
    expect(link).toHaveClass('bg-surface-2', 'border-transparent', 'shadow-edge', 'bg-[image:var(--gradient-sheen)]');
    expect(link.querySelector('span.eg-surface')).toBeNull();
    rerender(<NavList label='Workspace' items={[home]} />);
    expect(link).not.toHaveAttribute('aria-current');
    expect(link).not.toHaveClass('eg-surface', 'bg-surface-2', 'border-transparent', 'shadow-edge');
  });

  it('names static lists with unique generated caption ids, not data ids', () => {
    const entries: NavListEntry[] = [{ kind: 'group', id: 'public-id', label: 'Tools', items: [home] }];
    render(
      <>
        <NavList label='One' items={entries} />
        <NavList label='Two' items={entries} />
      </>
    );
    const lists = screen.getAllByRole('list', { name: 'Tools' });
    const ids = lists.map((list) => list.getAttribute('aria-labelledby'));
    expect(new Set(ids).size).toBe(2);
    expect(ids).not.toContain('public-id');
    for (const id of ids) {
      expect(document.getElementById(id ?? '')).toHaveTextContent('Tools');
    }
  });

  it('uses independent native Radix disclosures, retains signals/counts and trigger focus', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(
      <NavList
        label='Workspace'
        items={[
          group({ count: 0, signal: { state: 'live', text: 'Voting live' }, onOpenChange }),
          group({ id: 'other', label: 'Other', items: [{ ...home, id: 'other-home' }] })
        ]}
      />
    );
    const trigger = screen.getByRole('button', { name: /Content\s*Voting live\s*0/ });
    expect(trigger).toHaveAttribute('type', 'button');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('link', { name: 'Drafts' })).not.toBeInTheDocument();
    await user.click(trigger);
    expect(trigger).toHaveFocus();
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    const content = document.getElementById(trigger.getAttribute('aria-controls') ?? '');
    expect(content).toContainElement(screen.getByRole('link', { name: 'Drafts' }));
    expect(screen.getByRole('button', { name: 'Other' })).toHaveAttribute('aria-expanded', 'false');
    await user.keyboard(' ');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveFocus();
    expect(trigger).toHaveAccessibleName(/Content\s*Voting live\s*0/);
    expect(screen.queryByRole('link', { name: 'Drafts' })).not.toBeInTheDocument();
    await user.keyboard('{Enter}');
    expect(onOpenChange.mock.calls.map(([open]) => open)).toEqual([true, false, true]);
  });

  it('keeps Radix content relationships unique across independently mounted lists', () => {
    render(
      <>
        <NavList label='One' items={[group({ defaultOpen: true })]} />
        <NavList label='Two' items={[group({ defaultOpen: true })]} />
      </>
    );
    const triggers = screen.getAllByRole('button', { name: 'Content' });
    const controls = triggers.map((trigger) => trigger.getAttribute('aria-controls'));
    expect(new Set(controls).size).toBe(2);
    for (const id of controls) {
      expect(document.getElementById(id ?? '')?.querySelector('a')).toHaveTextContent('Drafts');
    }
  });

  it('requests controlled changes without updating and does not echo incoming changes', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    const { rerender } = render(
      <NavList label='Workspace' items={[group({ open: false, defaultOpen: true, onOpenChange })]} />
    );
    const trigger = screen.getByRole('button', { name: 'Content' });
    await user.click(trigger);
    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(true);
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    rerender(<NavList label='Workspace' items={[group({ open: true, onOpenChange })]} />);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(onOpenChange).toHaveBeenCalledTimes(1);
  });

  it('initializes defaultOpen once and preserves independent uncontrolled state on reorder', async () => {
    const user = userEvent.setup();
    const first = group({ defaultOpen: true });
    const second = group({ id: 'second', label: 'Second', items: [] });
    const { rerender } = render(<NavList label='Workspace' items={[first, second]} />);
    await user.click(screen.getByRole('button', { name: 'Second' }));
    rerender(<NavList label='Workspace' items={[second, { ...first, defaultOpen: false }]} />);
    expect(screen.getByRole('button', { name: 'Second' })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('button', { name: 'Content' })).toHaveAttribute('aria-expanded', 'true');
  });

  it('does not reveal or mirror a current destination inside a collapsed group', () => {
    render(<NavList label='Workspace' items={[group({ items: [{ ...home, 'aria-current': 'page' }] })]} />);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByRole('button')).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('button')).not.toHaveClass('eg-surface');
  });

  it('keeps native Tab order, skips closed links and adds no arrow/Escape model', async () => {
    const user = userEvent.setup();
    render(<NavList label='Workspace' items={[home, group(), { ...home, id: 'last', label: 'Last' }]} />);
    await user.tab();
    expect(screen.getByRole('link', { name: 'Home' })).toHaveFocus();
    await user.tab();
    const trigger = screen.getByRole('button');
    expect(trigger).toHaveFocus();
    await user.keyboard('{ArrowDown}{Escape}');
    expect(trigger).toHaveFocus();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await user.tab();
    expect(screen.getByRole('link', { name: 'Last' })).toHaveFocus();
    await user.tab({ shift: true });
    await user.keyboard('{Enter}');
    await user.tab();
    expect(screen.getByRole('link', { name: 'Drafts' })).toHaveFocus();
  });

  it('passes original entries and cancellable React events without intercepting modifiers or auxclick', async () => {
    const user = userEvent.setup();
    const onNavigate = vi.fn((_item, event) => {
      if (!event.ctrlKey) {
        event.preventDefault();
      }
    });
    render(<NavList label='Workspace' items={[home]} onNavigate={onNavigate} />);
    const link = screen.getByRole('link');
    expect(fireEvent.click(link)).toBe(false);
    expect(onNavigate.mock.calls[0]?.[0]).toBe(home);
    expect(onNavigate.mock.calls[0]?.[1].defaultPrevented).toBe(true);
    expect(fireEvent.click(link, { ctrlKey: true })).toBe(true);
    fireEvent(link, new MouseEvent('auxclick', { bubbles: true, button: 1 }));
    expect(onNavigate).toHaveBeenCalledTimes(2);
    link.focus();
    await user.keyboard('{Enter}');
    expect(onNavigate).toHaveBeenCalledTimes(3);
  });

  it.each([-1, 0.5, NaN, Infinity, -Infinity])('omits invalid count %s, without clamping', (count) => {
    render(<NavList label='Workspace' items={[{ ...home, count }, group({ count })]} />);
    expect(screen.getByRole('link')).toHaveAccessibleName('Home');
    expect(screen.getByRole('button')).toHaveAccessibleName('Content');
  });

  it('retains raw zero/integer counters and never computes group totals', () => {
    render(
      <NavList
        label='Workspace'
        items={[
          { ...home, count: 0 },
          group({ count: 1200, defaultOpen: true, items: [{ ...home, id: 'child', label: 'Child', count: 2 }] })
        ]}
      />
    );
    expect(screen.getByRole('link', { name: /Home\s*0/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Content\s*1200/ })).toBeInTheDocument();
    expect(screen.getByText('1200')).toHaveClass('tabular-nums', 'text-nav-count');
  });

  it('composes unmodified Badge and StatusDot with readable warning/signal equivalents', () => {
    const { container } = render(
      <NavList
        label='Workspace'
        items={[
          { ...home, tag: { children: 'New', tone: 'brand' }, warning: 'Needs attention' },
          group({ signal: { state: 'standby', text: 'Waiting for votes' } })
        ]}
      />
    );
    expect(screen.getByRole('link', { name: /Home\s*New\s*Needs attention/ })).toBeInTheDocument();
    expect(screen.getByText('New')).toHaveClass('eg-badge', 'rounded-full', 'py-1.5');
    expect(screen.getByRole('button', { name: /Content\s*Waiting for votes/ })).toBeInTheDocument();
    expect(container.querySelector('.eg-status-dot')).toHaveAttribute('data-state', 'standby');
    expect(container.querySelector('.eg-status-dot')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('omits blank optional decorations and uses neutral Badge tone when absent', () => {
    const { rerender, container } = render(
      <NavList
        label='Workspace'
        items={[{ ...home, tag: { children: ' \n ' }, warning: ' ' }, group({ signal: { state: 'live', text: '\t' } })]}
      />
    );
    expect(screen.getByRole('link')).toHaveAccessibleName('Home');
    expect(screen.getByRole('button')).toHaveAccessibleName('Content');
    expect(container.querySelector('.eg-badge, .eg-status-dot')).toBeNull();
    rerender(<NavList label='Workspace' items={[{ ...home, tag: { children: 'Beta' } }]} />);
    expect(screen.getByText('Beta')).toHaveClass('text-fg-secondary');
  });

  it('renders empty lists and empty static/disclosure groups without fabricated text', async () => {
    const { rerender } = render(<NavList label='Workspace' items={[]} />);
    expect(screen.getByRole('list')).toBeEmptyDOMElement();
    rerender(
      <NavList
        label='Workspace'
        items={[{ kind: 'group', id: 'empty', label: 'Empty', items: [] }, group({ items: [] })]}
      />
    );
    expect(screen.getByRole('list', { name: 'Empty' })).toBeEmptyDOMElement();
    await userEvent.click(screen.getByRole('button'));
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('forwards compatible native props and merges supported outer width conflicts last', () => {
    const { rerender } = render(
      <NavList
        label='Workspace'
        items={[home]}
        id='workspace'
        title='Destinations'
        data-owner='app'
        className='w-4 w-full mt-4'
      />
    );
    const nav = screen.getByRole('navigation');
    expect(nav).toHaveAttribute('id', 'workspace');
    expect(nav).toHaveAttribute('data-owner', 'app');
    expect(nav).toHaveClass('eg-nav-list', 'w-full', 'mt-4');
    expect(nav).not.toHaveClass('w-4');
    const injected = {
      role: 'menu',
      'aria-label': 'Wrong',
      'aria-labelledby': 'wrong',
      children: 'Injected',
      dangerouslySetInnerHTML: { __html: '<b>Injected</b>' }
    } as unknown as Record<string, never>;
    rerender(<NavList {...injected} label='Workspace' items={[home]} />);
    expect(screen.getByRole('navigation', { name: 'Workspace' })).toBeInTheDocument();
    expect(screen.queryByText('Injected')).not.toBeInTheDocument();
  });

  it('uses the approved row typography and exact token-backed padding and gap', () => {
    render(<NavList label='Workspace' items={[home]} />);
    expect(screen.getByRole('link', { name: 'Home' })).toHaveClass(
      'font-sans',
      'text-nav-row',
      'leading-[var(--text-label-default--line-height)]',
      'tracking-[var(--text-label-default--letter-spacing)]',
      'font-[var(--text-body-muted--font-weight)]',
      'px-[calc(var(--space-1)*2.5)]',
      'py-[calc(var(--space-1)*2.1875)]',
      'gap-[calc(var(--space-1)*3.125)]'
    );
  });

  it('uses the approved typography on static captions and disclosure triggers', () => {
    render(<NavList label='Workspace' items={[{ kind: 'group', id: 'tools', label: 'Tools', items: [] }, group()]} />);
    const caption = document.getElementById(
      screen.getByRole('list', { name: 'Tools' }).getAttribute('aria-labelledby') ?? ''
    );
    for (const element of [caption, screen.getByRole('button', { name: 'Content' })]) {
      expect(element).toHaveClass(
        'font-display',
        'text-nav-group',
        'font-[var(--text-label-eyebrow--font-weight)]',
        'uppercase'
      );
    }
  });

  it('keeps the 16px leading icon on inherited row color in rest, hover and current states', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<NavList label='Workspace' items={[home]} />);
    const link = screen.getByRole('link', { name: 'Home' });
    const icon = link.querySelector('svg');
    expect(icon).toHaveClass('size-(--icon-size)', 'stroke-current');
    expect(icon?.getAttribute('class')).not.toMatch(/text-fg-|group-hover|group-aria/);
    expect(link).toHaveClass('text-fg-secondary', 'hover:text-fg-default', 'aria-[current=page]:text-fg-default');
    await user.hover(link);
    expect(icon?.getAttribute('class')).not.toMatch(/text-fg-|group-hover|group-aria/);
    rerender(<NavList label='Workspace' items={[{ ...home, 'aria-current': 'page' }]} />);
    expect(screen.getByRole('link', { name: 'Home' }).querySelector('svg')).toHaveClass(
      'size-(--icon-size)',
      'stroke-current'
    );
    expect(screen.getByRole('link', { name: 'Home' }).querySelector('svg')?.getAttribute('class')).not.toMatch(
      /text-fg-|group-hover|group-aria/
    );
  });

  it('uses a plain hover fill and inherited icon color without a Surface hover layer', async () => {
    const user = userEvent.setup();
    render(<NavList label='Workspace' items={[home]} />);
    const link = screen.getByRole('link', { name: 'Home' });
    const icon = link.querySelector('svg');
    expect(link).toHaveClass('relative', 'hover:bg-surface-2', 'hover:text-fg-default');
    expect(link).not.toHaveClass('eg-surface', 'border', 'shadow-edge', 'bg-[image:var(--gradient-sheen)]');
    expect(link.querySelector('span.eg-surface')).toBeNull();
    expect(icon).toHaveClass('stroke-current');
    expect(icon?.getAttribute('class')).not.toMatch(/text-fg-|group-hover|group-aria/);
    await user.hover(link);
    expect(link).toHaveClass('hover:bg-surface-2', 'hover:text-fg-default');
    expect(link.querySelector('span.eg-surface')).toBeNull();
    expect(link).toHaveAccessibleName('Home');
  });

  it.each(['ltr', 'rtl'] as const)('uses the same decorative logical-start current marker in %s', (dir) => {
    render(<NavList dir={dir} label='Workspace' items={[{ ...home, 'aria-current': 'page' }]} />);
    const link = screen.getByRole('link', { name: 'Home' });
    const marker = link.querySelector('span[aria-hidden="true"]');
    expect(marker).toHaveAttribute('aria-hidden', 'true');
    expect(marker).toHaveClass(
      'pointer-events-none',
      'absolute',
      'inset-0',
      'rounded-md',
      'border-0',
      'border-solid',
      'border-s-[length:calc(var(--space-1)*0.625)]',
      'border-bg-flood',
      'hidden',
      'group-aria-[current=page]/nav-link:block'
    );
    expect(marker).not.toHaveClass('inset-y-0', 'start-0', 'w-[calc(var(--space-1)*0.625)]', 'bg-bg-flood');
    expect(link).toHaveAccessibleName('Home');
  });

  it('uses compact content-height rows with 24px minimum width and preserves focus and motion behavior', () => {
    render(<NavList className='w-1' label='Workspace' items={[home, group()]} />);
    const link = screen.getByRole('link');
    const trigger = screen.getByRole('button');
    for (const target of [link, trigger]) {
      expect(target).toHaveClass('min-w-[calc(var(--space-1)*7.5)]');
      expect(target.className).not.toMatch(/(?:^|\s)min-h-/);
    }
    expect(link).toHaveClass(
      'py-[calc(var(--space-1)*2.1875)]',
      'motion-reduce:transition-none',
      'focus-visible:outline-[var(--color-focus-ring-inverse)]'
    );
    expect(screen.getByText('Home')).toHaveClass('truncate', 'min-w-0');
    expect(link).not.toHaveClass('truncate');
    expect(trigger).toHaveClass('py-[calc(var(--space-1)*1.5625)]', 'focus-visible:shadow-focus');
    expect(trigger.querySelector('svg')).toHaveClass('motion-reduce:transform-none', 'motion-reduce:transition-none');
  });

  it('puts a one-step gap between entries in both the outer list and nested lists', () => {
    render(
      <NavList
        label='Workspace'
        items={[home, { kind: 'group', id: 'tools', label: 'Tools', items: [{ ...home, id: 'child' }] }]}
      />
    );
    for (const list of screen.getAllByRole('list')) {
      expect(list).toHaveClass('gap-1');
      expect(list).not.toHaveClass('gap-0', 'gap-0.5');
    }
  });

  it.each(['static', 'disclosure'] as const)(
    'aligns %s group captions and applies the first-group margin even after a standalone link',
    (firstKind) => {
      const staticGroup = { kind: 'group' as const, id: 'tools', label: 'Tools', items: [] };
      const disclosure = group();
      const groups = firstKind === 'static' ? [staticGroup, disclosure] : [disclosure, staticGroup];
      render(<NavList label='Workspace' items={[home, ...groups]} />);
      const caption = document.getElementById(
        screen.getByRole('list', { name: 'Tools' }).getAttribute('aria-labelledby') ?? ''
      );
      const trigger = screen.getByRole('button', { name: 'Content' });
      for (const element of [caption, trigger]) {
        expect(element).toHaveClass(
          'mx-0',
          'px-[calc(var(--space-1)*2.5)]',
          'mt-[calc(var(--space-1)*5.625)]',
          'mb-[calc(var(--space-1)*1.875)]',
          'group-[:nth-child(1_of_[data-nav-group])]/nav-group:mt-[calc(var(--space-1)*1.25)]'
        );
        expect(element?.parentElement).toHaveAttribute('data-nav-group');
        expect(element?.parentElement).toHaveClass('group/nav-group');
      }
      expect(trigger.querySelector('svg')).toHaveClass('order-last');
      expect(groups[0]?.kind === 'group' ? caption?.parentElement : trigger.parentElement).toBe(
        screen.getByRole('link', { name: 'Home' }).parentElement?.nextElementSibling
      );
    }
  );

  it('uses the same muted monospace count recipe for static groups, triggers, and current links', () => {
    render(
      <NavList
        label='Workspace'
        items={[
          { ...home, 'aria-current': 'page', count: 71 },
          { kind: 'group', id: 'tools', label: 'Tools', items: [], count: 72 },
          group({ count: 73 })
        ]}
      />
    );
    for (const count of ['71', '72', '73']) {
      const element = screen.getByText(count);
      expect(element).toHaveClass(
        'font-mono',
        'text-nav-count',
        'font-[var(--text-label-default--font-weight)]',
        'leading-[var(--text-nav-group--line-height)]',
        'text-fg-muted',
        'tabular-nums'
      );
      expect(element).not.toHaveClass('group-aria-[current=page]/nav-link:text-fg-default');
    }
  });

  it('derives normalization, callbacks and per-part classes in the hook', () => {
    const { result } = renderHook(() =>
      useNavList({ label: 'Workspace', items: [{ ...home, count: NaN, warning: ' ' }] })
    );
    expect(result.current.rootProps['aria-label']).toBe('Workspace');
    expect(result.current.entries[0]).toMatchObject({ id: 'home', count: undefined, warning: undefined });
    expect(result.current.listClassName).toContain('list-none');
  });
});

describe('NavList action entries v0.4', () => {
  const section: NavListAction = { kind: 'action', id: 'alerts', label: 'Alerts', onSelect: () => undefined };

  it('A1 renders native buttons and anchors at every placement', async () => {
    const user = userEvent.setup();
    const labels = [
      ['Alerts', 'Home'],
      ['Providers', 'Services'],
      ['Updates', 'Releases']
    ] as const;
    const mixed = ([label, destination]: (typeof labels)[number]): NavListItem[] => [
      { ...section, id: label, label },
      { id: destination, label: destination, href: `#${destination.toLowerCase()}` }
    ];
    const { container } = render(
      <NavList
        label='Settings'
        items={[
          ...mixed(labels[0]),
          { kind: 'group', id: 'tools', label: 'Tools', items: mixed(labels[1]) },
          group({ items: mixed(labels[2]) })
        ]}
      />
    );
    expect(screen.queryByRole('button', { name: 'Updates' })).not.toBeInTheDocument();
    const trigger = screen.getByRole('button', { name: 'Content' });
    await user.click(trigger);
    const lists = [
      container.querySelector('nav > ul'),
      screen.getByRole('list', { name: 'Tools' }),
      document.getElementById(trigger.getAttribute('aria-controls') ?? '')?.querySelector('ul')
    ];
    for (const [index, [label, destination]] of labels.entries()) {
      const button = screen.getByRole('button', { name: label });
      expect(button.tagName).toBe('BUTTON');
      expect(button).toHaveAttribute('type', 'button');
      expect(button).not.toHaveAttribute('href');
      expect(button.parentElement?.tagName).toBe('LI');
      const link = screen.getByRole('link', { name: destination });
      expect(link.tagName).toBe('A');
      expect(link).toHaveAttribute('href', `#${destination.toLowerCase()}`);
      expect(button.closest('ul')).toBe(lists[index]);
      expect(link.closest('ul')).toBe(lists[index]);
    }
    expect(screen.getByRole('navigation').querySelector('[role]')).toBeNull();
  });

  it('A2 passes only the original branch click and never submits the host form', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn((event: FormEvent) => event.preventDefault());
    const onSelect = vi.fn((event: ReactMouseEvent<HTMLButtonElement>) => {
      expect(event.type).toBe('click');
      expect(event.currentTarget).toBe(screen.getByRole('button', { name: 'Alerts' }));
      expect(event.nativeEvent).toBeInstanceOf(MouseEvent);
    });
    const onNavigate = vi.fn((item: NavListLink, event: ReactMouseEvent<HTMLAnchorElement>) => {
      expect(item).toBe(home);
      expect(event.currentTarget).toBe(screen.getByRole('link'));
      expect(event.nativeEvent).toBeInstanceOf(MouseEvent);
      event.preventDefault();
    });
    render(
      <form onSubmit={onSubmit}>
        <NavList label='Settings' items={[{ ...section, onSelect }, home]} onNavigate={onNavigate} />
      </form>
    );
    const button = screen.getByRole('button', { name: 'Alerts' });
    expect(button).not.toHaveAttribute('aria-current');
    await user.click(button);
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onNavigate).not.toHaveBeenCalled();
    expect(button).not.toHaveAttribute('aria-current');
    await user.click(screen.getByRole('link'));
    expect(onNavigate).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('A3 shares Surface paint and the decorative marker, then clears on owner update', () => {
    const paint = [
      'eg-surface',
      'bg-surface-2',
      'border',
      'border-transparent',
      'shadow-edge',
      'bg-[image:var(--gradient-sheen)]'
    ];
    const { rerender } = render(<NavList label='Settings' items={[{ ...section, 'aria-current': 'true' }, home]} />);
    const button = screen.getByRole('button');
    const link = screen.getByRole('link');
    expect(button).toHaveAttribute('aria-current', 'true');
    expect(button).toHaveClass(...paint, 'w-full', 'text-start', 'aria-[current=true]:text-fg-default');
    expect(button).not.toHaveClass('border-0', 'bg-transparent');
    expect(link).not.toHaveAttribute('aria-current');
    expect(link).not.toHaveClass(...paint);
    const marker = button.querySelector('span[aria-hidden="true"]');
    expect(marker).toHaveClass('pointer-events-none', 'rounded-md', 'border-s-[length:calc(var(--space-1)*0.625)]');
    expect(marker).toHaveClass('hidden', 'group-aria-[current=true]/nav-link:block');
    rerender(<NavList label='Settings' items={[section, { ...home, 'aria-current': 'page' }]} />);
    expect(button).not.toHaveAttribute('aria-current');
    expect(button).not.toHaveClass(...paint);
    expect(button).toHaveClass('border-0', 'bg-transparent');
    expect(link).toHaveAttribute('aria-current', 'page');
    expect(link).toHaveClass(...paint, 'aria-[current=page]:text-fg-default');
    expect(link.querySelector('span[aria-hidden="true"]')).toHaveClass('group-aria-[current=page]/nav-link:block');
  });

  it('A4 uses native Tab, Shift+Tab, Enter and Space without opening a current child', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    const hiddenSelect = vi.fn();
    const onOpenChange = vi.fn();
    render(
      <NavList
        label='Settings'
        items={[
          home,
          { ...section, onSelect },
          group({
            onOpenChange,
            items: [{ ...section, id: 'hidden', label: 'Hidden', onSelect: hiddenSelect, 'aria-current': 'true' }]
          }),
          { id: 'last', label: 'Last', href: '#last' }
        ]}
      />
    );
    const trigger = screen.getByRole('button', { name: 'Content' });
    const button = screen.getByRole('button', { name: 'Alerts' });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).not.toHaveAttribute('aria-current');
    expect(screen.queryByRole('button', { name: 'Hidden' })).not.toBeInTheDocument();
    const stops = [
      screen.getByRole('link', { name: 'Home' }),
      button,
      trigger,
      screen.getByRole('link', { name: 'Last' })
    ];
    for (const stop of stops) {
      await user.tab();
      expect(stop).toHaveFocus();
    }
    await user.tab({ shift: true });
    expect(trigger).toHaveFocus();
    await user.tab({ shift: true });
    expect(button).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(onSelect).toHaveBeenCalledTimes(1);
    await user.keyboard(' ');
    expect(onSelect).toHaveBeenCalledTimes(2);
    expect(button).toHaveFocus();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).not.toHaveClass('eg-surface');
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(hiddenSelect).not.toHaveBeenCalled();
  });

  it('A5 keeps name order, decorative glyphs, raw count and label-only truncation', () => {
    const label = 'A long notification settings label';
    const row = { ...section, label, icon: 'bell', tag: { children: 'New' }, warning: 'Needs attention' } as const;
    const { rerender } = render(<NavList label='Settings' items={[{ ...row, count: 0 }]} />);
    const button = screen.getByRole('button');
    expect(button).toHaveAccessibleName(`${label}New0Needs attention`);
    expect(button.querySelectorAll('svg[aria-hidden="true"]')).toHaveLength(2);
    expect(within(button).queryByRole('img')).not.toBeInTheDocument();
    expect(within(button).getByText(label)).toHaveClass('truncate');
    for (const text of ['New', '0', 'Needs attention']) {
      expect(within(button).getByText(text)).not.toHaveClass('truncate');
    }
    for (const count of [-1, 0.5, NaN, Infinity, -Infinity]) {
      rerender(<NavList label='Settings' items={[{ ...row, count, tag: { children: ' ' }, warning: ' ' }]} />);
      expect(button).toHaveAccessibleName(label);
      expect(button.textContent).toBe(label);
      expect(button.querySelectorAll('svg')).toHaveLength(1);
    }
  });

  it('A6 narrows package-root entry types by the literal kind', () => {
    const onSelect = (event: ReactMouseEvent<HTMLButtonElement>) => expect(event.currentTarget.tagName).toBe('BUTTON');
    const fields = { id: 'theme', label: 'Theme' };
    const items: NavListItem[] = [home, { ...fields, kind: 'action', onSelect, 'aria-current': 'true' }];
    const entries: NavListEntry[] = [{ kind: 'group', id: 'tools', label: 'Tools', items }, group({ items })];
    expectTypeOf<NavListAction['onSelect']>().parameter(0).toEqualTypeOf<ReactMouseEvent<HTMLButtonElement>>();
    expect(entries).toHaveLength(2);
    const rejected: NavListEntry[] = [
      // @ts-expect-error An action requires an explicit action kind.
      { ...fields, onSelect },
      // @ts-expect-error An action requires a callback.
      { ...fields, kind: 'action' },
      // @ts-expect-error An action has no href.
      { ...fields, kind: 'action', onSelect, href: '#theme' },
      // @ts-expect-error Anchor label language is not available on actions.
      { ...fields, kind: 'action', onSelect, lang: 'en' },
      // @ts-expect-error Anchor target language is not available on actions.
      { ...fields, kind: 'action', onSelect, hrefLang: 'en' },
      // @ts-expect-error An action cannot mark the current page.
      { ...fields, kind: 'action', onSelect, 'aria-current': 'page' },
      // @ts-expect-error A link cannot handle entry actions.
      { ...home, kind: 'link', onSelect },
      // @ts-expect-error A link uses page, not true.
      { ...home, kind: 'link', 'aria-current': 'true' }
    ];
    void rejected;
  });

  it('A7 demonstrates the five section glyphs and host-owned current state', async () => {
    const user = userEvent.setup();
    const Story = composeStory(SectionActions, meta);
    const examples = [
      ['Alerts3', 'bell'],
      ['Providers', 'layout-grid'],
      ['Appearance', 'palette'],
      ['Shortcuts', 'keyboard'],
      ['Updates', 'refresh-cw']
    ] as const;
    render(<Story />);
    const nav = screen.getByRole('navigation', { name: 'Settings' });
    const destination = within(nav).getByRole('link', { name: 'EGDEV website' });
    expect(destination).toHaveAttribute('href', 'https://egdev.es/');
    expect(destination).not.toHaveAttribute('aria-current');
    expect(nav.querySelector('[aria-current]')).toBe(within(nav).getByRole('button', { name: 'Alerts3' }));
    for (const [label, name] of examples) {
      const row = within(nav).getByRole('button', { name: label });
      const { container, unmount } = render(<Icon name={name} />);
      expect(row.querySelector('svg')?.innerHTML).toBe(container.querySelector('svg')?.innerHTML);
      unmount();
      await user.click(row);
      expect(nav.querySelectorAll('[aria-current]')).toHaveLength(1);
      expect(row).toHaveAttribute('aria-current', 'true');
    }
  });
});

describe('NavList v0.5 in the Sidebar rail', () => {
  it('keeps links and actions natively operable, with hidden names and dots and supplementary tooltips', async () => {
    const user = userEvent.setup();
    const onNavigate = vi.fn((_item: NavListLink, event: ReactMouseEvent<HTMLAnchorElement>) => event.preventDefault());
    const onSelect = vi.fn();
    render(
      <Sidebar defaultCollapsed={true}>
        <NavList
          label='Settings'
          items={[
            { ...home, count: 0, tag: { children: 'Beta' }, lang: 'en', hrefLang: 'fr', 'aria-current': 'page' },
            { kind: 'action', id: 'providers', label: 'Providers', count: 3, onSelect },
            {
              kind: 'action',
              id: 'shortcuts',
              label: 'Shortcuts',
              icon: 'keyboard',
              count: 5,
              warning: 'Needs attention',
              onSelect
            },
            { id: 'untracked', label: 'Untracked', href: '#untracked', count: -1, warning: ' ' }
          ]}
          onNavigate={onNavigate}
        />
      </Sidebar>
    );
    const nav = screen.getByRole('navigation', { name: 'Settings' });
    const link = within(nav).getByRole('link', { name: 'Home, Beta, 0' });
    const providers = within(nav).getByRole('button', { name: 'Providers, 3' });
    const shortcuts = within(nav).getByRole('button', { name: 'Shortcuts, 5, Needs attention' });
    expect(link).toHaveAttribute('href', '#home');
    expect(link).toHaveAttribute('lang', 'en');
    expect(link).toHaveAttribute('hreflang', 'fr');
    expect(link).toHaveAttribute('aria-current', 'page');
    expect(link).toHaveClass('eg-surface', 'motion-reduce:transition-none');
    for (const [row, name] of [
      [link, 'Home, Beta, 0'],
      [providers, 'Providers, 3'],
      [shortcuts, 'Shortcuts, 5, Needs attention']
    ] as const) {
      expect(row).toHaveClass('px-[calc(var(--space-1)*2.5)]', 'py-[calc(var(--space-1)*2.1875)]');
      expect(row.className).not.toMatch(/(?:^|\s)(?:size-14|mx-auto|justify-center)(?:\s|$)/);
      expect(within(row).getByText(name)).toHaveStyle({ clip: 'rect(0px, 0px, 0px, 0px)' });
      expect(row.querySelector('svg[aria-hidden="true"]')).toBeInTheDocument();
      expect(row.querySelector('.rounded-full')).toHaveAttribute('aria-hidden', 'true');
      expect(row).not.toHaveAttribute('aria-describedby');
    }
    expect(providers).toHaveAttribute('type', 'button');
    expect(shortcuts.querySelector('.rounded-full')).toHaveClass('bg-status-warning');
    expect(within(nav).getByRole('link', { name: 'Untracked' }).querySelector('.rounded-full')).toBeNull();

    await user.tab();
    expect(link).toHaveFocus();
    const linkTooltip = await screen.findByRole('tooltip', { name: 'Home' });
    expect(nav).not.toContainElement(linkTooltip);
    expect(link).toHaveAccessibleDescription('Home');
    expect(link).toHaveAccessibleName('Home, Beta, 0');
    await user.keyboard('{Escape}');
    expect(link).toHaveFocus();
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    await user.keyboard('{Enter}');
    expect(onNavigate).toHaveBeenCalledOnce();
    expect(onSelect).not.toHaveBeenCalled();

    await user.tab();
    expect(providers).toHaveFocus();
    await user.keyboard(' {Enter}');
    expect(onSelect).toHaveBeenCalledTimes(2);
    expect(onNavigate).toHaveBeenCalledOnce();
    await user.hover(shortcuts);
    expect(await screen.findByRole('tooltip', { name: 'Shortcuts' })).toBeVisible();
    expect(shortcuts).toHaveAccessibleDescription('Shortcuts');
    expect(shortcuts).toHaveAccessibleName('Shortcuts, 5, Needs attention');
  });

  it('replaces group headings and disclosure controls with decorative hairlines while keeping named lists and state', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    const onControlledChange = vi.fn();
    render(
      <>
        <Sidebar defaultCollapsed={true}>
          <NavList
            label='Workspace'
            items={[
              { kind: 'group', id: 'tools', label: 'Tools', items: [home] },
              group({ onOpenChange }),
              group({
                id: 'archive',
                label: 'Archive',
                signal: { state: 'standby', text: 'Queue ready' },
                count: 0,
                open: false,
                onOpenChange: onControlledChange,
                items: [{ id: 'saved', label: 'Saved', href: '#saved' }]
              })
            ]}
          />
        </Sidebar>
        <NavList label='Standalone' items={[home]} />
      </>
    );
    const sidebarNav = screen.getByRole('navigation', { name: 'Workspace' });
    const nav = within(sidebarNav);
    const divider = '.bg-border-hairline[aria-hidden="true"]';
    for (const [name, child] of [
      ['Tools', 'Home'],
      ['Content', 'Drafts'],
      ['Archive, Queue ready, 0', 'Saved']
    ] as const) {
      const list = nav.getByRole('list', { name });
      expect(list.closest('li')?.querySelector(divider)).toHaveClass('shrink-0', 'bg-clip-content');
      expect(list.closest('li')?.querySelector(divider)).not.toHaveClass('w-8', 'mx-auto');
      expect(nav.getByText(name)).toHaveStyle({ clip: 'rect(0px, 0px, 0px, 0px)' });
      expect(within(list).getByRole('link', { name: child })).toBeInTheDocument();
    }
    expect(nav.queryByRole('button')).not.toBeInTheDocument();
    expect(nav.queryByRole('separator')).not.toBeInTheDocument();
    expect(within(screen.getByRole('navigation', { name: 'Standalone' })).getByText('Home')).not.toHaveStyle({
      clip: 'rect(0px, 0px, 0px, 0px)'
    });
    await user.tab();
    expect(nav.getByRole('link', { name: 'Home' })).toHaveFocus();

    const toggle = screen.getByRole('button', { name: 'Expand sidebar' });
    await user.click(toggle);
    expect(sidebarNav.querySelector(divider)).toBeNull();
    expect(nav.getByText('Tools')).toBeVisible();
    expect(nav.getByText('Tools')).not.toHaveStyle({ clip: 'rect(0px, 0px, 0px, 0px)' });
    expect(nav.queryByRole('link', { name: 'Drafts' })).not.toBeInTheDocument();
    expect(nav.queryByRole('link', { name: 'Saved' })).not.toBeInTheDocument();

    await user.click(nav.getByRole('button', { name: 'Content' }));
    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(true);
    await user.click(toggle);
    expect(nav.getByRole('list', { name: 'Content' })).toBeInTheDocument();
    expect(nav.getByRole('link', { name: 'Saved' })).toBeInTheDocument();
    await user.click(toggle);
    expect(nav.getByRole('button', { name: 'Content' })).toHaveAttribute('aria-expanded', 'true');
    expect(nav.getByRole('button', { name: /Archive.*Queue ready.*0/ })).toHaveAttribute('aria-expanded', 'false');
    expect(nav.getByRole('link', { name: 'Drafts' })).toBeInTheDocument();
    expect(nav.queryByRole('link', { name: 'Saved' })).not.toBeInTheDocument();
    expect(onOpenChange).toHaveBeenCalledOnce();
    expect(onControlledChange).not.toHaveBeenCalled();
  });
});

describe('NavList v0.3 link text', () => {
  it('keeps the v0.3 link text for metadata rows', () => {
    render(
      <NavList
        label='Main'
        items={[{ id: 'd', label: 'Docs', href: '/d', count: 3, tag: { children: 'New' }, warning: 'Stale' }]}
      />
    );
    expect(screen.getByRole('link').textContent).toBe('DocsNew3Stale');
  });
});

describe('NavList v0.6 start-anchored rail (S9, L6)', () => {
  const entries: NavListEntry[] = [
    { ...home, 'aria-current': 'page' },
    { id: 'docs', label: 'Docs', href: '#docs', icon: 'compass', count: 3 },
    { kind: 'action', id: 'run', label: 'Run', icon: 'play', count: 1, warning: 'Failed', onSelect: vi.fn() },
    { kind: 'action', id: 'now', label: 'Now', icon: 'play', 'aria-current': 'true', onSelect: vi.fn() },
    {
      kind: 'group',
      id: 'tools',
      label: 'Tools',
      items: [{ id: 'saved', label: 'Saved', href: '#saved', icon: 'compass' }]
    }
  ];
  /** --icon-size is 5 spacing steps in both registers (16px at 3.2px, 20px at 4px). */
  const iconSteps = 5;
  const rowPadding = /px-\[calc\(var\(--space-1\)\*(\d+(?:\.\d+)?)\)\]/;
  const physical =
    /(?:^|\s|:)(?:-?m[lr]|p[lr]|left|right|inset-[lr]|text-(?:left|right)|float-(?:left|right)|rounded-[lr]|border-[lr])(?:-|\s|$)/;
  const inlineGeometry = (element: Element) =>
    element.className
      .split(/\s+/)
      .filter((name) => /^(?:-?[pm][xyse]?-|justify-|w-|size-|min-w-)/.test(name))
      .sort();
  const rail = () =>
    render(
      <Sidebar defaultCollapsed={true}>
        <NavList label='Settings' items={entries} />
      </Sidebar>
    );
  const steps = (element: Element, pattern: RegExp) => {
    const value = pattern.exec(element.className)?.[1];
    if (value === undefined) {
      throw new Error(`${pattern} does not match "${element.className}"`);
    }
    return Number(value);
  };

  it('keeps the inline geometry of every expanded row in the rail, so an icon never moves when the Sidebar collapses', () => {
    const rows = (view: ReturnType<typeof render>) => [
      ...(view.container.querySelector('nav.eg-nav-list')?.querySelectorAll('a, button') ?? [])
    ];
    const expandedRows = rows(render(<NavList label='Settings' items={entries} />));
    const compactRows = rows(rail());
    expect(expandedRows).toHaveLength(5);
    expect(compactRows).toHaveLength(5);
    compactRows.forEach((row, index) => {
      expect(inlineGeometry(row), row.textContent ?? '').toEqual(inlineGeometry(expandedRows[index] as Element));
      expect(row.className).not.toMatch(/(?:^|\s)(?:mx-auto|justify-center|size-14)(?:\s|$)/);
    });
  });

  it('draws the group divider on the row column, without centering margins or a fixed width', () => {
    rail();
    const divider = document.querySelector('.bg-border-hairline[aria-hidden="true"]');
    expect(divider).toHaveClass('shrink-0', 'bg-clip-content');
    expect(divider?.className).not.toMatch(/(?:^|\s)(?:w-|m[xlrse]-)/);
  });

  it('anchors the count and warning dot to the logical end-bottom corner of the icon, inside the row', () => {
    rail();
    const dots = [...document.querySelectorAll('a .rounded-full, button .rounded-full')];
    expect(dots).toHaveLength(2);
    const link = screen.getByRole('link', { name: 'Docs, 3' });
    const chip = 2 * steps(link, rowPadding) + iconSteps;
    for (const dot of dots) {
      expect(dot).toHaveClass('pointer-events-none', 'absolute', 'end-1', 'bottom-1', 'size-2');
      expect(dot).not.toHaveClass('end-2', 'bottom-2');
      const start = chip - steps(dot, /(?:^|\s)end-(\d+(?:\.\d+)?)(?:\s|$)/) - steps(dot, /(?:^|\s)size-(\d+)(?:\s|$)/);
      expect(start + steps(dot, /(?:^|\s)size-(\d+)(?:\s|$)/)).toBeLessThanOrEqual(chip);
      expect(steps(link, rowPadding) + iconSteps - start).toBeLessThanOrEqual(1);
    }
  });

  it('uses logical or symmetric properties only in the rail rows, divider and dots', () => {
    const { container } = rail();
    const nav = container.querySelector('nav.eg-nav-list');
    const parts = [
      ...(nav?.querySelectorAll(
        'a, button, .bg-border-hairline[aria-hidden="true"], .rounded-full[aria-hidden="true"]'
      ) ?? [])
    ];
    // Five rows, one divider and two dots; the Sidebar's own toggle is outside the NavList recipe.
    expect(parts).toHaveLength(8);
    for (const part of parts) {
      expect(part.className).not.toMatch(physical);
    }
  });
});

describe('NavList v0.6 vertical rhythm (S9, L8)', () => {
  /** Default-token values of the variables the nav recipes read; the test evaluates their calc() arithmetic. */
  const tokens = {
    '--space-1': 3.2,
    '--text-nav-group': 14,
    '--text-nav-group--line-height': 1,
    '--text-nav-row': 13.5,
    '--text-label-default--line-height': 1.2,
    '--border-width': 1,
    '--icon-size': 16
  } as const;
  const captionLine = tokens['--text-nav-group'] * tokens['--text-nav-group--line-height'];
  const rowLine = tokens['--text-nav-row'] * tokens['--text-label-default--line-height'];
  const iconSize = tokens['--icon-size'];
  /** Evaluates the calc() of an arbitrary-value utility: numbers, var(--token), + - * / and parentheses. */
  const evaluate = (expression: string): number => {
    const text = expression
      .replaceAll('_', '')
      .replaceAll('calc', '')
      .replace(/var\((--[\w-]+)\)/g, (_match, name: string) => {
        const value = (tokens as Record<string, number | undefined>)[name];
        if (value === undefined) {
          throw new Error(`Unknown token ${name}`);
        }
        return String(value);
      });
    let index = 0;
    const number = () => {
      const match = /^\d+(?:\.\d+)?/.exec(text.slice(index));
      if (!match) {
        throw new Error(`Expected a number at ${index} in ${text}`);
      }
      index += match[0].length;
      return Number(match[0]);
    };
    const primary = (): number => {
      if (text[index] !== '(') {
        return number();
      }
      index += 1;
      const value = sum();
      index += 1;
      return value;
    };
    const product = (): number => {
      let value = primary();
      while (text[index] === '*' || text[index] === '/') {
        const operator = text[index++];
        const right = primary();
        value = operator === '*' ? value * right : value / right;
      }
      return value;
    };
    const sum = (): number => {
      let value = product();
      while (text[index] === '+' || text[index] === '-') {
        const operator = text[index++];
        const right = product();
        value = operator === '+' ? value + right : value - right;
      }
      return value;
    };
    const result = sum();
    if (index !== text.length) {
      throw new Error(`Unparsed input at ${index} in ${text}`);
    }
    return result;
  };
  const arbitrary = (element: Element, utility: string, prefix = '') => {
    const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const lead = prefix ? escapeRegExp(prefix) : '(?:^|\\s)';
    const match = new RegExp(`${lead}${escapeRegExp(utility)}-\\[(\\S+?)\\](?=\\s|$)`).exec(element.className);
    if (!match?.[1]) {
      throw new Error(`${prefix}${utility}-[…] not found in "${element.className}"`);
    }
    return evaluate(match[1]);
  };
  const firstGroup = 'group-[:nth-child(1_of_[data-nav-group])]/nav-group:';
  const marginClasses = (element: Element) =>
    element.className
      .split(/\s+/)
      .filter((name) => /^(?:group-\[.*\]\/nav-group:)?m[tb]-/.test(name))
      .sort();
  const rhythmEntries: NavListEntry[] = [
    {
      kind: 'group',
      id: 'alpha',
      label: 'Alpha',
      items: [
        { id: 'a1', label: 'A1', href: '#a1', icon: 'compass' },
        { id: 'a2', label: 'A2', href: '#a2', icon: 'compass' }
      ]
    },
    {
      kind: 'collapsible-group',
      id: 'beta',
      label: 'Beta',
      defaultOpen: true,
      items: [{ id: 'b1', label: 'B1', href: '#b1', icon: 'compass' }]
    },
    {
      kind: 'group',
      id: 'gamma',
      label: 'Gamma',
      items: [{ id: 'c1', label: 'C1', href: '#c1', icon: 'compass' }]
    }
  ];
  const expandedView = () => render(<NavList label='Rhythm' items={rhythmEntries} />);
  const railView = (items: NavListEntry[] = rhythmEntries) =>
    render(
      <Sidebar defaultCollapsed={true}>
        <NavList label='Rhythm' items={items} />
      </Sidebar>
    );
  const heads = (view: ReturnType<typeof render>) => [
    ...view.container.querySelectorAll('li[data-nav-group] > :first-child')
  ];

  it('puts a one-step gap in every list of both states, with the focus rings left inside the rows', () => {
    for (const view of [expandedView(), railView()]) {
      const lists = [...view.container.querySelectorAll('ul')];
      expect(lists).toHaveLength(4);
      for (const list of lists) {
        expect(list).toHaveClass('flex', 'flex-col', 'gap-1');
        expect(list.className).not.toMatch(/gap-0|overflow-|(?:^|\s)-m/);
      }
      for (const row of view.container.querySelectorAll('a')) {
        expect(row).toHaveClass('focus-visible:outline-offset-[calc(var(--focus-width)*-1)]');
        expect(row.className).not.toMatch(/overflow-/);
      }
    }
  });

  it('gives each divider the block size of the caption or trigger it replaces, first group included', () => {
    const expandedHeads = heads(expandedView());
    const compactHeads = heads(railView());
    expect(expandedHeads).toHaveLength(3);
    expect(compactHeads).toHaveLength(3);
    expandedHeads.forEach((caption, index) => {
      const divider = compactHeads[index] as Element;
      const first = index === 0;
      const isTrigger = caption.tagName === 'BUTTON';
      expect(divider.getAttribute('aria-hidden')).toBe('true');
      // The same margin utilities, including the first-group variant, so the space around it is the caption's.
      expect(marginClasses(divider), caption.className).toEqual(marginClasses(caption));
      const top = first ? arbitrary(caption, 'mt', firstGroup) : arbitrary(caption, 'mt');
      const bottom = arbitrary(caption, 'mb');
      const captionHeight = isTrigger ? captionLine + 2 * arbitrary(caption, 'py') : captionLine;
      const height = arbitrary(divider, 'h');
      // Padding centers a hairline-thick painted band (background-clip: content-box) in that height.
      expect(divider).toHaveClass('box-border', 'bg-clip-content', 'bg-border-hairline');
      expect(height - 2 * arbitrary(divider, 'py')).toBeCloseTo(tokens['--border-width'], 6);
      expect(height).toBeCloseTo(captionHeight, 6);
      expect(
        (first ? arbitrary(divider, 'mt', firstGroup) : arbitrary(divider, 'mt')) + height + arbitrary(divider, 'mb')
      ).toBeCloseTo(top + captionHeight + bottom, 6);
    });
  });

  it('keeps each compact row as tall as its expanded row, including the current-row border', () => {
    const items: NavListEntry[] = [
      { id: 'plain', label: 'Plain', href: '#plain', icon: 'compass' },
      { id: 'page', label: 'Page', href: '#page', icon: 'compass', 'aria-current': 'page' },
      { kind: 'action', id: 'act', label: 'Act', icon: 'play', onSelect: vi.fn() },
      { kind: 'action', id: 'now', label: 'Now', icon: 'play', 'aria-current': 'true', onSelect: vi.fn() }
    ];
    const rows = (view: ReturnType<typeof render>) => [
      ...view.container.querySelectorAll('nav.eg-nav-list a, nav.eg-nav-list button')
    ];
    const expandedRows = rows(render(<NavList label='Rows' items={items} />));
    const compactRows = rows(railView(items));
    expect(compactRows).toHaveLength(4);
    compactRows.forEach((compact, index) => {
      const expanded = expandedRows[index] as Element;
      const border = expanded.hasAttribute('aria-current') ? 2 * tokens['--border-width'] : 0;
      const expandedHeight = 2 * arbitrary(expanded, 'py') + Math.max(rowLine, iconSize) + border;
      const compactHeight = Math.max(arbitrary(compact, 'min-h'), 2 * arbitrary(compact, 'py') + iconSize + border);
      expect(compactHeight, compact.textContent ?? '').toBeCloseTo(expandedHeight, 6);
      expect(expanded.className).not.toMatch(/(?:^|\s)min-h-/);
    });
  });

  it('leaves the expanded caption, trigger and row recipes as they were', () => {
    expandedView();
    const caption = document.getElementById(
      screen.getByRole('list', { name: 'Alpha' }).getAttribute('aria-labelledby') ?? ''
    );
    expect(caption).toHaveClass(
      'flex',
      'items-center',
      'gap-2',
      'mx-0',
      'px-[calc(var(--space-1)*2.5)]',
      'mt-[calc(var(--space-1)*5.625)]',
      'mb-[calc(var(--space-1)*1.875)]',
      'text-nav-group',
      'uppercase'
    );
    expect(screen.getByRole('button', { name: 'Beta' })).toHaveClass(
      'flex',
      'w-full',
      'py-[calc(var(--space-1)*1.5625)]',
      'mt-[calc(var(--space-1)*5.625)]',
      'mb-[calc(var(--space-1)*1.875)]'
    );
    expect(screen.getByRole('link', { name: 'A1' })).toHaveClass(
      'px-[calc(var(--space-1)*2.5)]',
      'py-[calc(var(--space-1)*2.1875)]'
    );
    expect(screen.getByRole('link', { name: 'A1' }).className).not.toMatch(/(?:^|\s)min-h-/);
  });
});
